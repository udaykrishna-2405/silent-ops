'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { DEMO_MODE, getDemoScans } from '@/lib/demo';
import { requireRole } from '@/lib/rbac';
import { logAudit } from '@/lib/audit';
import { queueScanJob } from '@/lib/aws/sqs';
import { z } from 'zod';
import type { ScanJobPayload } from '@/lib/aws/types';
import type { ScanWithProject } from '@/types/database';

export type ActionState = {
  message?: string | null;
  success?: boolean;
  scanId?: string;
};

// ── Validation Schemas ─────────────────────────────────────────

const CreateScanSchema = z.object({
  project_id: z.string().uuid('Invalid project ID'),
  scan_types: z.array(z.string()).min(1, 'Select at least one engine'),
  source_id: z.string().uuid().optional(),
  target_url: z.string().url().optional().or(z.literal('')),
  branch: z.string().optional(),
  scan_config: z.string().optional(), // JSON string
});

const CancelScanSchema = z.object({
  scan_id: z.string().uuid(),
});

// ── Create Scan ────────────────────────────────────────────────

export async function createScan(
  prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const rawConfig = formData.get('scan_config') as string | null;
  const parsed = CreateScanSchema.safeParse({
    project_id: formData.get('project_id'),
    scan_types: formData.getAll('scan_types'),
    source_id: formData.get('source_id') || undefined,
    target_url: formData.get('target_url') || undefined,
    branch: formData.get('branch') || undefined,
    scan_config: rawConfig || undefined,
  });

  if (!parsed.success) return { message: parsed.error.issues[0].message };

  if (DEMO_MODE) {
    return { success: true, scanId: `demo-scan-${Date.now()}` };
  }

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { message: 'Not authenticated' };

  const { data: project } = await supabase
    .from('projects')
    .select('id, organization_id, name')
    .eq('id', parsed.data.project_id)
    .single();

  if (!project) return { message: 'Project not found' };
  if (project.organization_id) await requireRole(project.organization_id, 'developer');

  const scanConfig = rawConfig ? JSON.parse(rawConfig) : {};

  // 1. Insert scan record
  const { data: scan, error } = await supabase
    .from('scans')
    .insert({
      project_id: parsed.data.project_id,
      source_id: parsed.data.source_id ?? null,
      triggered_by: user.id,
      trigger: 'manual',
      status: 'queued',
      scan_types: parsed.data.scan_types,
      branch: parsed.data.branch ?? null,
      target_url: parsed.data.target_url ?? null,
      scan_config: scanConfig,
      percent_complete: 0,
      current_phase: 'Queued',
      finding_counts: { critical: 0, high: 0, medium: 0, low: 0, info: 0 },
      critical_count: 0,
      high_count: 0,
      medium_count: 0,
      low_count: 0,
      informational_count: 0,
    })
    .select('id')
    .single();

  if (error) return { message: error.message };

  // 2. Determine source config for Lambda
  let sourceType: 'github' | 'url' | 'zip' = 'url';
  let sourceConfig: ScanJobPayload['sourceConfig'] = {
    targetUrl: parsed.data.target_url ?? '',
  };

  if (parsed.data.source_id) {
    const { data: src } = await supabase
      .from('project_sources')
      .select('repo_full_name, selected_branch, github_connection_id')
      .eq('id', parsed.data.source_id)
      .single();

    if (src?.repo_full_name) {
      sourceType = 'github';

      // Get encrypted token from github connection
      const { data: conn } = src.github_connection_id
        ? await supabase
            .from('github_connections')
            .select('access_token_encrypted, id')
            .eq('id', src.github_connection_id)
            .single()
        : { data: null };

      sourceConfig = {
        repoFullName: src.repo_full_name,
        branch: parsed.data.branch ?? src.selected_branch,
        accessTokenEncrypted: conn?.access_token_encrypted ?? '',
        githubConnectionId: conn?.id ?? '',
      };
    }
  }

  // 3. Build SQS payload
  const sqsPayload: ScanJobPayload = {
    scanId: scan.id,
    projectId: parsed.data.project_id,
    orgId: project.organization_id ?? '',
    sourceType,
    sourceConfig,
    enabledEngines: parsed.data.scan_types,
    scanConfig,
  };

  // 4. Queue on SQS (fail gracefully — scan is recorded even if SQS fails)
  let sqsMessageId = '';
  try {
    sqsMessageId = await queueScanJob(sqsPayload);
    await supabase
      .from('scans')
      .update({ sqs_message_id: sqsMessageId })
      .eq('id', scan.id);
  } catch (sqsErr: any) {
    console.error('SQS queue failed:', sqsErr.message);
    await supabase
      .from('scans')
      .update({ status: 'failed', error_message: `SQS: ${sqsErr.message}` })
      .eq('id', scan.id);
    return { message: `Failed to queue scan: ${sqsErr.message}` };
  }

  // 5. Audit log
  await logAudit({
    action: 'scan.created',
    organizationId: project.organization_id,
    resourceType: 'scan',
    resourceId: scan.id,
    metadata: { scan_types: parsed.data.scan_types, sqs_message_id: sqsMessageId },
  });

  revalidatePath(`/projects/${parsed.data.project_id}`);
  return { success: true, scanId: scan.id };
}

// Alias for compatibility
export async function startScan(prevState: ActionState, formData: FormData) {
  return createScan(prevState, formData);
}

// ── Cancel Scan ────────────────────────────────────────────────

export async function cancelScan(
  prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = CancelScanSchema.safeParse({ scan_id: formData.get('scan_id') });
  if (!parsed.success) return { message: parsed.error.issues[0].message };
  if (DEMO_MODE) return { success: true };

  const supabase = createClient();
  const { data: scan } = await supabase
    .from('scans')
    .select('project_id, projects(organization_id)')
    .eq('id', parsed.data.scan_id)
    .single();

  const orgId = (scan?.projects as any)?.organization_id;
  if (orgId) await requireRole(orgId, 'security_lead');

  const { error } = await supabase
    .from('scans')
    .update({
      status: 'cancelled',
      completed_at: new Date().toISOString(),
      current_phase: 'Cancelled by user',
    })
    .eq('id', parsed.data.scan_id)
    .in('status', ['queued', 'running', 'fetching_code']);

  if (error) return { message: error.message };

  await logAudit({
    action: 'scan.cancelled',
    resourceType: 'scan',
    resourceId: parsed.data.scan_id,
  });

  revalidatePath('/scans');
  return { success: true };
}

// ── Read Scans ─────────────────────────────────────────────────

export async function getScans(type?: string): Promise<ScanWithProject[]> {
  if (DEMO_MODE) {
    return getDemoScans((type as any) ?? 'sast') as unknown as ScanWithProject[];
  }

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  let query = supabase
    .from('scans')
    .select(`
      id, project_id, status, scan_types, trigger,
      percent_complete, current_phase,
      critical_count, high_count, medium_count, low_count, informational_count,
      started_at, completed_at, created_at, duration_seconds,
      error_message, target_url,
      projects(id, name, organization_id)
    `)
    .order('created_at', { ascending: false })
    .limit(50);

  if (type) {
    query = query.contains('scan_types', [type]);
  }

  const { data, error } = await query;
  if (error) return [];
  return (data ?? []) as unknown as ScanWithProject[];
}

export async function getProjectScans(projectId: string): Promise<ScanWithProject[]> {
  if (DEMO_MODE) return getDemoScans('sast') as unknown as ScanWithProject[];

  const supabase = createClient();
  const { data, error } = await supabase
    .from('scans')
    .select(`
      id, project_id, status, scan_types, trigger,
      percent_complete, current_phase,
      critical_count, high_count, medium_count, low_count, informational_count,
      started_at, completed_at, created_at, duration_seconds,
      error_message, target_url, branch,
      projects(id, name, organization_id)
    `)
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })
    .limit(25);

  if (error) return [];
  return (data ?? []) as unknown as ScanWithProject[];
}

export async function getScanById(scanId: string): Promise<ScanWithProject | null> {
  if (DEMO_MODE) {
    const scans = getDemoScans('sast');
    return (scans.find((s: any) => s.id === scanId) ?? scans[0]) as unknown as ScanWithProject;
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from('scans')
    .select(`
      id, project_id, status, scan_types, trigger,
      percent_complete, current_phase,
      critical_count, high_count, medium_count, low_count, informational_count,
      started_at, completed_at, created_at, duration_seconds,
      error_message, target_url, branch, commit_sha,
      languages_detected, frameworks_detected,
      repo_file_count, repo_size_bytes,
      engines_run, engines_skipped, scan_config, sqs_message_id,
      projects(id, name, organization_id, description)
    `)
    .eq('id', scanId)
    .single();

  if (error) return null;
  return data as unknown as ScanWithProject;
}

// ── Scan Logs ──────────────────────────────────────────────────

export type ScanLog = {
  id: string;
  scan_id: string;
  timestamp: string;
  level: 'info' | 'success' | 'warning' | 'error' | 'debug';
  message: string;
  phase: string | null;
};

export async function getScanLogs(scanId: string, limit = 200): Promise<ScanLog[]> {
  if (DEMO_MODE) {
    return [
      { id: '1', scan_id: scanId, timestamp: new Date().toISOString(), level: 'info', message: 'Fetching repository code...', phase: 'fetching_code' },
      { id: '2', scan_id: scanId, timestamp: new Date().toISOString(), level: 'success', message: '✓ Fetched 247 files from repo/main', phase: 'fetching_code' },
      { id: '3', scan_id: scanId, timestamp: new Date().toISOString(), level: 'info', message: 'Starting SAST engine...', phase: 'sast' },
      { id: '4', scan_id: scanId, timestamp: new Date().toISOString(), level: 'success', message: '✓ SAST complete — 8 findings', phase: 'sast' },
      { id: '5', scan_id: scanId, timestamp: new Date().toISOString(), level: 'info', message: 'Starting Secret Scanner...', phase: 'secrets' },
      { id: '6', scan_id: scanId, timestamp: new Date().toISOString(), level: 'warning', message: '⚠ AWS key found in .env.backup', phase: 'secrets' },
    ];
  }

  const supabase = createClient();
  const { data } = await supabase
    .from('scan_logs')
    .select('id, scan_id, timestamp, level, message, phase')
    .eq('scan_id', scanId)
    .order('timestamp', { ascending: true })
    .limit(limit);

  return (data ?? []) as ScanLog[];
}

// ── Performance Metrics ────────────────────────────────────────

export type PerfMetric = {
  id: string;
  scan_id: string;
  timestamp: string;
  virtual_users: number;
  requests_per_second: number;
  avg_response_time: number;
  p95_response_time: number;
  error_rate: number;
};

export async function getScanMetrics(scanId: string): Promise<PerfMetric[]> {
  if (DEMO_MODE) return [];

  const supabase = createClient();
  const { data } = await supabase
    .from('performance_metrics')
    .select('id, scan_id, timestamp, virtual_users, requests_per_second, avg_response_time, p95_response_time, error_rate')
    .eq('scan_id', scanId)
    .order('timestamp', { ascending: true });

  return (data ?? []) as PerfMetric[];
}

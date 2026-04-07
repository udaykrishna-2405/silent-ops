'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { DEMO_MODE, demoUser, getDemoVulnerabilities } from '@/lib/demo';
import { requireRole } from '@/lib/rbac';
import { logAudit } from '@/lib/audit';
import {
  UpdateFindingStatusSchema,
  AssignFindingSchema,
  AddFindingCommentSchema,
  GetFindingsSchema,
} from '@/lib/validations/finding';
import type { FindingWithDetails, FindingComment } from '@/types/database';

export type ActionState = { message?: string | null; success?: boolean };

// ─── Get Findings ─────────────────────────────────────────────
export async function getFindings(filters?: {
  project_id?: string;
  organization_id?: string;
  severity?: string;
  status?: string;
  category?: string;
  page?: number;
  per_page?: number;
}): Promise<FindingWithDetails[]> {
  if (DEMO_MODE) return getDemoVulnerabilities() as unknown as FindingWithDetails[];

  const parsed = GetFindingsSchema.safeParse(filters ?? {});
  if (!parsed.success) return [];

  const supabase = createClient();
  let query = supabase
    .from('findings')
    .select('*, projects(id, name), scans(id, status, scan_types)')
    .order('severity', { ascending: true }) // critical first
    .order('created_at', { ascending: false });

  if (parsed.data.project_id) query = query.eq('project_id', parsed.data.project_id);
  if (parsed.data.severity) query = query.eq('severity', parsed.data.severity);
  if (parsed.data.status) query = query.eq('status', parsed.data.status);
  if (parsed.data.category) query = query.eq('category', parsed.data.category);

  const from = (parsed.data.page - 1) * parsed.data.per_page;
  query = query.range(from, from + parsed.data.per_page - 1);

  const { data, error } = await query;
  if (error) return [];
  return (data ?? []) as FindingWithDetails[];
}

// ─── Get Finding by ID ────────────────────────────────────────
export async function getFindingById(id: string): Promise<FindingWithDetails | null> {
  if (DEMO_MODE) {
    const vulns = getDemoVulnerabilities();
    const v = vulns.find((v: any) => v.id === id) ?? vulns[0];
    return v as unknown as FindingWithDetails;
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from('findings')
    .select('*, projects(id, name), scans(id, status, scan_types)')
    .eq('id', id)
    .single();

  if (error) return null;
  return data as FindingWithDetails;
}

// ─── Update Finding Status ────────────────────────────────────
export async function updateFindingStatus(
  prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = UpdateFindingStatusSchema.safeParse({
    finding_id: formData.get('finding_id'),
    status: formData.get('status'),
  });

  if (!parsed.success) return { message: parsed.error.issues[0].message };

  if (DEMO_MODE) return { success: true };

  const supabase = createClient();
  const { data: finding } = await supabase
    .from('findings').select('project_id, projects(organization_id)').eq('id', parsed.data.finding_id).single();

  const orgId = (finding?.projects as any)?.organization_id;
  if (orgId) await requireRole(orgId, 'security_lead');

  const isResolved = parsed.data.status === 'resolved';
  const { error } = await supabase.from('findings').update({
    status: parsed.data.status,
    resolved_at: isResolved ? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
  }).eq('id', parsed.data.finding_id);

  if (error) return { message: error.message };

  await logAudit({
    action: 'finding.status_changed',
    resourceType: 'finding', resourceId: parsed.data.finding_id,
    metadata: { status: parsed.data.status },
  });

  revalidatePath(`/findings/${parsed.data.finding_id}`);
  return { success: true };
}

// ─── Assign Finding ───────────────────────────────────────────
export async function assignFinding(
  prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = AssignFindingSchema.safeParse({
    finding_id: formData.get('finding_id'),
    user_id: formData.get('user_id') || null,
  });

  if (!parsed.success) return { message: parsed.error.issues[0].message };
  if (DEMO_MODE) return { success: true };

  const supabase = createClient();
  const { error } = await supabase.from('findings').update({
    assigned_to: parsed.data.user_id,
    updated_at: new Date().toISOString(),
  }).eq('id', parsed.data.finding_id);

  if (error) return { message: error.message };

  await logAudit({
    action: 'finding.assigned',
    resourceType: 'finding', resourceId: parsed.data.finding_id,
  });

  revalidatePath(`/findings/${parsed.data.finding_id}`);
  return { success: true };
}

// ─── Add Finding Comment ──────────────────────────────────────
export async function addFindingComment(
  prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = AddFindingCommentSchema.safeParse({
    finding_id: formData.get('finding_id'),
    body: formData.get('body'),
  });

  if (!parsed.success) return { message: parsed.error.issues[0].message };
  if (DEMO_MODE) return { success: true };

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { message: 'Not authenticated' };

  const { error } = await supabase.from('finding_comments').insert({
    finding_id: parsed.data.finding_id,
    user_id: user.id,
    body: parsed.data.body,
  });

  if (error) return { message: error.message };

  await logAudit({ action: 'finding.commented', resourceType: 'finding', resourceId: parsed.data.finding_id });

  revalidatePath(`/findings/${parsed.data.finding_id}`);
  return { success: true };
}

// ─── Get Finding Comments ─────────────────────────────────────
export async function getFindingComments(findingId: string): Promise<FindingComment[]> {
  if (DEMO_MODE) return [];

  const supabase = createClient();
  const { data } = await supabase
    .from('finding_comments')
    .select('*')
    .eq('finding_id', findingId)
    .order('created_at', { ascending: true });

  return (data ?? []) as FindingComment[];
}

// ─── Get Project Risk Score ───────────────────────────────────
export async function getProjectRiskScore(projectId: string): Promise<number> {
  if (DEMO_MODE) return 42;

  const supabase = createClient();
  const { data } = await supabase
    .from('projects').select('risk_score').eq('id', projectId).single();

  return data?.risk_score ?? 0;
}

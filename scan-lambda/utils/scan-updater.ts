// scan-lambda/utils/scan-updater.ts
// Update scan status, progress, and metadata in Supabase

import { getSupabase } from './supabase-client';

export async function updateStatus(
  scanId: string,
  status: string,
  percent: number,
  phase: string
) {
  await getSupabase()
    .from('scans')
    .update({ status, percent_complete: percent, current_phase: phase, started_at: new Date().toISOString() })
    .eq('id', scanId);
}

export async function updatePhase(scanId: string, phase: string, percent: number) {
  await getSupabase()
    .from('scans')
    .update({ current_phase: phase, percent_complete: Math.min(Math.round(percent), 99) })
    .eq('id', scanId);
}

export async function updateRepoInfo(
  scanId: string,
  info: {
    totalFiles: number;
    totalBytes: number;
    languages: string[];
    frameworks: string[];
  }
) {
  await getSupabase()
    .from('scans')
    .update({
      repo_file_count: info.totalFiles,
      repo_size_bytes: info.totalBytes,
      languages_detected: info.languages,
      frameworks_detected: info.frameworks,
    })
    .eq('id', scanId);
}

export async function incrementCounts(scanId: string, severity: string) {
  const colMap: Record<string, string> = {
    critical: 'critical_count',
    high: 'high_count',
    medium: 'medium_count',
    low: 'low_count',
    info: 'informational_count',
    informational: 'informational_count',
  };
  const col = colMap[severity.toLowerCase()];
  if (!col) return;

  // Use RPC to safely increment
  await getSupabase().rpc('increment_scan_count', { scan_id: scanId, col_name: col });
}

export async function complete(
  scanId: string,
  enginesRun: string[],
  enginesSkipped: string[]
) {
  await getSupabase()
    .from('scans')
    .update({
      status: 'completed',
      percent_complete: 100,
      current_phase: 'Complete',
      completed_at: new Date().toISOString(),
      engines_run: enginesRun,
      engines_skipped: enginesSkipped,
    })
    .eq('id', scanId);
}

export async function fail(scanId: string, message: string) {
  await getSupabase()
    .from('scans')
    .update({
      status: 'failed',
      percent_complete: 100,
      current_phase: 'Failed',
      completed_at: new Date().toISOString(),
      error_message: message,
    })
    .eq('id', scanId);
}

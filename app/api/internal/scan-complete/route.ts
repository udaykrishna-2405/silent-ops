// app/api/internal/scan-complete/route.ts
// Internal webhook: Lambda calls this when scan finishes
// Protected by INTERNAL_API_SECRET header

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

function verifyInternalSecret(request: NextRequest): boolean {
  const secret = request.headers.get('x-internal-secret');
  const expected = process.env.INTERNAL_API_SECRET;
  if (!expected) return false;
  return secret === expected;
}

export async function POST(request: NextRequest) {
  if (!verifyInternalSecret(request)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const {
      scanId,
      status,
      errorMessage,
      enginesRun,
      enginesSkipped,
      repoFileCount,
      repoSizeBytes,
      languagesDetected,
      frameworksDetected,
      durationSeconds,
    } = body;

    if (!scanId) {
      return NextResponse.json({ error: 'scanId required' }, { status: 400 });
    }

    const supabase = createClient();

    // Final scan update
    const { error } = await supabase
      .from('scans')
      .update({
        status: status ?? 'completed',
        percent_complete: 100,
        current_phase: status === 'failed' ? 'Failed' : 'Complete',
        completed_at: new Date().toISOString(),
        duration_seconds: durationSeconds ?? null,
        engines_run: enginesRun ?? [],
        engines_skipped: enginesSkipped ?? [],
        repo_file_count: repoFileCount ?? null,
        repo_size_bytes: repoSizeBytes ?? null,
        languages_detected: languagesDetected ?? [],
        frameworks_detected: frameworksDetected ?? [],
        error_message: errorMessage ?? null,
      })
      .eq('id', scanId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Re-compute finding counts from findings table
    const { data: counts } = await supabase
      .from('findings')
      .select('severity')
      .eq('scan_id', scanId);

    if (counts) {
      const summary = counts.reduce(
        (acc, f) => {
          acc[f.severity] = (acc[f.severity] ?? 0) + 1;
          return acc;
        },
        {} as Record<string, number>
      );

      await supabase
        .from('scans')
        .update({
          critical_count: summary.critical ?? 0,
          high_count: summary.high ?? 0,
          medium_count: summary.medium ?? 0,
          low_count: summary.low ?? 0,
          informational_count: summary.info ?? 0,
          finding_counts: {
            critical: summary.critical ?? 0,
            high: summary.high ?? 0,
            medium: summary.medium ?? 0,
            low: summary.low ?? 0,
            info: summary.info ?? 0,
          },
        })
        .eq('id', scanId);
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

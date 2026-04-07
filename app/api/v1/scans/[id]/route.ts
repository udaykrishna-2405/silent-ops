// app/api/v1/scans/[id]/route.ts
// Public API: Get scan status

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createHash } from 'crypto';

async function verifyApiKeyRead(
  authHeader: string | null,
  supabase: ReturnType<typeof createClient>
): Promise<{ orgId: string } | null> {
  if (!authHeader?.startsWith('Bearer ')) return null;
  const key = authHeader.slice(7);
  const keyHash = createHash('sha256').update(key).digest('hex');

  const { data } = await supabase
    .from('api_keys')
    .select('organization_id, scopes, expires_at')
    .eq('key_hash', keyHash)
    .single();

  if (!data) return null;
  if (data.expires_at && new Date(data.expires_at) < new Date()) return null;
  if (!data.scopes?.includes('scan:read') && !data.scopes?.includes('scan:create')) return null;

  return { orgId: data.organization_id };
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = createClient();
    const identity = await verifyApiKeyRead(
      request.headers.get('Authorization'),
      supabase
    );

    if (!identity) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: scan } = await supabase
      .from('scans')
      .select(`
        id, status, scan_types, percent_complete, current_phase,
        critical_count, high_count, medium_count, low_count, informational_count,
        started_at, completed_at, created_at, duration_seconds,
        error_message, target_url, branch,
        projects!inner(organization_id)
      `)
      .eq('id', params.id)
      .single();

    if (!scan) {
      return NextResponse.json({ error: 'Scan not found' }, { status: 404 });
    }

    const projectOrgId = (scan as any).projects?.organization_id;
    if (projectOrgId !== identity.orgId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    return NextResponse.json({
      id: scan.id,
      status: scan.status,
      scanTypes: scan.scan_types,
      progress: scan.percent_complete,
      currentPhase: scan.current_phase,
      findings: {
        critical: scan.critical_count,
        high: scan.high_count,
        medium: scan.medium_count,
        low: scan.low_count,
        info: scan.informational_count,
      },
      startedAt: scan.started_at,
      completedAt: scan.completed_at,
      createdAt: scan.created_at,
      durationSeconds: scan.duration_seconds,
      errorMessage: scan.error_message,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

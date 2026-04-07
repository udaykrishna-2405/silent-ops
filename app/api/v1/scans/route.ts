// app/api/v1/scans/route.ts
// Public API: Create scan via API key

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { queueScanJob } from '@/lib/aws/sqs';
import { createHash } from 'crypto';

async function verifyApiKey(
  authHeader: string | null,
  supabase: ReturnType<typeof createClient>
): Promise<{ orgId: string; userId: string } | null> {
  if (!authHeader?.startsWith('Bearer ')) return null;
  const key = authHeader.slice(7);
  const keyHash = createHash('sha256').update(key).digest('hex');

  const { data } = await supabase
    .from('api_keys')
    .select('id, organization_id, user_id, scopes, expires_at')
    .eq('key_hash', keyHash)
    .single();

  if (!data) return null;
  if (data.expires_at && new Date(data.expires_at) < new Date()) return null;
  if (!data.scopes?.includes('scan:create')) return null;

  await supabase
    .from('api_keys')
    .update({ last_used_at: new Date().toISOString() })
    .eq('id', data.id);

  return { orgId: data.organization_id, userId: data.user_id };
}

export async function POST(request: NextRequest) {
  try {
    const supabase = createClient();
    const authHeader = request.headers.get('Authorization');
    const identity = await verifyApiKey(authHeader, supabase);

    if (!identity) {
      return NextResponse.json({ error: 'Invalid or expired API key' }, { status: 401 });
    }

    const body = await request.json();
    const { projectId, scanTypes, targetUrl, branch, sourceId, scanConfig } = body;

    if (!projectId || !scanTypes?.length) {
      return NextResponse.json(
        { error: 'projectId and scanTypes are required' },
        { status: 400 }
      );
    }

    // Verify project belongs to org
    const { data: project } = await supabase
      .from('projects')
      .select('id, organization_id, name')
      .eq('id', projectId)
      .eq('organization_id', identity.orgId)
      .single();

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    // Create scan record
    const { data: scan, error } = await supabase
      .from('scans')
      .insert({
        project_id: projectId,
        source_id: sourceId ?? null,
        triggered_by: identity.userId,
        trigger: 'api',
        status: 'queued',
        scan_types: scanTypes,
        branch: branch ?? null,
        target_url: targetUrl ?? null,
        scan_config: scanConfig ?? {},
        percent_complete: 0,
        current_phase: 'Queued',
        finding_counts: { critical: 0, high: 0, medium: 0, low: 0, info: 0 },
      })
      .select('id')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Queue on SQS
    const messageId = await queueScanJob({
      scanId: scan.id,
      projectId,
      orgId: identity.orgId,
      sourceType: targetUrl ? 'url' : 'github',
      sourceConfig: targetUrl ? { targetUrl } : { repoFullName: '', branch: branch ?? 'main', accessTokenEncrypted: '', githubConnectionId: '' },
      enabledEngines: scanTypes,
      scanConfig: scanConfig ?? {},
    });

    await supabase
      .from('scans')
      .update({ sqs_message_id: messageId })
      .eq('id', scan.id);

    return NextResponse.json(
      { scanId: scan.id, status: 'queued', message: 'Scan queued successfully' },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

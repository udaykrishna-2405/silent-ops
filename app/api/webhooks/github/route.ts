// app/api/webhooks/github/route.ts
// GitHub webhook handler — push and PR events trigger scans

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { queueScanJob } from '@/lib/aws/sqs';
import { createHmac, timingSafeEqual } from 'crypto';

function verifyGitHubSignature(
  body: string,
  signature: string | null,
  secret: string
): boolean {
  if (!signature) return false;
  const expected = `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;
  try {
    return timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  const text = await request.text();
  const signature = request.headers.get('x-hub-signature-256');
  const event = request.headers.get('x-github-event');

  const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET;
  if (webhookSecret && !verifyGitHubSignature(text, signature, webhookSecret)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  if (!event || !['push', 'pull_request'].includes(event)) {
    return NextResponse.json({ received: true, skipped: true });
  }

  try {
    const payload = JSON.parse(text);
    const repoFullName: string = payload.repository?.full_name;
    const branch: string =
      event === 'push'
        ? (payload.ref ?? '').replace('refs/heads/', '')
        : payload.pull_request?.head?.ref ?? 'main';

    if (!repoFullName) {
      return NextResponse.json({ received: true, skipped: true });
    }

    // Find project source that matches this repo
    const supabase = createClient();
    const { data: sources } = await supabase
      .from('project_sources')
      .select(`
        id, project_id, selected_branch,
        projects(id, organization_id, name)
      `)
      .eq('repo_full_name', repoFullName);

    if (!sources?.length) {
      return NextResponse.json({ received: true, message: 'No matching project source' });
    }

    for (const source of sources) {
      // Only scan matching branch for push events
      if (event === 'push' && source.selected_branch !== branch) continue;

      const project = (source as any).projects;
      if (!project) continue;

      // Get github connection for this project
      const { data: conn } = await supabase
        .from('github_connections')
        .select('id, access_token_encrypted')
        .eq('project_id', source.project_id)
        .single();

      const { data: scan } = await supabase
        .from('scans')
        .insert({
          project_id: source.project_id,
          source_id: source.id,
          trigger: event === 'pull_request' ? 'webhook_pr' : 'webhook_push',
          status: 'queued',
          scan_types: ['sast', 'secrets', 'sca'],
          branch,
          commit_sha: payload.after ?? payload.pull_request?.head?.sha,
          percent_complete: 0,
          current_phase: 'Queued',
          finding_counts: { critical: 0, high: 0, medium: 0, low: 0, info: 0 },
        })
        .select('id')
        .single();

      if (!scan) continue;

      await queueScanJob({
        scanId: scan.id,
        projectId: source.project_id,
        orgId: project.organization_id ?? '',
        sourceType: 'github',
        sourceConfig: {
          repoFullName,
          branch,
          accessTokenEncrypted: conn?.access_token_encrypted ?? '',
          githubConnectionId: conn?.id ?? '',
        },
        enabledEngines: ['sast', 'secrets', 'sca'],
        scanConfig: {},
      });
    }

    return NextResponse.json({ received: true, triggered: sources.length });
  } catch (err: any) {
    console.error('Webhook error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

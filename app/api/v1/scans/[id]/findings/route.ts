// app/api/v1/scans/[id]/findings/route.ts
// Public API: Get findings for a scan (paginated)

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createHash } from 'crypto';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = createClient();
    const authHeader = request.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const key = authHeader.slice(7);
    const keyHash = createHash('sha256').update(key).digest('hex');
    const { data: apiKey } = await supabase
      .from('api_keys')
      .select('organization_id, scopes')
      .eq('key_hash', keyHash)
      .single();

    if (!apiKey?.scopes?.includes('scan:read') && !apiKey?.scopes?.includes('scan:create')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') ?? '1', 10);
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '25', 10), 100);
    const severity = searchParams.get('severity');
    const offset = (page - 1) * limit;

    let query = supabase
      .from('findings')
      .select(`
        id, category, severity, status, title, description,
        file_path, line_start, line_end, url, fingerprint,
        cwe_ids, cvss_score, cve_id, rule_id, remediation,
        created_at
      `, { count: 'exact' })
      .eq('scan_id', params.id)
      .order('severity', { ascending: true })
      .range(offset, offset + limit - 1);

    if (severity) query = query.eq('severity', severity);

    const { data, count, error } = await query;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({
      findings: data ?? [],
      pagination: {
        page,
        limit,
        total: count ?? 0,
        totalPages: Math.ceil((count ?? 0) / limit),
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

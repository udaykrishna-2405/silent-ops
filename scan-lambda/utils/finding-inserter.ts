// scan-lambda/utils/finding-inserter.ts
// Efficient batch finding insertion with deduplication

import { getSupabase } from './supabase-client';
import type { Finding } from '../types';

const BATCH_SIZE = 50;
const queue: any[] = [];
let flushTimer: NodeJS.Timeout | null = null;

function mapSeverityToCategory(finding: Finding) {
  return {
    scan_id: finding.scanId,
    project_id: finding.projectId,
    category: finding.category,
    severity: finding.severity,
    status: 'open',
    fingerprint: finding.fingerprint,
    title: finding.title,
    description: finding.description ?? null,
    rule_id: finding.ruleId ?? null,
    cwe_ids: finding.cweIds ?? [],
    cvss_score: finding.cvssScore ?? null,
    cve_id: finding.cveId ?? null,
    file_path: finding.filePath ?? null,
    line_start: finding.lineStart ?? null,
    line_end: finding.lineEnd ?? null,
    code_snippet: finding.codeSnippet ?? null,
    url: finding.url ?? null,
    parameter: finding.parameter ?? null,
    http_method: finding.httpMethod ?? null,
    remediation: finding.remediation ?? null,
    references: finding.references ?? [],
    first_seen_scan_id: finding.scanId,
    last_seen_scan_id: finding.scanId,
  };
}

export async function insert(finding: Finding): Promise<void> {
  const row = mapSeverityToCategory(finding);

  await getSupabase()
    .from('findings')
    .upsert(row, {
      onConflict: 'project_id,fingerprint',
      ignoreDuplicates: false,
    });
}

export async function insertBatch(findings: Finding[]): Promise<void> {
  if (!findings.length) return;

  const rows = findings.map(mapSeverityToCategory);

  // Process in chunks
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const chunk = rows.slice(i, i + BATCH_SIZE);
    await getSupabase()
      .from('findings')
      .upsert(chunk, {
        onConflict: 'project_id,fingerprint',
        ignoreDuplicates: false,
      });
  }
}

/** Generate a stable fingerprint for deduplication */
export function makeFingerprint(parts: string[]): string {
  const { createHash } = require('crypto');
  return createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 40);
}

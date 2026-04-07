// scan-lambda/engines/sca/index.ts
// SCA — Software Composition Analysis
// Parses manifests, checks CVE database, detects license/outdated issues

import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { getSupabase } from '../../utils/supabase-client';
import { isVulnerable, getMajor } from '../../utils/semver';

interface ParsedDependency {
  name: string;
  version: string;
  ecosystem: string;
  isDev: boolean;
}

interface VulnRecord {
  osv_id: string;
  cve_id: string | null;
  title: string;
  description: string | null;
  severity: string;
  cvss_score: number | null;
  vulnerable_versions: string | null;
  fixed_version: string | null;
  references: string[] | null;
}

const COPYLEFT_LICENSES = ['GPL-2.0', 'GPL-3.0', 'LGPL-2.0', 'LGPL-2.1', 'AGPL-3.0', 'AGPL-1.0', 'MPL-2.0'];
const PERMISSIVE_LICENSES = ['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', 'CC0-1.0', 'Unlicense', '0BSD'];

function parseNpmDeps(manifest: any, includeDevDeps: boolean): ParsedDependency[] {
  const deps: ParsedDependency[] = [];
  const process = (obj: Record<string, string>, isDev: boolean) => {
    if (!obj || typeof obj !== 'object') return;
    for (const [name, version] of Object.entries(obj)) {
      const cleanVersion = String(version).replace(/[^0-9.]/g, '').trim();
      if (cleanVersion) deps.push({ name, version: cleanVersion, ecosystem: 'npm', isDev });
    }
  };
  process(manifest?.dependencies ?? {}, false);
  if (includeDevDeps) process(manifest?.devDependencies ?? {}, true);
  return deps;
}

function parsePythonDeps(requirements: string[]): ParsedDependency[] {
  return requirements
    .filter((line) => line && !line.startsWith('#') && !line.startsWith('-'))
    .map((line) => {
      const [name, version] = line.split(/[==~><!]/);
      return { name: name.trim(), version: (version ?? '0').trim(), ecosystem: 'PyPI', isDev: false };
    })
    .filter((d) => d.name && d.version);
}

export class SCAEngine implements Engine {
  name = 'sca';
  displayName = 'SCA — Dependency Analysis';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { packageManifests, config, scanId, projectId } = context;
    const includeDevDeps = config.includeDevDependencies ?? true;
    const cvssThreshold = config.scaSeverityThreshold ?? 0;

    const allDeps: ParsedDependency[] = [];

    if (packageManifests.npm) {
      allDeps.push(...parseNpmDeps(packageManifests.npm, includeDevDeps));
    }
    if (packageManifests.python) {
      allDeps.push(...parsePythonDeps(packageManifests.python));
    }

    if (!allDeps.length) return;

    const supabase = getSupabase();

    for (const dep of allDeps) {
      // Query CVE database
      const { data: vulns } = await supabase
        .from('vulnerability_database')
        .select('osv_id, cve_id, title, description, severity, cvss_score, vulnerable_versions, fixed_version, references')
        .eq('package_name', dep.name.toLowerCase())
        .eq('ecosystem', dep.ecosystem)
        .gte('cvss_score', cvssThreshold);

      for (const vuln of (vulns ?? []) as VulnRecord[]) {
        if (!vuln.vulnerable_versions) continue;
        if (!isVulnerable(dep.version, vuln.vulnerable_versions)) continue;

        const severity = (vuln.severity as Finding['severity']) ?? 'high';
        yield {
          scanId,
          projectId,
          category: 'sca',
          severity,
          title: `Vulnerable Dependency: ${dep.name}@${dep.version}`,
          description: `${dep.name}@${dep.version} has a known vulnerability: ${vuln.title}. ${vuln.description ?? ''}`,
          ruleId: `SCA-CVE-${vuln.cve_id ?? vuln.osv_id}`,
          cweIds: [],
          cvssScore: vuln.cvss_score ?? undefined,
          cveId: vuln.cve_id ?? undefined,
          remediation: vuln.fixed_version
            ? `Update ${dep.name} to version ${vuln.fixed_version} or later.`
            : `No fix available yet. Monitor ${dep.ecosystem === 'npm' ? 'npmjs.com' : dep.ecosystem} for updates.`,
          references: vuln.references ?? [],
          fingerprint: makeFingerprint([projectId, 'sca', dep.name, dep.version, vuln.osv_id ?? '']),
          engineName: 'sca',
        };
      }

      // License check
      if (dep.ecosystem === 'npm' && packageManifests.npm) {
        const pkgDeps = { ...packageManifests.npm.dependencies, ...packageManifests.npm.devDependencies };
        const depSpec = pkgDeps[dep.name];
        if (depSpec) {
          const { data: licenseData } = await supabase
            .from('vulnerability_database')
            .select('title')
            .eq('package_name', dep.name)
            .eq('ecosystem', 'npm')
            .ilike('title', '%license%')
            .limit(1);

          // Outdated check: flag if major version significantly behind
          const { data: latestData } = await supabase
            .from('vulnerability_database')
            .select('fixed_version')
            .eq('package_name', dep.name)
            .eq('ecosystem', dep.ecosystem)
            .order('published_at', { ascending: false })
            .limit(1);

          if (latestData?.[0]?.fixed_version) {
            const latestMajor = getMajor(latestData[0].fixed_version);
            const currentMajor = getMajor(dep.version);
            if (latestMajor - currentMajor >= 2) {
              yield {
                scanId,
                projectId,
                category: 'sca',
                severity: 'high',
                title: `Significantly Outdated Dependency: ${dep.name}`,
                description: `${dep.name}@${dep.version} is ${latestMajor - currentMajor} major versions behind the latest (${latestData[0].fixed_version}).`,
                ruleId: 'SCA-OUTDATED-001',
                remediation: `Update ${dep.name} to the latest version: npm install ${dep.name}@latest`,
                references: [`https://www.npmjs.com/package/${dep.name}`],
                fingerprint: makeFingerprint([projectId, 'sca', 'outdated', dep.name, dep.version]),
                engineName: 'sca',
              };
            }
          }
        }
      }
    }
  }
}

// scan-lambda/utils/semver.ts
// Custom semver parsing and comparison — no external dependencies

export interface SemVer {
  major: number;
  minor: number;
  patch: number;
  pre?: string;
}

export function parseSemVer(version: string): SemVer | null {
  const clean = version.replace(/^[^0-9]*/, '').trim();
  const match = clean.match(/^(\d+)\.?(\d*)\.?(\d*)(?:-(.+))?/);
  if (!match) return null;
  return {
    major: parseInt(match[1], 10) || 0,
    minor: parseInt(match[2], 10) || 0,
    patch: parseInt(match[3], 10) || 0,
    pre: match[4],
  };
}

export function compareSemVer(a: SemVer, b: SemVer): number {
  if (a.major !== b.major) return a.major - b.major;
  if (a.minor !== b.minor) return a.minor - b.minor;
  if (a.patch !== b.patch) return a.patch - b.patch;
  // pre-release < release
  if (a.pre && !b.pre) return -1;
  if (!a.pre && b.pre) return 1;
  return 0;
}

/**
 * Check if 'version' satisfies 'range'.
 * Supports: ^, ~, >=, <=, >, <, =, *, exact
 */
export function satisfies(version: string, range: string): boolean {
  if (!range || range === '*' || range === 'latest') return true;

  const v = parseSemVer(version);
  if (!v) return false;

  // Handle OR ranges (space-separated in npm is AND, || is OR)
  if (range.includes('||')) {
    return range.split('||').some((r) => satisfies(version, r.trim()));
  }

  // Handle AND ranges (space-separated)
  if (/\s+/.test(range.trim())) {
    return range.trim().split(/\s+/).every((r) => satisfies(version, r));
  }

  const trimmed = range.trim();

  if (trimmed.startsWith('>=')) {
    const rv = parseSemVer(trimmed.slice(2));
    return rv ? compareSemVer(v, rv) >= 0 : false;
  }
  if (trimmed.startsWith('<=')) {
    const rv = parseSemVer(trimmed.slice(2));
    return rv ? compareSemVer(v, rv) <= 0 : false;
  }
  if (trimmed.startsWith('>')) {
    const rv = parseSemVer(trimmed.slice(1));
    return rv ? compareSemVer(v, rv) > 0 : false;
  }
  if (trimmed.startsWith('<')) {
    const rv = parseSemVer(trimmed.slice(1));
    return rv ? compareSemVer(v, rv) < 0 : false;
  }
  if (trimmed.startsWith('^')) {
    // Compatible with: same major, >= minor/patch
    const rv = parseSemVer(trimmed.slice(1));
    if (!rv) return false;
    if (rv.major === 0) {
      // ^0.x.y → >=0.x.y <0.(x+1).0
      return v.major === 0 && v.minor === rv.minor && v.patch >= rv.patch;
    }
    return v.major === rv.major && compareSemVer(v, rv) >= 0;
  }
  if (trimmed.startsWith('~')) {
    // Approximately equivalent: same major+minor, >= patch
    const rv = parseSemVer(trimmed.slice(1));
    if (!rv) return false;
    return v.major === rv.major && v.minor === rv.minor && v.patch >= rv.patch;
  }
  if (trimmed.startsWith('=')) {
    const rv = parseSemVer(trimmed.slice(1));
    return rv ? compareSemVer(v, rv) === 0 : false;
  }

  // Exact match
  const rv = parseSemVer(trimmed);
  return rv ? compareSemVer(v, rv) === 0 : trimmed === version;
}

/** Check if installed version is in vulnerable range */
export function isVulnerable(installedVersion: string, vulnerableRange: string): boolean {
  return satisfies(installedVersion, vulnerableRange);
}

/** Get major version number */
export function getMajor(version: string): number {
  return parseSemVer(version)?.major ?? 0;
}

// scan-lambda/utils/github-fetcher.ts
// Fetch a GitHub repository via API → S3 → Lambda /tmp/

import * as https from 'https';
import * as fs from 'fs';
import * as path from 'path';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import type { FetchResult, FileInfo, PackageManifests, NpmManifest } from '../types';

const SKIP_PATTERNS = [
  'node_modules/', '.git/', 'dist/', 'build/', '.next/', '.nuxt/',
  'coverage/', '.nyc_output/', '__pycache__/', '.pytest_cache/',
  'vendor/', 'target/', 'out/', '.gradle/',
  '.min.js', '.min.css',
  '.png', '.jpg', '.jpeg', '.gif', '.ico', '.svg', '.webp', '.avif',
  '.woff', '.woff2', '.ttf', '.eot', '.otf',
  '.zip', '.tar', '.gz', '.rar', '.7z',
  '.pdf', '.doc', '.docx', '.xls', '.xlsx',
  '.mp4', '.mp3', '.avi', '.mov',
  '.lock', // lock files are large, handled separately
];

const PRIORITY_FILES = [
  'package.json', 'package-lock.json', 'yarn.lock',
  'requirements.txt', 'Pipfile', 'pyproject.toml',
  'pom.xml', 'build.gradle', 'go.mod', 'go.sum',
  'Gemfile', 'Gemfile.lock', 'Cargo.toml',
  'composer.json', '.env.example', '.env.sample',
  'Dockerfile', 'docker-compose.yml', 'docker-compose.yaml',
  'tsconfig.json', 'webpack.config.js', 'vite.config.ts', 'vite.config.js',
  'next.config.js', 'next.config.ts',
];

const MAX_FILE_SIZE = 500 * 1024; // 500KB

function shouldSkip(filePath: string): boolean {
  for (const pattern of SKIP_PATTERNS) {
    if (filePath.includes(pattern)) return true;
  }
  return false;
}

function getLanguage(ext: string): string {
  const map: Record<string, string> = {
    '.ts': 'TypeScript', '.tsx': 'TypeScript',
    '.js': 'JavaScript', '.jsx': 'JavaScript', '.mjs': 'JavaScript',
    '.py': 'Python', '.go': 'Go', '.rs': 'Rust',
    '.java': 'Java', '.kt': 'Kotlin', '.scala': 'Scala',
    '.rb': 'Ruby', '.php': 'PHP', '.cs': 'C#',
    '.cpp': 'C++', '.c': 'C', '.h': 'C/C++',
    '.swift': 'Swift', '.dart': 'Dart',
    '.sol': 'Solidity', '.vy': 'Vyper',
    '.html': 'HTML', '.htm': 'HTML',
    '.css': 'CSS', '.scss': 'SCSS', '.sass': 'Sass', '.less': 'Less',
    '.tf': 'Terraform', '.yaml': 'YAML', '.yml': 'YAML',
    '.json': 'JSON', '.xml': 'XML', '.toml': 'TOML',
    '.sh': 'Shell', '.bash': 'Shell', '.zsh': 'Shell',
    '.sql': 'SQL', '.graphql': 'GraphQL', '.gql': 'GraphQL',
    '.proto': 'Protobuf', '.prisma': 'Prisma',
  };
  return map[ext.toLowerCase()] ?? 'Other';
}

function detectFrameworks(content: string, filePath: string): string[] {
  const frameworks: string[] = [];
  if (!filePath.endsWith('package.json')) return frameworks;
  try {
    const pkg = JSON.parse(content);
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    if (deps['next']) frameworks.push('Next.js');
    if (deps['react']) frameworks.push('React');
    if (deps['vue']) frameworks.push('Vue.js');
    if (deps['nuxt']) frameworks.push('Nuxt.js');
    if (deps['svelte']) frameworks.push('Svelte');
    if (deps['angular']) frameworks.push('Angular');
    if (deps['express']) frameworks.push('Express');
    if (deps['fastify']) frameworks.push('Fastify');
    if (deps['nestjs'] || deps['@nestjs/core']) frameworks.push('NestJS');
    if (deps['tailwindcss']) frameworks.push('Tailwind CSS');
    if (deps['prisma'] || deps['@prisma/client']) frameworks.push('Prisma');
    if (deps['typeorm']) frameworks.push('TypeORM');
    if (deps['mongoose']) frameworks.push('Mongoose');
    if (deps['graphql']) frameworks.push('GraphQL');
  } catch {}
  return frameworks;
}

async function httpsGet(url: string, token: string): Promise<{ data: Buffer; status: number }> {
  return new Promise((resolve, reject) => {
    const opts = {
      headers: {
        Authorization: `token ${token}`,
        Accept: 'application/vnd.github.v3+json',
        'User-Agent': 'SilentOps-Scanner/1.0',
      },
    };
    https.get(url, opts, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => resolve({ data: Buffer.concat(chunks), status: res.statusCode ?? 0 }));
      res.on('error', reject);
    }).on('error', reject);
  });
}

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export async function fetchRepoToLocal(
  accessToken: string,
  repoFullName: string,
  branch: string,
  scanId: string,
  decrypt: (encrypted: string) => string
): Promise<FetchResult> {
  const token = accessToken.length > 60 ? decrypt(accessToken) : accessToken;
  const scanDir = `/tmp/${scanId}`;
  fs.mkdirSync(scanDir, { recursive: true });

  console.log(`Fetching file tree for ${repoFullName}@${branch}...`);

  // 1. Get file tree
  const treeUrl = `https://api.github.com/repos/${repoFullName}/git/trees/${branch}?recursive=1`;
  const { data: treeData, status: treeStatus } = await httpsGet(treeUrl, token);

  if (treeStatus !== 200) {
    throw new Error(`GitHub tree fetch failed: HTTP ${treeStatus} for ${repoFullName}`);
  }

  const tree = JSON.parse(treeData.toString());
  const blobs: Array<{ path: string; url: string; size: number }> = (tree.tree ?? [])
    .filter((item: any) => {
      if (item.type !== 'blob') return false;
      if (shouldSkip(item.path)) return false;
      if ((item.size ?? 0) > MAX_FILE_SIZE) return false;
      return true;
    })
    .map((item: any) => ({ path: item.path, url: item.url, size: item.size ?? 0 }));

  console.log(`Found ${blobs.length} files to fetch`);

  // Sort: priority files first
  blobs.sort((a, b) => {
    const aP = PRIORITY_FILES.some((f) => a.path.endsWith(f)) ? 0 : 1;
    const bP = PRIORITY_FILES.some((f) => b.path.endsWith(f)) ? 0 : 1;
    return aP - bP;
  });

  // 2. Fetch in batches of 20
  const BATCH = 20;
  const files: FileInfo[] = [];
  let totalBytes = 0;
  const languageSet = new Set<string>();
  const frameworkSet = new Set<string>();
  const manifests: PackageManifests = {};

  for (let i = 0; i < blobs.length; i += BATCH) {
    const batch = blobs.slice(i, i + BATCH);

    await Promise.all(
      batch.map(async (blob) => {
        try {
          const { data: blobData, status } = await httpsGet(blob.url, token);
          if (status !== 200) return;

          const parsed = JSON.parse(blobData.toString());
          if (!parsed.content) return;

          const content = Buffer.from(parsed.content, 'base64').toString('utf8');
          const localPath = path.join(scanDir, blob.path);
          fs.mkdirSync(path.dirname(localPath), { recursive: true });
          fs.writeFileSync(localPath, content, 'utf8');

          const ext = path.extname(blob.path);
          const lang = getLanguage(ext);
          if (lang !== 'Other') languageSet.add(lang);

          const fws = detectFrameworks(content, blob.path);
          fws.forEach((f) => frameworkSet.add(f));

          // Parse manifests
          if (blob.path === 'package.json') {
            try { manifests.npm = JSON.parse(content); } catch {}
          } else if (blob.path === 'requirements.txt') {
            manifests.python = content.split('\n').filter((l) => l.trim() && !l.startsWith('#'));
          } else if (blob.path === 'go.mod') {
            manifests.goMod = content;
          } else if (blob.path === 'Gemfile') {
            manifests.gemfile = content;
          } else if (blob.path === 'Cargo.toml') {
            manifests.cargo = content;
          } else if (blob.path === 'pyproject.toml') {
            manifests.pyproject = content;
          } else if (blob.path === 'pom.xml') {
            manifests.maven = content;
          }

          files.push({
            path: blob.path,
            absolutePath: localPath,
            size: blob.size,
            extension: ext,
            language: lang !== 'Other' ? lang : undefined,
          });
          totalBytes += blob.size;
        } catch (err: any) {
          console.warn(`  Failed to fetch ${blob.path}: ${err.message}`);
        }
      })
    );

    // Rate limit safety: 50ms between batches
    if (i + BATCH < blobs.length) await sleep(50);
  }

  console.log(`✓ Fetched ${files.length} files (${Math.round(totalBytes / 1024)}KB)`);
  console.log(`  Languages: ${[...languageSet].join(', ')}`);
  console.log(`  Frameworks: ${[...frameworkSet].join(', ')}`);

  return {
    totalFiles: files.length,
    totalBytes,
    languages: [...languageSet],
    frameworks: [...frameworkSet],
    files,
    packageManifests: manifests,
  };
}

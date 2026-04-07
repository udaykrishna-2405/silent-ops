// scan-lambda/utils/file-reader.ts
// File reading utilities for scan engines

import * as fs from 'fs';
import * as path from 'path';
import type { FileInfo } from '../types';

/** Read file content safely (returns null on error) */
export function readFile(absolutePath: string): string | null {
  try {
    return fs.readFileSync(absolutePath, 'utf8');
  } catch {
    return null;
  }
}

/** Read all source files under a directory, filtered by extensions */
export function readAllFiles(
  dir: string,
  extensions?: string[]
): Array<{ path: string; absolutePath: string; content: string; extension: string }> {
  const results: Array<{ path: string; absolutePath: string; content: string; extension: string }> = [];

  function walk(currentDir: string, relativePath: string) {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const relPath = relativePath ? `${relativePath}/${entry.name}` : entry.name;
      const absPath = path.join(currentDir, entry.name);

      if (entry.isDirectory()) {
        // Skip common non-source dirs
        if (['node_modules', '.git', 'dist', 'build', '.next', '__pycache__', 'vendor'].includes(entry.name)) continue;
        walk(absPath, relPath);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (extensions && !extensions.includes(ext)) continue;
        const content = readFile(absPath);
        if (content !== null) {
          results.push({ path: relPath, absolutePath: absPath, content, extension: ext });
        }
      }
    }
  }

  walk(dir, '');
  return results;
}

/** Extract lines around a given line number (for code snippets) */
export function getCodeSnippet(content: string, lineNumber: number, context = 3): string {
  const lines = content.split('\n');
  const start = Math.max(0, lineNumber - 1 - context);
  const end = Math.min(lines.length - 1, lineNumber - 1 + context);
  return lines
    .slice(start, end + 1)
    .map((line, i) => `${start + i + 1}: ${line}`)
    .join('\n');
}

/** CODE EXTENSIONS to analyze */
export const SOURCE_EXTENSIONS = [
  '.ts', '.tsx', '.js', '.jsx', '.mjs',
  '.py', '.rb', '.php', '.java', '.kt', '.scala',
  '.go', '.rs', '.cs', '.cpp', '.c', '.h',
  '.swift', '.dart', '.sol',
];

export const CONFIG_EXTENSIONS = [
  '.json', '.yaml', '.yml', '.toml', '.xml', '.tf', '.env',
];

export const TEMPLATE_EXTENSIONS = [
  '.html', '.htm', '.hbs', '.ejs', '.pug',
  '.jinja', '.jinja2', '.j2',
];

export const ALL_EXTENSIONS = [
  ...SOURCE_EXTENSIONS,
  ...CONFIG_EXTENSIONS,
  ...TEMPLATE_EXTENSIONS,
];

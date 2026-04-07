// scan-lambda/engines/portability-tester/index.ts
// Portability Testing Engine — checks cross-platform, Node.js version, and browser compat signals
import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { readAllFiles } from '../../utils/file-reader';

export class PortabilityTesterEngine implements Engine {
  name = 'portability_testing';
  displayName = 'Portability & Cross-Platform Testing';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { scanDir, scanId, projectId, packageManifests } = context;

    // 1. Node.js engine range check
    if (packageManifests.npm?.engines?.node) {
      const nodeRange = packageManifests.npm.engines.node;
      const tooOld = /^(\^?0\.|~?0\.|>=?\s*0\.|>=?\s*[1-9]\.|>=?\s*1[0-5]\.)/.test(nodeRange);
      if (tooOld) {
        yield {
          scanId, projectId, category: 'portability_testing', severity: 'medium',
          title: 'Package Requires Outdated Node.js Version',
          description: `package.json engines.node = "${nodeRange}" allows Node.js versions that are end-of-life. This creates security and compatibility risks in modern deployment environments.`,
          ruleId: 'PORT-NODE-EOL',
          remediation: 'Update engines.node to ">= 18.0.0" to ensure compatibility with LTS and modern runtime environments.',
          references: ['https://nodejs.org/en/about/previous-releases'],
          fingerprint: makeFingerprint([projectId, 'portability', 'node-eol', nodeRange]),
          engineName: this.name,
        };
      }
    }

    // 2. Windows path separators in source code
    const jsFiles = readAllFiles(scanDir, ['.ts', '.js', '.tsx', '.jsx']);
    for (const file of jsFiles) {
      if (/['"]\.\.[\/\\][^'"]+['"]/g.test(file.content) && /\\/g.test(file.content) && !/\\\\/g.test(file.content)) {
        yield {
          scanId, projectId, category: 'portability_testing', severity: 'low',
          title: 'Hardcoded Windows Path Separator Detected',
          description: `${file.path} may contain hardcoded backslash path separators. Use path.join() or path.resolve() for cross-platform compatibility.`,
          ruleId: 'PORT-WIN-PATH', filePath: file.path,
          remediation: 'Replace hardcoded backslash separators with path.join() or path.resolve() from the Node.js "path" module.',
          references: ['https://nodejs.org/api/path.html'],
          fingerprint: makeFingerprint([projectId, 'portability', 'win-path', file.path]),
          engineName: this.name,
        };
      }
    }

    // 3. Detect process.env.HOME (Unix-only) without fallback
    for (const file of jsFiles) {
      if (/process\.env\.HOME\b/.test(file.content) && !/process\.env\.(HOME|USERPROFILE)/.test(file.content)) {
        yield {
          scanId, projectId, category: 'portability_testing', severity: 'low',
          title: 'Unix-Only Environment Variable (HOME) Without Cross-Platform Fallback',
          description: `${file.path} uses process.env.HOME which is undefined on Windows. Use process.env.HOME ?? process.env.USERPROFILE for portability.`,
          ruleId: 'PORT-ENV-HOME', filePath: file.path,
          remediation: 'Use: const homeDir = require("os").homedir(); for platform-safe home directory resolution.',
          references: ['https://nodejs.org/api/os.html#oshomedir'],
          fingerprint: makeFingerprint([projectId, 'portability', 'env-home', file.path]),
          engineName: this.name,
        };
      }
    }

    // 4. missing "sideEffects" in package.json (tree-shaking portability)
    if (packageManifests.npm && !('sideEffects' in (packageManifests.npm as any))) {
      yield {
        scanId, projectId, category: 'portability_testing', severity: 'info',
        title: 'Missing "sideEffects" Field in package.json',
        description: 'package.json does not declare a "sideEffects" field. This prevents bundlers like Webpack/Rollup from tree-shaking the package optimally.',
        ruleId: 'PORT-SIDE-EFFECTS',
        remediation: 'Add "sideEffects": false to package.json if the package has no side effects, or list affected files explicitly.',
        references: ['https://webpack.js.org/guides/tree-shaking/#mark-the-file-as-side-effect-free'],
        fingerprint: makeFingerprint([projectId, 'portability', 'side-effects']),
        engineName: this.name,
      };
    }

    // 5. Detect __dirname/__filename usage in ESM context
    for (const file of jsFiles) {
      const isESM = /^import\s+/m.test(file.content) || /["']type["']:\s*["']module["']/.test(file.content);
      if (isESM && /\b__dirname\b|\b__filename\b/.test(file.content)) {
        yield {
          scanId, projectId, category: 'portability_testing', severity: 'medium',
          title: 'ESM Incompatibility: __dirname / __filename Used in ESM Module',
          description: `${file.path} uses __dirname or __filename which are not available in ES Modules. Use import.meta.url with new URL() instead.`,
          ruleId: 'PORT-ESM-DIRNAME', filePath: file.path,
          remediation: 'Replace __dirname with: const __dirname = new URL(".", import.meta.url).pathname;',
          references: ['https://nodejs.org/api/esm.html#importmetaurl'],
          fingerprint: makeFingerprint([projectId, 'portability', 'esm-dirname', file.path]),
          engineName: this.name,
        };
      }
    }
  }
}

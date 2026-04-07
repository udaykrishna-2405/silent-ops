// scan-lambda/engines/config-tester/index.ts
import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { readAllFiles } from '../../utils/file-reader';

export class ConfigTesterEngine implements Engine {
  name = 'configuration_testing';
  displayName = 'Configuration & Installation Testing';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { scanDir, scanId, projectId, files: fileInfos } = context;

    // Check for missing .env.example
    const hasEnvExample = fileInfos.some(f => f.path.endsWith('.env.example') || f.path.endsWith('.env.sample'));
    const hasEnvFile = fileInfos.some(f => f.path.endsWith('.env'));
    if (hasEnvFile && !hasEnvExample) {
      yield { scanId, projectId, category: 'configuration_testing', severity: 'medium', title: 'Missing .env.example File', description: 'A .env file exists but no .env.example template. New developers and deployments will not know required environment variables.', ruleId: 'CONFIG-ENV-EXAMPLE', remediation: 'Create a .env.example with all required variable names (values redacted). Commit it to source control.', references: ['https://12factor.net/config'], fingerprint: makeFingerprint([projectId, 'config', 'env-example']), engineName: this.name };
    }

    // Check .env committed to repo
    if (hasEnvFile) {
      const envFile = fileInfos.find(f => f.path === '.env' || f.path.endsWith('/.env'));
      if (envFile) {
        yield { scanId, projectId, category: 'configuration_testing', severity: 'critical', title: '.env File Committed to Repository', description: 'A .env file was found in the repository. This likely contains secrets that should never be in source control.', ruleId: 'CONFIG-ENV-COMMITTED', filePath: '.env', cweIds: ['CWE-312'], cvssScore: 9.8, remediation: 'Immediately add .env to .gitignore and remove it from git history: git rm --cached .env. Rotate all secrets in the file.', references: ['https://owasp.org/www-community/vulnerabilities/Exposure_of_Private_Information'], fingerprint: makeFingerprint([projectId, 'config', 'env-committed']), engineName: this.name };
      }
    }

    // Missing gitignore
    const hasGitignore = fileInfos.some(f => f.path === '.gitignore');
    if (!hasGitignore) {
      yield { scanId, projectId, category: 'configuration_testing', severity: 'high', title: 'Missing .gitignore File', description: 'No .gitignore found. Sensitive files (node_modules, .env, credentials) may be accidentally committed.', ruleId: 'CONFIG-GITIGNORE', remediation: 'Add a .gitignore file appropriate for your tech stack. Use gitignore.io to generate one.', references: ['https://git-scm.com/docs/gitignore'], fingerprint: makeFingerprint([projectId, 'config', 'gitignore']), engineName: this.name };
    }

    // Check Docker security
    const dockerFiles = readAllFiles(scanDir, []).filter(f => f.path.endsWith('Dockerfile') || f.path.endsWith('docker-compose.yml') || f.path.endsWith('docker-compose.yaml'));
    for (const docker of dockerFiles) {
      if (docker.path.includes('Dockerfile')) {
        if (/^FROM\s+\w+:latest/m.test(docker.content)) {
          yield { scanId, projectId, category: 'configuration_testing', severity: 'medium', title: 'Docker: Using :latest Tag (Non-Reproducible Builds)', description: `${docker.path}: Using :latest tag means builds are not reproducible and may pull vulnerable updated images.`, ruleId: 'CONFIG-DOCKER-LATEST', filePath: docker.path, remediation: 'Pin Docker image tags to specific versions: FROM node:20.10.0-alpine3.18', references: ['https://docs.docker.com/develop/dev-best-practices/'], fingerprint: makeFingerprint([projectId, 'config', 'docker-latest', docker.path]), engineName: this.name };
        }
        if (/^USER root$/m.test(docker.content) || !/^USER /m.test(docker.content)) {
          yield { scanId, projectId, category: 'configuration_testing', severity: 'high', title: 'Docker: Container Running as Root', description: `${docker.path}: No USER directive found or explicitly runs as root, violating container security best practices.`, ruleId: 'CONFIG-DOCKER-ROOT', filePath: docker.path, cweIds: ['CWE-250'], cvssScore: 7.5, remediation: 'Add a non-root USER directive: RUN addgroup -S app && adduser -S app -G app && USER app', references: ['https://docs.docker.com/develop/develop-images/dockerfile_best-practices/#user'], fingerprint: makeFingerprint([projectId, 'config', 'docker-root', docker.path]), engineName: this.name };
        }
      }
    }

    // Check for missing README
    const hasReadme = fileInfos.some(f => /README\.md$/i.test(f.path));
    if (!hasReadme) {
      yield { scanId, projectId, category: 'configuration_testing', severity: 'low', title: 'Missing README.md', description: 'No README.md found. Documentation helps developers set up and understand the project.', ruleId: 'CONFIG-README', remediation: 'Add a README.md with project description, setup instructions, and environment variable documentation.', references: [], fingerprint: makeFingerprint([projectId, 'config', 'readme']), engineName: this.name };
    }
  }
}

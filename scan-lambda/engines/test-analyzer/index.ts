// scan-lambda/engines/test-analyzer/index.ts
import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { readAllFiles } from '../../utils/file-reader';

type TestMode = 'unit' | 'integration' | 'mutation';

export class TestAnalyzerEngine implements Engine {
  name: string;
  displayName: string;
  private mode: TestMode;

  constructor(mode: TestMode) {
    this.mode = mode;
    this.name = `${mode}_testing`;
    this.displayName = `${mode.charAt(0).toUpperCase() + mode.slice(1)} Test Analysis`;
  }

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { scanDir, scanId, projectId, files: fileInfos } = context;

    const sourceFiles = fileInfos.filter(f => ['.ts', '.tsx', '.js', '.jsx'].includes(f.extension) && !f.path.includes('test') && !f.path.includes('spec'));
    const testFiles = readAllFiles(scanDir, ['.ts', '.tsx', '.js', '.jsx']).filter(f => f.path.includes('.test.') || f.path.includes('.spec.') || f.path.includes('/__tests__/'));

    const coverage = testFiles.length / Math.max(1, sourceFiles.length);

    if (coverage < 0.3) {
      yield { scanId, projectId, category: this.name, severity: 'high', title: `Low Test Coverage (${this.mode} tests: ${(coverage * 100).toFixed(0)}%)`, description: `Only ${testFiles.length} test files found for ${sourceFiles.length} source files. Coverage ratio: ${(coverage * 100).toFixed(0)}%. Recommend minimum 70%.`, ruleId: `TEST-COV-${this.mode.toUpperCase()}`, remediation: 'Add unit tests for all critical business logic. Use code coverage tools (Istanbul, c8) to measure and enforce minimums.', references: ['https://jestjs.io/docs/configuration#coveragethreshold-object'], fingerprint: makeFingerprint([projectId, this.name, 'coverage', String(testFiles.length)]), engineName: this.name };
    }

    // Check for skipped/todo tests
    for (const file of testFiles) {
      const skipPattern = /(?:it|test|describe)\.(?:skip|todo)\s*\(/g;
      let m: RegExpExecArray | null;
      skipPattern.lastIndex = 0;
      let skipCount = 0;
      while ((m = skipPattern.exec(file.content)) !== null) skipCount++;
      if (skipCount > 3) {
        yield { scanId, projectId, category: this.name, severity: 'medium', title: `${skipCount} Skipped Tests in ${file.path.split('/').pop()}`, description: `${file.path} has ${skipCount} skipped or todo tests. Skipped tests may hide regressions.`, ruleId: 'TEST-SKIPPED-001', filePath: file.path, remediation: 'Fix and re-enable skipped tests. Use .todo only for documented future work.', references: [], fingerprint: makeFingerprint([projectId, this.name, 'skipped', file.path]), engineName: this.name };
      }

      // Check for test assertions
      if (!/(expect|assert|should)\s*\(/.test(file.content) && /(?:it|test)\s*\(/.test(file.content)) {
        yield { scanId, projectId, category: this.name, severity: 'medium', title: `Test File Without Assertions: ${file.path.split('/').pop()}`, description: `${file.path} contains test blocks but no expect/assert calls. These are "empty" tests that always pass.`, ruleId: 'TEST-NO-ASSERT-001', filePath: file.path, remediation: 'Add meaningful assertions to all test cases.', references: ['https://jestjs.io/docs/expect'], fingerprint: makeFingerprint([projectId, this.name, 'no-assert', file.path]), engineName: this.name };
      }
    }
  }
}

// scan-lambda/engines/i18n-tester/index.ts
import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { readAllFiles } from '../../utils/file-reader';

export class I18nTesterEngine implements Engine {
  name = 'localization_testing';
  displayName = 'Internationalization & Localization Testing';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { scanDir, scanId, projectId } = context;
    const files = readAllFiles(scanDir, ['.tsx', '.jsx', '.ts', '.js']);
    const translationFiles = readAllFiles(scanDir, ['.json']).filter(f => /(?:locale|i18n|translation|lang)\//i.test(f.path));

    for (const file of files) {
      const c = file.content;
      // Hardcoded UI strings (not using i18n)
      const hardcoded = /(?:title|label|placeholder|tooltip|alt|aria-label)\s*=\s*["'][A-Za-z][A-Za-z ]{5,}["']/gi;
      let m: RegExpExecArray | null;
      hardcoded.lastIndex = 0;
      let hardcodedCount = 0;
      while ((m = hardcoded.exec(c)) !== null) hardcodedCount++;
      if (hardcodedCount > 10 && !translationFiles.length) {
        yield { scanId, projectId, category: 'localization_testing', severity: 'medium', title: `${hardcodedCount} Hardcoded UI Strings (No i18n Library Detected)`, description: `${file.path} has ${hardcodedCount} hardcoded strings and no i18n translation files found. Internationalization is not implemented.`, ruleId: 'I18N-HARDCODED', filePath: file.path, remediation: 'Implement i18n using next-intl, react-i18next, or similar. Extract all user-facing strings to translation files.', references: ['https://nextjs.org/docs/pages/building-your-application/routing/internationalization'], fingerprint: makeFingerprint([projectId, 'i18n', 'hardcoded', file.path]), engineName: this.name };
        break;
      }

      // Date/Time without locale formatting
      if (/new Date\(\)\.toLocaleDateString\s*\(\s*\)/.test(c)) {
        const l = c.indexOf('toLocaleDateString()');
        yield { scanId, projectId, category: 'localization_testing', severity: 'low', title: 'Date Formatted Without Locale Argument', description: `${file.path}: toLocaleDateString() called without locale argument, may show wrong format in non-English locales.`, ruleId: 'I18N-DATE-FORMAT', filePath: file.path, lineStart: c.slice(0, l).split('\n').length, remediation: "Pass explicit locale: date.toLocaleDateString('en-US', { dateStyle: 'medium' })", references: ['https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat'], fingerprint: makeFingerprint([projectId, 'i18n', 'date-locale', file.path]), engineName: this.name };
      }
    }
  }
}

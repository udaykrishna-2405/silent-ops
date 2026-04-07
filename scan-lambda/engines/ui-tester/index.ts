// scan-lambda/engines/ui-tester/index.ts
import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { readAllFiles } from '../../utils/file-reader';

export class UITesterEngine implements Engine {
  name = 'ui_testing';
  displayName = 'UI & Visual Regression Testing';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { scanDir, scanId, projectId } = context;
    const files = readAllFiles(scanDir, ['.tsx', '.jsx', '.css', '.scss']);

    for (const file of files) {
      const c = file.content;

      // Missing responsive design
      if (file.path.endsWith('.css') || file.path.endsWith('.scss')) {
        if (!/@media/.test(c) && c.length > 2000) {
          yield { scanId, projectId, category: 'ui_testing', severity: 'medium', title: 'No Media Queries (Potentially Non-Responsive)', description: `${file.path} has no CSS media queries. The UI may not be responsive to different screen sizes.`, ruleId: 'UI-RESPONSIVE-001', filePath: file.path, remediation: 'Add responsive breakpoints using CSS media queries or a responsive design system.', references: ['https://web.dev/responsive-web-design-basics/'], fingerprint: makeFingerprint([projectId, 'ui', 'no-media-query', file.path]), engineName: this.name };
        }

        // !important overuse
        const importantCount = (c.match(/!important/g) ?? []).length;
        if (importantCount > 10) {
          yield { scanId, projectId, category: 'ui_testing', severity: 'low', title: `Excessive !important Usage (${importantCount} occurrences)`, description: `${file.path} uses !important ${importantCount} times, indicating specificity issues that may cause UI regression.`, ruleId: 'UI-IMPORTANT-001', filePath: file.path, remediation: 'Refactor CSS to use proper specificity instead of !important overrides.', references: [], fingerprint: makeFingerprint([projectId, 'ui', 'important', file.path]), engineName: this.name };
        }
      }

      // Hardcoded pixel values that break accessibility
      if (['.css', '.scss'].includes(file.path.slice(-4))) {
        const pxFont = /font-size\s*:\s*\d+px/gi;
        let m: RegExpExecArray | null;
        pxFont.lastIndex = 0;
        let pxCount = 0;
        while ((m = pxFont.exec(c)) !== null) pxCount++;
        if (pxCount > 5) {
          yield { scanId, projectId, category: 'ui_testing', severity: 'low', title: 'Pixel-Based Font Sizes (Accessibility Concern)', description: `${file.path} defines ${pxCount} pixel-based font sizes. These don't scale with browser text zoom settings.`, ruleId: 'UI-FONT-PX-001', filePath: file.path, remediation: 'Use rem or em units for font sizes to respect user browser settings for text size.', references: ['https://www.w3.org/WAI/WCAG21/quickref/#resize-text'], fingerprint: makeFingerprint([projectId, 'ui', 'px-font', file.path]), engineName: this.name };
        }
      }

      // Console.log left in components
      if (['.tsx', '.jsx'].includes(file.path.slice(-4))) {
        if (/console\.log\s*\(/.test(c) && !file.path.includes('test')) {
          const l = c.indexOf('console.log');
          const lineStart = l >= 0 ? c.slice(0, l).split('\n').length : 1;
          yield { scanId, projectId, category: 'ui_testing', severity: 'low', title: 'console.log Left in Component', description: `${file.path}:${lineStart} — debug console.log not removed from production component.`, ruleId: 'UI-CONSOLE-001', filePath: file.path, lineStart, remediation: 'Remove all console.log statements from production code. Use a logger library.', references: [], fingerprint: makeFingerprint([projectId, 'ui', 'console-log', file.path]), engineName: this.name };
        }
      }
    }
  }
}

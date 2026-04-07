// scan-lambda/engines/accessibility/index.ts
// Accessibility Engine — WCAG 2.1 static analysis against HTML/TSX/JSX

import * as path from 'path';
import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { readAllFiles } from '../../utils/file-reader';

interface A11yRule {
  id: string;
  title: string;
  pattern: RegExp;
  severity: Finding['severity'];
  wcag: string;
  remediation: string;
}

const RULES: A11yRule[] = [
  { id: 'A11Y-IMG-ALT', title: 'Image Missing Alt Text', pattern: /<img(?![^>]*\balt=)[^>]*>/gi, severity: 'high', wcag: '1.1.1', remediation: 'Add a descriptive alt attribute to all <img> elements. Use alt="" for decorative images.' },
  { id: 'A11Y-BTN-LABEL', title: 'Button Without Accessible Label', pattern: /<button[^>]*>\s*<(?:svg|img|i)[^>]*>\s*<\/button>/gi, severity: 'high', wcag: '4.1.2', remediation: 'Add aria-label or aria-labelledby to buttons containing only icons.' },
  { id: 'A11Y-INPUT-LABEL', title: 'Form Input Without Associated Label', pattern: /<input(?![^>]*(?:type=["'](?:hidden|submit|button|reset|image)["']|aria-label=|aria-labelledby=))[^>]*>/gi, severity: 'high', wcag: '1.3.1', remediation: 'Associate every input with a <label> using htmlFor/for, or add aria-label.' },
  { id: 'A11Y-LANG', title: 'HTML Missing lang Attribute', pattern: /<html(?![^>]*\blang=)[^>]*>/gi, severity: 'medium', wcag: '3.1.1', remediation: 'Add a lang attribute to the <html> element: <html lang="en">.' },
  { id: 'A11Y-TABINDEX', title: 'Positive tabindex Value', pattern: /tabindex=["']\s*[1-9]\d*["']/gi, severity: 'medium', wcag: '2.4.3', remediation: 'Avoid positive tabindex values. Use tabindex="0" or -1 only. Manage focus order through DOM structure.' },
  { id: 'A11Y-LINK-TEXT', title: 'Link with Non-Descriptive Text', pattern: /<a[^>]*>\s*(?:click here|read more|here|more|link)\s*<\/a>/gi, severity: 'medium', wcag: '2.4.6', remediation: 'Use descriptive link text that makes sense out of context. "Learn more about accessibility" vs "Learn more".' },
  { id: 'A11Y-SKIP-LINK', title: 'Missing Skip Navigation Link', pattern: /[\s\S]{0,500}<(?:nav|header)/i, severity: 'low', wcag: '2.4.1', remediation: 'Add a "Skip to main content" link as the first element in the page body.' },
  { id: 'A11Y-CONTRAST', title: 'Potential Low Contrast (Inline Style)', pattern: /color:\s*#(?:ccc|ddd|eee|bbb|aaa|999|888)[^;]*/gi, severity: 'medium', wcag: '1.4.3', remediation: 'Ensure text contrast ratio is at least 4.5:1 for normal text and 3:1 for large text.' },
  { id: 'A11Y-AUTOPLAY', title: 'Media with Autoplay (No Controls)', pattern: /<(?:video|audio)(?![^>]*\bcontrols\b)[^>]*\bautoplay\b[^>]*>/gi, severity: 'high', wcag: '1.4.2', remediation: 'Do not autoplay audio/video. Provide user controls for all media elements.' },
  { id: 'A11Y-ROLE', title: 'Invalid ARIA Role', pattern: /role=["'](?:none|presentation)['"]\s*(?:tabindex=["'][^-])/gi, severity: 'medium', wcag: '4.1.2', remediation: 'Elements with role="none" should not receive focus. Remove tabindex or use a different role.' },
  { id: 'A11Y-FOCUS-VISIBLE', title: 'Focus Outline Removed (outline: none/0)', pattern: /(?::focus|:focus-visible)\s*\{[^}]*outline\s*:\s*(?:none|0)[^}]*\}/gi, severity: 'high', wcag: '2.4.7', remediation: 'Never remove focus indicators. Customize them with visible styles instead.' },
  { id: 'A11Y-ALT-EMPTY', title: 'Non-Decorative Image with Empty Alt', pattern: /<img[^>]*\balt=["']\s*["'][^>]*\b(?:class|id)=["'][^"']*(?:logo|hero|banner|profile|avatar)[^"']*["']/gi, severity: 'medium', wcag: '1.1.1', remediation: 'Provide meaningful alt text for non-decorative images like logos, avatars, and banners.' },
];

export class AccessibilityEngine implements Engine {
  name = 'accessibility_testing';
  displayName = 'Accessibility — WCAG Analysis';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { scanDir, scanId, projectId, config } = context;
    const wcagLevel = config.wcagLevel ?? 'AA';

    const files = readAllFiles(scanDir, ['.html', '.htm', '.tsx', '.jsx']);

    for (const file of files) {
      for (const rule of RULES) {
        rule.pattern.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = rule.pattern.exec(file.content)) !== null) {
          const lineStart = file.content.slice(0, match.index).split('\n').length;
          const lines = file.content.split('\n');
          const snippet = lines.slice(Math.max(0, lineStart - 2), lineStart + 1)
            .map((l, i) => `${Math.max(1, lineStart - 1) + i}: ${l}`).join('\n');

          yield {
            scanId, projectId, category: 'accessibility',
            severity: rule.severity,
            title: rule.title,
            description: `WCAG ${rule.wcag} violation in ${file.path}:${lineStart}. ${match[0].slice(0, 100)}`,
            ruleId: rule.id,
            filePath: file.path,
            lineStart,
            codeSnippet: snippet,
            remediation: rule.remediation,
            references: [
              `https://www.w3.org/TR/WCAG21/#${rule.wcag.replace('.', '-')}`,
              'https://dequeuniversity.com/rules/axe/',
            ],
            fingerprint: makeFingerprint([projectId, 'accessibility', rule.id, file.path, String(lineStart)]),
            engineName: 'accessibility_testing',
          };
        }
      }
    }
  }
}

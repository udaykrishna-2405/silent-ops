// scan-lambda/engines/ab-tester/index.ts
// A/B Testing Quality Assurance Engine
// Detects missing analytics instrumentation, feature flag issues, and A/B test consistency problems
import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { readAllFiles } from '../../utils/file-reader';
import { httpGet } from '../../utils/http-client';

export class ABTesterEngine implements Engine {
  name = 'ab_testing';
  displayName = 'A/B Testing & Feature Flag Quality Assurance';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { scanDir, targetUrl, scanId, projectId } = context;

    const allFiles = readAllFiles(scanDir, ['.ts', '.js', '.tsx', '.jsx']);

    // 1. Detect A/B test code without analytics tracking
    const abFiles = allFiles.filter(f =>
      /feature.?flag|ab[\s_-]?test|split[\s_-]?test|variant|experiment/i.test(f.content)
    );

    for (const file of abFiles) {
      const hasABLogic = /variant|experiment|control|treatment/i.test(file.content);
      const hasTracking = /(track|analytics|segment|amplitude|mixpanel|gtag|dataLayer|posthog|heap)\.track/i.test(file.content);

      if (hasABLogic && !hasTracking) {
        yield {
          scanId, projectId, category: 'ab_testing', severity: 'medium',
          title: 'A/B Test Variant Without Analytics Tracking',
          description: `${file.path} implements A/B test variants or experiments but contains no analytics tracking calls. Without measurements, A/B test results cannot be evaluated, making the experiment wasteful.`,
          ruleId: 'AB-NO-TRACKING', filePath: file.path,
          remediation: 'Add conversion tracking to every A/B variant. Call analytics.track("Experiment Viewed", { variant: variantName }) on render and analytics.track("Conversion", ...) on goal completion.',
          references: ['https://www.optimizely.com/optimization-glossary/ab-testing/'],
          fingerprint: makeFingerprint([projectId, 'ab', 'no-tracking', file.path]),
          engineName: this.name,
        };
      }

      // 2. Detect hardcoded variant names (should be externalized to feature flags)
      const hardcodedVariants = file.content.match(/variant\s*===?\s*['"](?:A|B|control|treatment|v[12])['"]|\bif\s*\(\s*(?:variant|test)\s*===?\s*['"]/gi);
      if (hardcodedVariants && hardcodedVariants.length > 2) {
        yield {
          scanId, projectId, category: 'ab_testing', severity: 'low',
          title: 'Hardcoded A/B Variant Logic in Application Code',
          description: `${file.path} contains ${hardcodedVariants.length} hardcoded variant comparisons. Hardcoded variants cannot be remotely updated, require redeploys, and accumulate as technical debt.`,
          ruleId: 'AB-HARDCODED-VARIANTS', filePath: file.path,
          remediation: 'Use a feature flag service (LaunchDarkly, Unleash, GrowthBook, Posthog flags) to externalize variant assignment. This allows instant rollback without code deployments.',
          references: ['https://launchdarkly.com/blog/what-are-feature-flags/', 'https://www.growthbook.io/'],
          fingerprint: makeFingerprint([projectId, 'ab', 'hardcoded-variants', file.path]),
          engineName: this.name,
        };
      }

      // 3. Missing null/undefined check for feature flag result
      if (/getFlag|getFeature|getVariant|isEnabled/i.test(file.content)) {
        if (!/getFlag\(.*\)\s*\?\?|getFeature\(.*\)\s*\?\?|isEnabled\(.*\)\s*&&/i.test(file.content)) {
          yield {
            scanId, projectId, category: 'ab_testing', severity: 'low',
            title: 'Feature Flag Result Not Guarded Against Null/Undefined',
            description: `${file.path} calls feature flag functions without null-coalescing or optional chaining guard. If the feature flag service is unavailable, this may throw runtime errors.`,
            ruleId: 'AB-FLAG-NULL-GUARD', filePath: file.path,
            remediation: 'Always provide a default value: const variant = getVariant("exp-name") ?? "control"; This ensures safe fallback when the flag service is down.',
            references: ['https://martinfowler.com/articles/feature-toggles.html'],
            fingerprint: makeFingerprint([projectId, 'ab', 'flag-null-guard', file.path]),
            engineName: this.name,
          };
        }
      }

      // 4. Detect AA test patterns that could mask real signals
      if (/Math\.random\(\)\s*[<>]\s*0\.5/.test(file.content)) {
        yield {
          scanId, projectId, category: 'ab_testing', severity: 'medium',
          title: 'Client-Side Random Variant Assignment Detected',
          description: `${file.path} assigns variants using Math.random() on the client. This causes variant assignment to change on every page load/re-render, contaminating measurements and violating the stable assignment principle of A/B testing.`,
          ruleId: 'AB-CLIENT-RANDOM', filePath: file.path,
          remediation: 'Assign variants server-side or using a stable user-ID-based hash (e.g., murmur hash of userId + experimentId). Once assigned, persist in a cookie or server session.',
          references: ['https://www.optimizely.com/optimization-glossary/ab-testing/'],
          fingerprint: makeFingerprint([projectId, 'ab', 'client-random', file.path]),
          engineName: this.name,
        };
      }
    }

    // 5. Runtime check — detect missing experiment metadata endpoint
    if (targetUrl) {
      const experimentEndpoints = ['/api/experiments', '/api/features', '/api/flags', '/.well-known/experiments.json'];
      for (const ep of experimentEndpoints) {
        try {
          const res = await httpGet(targetUrl.replace(/\/$/, '') + ep);
          if (res.status === 200) {
            // Found - check if it leaks all experiments to the client (a privacy concern for competitive intel)
            if (res.body.length > 5000) {
              yield {
                scanId, projectId, category: 'ab_testing', severity: 'info',
                title: 'Experiment Configuration Endpoint Returns Large Payload',
                description: `${targetUrl + ep} returns ${res.body.length} bytes of experiment configuration to the client. This may expose business-sensitive experiment details to competitors or users.`,
                ruleId: 'AB-EXPERIMENT-LEAK', url: targetUrl + ep,
                remediation: 'Return only the variant assignment relevant to the current user, not the full experiment list with all configurations.',
                references: [],
                fingerprint: makeFingerprint([projectId, 'ab', 'experiment-leak', ep]),
                engineName: this.name,
              };
            }
            break;
          }
        } catch {}
      }
    }

    // 6. Check for zombie feature flags (flags that are always true/enabled with no conditional)
    for (const file of allFiles) {
      if (/isEnabled\(\s*['"][\w-]+['"]\s*\)\s*===?\s*true(?!\s*[?:&|])/i.test(file.content) ||
          /getVariant\(\s*['"][\w-]+['"]\s*\)\s*===?\s*['"]treatment['"]\s*(?!&&|\|\|)/i.test(file.content)) {
        yield {
          scanId, projectId, category: 'ab_testing', severity: 'low',
          title: 'Potential Zombie Feature Flag (Always-On Check)',
          description: `${file.path} may contain a feature flag check that is unconditionally evaluated as true (experiment concluded but code not cleaned up). Zombie flags accumulate as technical debt and slow down CI.`,
          ruleId: 'AB-ZOMBIE-FLAG', filePath: file.path,
          remediation: 'Remove feature flag code once an experiment is concluded. Schedule a regular "flag cleanup" sprint to remove dead flags.',
          references: ['https://martinfowler.com/articles/feature-toggles.html#WorkingWithFeature-FlagsAtScale'],
          fingerprint: makeFingerprint([projectId, 'ab', 'zombie-flag', file.path]),
          engineName: this.name,
        };
      }
    }
  }
}

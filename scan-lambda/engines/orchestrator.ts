// scan-lambda/engines/orchestrator.ts
// Main scan loop: fetch code → run engines → complete

import * as fs from 'fs';
import * as path from 'path';
import { decrypt } from '../utils/crypto-util';
import { fetchRepoToLocal } from '../utils/github-fetcher';
import * as scanUpdater from '../utils/scan-updater';
import * as logStreamer from '../utils/log-streamer';
import * as findingInserter from '../utils/finding-inserter';
import { getSupabase } from '../utils/supabase-client';

import type { ScanJobPayload, ScanContext, Engine, GitHubSourceConfig } from '../types';

// Engine imports
import { SASTEngine } from './sast/index';
import { SecretsEngine } from './secrets/index';
import { SCAEngine } from './sca/index';
import { DASTEngine } from './dast/index';
import { PerformanceEngine } from './performance/index';
import { AccessibilityEngine } from './accessibility/index';
import { APITesterEngine } from './api-tester/index';
import { DatabaseTesterEngine } from './database-tester/index';
import { TestAnalyzerEngine } from './test-analyzer/index';
import { SmokeTesterEngine } from './smoke-tester/index';
import { E2ETesterEngine } from './e2e-tester/index';
import { MobileTesterEngine } from './mobile-tester/index';
import { UITesterEngine } from './ui-tester/index';
import { ConfigTesterEngine } from './config-tester/index';
import { ComplianceEngine } from './compliance/index';
import { ChaosTesterEngine } from './chaos-tester/index';
import { I18nTesterEngine } from './i18n-tester/index';
import { PortabilityTesterEngine } from './portability-tester/index';
import { IoTTesterEngine } from './iot-tester/index';
import { BlockchainTesterEngine } from './blockchain-tester/index';
import { CloudTesterEngine } from './cloud-tester/index';
import { FuzzTesterEngine } from './fuzz-tester/index';
import { ABTesterEngine } from './ab-tester/index';
import { BackupTesterEngine } from './backup-tester/index';

type EngineKey = string;

function buildEngineList(
  enabledEngines: EngineKey[],
  context: ScanContext
): Engine[] {
  const ALL_ENGINES: Record<EngineKey, () => Engine> = {
    sast: () => new SASTEngine(),
    secrets: () => new SecretsEngine(),
    sca: () => new SCAEngine(),
    dast: () => new DASTEngine(),
    load_testing: () => new PerformanceEngine('load'),
    stress_testing: () => new PerformanceEngine('stress'),
    spike_testing: () => new PerformanceEngine('spike'),
    endurance_testing: () => new PerformanceEngine('soak'),
    volume_testing: () => new PerformanceEngine('volume'),
    scalability_testing: () => new PerformanceEngine('scalability'),
    accessibility_testing: () => new AccessibilityEngine(),
    api_testing: () => new APITesterEngine(),
    database_testing: () => new DatabaseTesterEngine(),
    unit_testing: () => new TestAnalyzerEngine('unit'),
    integration_testing: () => new TestAnalyzerEngine('integration'),
    mutation_testing: () => new TestAnalyzerEngine('mutation'),
    smoke_testing: () => new SmokeTesterEngine(),
    sanity_testing: () => new SmokeTesterEngine(),
    e2e_testing: () => new E2ETesterEngine(),
    mobile_testing: () => new MobileTesterEngine(),
    ui_testing: () => new UITesterEngine(),
    visual_regression: () => new UITesterEngine(),
    configuration_testing: () => new ConfigTesterEngine(),
    installation_testing: () => new ConfigTesterEngine(),
    compliance_testing: () => new ComplianceEngine(),
    chaos_testing: () => new ChaosTesterEngine(),
    recovery_testing: () => new ChaosTesterEngine(),
    localization_testing: () => new I18nTesterEngine(),
    internationalization_testing: () => new I18nTesterEngine(),
    portability_testing: () => new PortabilityTesterEngine(),
    iot_testing: () => new IoTTesterEngine(),
    blockchain_testing: () => new BlockchainTesterEngine(),
    cloud_testing: () => new CloudTesterEngine(),
    fuzz_testing: () => new FuzzTesterEngine(),
    ab_testing: () => new ABTesterEngine(),
    backup_restore_testing: () => new BackupTesterEngine(),
    usability_testing: () => new ConfigTesterEngine(), // Usability uses static analysis
  };

  const engines: Engine[] = [];
  for (const key of enabledEngines) {
    const factory = ALL_ENGINES[key.toLowerCase()];
    if (factory) {
      engines.push(factory());
    }
  }
  return engines;
}

export async function processScanJob(job: ScanJobPayload): Promise<void> {
  const { scanId, projectId, orgId, sourceType, sourceConfig, enabledEngines, scanConfig } = job;
  const scanDir = `/tmp/${scanId}`;
  const enginesRun: string[] = [];
  const enginesSkipped: string[] = [];
  let totalFiles = 0;
  let totalBytes = 0;
  let languages: string[] = [];
  let frameworks: string[] = [];

  try {
    // 1. Mark as fetching_code
    await scanUpdater.updateStatus(scanId, 'fetching_code', 5, 'Fetching repository code...');
    await logStreamer.log(scanId, 'info', 'Starting scan...', 'init');

    let context: ScanContext;
    const startTime = Date.now();

    if (sourceType === 'github') {
      const cfg = sourceConfig as GitHubSourceConfig;
      await logStreamer.log(scanId, 'info', `Fetching ${cfg.repoFullName}@${cfg.branch}...`, 'fetching_code');

      const fetchResult = await fetchRepoToLocal(
        cfg.accessTokenEncrypted,
        cfg.repoFullName,
        cfg.branch,
        scanId,
        decrypt
      );

      totalFiles = fetchResult.totalFiles;
      totalBytes = fetchResult.totalBytes;
      languages = fetchResult.languages;
      frameworks = fetchResult.frameworks;

      await scanUpdater.updateRepoInfo(scanId, {
        totalFiles, totalBytes, languages, frameworks,
      });

      await logStreamer.log(scanId, 'success', `✓ Fetched ${totalFiles} files (${Math.round(totalBytes / 1024)}KB)`, 'fetching_code');
      await logStreamer.log(scanId, 'info', `Detected languages: ${languages.join(', ')}`, 'fetching_code');
      if (frameworks.length) {
        await logStreamer.log(scanId, 'info', `Detected frameworks: ${frameworks.join(', ')}`, 'fetching_code');
      }

      context = {
        scanId, projectId, orgId, scanDir,
        targetUrl: scanConfig.targetUrl,
        config: scanConfig,
        languages,
        frameworks,
        files: fetchResult.files,
        packageManifests: fetchResult.packageManifests,
      };
    } else {
      // URL or ZIP source — no code fetching
      fs.mkdirSync(scanDir, { recursive: true });
      context = {
        scanId, projectId, orgId, scanDir,
        targetUrl: (sourceConfig as any).targetUrl ?? scanConfig.targetUrl,
        config: scanConfig,
        languages: [],
        frameworks: [],
        files: [],
        packageManifests: {},
      };
      await logStreamer.log(scanId, 'info', `Target URL: ${context.targetUrl ?? 'not set'}`, 'init');
    }

    // 2. Run engines
    await scanUpdater.updateStatus(scanId, 'running', 15, 'Running scan engines...');
    const engines = buildEngineList(enabledEngines, context);

    if (!engines.length) {
      await logStreamer.log(scanId, 'warning', 'No engines enabled for this scan', 'running');
    }

    for (let i = 0; i < engines.length; i++) {
      const engine = engines[i];
      const progress = 15 + ((i / engines.length) * 75);

      await scanUpdater.updatePhase(scanId, `Running ${engine.displayName}...`, progress);
      await logStreamer.log(scanId, 'info', `Starting ${engine.displayName}...`, engine.name);

      try {
        let engineFindings = 0;
        for await (const finding of engine.run(context)) {
          await findingInserter.insert(finding);
          await scanUpdater.incrementCounts(scanId, finding.severity);
          engineFindings++;
        }
        enginesRun.push(engine.name);
        await logStreamer.log(scanId, 'success', `✓ ${engine.displayName} complete — ${engineFindings} findings`, engine.name);
      } catch (err: any) {
        enginesSkipped.push(engine.name);
        await logStreamer.log(scanId, 'warning', `⚠ ${engine.displayName} error: ${err.message}`, engine.name);
      }
    }

    // 3. Calculate duration
    const durationSeconds = Math.round((Date.now() - startTime) / 1000);

    // 4. Update scan duration in DB
    await getSupabase().from('scans').update({ duration_seconds: durationSeconds }).eq('id', scanId);

    // 5. Complete
    await scanUpdater.complete(scanId, enginesRun, enginesSkipped);
    await logStreamer.log(scanId, 'success', `✓ Scan complete in ${durationSeconds}s — ${enginesRun.length} engines run`, 'complete');

  } catch (err: any) {
    console.error(`Scan ${scanId} failed:`, err);
    await scanUpdater.fail(scanId, err.message);
    await logStreamer.log(scanId, 'error', `✗ Scan failed: ${err.message}`, 'error');
    throw err;
  } finally {
    // Always clean up /tmp/
    try {
      if (fs.existsSync(scanDir)) {
        fs.rmSync(scanDir, { recursive: true, force: true });
      }
    } catch (cleanErr: any) {
      console.error('Cleanup failed:', cleanErr.message);
    }
  }
}

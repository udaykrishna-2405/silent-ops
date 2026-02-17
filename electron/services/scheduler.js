const schedule = require('node-schedule');
const dbManager = require('../db/manager');
const apiRunner = require('../engine/api-runner');
const dastRunner = require('../engine/dast-runner');
const sastRunner = require('../engine/sast-runner');

class SchedulerService {
    constructor() {
        this.jobs = {}; // InMemory job registry
    }

    init() {
        console.log('[Scheduler] Initializing...');
        this.reloadJobs();
    }

    reloadJobs() {
        // Cancel all existing jobs
        Object.keys(this.jobs).forEach(id => {
            if (this.jobs[id]) this.jobs[id].cancel();
        });
        this.jobs = {};

        // Load active jobs from DB
        const jobs = dbManager.getScheduledJobs();
        jobs.forEach(job => {
            if (job.active) {
                this._scheduleJob(job);
            }
        });
        console.log(`[Scheduler] Loaded ${Object.keys(this.jobs).length} active jobs.`);
    }

    _scheduleJob(job) {
        try {
            console.log(`[Scheduler] Scheduling ${job.name} (${job.cron_expression})`);
            this.jobs[job.id] = schedule.scheduleJob(job.cron_expression, async () => {
                console.log(`[Scheduler] Triggering job: ${job.name}`);

                try {
                    switch (job.type) {
                        case 'api':
                            // Assuming target is Method + URL e.g. "GET https://example.com"
                            const [method, url] = job.target.split(' ');
                            await apiRunner.makeRequest({ method, url });
                            break;
                        case 'dast':
                            await dastRunner.scanUrl(job.target);
                            break;
                        case 'sast':
                            // Fetch rules internally or use defaults
                            const rules = dbManager.getSastRules();
                            await sastRunner.scanDirectory({ path: job.target, rules });
                            break;
                        default:
                            console.warn('[Scheduler] Unknown job type:', job.type);
                    }
                } catch (e) {
                    console.error(`[Scheduler] Job ${job.name} failed:`, e);
                }
            });
        } catch (e) {
            console.error(`[Scheduler] Failed to schedule ${job.name}:`, e);
        }
    }
}

module.exports = new SchedulerService();

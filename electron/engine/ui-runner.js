const { chromium, firefox, webkit } = require('playwright');
const path = require('path');

class UiAutomationEngine {
    constructor() {
        this.browser = null;
        this.context = null;
        this.page = null;
        this.isRunning = false;
    }

    /**
     * Launches the browser.
     * @param {string} browserType - 'chromium', 'firefox', or 'webkit'
     * @param {boolean} headless - Run in headless mode
     */
    async launchBrowser(browserType = 'chromium', headless = false) {
        console.log(`[UI Engine] Launching ${browserType} (Headless: ${headless})`);

        let browserLauncher;
        switch (browserType) {
            case 'firefox': browserLauncher = firefox; break;
            case 'webkit': browserLauncher = webkit; break;
            default: browserLauncher = chromium;
        }

        this.browser = await browserLauncher.launch({ headless });
        this.context = await this.browser.newContext({
            recordVideo: { dir: path.join(__dirname, '../../test-results/videos') }
        });
        this.page = await this.context.newPage();
        this.isRunning = true;
    }

    /**
     * Executes a single test step.
     * @param {string} action - 'goto', 'click', 'type', 'screenshot'
     * @param {object} params - Parameters for the action
     */
    async executeStep(action, params) {
        if (!this.page) throw new Error("Browser not started");

        console.log(`[UI Engine] Executing: ${action}`, params);

        try {
            switch (action) {
                case 'goto':
                    await this.page.goto(params.url);
                    break;
                case 'click':
                    await this.page.click(params.selector);
                    break;
                case 'type':
                    await this.page.fill(params.selector, params.text);
                    break;
                case 'screenshot':
                    const sPath = path.join(__dirname, `../../test-results/screenshots/${Date.now()}.png`);
                    await this.page.screenshot({ path: sPath });
                    return { path: sPath };
                case 'assert_text':
                    const content = await this.page.textContent(params.selector);
                    if (!content.includes(params.expected)) {
                        throw new Error(`Assertion failed: Expected "${params.expected}" in "${content}"`);
                    }
                    break;
                default:
                    console.warn(`[UI Engine] Unknown action: ${action}`);
            }
            return { status: 'passed' };
        } catch (error) {
            console.error(`[UI Engine] Step failed: ${action}`, error);
            return { status: 'failed', error: error.message };
        }
    }

    async close() {
        if (this.browser) {
            await this.browser.close();
            this.browser = null;
            this.context = null;
            this.page = null;
            this.isRunning = false;
        }
    }
}

module.exports = new UiAutomationEngine();

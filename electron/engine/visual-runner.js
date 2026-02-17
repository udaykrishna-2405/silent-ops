const fs = require('fs');
const path = require('path');
const PNG = require('pngjs').PNG;
// const pixelmatch = require('pixelmatch'); // Removed: ESM module required dynamically
const uiRunner = require('./ui-runner');

class VisualRunner {
    constructor() {
        this.baselineDir = path.join(__dirname, '../../test-results/visual/baseline');
        this.currentDir = path.join(__dirname, '../../test-results/visual/current');
        this.diffDir = path.join(__dirname, '../../test-results/visual/diff');

        // Ensure directories exist
        [this.baselineDir, this.currentDir, this.diffDir].forEach(dir => {
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
        });
    }

    /**
     * Captures a screenshot and compares it with the baseline.
     * @param {string} testName - Unique name for the test/screenshot
     * @param {string} url - URL to visit (optional, if not already on page)
     * @param {object} options - Threshold, etc.
     */
    async compare(testName, url, options = { threshold: 0.1 }) {
        console.log(`[Visual] Running comparison for: ${testName}`);

        // 1. Capture Screenshot (Current)
        if (url) {
            if (!uiRunner.browser) await uiRunner.launchBrowser('chromium', true);
            await uiRunner.executeStep('goto', { url });
        } else if (!uiRunner.page) {
            return { error: 'Browser not active. Provide URL or start browser first.' };
        }

        const currentPath = path.join(this.currentDir, `${testName}.png`);
        await uiRunner.page.screenshot({ path: currentPath, fullPage: true });

        // 2. Check for Baseline
        const baselinePath = path.join(this.baselineDir, `${testName}.png`);
        if (!fs.existsSync(baselinePath)) {
            // First run: Promote current to baseline
            fs.copyFileSync(currentPath, baselinePath);
            return { status: 'new', message: 'Baseline created', baseline: baselinePath, current: currentPath };
        }

        // 3. Compare
        const img1 = PNG.sync.read(fs.readFileSync(baselinePath));
        const img2 = PNG.sync.read(fs.readFileSync(currentPath));
        const { width, height } = img1;
        const diff = new PNG({ width, height });

        // Dynamic import for ESM module
        const { default: pixelmatch } = await import('pixelmatch');
        const numDiffPixels = pixelmatch(img1.data, img2.data, diff.data, width, height, { threshold: options.threshold });

        const diffPath = path.join(this.diffDir, `${testName}.png`);
        fs.writeFileSync(diffPath, PNG.sync.write(diff));

        const result = {
            status: numDiffPixels > 0 ? 'failed' : 'passed',
            diffPixels: numDiffPixels,
            diffPercentage: (numDiffPixels / (width * height) * 100).toFixed(2),
            baseline: baselinePath,
            current: currentPath,
            diff: diffPath
        };

        console.log(`[Visual] Result for ${testName}: ${result.status} (${result.diffPercentage}%)`);
        return result;
    }

    async getBaselines() {
        if (!fs.existsSync(this.baselineDir)) return [];
        return fs.readdirSync(this.baselineDir).map(file => ({
            name: file.replace('.png', ''),
            path: path.join(this.baselineDir, file)
        }));
    }
}

module.exports = new VisualRunner();

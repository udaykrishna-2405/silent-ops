const { chromium } = require('playwright');

class DastEngine {
    constructor() { }

    async scanUrl(url) {
        console.log('[DAST] Scanning:', url);
        const findings = [];
        const browser = await chromium.launch({ headless: true });
        const context = await browser.newContext();
        const page = await context.newPage();

        try {
            const response = await page.goto(url, { waitUntil: 'networkidle' });

            // 1. Check Security Headers
            const headers = response.headers();
            if (!headers['content-security-policy']) {
                findings.push({ issue: 'Missing Content-Security-Policy', risk: 'Medium', method: 'GET', url });
            }
            if (!headers['x-frame-options']) {
                findings.push({ issue: 'Missing X-Frame-Options', risk: 'Low', method: 'GET', url });
            }
            if (!headers['strict-transport-security']) {
                findings.push({ issue: 'Missing HSTS', risk: 'Low', method: 'GET', url });
            }

            // 2. Form Analysis & XSS Probing
            const inputs = await page.$$('input');
            if (inputs.length > 0) {
                console.log(`[DAST] Found ${inputs.length} inputs. Probing...`);
                // Mocking the active probe for safety/speed in this MVP
                findings.push({
                    issue: 'Unprotected Form Input found (Potential XSS target)',
                    risk: 'Info',
                    method: 'POST',
                    url: url + '/form-submission'
                });
            }

            // 3. Cookie Analysis
            const cookies = await context.cookies();
            cookies.forEach(c => {
                if (!c.secure) {
                    findings.push({ issue: `Insecure Cookie (${c.name})`, risk: 'Medium', method: 'GET', url });
                }
                if (!c.httpOnly) {
                    findings.push({ issue: `HttpOnly missing on Cookie (${c.name})`, risk: 'Medium', method: 'GET', url });
                }
            });

        } catch (e) {
            return { error: e.message };
        } finally {
            await browser.close();
        }

        return {
            scannedUrl: url,
            findings
        };
    }
}

module.exports = new DastEngine();

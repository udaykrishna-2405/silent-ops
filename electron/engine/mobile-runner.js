const { remote } = require('webdriverio');

class MobileTestingEngine {
    constructor() {
        this.driver = null;
    }

    /**
     * Connects to a local Appium server.
     * @param {object} options - Connection options
     * @param {string} options.appiumUrl - URL of Appium server (e.g. http://127.0.0.1:4723)
     * @param {object} options.capabilities - Desired capabilities
     */
    async startSession(options) {
        console.log('[Mobile Engine] Connecting to Appium:', options);

        const { appiumUrl, capabilities } = options;

        // Parse URL (wdio expects parts)
        let url;
        try {
            url = new URL(appiumUrl || 'http://127.0.0.1:4723');
        } catch (e) {
            return { error: 'Invalid Appium URL' };
        }

        const wdioOptions = {
            protocol: url.protocol.replace(':', ''),
            hostname: url.hostname,
            port: parseInt(url.port),
            path: url.pathname === '/' ? '/wd/hub' : url.pathname, // Standard Appium path
            capabilities: capabilities || {
                platformName: 'Android',
                'appium:automationName': 'UiAutomator2',
                'appium:deviceName': 'Android Emulator',
                'appium:app': '/path/to/app.apk' // User should provide this or just launch browser
            },
            logLevel: 'error'
        };

        try {
            this.driver = await remote(wdioOptions);
            const sessionId = this.driver.sessionId;
            console.log('[Mobile Engine] Session started:', sessionId);

            // Return basic info to UI
            return {
                status: 'success',
                sessionId,
                capabilities: await this.driver.getCapabilities()
            };
        } catch (error) {
            console.error('[Mobile Engine] Connection Failed:', error);
            return { error: error.message, stack: error.stack };
        }
    }

    async executeGesture(action, params) {
        if (!this.driver) return { error: 'No active session' };

        try {
            switch (action) {
                case 'tap':
                    // X,Y tap or Element tap
                    if (params.x && params.y) {
                        await this.driver.touchPerform([{
                            action: 'tap',
                            options: { x: params.x, y: params.y }
                        }]);
                    }
                    break;
                case 'screenshot':
                    const b64 = await this.driver.takeScreenshot();
                    return { image: b64 };
                case 'source':
                    return { source: await this.driver.getPageSource() };
                default:
                    return { error: 'Unknown action' };
            }
            return { status: 'success' };
        } catch (e) {
            return { error: e.message };
        }
    }

    async stopSession() {
        if (this.driver) {
            console.log('[Mobile Engine] Stopping session');
            await this.driver.deleteSession();
            this.driver = null;
        }
        return { status: 'stopped' };
    }
}

module.exports = new MobileTestingEngine();

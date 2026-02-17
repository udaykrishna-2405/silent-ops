const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');

// Engines
const uiEngine = require('./engine/ui-runner');
const apiEngine = require('./engine/api-runner');
const mobileEngine = require('./engine/mobile-runner');
const sastEngine = require('./engine/sast-runner');
const dastEngine = require('./engine/dast-runner');
const reportGenerator = require('./services/report-generator');
const scheduler = require('./services/scheduler');
const visualRunner = require('./engine/visual-runner');
const performanceRunner = require('./engine/performance-runner');
const dbManager = require('./db/manager'); // Database Manager

function createWindow() {
    const mainWindow = new BrowserWindow({
        width: 1280,
        height: 800,
        minWidth: 1024,
        minHeight: 768,
        title: 'SilentOps Enterprise',
        resizable: true, // Allow resizing
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true,
        },
        // Cyber-security aesthetic - dark frame
        backgroundColor: '#050a14',
        darkTheme: true,
        titleBarStyle: 'hidden',
        titleBarOverlay: {
            color: '#050a14',
            symbolColor: '#ffffff',
            height: 30
        },
    });

    mainWindow.maximize(); // Maximize on launch

    // In development, load from localhost. In production, load from file.
    const isDev = !app.isPackaged;
    const startUrl = isDev
        ? 'http://localhost:3000'
        : `file://${path.join(__dirname, '../out/index.html')}`;

    mainWindow.loadURL(startUrl);

    if (isDev) {
        // mainWindow.webContents.openDevTools();
    }
}

app.whenReady().then(() => {
    // Initialize Database
    try {
        dbManager.init();
        scheduler.init();
    } catch (e) {
        console.error('Init Failed:', e);
    }

    // IPC Handlers - Engine
    ipcMain.handle('engine:run-ui', async (event, options) => {
        try {
            await uiEngine.launchBrowser(options.browser || 'chromium', options.headless);
            return await uiEngine.executeStep('goto', { url: options.url });
        } catch (error) {
            return { error: error.message };
        }
    });

    ipcMain.handle('engine:run-api', async (event, options) => {
        return await apiEngine.makeRequest(options);
    });

    ipcMain.handle('engine:run-mobile', async (event, options) => {
        return await mobileEngine.startSession(options);
    });

    ipcMain.handle('engine:run-sast', async (event, dirPath) => {
        return await sastEngine.scanDirectory(dirPath);
    });

    ipcMain.handle('engine:run-dast', async (event, url) => {
        return await dastEngine.scanUrl(url);
    });

    // IPC Handlers - Database
    ipcMain.handle('db:get-projects', (event, orgId) => {
        return dbManager.getAllProjects(orgId);
    });

    ipcMain.handle('db:create-project', (event, project) => {
        return dbManager.createProject(project);
    });

    ipcMain.handle('db:get-stats', (event, orgId) => {
        return dbManager.getStats(orgId);
    });

    ipcMain.handle('db:save-secret', (event, { orgId, key, value }) => {
        return dbManager.saveSecret(orgId, key, value);
    });

    ipcMain.handle('db:get-secret', (event, { orgId, key }) => {
        return dbManager.getSecret(orgId, key);
    });

    // SAST Rules
    ipcMain.handle('db:get-sast-rules', () => {
        return dbManager.getSastRules();
    });

    ipcMain.handle('db:save-sast-rule', (event, rule) => {
        return dbManager.saveSastRule(rule);
    });

    ipcMain.handle('db:delete-sast-rule', (event, id) => {
        return dbManager.deleteSastRule(id);
    });

    // Reports
    ipcMain.handle('report:generate', (event, data) => {
        return reportGenerator.generateHtmlReport(data);
    });

    // Scheduling
    ipcMain.handle('scheduler:get-jobs', () => {
        return dbManager.getScheduledJobs();
    });

    ipcMain.handle('scheduler:create-job', (event, job) => {
        const newJob = dbManager.createScheduledJob(job);
        scheduler.reloadJobs(); // Refresh scheduler
        return newJob;
    });

    ipcMain.handle('scheduler:toggle-job', (event, { id, active }) => {
        const res = dbManager.toggleScheduledJob(id, active);
        scheduler.reloadJobs();
        return res;
    });

    ipcMain.handle('scheduler:delete-job', (event, id) => {
        const res = dbManager.deleteScheduledJob(id);
        scheduler.reloadJobs();
        return res;
    });

    // Visual Testing
    ipcMain.handle('visual:compare', async (event, { testName, url }) => {
        return await visualRunner.compare(testName, url);
    });

    ipcMain.handle('visual:get-baselines', async () => {
        return await visualRunner.getBaselines();
    });

    // Performance Testing
    ipcMain.handle('perf:run-load-test', async (event, options) => {
        return await performanceRunner.runLoadTest(options);
    });

    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

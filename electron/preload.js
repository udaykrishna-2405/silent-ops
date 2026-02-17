const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    runUiTest: (options) => ipcRenderer.invoke('engine:run-ui', options),
    runApiTest: (options) => ipcRenderer.invoke('engine:run-api', options),
    runMobileTest: (options) => ipcRenderer.invoke('engine:run-mobile', options),
    runSastScan: (dirPath) => ipcRenderer.invoke('engine:run-sast', dirPath),
    runDastScan: (url) => ipcRenderer.invoke('engine:run-dast', url),

    // Database Bridge
    db: {
        getProjects: (orgId) => ipcRenderer.invoke('db:get-projects', orgId),
        createProject: (project) => ipcRenderer.invoke('db:create-project', project),
        getStats: (orgId) => ipcRenderer.invoke('db:get-stats', orgId),

        // Secrets Management
        saveSecret: (orgId, key, value) => ipcRenderer.invoke('db:save-secret', { orgId, key, value }),
        getSecret: (orgId, key) => ipcRenderer.invoke('db:get-secret', { orgId, key }),

        // SAST Rules
        getSastRules: () => ipcRenderer.invoke('db:get-sast-rules'),
        saveSastRule: (rule) => ipcRenderer.invoke('db:save-sast-rule', rule),
        deleteSastRule: (id) => ipcRenderer.invoke('db:delete-sast-rule', id),

        // Reports
        generateReport: (data) => ipcRenderer.invoke('report:generate', data),

        // Scheduler
        getScheduledJobs: () => ipcRenderer.invoke('scheduler:get-jobs'),
        createScheduledJob: (job) => ipcRenderer.invoke('scheduler:create-job', job),
        toggleScheduledJob: (id, active) => ipcRenderer.invoke('scheduler:toggle-job', { id, active }),
        deleteScheduledJob: (id) => ipcRenderer.invoke('scheduler:delete-job', id),

        // Visual
        runVisualTest: (testName, url) => ipcRenderer.invoke('visual:compare', { testName, url }),
        getVisualBaselines: () => ipcRenderer.invoke('visual:get-baselines'),

        // Performance
        runLoadTest: (options) => ipcRenderer.invoke('perf:run-load-test', options),
    }
});

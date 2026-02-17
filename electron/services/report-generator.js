const fs = require('fs');
const path = require('path');
const { dialog } = require('electron');

class ReportGenerator {
    async generateHtmlReport(data) {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const defaultPath = `SilentOps-Report-${timestamp}.html`;

        const { filePath } = await dialog.showSaveDialog({
            title: 'Export Report',
            defaultPath: defaultPath,
            filters: [{ name: 'HTML Files', extensions: ['html'] }]
        });

        if (!filePath) return { canceled: true };

        const htmlContent = this._renderHtml(data);
        fs.writeFileSync(filePath, htmlContent);

        return { success: true, filePath };
    }

    _renderHtml(data) {
        // Basic HTML Template
        return `
<!DOCTYPE html>
<html>
<head>
    <title>SilentOps Security Report</title>
    <style>
        body { font-family: -apple-system, system-ui, sans-serif; padding: 40px; color: #1a1a1a; }
        .header { border-bottom: 2px solid #eaeaea; padding-bottom: 20px; margin-bottom: 40px; }
        .stat-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin-bottom: 40px; }
        .card { padding: 20px; border-radius: 8px; background: #f9f9f9; border: 1px solid #eee; }
        .metric { font-size: 24px; font-weight: bold; margin-bottom: 5px; }
        .label { color: #666; font-size: 14px; }
        .finding { padding: 15px; border: 1px solid #eee; margin-bottom: 10px; border-radius: 6px; }
        .finding.Critical { border-left: 4px solid #ef4444; }
        .finding.High { border-left: 4px solid #f97316; }
        .finding.Medium { border-left: 4px solid #eab308; }
        .severity { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: bold; }
        .Critical .severity { background: #fee2e2; color: #991b1b; }
        .High .severity { background: #ffedd5; color: #9a3412; }
        .Medium .severity { background: #fef9c3; color: #854d0e; }
    </style>
</head>
<body>
    <div class="header">
        <h1>SilentOps Scan Report</h1>
        <p>Generated on ${new Date().toLocaleString()}</p>
    </div>

    <div class="stat-grid">
        <div class="card">
            <div class="metric">${data.totalFindings || 0}</div>
            <div class="label">Total Findings</div>
        </div>
        <div class="card">
            <div class="metric">${data.criticalCount || 0}</div>
            <div class="label">Critical Issues</div>
        </div>
        <div class="card">
            <div class="metric">${data.scannedUrl || data.scannedPath || 'N/A'}</div>
            <div class="label">Target Scanned</div>
        </div>
    </div>

    <h2>Findings Log</h2>
    ${data.findings ? data.findings.map(f => `
        <div class="finding ${f.severity || f.risk}">
            <div class="severity">${f.severity || f.risk || 'Info'}</div>
            <h3>${f.title || f.issue}</h3>
            <p>${f.match || f.description || `Detected at ${f.file}:${f.line || ''}`}</p>
        </div>
    `).join('') : '<p>No issues found.</p>'}
</body>
</html>
        `;
    }
}

module.exports = new ReportGenerator();

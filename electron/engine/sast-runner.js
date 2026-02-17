const fs = require('fs');
const path = require('path');

class SastEngine {
    constructor() { }

    async scanDirectory(scanConfig) {
        // Support both old style (string path) and new style (object with path & rules)
        let dirPath = scanConfig;
        let rules = [];

        if (typeof scanConfig === 'object') {
            dirPath = scanConfig.path;
            rules = scanConfig.rules || [];
        }

        console.log('[SAST] Scanning:', dirPath);
        console.log('[SAST] Using Rules:', rules.length);

        const findings = [];

        if (!fs.existsSync(dirPath)) return { error: 'Directory does not exist' };

        const files = this._getAllFiles(dirPath);

        for (const file of files) {
            const content = fs.readFileSync(file, 'utf-8');

            rules.forEach(rule => {
                try {
                    const regex = new RegExp(rule.regex);
                    const match = content.match(regex);
                    if (match) {
                        const lines = content.substring(0, match.index).split('\n');
                        const lineNum = lines.length;

                        findings.push({
                            title: rule.name || rule.title,
                            severity: rule.severity,
                            file: path.relative(dirPath, file),
                            line: lineNum,
                            match: match[0],
                            timestamp: new Date().toISOString()
                        });
                    }
                } catch (e) {
                    console.error(`Invalid Regex for rule ${rule.name}:`, e);
                }
            });
        }

        return {
            scannedFiles: files.length,
            findings
        };
    }

    _getAllFiles(dirPath, arrayOfFiles) {
        files = fs.readdirSync(dirPath);
        arrayOfFiles = arrayOfFiles || [];

        files.forEach(file => {
            if (fs.statSync(dirPath + "/" + file).isDirectory()) {
                if (file !== 'node_modules' && file !== '.git' && file !== '.next') {
                    arrayOfFiles = this._getAllFiles(dirPath + "/" + file, arrayOfFiles);
                }
            } else {
                if (!file.match(/\.(png|jpg|jpeg|gif|svg|ico|pdf|zip|exe|dll|db|sqlite)$/)) {
                    arrayOfFiles.push(path.join(dirPath, "/", file));
                }
            }
        });

        return arrayOfFiles;
    }
}

module.exports = new SastEngine();

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const { app, safeStorage } = require('electron');
const crypto = require('crypto');
const { machineIdSync } = require('node-machine-id');

class DatabaseManager {
    constructor() {
        this.db = null;
        this.encryptionKey = null;
    }

    init() {
        const userDataPath = app.getPath('userData');
        const dbPath = path.join(userDataPath, 'silentops.db');
        console.log('Initializing Database at:', dbPath);

        // Derive a stable key from MachineID
        const machineId = machineIdSync();
        this.encryptionKey = crypto.createHash('sha256').update(machineId).digest();

        this.db = new Database(dbPath);
        this.runMigrations();
        this._seedDefaultRules();
    }

    runMigrations() {
        // ... (existing migration logic) ...
        const schemaPath = path.join(__dirname, 'schema.sql');
        if (fs.existsSync(schemaPath)) {
            const schema = fs.readFileSync(schemaPath, 'utf-8');
            this.db.exec(schema);
        } else {
            this.db.exec(`
                CREATE TABLE IF NOT EXISTS projects (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    organization_id TEXT NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE IF NOT EXISTS secrets (
                    id TEXT PRIMARY KEY,
                    organization_id TEXT NOT NULL,
                    key_name TEXT NOT NULL,
                    encrypted_value TEXT NOT NULL,
                    iv TEXT NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE IF NOT EXISTS sast_rules (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    regex TEXT NOT NULL,
                    severity TEXT NOT NULL,
                    description TEXT,
                    active BOOLEAN DEFAULT 1,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE IF NOT EXISTS scheduled_jobs (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    cron_expression TEXT NOT NULL,
                    type TEXT NOT NULL,
                    target TEXT NOT NULL,
                    active BOOLEAN DEFAULT 1,
                    last_run TIMESTAMP,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
             `);
        }
    }

    // --- Encryption Helpers ---
    encrypt(text) {
        const iv = crypto.randomBytes(16);
        const cipher = crypto.createCipheriv('aes-256-cbc', this.encryptionKey, iv);
        let encrypted = cipher.update(text, 'utf8', 'hex');
        encrypted += cipher.final('hex');
        return { iv: iv.toString('hex'), content: encrypted };
    }

    decrypt(hash) {
        const decipher = crypto.createDecipheriv('aes-256-cbc', this.encryptionKey, Buffer.from(hash.iv, 'hex'));
        let decrypted = decipher.update(hash.content, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
    }

    // --- Secrets Management ---
    saveSecret(organizationId, keyName, value) {
        const { iv, content } = this.encrypt(value);
        const id = crypto.randomUUID();
        const stmt = this.db.prepare('INSERT INTO secrets (id, organization_id, key_name, encrypted_value, iv) VALUES (?, ?, ?, ?, ?)');
        stmt.run(id, organizationId, keyName, content, iv);
        return { id, keyName, masked: '********' };
    }

    getSecret(organizationId, keyName) {
        const row = this.db.prepare('SELECT * FROM secrets WHERE organization_id = ? AND key_name = ?').get(organizationId, keyName);
        if (!row) return null;
        try {
            return this.decrypt({ iv: row.iv, content: row.encrypted_value });
        } catch (e) {
            console.error('Decryption failed:', e);
            return null;
        }
    }

    // --- SAST Rules ---
    getSastRules() {
        return this.db.prepare('SELECT * FROM sast_rules WHERE active = 1').all();
    }

    saveSastRule(rule) {
        const stmt = this.db.prepare('INSERT INTO sast_rules (id, name, regex, severity, description, active) VALUES (?, ?, ?, ?, ?, ?)');
        const id = crypto.randomUUID();
        try {
            stmt.run(id, rule.name, rule.regex, rule.severity, rule.description || '', 1);
            return { ...rule, id };
        } catch (err) {
            console.error('Failed to save rule:', err);
            return { error: err.message };
        }
    }

    deleteSastRule(id) {
        this.db.prepare('DELETE FROM sast_rules WHERE id = ?').run(id);
        return { success: true };
    }

    _seedDefaultRules() {
        const count = this.db.prepare('SELECT COUNT(*) as count FROM sast_rules').get().count;
        if (count === 0) {
            console.log('Seeding default SAST rules...');
            const defaults = [
                { name: 'AWS Access Key', regex: 'AKIA[0-9A-Z]{16}', severity: 'Critical', description: 'AWS Access Key exposed' },
                { name: 'Private Key', regex: '-----BEGIN PRIVATE KEY-----', severity: 'Critical', description: 'Private Key exposed' },
                { name: 'Generic API Key', regex: 'api_key\\s*=\\s*[\'"][a-zA-Z0-9]{20,}', severity: 'High', description: 'Possible Hardcoded API Key' },
                { name: 'Dangerous Eval', regex: 'eval\\(', severity: 'High', description: 'Dangerous use of eval()' },
                { name: 'Weak Hash (MD5)', regex: 'md5\\(', severity: 'Medium', description: 'Weak Hashing Algorithm' }
            ];

            const stmt = this.db.prepare('INSERT INTO sast_rules (id, name, regex, severity, description, active) VALUES (?, ?, ?, ?, ?, ?)');
            defaults.forEach(rule => {
                stmt.run(crypto.randomUUID(), rule.name, rule.regex, rule.severity, rule.description, 1);
            });
        }
    }

    // --- Scheduled Jobs ---
    getScheduledJobs() {
        return this.db.prepare('SELECT * FROM scheduled_jobs ORDER BY created_at DESC').all();
    }

    createScheduledJob(job) {
        const stmt = this.db.prepare('INSERT INTO scheduled_jobs (id, name, cron_expression, type, target, active) VALUES (?, ?, ?, ?, ?, ?)');
        const id = crypto.randomUUID();
        try {
            stmt.run(id, job.name, job.cron_expression, job.type, job.target, job.active ? 1 : 0);
            return { ...job, id };
        } catch (err) {
            console.error('Failed to create job:', err);
            return { error: err.message };
        }
    }

    toggleScheduledJob(id, active) {
        this.db.prepare('UPDATE scheduled_jobs SET active = ? WHERE id = ?').run(active ? 1 : 0, id);
        return { success: true };
    }

    deleteScheduledJob(id) {
        this.db.prepare('DELETE FROM scheduled_jobs WHERE id = ?').run(id);
        return { success: true };
    }

    // Projects
    getAllProjects(organizationId) {
        return this.db.prepare('SELECT * FROM projects WHERE organization_id = ?').all(organizationId);
    }

    createProject(project) {
        const stmt = this.db.prepare('INSERT INTO projects (id, name, organization_id, created_at) VALUES (?, ?, ?, ?)');
        const id = crypto.randomUUID();
        const created_at = new Date().toISOString();

        try {
            stmt.run(id, project.name, project.organization_id, created_at);
            return { ...project, id, created_at };
        } catch (err) {
            console.error('Insert failed:', err);
            return null;
        }
    }

    getStats(organizationId) {
        const projectCount = this.db.prepare('SELECT COUNT(*) as count FROM projects WHERE organization_id = ?').get(organizationId).count;
        return {
            totalProjects: projectCount,
            activeScans: 0,
            totalVulnerabilities: 0,
            securityScore: 100
        };
    }
}

module.exports = new DatabaseManager();

import type { DashboardStats } from '@/lib/db/types';

/**
 * Demo Mode Configuration
 *
 * When DEMO_MODE=true in .env.local, all authentication is bypassed
 * and a hardcoded demo user is injected throughout the app.
 *
 * To restore real auth: remove DEMO_MODE from .env.local and restart.
 */

export const DEMO_MODE = process.env.DEMO_MODE === 'true';

export const demoUser = {
    id: 'demo-user-001',
    email: 'demo@silentops.ai',
    name: 'Demo Admin',
    role: 'admin',
    organization: 'SilentOps Labs',
};

export const DEMO_ORG_ID = 'demo-org-001';

/** Returns demoUser shaped like a Supabase auth user */
export function getDemoAuthUser() {
    return {
        id: demoUser.id,
        email: demoUser.email,
        user_metadata: {
            full_name: demoUser.name,
            avatar_url: '',
        },
    };
}

/** Mock dashboard stats for demo mode */
export function getDemoStats(): DashboardStats {
    return {
        totalProjects: 12,
        activeScans: 3,
        totalVulnerabilities: 47,
        securityScore: 85,
        activity: [
            { id: '1', type: 'success', user: 'Demo Admin', action: 'completed SAST scan on', target: 'payment-service', time: '2 minutes ago' },
            { id: '2', type: 'error', user: 'CI Pipeline', action: 'found critical vuln in', target: 'auth-module', time: '15 minutes ago' },
            { id: '3', type: 'warning', user: 'Demo Admin', action: 'started DAST scan on', target: 'api-gateway', time: '1 hour ago' },
            { id: '4', type: 'success', user: 'Scheduler', action: 'generated report for', target: 'Q1 Security Audit', time: '3 hours ago' },
        ],
        trends: [
            { date: 'Mon', critical: 5, high: 12, medium: 8, low: 3 },
            { date: 'Tue', critical: 4, high: 10, medium: 7, low: 2 },
            { date: 'Wed', critical: 6, high: 14, medium: 9, low: 4 },
            { date: 'Thu', critical: 3, high: 9, medium: 6, low: 2 },
            { date: 'Fri', critical: 2, high: 7, medium: 5, low: 1 },
            { date: 'Sat', critical: 2, high: 5, medium: 4, low: 1 },
            { date: 'Sun', critical: 1, high: 4, medium: 3, low: 1 },
        ],
    };
}

/** Demo project list */
export function getDemoProjects() {
    return [
        { id: 'proj-001', name: 'payment-service', description: 'Core payment processing API', type: 'api', organization_id: DEMO_ORG_ID, created_at: '2026-01-15T08:00:00Z' },
        { id: 'proj-002', name: 'auth-module', description: 'Authentication & session management', type: 'web', organization_id: DEMO_ORG_ID, created_at: '2026-01-20T10:00:00Z' },
        { id: 'proj-003', name: 'api-gateway', description: 'Public-facing API gateway', type: 'api', organization_id: DEMO_ORG_ID, created_at: '2026-02-01T09:00:00Z' },
        { id: 'proj-004', name: 'customer-portal', description: 'React SPA for end users', type: 'web', organization_id: DEMO_ORG_ID, created_at: '2026-02-10T11:00:00Z' },
    ];
}

/** Demo scan records for SAST / DAST pages */
export function getDemoScans(type: 'sast' | 'dast') {
    const base = [
        {
            id: `${type}-scan-001`,
            type,
            status: 'completed',
            findings_count: 7,
            created_at: '2026-03-11T08:00:00Z',
            created_by: demoUser.id,
            projects: { id: 'proj-002', name: 'auth-module', organization_id: DEMO_ORG_ID },
        },
        {
            id: `${type}-scan-002`,
            type,
            status: 'completed',
            findings_count: 3,
            created_at: '2026-03-10T14:30:00Z',
            created_by: demoUser.id,
            projects: { id: 'proj-001', name: 'payment-service', organization_id: DEMO_ORG_ID },
        },
        {
            id: `${type}-scan-003`,
            type,
            status: 'in_progress',
            findings_count: 0,
            created_at: '2026-03-11T09:45:00Z',
            created_by: demoUser.id,
            projects: { id: 'proj-003', name: 'api-gateway', organization_id: DEMO_ORG_ID },
        },
        {
            id: `${type}-scan-004`,
            type,
            status: 'failed',
            findings_count: 0,
            created_at: '2026-03-09T22:00:00Z',
            created_by: demoUser.id,
            projects: { id: 'proj-004', name: 'customer-portal', organization_id: DEMO_ORG_ID },
        },
    ];

    // DAST-specific overrides for realism
    if (type === 'dast') {
        base[0].findings_count = 12;
        base[1].findings_count = 5;
    }

    return base;
}

/** Demo vulnerability findings */
export function getDemoVulnerabilities() {
    return [
        { id: 'v-001', scan_id: 'sast-scan-001', severity: 'critical', title: 'SQL Injection', file: 'src/api/users.ts', line: 42, description: 'Unsanitized user input passed directly to database query.', remediation: 'Use parameterized queries or an ORM.' },
        { id: 'v-002', scan_id: 'sast-scan-001', severity: 'high', title: 'Hardcoded Secret', file: 'src/config/keys.ts', line: 12, description: 'API key hardcoded in source file instead of environment variable.', remediation: 'Move to .env and use process.env.' },
        { id: 'v-003', scan_id: 'sast-scan-001', severity: 'high', title: 'XSS Vulnerability', file: 'src/views/profile.tsx', line: 88, description: 'User-controlled data rendered without sanitization via dangerouslySetInnerHTML.', remediation: 'Use DOMPurify or escape output before rendering.' },
        { id: 'v-004', scan_id: 'sast-scan-001', severity: 'medium', title: 'Insecure Direct Object Reference', file: 'src/api/orders.ts', line: 61, description: 'Order ID not validated against authenticated user.', remediation: 'Verify resource ownership before returning data.' },
        { id: 'v-005', scan_id: 'dast-scan-001', severity: 'critical', title: 'Authentication Bypass', file: '/api/admin/users', line: 0, description: 'Admin endpoint accessible without valid session token.', remediation: 'Apply authentication middleware to all admin routes.' },
        { id: 'v-006', scan_id: 'dast-scan-001', severity: 'high', title: 'Rate Limiting Missing', file: '/api/auth/login', line: 0, description: 'Login endpoint has no rate limiting, enabling brute force attacks.', remediation: 'Implement rate limiting (e.g., express-rate-limit).' },
    ];
}

/** Demo API test records */
export function getDemoApiTests() {
    return [
        { id: 'at-001', name: 'Auth Login Fuzz Test', endpoint_url: 'https://api.example.com/auth/login', method: 'POST', status: 'passed', project_id: 'proj-002', created_by: demoUser.id, created_at: '2026-03-11T07:00:00Z', projects: { name: 'auth-module' } },
        { id: 'at-002', name: 'User Profile BOLA Check', endpoint_url: 'https://api.example.com/users/{id}', method: 'GET', status: 'failed', project_id: 'proj-001', created_by: demoUser.id, created_at: '2026-03-10T16:00:00Z', projects: { name: 'payment-service' } },
        { id: 'at-003', name: 'Payment Endpoint Rate Limit Test', endpoint_url: 'https://api.example.com/payments', method: 'POST', status: 'passed', project_id: 'proj-001', created_by: demoUser.id, created_at: '2026-03-10T12:00:00Z', projects: { name: 'payment-service' } },
        { id: 'at-004', name: 'Admin API Schema Validation', endpoint_url: 'https://api.example.com/admin/users', method: 'GET', status: 'pending', project_id: 'proj-003', created_by: demoUser.id, created_at: '2026-03-11T09:00:00Z', projects: { name: 'api-gateway' } },
    ];
}

/** Demo audit log entries */
export function getDemoAuditLogs() {
    return [
        { id: 'al-001', action: 'SCAN_STARTED', user_id: demoUser.id, target_resource: 'auth-module', created_at: '2026-03-11T09:45:00Z', profiles: { full_name: 'Demo Admin', email: demoUser.email } },
        { id: 'al-002', action: 'VULNERABILITY_FOUND', user_id: demoUser.id, target_resource: 'payment-service — SQL Injection', created_at: '2026-03-11T08:12:00Z', profiles: { full_name: 'CI Pipeline', email: 'ci@silentops.ai' } },
        { id: 'al-003', action: 'REPORT_GENERATED', user_id: demoUser.id, target_resource: 'Q1 Security Audit Report', created_at: '2026-03-11T07:00:00Z', profiles: { full_name: 'Demo Admin', email: demoUser.email } },
        { id: 'al-004', action: 'PROJECT_CREATED', user_id: demoUser.id, target_resource: 'customer-portal', created_at: '2026-03-10T14:00:00Z', profiles: { full_name: 'Demo Admin', email: demoUser.email } },
        { id: 'al-005', action: 'SCAN_COMPLETED', user_id: demoUser.id, target_resource: 'payment-service — SAST', created_at: '2026-03-10T13:45:00Z', profiles: { full_name: 'Scheduler', email: 'scheduler@silentops.ai' } },
        { id: 'al-006', action: 'USER_LOGIN', user_id: demoUser.id, target_resource: 'demo@silentops.ai', created_at: '2026-03-10T08:00:00Z', profiles: { full_name: 'Demo Admin', email: demoUser.email } },
        { id: 'al-007', action: 'API_TEST_CREATED', user_id: demoUser.id, target_resource: 'Auth Login Fuzz Test', created_at: '2026-03-10T07:00:00Z', profiles: { full_name: 'Demo Admin', email: demoUser.email } },
        { id: 'al-008', action: 'SETTINGS_UPDATED', user_id: demoUser.id, target_resource: 'notification_preferences', created_at: '2026-03-09T18:30:00Z', profiles: { full_name: 'Demo Admin', email: demoUser.email } },
    ];
}

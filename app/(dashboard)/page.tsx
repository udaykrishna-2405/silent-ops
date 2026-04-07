import { createClient } from '@/lib/supabase/server';
import { cookies } from 'next/headers';
import { DashboardClient } from './dashboard-client';
import { redirect } from 'next/navigation';
import { DEMO_MODE, getDemoAuthUser, getDemoStats, DEMO_ORG_ID } from '@/lib/demo';

async function getDashboardStats(orgId: string) {
    const supabase = createClient();

    const { data: membership } = await supabase
        .from('organization_members')
        .select('role')
        .eq('organization_id', orgId)
        .single();

    if (!membership) return null;

    // Parallel data fetching
    const [projectsRes, scansRes, findingsRes, recentScansRes] = await Promise.all([
        supabase
            .from('projects')
            .select('id, name, risk_score')
            .eq('organization_id', orgId)
            .eq('is_archived', false),

        supabase
            .from('scans')
            .select('id, status')
            .in('status', ['queued', 'running'])
            .in('project_id', []),   // Subquery workaround — will be populated below

        supabase
            .from('findings')
            .select('severity, status, created_at')
            .eq('organization_id', orgId)
            .eq('status', 'open'),

        supabase
            .from('scans')
            .select('id, scan_types, status, findings_count, created_at, completed_at, project_id, projects(name)')
            .order('created_at', { ascending: false })
            .limit(8),
    ]);

    const projects = projectsRes.data ?? [];
    const projectIds = projects.map(p => p.id);
    const allFindings = findingsRes.data ?? [];
    const recentScans = recentScansRes.data ?? [];

    // Active scans count (scans in running/queued for projects in this org)
    const { count: activeScans } = await supabase
        .from('scans')
        .select('id', { count: 'exact', head: true })
        .in('status', ['queued', 'running'])
        .in('project_id', projectIds);

    // Severity breakdown
    const breakdownCounts = {
        critical: allFindings.filter(f => f.severity === 'critical').length,
        high: allFindings.filter(f => f.severity === 'high').length,
        medium: allFindings.filter(f => f.severity === 'medium').length,
        low: allFindings.filter(f => f.severity === 'low').length,
        info: allFindings.filter(f => f.severity === 'info').length,
    };

    // Risk score (average across projects)
    const avgRiskScore = projects.length > 0
        ? Math.round(projects.reduce((sum, p) => sum + (p.risk_score ?? 0), 0) / projects.length)
        : 0;

    // 7-day trend (group by day)
    const now = new Date();
    const trends = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(now);
        d.setDate(d.getDate() - (6 - i));
        const dateStr = d.toLocaleDateString('en-US', { weekday: 'short' });
        const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        const dayEnd = new Date(dayStart);
        dayEnd.setDate(dayEnd.getDate() + 1);

        const dayFindings = allFindings.filter(f => {
            const fd = new Date(f.created_at);
            return fd >= dayStart && fd < dayEnd;
        });

        return {
            date: dateStr,
            critical: dayFindings.filter(f => f.severity === 'critical').length,
            high: dayFindings.filter(f => f.severity === 'high').length,
            medium: dayFindings.filter(f => f.severity === 'medium').length,
            low: dayFindings.filter(f => f.severity === 'low').length,
        };
    });

    const feedScans = recentScans.map((scan: any) => ({
        id: scan.id,
        type: scan.scan_types?.[0] ?? 'sast',
        status: scan.status,
        project_name: scan.projects?.name ?? 'Unknown',
        project_id: scan.project_id,
        findings_count: scan.findings_count ?? 0,
        created_at: scan.created_at,
        completed_at: scan.completed_at,
    }));

    return {
        totalProjects: projects.length,
        activeScans: activeScans ?? 0,
        totalVulnerabilities: allFindings.length,
        securityScore: Math.max(0, 100 - avgRiskScore),
        riskScore: avgRiskScore,
        severityBreakdown: breakdownCounts,
        activity: [],
        trends,
        recentScans: feedScans,
    };
}

export default async function DashboardPage() {
    // ── DEMO MODE ──
    if (DEMO_MODE) {
        const stats = getDemoStats();
        const user = getDemoAuthUser();
        const demoStats = {
            ...stats,
            riskScore: 42,
            severityBreakdown: { critical: 5, high: 12, medium: 18, low: 8, info: 4 },
            recentScans: [
                { id: 's1', type: 'sast', status: 'completed', project_name: 'payment-service', project_id: 'proj-001', findings_count: 7, created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), completed_at: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString() },
                { id: 's2', type: 'dast', status: 'running', project_name: 'auth-module', project_id: 'proj-002', findings_count: 0, created_at: new Date(Date.now() - 30 * 60 * 1000).toISOString(), completed_at: null },
                { id: 's3', type: 'api', status: 'completed', project_name: 'api-gateway', project_id: 'proj-003', findings_count: 3, created_at: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(), completed_at: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString() },
                { id: 's4', type: 'sast', status: 'failed', project_name: 'customer-portal', project_id: 'proj-004', findings_count: 0, created_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), completed_at: null },
            ],
        };
        return <DashboardClient stats={demoStats} user={user} />;
    }

    // ── PRODUCTION ──
    const cookieStore = cookies();
    const supabase = createClient();

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect('/auth/login');

    let orgId = cookieStore.get('current_org')?.value;

    if (!orgId) {
        const { data: membership } = await supabase
            .from('organization_members')
            .select('organization_id')
            .eq('user_id', user.id)
            .limit(1)
            .single();

        if (membership) {
            orgId = membership.organization_id;
        } else {
            redirect('/auth/onboarding');
        }
    }

    const stats = await getDashboardStats(orgId!);
    return <DashboardClient stats={stats} user={user} />;
}

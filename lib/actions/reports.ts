'use server';

import { createClient } from '@/lib/supabase/server';
import { DEMO_MODE, getDemoProjects, getDemoVulnerabilities } from '@/lib/demo';
import { requireRole, getUserPrimaryOrgId } from '@/lib/rbac';
import { logAudit } from '@/lib/audit';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

export type ActionState = { message?: string | null; success?: boolean; data?: unknown };
export type ReportFormat = 'pdf' | 'csv' | 'json' | 'sarif' | 'executive';
export type ReportType = 'full' | 'executive' | 'compliance' | 'technical';

const GenerateReportSchema = z.object({
    project_id: z.string().min(1, 'Project is required'),
    format: z.enum(['pdf', 'csv', 'json', 'sarif', 'executive']).default('json'),
    type: z.enum(['full', 'executive', 'compliance', 'technical']).default('full'),
});

// ── Generate Report ───────────────────────────────────────────────────────────

export async function generateReport(
    prevState: ActionState,
    formData: FormData
): Promise<ActionState> {
    const parsed = GenerateReportSchema.safeParse({
        project_id: formData.get('project_id'),
        format: formData.get('format') || 'json',
        type: formData.get('type') || 'full',
    });

    if (!parsed.success) return { message: parsed.error.issues[0].message };

    const { project_id, format, type } = parsed.data;

    if (DEMO_MODE) {
        // Demo mode: return a static mock report URL
        await new Promise(resolve => setTimeout(resolve, 1200));
        const demoFindings = getDemoVulnerabilities();
        const projects = getDemoProjects();
        const project = projects.find(p => p.id === project_id) ?? projects[0];

        if (format === 'json') {
            const report = {
                generated_at: new Date().toISOString(),
                project: { id: project.id, name: project.name },
                summary: {
                    total_findings: demoFindings.length,
                    critical: demoFindings.filter(f => f.severity === 'critical').length,
                    high: demoFindings.filter(f => f.severity === 'high').length,
                    medium: demoFindings.filter(f => f.severity === 'medium').length,
                },
                findings: demoFindings,
            };
            return {
                success: true,
                message: 'Report generated (demo)',
                data: { format, content: JSON.stringify(report, null, 2) }
            };
        }

        if (format === 'sarif') {
            const sarif = {
                version: '2.1.0',
                $schema: 'https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json',
                runs: [{
                    tool: { driver: { name: 'SilentOps', version: '2.0.0', rules: [] } },
                    results: demoFindings.map(f => ({
                        ruleId: f.id,
                        message: { text: f.description },
                        level: f.severity === 'critical' || f.severity === 'high' ? 'error' : 'warning',
                        locations: f.file ? [{
                            physicalLocation: {
                                artifactLocation: { uri: f.file },
                                region: { startLine: f.line || 1 }
                            }
                        }] : [],
                    })),
                }],
            };
            return {
                success: true,
                message: 'SARIF report generated (demo)',
                data: { format: 'sarif', content: JSON.stringify(sarif, null, 2) }
            };
        }

        if (format === 'csv') {
            const header = 'ID,Title,Severity,File,Line,Status';
            const rows = demoFindings.map(f =>
                `${f.id},"${f.title}",${f.severity},"${f.file ?? ''}",${f.line ?? ''},open`
            );
            return {
                success: true,
                message: 'CSV report generated (demo)',
                data: { format: 'csv', content: [header, ...rows].join('\n') }
            };
        }

        return {
            success: true,
            message: `${format.toUpperCase()} report for ${project.name} generated successfully (demo).`,
        };
    }

    // ── PRODUCTION ──────────────────────────────────────────────────────────
    const supabase = createClient();
    const { data: project } = await supabase
        .from('projects')
        .select('id, name, organization_id')
        .eq('id', project_id)
        .single();

    if (!project) return { message: 'Project not found' };
    if (project.organization_id) await requireRole(project.organization_id, 'security_lead');

    const { data: findings } = await supabase
        .from('findings')
        .select('*')
        .eq('project_id', project_id)
        .order('severity', { ascending: true });

    const reportData = {
        generated_at: new Date().toISOString(),
        project: { id: project.id, name: project.name },
        findings: findings ?? [],
        summary: {
            total: findings?.length ?? 0,
            critical: findings?.filter(f => f.severity === 'critical').length ?? 0,
            high: findings?.filter(f => f.severity === 'high').length ?? 0,
            medium: findings?.filter(f => f.severity === 'medium').length ?? 0,
            low: findings?.filter(f => f.severity === 'low').length ?? 0,
        },
    };

    // Insert report record
    const { data: report, error } = await supabase
        .from('reports')
        .insert({
            project_id,
            organization_id: project.organization_id,
            format,
            type,
            status: 'completed',
            findings_count: reportData.summary.total,
            content: format === 'json' ? JSON.stringify(reportData) : null,
        })
        .select('id')
        .single();

    if (error) return { message: error.message };

    await logAudit({
        action: 'report.generated',
        organizationId: project.organization_id,
        resourceType: 'report',
        resourceId: report?.id,
        metadata: { format, type, project_id },
    });

    revalidatePath('/reports');
    return {
        success: true,
        message: `${format.toUpperCase()} report generated for ${project.name}.`,
        data: format === 'json' ? { format, content: JSON.stringify(reportData, null, 2) } : undefined,
    };
}

// ── Get Reports ───────────────────────────────────────────────────────────────

export async function getReports() {
    if (DEMO_MODE) {
        const projects = getDemoProjects();
        return [
            {
                id: 'rpt-001',
                format: 'pdf',
                type: 'executive',
                status: 'completed',
                findings_count: 10,
                created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
                projects: { id: projects[0].id, name: projects[0].name },
            },
            {
                id: 'rpt-002',
                format: 'sarif',
                type: 'technical',
                status: 'completed',
                findings_count: 7,
                created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
                projects: { id: projects[1].id, name: projects[1].name },
            },
            {
                id: 'rpt-003',
                format: 'csv',
                type: 'compliance',
                status: 'completed',
                findings_count: 47,
                created_at: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
                projects: { id: projects[2].id, name: projects[2].name },
            },
        ];
    }

    const supabase = createClient();
    const orgId = await getUserPrimaryOrgId();
    if (!orgId) return [];

    const { data } = await supabase
        .from('reports')
        .select('*, projects(id, name)')
        .eq('organization_id', orgId)
        .order('created_at', { ascending: false })
        .limit(50);

    return data ?? [];
}

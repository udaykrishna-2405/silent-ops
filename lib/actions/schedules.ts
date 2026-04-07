'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { DEMO_MODE, demoUser } from '@/lib/demo';
import { requireRole, getUserPrimaryOrgId } from '@/lib/rbac';
import { logAudit } from '@/lib/audit';
import type { ScanSchedule } from '@/types/database';

export type ActionState = { message?: string | null; success?: boolean };

// ─── Get Schedules ────────────────────────────────────────────
export async function getSchedules(projectId?: string): Promise<ScanSchedule[]> {
    if (DEMO_MODE) {
        return [
            {
                id: 'sched-001', project_id: 'proj-001', scan_types: ['sast', 'secrets'],
                cron_expression: '0 2 * * 1', timezone: 'UTC', is_active: true,
                eventbridge_rule_name: null, last_run_at: '2026-03-24T02:00:00Z',
                next_run_at: '2026-03-31T02:00:00Z', created_by: demoUser.id,
                created_at: '2026-01-15T00:00:00Z',
            },
            {
                id: 'sched-002', project_id: 'proj-002', scan_types: ['sast', 'sca', 'dast'],
                cron_expression: '0 6 * * *', timezone: 'UTC', is_active: false,
                eventbridge_rule_name: null, last_run_at: '2026-03-28T06:00:00Z',
                next_run_at: null, created_by: demoUser.id, created_at: '2026-02-01T00:00:00Z',
            },
        ];
    }

    const supabase = createClient();
    let query = supabase.from('scan_schedules').select('*').order('created_at', { ascending: false });
    if (projectId) query = query.eq('project_id', projectId);

    const { data } = await query;
    return (data ?? []) as ScanSchedule[];
}

// ─── Create Schedule ──────────────────────────────────────────
export async function createSchedule(prevState: ActionState, formData: FormData): Promise<ActionState> {
    const project_id = formData.get('project_id') as string;
    const scan_types = formData.getAll('scan_types') as string[];
    const cron_expression = formData.get('cron_expression') as string;
    const timezone = (formData.get('timezone') as string) || 'UTC';

    if (!project_id || !scan_types.length || !cron_expression) {
        return { message: 'Project, scan types, and schedule are required.' };
    }

    if (DEMO_MODE) return { success: true };

    const supabase = createClient();
    const { data: project } = await supabase.from('projects').select('organization_id').eq('id', project_id).single();
    if (project?.organization_id) await requireRole(project.organization_id, 'developer');

    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from('scan_schedules').insert({
        project_id, scan_types, cron_expression, timezone, created_by: user?.id ?? null,
    });

    if (error) return { message: error.message };

    await logAudit({ action: 'scan.created', resourceType: 'schedule' });
    revalidatePath('/scheduling');
    return { success: true };
}

// ─── Toggle Schedule ──────────────────────────────────────────
export async function toggleSchedule(scheduleId: string, isActive: boolean): Promise<ActionState> {
    if (DEMO_MODE) return { success: true };

    const supabase = createClient();
    const { error } = await supabase.from('scan_schedules').update({ is_active: !isActive }).eq('id', scheduleId);

    if (error) return { message: error.message };
    revalidatePath('/scheduling');
    return { success: true };
}

// ─── Delete Schedule ──────────────────────────────────────────
export async function deleteSchedule(scheduleId: string): Promise<ActionState> {
    if (DEMO_MODE) return { success: true };

    const supabase = createClient();
    const { error } = await supabase.from('scan_schedules').delete().eq('id', scheduleId);

    if (error) return { message: error.message };
    revalidatePath('/scheduling');
    return { success: true };
}

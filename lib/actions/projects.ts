'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { DEMO_MODE, demoUser, getDemoProjects } from '@/lib/demo';
import { requireRole, getUserPrimaryOrgId } from '@/lib/rbac';
import { logAudit } from '@/lib/audit';
import { CreateProjectSchema, UpdateProjectSchema } from '@/lib/validations/project';
import type { ProjectWithStats } from '@/types/database';

export type ActionState = { message?: string | null; success?: boolean };

// ─── Create Project ───────────────────────────────────────────
export async function createProject(
  prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const organizationId = formData.get('organization_id') as string | null;
  const parsed = CreateProjectSchema.safeParse({
    name: formData.get('name'),
    description: formData.get('description') || undefined,
    type: formData.get('type') || 'web',
    default_branch: formData.get('default_branch') || 'main',
    organization_id: organizationId || undefined,
    repository_url: formData.get('repository_url') || undefined,
  });

  if (!parsed.success) return { message: parsed.error.issues[0].message };

  if (DEMO_MODE) {
    revalidatePath('/projects');
    redirect('/projects');
  }

  if (organizationId) {
    await requireRole(organizationId, 'developer');
  }

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: project, error } = await supabase.from('projects').insert({
    name: parsed.data.name,
    description: parsed.data.description ?? null,
    type: parsed.data.type,
    default_branch: parsed.data.default_branch,
    organization_id: organizationId ?? null,
    user_id: !organizationId ? (user?.id ?? null) : null,
    repository_url: parsed.data.repository_url ?? null,
  }).select('id').single();

  if (error) return { message: error.message };

  await logAudit({
    action: 'project.created', organizationId,
    resourceType: 'project', resourceId: project.id,
  });

  revalidatePath('/projects');
  redirect(`/projects/${project.id}`);
}

// ─── Get Projects ─────────────────────────────────────────────
export async function getProjects(): Promise<ProjectWithStats[]> {
  if (DEMO_MODE) return getDemoProjects() as unknown as ProjectWithStats[];

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const orgId = await getUserPrimaryOrgId();

  const { data, error } = await supabase
    .from('projects')
    .select(`
      *,
      scans(count),
      findings(count)
    `)
    .or(orgId ? `organization_id.eq.${orgId},user_id.eq.${user.id}` : `user_id.eq.${user.id}`)
    .eq('is_archived', false)
    .order('created_at', { ascending: false });

  if (error) return [];
  return (data ?? []) as ProjectWithStats[];
}

// ─── Get Single Project ───────────────────────────────────────
export async function getProjectById(id: string): Promise<ProjectWithStats | null> {
  if (DEMO_MODE) {
    const projects = getDemoProjects();
    return (projects.find((p: any) => p.id === id) ?? projects[0]) as unknown as ProjectWithStats;
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from('projects')
    .select('*, scans(count), findings(count)')
    .eq('id', id)
    .single();

  if (error) return null;
  return data as ProjectWithStats;
}

// ─── Update Project ───────────────────────────────────────────
export async function updateProject(
  prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = UpdateProjectSchema.safeParse({
    project_id: formData.get('project_id'),
    name: formData.get('name') || undefined,
    description: formData.get('description') || undefined,
    type: formData.get('type') || undefined,
    is_archived: formData.get('is_archived') === 'true',
  });

  if (!parsed.success) return { message: parsed.error.issues[0].message };
  const { project_id, ...updates } = parsed.data;

  if (DEMO_MODE) return { success: true };

  const supabase = createClient();
  const { data: project } = await supabase
    .from('projects').select('organization_id, user_id').eq('id', project_id).single();

  if (project?.organization_id) await requireRole(project.organization_id, 'developer');

  const { error } = await supabase
    .from('projects')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', project_id);

  if (error) return { message: error.message };

  await logAudit({
    action: 'project.updated', organizationId: project?.organization_id,
    resourceType: 'project', resourceId: project_id,
  });

  revalidatePath(`/projects/${project_id}`);
  return { success: true };
}

export async function deleteProjectAction(formData: FormData): Promise<void> {
  const projectId = formData.get('projectId') as string;
  if (!projectId) return;

  if (DEMO_MODE) { revalidatePath('/projects'); return; }

  const supabase = createClient();
  const { data: project } = await supabase
    .from('projects').select('organization_id').eq('id', projectId).single();

  if (project?.organization_id) {
    await requireRole(project.organization_id, 'admin');
  }

  const { error } = await supabase.from('projects').delete().eq('id', projectId);
  if (error) return;

  await logAudit({
    action: 'project.deleted', organizationId: project?.organization_id,
    resourceType: 'project', resourceId: projectId,
  });

  revalidatePath('/projects');
  redirect('/projects');
}

/** Programmatic delete (called from client components) */
export async function deleteProject(projectId: string): Promise<void> {
  if (DEMO_MODE) return;

  const supabase = createClient();
  const { data: project } = await supabase
    .from('projects').select('organization_id').eq('id', projectId).single();

  if (project?.organization_id) {
    await requireRole(project.organization_id, 'admin');
  }

  const { error } = await supabase.from('projects').delete().eq('id', projectId);
  if (error) throw new Error(error.message);

  await logAudit({
    action: 'project.deleted', organizationId: project?.organization_id,
    resourceType: 'project', resourceId: projectId,
  });

  revalidatePath('/projects');
}


'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { DEMO_MODE, demoUser, getDemoAuditLogs } from '@/lib/demo';
import { requireRole, getUserRole } from '@/lib/rbac';
import { logAudit } from '@/lib/audit';
import { generateApiKey } from '@/lib/crypto';
import {
  CreateOrganizationSchema,
  UpdateOrganizationSchema,
  InviteMemberSchema,
  CreateApiKeySchema,
} from '@/lib/validations/organization';
import type { OrganizationWithRole, MemberWithProfile, AuditLog, ApiKey } from '@/types/database';

export type ActionState = { message?: string | null; success?: boolean; data?: unknown };

// ─── Create Organization ──────────────────────────────────────
export async function createOrganization(
  prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = CreateOrganizationSchema.safeParse({
    name: formData.get('name'),
    slug: formData.get('slug') || undefined,
  });

  if (!parsed.success) {
    return { message: parsed.error.issues[0].message };
  }

  const { name, slug } = parsed.data;
  const autoSlug = slug ?? name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  if (DEMO_MODE) {
    return { success: true, message: 'Organization created (demo mode)' };
  }

  const supabase = createClient();
  const { data: org, error } = await supabase.rpc('create_org_with_owner', {
    p_name: name,
    p_slug: autoSlug,
    p_code: null,
    p_type: 'team',
  });

  if (error) return { message: error.message };

  await logAudit({ action: 'org.created', resourceType: 'organization', resourceId: org });

  revalidatePath('/');
  redirect('/');
}

// ─── Get Organizations for current user ───────────────────────
export async function getOrganizations(): Promise<OrganizationWithRole[]> {
  if (DEMO_MODE) {
    return [{
      id: 'demo-org-001', name: 'SilentOps Labs', slug: 'silentops-labs',
      logo_url: null, plan: 'team', allowed_domains: null, created_by: demoUser.id,
      code: 'DEMO01', type: 'team', created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z', role: 'admin',
    }];
  }

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('organization_members')
    .select('role, organizations(*)')
    .eq('user_id', user.id);

  if (error || !data) return [];

  return (data as unknown as Array<{ role: string; organizations: Record<string, unknown> | null }>)
    .filter(item => item.organizations !== null)
    .map(item => ({ ...item.organizations!, role: item.role })) as OrganizationWithRole[];
}

// ─── Update Organization ──────────────────────────────────────
export async function updateOrganization(
  prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = UpdateOrganizationSchema.safeParse({
    organization_id: formData.get('organization_id'),
    name: formData.get('name') || undefined,
    logo_url: formData.get('logo_url') || undefined,
  });

  if (!parsed.success) return { message: parsed.error.issues[0].message };

  const { organization_id, ...updates } = parsed.data;

  if (DEMO_MODE) return { success: true };

  await requireRole(organization_id, 'admin');

  const supabase = createClient();
  const { error } = await supabase
    .from('organizations')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', organization_id);

  if (error) return { message: error.message };

  await logAudit({ action: 'org.updated', organizationId: organization_id, resourceType: 'organization', resourceId: organization_id });

  revalidatePath('/settings');
  return { success: true };
}

// ─── Get Org Members ─────────────────────────────────────────
export async function getOrgMembers(organizationId: string): Promise<MemberWithProfile[]> {
  if (DEMO_MODE) {
    return [{
      id: 'mem-001', organization_id: organizationId, user_id: demoUser.id,
      role: 'admin', invited_by: null, joined_at: '2026-01-01T00:00:00Z',
      created_at: '2026-01-01T00:00:00Z',
      profiles: { id: demoUser.id, email: demoUser.email, full_name: 'Demo Admin', avatar_url: null },
    }];
  }

  const supabase = createClient();
  const { data } = await supabase
    .from('organization_members')
    .select('*, profiles(id, email, full_name, avatar_url)')
    .eq('organization_id', organizationId)
    .order('joined_at', { ascending: true });

  return (data ?? []) as MemberWithProfile[];
}

// ─── Invite Member ────────────────────────────────────────────
export async function inviteMember(
  prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = InviteMemberSchema.safeParse({
    organization_id: formData.get('organization_id'),
    email: formData.get('email'),
    role: formData.get('role') || 'developer',
  });

  if (!parsed.success) return { message: parsed.error.issues[0].message };
  const { organization_id, email, role } = parsed.data;

  if (DEMO_MODE) return { success: true, message: `Invite sent to ${email} (demo)` };

  await requireRole(organization_id, 'admin');

  const supabase = createClient();
  // Check if already a member
  const { data: existing } = await supabase
    .from('organization_members')
    .select('id')
    .eq('organization_id', organization_id)
    .eq('user_id', (await supabase.from('profiles').select('id').eq('email', email).single()).data?.id ?? '')
    .maybeSingle();

  if (existing) return { message: 'This user is already a member.' };

  const { error } = await supabase.from('invites').insert({
    organization_id, email, role,
  });

  if (error) return { message: error.message };

  await logAudit({
    action: 'org.member_invited', organizationId: organization_id,
    resourceType: 'invite', metadata: { email, role },
  });

  revalidatePath('/settings/members');
  return { success: true, message: `Invitation sent to ${email}` };
}

// ─── Remove Member ────────────────────────────────────────────
export async function removeMember(
  organizationId: string,
  userId: string
): Promise<ActionState> {
  if (DEMO_MODE) return { success: true };

  await requireRole(organizationId, 'admin');

  const supabase = createClient();
  const { error } = await supabase
    .from('organization_members')
    .delete()
    .eq('organization_id', organizationId)
    .eq('user_id', userId);

  if (error) return { message: error.message };

  await logAudit({ action: 'org.member_removed', organizationId, resourceType: 'member', resourceId: userId });

  revalidatePath('/settings/members');
  return { success: true };
}

// ─── Get Audit Logs ───────────────────────────────────────────
export async function getAuditLogs(organizationId: string): Promise<AuditLog[]> {
  if (DEMO_MODE) return getDemoAuditLogs() as unknown as AuditLog[];

  const supabase = createClient();
  const { data } = await supabase
    .from('audit_logs')
    .select('*')
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false })
    .limit(100);

  return (data ?? []) as AuditLog[];
}

// ─── Create API Key ───────────────────────────────────────────
export async function createApiKey(
  prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = CreateApiKeySchema.safeParse({
    organization_id: formData.get('organization_id') || undefined,
    name: formData.get('name'),
    scopes: formData.getAll('scopes'),
  });

  if (!parsed.success) return { message: parsed.error.issues[0].message };
  const { organization_id, name, scopes } = parsed.data;

  if (DEMO_MODE) {
    const { key } = generateApiKey();
    return { success: true, data: { key, prefix: key.substring(0, 16), name } };
  }

  if (organization_id) await requireRole(organization_id, 'admin');

  const { key, hash, prefix } = generateApiKey();
  const supabase = createClient();
  const { error } = await supabase.from('api_keys').insert({
    organization_id: organization_id ?? null,
    name,
    key_hash: hash,
    key_prefix: prefix,
    scopes,
  });

  if (error) return { message: error.message };

  await logAudit({
    action: 'api_key.created', organizationId: organization_id,
    metadata: { name, scopes },
  });

  revalidatePath('/settings/api-keys');
  // Return the raw key — shown ONCE, never again
  return { success: true, data: { key, prefix, name } };
}

// ─── Get API Keys ─────────────────────────────────────────────
export async function getApiKeys(organizationId?: string): Promise<Omit<ApiKey, 'key_hash'>[]> {
  if (DEMO_MODE) {
    return [{
      id: 'ak-001', organization_id: organizationId ?? null, user_id: null,
      name: 'GitHub Actions — Production', key_prefix: 'so_live_XXXX',
      scopes: ['scan:create', 'scan:read'], last_used_at: '2026-03-28T10:00:00Z',
      expires_at: null, created_at: '2026-01-15T00:00:00Z',
    }];
  }

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const query = supabase.from('api_keys').select('id, organization_id, user_id, name, key_prefix, scopes, last_used_at, expires_at, created_at');

  if (organizationId) {
    query.eq('organization_id', organizationId);
  } else {
    query.eq('user_id', user.id);
  }

  const { data } = await query.order('created_at', { ascending: false });
  return (data ?? []) as Omit<ApiKey, 'key_hash'>[];
}

// ─── Revoke API Key ──────────────────────────────────────────
export async function revokeApiKey(keyId: string, organizationId?: string): Promise<ActionState> {
  if (DEMO_MODE) return { success: true };

  const supabase = createClient();
  const { error } = await supabase.from('api_keys').delete().eq('id', keyId);

  if (error) return { message: error.message };

  await logAudit({
    action: 'api_key.revoked', organizationId,
    resourceType: 'api_key', resourceId: keyId,
  });

  revalidatePath('/settings/api-keys');
  return { success: true };
}

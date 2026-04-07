'use server';

import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/rbac';
import { logAudit } from '@/lib/audit';
import { decrypt } from '@/lib/crypto';
import { revalidatePath } from 'next/cache';
import { DEMO_MODE } from '@/lib/demo';
import { z } from 'zod';
import { randomBytes } from 'crypto';

// ── Types ─────────────────────────────────────────────────────

export type GitHubConnection = {
  id: string;
  github_username: string;
  github_avatar_url: string | null;
  github_email: string | null;
  connected_at: string;
};

export type GitHubRepo = {
  id: number;
  full_name: string;
  name: string;
  private: boolean;
  description: string | null;
  default_branch: string;
  language: string | null;
  stargazers_count: number;
  updated_at: string;
  html_url: string;
};

export type GitHubBranch = {
  name: string;
  protected: boolean;
};

export type ProjectSource = {
  id: string;
  project_id: string;
  repo_full_name: string;
  default_branch: string;
  selected_branch: string;
  is_private: boolean;
  primary_language: string | null;
  repo_description: string | null;
  stars_count: number;
  last_connected_at: string;
  last_synced_at: string | null;
};

export type CodeSource = {
  id: string;
  project_id: string;
  type: string;
  display_name?: string;
  target_url?: string | null;
  branch?: string | null;
  verification_status: 'pending' | 'verified' | 'failed';
  verification_token?: string | null;
  created_at: string;
};

// ── Demo Data ──────────────────────────────────────────────────

const DEMO_REPOS: GitHubRepo[] = [
  {
    id: 1001,
    full_name: 'demo-org/core-api',
    name: 'core-api',
    private: false,
    description: 'Main backend API (Node.js + Express)',
    default_branch: 'main',
    language: 'TypeScript',
    stargazers_count: 48,
    updated_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    html_url: 'https://github.com/demo-org/core-api',
  },
  {
    id: 1002,
    full_name: 'demo-org/frontend',
    name: 'frontend',
    private: false,
    description: 'Next.js frontend application',
    default_branch: 'main',
    language: 'TypeScript',
    stargazers_count: 23,
    updated_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    html_url: 'https://github.com/demo-org/frontend',
  },
  {
    id: 1003,
    full_name: 'demo-org/mobile-app',
    name: 'mobile-app',
    private: true,
    description: 'React Native mobile application',
    default_branch: 'develop',
    language: 'JavaScript',
    stargazers_count: 5,
    updated_at: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    html_url: 'https://github.com/demo-org/mobile-app',
  },
];

// ── Helpers ────────────────────────────────────────────────────

async function getProjectOrg(projectId: string): Promise<string | null> {
  const supabase = createClient();
  const { data } = await supabase
    .from('projects')
    .select('organization_id')
    .eq('id', projectId)
    .single();
  return data?.organization_id ?? null;
}

async function getDecryptedToken(userId: string): Promise<string | null> {
  const supabase = createClient();
  const { data } = await supabase
    .from('github_connections')
    .select('access_token_encrypted, last_used_at')
    .eq('user_id', userId)
    .order('connected_at', { ascending: false })
    .limit(1)
    .single();

  if (!data?.access_token_encrypted) return null;

  // Update last_used_at
  await supabase
    .from('github_connections')
    .update({ last_used_at: new Date().toISOString() })
    .eq('user_id', userId);

  try {
    return decrypt(data.access_token_encrypted);
  } catch {
    return null;
  }
}

// ── GitHub Connection ──────────────────────────────────────────

export async function getGithubConnection(
  projectId: string
): Promise<GitHubConnection | null> {
  if (DEMO_MODE) {
    return {
      id: 'demo-conn-001',
      github_username: 'demo-user',
      github_avatar_url: null,
      github_email: 'demo@example.com',
      connected_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    };
  }

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from('github_connections')
    .select('id, github_username, github_avatar_url, github_email, connected_at')
    .eq('user_id', user.id)
    .order('connected_at', { ascending: false })
    .limit(1)
    .single();

  return data ?? null;
}

export async function disconnectGithub(): Promise<void> {
  if (DEMO_MODE) return;
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from('github_connections').delete().eq('user_id', user.id);
  await logAudit({ action: 'github.disconnected', resourceType: 'github_connection', resourceId: user.id });
  revalidatePath('/projects');
}

// ── GitHub Repos ───────────────────────────────────────────────

export async function getUserRepos(projectId: string): Promise<GitHubRepo[]> {
  if (DEMO_MODE) return DEMO_REPOS;

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const token = await getDecryptedToken(user.id);
  if (!token) return [];

  try {
    const res = await fetch(
      'https://api.github.com/user/repos?per_page=100&sort=updated&type=all',
      {
        headers: {
          Authorization: `token ${token}`,
          Accept: 'application/vnd.github.v3+json',
        },
        next: { revalidate: 60 }, // cache 60 seconds
      }
    );
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function getRepoBranches(
  repoFullName: string
): Promise<GitHubBranch[]> {
  if (DEMO_MODE) {
    return [
      { name: 'main', protected: true },
      { name: 'develop', protected: false },
      { name: 'staging', protected: false },
    ];
  }

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const token = await getDecryptedToken(user.id);
  if (!token) return [];

  try {
    const res = await fetch(
      `https://api.github.com/repos/${repoFullName}/branches?per_page=50`,
      {
        headers: {
          Authorization: `token ${token}`,
          Accept: 'application/vnd.github.v3+json',
        },
      }
    );
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

// ── Project Sources ────────────────────────────────────────────

export async function getProjectSources(
  projectId: string
): Promise<ProjectSource[]> {
  if (DEMO_MODE) {
    return [
      {
        id: 'ps-001',
        project_id: projectId,
        repo_full_name: 'demo-org/core-api',
        default_branch: 'main',
        selected_branch: 'main',
        is_private: false,
        primary_language: 'TypeScript',
        repo_description: 'Main backend API',
        stars_count: 48,
        last_connected_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
        last_synced_at: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
      },
    ];
  }

  const supabase = createClient();
  const { data } = await supabase
    .from('project_sources')
    .select('*')
    .eq('project_id', projectId)
    .order('last_connected_at', { ascending: false });

  return (data ?? []) as ProjectSource[];
}

const connectRepoSchema = z.object({
  projectId: z.string().uuid(),
  repoFullName: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  branch: z.string().min(1),
  isPrivate: z.boolean().default(false),
  language: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  starsCount: z.number().default(0),
});

export async function connectRepo(
  input: z.infer<typeof connectRepoSchema>
): Promise<{ id: string }> {
  const parsed = connectRepoSchema.parse(input);

  if (DEMO_MODE) return { id: `ps-demo-${Date.now()}` };

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const orgId = await getProjectOrg(parsed.projectId);
  if (orgId) await requireRole(orgId, 'developer');

  // Get github connection id
  const { data: conn } = await supabase
    .from('github_connections')
    .select('id')
    .eq('user_id', user.id)
    .single();

  const { data, error } = await supabase
    .from('project_sources')
    .upsert(
      {
        project_id: parsed.projectId,
        github_connection_id: conn?.id ?? null,
        repo_full_name: parsed.repoFullName,
        default_branch: parsed.branch,
        selected_branch: parsed.branch,
        is_private: parsed.isPrivate,
        primary_language: parsed.language ?? null,
        repo_description: parsed.description ?? null,
        stars_count: parsed.starsCount,
        last_connected_at: new Date().toISOString(),
      },
      { onConflict: 'project_id,repo_full_name', ignoreDuplicates: false }
    )
    .select('id')
    .single();

  if (error) throw new Error(error.message);

  await logAudit({
    action: 'source.connected',
    resourceType: 'project_source',
    resourceId: data!.id,
    metadata: { projectId: parsed.projectId, repo: parsed.repoFullName },
  });

  revalidatePath(`/projects/${parsed.projectId}/sources`);
  return { id: data!.id };
}

export async function changeBranch(
  sourceId: string,
  branch: string
): Promise<void> {
  if (DEMO_MODE) return;
  const supabase = createClient();
  await supabase
    .from('project_sources')
    .update({ selected_branch: branch })
    .eq('id', sourceId);
  revalidatePath('/projects');
}

export async function disconnectRepo(sourceId: string): Promise<void> {
  if (DEMO_MODE) return;
  const supabase = createClient();
  const { data } = await supabase
    .from('project_sources')
    .select('project_id')
    .eq('id', sourceId)
    .single();

  if (data) {
    const orgId = await getProjectOrg(data.project_id);
    if (orgId) await requireRole(orgId, 'developer');
  }

  await supabase.from('project_sources').delete().eq('id', sourceId);
  await logAudit({ action: 'source.disconnected', resourceType: 'project_source', resourceId: sourceId });
  if (data) revalidatePath(`/projects/${data.project_id}/sources`);
}

export async function syncRepo(sourceId: string): Promise<void> {
  if (DEMO_MODE) return;
  const supabase = createClient();
  await supabase
    .from('project_sources')
    .update({ last_synced_at: new Date().toISOString() })
    .eq('id', sourceId);
  revalidatePath('/projects');
}

// ── Legacy URL/ZIP Sources ─────────────────────────────────────

const urlSourceSchema = z.object({
  projectId: z.string().uuid(),
  targetUrl: z.string().url('Must be a valid URL'),
});

export async function addUrlSource(
  input: z.infer<typeof urlSourceSchema>
): Promise<{ id: string; verificationToken: string }> {
  const parsed = urlSourceSchema.parse(input);
  if (DEMO_MODE) {
    return { id: `src-demo-${Date.now()}`, verificationToken: 'so-verify-demo-token-abc123' };
  }

  const supabase = createClient();
  const orgId = await getProjectOrg(parsed.projectId);
  if (!orgId) throw new Error('Project not found');
  await requireRole(orgId, 'developer');

  const verificationToken = `so-verify-${randomBytes(16).toString('hex')}`;

  const { data, error } = await supabase
    .from('code_sources')
    .insert({
      project_id: parsed.projectId,
      type: 'target_url',
      target_url: parsed.targetUrl,
      domain_verify_token: verificationToken,
      domain_verified: false,
    })
    .select('id')
    .single();

  if (error) throw new Error(error.message);

  await logAudit({
    action: 'source.added',
    resourceType: 'code_source',
    resourceId: data!.id,
    metadata: { projectId: parsed.projectId, type: 'url', url: parsed.targetUrl },
  });

  revalidatePath(`/projects/${parsed.projectId}/sources`);
  return { id: data!.id, verificationToken };
}

export async function checkDomainVerification(
  sourceId: string
): Promise<{ verified: boolean; error?: string }> {
  if (DEMO_MODE) return { verified: true };

  const supabase = createClient();
  const { data } = await supabase
    .from('code_sources')
    .select('target_url, domain_verify_token')
    .eq('id', sourceId)
    .single();

  if (!data) return { verified: false, error: 'Source not found' };

  try {
    const url = new URL(data.target_url!);
    const checkUrl = `${url.origin}/.well-known/silent-ops-verification.txt`;
    const res = await fetch(checkUrl, { signal: AbortSignal.timeout(5000) });
    const text = await res.text();
    const verified = text.trim() === data.domain_verify_token;

    await supabase
      .from('code_sources')
      .update({
        domain_verified: verified,
        domain_verified_at: verified ? new Date().toISOString() : null,
      })
      .eq('id', sourceId);

    return { verified };
  } catch (e: any) {
    return { verified: false, error: e?.message || 'Connection failed' };
  }
}

export async function getCodeSources(projectId: string): Promise<CodeSource[]> {
  if (DEMO_MODE) return [];
  const supabase = createClient();
  const { data } = await supabase
    .from('code_sources')
    .select('*')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false });
  return (data ?? []) as CodeSource[];
}

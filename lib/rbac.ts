import { createClient } from '@/lib/supabase/server'
import type { MemberRole } from '@/types/database'
import { DEMO_MODE } from '@/lib/demo'

// Role hierarchy: higher index = more privilege
const ROLE_ORDER: MemberRole[] = ['viewer', 'developer', 'security_lead', 'admin', 'owner']

/**
 * Returns numeric rank of a role (higher = more privileged)
 */
export function getRoleRank(role: MemberRole): number {
  return ROLE_ORDER.indexOf(role)
}

/**
 * Returns true if `userRole` meets or exceeds `minRole`
 */
export function hasPermission(userRole: MemberRole, minRole: MemberRole): boolean {
  return getRoleRank(userRole) >= getRoleRank(minRole)
}

/**
 * Permission matrix — what each role can do
 */
export const PERMISSIONS = {
  // Org management
  'org:update': ['owner', 'admin'] as MemberRole[],
  'org:delete': ['owner'] as MemberRole[],
  'org:manage_members': ['owner', 'admin'] as MemberRole[],
  'org:manage_billing': ['owner'] as MemberRole[],
  'org:view_audit_log': ['owner', 'admin', 'security_lead'] as MemberRole[],

  // Projects
  'project:create': ['owner', 'admin', 'security_lead', 'developer'] as MemberRole[],
  'project:update': ['owner', 'admin', 'security_lead', 'developer'] as MemberRole[],
  'project:delete': ['owner', 'admin'] as MemberRole[],
  'project:view': ['owner', 'admin', 'security_lead', 'developer', 'viewer'] as MemberRole[],

  // Scans
  'scan:create': ['owner', 'admin', 'security_lead', 'developer'] as MemberRole[],
  'scan:cancel': ['owner', 'admin', 'security_lead'] as MemberRole[],
  'scan:view': ['owner', 'admin', 'security_lead', 'developer', 'viewer'] as MemberRole[],

  // Findings
  'finding:triage': ['owner', 'admin', 'security_lead'] as MemberRole[],
  'finding:assign': ['owner', 'admin', 'security_lead'] as MemberRole[],
  'finding:view': ['owner', 'admin', 'security_lead', 'developer', 'viewer'] as MemberRole[],
  'finding:comment': ['owner', 'admin', 'security_lead', 'developer'] as MemberRole[],

  // API Keys
  'api_key:manage': ['owner', 'admin'] as MemberRole[],
  'api_key:view': ['owner', 'admin'] as MemberRole[],

  // Integrations
  'integration:manage': ['owner', 'admin'] as MemberRole[],

  // Reports
  'report:generate': ['owner', 'admin', 'security_lead'] as MemberRole[],
  'report:view': ['owner', 'admin', 'security_lead', 'developer', 'viewer'] as MemberRole[],
} as const

export type Permission = keyof typeof PERMISSIONS

/**
 * Check if a role has a specific permission
 */
export function can(role: MemberRole, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly MemberRole[]).includes(role)
}

/**
 * Server-side guard: gets the user's role in an org and throws if below minRole.
 * Use this at the top of every Server Action that mutates data.
 *
 * @returns the user's current role in the org
 */
export async function requireRole(
  organizationId: string,
  minRole: MemberRole
): Promise<MemberRole> {
  if (DEMO_MODE) {
    // Demo mode always passes as 'admin'
    return 'admin'
  }

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    throw new Error('Unauthorized: not authenticated')
  }

  const { data: member } = await supabase
    .from('organization_members')
    .select('role')
    .eq('organization_id', organizationId)
    .eq('user_id', user.id)
    .single()

  if (!member) {
    throw new Error('Forbidden: not a member of this organization')
  }

  const role = member.role as MemberRole

  if (!hasPermission(role, minRole)) {
    throw new Error(
      `Forbidden: requires at least ${minRole} role, you have ${role}`
    )
  }

  return role
}

/**
 * Get user's role in an org without throwing — returns null if not a member
 */
export async function getUserRole(organizationId: string): Promise<MemberRole | null> {
  if (DEMO_MODE) return 'admin'

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: member } = await supabase
    .from('organization_members')
    .select('role')
    .eq('organization_id', organizationId)
    .eq('user_id', user.id)
    .single()

  return member ? (member.role as MemberRole) : null
}

/**
 * Get the first org the user is a member of (for single-org contexts)
 */
export async function getUserPrimaryOrgId(): Promise<string | null> {
  if (DEMO_MODE) return 'demo-org-001'

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: member } = await supabase
    .from('organization_members')
    .select('organization_id')
    .eq('user_id', user.id)
    .order('joined_at', { ascending: true })
    .limit(1)
    .single()

  return member?.organization_id ?? null
}

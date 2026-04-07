import { createClient } from '@/lib/supabase/server'
import { DEMO_MODE } from '@/lib/demo'
import { headers } from 'next/headers'

export type AuditAction =
  // Auth
  | 'auth.login' | 'auth.logout' | 'auth.signup' | 'auth.password_reset'
  // Orgs
  | 'org.created' | 'org.updated' | 'org.deleted'
  | 'org.member_invited' | 'org.member_removed' | 'org.member_role_changed'
  | 'org.ownership_transferred'
  // Projects
  | 'project.created' | 'project.updated' | 'project.deleted' | 'project.archived'
  // Code Sources
  | 'source.added' | 'source.removed' | 'source.domain_verified'
  | 'source.connected' | 'source.disconnected' | 'github.disconnected'
  // Scans
  | 'scan.created' | 'scan.started' | 'scan.completed' | 'scan.failed' | 'scan.cancelled'
  // Findings
  | 'finding.status_changed' | 'finding.assigned' | 'finding.commented'
  // API Keys
  | 'api_key.created' | 'api_key.revoked' | 'api_key.used'
  // Integrations
  | 'integration.created' | 'integration.updated' | 'integration.deleted'
  // Reports
  | 'report.generated' | 'report.downloaded'
  // Settings
  | 'settings.updated'

interface LogAuditOptions {
  organizationId?: string | null
  userId?: string | null
  action: AuditAction
  resourceType?: string
  resourceId?: string
  metadata?: Record<string, unknown>
}

/**
 * Insert an immutable audit log entry.
 * Safe to call from Server Actions and Route Handlers.
 * Fails silently — audit logging should never break the main flow.
 */
export async function logAudit(options: LogAuditOptions): Promise<void> {
  if (DEMO_MODE) {
    // In demo mode, just log to console
    console.log('[AUDIT]', options.action, options.resourceType, options.resourceId)
    return
  }

  try {
    const supabase = createClient()
    const headersList = headers()
    const ip = headersList.get('x-forwarded-for')?.split(',')[0]?.trim() ??
      headersList.get('x-real-ip') ??
      null
    const userAgent = headersList.get('user-agent') ?? null

    // Auto-detect userId if not provided
    let userId = options.userId
    if (!userId) {
      const { data: { user } } = await supabase.auth.getUser()
      userId = user?.id ?? null
    }

    await supabase.from('audit_logs').insert({
      organization_id: options.organizationId ?? null,
      user_id: userId,
      action: options.action,
      resource_type: options.resourceType ?? null,
      resource_id: options.resourceId ?? null,
      metadata: options.metadata ?? {},
      ip_address: ip,
      user_agent: userAgent,
    })
  } catch (err) {
    // Never throw — audit log failure must not break the main operation
    console.error('[AUDIT] Failed to write audit log:', err)
  }
}

import { z } from 'zod'

export const MemberRoleSchema = z.enum(['owner', 'admin', 'security_lead', 'developer', 'viewer'])

export const CreateOrganizationSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100, 'Name too long').trim(),
  slug: z.string()
    .min(2, 'Slug must be at least 2 characters')
    .max(50, 'Slug too long')
    .regex(/^[a-z0-9-]+$/, 'Slug can only contain lowercase letters, numbers, and hyphens')
    .optional(),
  plan: z.enum(['free', 'pro', 'team', 'business', 'enterprise']).default('free'),
})

export const UpdateOrganizationSchema = z.object({
  organization_id: z.string().uuid('Invalid organization ID'),
  name: z.string().min(2).max(100).trim().optional(),
  logo_url: z.string().url('Must be a valid URL').optional().or(z.literal('')),
  allowed_domains: z.array(
    z.string().regex(/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, 'Invalid domain format')
  ).optional(),
})

export const InviteMemberSchema = z.object({
  organization_id: z.string().uuid('Invalid organization ID'),
  email: z.string().email('Must be a valid email address'),
  role: MemberRoleSchema.default('developer'),
})

export const UpdateMemberRoleSchema = z.object({
  member_id: z.string().uuid('Invalid member ID'),
  role: MemberRoleSchema,
})

export const RemoveMemberSchema = z.object({
  organization_id: z.string().uuid('Invalid organization ID'),
  user_id: z.string().uuid('Invalid user ID'),
})

export const CreateApiKeySchema = z.object({
  organization_id: z.string().uuid('Invalid organization ID').optional(),
  name: z.string().min(1, 'Name is required').max(100, 'Name too long').trim(),
  scopes: z.array(z.enum([
    'scan:create', 'scan:read', 'scan:cancel',
    'findings:read', 'projects:read', 'reports:read',
  ])).min(1, 'Select at least one scope').default(['scan:create', 'scan:read']),
  expires_at: z.string().datetime().optional().nullable(),
})

export type CreateOrganizationInput = z.infer<typeof CreateOrganizationSchema>
export type UpdateOrganizationInput = z.infer<typeof UpdateOrganizationSchema>
export type InviteMemberInput = z.infer<typeof InviteMemberSchema>
export type CreateApiKeyInput = z.infer<typeof CreateApiKeySchema>

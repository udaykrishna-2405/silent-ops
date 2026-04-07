import { z } from 'zod'

export const ProjectTypeSchema = z.enum(['web', 'api', 'mobile', 'library', 'cli', 'infrastructure'])

export const CreateProjectSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name too long').trim(),
  description: z.string().max(500, 'Description too long').optional(),
  type: ProjectTypeSchema.default('web'),
  default_branch: z.string().max(100).default('main'),
  organization_id: z.string().uuid('Invalid organization ID').optional(),
  repository_url: z.string().url('Must be a valid URL').optional().or(z.literal('')),
})

export const UpdateProjectSchema = z.object({
  project_id: z.string().uuid('Invalid project ID'),
  name: z.string().min(1).max(100).trim().optional(),
  description: z.string().max(500).optional(),
  type: ProjectTypeSchema.optional(),
  default_branch: z.string().max(100).optional(),
  scan_config: z.record(z.string(), z.unknown()).optional(),
  notification_config: z.record(z.string(), z.unknown()).optional(),
  is_archived: z.boolean().optional(),
})

export const DeleteProjectSchema = z.object({
  project_id: z.string().uuid('Invalid project ID'),
})

export const AddCodeSourceSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('github_repo'),
    project_id: z.string().uuid(),
    repo_full_name: z.string().regex(/^[\w.-]+\/[\w.-]+$/, 'Format: owner/repo'),
    default_branch: z.string().default('main'),
  }),
  z.object({
    type: z.literal('target_url'),
    project_id: z.string().uuid(),
    target_url: z.string().url('Must be a valid URL'),
  }),
  z.object({
    type: z.literal('public_git_url'),
    project_id: z.string().uuid(),
    repo_url: z.string().url('Must be a valid URL'),
    default_branch: z.string().default('main'),
  }),
  z.object({
    type: z.literal('zip_upload'),
    project_id: z.string().uuid(),
    s3_key: z.string().min(1),
  }),
  z.object({
    type: z.literal('openapi_url'),
    project_id: z.string().uuid(),
    target_url: z.string().url('Must be a valid URL'),
  }),
])

export type CreateProjectInput = z.infer<typeof CreateProjectSchema>
export type UpdateProjectInput = z.infer<typeof UpdateProjectSchema>
export type DeleteProjectInput = z.infer<typeof DeleteProjectSchema>
export type AddCodeSourceInput = z.infer<typeof AddCodeSourceSchema>

import { z } from 'zod'

export const FindingStatusSchema = z.enum([
  'open', 'in_progress', 'resolved', 'accepted_risk', 'false_positive'
])

export const SeveritySchema = z.enum(['critical', 'high', 'medium', 'low', 'info'])

export const FindingCategorySchema = z.enum([
  'sast', 'secrets', 'sca', 'iac', 'dast', 'api',
  'e2e', 'performance', 'visual', 'accessibility', 'mutation', 'contract'
])

export const UpdateFindingStatusSchema = z.object({
  finding_id: z.string().uuid('Invalid finding ID'),
  status: FindingStatusSchema,
})

export const AssignFindingSchema = z.object({
  finding_id: z.string().uuid('Invalid finding ID'),
  user_id: z.string().uuid('Invalid user ID').nullable(),
})

export const AddFindingCommentSchema = z.object({
  finding_id: z.string().uuid('Invalid finding ID'),
  body: z.string().min(1, 'Comment cannot be empty').max(5000, 'Comment too long').trim(),
})

export const GetFindingsSchema = z.object({
  project_id: z.string().uuid().optional(),
  organization_id: z.string().uuid().optional(),
  severity: SeveritySchema.optional(),
  status: FindingStatusSchema.optional(),
  category: FindingCategorySchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(25),
})

export type UpdateFindingStatusInput = z.infer<typeof UpdateFindingStatusSchema>
export type AssignFindingInput = z.infer<typeof AssignFindingSchema>
export type AddFindingCommentInput = z.infer<typeof AddFindingCommentSchema>
export type GetFindingsInput = z.infer<typeof GetFindingsSchema>

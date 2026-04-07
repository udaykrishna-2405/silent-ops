import { z } from 'zod'

export const ScanTypeSchema = z.enum([
  'sast', 'secrets', 'sca', 'iac', 'dast', 'api', 'e2e',
  'performance', 'visual', 'accessibility', 'mutation', 'contract'
])

export const ScanTriggerSchema = z.enum([
  'manual', 'scheduled', 'webhook_push', 'webhook_pr', 'api'
])

export const CreateScanSchema = z.object({
  project_id: z.string().uuid('Invalid project ID'),
  scan_types: z.array(ScanTypeSchema).min(1, 'Select at least one scan type'),
  source_id: z.string().uuid('Invalid source ID').optional(),
  branch: z.string().max(255).optional(),
  trigger: ScanTriggerSchema.default('manual'),
})

export const CancelScanSchema = z.object({
  scan_id: z.string().uuid('Invalid scan ID'),
})

export type CreateScanInput = z.infer<typeof CreateScanSchema>
export type CancelScanInput = z.infer<typeof CancelScanSchema>

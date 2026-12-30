import { z } from 'zod'

// Report edits use explicit target values so retries are idempotent.
export const reportOperation = z.discriminatedUnion('type', [
  z.object({ type: z.literal('orientation'), value: z.enum(['horizontal', 'vertical']) }).strict(),
  z.object({ type: z.literal('topN'), value: z.number().int().min(1).max(100) }).strict()
])

export type ReportOperation = z.infer<typeof reportOperation>

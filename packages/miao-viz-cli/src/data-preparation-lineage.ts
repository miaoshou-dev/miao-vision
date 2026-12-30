import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { z } from 'zod'

export const dataPreparationSchema = z.object({
  inputRows: z.number().int().nonnegative(),
  excludedRows: z.number().int().nonnegative(),
  duplicateRows: z.number().int().nonnegative(),
  outputRows: z.number().int().nonnegative()
}).strict()

export const preparationLineageSchema = dataPreparationSchema.extend({
  version: z.literal(1),
  outputHash: z.string().regex(/^[0-9a-f]{64}$/)
}).strict().refine(value => value.inputRows - value.excludedRows - value.duplicateRows === value.outputRows)

export type DataPreparationLineage = z.infer<typeof dataPreparationSchema>

export function writePreparationLineage(path: string, rows: Record<string, unknown>[], lineage: DataPreparationLineage) {
  if (existsSync(path)) throw new Error('Preparation lineage output already exists.')
  const outputHash = createHash('sha256').update(JSON.stringify(rows)).digest('hex')
  writeFileSync(path, JSON.stringify({ version: 1, inputRows: lineage.inputRows,
    excludedRows: lineage.excludedRows, duplicateRows: lineage.duplicateRows,
    outputRows: lineage.outputRows, outputHash }, null, 2) + '\n', { flag: 'wx' })
}

export function readPreparationLineage(path: string, rows: Record<string, unknown>[]) {
  const value = preparationLineageSchema.parse(JSON.parse(readFileSync(path, 'utf8')))
  const outputHash = createHash('sha256').update(JSON.stringify(rows)).digest('hex')
  if (value.outputHash !== outputHash || value.outputRows !== rows.length) {
    throw new Error('Preparation lineage does not match the analyzed dataset.')
  }
  const { version: _version, outputHash: _outputHash, ...lineage } = value
  return lineage
}

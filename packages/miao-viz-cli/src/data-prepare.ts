import { writeFileSync, readFileSync, existsSync, unlinkSync } from 'node:fs'
import { resolve } from 'node:path'
import { z } from 'zod'
import { loadDataset } from './data-loader'
import { agentError, isAgentError } from './errors'
import { stringFlag, type CliArgs } from './cli-utils'
import { writePreparationLineage } from './data-preparation-lineage'

const policySchema = z.object({
  statusField: z.string().min(1),
  excludeStatuses: z.array(z.string()).min(1),
  orderIdField: z.string().min(1)
}).strict()

export function prepareRows(rows: Record<string, unknown>[], policy: z.infer<typeof policySchema>) {
  const kept: Record<string, unknown>[] = [], seen = new Map<string, string>()
  let excluded = 0, duplicates = 0
  for (const row of rows) {
    if (!(policy.statusField in row) || !(policy.orderIdField in row)) throw new Error('Required policy fields are missing.')
    if (row[policy.statusField] == null || String(row[policy.statusField]).trim() === '') throw new Error('Order status is missing.')
    if (policy.excludeStatuses.includes(String(row[policy.statusField]).trim())) { excluded++; continue }
    const id = String(row[policy.orderIdField] ?? '').trim()
    if (!id) throw new Error('Order ID is missing.')
    const serialized = JSON.stringify(Object.keys(row).sort().map(key => [key, row[key]]))
    const old = seen.get(id)
    if (old !== undefined) {
      if (old !== serialized) throw new Error(`Conflicting rows for order '${id}'. Confirm the data grain before aggregation.`)
      duplicates++
      continue
    }
    seen.set(id, serialized)
    kept.push(row)
  }
  return { rows: kept, inputRows: rows.length, excludedRows: excluded, duplicateRows: duplicates, outputRows: kept.length }
}

export function runPrepare(args: CliArgs) {
  const input = args.positional[0], output = stringFlag(args, 'output'), path = stringFlag(args, 'policy')
  const lineageOutput = stringFlag(args, 'lineage-output')
  if (!input || !output || !path) return agentError('MISSING_INPUT', 'Usage: data prepare <input> --policy <policy.json> --output <output.json>')
  if (resolve(input) === resolve(output) || resolve(path) === resolve(output) || existsSync(output) ||
      (lineageOutput && (resolve(lineageOutput) === resolve(input) || resolve(lineageOutput) === resolve(output) || resolve(lineageOutput) === resolve(path) || existsSync(lineageOutput)))) {
    return agentError('OUTPUT_EXISTS', 'Choose new output paths; inputs and existing files are not overwritten.')
  }
  const data = loadDataset(input, { sheet: stringFlag(args, 'sheet') })
  if (isAgentError(data)) return data
  try {
    const policy = policySchema.parse(JSON.parse(readFileSync(path, 'utf8')))
    const result = prepareRows(data.value.rows, policy)
    writeFileSync(output, JSON.stringify(result.rows, null, 2) + '\n', { flag: 'wx' })
    try {
      if (lineageOutput) writePreparationLineage(lineageOutput, result.rows, result)
    } catch (error) {
      unlinkSync(output)
      throw error
    }
    return { ok: true, value: { output: resolve(output), policy, inputRows: result.inputRows, excludedRows: result.excludedRows, duplicateRows: result.duplicateRows, outputRows: result.outputRows } }
  } catch (error) {
    return agentError('DATA_PREPARATION_FAILED', error instanceof Error ? error.message : String(error))
  }
}

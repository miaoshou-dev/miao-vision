import { existsSync, readFileSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { reviewStoragePaths } from './review-paths'
import { writeReviewData } from './review-atomic'

export interface WorkflowRegistry {
  get(runId: string): Record<string, unknown> | undefined
  set(runId: string, args: Record<string, unknown>): unknown
}

const paths = ['input', 'spec', 'context', 'output'] as const
const fields = [...paths, 'theme', 'parentRunId'] as const

/** Retains only render parameters, resolving paths in the original caller's working directory. */
export function normalizeWorkflow(args: Record<string, unknown>, cwd: string, requireAbsolute = false): Record<string, unknown> {
  const kind = args.kind
  if (kind !== 'report' && kind !== 'deck' && kind !== 'article') throw new Error('kind must be report, deck, or article')
  const value: Record<string, unknown> = { kind }
  for (const name of fields) {
    const field = args[name]
    if (field === undefined) continue
    if (typeof field !== 'string' || !field.trim() || field.length > 4096 || field.includes('\0')) throw new Error(`Invalid workflow ${name}.`)
    if ((paths as readonly string[]).includes(name)) {
      if (requireAbsolute && !isAbsolute(field)) throw new Error(`Workflow ${name} must be an absolute path.`)
      value[name] = resolve(cwd, field)
    } else value[name] = field
  }
  if (!value.output) throw new Error('output is required')
  if (kind !== 'article' && (!value.input || !value.spec)) throw new Error('input and spec are required for report and deck workflows')
  if (kind === 'article' && !value.input && !value.spec) throw new Error('input or spec is required for article workflows')
  return value
}

export function workflowCachePath(artifactRoot: string): string {
  return join(reviewStoragePaths(artifactRoot).durable, 'workflows.json')
}

/** Single Viewer owns the cache; invalid caches fail closed rather than being overwritten. */
export class ReviewWorkflowStore implements WorkflowRegistry {
  private entries = new Map<string, Record<string, unknown>>()
  constructor(private readonly path: string) {
    if (!existsSync(path)) return
    const data: unknown = JSON.parse(readFileSync(path, 'utf8'))
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid Viewer workflow cache.')
    for (const [id, value] of Object.entries(data)) {
      if (!id || id.length > 160 || !value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid Viewer workflow cache entry.')
      this.entries.set(id, normalizeWorkflow(value as Record<string, unknown>, process.cwd(), true))
    }
  }
  get(runId: string): Record<string, unknown> | undefined {
    const value = this.entries.get(runId)
    return value ? structuredClone(value) : undefined
  }
  set(runId: string, args: Record<string, unknown>): void {
    if (!runId || runId.length > 160) throw new Error('Invalid workflow run ID.')
    const value = normalizeWorkflow(args, process.cwd(), true)
    const next = new Map(this.entries)
    next.set(runId, value)
    writeReviewData(this.path, JSON.stringify(Object.fromEntries(next)))
    this.entries = next
  }
}

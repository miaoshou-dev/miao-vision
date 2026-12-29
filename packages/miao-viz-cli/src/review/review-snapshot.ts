import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { loadDataset } from '../data-loader'
import { isAgentError } from '../errors'
import { projectConfigSchema, projectPeriodSchema } from '../project-config'
import { normalizeProjectSnapshot } from '../project-snapshot'
import type { ReviewRunSnapshot } from './review-events'

/** Preserve the same input used by Viewer creation as a bounded, read-only UI snapshot. */
export function writeViewerSnapshot(directory: string, input: string, project?: { config: string; start: string; end: string }, sheet?: string): void {
  const data = loadDataset(input, { projectDates: Boolean(project), ...(sheet ? { sheet } : {}) })
  if (!data.ok) throw new Error(data.message)
  let tasks: unknown[] | undefined
  if (project) {
    const config = projectConfigSchema.parse(JSON.parse(readFileSync(project.config, 'utf8')))
    const period = projectPeriodSchema.parse({ start: project.start, end: project.end })
    const snapshot = normalizeProjectSnapshot(data.value.rows, config, period, data.value.columns)
    if (isAgentError(snapshot)) throw new Error(snapshot.message)
    tasks = snapshot.tasks.slice(0, 1000)
  }
  writeFileSync(join(directory, 'viewer-snapshot.json'), JSON.stringify({ columns: data.value.columns, rows: data.value.rows.slice(0, 1000), totalRows: data.value.rows.length, ...(tasks ? { tasks } : {}) }), { flag: 'wx' })
}

/** Only Viewer-created artifacts within the allowed root expose their stored snapshot. */
export function readViewerSnapshot(run: ReviewRunSnapshot, root: string): unknown | null {
  const primary = run.artifact?.primaryPath
  if (!primary || !existsSync(primary)) return null
  const base = realpathSync(join(resolve(root), '.miao-viewer'))
  const directory = realpathSync(dirname(primary))
  const rel = relative(base, directory)
  if (!/^[0-9a-f-]{36}$/i.test(rel) || dirname(realpathSync(primary)) !== directory) return null
  const path = join(directory, 'viewer-snapshot.json')
  if (!existsSync(path) || dirname(realpathSync(path)) !== directory) return null
  return JSON.parse(readFileSync(path, 'utf8'))
}

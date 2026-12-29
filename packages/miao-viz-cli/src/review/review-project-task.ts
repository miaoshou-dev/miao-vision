import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { z } from 'zod'
import { loadDataset } from '../data-loader'
import { projectConfigSchema, projectPeriodSchema } from '../project-config'
import { normalizeProjectSnapshot, type ProjectTask } from '../project-snapshot'
import { isAgentError } from '../errors'
import type { ReviewRunSnapshot } from './review-events'
import { reportSources } from './review-report-stage'

const editable = ['title', 'status', 'due_date', 'start_date', 'owner', 'completed_at', 'stage', 'is_milestone', 'next_action', 'action_due_date', 'blocker'] as const
const changesSchema = z.record(z.string(), z.union([z.string().max(2000), z.null(), z.boolean()])).refine(value => Object.keys(value).length > 0 && Object.keys(value).every(key => editable.includes(key as typeof editable[number])), '任务字段无效。')
export interface TaskRevision {
  taskId: string; original: ProjectTask; specHash: string; inputHash: string; contextHash: string; configHash: string
  editableFields: string[]; statusMapping: Record<string, string>
  state: 'waiting' | 'candidate' | 'generating' | 'completed' | 'failed' | 'cancelled'
  candidate?: { changes: Record<string, string | boolean | null>; after: ProjectTask; explanation: string; digest: string }
  childRunId?: string; error?: string
}

/** Bind a task to the verified source dataset and project configuration. */
export function projectTaskSource(run: ReviewRunSnapshot, taskId: string) {
  const { composition: c, verify } = reportSources(run)
  if (!c.sourceProjectConfigPath || !c.sourceProjectConfigHash || !c.sourceProjectPeriod) throw new Error('此作品没有可核对的项目配置和周期，请重新生成项目报告。')
  const config = projectConfigSchema.parse(JSON.parse(readFileSync(c.sourceProjectConfigPath, 'utf8')))
  const period = projectPeriodSchema.parse(c.sourceProjectPeriod)
  const data = loadDataset(c.sourceInputPath!, { ...c.sourceOptions, projectDates: true })
  if (!data.ok) throw new Error(data.message)
  const snapshot = normalizeProjectSnapshot(data.value.rows, config, period, data.value.columns)
  if (isAgentError(snapshot)) throw new Error(snapshot.message)
  const task = snapshot.tasks.find(item => item.task_id === taskId)
  if (!task) throw new Error('所选任务不存在或已变化。')
  return { c, verify, config, period, data: data.value, snapshot, task }
}

export function taskRevisionSnapshot(run: ReviewRunSnapshot, taskId: string): TaskRevision {
  const { c, task, config } = projectTaskSource(run, taskId)
  return { taskId, original: task, specHash: c.sourceSpecHash!, inputHash: c.sourceInputHash!, contextHash: c.sourceContextHash!, configHash: c.sourceProjectConfigHash!, editableFields: editable.filter(field => Boolean(config.fields[field])), statusMapping: config.statusMapping, state: 'waiting' }
}

/** Apply an allowlisted patch to one source row and normalize the entire snapshot. */
export function applyTaskChanges(run: ReviewRunSnapshot, revision: TaskRevision, raw: unknown) {
  const source = projectTaskSource(run, revision.taskId), { c, task, data, config, period } = source
  if (c.sourceSpecHash !== revision.specHash || c.sourceInputHash !== revision.inputHash || c.sourceContextHash !== revision.contextHash || c.sourceProjectConfigHash !== revision.configHash || JSON.stringify(task) !== JSON.stringify(revision.original)) throw new Error('任务或来源已变化，请重新请求。')
  const changes = changesSchema.parse(raw), rows = structuredClone(data.rows), row = rows[task.sourceRow - 2]
  for (const [key, value] of Object.entries(changes)) {
    const field = config.fields[key as keyof typeof config.fields]
    if (!field) throw new Error(`项目配置没有映射字段：${key}。`)
    if (typeof value === 'boolean' && key !== 'is_milestone') throw new Error('只有里程碑字段可以使用布尔值。')
    if (key === 'status' && (typeof value !== 'string' || !Object.hasOwn(config.statusMapping, value))) throw new Error('状态必须是项目配置中已有的来源状态。')
    row[field] = value
  }
  const snapshot = normalizeProjectSnapshot(rows, config, period, data.columns)
  if (isAgentError(snapshot)) throw new Error(snapshot.message)
  const after = snapshot.tasks.find(item => item.task_id === revision.taskId)!
  if (JSON.stringify(after) === JSON.stringify(task)) throw new Error('任务没有变化。')
  return { ...source, changes, rows, after }
}
export function taskCandidateDigest(id: string, runId: string, revision: TaskRevision, changes: unknown, after: ProjectTask, explanation: string): string {
  return createHash('sha256').update(JSON.stringify({ id, runId, taskId: revision.taskId, original: revision.original, specHash: revision.specHash, inputHash: revision.inputHash, contextHash: revision.contextHash, configHash: revision.configHash, changes, after, explanation })).digest('hex')
}

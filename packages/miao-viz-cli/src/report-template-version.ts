import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { normalizeSpec, readSpec } from './cli-utils'
import { isAgentError } from './errors'
import { atomicWriteJson, hashValue, loadReportProject } from './report-project-storage'
import { reportOperation } from './review/report-chart-operation'
import { replayOperation } from './report-template-replay'
import type { AgentReportSpec } from './types'

const digest = z.string().regex(/^[0-9a-f]{64}$/)
const version = z.object({
  parent: digest, source: z.string(), after: z.string(), plan: digest,
  chartId: z.string(), operation: reportOperation, specHash: digest
}).strict()
const directory = (root: string) => join(root, 'templates')
const head = (root: string) => join(directory(root), 'active.json')
const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
type AtomicWriter = (path: string, value: unknown) => void

export function commitTemplateVersion(root: string, id: string, record: unknown, write: AtomicWriter = atomicWriteJson) {
  mkdirSync(directory(root), { recursive: true })
  write(join(directory(root), id + '.json'), record)
  write(head(root), id)
}

export function activeTemplate(root: string, base: AgentReportSpec, plan: string) {
  const initial = hashValue(base)
  if (!existsSync(head(root))) return { id: initial, doc: base }
  const id = digest.parse(json(head(root)))
  const chain = []
  const seen = new Set<string>()
  let current = id
  while (current !== initial) {
    if (seen.has(current)) throw new Error('模板版本循环引用。')
    seen.add(current)
    const record = version.parse(json(join(directory(root), current + '.json')))
    if (record.plan !== plan || hashValue(record) !== current) throw new Error('模板或证据计划已变化。')
    chain.push(record)
    current = record.parent
  }
  let doc = base
  for (const record of chain.reverse()) {
    doc = replayOperation(doc, record.chartId, record.operation)
    if (hashValue(doc) !== record.specHash) throw new Error('模板内容与保存版本不一致。')
  }
  return { id, doc }
}

export function loadActiveTemplate(root: string) {
  const loaded = loadReportProject(root)
  if (isAgentError(loaded)) throw new Error(loaded.message)
  const doc = normalizeSpec(readSpec(join(root, 'report.yaml')))
  if (isAgentError(doc) || hashValue(doc) !== loaded.project.specHash ||
      hashValue(loaded.plan) !== loaded.project.evidencePlanHash) throw new Error('项目契约已变化。')
  return { ...activeTemplate(root, doc, loaded.project.evidencePlanHash), plan: loaded.project.evidencePlanHash }
}

export function publishTemplate(root: string, raw: z.input<typeof version>) {
  const record = version.parse(raw)
  const active = loadActiveTemplate(root)
  if (active.id !== record.parent || active.plan !== record.plan ||
      hashValue(replayOperation(active.doc, record.chartId, record.operation)) !== record.specHash) {
    throw new Error('模板基线已变化，请刷新。')
  }
  const id = hashValue(record)
  commitTemplateVersion(root, id, record)
  return id
}

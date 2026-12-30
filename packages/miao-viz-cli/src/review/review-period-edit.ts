import { z } from 'zod'
import { normalizeSpec, readSpec } from '../cli-utils'
import { hashValue } from '../report-project-storage'
import { loadActiveTemplate, publishTemplate } from '../report-template-version'
import { reportOperation } from './report-chart-operation'
import { editableBars, replayOperation } from '../report-template-replay'
import { verifySpec, readContext } from '../report-lifecycle-utils'
import { loadDataset } from '../data-loader'
import { isAgentError } from '../errors'
import { stageReportChart } from './review-report-chart-stage'
import { reportSources } from './review-report-stage'
import type { ReviewRunSnapshot } from './review-events'
import type { ReviewStore } from './review-store'

const request = z.object({
  runId: z.string(), templateId: z.string(), chartId: z.string(),
  scope: z.enum(['current','future']), operation: reportOperation,
  previewHash: z.string().optional()
}).strict()

function source(run: ReviewRunSnapshot) {
  const { composition: c } = reportSources(run)
  if (c.sourceProjectConfigPath || !c.sourceOptions) throw new Error('仅支持普通数据报告。')
  const doc = normalizeSpec(readSpec(c.sourceSpecPath!))
  if (isAgentError(doc)) throw new Error(doc.message)
  return { c, doc }
}

export function periodControls(target: string, run?: ReviewRunSnapshot) {
  if (!run) return null
  try {
    const { doc } = source(run)
    const active = loadActiveTemplate(target)
    const charts = editableBars(doc).map(chart => ({
      id: chart.id, title: chart.title || chart.id,
      orientation: chart.variant ?? 'vertical',
      topN: chart.data?.transform?.find(t => t.type === 'limit')?.value
    }))
    return { templateId: active.id, runId: run.runId, charts }
  } catch { return null }
}

export async function editPeriod(root: string, target: string, period: string, run: ReviewRunSnapshot,
  store: ReviewStore, raw: unknown, cliPath?: string) {
  const input = request.parse(raw)
  const { c, doc } = source(run)
  const active = loadActiveTemplate(target)
  if (input.runId !== run.runId || active.id !== input.templateId) throw new Error('版本已变化，请刷新。')
  const current = replayOperation(doc, input.chartId, input.operation)
  const next = input.scope === 'future' ? replayOperation(active.doc, input.chartId, input.operation) : active.doc
  const data = loadDataset(c.sourceInputPath!, c.sourceOptions)
  const context = readContext(c.sourceContextPath!)
  if (!data.ok) throw new Error(data.message)
  if (isAgentError(context)) throw new Error(context.message)
  for (const spec of input.scope === 'future' ? [current, next] : [current]) {
    const checked = verifySpec(spec, data.value, context)
    if (isAgentError(checked)) throw new Error(checked.message)
  }
  const describe = (spec: typeof doc) => {
    const chart = spec.charts.find(item => item.id === input.chartId)
    if (!chart) return null
    const n = chart.data?.transform?.find(t => t.type === 'limit')?.value
    return { orientation: chart.variant ?? 'vertical', topN: n }
  }
  const previewHash = hashValue({ ...input, previewHash: null, current, next })
  if (!input.previewHash) return { previewHash, current: describe(current), next: describe(next) }
  if (input.previewHash !== previewHash || store.list().some(v => v.parentRunId === run.runId && v.artifact)) {
    throw new Error('预览已过期，请重新打开最新版本。')
  }
  const result = await stageReportChart(run, store, root, {
    chartId: input.chartId, inputHash: c.sourceInputHash!, contextHash: c.sourceContextHash
  }, current, {}, cliPath)
  if (!result.runId) throw new Error('本期未保存。')
  store.pin(result.runId)
  if (input.scope === 'future' && hashValue(active.doc) !== hashValue(next)) {
    try {
      publishTemplate(target, { parent: active.id, source: result.runId, after: period, plan: active.plan,
        chartId: input.chartId, operation: input.operation, specHash: hashValue(next) })
    } catch (error) { throw new Error('本期已保存，后续模板未更新。请刷新后重试。' + String(error)) }
  }
  return { runId: result.runId }
}

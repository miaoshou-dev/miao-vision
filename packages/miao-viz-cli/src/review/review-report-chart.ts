import { readSpec } from '../cli-utils'
import { loadDataset } from '../data-loader'
import { prepareChartData } from '../data-transform'
import type { AgentReportSpec } from '../types'
import type { ReviewRunSnapshot } from './review-events'
import { artifactSpecMap } from './review-p2'
import { reportSources } from './review-report-stage'
import { chartOperationSchema, type ChartSnapshot } from './review-deck-chart'

const channels: Record<string, string[]> = { bar: ['x', 'y', 'color'], line: ['x', 'y', 'color'], area: ['x', 'y', 'color'], pie: ['label', 'value', 'color'], scatter: ['x', 'y', 'color', 'size'] }
const fields = (rows: Record<string, unknown>[]) => [...new Set(rows.flatMap(row => Object.keys(row)))].sort()
type Target = { id: string; kind: string; path: string }

/** Identify an independent chart whose fields can be checked against the original rows. */
export function reportChartSnapshot(run: ReviewRunSnapshot, target: Target): ChartSnapshot {
  const { composition: c } = reportSources(run)
  if (c.sourceProjectConfigPath || target.kind !== 'chart') throw new Error('请选择普通报告中的图表。')
  const mapped = (artifactSpecMap(run) as { items: Array<Target> }).items.find(item => item.id === target.id && item.kind === target.kind && item.path === target.path)
  const match = /^charts\[(\d+)\]$/.exec(target.path)
  if (!mapped || !match) throw new Error('图表目标不可用。')
  const index = Number(match[1]), doc = readSpec(c.sourceSpecPath!) as AgentReportSpec, chart = doc.charts?.[index]
  if (!chart || !channels[chart.type] || doc.layout?.preset === 'poster') throw new Error('此图表类型暂不支持字段候选。')
  if (chart.provenance || chart.annotations?.length || chart.references?.length || doc.insights?.length) throw new Error('图表关联证据、标注或报告洞察，无法安全修改其语义。')
  const data = loadDataset(c.sourceInputPath!, c.sourceOptions)
  if (!data.ok) throw new Error(data.message)
  const transforms = chart.data?.transform ?? [], sorts = transforms.map((step, i) => step.type === 'sort' ? i : -1).filter(i => i >= 0), sortIndex = sorts.length === 1 ? sorts[0] : -1
  const canSort = sortIndex >= 0 && !Object.values(chart.encoding ?? {}).some(value => value?.aggregate) && !transforms.slice(0, sortIndex).some(step => step.type === 'limit')
  const base = { ...chart, encoding: {} }, beforeSort = canSort ? prepareChartData(data.value.rows, { ...base, data: { ...chart.data, transform: transforms.slice(0, sortIndex) } }) : [], output = prepareChartData(data.value.rows, base)
  if (!output.length) throw new Error('图表转换结果为空。')
  const usable = Object.entries(chart.encoding ?? {}).filter(([key, value]) => channels[chart.type].includes(key) && typeof value?.field === 'string' && !value.aggregate).map(([key]) => key)
  return { artifactKind: 'report', specHash: c.sourceSpecHash!, path: target.path, slideIndex: 0, chartIndex: index, chartId: target.id, inputHash: c.sourceInputHash!, contextHash: c.sourceContextHash!, sourceSpecPath: c.sourceSpecPath!, sourceInputPath: c.sourceInputPath!, sourceContextPath: c.sourceContextPath!, sourceOptions: c.sourceOptions!, chartType: chart.type, sortFields: fields(beforeSort), encodingFields: fields(output), channels: usable, ...(canSort ? { originalSort: { field: transforms[sortIndex].field ?? '', order: transforms[sortIndex].order ?? 'desc' } } : {}), originalEncoding: Object.fromEntries(usable.map(key => [key, chart.encoding![key]!.field!])), evidenceRefs: [], state: 'waiting' }
}

export function applyReportChartOperation(run: ReviewRunSnapshot, snapshot: ChartSnapshot, raw: unknown) {
  const current = reportChartSnapshot(run, { id: snapshot.chartId, kind: 'chart', path: snapshot.path })
  if (current.specHash !== snapshot.specHash || current.inputHash !== snapshot.inputHash || current.contextHash !== snapshot.contextHash || JSON.stringify(current.sourceOptions) !== JSON.stringify(snapshot.sourceOptions)) throw new Error('图表来源已变化，请重新请求。')
  const doc = readSpec(snapshot.sourceSpecPath) as AgentReportSpec, chart = doc.charts[snapshot.chartIndex], operation = chartOperationSchema.parse(raw)
  if (operation.type === 'sort') {
    if (!snapshot.originalSort || !snapshot.sortFields.includes(operation.field)) throw new Error('排序字段不可用。')
    const sort = chart.data?.transform?.find(step => step.type === 'sort')
    if (!sort || (sort.field === operation.field && (sort.order ?? 'desc') === operation.order)) throw new Error('排序没有变化。')
    sort.field = operation.field; sort.order = operation.order
  } else {
    if (!snapshot.channels.includes(operation.channel) || !snapshot.encodingFields.includes(operation.field)) throw new Error('编码通道或字段不可用。')
    const encoding = chart.encoding?.[operation.channel]
    if (!encoding || encoding.field === operation.field) throw new Error('编码没有变化。')
    const data = loadDataset(snapshot.sourceInputPath, snapshot.sourceOptions)
    if (!data.ok) throw new Error(data.message)
    const values = prepareChartData(data.value.rows, { ...chart, encoding: {} }).map(row => row[operation.field]).filter(value => value !== null && value !== undefined && value !== '')
    const numeric = ['y', 'value', 'size'].includes(operation.channel) || (chart.type === 'scatter' && operation.channel === 'x') || encoding.type === 'quantitative'
    if (!values.length || (numeric && values.some(value => !Number.isFinite(Number(value)))) || (encoding.type === 'temporal' && values.some(value => !Number.isFinite(Date.parse(String(value))))) || (chart.type === 'pie' && operation.channel === 'value' && (values.some(value => Number(value) < 0) || !values.some(value => Number(value) > 0)))) throw new Error('字段值不适合该编码通道。')
    encoding.field = operation.field
  }
  return { doc, operation }
}

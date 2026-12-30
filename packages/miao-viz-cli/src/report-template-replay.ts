import { normalizeProvenance } from './provenance-normalize'
import { insightTopN } from './block-insight-generator'
import { reportOperation } from './review/report-chart-operation'
import type { AgentReportSpec } from './types'

export function editableBars(doc: AgentReportSpec) {
  return doc.charts.filter(chart => chart.id && chart.type === 'bar' &&
    (!chart.variant || ['vertical','horizontal'].includes(chart.variant)) &&
    !chart.annotations?.length && !chart.references?.length &&
    doc.charts.filter(c => c.id === chart.id).length === 1)
}

export function replayOperation(source: AgentReportSpec, id: string, raw: unknown) {
  const operation = reportOperation.parse(raw)
  const doc = structuredClone(source)
  const chart = editableBars(doc).find(item => item.id === id)
  if (!chart) throw new Error('无法唯一定位可修改的柱状图，请重新选择。')
  if (operation.type === 'orientation') {
    chart.variant = operation.value
    return doc
  }
  const steps = chart.data?.transform ?? []
  const last = steps.at(-1), sort = steps.at(-2)
  if (last?.type !== 'limit' || steps.filter(s => s.type === 'limit').length !== 1 ||
      sort?.type !== 'sort' || sort.order !== 'desc' || sort.field !== chart.encoding?.y?.field ||
      typeof last.value !== 'number' || /top\s*\d|前\s*\d/i.test(chart.title ?? '')) {
    throw new Error('仅支持已按数值降序排列且标题未固定数量的 Top N 图。')
  }
  const x = chart.encoding?.x?.field, y = chart.encoding?.y?.field
  for (const insight of doc.insights ?? []) {
    if (typeof insight === 'string') throw new Error('请先复核手写结论。')
    if (insight.type === 'total') continue
    if (insight.type !== 'rank' || !x || !y?.startsWith('total_') ||
        !normalizeProvenance(chart.provenance).evidence.includes('by_dimension') ||
        insight.text !== (insightTopN(x, y.slice(6), last.value) as {text:string}).text) {
      throw new Error('无法验证排名与已有结论的一致性，请先复核结论。')
    }
    insight.text = (insightTopN(x, y.slice(6), operation.value) as {text:string}).text
  }
  last.value = operation.value
  return doc
}

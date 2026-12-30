import type { AnalyzeContext } from './context-schema'
import type { AgentReportSpec } from './types'
import { collectProvenanceObjects } from './provenance-normalize'

/** Check structural evidence coverage separately from the truth of a claim. */
export function reportQuestionCoverage(spec: AgentReportSpec, context: AnalyzeContext) {
  const objects = collectProvenanceObjects(spec)
  const selected = (key: string) => context.intent.assumptions.find(a => a.key === key && a.confidence > 0)?.value
  const measure = selected('primary_measure')
  return (context.intent.visualTasks ?? []).filter(t => ['ranking','trend'].includes(t.family)).map(task => {
    const group = selected(task.family === 'ranking' ? 'primary_dimension' : 'time_field')
    const fields = [group, measure].filter((f): f is string => Boolean(f))
    const evidence = context.evidence.filter(item =>
      group && measure && item.recipe?.groupBy?.includes(group) &&
      item.recipe.measures?.some(m => m.field === measure) && (item.rows?.length ?? 0) > 1)
    const matches = spec.charts.flatMap((chart, index) => {
      const path = `charts[${index}]`
      const object = objects.find(item => item.path === path)
      if (!object || !fields.every(field => object.fields?.includes(field))) return []
      const ids = evidence.filter(e => object.provenance.evidence.includes(e.id)).map(e => e.id)
      if (!ids.length) return []
      const sorted = chart.data?.transform?.some(t => t.type === 'sort' && t.field &&
        (task.family === 'trend' ? t.field === group : evidence.some(e =>
          ids.includes(e.id) && e.recipe?.measures?.some(m => m.field === measure && m.alias === t.field))))
      return sorted ? [{ path, evidence: ids }] : []
    })
    return {
      task: task.family, fields, matches,
      status: matches.length ? 'covered' : evidence.length ? 'needs_review' : 'missing_evidence',
      ...(!matches.length ? { reason: evidence.length
        ? 'Check chart grouping, sort and evidence references.'
        : 'No matching grouped evidence with at least two observations.' } : {})
    }
  })
}

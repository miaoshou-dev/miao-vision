import type { AnalyzeField, AnalyzeIntent } from './context-schema'

export function buildRecommendedPlan(charts: string[], fields: AnalyzeField[], intent: AnalyzeIntent) {
  const measures = fields.filter(f => f.role === 'measure' || f.role === 'score')
  const dimension = fields.find(f => ['dimension', 'status', 'geo', 'flag'].includes(f.role))
  const time = fields.find(f => f.role === 'time')
  const tasks = new Set(intent.visualTasks?.map(task => task.family))
  const candidates: Array<{ type: string; note: string; score: number }> = []
  const add = (type: string, score: number, note: string) => {
    if (charts.includes(type)) candidates.push({ type, note, score })
  }
  const measure = measures[0]?.name
  if (measure) {
    add('bigvalue', 60, `show ${measures.slice(0, 2).map(f => f.name).join(', ')} as KPI`)
    if (dimension && (dimension.distinctCount ?? 2) > 1) {
      add('bar', tasks.has('ranking') ? 100 : 50, `${measure} by ${dimension.name}, top N`)
    }
    if (time) add('line', tasks.has('trend') ? 100 : 40, `${measure} over ${time.name}`)
    if (tasks.has('distribution')) add('histogram', 100, `distribution of ${measure}`)
    if (tasks.has('relationship') && measures[1]) add('scatter', 100, `${measure} vs ${measures[1].name}`)
  }
  if (candidates.length < 2) add('table', 10, 'fallback table for full detail view')
  return candidates.sort((a,b) => b.score - a.score).slice(0,3).map(({ type, note }) => ({ type, note }))
}

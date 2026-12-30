import type { AnalyzeField, ClarificationQuestion } from './context-schema'

export function buildClarificationQuestions(fields: AnalyzeField[], intent = '', rows: Record<string, unknown>[] = []): ClarificationQuestion[] {
  const questions: ClarificationQuestion[] = []
  const measures = fields.filter(f => f.role === 'measure' || f.role === 'score')
  const dimensions = fields.filter(f => f.role === 'dimension' || f.role === 'status')
  const times = fields.filter(f => f.role === 'time')
  const precisionMode = /precise|accurate|decision|executive|老板|决策|精准/i.test(intent)

  if (measures.length === 0) {
    questions.push({
      id: 'primary_measure',
      question: 'Which field should be treated as the primary measure?',
      options: fields.map(f => f.name),
      blocking: true,
      appliesTo: 'measure'
    })
  } else if (measures.length > 1) {
    questions.push({
      id: 'primary_measure',
      question: `This dataset has multiple measures. Analyze ${measures.map(f => f.name).join(', ')}?`,
      options: measures.map(f => f.name),
      blocking: precisionMode,
      appliesTo: 'measure'
    })
  }

  if (dimensions.length > 1) {
    questions.push({
      id: 'primary_dimension',
      question: `Which dimension should drive the main comparison: ${dimensions.map(f => f.name).join(', ')}?`,
      options: dimensions.map(f => f.name),
      blocking: false,
      appliesTo: 'dimension'
    })
  }

  if (times.length > 1) {
    questions.push({
      id: 'time_field',
      question: `Which time field should drive trend views: ${times.map(f => f.name).join(', ')}?`,
      options: times.map(f => f.name),
      blocking: false,
      appliesTo: 'time'
    })
  }

  for (const field of fields.filter(f => f.role === 'id' && /^(订单编号|订单号|order_id)$/i.test(f.name))) {
    const ids = rows.map(row => row[field.name]).filter(id => id != null && id !== '')
    if (new Set(ids).size < ids.length) questions.push({
      id: 'order_grain',
      question: `字段 ${field.name} 存在重复值。请确认订单粒度，直接汇总可能重复计算金额。`,
      options: ['商品行金额按行汇总', '按订单核对重复记录后再汇总'],
      blocking: true,
      appliesTo: 'measure'
    })
  }

  return questions
}

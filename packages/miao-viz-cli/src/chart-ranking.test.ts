import { expect, it } from 'vitest'
import { analyzeDataset } from './analyzer'
import { parseEvidenceRefs, resolveEvidencePath } from './directive-resolver'

const rows = [
  { 订单编号: 101, 渠道: 'App', 地区: '华南', 成本: 2, 实付金额: 15 },
  { 订单编号: 102, 渠道: 'Web', 地区: '华北', 成本: 3, 实付金额: 20 }
]
const columns = Object.keys(rows[0])
it('binds named Chinese fields throughout analysis and evidence resolution', () => {
  for (const order of [columns, [...columns].reverse()]) {
    const ctx = analyzeDataset({ file:'sales.csv', columns:order, rows }, { intent:'按地区对实付金额排名' })
    expect(ctx.fields.find(f => f.name === '订单编号')?.role).toBe('id')
    expect(ctx.catalog.recommendedPlan[0]).toMatchObject({type:'bar', note:'实付金额 by 地区, top N'})
    const [ref] = parseEvidenceRefs('$evidence:by_dimension.rows[0].total_实付金额。')
    expect(resolveEvidencePath(ctx.evidence, ref.id, ref.path)).toMatchObject({found:true,value:20})
    expect(ctx.evidence.find(e=>e.id==='by_dimension')?.rows?.[0]?.地区).toBe('华北')
  }
})
it('respects corrections and asks about repeated order identifiers', () => {
  const ctx = analyzeDataset({file:'sales.csv', columns, rows:[...rows,rows[0]]},
    {intent:'按地区排名', correctAssumption:'primary_dimension=渠道'})
  expect(ctx.intent.assumptions.find(a=>a.key==='primary_dimension')?.value).toBe('渠道')
  expect(ctx.clarificationQuestions).toContainEqual(expect.objectContaining({id:'order_grain',blocking:true}))
})

it('does not recommend ranking a single category or reintroduce blocked charts', () => {
  const ctx = analyzeDataset({file:'sales.csv',columns,rows:rows.map(row=>({...row,地区:'华南'}))},
    {intent:'按地区实付金额排名'})
  expect(ctx.catalog.recommendations?.some(r=>r.intent==='ranking')).toBe(false)
  expect(ctx.catalog.recommendedPlan.some(r=>r.type==='bar')).toBe(false)
  for (const blocked of ctx.catalog.blockedCharts) expect(ctx.catalog.charts).not.toContain(blocked.type)
})

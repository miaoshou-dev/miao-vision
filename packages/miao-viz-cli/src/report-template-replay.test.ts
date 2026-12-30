import { expect, it } from 'vitest'
import { insightTopN } from './block-insight-generator'
import { replayOperation } from './report-template-replay'
import type { AgentReportSpec } from './types'

const spec: AgentReportSpec = {
  charts: [{ id: 'rank', type: 'bar', title: 'Sales', provenance: { evidence: ['by_dimension'] },
    encoding: { x: {field: '地区'}, y: {field: 'total_金额'} },
    data: { transform: [{type:'sort', field:'total_金额', order:'desc'}, {type:'limit',value:10}] } }],
  insights: [insightTopN('地区','金额',10)]
}
const rotate = { type:'orientation', value:'horizontal' }
const limit = { type:'topN', value:5 }

it('replays one setting on the long-term template without importing local state', () => {
  const local = replayOperation(spec,'rank',limit)
  const current = replayOperation(local,'rank',rotate)
  const future = replayOperation(spec,'rank',rotate)
  expect(current.insights).toEqual([insightTopN('地区','金额',5)])
  expect(future.insights).toEqual([insightTopN('地区','金额',10)])
  expect(future.charts[0].variant).toBe('horizontal')
  expect(replayOperation(future,'rank',rotate)).toEqual(future)
  expect(replayOperation(future,'rank',limit)).toEqual(current)
  expect(spec.charts[0].variant).toBeUndefined()
})

it('targets a stable ID after reordering and rejects missing, ambiguous or unsafe edits', () => {
  const other = {...spec.charts[0],id:'other'}
  const reordered = {...spec,charts:[other,...spec.charts]}
  expect(replayOperation(reordered,'rank',rotate).charts[0]).toEqual(other)
  expect(() => replayOperation(spec,'missing',rotate)).toThrow()
  expect(() => replayOperation({...spec,charts:[...spec.charts,...spec.charts]},'rank',rotate)).toThrow()
  expect(() => replayOperation({...spec,insights:['Top 10']},'rank',limit)).toThrow()
  expect(() => replayOperation(spec,'rank',{...limit,value:0})).toThrow()
  expect(() => replayOperation(spec,'rank',{...rotate,field:'unrelated'})).toThrow()
})

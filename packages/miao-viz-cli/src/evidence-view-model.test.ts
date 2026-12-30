import { expect, it } from 'vitest'
import { buildEvidenceViewModel } from './evidence-view-model'
import type { AnalyzeContext } from './context-schema'
import type { AgentReportSpec } from './types'

const spec: AgentReportSpec = {
  charts: [{ id: 'sales', type: 'bar', title: 'Paid sales',
    encoding: { x: { field: 'Region' }, y: { field: 'total_Amount' } },
    provenance: { evidence: ['paid_sales'] } }]
}
const context = { evidence: [{ id: 'paid_sales', query: 'sum Amount by Region',
  recipe: { schemaVersion: 1, groupBy: ['Region'], measures: [{ operation: 'sum', field: 'Amount', alias: 'total_Amount' }],
    filters: [{ field: 'Status', operator: 'eq', value: 'Paid' }] } }] } as unknown as AnalyzeContext

it('shows executed filter counts and leaves unavailable counts unknown', () => {
  const rows = [
    { Region: 'A', Status: 'Paid', Amount: 10 },
    { Region: 'B', Status: 'Paid', Amount: 20 },
    { Region: 'C', Status: 'Refund', Amount: 99 }
  ]
  expect(buildEvidenceViewModel(spec, context, undefined, rows).items[0].recordCounts)
    .toEqual(['paid_sales: 3 → 2 after evidence filters'])
  expect(buildEvidenceViewModel(spec, context).items[0].recordCounts)
    .toEqual(['paid_sales: unknown'])
})

it('includes confirmed preparation exclusions and duplicate removal in the evidence lineage', () => {
  const preparedContext = { ...context, dataPreparation: {
    inputRows: 13, excludedRows: 1, duplicateRows: 1, outputRows: 11
  } } as unknown as AnalyzeContext
  const rows = Array.from({ length: 11 }, (_, index) => ({
    Region: String(index), Status: index < 10 ? 'Paid' : 'Refund', Amount: index + 1
  }))
  expect(buildEvidenceViewModel(spec, preparedContext, undefined, rows).items[0].recordCounts)
    .toEqual(['paid_sales: 13 → 11 prepared (1 excluded, 1 duplicates); 11 → 10 after evidence filters'])
})

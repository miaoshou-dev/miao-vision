import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { describe, expect, it } from 'vitest'
import type { ReviewRunSnapshot } from './review-events'
import { applyReportChartOperation, reportChartSnapshot } from './review-report-chart'

const hash = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex')
describe('report chart candidate boundaries', () => {
  it('changes an existing sort or encoding only while sources and semantics remain verifiable', () => {
    const dir = mkdtempSync(join(tmpdir(), 'report-chart-unit-'))
    try {
      const spec = join(dir, 'spec.json'), input = join(dir, 'input.csv'), context = join(dir, 'context.json')
      const doc = { title: 'Report', charts: [{ id: 'sales', type: 'bar', data: { transform: [{ type: 'sort', field: 'amount', order: 'desc' }] }, encoding: { x: { field: 'category' }, y: { field: 'amount' } } }] }
      writeFileSync(spec, JSON.stringify(doc)); writeFileSync(input, 'category,amount,profit\nA,4,2\nB,8,1\n'); writeFileSync(context, '{}')
      const run = { runId: 'parent', kind: 'report', artifact: { primaryPath: join(dir, 'report.html'), composition: { sourceSpecPath: spec, sourceSpecHash: hash(spec), sourceInputPath: input, sourceInputHash: hash(input), sourceContextPath: context, sourceContextHash: hash(context), sourceOptions: {}, charts: [{ id: 'sales', type: 'bar', path: 'charts[0]', hash: 'a'.repeat(64) }], insights: [], evidence: [] } } } as ReviewRunSnapshot
      const target = { id: 'sales', kind: 'chart', path: 'charts[0]' }, snapshot = reportChartSnapshot(run, target)
      expect(applyReportChartOperation(run, snapshot, { type: 'sort', field: 'profit', order: 'asc' }).doc.charts[0].data?.transform?.[0]).toMatchObject({ field: 'profit', order: 'asc' })
      expect(applyReportChartOperation(run, snapshot, { type: 'encoding', channel: 'y', field: 'profit' }).doc.charts[0].encoding?.y?.field).toBe('profit')
      expect(() => applyReportChartOperation(run, snapshot, { type: 'encoding', channel: 'y', field: 'category' })).toThrow(/不适合/)
      writeFileSync(input, 'category,amount,profit\nA,5,2\n')
      expect(() => applyReportChartOperation(run, snapshot, { type: 'sort', field: 'profit', order: 'asc' })).toThrow(/来源已变化/)
      writeFileSync(input, 'category,amount,profit\nA,4,2\nB,8,1\n'); writeFileSync(spec, JSON.stringify({ ...doc, insights: ['Revenue improved'] })); run.artifact!.composition!.sourceSpecHash = hash(spec)
      expect(() => reportChartSnapshot(run, target)).toThrow(/洞察/)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
})

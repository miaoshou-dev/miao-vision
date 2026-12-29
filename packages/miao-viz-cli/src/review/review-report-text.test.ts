import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { expect, it } from 'vitest'
import { reportTextTarget, replaceReportText } from './review-report-text'
import type { ReviewRunSnapshot } from './review-events'

it('restricts report text candidates to unchanged, non-evidence fields', () => {
  const dir = mkdtempSync(join(tmpdir(), 'report-text-'))
  try {
    const spec = join(dir, 'spec.json'), input = join(dir, 'input'), context = join(dir, 'context')
    const doc = { title: 'Report', charts: [{ title: 'Sales' }], insights: ['An observation', { text: 'Verified', evidence: ['e1'] }] }
    const hash = (text: string) => createHash('sha256').update(text).digest('hex')
    writeFileSync(spec, JSON.stringify(doc)); writeFileSync(input, 'data'); writeFileSync(context, 'context')
    const run = { runId: 'parent', kind: 'report', artifact: { composition: { sourceSpecPath: spec, sourceSpecHash: hash(JSON.stringify(doc)), sourceInputPath: input, sourceInputHash: hash('data'), sourceContextPath: context, sourceContextHash: hash('context'), sourceOptions: {}, title: { id: 'title', path: 'title', title: 'Report' }, charts: [{ id: 'c1', path: 'charts[0]', type: 'bar', title: 'Sales' }], insights: [{ id: 'insight-1', path: 'insights[0]', title: 'An observation', evidenceIds: [] }, { id: 'insight-2', path: 'insights[1]', title: 'Verified', evidenceIds: ['e1'] }], evidence: [] } } } as unknown as ReviewRunSnapshot
    expect(reportTextTarget(run, { id: 'c1', kind: 'chart', path: 'charts[0]' })).toEqual({ path: 'charts[0].title', original: 'Sales' })
    expect(reportTextTarget(run, { id: 'insight-1', kind: 'insight', path: 'insights[0]' })).toEqual({ path: 'insights[0]', original: 'An observation' })
    expect(() => reportTextTarget(run, { id: 'insight-2', kind: 'insight', path: 'insights[1]' })).toThrow(/证据/)
    replaceReportText(doc, 'insights[0]', 'An observation', 'Clearer')
    expect(doc.insights[0]).toBe('Clearer')
    expect(() => replaceReportText(doc, 'insights[1].text', 'Verified', 'Changed')).toThrow()
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { reportShowsCandidate, reportSources } from './review-report-stage'
import type { ReviewRunSnapshot } from './review-events'

it('rejects changed report inputs, context, and project configuration', () => {
  const dir = mkdtempSync(join(tmpdir(), 'report-source-'))
  try {
    const spec = join(dir, 'spec'), input = join(dir, 'input'), context = join(dir, 'context'), config = join(dir, 'config')
    for (const path of [spec, input, context, config]) writeFileSync(path, 'original')
    const hash = createHash('sha256').update('original').digest('hex')
    const run = { kind: 'report', artifact: { composition: { sourceSpecPath: spec, sourceSpecHash: hash, sourceInputPath: input, sourceInputHash: hash, sourceContextPath: context, sourceContextHash: hash, sourceProjectConfigPath: config, sourceProjectConfigHash: hash, sourceProjectPeriod: { start: '2026-01-01', end: '2026-01-31' }, sourceOptions: {} } } } as ReviewRunSnapshot
    expect(() => reportSources(run)).not.toThrow()
    for (const path of [spec, input, context, config]) { writeFileSync(path, 'changed'); expect(() => reportSources(run)).toThrow(); writeFileSync(path, 'original') }
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

it('requires published text to appear in a matching rendered element', () => {
  const html = '<title>候选</title><h1>报告</h1><h2>图表</h2><ul><li>洞察</li></ul>'
  expect(reportShowsCandidate(html, 'title', '报告')).toBe(true)
  expect(reportShowsCandidate(html, 'title', '候选')).toBe(false)
  expect(reportShowsCandidate(html, 'charts[0].title', '图表')).toBe(true)
  expect(reportShowsCandidate(html, 'insights[0]', '洞察')).toBe(true)
  expect(reportShowsCandidate(html, 'other', '报告')).toBe(false)
})

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { ReviewStore } from './review-store'

it('retains recurring periods and their revisions while trimming ordinary runs and after restart', () => {
  const root = mkdtempSync(join(tmpdir(), 'recurring-pins-')), path = join(root, 'runs.json')
  try {
    const store = new ReviewStore(2, path)
    store.create({ runId: 'period', kind: 'report', title: 'period' })
    store.pin('period')
    store.create({ runId: 'revision', kind: 'report', title: 'revision', parentRunId: 'period' })
    for (const runId of ['one', 'two', 'three']) store.create({ runId, kind: 'report', title: runId })
    expect(store.list().map(run => run.runId)).toEqual(['three', 'two', 'revision', 'period'])
    const restored = new ReviewStore(2, path)
    expect(restored.list().map(run => run.runId)).toEqual(['three', 'two', 'revision', 'period'])
    restored.create({ runId: 'four', kind: 'report', title: 'four' })
    expect(restored.list().map(run => run.runId)).toEqual(['four', 'three', 'revision', 'period'])
  } finally { rmSync(root, { recursive: true, force: true }) }
})

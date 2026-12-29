import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { describe, expect, it } from 'vitest'
import { ReviewStore } from './review-store'
import { captureDeckPublication } from './review-deck-publication'

describe('deck child publication', () => {
  it('keeps incomplete events private and atomically commits a completed child only once', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'deck-publish-'))
    try {
      const path = join(dir, 'runs.json'), store = new ReviewStore(20, path)
      const parent = store.create({ runId: 'parent', kind: 'deck', title: 'Deck' })
      const send = (url: string, endpoint: string, value: unknown) => fetch(new URL(endpoint, url), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(value) })
      await expect(captureDeckPublication('failed', parent, async url => {
        await send(url, '/api/runs', { runId: 'failed', parentRunId: 'parent', kind: 'deck', title: 'Deck' })
      })).rejects.toThrow(/未能完成发布/)
      expect(store.list()).toHaveLength(1)
      const child = await captureDeckPublication('child', parent, async url => {
        await send(url, '/api/runs', { runId: 'child', parentRunId: 'parent', kind: 'deck', title: 'Deck' })
        const timestamp = new Date().toISOString()
        await send(url, '/api/runs/child/events', { runId: 'child', sequence: 0, timestamp, type: 'artifact.updated', kind: 'deck', primaryPath: '/tmp/deck.html', verified: true, deliveryStatus: 'ready' })
        await send(url, '/api/runs/child/events', { runId: 'child', sequence: 1, timestamp, type: 'run.completed', status: 'ready' })
      })
      expect(() => store.commitChild(child, 'parent', () => { throw new Error('source changed') })).toThrow('source changed')
      expect(store.list()).toHaveLength(1)
      store.commitChild(child, 'parent', () => {})
      expect(new ReviewStore(20, path).get('child')?.artifact?.primaryPath).toBe('/tmp/deck.html')
      expect(() => store.commitChild({ ...child, runId: 'other' }, 'parent', () => {})).toThrow(/已有新版本/)
      expect(JSON.parse(readFileSync(path, 'utf8')).runs).toHaveLength(2)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
})

import { mkdtempSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { startReviewServer } from './review-server'

describe('Pi host delivery', () => {
  it('binds one session, isolates delivery, and restores waiting messages after a restart', async () => {
    const root = mkdtempSync(join(tmpdir(), 'miao-host-'))
    const artifact = join(root, 'report.html')
    writeFileSync(artifact, '<h1>Report</h1>')
    let server = await startReviewServer({ artifactRoot: root })
    const post = async (path: string, body: unknown) => {
      const response = await fetch(server.url + 'api/conversation' + (path ? '/' + path : ''), { method: 'POST', headers: { origin: new URL(server.url).origin, 'content-type': 'application/json' }, body: JSON.stringify(body) })
      return { status: response.status, body: await response.json() }
    }
    try {
      if (process.platform !== 'win32') {
        const alias = join(root, 'alias')
        symlinkSync(root, alias)
        await expect(startReviewServer({ artifactRoot: alias })).rejects.toThrow('already running')
      }
      server.store.create({ runId: 'run-1', kind: 'report', title: 'Report' })
      server.store.publish({ type: 'artifact.updated', runId: 'run-1', sequence: 0, timestamp: new Date().toISOString(), kind: 'report', primaryPath: artifact, verified: true, deliveryStatus: 'ready' })
      expect((await post('bind', { runId: 'run-1' })).status).toBe(400)
      await post('host', { session: 'session-a' })
      expect((await post('bind', { runId: 'run-1' })).status).toBe(200)
      server.store.create({ runId: 'child', parentRunId: 'run-1', kind: 'report', title: 'Child' })
      server.store.publish({ type: 'artifact.updated', runId: 'child', sequence: 0, timestamp: new Date().toISOString(), kind: 'report', primaryPath: artifact, verified: true, deliveryStatus: 'ready' })
      expect((await (await fetch(server.url + 'api/conversation/host?runId=child')).json()).value).toMatchObject({ bound: true, online: true })
      const childMessage = (await post('', { runId: 'child', text: 'Child request', targets: [] })).body.value.id
      expect((await post('host', { session: 'session-a' })).body.value).toEqual([{ id: childMessage, attempt: 0 }])
      expect((await post('take', { id: childMessage, session: 'session-b' })).body.value).toBeNull()
      await post('take', { id: childMessage, session: 'session-a' })
      await post('unbind', { runId: 'child' })
      expect((await (await fetch(server.url + 'api/conversation/host?runId=child')).json()).value.bound).toBe(false)
      const sent = await post('', { runId: 'run-1', text: 'Explain', targets: [] })
      const id = sent.body.value.id
      expect((await post('host', { session: 'session-a' })).body.value).toEqual([{ id, attempt: 0 }])
      expect((await post('host', { session: 'session-b' })).body.value).toEqual([])
      server.store.create({ runId: 'run-2', kind: 'report', title: 'Second' })
      server.store.publish({ type: 'artifact.updated', runId: 'run-2', sequence: 0, timestamp: new Date().toISOString(), kind: 'report', primaryPath: artifact, verified: true, deliveryStatus: 'ready' })
      expect((await post('bind', { runId: 'run-2' })).status).toBe(400)
      expect((await post('bind', { runId: 'run-2', session: 'session-b' })).status).toBe(200)
      const second = (await post('', { runId: 'run-2', text: 'Other work', targets: [] })).body.value.id
      expect((await post('host', { session: 'session-b' })).body.value).toEqual([{ id: second, attempt: 0 }])
      expect((await post('take', { id, session: 'session-b' })).body.value).toBeNull()
      await server.close()
      server = await startReviewServer({ artifactRoot: root })
      expect((await post('host', { session: 'session-b' })).body.value).toEqual([{ id: second, attempt: 0 }])
      expect((await post('host', { session: 'session-a' })).body.value).toEqual([{ id, attempt: 0 }])
      expect((await post('take', { id, session: 'session-a' })).body.value.status).toBe('taken')
      expect((await post('host', { session: 'session-a' })).body.value).toEqual([])
      await post('requeue', { id, runId: 'run-1' })
      expect((await post('host', { session: 'session-a' })).body.value).toEqual([{ id, attempt: 1 }])
      await post('take', { id, session: 'session-a' })
      expect((await post('fail', { id, error: 'Cannot finish' })).body.value).toMatchObject({ status: 'failed', error: 'Cannot finish' })
      expect((await post('reply', { id, reply: 'Done' })).status).toBe(400)
      await post('requeue', { id, runId: 'run-1' })
      await post('take', { id, session: 'session-a' })
      expect((await post('reply', { id, reply: 'Done' })).body.value.status).toBe('replied')
    } finally { await server.close().catch(() => {}) }
  })
})

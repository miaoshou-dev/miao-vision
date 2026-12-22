import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ReviewConversationStore } from './review-conversation'

describe('Viewer conversation queue', () => {
  it('preserves selected context and actual delivery status after restart', () => {
    const path = join(mkdtempSync(join(tmpdir(), 'miao-chat-')), 'messages.json')
    const first = new ReviewConversationStore(path)
    const sent = first.send('run-1', 'Explain this chart', [{ id: 'c1', kind: 'chart', path: 'charts[0]' }])
    expect(sent.status).toBe('waiting')
    expect(first.renotify(sent.id, 'run-1').attempt).toBe(1)
    expect(() => first.renotify(sent.id, 'wrong-run')).toThrow('not found')
    const second = new ReviewConversationStore(path)
    expect(second.take()).toMatchObject({ id: sent.id, status: 'taken', targets: [{ id: 'c1' }] })
    expect(second.take()).toBeUndefined()
    expect(() => second.renotify(sent.id, 'run-1')).toThrow('waiting')
    expect(() => second.requeue(sent.id, 'wrong-run')).toThrow('not found')
    expect(second.requeue(sent.id, 'run-1').status).toBe('waiting')
    expect(second.take()?.id).toBe(sent.id)
    expect(second.fail(sent.id, 'Unable to complete')).toMatchObject({ status: 'failed', error: 'Unable to complete' })
    expect(second.requeue(sent.id, 'run-1')).toMatchObject({ status: 'waiting' })
    expect(second.take()?.id).toBe(sent.id)
    expect(second.reply(sent.id, 'Here is the explanation.')).toMatchObject({ status: 'replied', reply: 'Here is the explanation.' })
    expect(() => second.reply(sent.id, 'Duplicate')).toThrow('received')
    expect(new ReviewConversationStore(path).list('run-1')).toMatchObject([{ id: sent.id, status: 'replied' }])
  })
  it('deduplicates a retried submission without accepting different content', () => {
    const path = join(mkdtempSync(join(tmpdir(), 'miao-chat-id-')), 'messages.json')
    const store = new ReviewConversationStore(path)
    const id = 'a8e46ef1-645f-4b09-98e9-894bc57849c1'
    const first = store.send('run', 'Hello', [], id)
    expect(store.send('run', 'Hello', [], id)).toEqual(first)
    expect(store.list()).toHaveLength(1)
    expect(() => store.send('run', 'Different', [], id)).toThrow('different content')
  })
  it('does not mutate the queue when persistence fails', () => {
    const directory = mkdtempSync(join(tmpdir(), 'miao-chat-failure-'))
    const blocked = join(directory, 'blocked')
    writeFileSync(blocked, 'not a directory')
    const store = new ReviewConversationStore(join(blocked, 'messages.json'))
    expect(() => store.send('run', 'text', [])).toThrow()
    expect(store.list()).toEqual([])
  })
})

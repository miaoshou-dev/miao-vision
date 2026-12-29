import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { describe, expect, it } from 'vitest'
import { ReviewConversationStore } from './review-conversation'
import { ReviewStore } from './review-store'
import { confirmTextRevision, reconcileTextRevision, textRevisionSnapshot } from './review-deck-agent'
import type { ReviewRunSnapshot } from './review-events'

it('binds candidates to message, target and base; persists conflicts and reconciles a published child', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'deck-agent-'))
  try {
    const spec = join(dir, 'spec.json'), messages = join(dir, 'messages.json')
    writeFileSync(spec, JSON.stringify({ slides: [{ layout: 'text-points', title: 'Original' }] }))
    const timestamp = new Date().toISOString(), store = new ReviewStore()
    store.create({ runId: 'parent', kind: 'deck', title: 'Deck' })
    store.publish({ runId: 'parent', sequence: 0, timestamp, type: 'artifact.updated', kind: 'deck', primaryPath: '/tmp/a.html', verified: false, deliveryStatus: 'needs_review', composition: { sourceSpecPath: spec, sourceSpecHash: createHash('sha256').update(JSON.stringify({ slides: [{ layout: 'text-points', title: 'Original' }] })).digest('hex'), charts: [], insights: [], evidence: [], slides: [{ id: 'slide-1', path: 'slides[0]', slideIndex: 0, title: 'Original', hash: 'a'.repeat(64) }] } })
    const run = store.get('parent') as ReviewRunSnapshot
    const target = { id: 'slide-1-title', kind: 'slideTitle', path: 'slides[0].title', title: 'Original' }
    const queue = new ReviewConversationStore(messages), snapshot = textRevisionSnapshot(run, target)
    const message = queue.send('parent', 'Rewrite', [target], undefined, snapshot)
    expect(() => queue.proposeText(message.id, 'New', 'Why')).toThrow(/领取/)
    queue.take(message.id)
    const first = queue.proposeText(message.id, 'New', 'Why'), digest = first.textRevision!.candidate!.digest
    const second = queue.proposeText(message.id, 'Better', 'Clearer')
    await expect(confirmTextRevision(message.id, digest, store, queue, dir, new Set())).rejects.toThrow(/候选已变化/)
    expect(new ReviewConversationStore(messages).get(message.id)?.textRevision?.candidate?.value).toBe('Better')
    writeFileSync(spec, JSON.stringify({ slides: [{ layout: 'text-points', title: 'Changed' }] }))
    await expect(confirmTextRevision(message.id, second.textRevision!.candidate!.digest, store, queue, dir, new Set())).rejects.toThrow(/变化|不一致/)
    expect(new ReviewConversationStore(messages).get(message.id)?.textRevision).toMatchObject({ state: 'failed', candidate: { value: 'Better' } })
    const revision = queue.get(message.id)!.textRevision!
    queue.updateTextRevision(message.id, { ...revision, state: 'generating' })
    const childId = `viewer-text-${message.id}`
    store.create({ runId: childId, parentRunId: 'parent', kind: 'deck', title: 'Deck' })
    const childSpec = join(dir, 'child.json'), childHtml = join(dir, 'child.html')
    writeFileSync(childSpec, JSON.stringify({ slides: [{ layout: 'text-points', title: 'Better' }] })); writeFileSync(childHtml, '<html/>')
    store.publish({ runId: childId, sequence: 0, timestamp, type: 'artifact.updated', kind: 'deck', primaryPath: childHtml, verified: true, deliveryStatus: 'ready', composition: { sourceSpecPath: childSpec, charts: [], insights: [], evidence: [] } })
    store.publish({ runId: childId, sequence: 1, timestamp, type: 'run.completed', status: 'ready' })
    expect(reconcileTextRevision(message.id, store, new ReviewConversationStore(messages))?.textRevision).toMatchObject({ state: 'completed', childRunId: childId })
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

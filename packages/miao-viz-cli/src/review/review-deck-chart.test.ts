import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { describe, expect, it } from 'vitest'
import { chartRevisionSnapshot, applyChartOperation } from './review-deck-chart'
import { readDeckStageSource } from './review-deck-stage'
import { ReviewConversationStore } from './review-conversation'
import { reconcileChartRevision } from './review-deck-chart-agent'
import { ReviewStore } from './review-store'
import type { ReviewRunSnapshot } from './review-events'

const hash = (data: string | Buffer) => createHash('sha256').update(data).digest('hex')
describe('controlled Deck chart operations', () => {
  it('only changes an existing sort or allowed encoding field on the selected chart', () => {
    const root = mkdtempSync(join(tmpdir(), 'deck-chart-'))
    try {
      const source = join(root, 'spec.json'), input = join(root, 'sales.csv')
      const doc = { slides: [{ layout: 'chart-full', title: 'Sales', charts: [{ id: 'chart', type: 'bar', data: { transform: [{ type: 'sort', field: 'amount', order: 'desc' }] }, encoding: { x: { field: 'category' }, y: { field: 'amount' } } }] }] }
      writeFileSync(source, JSON.stringify(doc)); writeFileSync(input, 'category,amount,profit\nA,4,2\nB,8,1\n')
      const run: ReviewRunSnapshot = { runId: 'parent', kind: 'deck', title: 'Deck', status: 'ready', startedAt: new Date().toISOString(), events: [], issues: [], artifact: { type: 'artifact.updated', runId: 'parent', sequence: 0, timestamp: new Date().toISOString(), kind: 'deck', primaryPath: join(root, 'deck.html'), verified: false, deliveryStatus: 'needs_review', fingerprints: { specHash: hash(readFileSync(source)), dataFingerprint: hash(readFileSync(input)) }, composition: { sourceSpecPath: source, sourceInputPath: input, sourceOptions: {}, charts: [], insights: [], evidence: [], slides: [{ id: 'slide-1', path: 'slides[0]', slideIndex: 0, hash: 'a'.repeat(64), title: 'Sales', charts: [{ id: 'chart', type: 'bar', path: 'slides[0].charts[0]', chartIndex: 0, hash: 'b'.repeat(64) }] }] } } }
      const target = { id: 'chart', kind: 'chart', path: 'slides[0].charts[0]' }
      const snapshot = chartRevisionSnapshot(run, target, root), stage = readDeckStageSource(run, root, snapshot.specHash)
      expect(snapshot.sortFields).toEqual(['amount', 'category', 'profit'])
      const chatPath = join(root, 'chat.json'), chat = new ReviewConversationStore(chatPath)
      const message = chat.send('parent', 'Sort', [target], undefined, undefined, snapshot)
      chat.take(message.id); chat.updateChartRevision(message.id, { ...snapshot, state: 'preparing' })
      const restored = new ReviewConversationStore(chatPath)
      expect(reconcileChartRevision(message.id, new ReviewStore(), restored)?.chartRevision).toMatchObject({ state: 'failed', error: expect.stringContaining('中断') })
      expect(restored.requeue(message.id, 'parent').chartRevision?.state).toBe('waiting')
      expect(applyChartOperation(stage, snapshot, { type: 'sort', field: 'profit', order: 'asc' }).doc.slides[0].charts![0].data!.transform![0]).toMatchObject({ field: 'profit', order: 'asc' })
      expect(applyChartOperation(stage, snapshot, { type: 'encoding', channel: 'y', field: 'profit' }).doc.slides[0].charts![0].encoding!.y!.field).toBe('profit')
      expect(() => applyChartOperation(stage, snapshot, { type: 'encoding', channel: 'y', field: 'category' })).toThrow(/数值/)
      expect(() => applyChartOperation(stage, snapshot, { type: 'encoding', channel: 'y', field: 'missing' })).toThrow(/不可用/)
      expect(() => applyChartOperation(stage, snapshot, { type: 'sort', field: 'profit', order: 'asc', path: 'slides[1]' })).toThrow()
      expect(() => chartRevisionSnapshot(run, { ...target, path: 'slides[1].charts[0]' }, root)).toThrow(/不可用/)
      writeFileSync(input, 'category,amount,profit\nA,40,2\n')
      expect(() => applyChartOperation(stage, snapshot, { type: 'sort', field: 'profit', order: 'asc' })).toThrow(/数据.*变化/)
      expect(readFileSync(source, 'utf8')).toBe(JSON.stringify(doc))
      writeFileSync(input, 'category,amount,profit\nA,4,2\nB,8,1\n')
      const protectedDoc = structuredClone(doc); Object.assign(protectedDoc.slides[0], { claim: 'A data conclusion' }); writeFileSync(source, JSON.stringify(protectedDoc))
      run.artifact!.fingerprints!.specHash = hash(readFileSync(source))
      expect(() => chartRevisionSnapshot(run, target, root)).toThrow(/关联结论|证据/)

    } finally { rmSync(root, { recursive: true, force: true }) }
  })
})

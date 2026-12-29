import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { describe, expect, it } from 'vitest'
import { saveDeckCover } from './review-deck-save'
import { readDeckStageSource } from './review-deck-stage'
import { ReviewStore } from './review-store'
import type { ReviewRunSnapshot } from './review-events'

describe('deck save source requirements', () => {
  it('reports all missing source files without changing the original', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'deck-sources-'))
    try {
      const spec = join(dir, 'missing.yaml')
      const run: ReviewRunSnapshot = { runId: 'old', kind: 'deck', title: 'Deck', status: 'ready', startedAt: new Date().toISOString(), events: [], issues: [], artifact: { runId: 'old', sequence: 0, timestamp: new Date().toISOString(), type: 'artifact.updated', kind: 'deck', primaryPath: join(dir, 'old.html'), verified: true, deliveryStatus: 'ready', composition: { sourceSpecPath: spec, charts: [], insights: [], evidence: [] } } }
      await expect(saveDeckCover(run, dir, new ReviewStore(), {}, 'cli')).rejects.toThrow(/源 Spec.*原始输入.*分析上下文/)
      writeFileSync(spec, 'slides: []')
      await expect(saveDeckCover(run, dir, new ReviewStore(), {}, 'cli')).rejects.toThrow(/缺少或无法读取：原始输入.*请重新打开包含原始数据的版本，或重新运行生成流程后再保存。 草稿仍保留。/)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })

  it('recovers an uploaded input only when its file fingerprint matches the saved run', () => {
    const dir = mkdtempSync(join(tmpdir(), 'deck-recover-source-'))
    try {
      const sourceDir = join(dir, 'artifact')
      const uploads = join(dir, '.miao-viewer', 'inputs')
      const spec = join(sourceDir, 'spec.yaml')
      const input = join(uploads, 'uploaded.csv')
      const raw = 'value,label\n3,a\n'
      mkdirSync(sourceDir, { recursive: true }); mkdirSync(uploads, { recursive: true })
      writeFileSync(spec, 'slides:\n  - layout: cover\n    title: Deck\n')
      writeFileSync(input, raw)
      const run: ReviewRunSnapshot = { runId: 'recover', kind: 'deck', title: 'Deck', status: 'ready', startedAt: new Date().toISOString(), events: [], issues: [], artifact: { runId: 'recover', sequence: 0, timestamp: new Date().toISOString(), type: 'artifact.updated', kind: 'deck', primaryPath: join(sourceDir, 'old.html'), verified: false, deliveryStatus: 'needs_review', fingerprints: { specHash: createHash('sha256').update('slides:\n  - layout: cover\n    title: Deck\n').digest('hex'), dataFingerprint: createHash('sha256').update(raw).digest('hex') }, composition: { sourceSpecPath: spec, charts: [], insights: [], evidence: [] } } }
      expect(readDeckStageSource(run, dir, run.artifact.fingerprints.specHash).inputSource).toBe(input)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
})

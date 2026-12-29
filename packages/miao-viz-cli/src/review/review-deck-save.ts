import { extname } from 'node:path'
import * as YAML from 'yaml'
import type { DeckSpec } from '../deck-types'
import type { ReviewRunSnapshot } from './review-events'
import type { ReviewStore } from './review-store'
import { deckTextTargets } from './review-deck-text'
import { readDeckStageSource, stageDeckRevision } from './review-deck-stage'

/** Commit selected text as a validated child artifact without changing its parent. */
export async function saveDeckCover(run: ReviewRunSnapshot, root: string, store: ReviewStore, body: unknown, cliPath = process.argv[1], publicationId?: string) {
  const data = body as { specHash?: unknown; changes?: unknown }
  const sourceInfo = readDeckStageSource(run, root, data?.specHash)
  if (!Array.isArray(data.changes) || !data.changes.length || data.changes.length > 200) throw new Error('请选择需要保存的文字。')
  const doc = (extname(sourceInfo.source).toLowerCase() === '.json' ? JSON.parse(sourceInfo.raw) : YAML.parse(sourceInfo.raw)) as DeckSpec
  const targets = deckTextTargets(doc)
  const seen = new Set<string>()
  const slideIndexes: number[] = []
  for (const change of data.changes) {
    const target = targets.find(item => item.path === change?.path)
    if (!target || seen.has(target.path) || typeof change.value !== 'string' || change.value.length > 500 || !change.value.trim() || change.original !== target.title) throw new Error('文字目标无效、已过期或受证据保护，请刷新或通过 Agent 修改。')
    seen.add(target.path); slideIndexes.push(target.slideIndex)
    const slide = doc.slides[target.slideIndex]
    const bullet = /\.bullets\[(\d+)\]$/.exec(target.path)
    if (bullet) slide.bullets![Number(bullet[1])] = change.value
    else if (target.kind === 'slideTitle') slide.title = change.value
    else if (target.kind === 'slideSubtitle') slide.claim = change.value
    else if (target.kind === 'slideByline') slide.eyebrow = change.value
    else if (target.kind === 'slideAnnotation') slide.annotation = change.value
  }
  const result = await stageDeckRevision(run, store, sourceInfo, doc, slideIndexes, { publicationId }, cliPath)
  if (!('runId' in result)) throw new Error('正式版本未发布。')
  return result
}

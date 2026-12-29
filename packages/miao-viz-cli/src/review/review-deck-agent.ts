import { existsSync } from 'node:fs'
import { readSpec } from '../cli-utils'
import type { DeckSpec } from '../deck-types'
import { deckTextTargets } from './review-deck-text'
import { artifactSpecMap } from './review-p2'
import { saveDeckCover } from './review-deck-save'
import { textCandidateDigest, type ReviewConversationStore, type TextRevision } from './review-conversation'
import type { ReviewRunSnapshot } from './review-events'
import type { ReviewStore } from './review-store'
import { publishReportText, reportSources } from './review-report-stage'
import { reportTextTarget } from './review-report-text'

type TextTarget = { id: string; kind: string; path: string; title?: string; slideIndex?: number; directEdit?: boolean }
type TextMap = { specHash?: string; items: TextTarget[] }

/** Snapshot the only selected, server-approved non-evidence text target. */
export function textRevisionSnapshot(run: ReviewRunSnapshot, target: TextTarget): TextRevision {
  if (run.kind === 'report') {
    const { composition } = reportSources(run)
    const text = reportTextTarget(run, target)
    return { specHash: composition.sourceSpecHash!, ...text, slideIndex: 0, sourceSpecPath: composition.sourceSpecPath!, sourceInputPath: composition.sourceInputPath, sourceContextPath: composition.sourceContextPath, evidenceRefs: [], state: 'waiting' }
  }
  if (run.kind !== 'deck') throw new Error('此作品不支持文字候选。')
  const map = artifactSpecMap(run) as TextMap
  const found = map.items.find(item => item.id === target.id && item.kind === target.kind && item.path === target.path)
  if (!found?.directEdit || !map.specHash || typeof found.title !== 'string' || found.slideIndex === undefined) throw new Error('此文字未开放候选发布，可能关联证据或源 Spec 不可用。')
  const source = run.artifact?.composition
  if (!source?.sourceSpecPath) throw new Error('源 Spec 不可用。')
  const publishedHash = source.sourceSpecHash ?? run.artifact?.fingerprints?.specHash
  if (!publishedHash || publishedHash !== map.specHash) throw new Error('源 Spec 与正式版本的基准不一致或无法核对，请重新生成后重试。')
  return { specHash: map.specHash, path: found.path, original: found.title, slideIndex: found.slideIndex, sourceSpecPath: source.sourceSpecPath, ...(source.sourceInputPath ? { sourceInputPath: source.sourceInputPath } : {}), ...(source.sourceContextPath ? { sourceContextPath: source.sourceContextPath } : {}), evidenceRefs: [], state: 'waiting' }
}

/** Accept a candidate only for the still-current selected text snapshot. */
export function proposeTextRevision(id: unknown, value: unknown, explanation: unknown, store: ReviewStore, conversations: ReviewConversationStore) {
  if (typeof id !== 'string' || typeof value !== 'string' || typeof explanation !== 'string') throw new Error('Message ID, candidate and explanation are required.')
  const message = conversations.get(id), run = message && store.get(message.runId)
  if (!message?.textRevision || !run) throw new Error('文字修订请求不存在。')
  const current = textRevisionSnapshot(run, message.targets[0])
  if (current.specHash !== message.textRevision.specHash || current.path !== message.textRevision.path || current.original !== message.textRevision.original) throw new Error('基准 Spec 或目标已变化，请重新请求。')
  if (run.kind === 'report' && (/\$evidence:/.test(value) || (current.path.startsWith('insights[') && JSON.stringify(current.original.match(/\d+(?:\.\d+)?/g) ?? []) !== JSON.stringify(value.match(/\d+(?:\.\d+)?/g) ?? [])))) throw new Error('不能新增证据指令或改变洞察中的数字。')
  return conversations.proposeText(id, value, explanation)
}

/** Reconcile the publication commit if a Viewer restart interrupted message updates. */
export function reconcileTextRevision(id: string, store: ReviewStore, conversations: ReviewConversationStore) {
  const message = conversations.get(id), revision = message?.textRevision
  if (!message || !revision || revision.state !== 'generating') return message
  const child = store.get(`viewer-text-${message.id}`)
  if (child?.parentRunId === message.runId && child.artifact && ['ready', 'warning'].includes(child.status) && revision.candidate) {
    const source = child.artifact.composition?.sourceSpecPath
    try {
      const spec = source ? readSpec(source) : undefined
      const matches = child.kind === 'report' ? reportTextTarget(child, message.targets[0]).original === revision.candidate.value : Boolean(spec && deckTextTargets(spec as DeckSpec).some(target => target.path === revision.path && target.title === revision.candidate!.value))
      if (existsSync(child.artifact.primaryPath) && matches) return conversations.updateTextRevision(id, { ...revision, state: 'completed', childRunId: child.runId, error: undefined })
    } catch { /* An incomplete or mismatched child is not a published candidate. */ }
  }
  return message
}

/** Publish exactly the candidate the user confirmed, or retain it on failure. */
export async function confirmTextRevision(id: string, digest: string, store: ReviewStore, conversations: ReviewConversationStore, root: string, locks: Set<string>) {
  const message = reconcileTextRevision(id, store, conversations), revision = message?.textRevision
  if (!message || !revision?.candidate) throw new Error('文字候选不存在。')
  if (revision.candidate.digest !== digest || textCandidateDigest(message, revision.candidate.value, revision.candidate.explanation) !== digest) throw new Error('候选已变化，请重新核对并确认。')
  if (revision.state === 'completed') return message
  if (!['candidate', 'failed', 'generating'].includes(revision.state)) throw new Error('当前状态不能确认。')
  const run = store.get(message.runId)
  if (!run?.artifact) { conversations.updateTextRevision(id, { ...revision, state: 'failed', error: '基准版本不可用。' }); throw new Error('基准版本不可用。') }
  if (locks.has(run.runId)) throw new Error('该版本正在保存，请稍后重试。')
  const newer = store.list().find(item => item.parentRunId === run.runId && item.artifact && ['ready', 'warning'].includes(item.status))
  if (newer) { const error = `基准版本已产生新版本 ${newer.runId}，请比较后重新请求。`; conversations.updateTextRevision(id, { ...revision, state: 'failed', error }); throw new Error(error) }
  const target = message.targets[0]
  let current: TextRevision
  try { current = textRevisionSnapshot(run, target) } catch (error) { conversations.updateTextRevision(id, { ...revision, state: 'failed', error: error instanceof Error ? error.message : '目标不可用。' }); throw error }
  if (current.specHash !== revision.specHash || current.path !== revision.path || current.original !== revision.original) { const error = '基准 Spec 或目标已变化，请重新请求。'; conversations.updateTextRevision(id, { ...revision, state: 'failed', error }); throw new Error(error) }
  locks.add(run.runId)
  try {
    conversations.updateTextRevision(id, { ...revision, state: 'generating', error: undefined })
    const result = run.kind === 'report' ? await publishReportText(run, store, root, revision.path, revision.original, revision.candidate.value, `viewer-text-${id}`) : await saveDeckCover(run, root, store, { specHash: revision.specHash, changes: [{ path: revision.path, original: revision.original, value: revision.candidate.value }] }, process.argv[1], `viewer-text-${id}`)
    return conversations.updateTextRevision(id, { ...revision, state: 'completed', childRunId: result.runId, error: undefined })
  } catch (error) {
    const reconciled = reconcileTextRevision(id, store, conversations)
    if (reconciled?.textRevision?.state === 'completed') return reconciled
    conversations.updateTextRevision(id, { ...revision, state: 'failed', error: error instanceof Error ? error.message : '发布失败' })
    throw error
  } finally { locks.delete(run.runId) }
}

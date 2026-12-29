import { createHash } from 'node:crypto'
import { existsSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { readSpec } from '../cli-utils'
import type { DeckSpec } from '../deck-types'
import type { ReviewRunSnapshot } from './review-events'
import type { ReviewStore } from './review-store'
import type { ReviewConversationStore, ViewerMessage } from './review-conversation'
import { readDeckStageSource, stageDeckRevision } from './review-deck-stage'
import { applyChartOperation, chartRevisionSnapshot, verifyChartSources, type ChartOperation, type ChartSnapshot } from './review-deck-chart'
import { renderChartPreview } from './review-deck-chart-preview'
import { applyReportChartOperation, reportChartSnapshot } from './review-report-chart'
import { stageReportChart } from './review-report-chart-stage'
import type { AgentReportSpec } from '../types'

const hashFile = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex')
const previewLocks = new Set<string>()
function candidateDigest(message: ViewerMessage, operation: ChartOperation, explanation: string, previewHash: string, candidateSpecHash: string): string {
  const revision = message.chartRevision!
  return createHash('sha256').update(JSON.stringify({ id: message.id, parent: message.runId, specHash: revision.specHash, inputHash: revision.inputHash, contextHash: revision.contextHash, sourceOptions: revision.sourceOptions, path: revision.path, operation, explanation, previewHash, candidateSpecHash })).digest('hex')
}
function snapshotMatches(current: ChartSnapshot, base: ChartSnapshot): boolean {
  return current.specHash === base.specHash && current.path === base.path && current.chartId === base.chartId && current.inputHash === base.inputHash && current.contextHash === base.contextHash && JSON.stringify(current.sourceOptions) === JSON.stringify(base.sourceOptions)
}
function hasPublishedChild(store: ReviewStore, id: string): boolean { return store.list().some(run => run.parentRunId === id && run.artifact && ['ready', 'warning'].includes(run.status)) }

/** Prepare and validate a real, unpublished candidate and its selected-chart preview. */
export async function proposeChartRevision(id: unknown, rawOperation: unknown, explanation: unknown, store: ReviewStore, conversations: ReviewConversationStore, root: string) {
  if (typeof id !== 'string' || typeof explanation !== 'string' || !explanation.trim() || explanation.length > 2000) throw new Error('需要消息 ID 和修改说明。')
  const message = conversations.get(id), revision = message?.chartRevision, run = message && store.get(message.runId)
  if (!message || !revision || !run || message.status !== 'taken') throw new Error('请先领取图表修订请求。')
  if (!['waiting', 'failed', 'candidate', 'preparing'].includes(revision.state) || previewLocks.has(id)) throw new Error('图表候选正在处理或已确认。')
  if (hasPublishedChild(store, run.runId)) throw new Error('基准版本已有新版本，请重新请求。')
  const current = run.kind === 'report' ? reportChartSnapshot(run, message.targets[0]) : chartRevisionSnapshot(run, message.targets[0], root)
  if (!snapshotMatches(current, revision)) throw new Error('图表、数据或上下文已变化，请重新请求。')
  const source = run.kind === 'deck' ? readDeckStageSource(run, root, revision.specHash) : undefined
  const { doc, operation } = source ? applyChartOperation(source, revision, rawOperation) : applyReportChartOperation(run, revision, rawOperation)
  previewLocks.add(id)
  let candidateDirectory: string | undefined
  try {
    conversations.updateChartRevision(id, { ...revision, state: 'preparing', error: undefined })
    const verify = () => { if (source) verifyChartSources(source, revision); else reportChartSnapshot(run, message.targets[0]); if (hasPublishedChild(store, run.runId)) throw new Error('基准版本已有新版本，请重新请求。') }
    const staged = source ? await stageDeckRevision(run, store, source, doc as DeckSpec, [revision.slideIndex], { preview: true, verifySources: verify, verifyStaged: input => { if (!input || hashFile(input) !== revision.inputHash) throw new Error('暂存数据与基准不一致。') } }) : await stageReportChart(run, store, root, revision, doc as AgentReportSpec, { preview: true })
    if (!('previewPath' in staged) || !staged.previewPath) throw new Error('候选预览未生成。')
    candidateDirectory = dirname(staged.previewPath)
    const previewPath = join(candidateDirectory, 'chart-preview.png'), previewHash = source ? await renderChartPreview(staged.previewPath, previewPath, revision.slideIndex, revision.chartIndex) : hashFile(previewPath)
    verify()
    const digest = candidateDigest(message, operation, explanation.trim(), previewHash, staged.candidateSpecHash!)
    const updated = conversations.updateChartRevision(id, { ...revision, state: 'candidate', candidate: { operation, explanation: explanation.trim(), digest, previewPath, previewHash, specHash: staged.candidateSpecHash! }, error: undefined })
    candidateDirectory = undefined
    if (revision.candidate && revision.candidate.previewPath !== previewPath) {
      try { const base = realpathSync(join(resolve(root), '.miao-viewer')), old = realpathSync(revision.candidate.previewPath), rel = relative(base, old).split(sep).join('/'); if (/^[0-9a-f-]{36}\/chart-preview\.png$/i.test(rel)) rmSync(dirname(old), { recursive: true, force: true }) } catch { /* A stale preview is not needed for publication. */ }
    }
    return updated
  } catch (error) {
    conversations.updateChartRevision(id, { ...revision, state: 'failed', error: error instanceof Error ? error.message : '候选生成失败。' })
    throw error
  } finally { if (candidateDirectory) rmSync(candidateDirectory, { recursive: true, force: true }); previewLocks.delete(id) }
}

/** Serve only the preview attached to this exact persisted candidate. */
export function chartPreview(id: string, digest: string, conversations: ReviewConversationStore, root: string): Buffer {
  const candidate = conversations.get(id)?.chartRevision?.candidate
  if (!candidate || candidate.digest !== digest) throw new Error('候选预览不存在或已变化。')
  const base = realpathSync(join(resolve(root), '.miao-viewer')), path = realpathSync(candidate.previewPath), rel = relative(base, path).split(sep).join('/')
  if (!/^[0-9a-f-]{36}\/chart-preview\.png$/i.test(rel) || hashFile(path) !== candidate.previewHash) throw new Error('候选预览不可用或已变化。')
  return readFileSync(path)
}

export function reconcileChartRevision(id: string, store: ReviewStore, conversations: ReviewConversationStore) {
  const message = conversations.get(id), revision = message?.chartRevision
  if (message && revision?.state === 'preparing' && !previewLocks.has(id)) return conversations.updateChartRevision(id, { ...revision, state: revision.candidate ? 'candidate' : 'failed', error: revision.candidate ? undefined : '候选生成中断，可重新排队。' })
  if (!message || !revision || revision.state !== 'generating' || !revision.candidate) return message
  const child = store.get(`viewer-chart-${id}`)
  try {
    if (child?.parentRunId !== message.runId || !child.artifact || !['ready', 'warning'].includes(child.status) || !existsSync(child.artifact.primaryPath)) return message
    const spec = child.artifact.composition?.sourceSpecPath
    const chart = spec ? child.kind === 'report' ? (readSpec(spec) as AgentReportSpec).charts[revision.chartIndex] : (readSpec(spec) as DeckSpec).slides[revision.slideIndex]?.charts?.[revision.chartIndex] : undefined
    const op = revision.candidate.operation
    const matches = op.type === 'sort' ? chart?.data?.transform?.some(step => step.type === 'sort' && step.field === op.field && (step.order ?? 'desc') === op.order) : chart?.encoding?.[op.channel]?.field === op.field
    if (matches && spec && hashFile(spec) === revision.candidate.specHash) return conversations.updateChartRevision(id, { ...revision, state: 'completed', childRunId: child.runId, error: undefined })
  } catch { /* Keep incomplete and mismatched children pending. */ }
  return message
}

/** Bind confirmation to candidate contents and publish through the shared atomic service. */
export async function confirmChartRevision(id: string, digest: string, store: ReviewStore, conversations: ReviewConversationStore, root: string, locks: Set<string>) {
  const message = reconcileChartRevision(id, store, conversations), revision = message?.chartRevision, candidate = revision?.candidate
  if (!message || !revision || !candidate) throw new Error('图表候选不存在。')
  if (candidate.digest !== digest || candidateDigest(message, candidate.operation, candidate.explanation, candidate.previewHash, candidate.specHash) !== digest) throw new Error('候选已变化，请重新核对并确认。')
  if (revision.state === 'completed') return message
  if (!['candidate', 'failed', 'generating'].includes(revision.state) || previewLocks.has(id)) throw new Error('当前状态不能确认。')
  const run = store.get(message.runId)
  if (!run?.artifact) throw new Error('基准版本不可用。')
  if (locks.has(run.runId)) throw new Error('该版本正在保存，请稍后重试。')
  locks.add(run.runId)
  try {
    if (hasPublishedChild(store, run.runId)) throw new Error('基准版本已有新版本，请重新请求。')
    chartPreview(id, digest, conversations, root)
    const current = run.kind === 'report' ? reportChartSnapshot(run, message.targets[0]) : chartRevisionSnapshot(run, message.targets[0], root)
    if (!snapshotMatches(current, revision)) throw new Error('图表、数据或上下文已变化，请重新请求。')
    const source = run.kind === 'deck' ? readDeckStageSource(run, root, revision.specHash) : undefined, { doc } = source ? applyChartOperation(source, revision, candidate.operation) : applyReportChartOperation(run, revision, candidate.operation)
    conversations.updateChartRevision(id, { ...revision, state: 'generating', error: undefined })
    const result = source ? await stageDeckRevision(run, store, source, doc as DeckSpec, [revision.slideIndex], { publicationId: `viewer-chart-${id}`, expectedSpecHash: candidate.specHash, verifySources: () => verifyChartSources(source, revision), verifyStaged: input => { if (!input || hashFile(input) !== revision.inputHash) throw new Error('暂存数据与基准不一致。') } }) : await stageReportChart(run, store, root, revision, doc as AgentReportSpec, { publicationId: `viewer-chart-${id}`, expectedSpecHash: candidate.specHash })
    if (!('runId' in result) || !result.runId) throw new Error('正式版本未发布。')
    return conversations.updateChartRevision(id, { ...revision, state: 'completed', childRunId: result.runId, error: undefined })
  } catch (error) {
    const reconciled = reconcileChartRevision(id, store, conversations)
    if (reconciled?.chartRevision?.state === 'completed') return reconciled
    conversations.updateChartRevision(id, { ...revision, state: 'failed', error: error instanceof Error ? error.message : '发布失败。' })
    throw error
  } finally { locks.delete(run.runId) }
}

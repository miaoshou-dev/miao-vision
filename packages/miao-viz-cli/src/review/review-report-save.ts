import { createHash, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { ReviewRunSnapshot } from './review-events'
import type { ReviewStore } from './review-store'
import { publishReportText, reportSources } from './review-report-stage'
import { reportTextTarget } from './review-report-text'

export function titleSourceHash(run: ReviewRunSnapshot | undefined): string {
  if (!run) throw new Error('作品不存在。')
  const path = run.kind === 'report' && !run.artifact?.composition?.poster?.length ? reportSources(run).composition.sourceSpecPath : run.artifact?.composition?.sourceSpecPath
  if (!path) throw new Error('缺少源 Spec，请重新生成作品。')
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

/** Publish an ordinary title through the verified report pipeline. */
export async function saveReportTitle(run: ReviewRunSnapshot, store: ReviewStore, root: string, body: { title?: unknown; expectedTitle?: unknown; expectedSpecHash?: unknown }, locks: Set<string>) {
  const title = run.artifact?.composition?.title
  if (!title) throw new Error('标题不可用。')
  const target = reportTextTarget(run, { kind: 'title', ...title })
  if (typeof body?.title !== 'string' || !body.title.trim() || body.title.length > 500 || body.expectedTitle !== target.original || body.expectedSpecHash !== reportSources(run).composition.sourceSpecHash) throw new Error('标题或来源已变化，请刷新后重试。')
  if (locks.has(run.runId) || store.list().some(item => item.parentRunId === run.runId && item.artifact && ['ready', 'warning'].includes(item.status))) throw new Error('此版本已有新版本或正在保存，请刷新后重试。')
  locks.add(run.runId)
  try { return await publishReportText(run, store, root, target.path, target.original, body.title, `viewer-title-${randomUUID()}`) }
  finally { locks.delete(run.runId) }
}

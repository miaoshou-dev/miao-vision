import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { applyTaskChanges, projectTaskSource, taskCandidateDigest } from './review-project-task'
import { captureDeckPublication } from './review-deck-publication'
import { writeViewerSnapshot } from './review-snapshot'
import type { ReviewStore } from './review-store'
import type { ReviewConversationStore } from './review-conversation'

const exec = promisify(execFile)
const hash = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex')
const hasChild = (store: ReviewStore, id: string) => store.list().some(item => item.parentRunId === id && item.artifact && ['ready', 'warning'].includes(item.status))

export function reconcileTaskRevision(id: string, store: ReviewStore, conversations: ReviewConversationStore) {
  const message = conversations.get(id), revision = message?.taskRevision, candidate = revision?.candidate
  if (!message || !revision || !candidate || revision.state !== 'generating') return message
  const child = store.get(`viewer-task-${id}`)
  try {
    if (!child?.artifact || child.parentRunId !== message.runId || !['ready', 'warning'].includes(child.status)) return message
    const source = projectTaskSource(child, revision.taskId)
    if (source.c.sourceSpecHash === revision.specHash && source.c.sourceProjectConfigHash === revision.configHash && JSON.stringify(source.task) === JSON.stringify(candidate.after) && taskCandidateDigest(id, message.runId, revision, candidate.changes, candidate.after, candidate.explanation) === candidate.digest) return conversations.updateTaskRevision(id, { ...revision, state: 'completed', childRunId: child.runId, error: undefined })
  } catch { /* A missing or mismatched child is never considered published. */ }
  return message
}

export function proposeTaskRevision(id: unknown, changes: unknown, explanation: unknown, store: ReviewStore, conversations: ReviewConversationStore) {
  if (typeof id !== 'string' || typeof explanation !== 'string' || !explanation.trim() || explanation.length > 2000) throw new Error('需要请求 ID 和修改说明。')
  const message = conversations.get(id), revision = message?.taskRevision, run = message && store.get(message.runId)
  if (!message || !revision || !run || message.status !== 'taken' || !['waiting', 'candidate', 'failed'].includes(revision.state)) throw new Error('请先领取任务修订请求。')
  if (hasChild(store, run.runId)) throw new Error('基准版本已有新版本，请重新请求。')
  const applied = applyTaskChanges(run, revision, changes), note = explanation.trim()
  const digest = taskCandidateDigest(id, run.runId, revision, applied.changes, applied.after, note)
  return conversations.updateTaskRevision(id, { ...revision, state: 'candidate', candidate: { changes: applied.changes, after: applied.after, explanation: note, digest }, error: undefined })
}

/** Regenerate project evidence and verify the unchanged report Spec before atomic publication. */
export async function confirmTaskRevision(id: string, digest: string, store: ReviewStore, conversations: ReviewConversationStore, root: string, locks: Set<string>, cliPath = process.argv[1]) {
  const message = reconcileTaskRevision(id, store, conversations), revision = message?.taskRevision, candidate = revision?.candidate, run = message && store.get(message.runId)
  if (!message || !revision || !candidate || !run || !cliPath) throw new Error('任务候选或基准版本不可用。')
  if (candidate.digest !== digest || taskCandidateDigest(id, run.runId, revision, candidate.changes, candidate.after, candidate.explanation) !== digest) throw new Error('候选已变化，请重新核对。')
  if (revision.state === 'completed') return message
  if (!['candidate', 'failed', 'generating'].includes(revision.state) || locks.has(run.runId)) throw new Error('任务候选正在处理或无法确认。')
  locks.add(run.runId)
  let directory: string | undefined, published = false
  try {
    if (hasChild(store, run.runId)) throw new Error('基准版本已有新版本，请重新请求。')
    const applied = applyTaskChanges(run, revision, candidate.changes)
    if (JSON.stringify(applied.after) !== JSON.stringify(candidate.after)) throw new Error('候选与当前来源不一致。')
    conversations.updateTaskRevision(id, { ...revision, state: 'generating', error: undefined })
    directory = join(resolve(root), '.miao-viewer', randomUUID()); mkdirSync(directory, { recursive: true })
    const input = join(directory, 'input.json'), config = join(directory, 'project-config.json'), context = join(directory, 'context.json'), profile = join(directory, 'profile.json'), spec = join(directory, 'spec.yaml'), output = join(directory, 'artifact.html')
    writeFileSync(input, JSON.stringify(applied.rows)); copyFileSync(applied.c.sourceProjectConfigPath!, config); copyFileSync(applied.c.sourceSpecPath!, spec)
    const stagedInputHash = hash(input), stagedConfigHash = hash(config), stagedSpecHash = hash(spec)
    if (stagedConfigHash !== revision.configHash || stagedSpecHash !== revision.specHash) throw new Error('暂存来源与基准不一致。')
    const projectArgs = ['--project-config', config, '--period-start', applied.period.start, '--period-end', applied.period.end]
    const command = async (args: string[]) => {
      const native = /(?:\/\$bunfs\/|^B:\\~BUN\\)/.test(cliPath)
      try { const result = await exec(process.execPath, native ? args : [cliPath, ...args], { maxBuffer: 16 * 1024 * 1024, timeout: 120000 }); const parsed = JSON.parse(result.stdout); if (!parsed.ok) throw new Error(parsed.message || '生成失败。'); return parsed }
      catch (error) { const failure = error as { stdout?: string; message?: string }; try { const parsed = JSON.parse(failure.stdout || ''); if (parsed.message) throw new Error(parsed.message) } catch (cause) { if (cause instanceof Error && !(cause instanceof SyntaxError)) throw cause } throw new Error(failure.message || '生成失败。') }
    }
    await command(['data', 'analyze', input, '--intent', '项目周期报告', '--output', context, ...projectArgs])
    writeFileSync(profile, JSON.stringify(await command(['data', 'profile', input])))
    await command(['spec', 'validate', '--spec', spec, '--profile', profile, '--context', context, '--verify'])
    writeViewerSnapshot(directory, input, { config, start: applied.period.start, end: applied.period.end })
    const contextHash = hash(context), runId = `viewer-task-${id}`
    const child = await captureDeckPublication(runId, run, async url => { await command(['render', 'report', '--input', input, '--spec', spec, '--context', context, '--output', output, ...(applied.c.sourceOptions?.theme ? ['--theme', applied.c.sourceOptions.theme] : []), ...projectArgs, '--review-url', url, '--review-run-id', runId, '--review-parent-run-id', run.runId]) })
    if (!child.artifact || child.artifact.primaryPath !== output) throw new Error('报告生成失败，未发布。')
    store.commitChild(child, run.runId, () => { applied.verify(); if (hash(input) !== stagedInputHash || hash(config) !== stagedConfigHash || hash(spec) !== stagedSpecHash || hash(context) !== contextHash) throw new Error('暂存来源在生成期间变化。') })
    published = true
    return conversations.updateTaskRevision(id, { ...revision, state: 'completed', childRunId: runId, error: undefined })
  } catch (error) {
    const reconciled = reconcileTaskRevision(id, store, conversations)
    if (reconciled?.taskRevision?.state === 'completed') return reconciled
    conversations.updateTaskRevision(id, { ...revision, state: 'failed', error: error instanceof Error ? error.message : '发布失败。' })
    throw error
  } finally { if (directory && !published) rmSync(directory, { recursive: true, force: true }); locks.delete(run.runId) }
}

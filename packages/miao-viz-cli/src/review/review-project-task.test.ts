import { createHash } from 'node:crypto'
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { describe, expect, it } from 'vitest'
import { taskRevisionSnapshot, applyTaskChanges, taskCandidateDigest } from './review-project-task'
import { ReviewConversationStore } from './review-conversation'
import { ReviewStore } from './review-store'
import { confirmTaskRevision, proposeTaskRevision } from './review-project-task-agent'
import type { ReviewRunSnapshot } from './review-events'

const hash = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex')
describe('project task candidate boundaries', () => {
  it('binds changes to one task and verified sources and keeps cancelled candidates unpublished', () => {
    const dir = mkdtempSync(join(tmpdir(), 'task-revision-'))
    try {
      const input = join(dir, 'input.csv'), config = join(dir, 'project-config.json'), spec = join(dir, 'spec.yaml'), context = join(dir, 'context.json')
      copyFileSync(resolve('test_data/project_reports/normal-1.csv'), input); copyFileSync(resolve('test_data/project_reports/config.json'), config); writeFileSync(spec, 'title: Project\ncharts: []\n'); writeFileSync(context, '{}')
      const run = { runId: 'parent', kind: 'report', artifact: { primaryPath: join(dir, 'report.html'), composition: { sourceSpecPath: spec, sourceSpecHash: hash(spec), sourceInputPath: input, sourceInputHash: hash(input), sourceContextPath: context, sourceContextHash: hash(context), sourceProjectConfigPath: config, sourceProjectConfigHash: hash(config), sourceProjectPeriod: { start: '2026-10-01', end: '2026-10-07' }, sourceOptions: {}, charts: [], insights: [], evidence: [] } } } as ReviewRunSnapshot
      const revision = taskRevisionSnapshot(run, 'T2'), result = applyTaskChanges(run, revision, { owner: '王' })
      expect(result.after.owner).toBe('王'); expect(result.snapshot.tasks[0].owner).toBe('林')
      expect(() => applyTaskChanges(run, revision, { task_id: 'T3' })).toThrow()
      expect(() => applyTaskChanges(run, revision, { status: 'unknown' })).toThrow(/状态/)
      const chat = new ReviewConversationStore(join(dir, 'chat.json')), target = { id: 'T2', kind: 'projectTask', path: 'tasks/T2' }
      const message = chat.send('parent', '修改负责人', [target], undefined, undefined, undefined, undefined, revision)
      chat.take(message.id)
      const digest = taskCandidateDigest(message.id, 'parent', revision, result.changes, result.after, '更新负责人')
      chat.updateTaskRevision(message.id, { ...revision, state: 'candidate', candidate: { changes: result.changes, after: result.after, explanation: '更新负责人', digest } })
      expect(() => chat.cancelRevision(message.id, '0'.repeat(64))).toThrow(/候选已变化/)
      expect(chat.cancelRevision(message.id, digest).taskRevision?.state).toBe('cancelled')
      expect(new ReviewConversationStore(join(dir, 'chat.json')).get(message.id)?.taskRevision?.state).toBe('cancelled')
      writeFileSync(input, 'changed')
      expect(() => applyTaskChanges(run, revision, { owner: '王' })).toThrow(/来源已变化/)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
  it('preserves a confirmed task candidate when report generation fails', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'task-publish-failure-'))
    try {
      const input = join(dir, 'input.csv'), config = join(dir, 'project-config.json'), spec = join(dir, 'spec.yaml'), context = join(dir, 'context.json')
      copyFileSync(resolve('test_data/project_reports/normal-1.csv'), input); copyFileSync(resolve('test_data/project_reports/config.json'), config); writeFileSync(spec, 'title: Project\ncharts: []\n'); writeFileSync(context, '{}')
      const store = new ReviewStore(); store.create({ runId: 'parent', kind: 'report', title: 'Project' })
      store.publish({ type: 'artifact.updated', runId: 'parent', sequence: 0, timestamp: new Date().toISOString(), kind: 'report', primaryPath: join(dir, 'report.html'), verified: true, deliveryStatus: 'ready', composition: { sourceSpecPath: spec, sourceSpecHash: hash(spec), sourceInputPath: input, sourceInputHash: hash(input), sourceContextPath: context, sourceContextHash: hash(context), sourceProjectConfigPath: config, sourceProjectConfigHash: hash(config), sourceProjectPeriod: { start: '2026-10-01', end: '2026-10-07' }, sourceOptions: {}, charts: [], insights: [], evidence: [] } })
      const run = store.get('parent')!, revision = taskRevisionSnapshot(run, 'T2'), chat = new ReviewConversationStore(join(dir, 'chat.json'))
      const message = chat.send('parent', '改负责人', [{ id: 'T2', kind: 'projectTask', path: 'tasks/T2' }], undefined, undefined, undefined, undefined, revision)
      chat.take(message.id)
      const proposed = proposeTaskRevision(message.id, { owner: '王' }, '更新负责人', store, chat)
      await expect(confirmTaskRevision(message.id, proposed.taskRevision!.candidate!.digest, store, chat, dir, new Set(), join(dir, 'missing-cli'))).rejects.toThrow()
      expect(chat.get(message.id)?.taskRevision).toMatchObject({ state: 'failed', candidate: { after: { owner: '王' } } })
      expect(store.list()).toHaveLength(1)
      expect(readFileSync(input, 'utf8')).toContain('视觉设计,in_progress')
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
})

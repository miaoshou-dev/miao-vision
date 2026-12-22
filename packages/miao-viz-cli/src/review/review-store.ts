import { EventEmitter } from 'node:events'
import { existsSync, readFileSync } from 'node:fs'
import { writeReviewData } from './review-atomic'
import { reviewEventSchema, type ReviewEvent, type ReviewRunSnapshot, type ReviewRunStatus, now, createRunSnapshot } from './review-events'
import { summarizeRunHistory, type ReviewHistoryItem } from './review-history'
import type { RevisionPlan, RevisionRequest } from './review-revision'

export interface StoredRevision { request: RevisionRequest, plan: RevisionPlan }

export class ReviewStore {
  private readonly runs = new Map<string, ReviewRunSnapshot>()
  private readonly revisions = new Map<string, StoredRevision>()
  private readonly emitter = new EventEmitter()
  private readonly maxRuns: number
  private readonly persistencePath?: string

  constructor(maxRuns = 20, persistencePath?: string) {
    this.maxRuns = maxRuns
    this.persistencePath = persistencePath
    this.emitter.setMaxListeners(100)
    this.restore()
  }

  create(input: Pick<ReviewRunSnapshot, 'runId' | 'kind' | 'title' | 'parentRunId'>): ReviewRunSnapshot {
    return this.withPersistence(() => {
      const run = createRunSnapshot(input)
      this.runs.set(run.runId, run)
      this.trim()
      return this.snapshot(run.runId)!
    })
  }

  get(runId: string): ReviewRunSnapshot | undefined {
    return this.snapshot(runId)
  }

  list(): ReviewRunSnapshot[] {
    return [...this.runs.values()].map(run => this.snapshot(run.runId)!).reverse()
  }

  history(): ReviewHistoryItem[] {
    return this.list().map(summarizeRunHistory)
  }

  saveRevision(request: RevisionRequest, plan: RevisionPlan): StoredRevision {
    return this.withPersistence(() => {
      const revision = { request: structuredClone(request), plan: structuredClone(plan) }
      this.revisions.set(request.revisionId, revision)
      return structuredClone(revision)
    })
  }

  revision(revisionId: string): StoredRevision | undefined {
    const revision = this.revisions.get(revisionId)
    return revision ? structuredClone(revision) : undefined
  }

  updateRevision(revisionId: string, plan: RevisionPlan): StoredRevision | undefined {
    const revision = this.revisions.get(revisionId)
    if (!revision) return undefined
    return this.withPersistence(() => {
      revision.plan = structuredClone(plan)
      return structuredClone(revision)
    })
  }

  publish(event: ReviewEvent): void {
    const parsed = reviewEventSchema.parse(event)
    this.withPersistence(() => {
    const run = this.runs.get(parsed.runId)
    if (!run) throw new Error(`Unknown review run: ${parsed.runId}`)
    const lastSequence = run.events.at(-1)?.sequence ?? -1
    if (parsed.sequence <= lastSequence) throw new Error(`Review event sequence must increase for ${parsed.runId}`)
    run.events.push(parsed)
    if (parsed.type === 'run.stage') {
      run.currentStage = parsed.stage
      run.status = parsed.status === 'failed' ? 'failed' : parsed.status === 'completed' ? 'running' : 'running'
    } else if (parsed.type === 'artifact.updated') {
      run.artifact = parsed
    } else if (parsed.type === 'run.issue') {
      run.issues.push(parsed)
      if (parsed.severity === 'error') run.status = 'failed'
      else if (run.status !== 'failed') run.status = 'warning'
    } else if (parsed.type === 'run.completed') {
      run.status = parsed.status
      run.finishedAt = parsed.timestamp
    }
    })
    this.emitter.emit(parsed.runId, parsed)
  }

  on(runId: string, listener: (event: ReviewEvent) => void): () => void {
    this.emitter.on(runId, listener)
    return () => this.emitter.off(runId, listener)
  }

  status(runId: string, status: ReviewRunStatus): void {
    this.withPersistence(() => {
      const run = this.runs.get(runId)
      if (!run) throw new Error(`Unknown review run: ${runId}`)
      run.status = status
    })
  }

  private snapshot(runId: string): ReviewRunSnapshot | undefined {
    const run = this.runs.get(runId)
    return run ? structuredClone(run) : undefined
  }

  private trim(): void {
    while (this.runs.size > this.maxRuns) {
      const first = this.runs.keys().next().value
      if (first) this.runs.delete(first)
    }
  }

  private restore(): void {
    if (!this.persistencePath || !existsSync(this.persistencePath)) return
    try {
      const raw = JSON.parse(readFileSync(this.persistencePath, 'utf8')) as ReviewRunSnapshot[] | { runs?: ReviewRunSnapshot[], revisions?: StoredRevision[] }
      if (!raw || typeof raw !== 'object' || (!Array.isArray(raw) && (!Array.isArray(raw.runs) || (raw.revisions !== undefined && !Array.isArray(raw.revisions))))) throw new Error('Invalid review history.')
      const stored = Array.isArray(raw) ? raw : raw.runs!
      for (const run of stored) {
        if (!run || typeof run.runId !== 'string' || !['report', 'deck', 'article'].includes(run.kind) || !Array.isArray(run.events) || run.events.some(event => !reviewEventSchema.safeParse(event).success)) throw new Error('Invalid review run.')
      }
      for (const run of stored.slice(-this.maxRuns)) this.runs.set(run.runId, run)
      if (!Array.isArray(raw)) for (const revision of raw.revisions ?? []) {
        if (!revision?.request?.revisionId || revision?.plan?.revisionId !== revision.request.revisionId) throw new Error('Invalid review revision.')
        this.revisions.set(revision.request.revisionId, revision)
      }
    } catch (error) { throw new Error(`Invalid Viewer run history: ${this.persistencePath}. Preserve this file and inspect ${this.persistencePath}.bak before recovery.`, { cause: error }) }
  }

  private withPersistence<T>(change: () => T): T {
    const oldRuns = structuredClone(this.runs), oldRevisions = structuredClone(this.revisions)
    try {
      const result = change()
      if (this.persistencePath) writeReviewData(this.persistencePath, JSON.stringify({ runs: [...this.runs.values()], revisions: [...this.revisions.values()] }))
      return result
    } catch (error) {
      this.runs.clear(); for (const [id, run] of oldRuns) this.runs.set(id, run)
      this.revisions.clear(); for (const [id, revision] of oldRevisions) this.revisions.set(id, revision)
      throw error
    }
  }

}

export function stageEvent(runId: string, sequence: number, stage: Extract<ReviewEvent, { type: 'run.stage' }>['stage'], status: Extract<ReviewEvent, { type: 'run.stage' }>['status'], message?: string, code?: string): ReviewEvent {
  return { type: 'run.stage', runId, sequence, timestamp: now(), stage, status, ...(message ? { message } : {}), ...(code ? { code } : {}) }
}

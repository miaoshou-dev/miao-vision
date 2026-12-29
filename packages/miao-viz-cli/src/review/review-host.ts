import { existsSync, readFileSync } from 'node:fs'
import { writeReviewData } from './review-atomic'

/** Durable artifact ownership; liveness is deliberately process-local and expires. */
export class ReviewHostBindings {
  private bindings: Record<string, string | null> = {}
  private sessions = new Map<string, number>()
  constructor(private readonly path: string) {
    try {
      if (!existsSync(path)) return
      const value: unknown = JSON.parse(readFileSync(path, 'utf8'))
      if (!value || typeof value !== 'object' || Array.isArray(value) || Object.entries(value).some(([key, id]) => !key || id !== null && typeof id !== 'string')) throw new Error('Invalid session bindings.')
      this.bindings = value as Record<string, string | null>
    } catch (error) { throw new Error(`Invalid Viewer session bindings: ${path}. Preserve this file and inspect ${path}.bak before recovery.`, { cause: error }) }
  }
  heartbeat(session: string): void { this.sessions.set(session, Date.now()) }
  online(session: string): boolean { return Date.now() - (this.sessions.get(session) ?? 0) < 10000 }
  owner(runId: string, parentOf?: (id: string) => string | undefined): string | undefined {
    const seen = new Set<string>()
    let id: string | undefined = runId
    while (id && !seen.has(id)) {
      seen.add(id)
      if (Object.prototype.hasOwnProperty.call(this.bindings, id)) return this.bindings[id] ?? undefined
      id = parentOf?.(id)
    }
    return undefined
  }
  active(): string[] { return [...this.sessions.keys()].filter(session => this.online(session)) }
  bind(runId: string, session: string): void {
    if (!this.online(session)) throw new Error('Pi session is offline.')
    const owner = this.owner(runId)
    if (owner && owner !== session) throw new Error('This artifact is already bound to another session.')
    this.save({ ...this.bindings, [runId]: session })
  }
  unbind(runId: string): void {
    const next = { ...this.bindings }
    next[runId] = null
    this.save(next)
  }
  private save(next: Record<string, string | null>): void {
    writeReviewData(this.path, JSON.stringify(next))
    this.bindings = next
  }
}

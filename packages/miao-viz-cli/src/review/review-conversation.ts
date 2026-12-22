import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { writeReviewData } from './review-atomic'

export interface ViewerMessage {
  id: string
  runId: string
  text: string
  targets: Array<{ id: string; kind: string; path: string; title?: string }>
  status: 'waiting' | 'taken' | 'replied' | 'failed'
  createdAt: string
  attempt?: number
  reply?: string
  repliedAt?: string
  error?: string
  failedAt?: string
}

export class ReviewConversationStore {
  private messages: ViewerMessage[] = []
  constructor(private readonly path: string) {
    try {
      if (existsSync(path)) {
        const data: unknown = JSON.parse(readFileSync(path, 'utf8'))
        if (!Array.isArray(data) || data.some(item => !item || typeof item.id !== 'string' || typeof item.runId !== 'string' || typeof item.text !== 'string' || !['waiting', 'taken', 'replied', 'failed'].includes(item.status) || !Array.isArray(item.targets))) throw new Error('Invalid conversation history.')
        this.messages = data as ViewerMessage[]
      }
    } catch (error) { throw new Error(`Invalid Viewer conversation history: ${path}. Preserve this file and inspect ${path}.bak before recovery.`, { cause: error }) }
  }
  list(runId?: string): ViewerMessage[] { return structuredClone(runId ? this.messages.filter(item => item.runId === runId) : this.messages) }
  send(runId: string, text: string, targets: ViewerMessage['targets'], requestId?: string): ViewerMessage {
    if (requestId) {
      const existing = this.messages.find(item => item.id === requestId)
      if (existing) {
        if (existing.runId !== runId || existing.text !== text || JSON.stringify(existing.targets) !== JSON.stringify(targets)) throw new Error('Request ID already belongs to different content.')
        return structuredClone(existing)
      }
    }
    const message: ViewerMessage = { id: requestId ?? randomUUID(), runId, text, targets, status: 'waiting', createdAt: new Date().toISOString() }
    this.commit([...this.messages, message])
    return structuredClone(message)
  }
  take(id?: string, allowed?: (message: ViewerMessage) => boolean): ViewerMessage | undefined {
    const message = this.messages.find(item => item.status === 'waiting' && (!id || item.id === id) && (!allowed || allowed(item)))
    if (!message) return undefined
    const taken = { ...message, status: 'taken' as const }
    this.commit(this.messages.map(item => item.id === message.id ? taken : item))
    return structuredClone(taken)
  }
  reply(id: string, reply: string): ViewerMessage {
    const message = this.messages.find(item => item.id === id)
    if (!message) throw new Error('Message not found.')
    if (message.status !== 'taken') throw new Error('Message must be received before replying.')
    const answered = { ...message, reply, repliedAt: new Date().toISOString(), status: 'replied' as const }
    this.commit(this.messages.map(item => item.id === message.id ? answered : item))
    return structuredClone(answered)
  }
  fail(id: string, error: string): ViewerMessage {
    const message = this.messages.find(item => item.id === id)
    if (!message) throw new Error('Message not found.')
    if (message.status !== 'taken') throw new Error('Message must be received before reporting failure.')
    const failed = { ...message, status: 'failed' as const, error, failedAt: new Date().toISOString() }
    this.commit(this.messages.map(item => item.id === id ? failed : item))
    return structuredClone(failed)
  }
  renotify(id: string, runId: string): ViewerMessage {
    const message = this.messages.find(item => item.id === id && item.runId === runId)
    if (!message) throw new Error('Message not found.')
    if (message.status !== 'waiting') throw new Error('Only waiting messages can be notified again.')
    const waiting = { ...message, attempt: (message.attempt ?? 0) + 1 }
    this.commit(this.messages.map(item => item.id === id ? waiting : item))
    return structuredClone(waiting)
  }
  requeue(id: string, runId: string): ViewerMessage {
    const message = this.messages.find(item => item.id === id && item.runId === runId)
    if (!message) throw new Error('Message not found.')
    if (message.status !== 'taken' && message.status !== 'failed') throw new Error('Only received or failed messages can be requeued.')
    const { error: _error, failedAt: _failedAt, ...previous } = message
    const waiting = { ...previous, status: 'waiting' as const, attempt: (message.attempt ?? 0) + 1 }
    this.commit(this.messages.map(item => item.id === id ? waiting : item))
    return structuredClone(waiting)
  }
  private commit(next: ViewerMessage[]): void {
    writeReviewData(this.path, JSON.stringify(next))
    this.messages = next
  }
}

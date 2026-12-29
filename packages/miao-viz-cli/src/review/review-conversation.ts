import { whiteboardContextSchema, type WhiteboardContext } from './review-whiteboard-context'
import type { ChartSnapshot } from './review-deck-chart'
import type { TaskRevision } from './review-project-task'
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { writeReviewData } from './review-atomic'

export interface TextRevision {
  specHash: string
  path: string
  original: string
  slideIndex: number
  sourceSpecPath: string
  sourceInputPath?: string
  sourceContextPath?: string
  evidenceRefs: string[]
  state: 'waiting' | 'candidate' | 'generating' | 'completed' | 'failed' | 'cancelled'
  candidate?: { value: string; explanation: string; digest: string }
  childRunId?: string
  error?: string
}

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
  textRevision?: TextRevision
  chartRevision?: ChartSnapshot
  taskRevision?: TaskRevision
  whiteboardContext?: WhiteboardContext
}

export class ReviewConversationStore {
  private messages: ViewerMessage[] = []
  constructor(private readonly path: string) {
    try {
      if (existsSync(path)) {
        const data: unknown = JSON.parse(readFileSync(path, 'utf8'))
        if (!Array.isArray(data) || data.some(item => !item || typeof item.id !== 'string' || typeof item.runId !== 'string' || typeof item.text !== 'string' || !['waiting', 'taken', 'replied', 'failed'].includes(item.status) || !Array.isArray(item.targets) || !validTextRevision(item.textRevision) || !validChartRevision(item.chartRevision) || !validTaskRevision(item.taskRevision) || (item.whiteboardContext !== undefined && !whiteboardContextSchema.safeParse(item.whiteboardContext).success))) throw new Error('Invalid conversation history.')
        this.messages = data as ViewerMessage[]
      }
    } catch (error) { throw new Error(`Invalid Viewer conversation history: ${path}. Preserve this file and inspect ${path}.bak before recovery.`, { cause: error }) }
  }
  list(runId?: string): ViewerMessage[] { return structuredClone(runId ? this.messages.filter(item => item.runId === runId || item.textRevision?.childRunId === runId || item.chartRevision?.childRunId === runId || item.taskRevision?.childRunId === runId) : this.messages) }
  send(runId: string, text: string, targets: ViewerMessage['targets'], requestId?: string, textRevision?: TextRevision, chartRevision?: ChartSnapshot, whiteboardContext?: WhiteboardContext, taskRevision?: TaskRevision): ViewerMessage {
    if (requestId) {
      const existing = this.messages.find(item => item.id === requestId)
      if (existing) {
        if (existing.runId !== runId || existing.text !== text || JSON.stringify(existing.targets) !== JSON.stringify(targets) || (Boolean(existing.textRevision) !== Boolean(textRevision)) || (Boolean(existing.chartRevision) !== Boolean(chartRevision)) || existing.taskRevision?.taskId !== taskRevision?.taskId || JSON.stringify(existing.whiteboardContext) !== JSON.stringify(whiteboardContext)) throw new Error('Request ID already belongs to different content.')
        return structuredClone(existing)
      }
    }
    const message: ViewerMessage = { id: requestId ?? randomUUID(), runId, text, targets, status: 'waiting', createdAt: new Date().toISOString(), ...(textRevision ? { textRevision } : {}), ...(chartRevision ? { chartRevision } : {}), ...(taskRevision ? { taskRevision } : {}), ...(whiteboardContext ? { whiteboardContext: whiteboardContextSchema.parse(whiteboardContext) } : {}) }
    this.commit([...this.messages, message])
    return structuredClone(message)
  }
  get(id: string): ViewerMessage | undefined { return this.list().find(item => item.id === id) }
  proposeText(id: string, value: string, explanation: string): ViewerMessage {
    const message = this.get(id), revision = message?.textRevision
    if (!message || !revision || message.status !== 'taken') throw new Error('请先领取文字修订请求。')
    if (!['waiting', 'candidate', 'failed'].includes(revision.state)) throw new Error('当前状态不允许修改候选。')
    if (!value.trim() || value.length > 500 || !explanation.trim() || explanation.length > 2000 || value === revision.original) throw new Error('候选文字或修改说明无效。')
    const digest = textCandidateDigest(message, value, explanation)
    return this.updateTextRevision(id, { ...revision, state: 'candidate', candidate: { value, explanation, digest }, error: undefined })
  }
  updateTextRevision(id: string, textRevision: TextRevision): ViewerMessage {
    const message = this.messages.find(item => item.id === id)
    if (!message?.textRevision) throw new Error('文字修订请求不存在。')
    const updated = { ...message, textRevision }
    this.commit(this.messages.map(item => item.id === id ? updated : item))
    return structuredClone(updated)
  }
  updateChartRevision(id: string, chartRevision: ChartSnapshot): ViewerMessage {
    const message = this.messages.find(item => item.id === id)
    if (!message?.chartRevision) throw new Error('图表修订请求不存在。')
    const updated = { ...message, chartRevision }
    this.commit(this.messages.map(item => item.id === id ? updated : item))
    return structuredClone(updated)
  }
  updateTaskRevision(id: string, taskRevision: TaskRevision): ViewerMessage {
    const message = this.messages.find(item => item.id === id)
    if (!message?.taskRevision) throw new Error('任务修订请求不存在。')
    const updated = { ...message, taskRevision }
    this.commit(this.messages.map(item => item.id === id ? updated : item))
    return structuredClone(updated)
  }
  cancelRevision(id: string, digest: string): ViewerMessage {
    const message = this.get(id), revision = message?.taskRevision ?? message?.chartRevision ?? message?.textRevision
    if (!message || !revision?.candidate || revision.candidate.digest !== digest || !['candidate', 'failed'].includes(revision.state)) throw new Error('候选已变化或正在发布，无法取消。')
    if (message.taskRevision) return this.updateTaskRevision(id, { ...message.taskRevision, state: 'cancelled', error: undefined })
    if (message.chartRevision) return this.updateChartRevision(id, { ...message.chartRevision, state: 'cancelled', error: undefined })
    return this.updateTextRevision(id, { ...message.textRevision!, state: 'cancelled', error: undefined })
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
    if (message.chartRevision && message.chartRevision.state !== 'waiting' && !(message.chartRevision.state === 'failed' && !message.chartRevision.candidate)) throw new Error('A chart candidate or published revision cannot be requeued.')
    if (message.textRevision && message.textRevision.state !== 'waiting') throw new Error('A candidate or published revision cannot be requeued.')
    if (message.taskRevision && message.taskRevision.state !== 'waiting') throw new Error('A task candidate or published revision cannot be requeued.')
    const { error: _error, failedAt: _failedAt, ...previous } = message
    const waiting = { ...previous, ...(message.chartRevision && message.chartRevision.state === 'failed' ? { chartRevision: { ...message.chartRevision, state: 'waiting' as const, error: undefined } } : {}), status: 'waiting' as const, attempt: (message.attempt ?? 0) + 1 }
    this.commit(this.messages.map(item => item.id === id ? waiting : item))
    return structuredClone(waiting)
  }
  private commit(next: ViewerMessage[]): void {
    writeReviewData(this.path, JSON.stringify(next))
    this.messages = next
  }
}

export function textCandidateDigest(message: ViewerMessage, value: string, explanation: string): string {
  const revision = message.textRevision!
  return createHash('sha256').update(JSON.stringify({ id: message.id, parent: message.runId, specHash: revision.specHash, path: revision.path, original: revision.original, value, explanation })).digest('hex')
}

function validTextRevision(value: unknown): boolean {
  if (value === undefined) return true
  if (!value || typeof value !== 'object') return false
  const item = value as TextRevision
  if (!/^[a-f0-9]{64}$/.test(item.specHash) || typeof item.path !== 'string' || typeof item.original !== 'string' || !Number.isInteger(item.slideIndex) || item.slideIndex < 0 || typeof item.sourceSpecPath !== 'string' || !Array.isArray(item.evidenceRefs) || !item.evidenceRefs.every(ref => typeof ref === 'string') || !['waiting', 'candidate', 'generating', 'completed', 'failed', 'cancelled'].includes(item.state)) return false
  if (item.candidate && (typeof item.candidate.value !== 'string' || typeof item.candidate.explanation !== 'string' || !/^[a-f0-9]{64}$/.test(item.candidate.digest))) return false
  return !['candidate', 'generating', 'completed'].includes(item.state) || Boolean(item.candidate)
}
function validTaskRevision(value: unknown): boolean {
  if (value === undefined) return true
  if (!value || typeof value !== 'object') return false
  const item = value as TaskRevision
  return typeof item.taskId === 'string' && Boolean(item.original && item.original.task_id === item.taskId) && [item.specHash, item.inputHash, item.contextHash, item.configHash].every(hash => /^[a-f0-9]{64}$/.test(hash)) && ['waiting', 'candidate', 'generating', 'completed', 'failed', 'cancelled'].includes(item.state) && (!['candidate', 'generating', 'completed', 'cancelled'].includes(item.state) || Boolean(item.candidate && /^[a-f0-9]{64}$/.test(item.candidate.digest)))
}

function validChartRevision(value: unknown): boolean {
  if (value === undefined) return true
  if (!value || typeof value !== 'object') return false
  const item = value as ChartSnapshot
  if (!/^[a-f0-9]{64}$/.test(item.specHash) || !/^[a-f0-9]{64}$/.test(item.inputHash) || typeof item.path !== 'string' || typeof item.sourceSpecPath !== 'string' || typeof item.sourceInputPath !== 'string' || !item.sourceOptions || typeof item.sourceOptions !== 'object' || !Number.isInteger(item.slideIndex) || !Number.isInteger(item.chartIndex) || !Array.isArray(item.sortFields) || !Array.isArray(item.encodingFields) || !Array.isArray(item.channels) || !['waiting', 'preparing', 'candidate', 'generating', 'completed', 'failed', 'cancelled'].includes(item.state)) return false
  if (item.candidate && (typeof item.candidate.previewPath !== 'string' || !/^[a-f0-9]{64}$/.test(item.candidate.previewHash) || !/^[a-f0-9]{64}$/.test(item.candidate.specHash) || !/^[a-f0-9]{64}$/.test(item.candidate.digest) || typeof item.candidate.explanation !== 'string')) return false
  if (item.candidate) { const op = item.candidate.operation; if (!op || typeof op.field !== 'string' || (op.type === 'sort' ? !['asc', 'desc'].includes(op.order) : op.type === 'encoding' ? !['x', 'y', 'label', 'value', 'color', 'size'].includes(op.channel) : true)) return false }
  return !['candidate', 'generating', 'completed'].includes(item.state) || Boolean(item.candidate)
}

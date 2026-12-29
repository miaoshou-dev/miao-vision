import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { WhiteboardComments } from './review-whiteboard-comments'
import { WhiteboardAssets } from './review-whiteboard-assets'
import { writeReviewData } from './review-atomic'
import { MAX_WHITEBOARD_BYTES, createWhiteboardDocument, migrateProjectWhiteboardDraft, migrateWhiteboardDocument, whiteboardDocumentSchema, whiteboardRevision, type WhiteboardDocument, type WhiteboardTemplate } from './review-whiteboard-model'

interface BoardVersion { id: string; createdAt: string; note: string; revision: string; document: WhiteboardDocument }
interface BoardRecord { document: WhiteboardDocument; revision: string; versions: BoardVersion[] }
type BoardIndex = Record<string, BoardRecord>
const MAX_HISTORY_BYTES = 64 * 1024 * 1024
const MAX_BOARDS = 500

export class WhiteboardConflictError extends Error {
  constructor(readonly currentRevision: string) { super('Whiteboard changed since this editing session started. Reload or recover your local copy before saving.') }
}

export class ReviewWhiteboardStore {
  private boards: BoardIndex
  readonly assets: WhiteboardAssets
  private commentStore?: WhiteboardComments
  get comments() { return this.commentStore ??= new WhiteboardComments(join(this.directory, 'whiteboard-comments.json')) }
  constructor(private readonly directory: string) {
    this.assets = new WhiteboardAssets(join(directory, 'whiteboard-assets'))
    const path = this.path()
    if (!existsSync(path)) this.boards = {}
    else {
      try {
        const raw: unknown = JSON.parse(readFileSync(path, 'utf8'))
        this.boards = this.validateIndex(raw)
      } catch (error) {
        throw new Error(`Whiteboard library is unreadable. The original was preserved at ${path}; no data was changed. ${error instanceof Error ? error.message : ''}`, { cause: error })
      }
    }
  }
  list() { return Object.values(this.boards).map(({ document, revision, versions }) => ({ id: document.id, title: document.title, template: document.template, createdAt: document.createdAt, updatedAt: document.updatedAt, revision, versionCount: versions.length })).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) }
  get(id: string) { return this.boards[id] }
  create(title: string, template: WhiteboardTemplate) {
    if (Object.keys(this.boards).length >= MAX_BOARDS) throw new Error('Whiteboard library is full.')
    const document = createWhiteboardDocument(title, template), revision = whiteboardRevision(document)
    const record: BoardRecord = { document, revision, versions: [{ id: revision.slice(0, 16), createdAt: document.createdAt, note: '创建', revision, document }] }
    this.commit({ ...this.boards, [document.id]: record })
    return record
  }
  importProjectDraft(runId: string, input: unknown) { return this.importDocument(migrateProjectWhiteboardDraft(runId, input)) }
  importDocument(input: unknown) {
    if (Object.keys(this.boards).length >= MAX_BOARDS) throw new Error('Whiteboard library is full.')
    const source = this.assets.externalize(migrateWhiteboardDocument(input)), now = new Date().toISOString()
    const document = whiteboardDocumentSchema.parse({ ...source, id: randomUUID(), createdAt: now, updatedAt: now })
    const revision = whiteboardRevision(document)
    if (Buffer.byteLength(JSON.stringify(document)) > MAX_WHITEBOARD_BYTES) throw new Error('Whiteboard exceeds the 32 MiB document limit.')
    const record: BoardRecord = { document, revision, versions: [{ id: revision.slice(0, 16), createdAt: now, note: '导入', revision, document }] }
    this.commit({ ...this.boards, [document.id]: record })
    return record
  }
  save(id: string, expectedRevision: string, input: unknown, note = '保存') {
    const current = this.boards[id]
    if (!current) throw new Error('Whiteboard not found.')
    if (current.revision !== expectedRevision) throw new WhiteboardConflictError(current.revision)
    const document = this.assets.externalize(whiteboardDocumentSchema.parse(input))
    if (document.id !== id) throw new Error('Whiteboard ID cannot change during save.')
    const raw = JSON.stringify(document)
    if (Buffer.byteLength(raw) > MAX_WHITEBOARD_BYTES) throw new Error('Whiteboard exceeds the 32 MiB document limit.')
    const updated = whiteboardDocumentSchema.parse({ ...document, updatedAt: new Date().toISOString() })
    const revision = whiteboardRevision(updated)
    const versions = [...current.versions, { id: revision.slice(0, 16), createdAt: updated.updatedAt, note: note.slice(0, 200), revision, document: updated }].slice(-30)
    let historyBytes = versions.reduce((sum, version) => sum + Buffer.byteLength(JSON.stringify(version.document)), 0)
    while (versions.length > 1 && historyBytes > MAX_HISTORY_BYTES) historyBytes -= Buffer.byteLength(JSON.stringify(versions.shift()!.document))
    const record = { document: updated, revision, versions }
    this.commit({ ...this.boards, [id]: record })
    return record
  }
  restore(id: string, versionId: string, expectedRevision: string) {
    const record = this.boards[id]
    if (!record) throw new Error('Whiteboard not found.')
    const version = record.versions.find(item => item.id === versionId || item.revision === versionId)
    if (!version) throw new Error('Whiteboard version not found.')
    return this.save(id, expectedRevision, { ...version.document, updatedAt: new Date().toISOString() }, `恢复版本 ${version.id}`)
  }
  private path() { return join(this.directory, 'whiteboards.json') }
  private commit(next: BoardIndex) { writeReviewData(this.path(), JSON.stringify(next)); this.boards = next }
  private validateIndex(value: unknown): BoardIndex {
    if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length > MAX_BOARDS) throw new Error('Invalid whiteboard index.')
    const result: BoardIndex = {}
    for (const [id, raw] of Object.entries(value)) {
      if (!raw || typeof raw !== 'object') throw new Error('Invalid whiteboard record.')
      const item = raw as Partial<BoardRecord>, rawDocument = item.document as { schemaVersion?: unknown }, document = migrateWhiteboardDocument(item.document)
      if (document.id !== id || typeof item.revision !== 'string' || !Array.isArray(item.versions) || item.versions.length > 30) throw new Error('Invalid whiteboard revision record.')
      if (rawDocument?.schemaVersion === 2 && item.revision !== whiteboardRevision(document)) throw new Error('Whiteboard document revision does not match its content.')
      result[id] = { document, revision: whiteboardRevision(document), versions: item.versions.map(version => {
        const parsed = version as BoardVersion, rawVersionDocument = parsed.document as { schemaVersion?: unknown }
        const snapshot = migrateWhiteboardDocument(parsed.document), revision = whiteboardRevision(snapshot)
        if (typeof parsed.createdAt !== 'string' || typeof parsed.note !== 'string') throw new Error('Invalid whiteboard version snapshot.')
        if (rawVersionDocument?.schemaVersion === 2 && (parsed.revision !== revision || parsed.id !== revision.slice(0, 16))) throw new Error('Whiteboard version revision does not match its content.')
        return { ...parsed, id: revision.slice(0, 16), revision, document: snapshot }
      }) }
    }
    return result
  }
}

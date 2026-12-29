import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { z } from 'zod'
import { writeReviewData } from './review-atomic'
import type { WhiteboardDocument } from './review-whiteboard-model'

const id = z.string().regex(/^[\w-]{1,128}$/)
const point = z.object({ x: z.number().finite().min(-1_000_000).max(1_000_000), y: z.number().finite().min(-1_000_000).max(1_000_000) }).strict()
const reply = z.object({ id, text: z.string().trim().min(1).max(6000), createdAt: z.string().datetime() }).strict()
const comment = z.object({ id, boardId: id, pageId: id, nodeId: id.optional(), point, text: z.string().trim().min(1).max(6000), createdAt: z.string().datetime(), resolved: z.boolean(), replies: z.array(reply).max(200) }).strict()
const commentsSchema = z.array(comment).max(10000)
export type WhiteboardComment = z.infer<typeof comment>

export class WhiteboardComments {
  private comments: WhiteboardComment[] = []
  constructor(private readonly path: string) {
    if (!existsSync(path)) return
    try { this.comments = commentsSchema.parse(JSON.parse(readFileSync(path, 'utf8'))) }
    catch (error) { throw new Error(`Whiteboard comments are unreadable; the original was preserved at ${path}.`, { cause: error }) }
  }
  list(boardId: string) { return structuredClone(this.comments.filter(item => item.boardId === boardId)) }
  create(board: WhiteboardDocument, input: unknown) {
    const data = z.object({ pageId: id, nodeId: id.optional(), point, text: z.string().trim().min(1).max(6000) }).strict().parse(input)
    if (!board.pages.some(page => page.id === data.pageId)) throw new Error('Comment page not found.')
    if (data.nodeId && !board.nodes.some(node => node.id === data.nodeId && node.pageId === data.pageId)) throw new Error('Comment target not found on this page.')
    const item = comment.parse({ ...data, id: randomUUID(), boardId: board.id, createdAt: new Date().toISOString(), resolved: false, replies: [] })
    this.commit([...this.comments, item]); return structuredClone(item)
  }
  reply(boardId: string, commentId: string, text: unknown) {
    const item = this.comments.find(value => value.boardId === boardId && value.id === commentId)
    if (!item) throw new Error('Comment not found.')
    const entry = reply.parse({ id: randomUUID(), text, createdAt: new Date().toISOString() })
    const updated = comment.parse({ ...item, replies: [...item.replies, entry] })
    this.commit(this.comments.map(value => value.id === commentId && value.boardId === boardId ? updated : value)); return structuredClone(updated)
  }
  resolve(boardId: string, commentId: string, resolved: unknown) {
    const item = this.comments.find(value => value.boardId === boardId && value.id === commentId)
    if (!item) throw new Error('Comment not found.')
    const updated = comment.parse({ ...item, resolved })
    this.commit(this.comments.map(value => value.id === commentId && value.boardId === boardId ? updated : value)); return structuredClone(updated)
  }
  private commit(items: WhiteboardComment[]) { const checked = commentsSchema.parse(items); writeReviewData(this.path, JSON.stringify(checked)); this.comments = checked }
}

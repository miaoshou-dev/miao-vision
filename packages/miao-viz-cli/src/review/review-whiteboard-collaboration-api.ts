import type { IncomingMessage, ServerResponse } from 'node:http'
import { z } from 'zod'
import type { ReviewConversationStore } from './review-conversation'
import type { ReviewWhiteboardStore } from './review-whiteboard-store'
import { whiteboardContext } from './review-whiteboard-context'

const safeId = z.string().regex(/^[\w-]{1,128}$/)
const sendSchema = z.object({ revision: z.string().regex(/^[a-f0-9]{64}$/), pageId: safeId, nodeIds: z.array(safeId).max(20), connectionIds: z.array(safeId).max(20), commentId: safeId.optional(), text: z.string().trim().min(1).max(6000), requestId: z.string().uuid() }).strict()
export async function handleWhiteboardCollaboration(request: IncomingMessage, response: ServerResponse, boards: ReviewWhiteboardStore, conversations?: ReviewConversationStore): Promise<boolean> {
  const path = new URL(request.url ?? '/', 'http://127.0.0.1').pathname
  const match = /^\/api\/whiteboards\/([\w-]+)\/(comments|ask)(?:\/([\w-]+)(?:\/(reply|resolve))?)?$/.exec(path)
  if (!match) return false
  const [, boardId, resource, commentId, action] = match, board = boards.get(boardId)
  if (!board) return json(response, 404, { ok: false, code: 'WHITEBOARD_NOT_FOUND', message: 'Whiteboard not found.' })
  if (request.method === 'GET' && resource === 'comments' && !commentId) return json(response, 200, { ok: true, value: boards.comments.list(boardId) })
  if (request.method !== 'POST') return json(response, 405, { ok: false, code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed.' })
  const host = request.headers.host ?? ''
  if (!/^127\.0\.0\.1:\d+$/.test(host) || request.headers.origin !== `http://${host}` || !request.headers['content-type']?.startsWith('application/json')) return json(response, 403, { ok: false, code: 'ORIGIN_FORBIDDEN', message: 'Whiteboard collaboration must originate from this local Viewer.' })
  try {
    const body = await readJson(request)
    if (resource === 'comments' && !commentId) {
      const input = z.object({ revision: z.string(), pageId: safeId, nodeId: safeId.optional(), point: z.object({ x: z.number(), y: z.number() }).strict(), text: z.string() }).strict().parse(body)
      if (input.revision !== board.revision) return json(response, 409, { ok: false, code: 'WHITEBOARD_CONFLICT', message: '白板已更改，请刷新后重试。' })
      const { revision: _revision, ...data } = input
      return json(response, 201, { ok: true, value: boards.comments.create(board.document, data) })
    }
    if (resource === 'comments' && commentId && action === 'reply') return json(response, 201, { ok: true, value: boards.comments.reply(boardId, commentId, z.object({ text: z.string() }).strict().parse(body).text) })
    if (resource === 'comments' && commentId && action === 'resolve') return json(response, 200, { ok: true, value: boards.comments.resolve(boardId, commentId, z.object({ resolved: z.boolean() }).strict().parse(body).resolved) })
    if (resource === 'ask' && !commentId && conversations) {
      const input = sendSchema.parse(body)
      if (input.revision !== board.revision) return json(response, 409, { ok: false, code: 'WHITEBOARD_CONFLICT', message: '白板已更改，请刷新后重试。' })
      const comment = input.commentId ? boards.comments.list(boardId).find(item => item.id === input.commentId) : undefined
      if (input.commentId && !comment) throw new Error('Comment not found.')
      const context = whiteboardContext(board.document, board.revision, input.pageId, input.nodeIds, input.connectionIds, comment)
      const targets = [...context.nodes.map(item => ({ id: item.id, kind: item.type, path: `whiteboard.nodes.${item.id}`, title: item.text.slice(0, 100) || item.type })), ...context.connections.filter(item => input.connectionIds.includes(item.id)).map(item => ({ id: item.id, kind: 'connection', path: `whiteboard.connections.${item.id}`, title: item.label || '连线' }))]
      const message = conversations.send(`whiteboard:${boardId}`, input.text, targets, input.requestId, undefined, undefined, context)
      return json(response, 201, { ok: true, value: message })
    }
    return json(response, 404, { ok: false, code: 'NOT_FOUND', message: 'Collaboration action not found.' })
  } catch (error) { return json(response, 400, { ok: false, code: 'WHITEBOARD_COLLABORATION_FAILED', message: error instanceof Error ? error.message : 'Collaboration request failed.' }) }
}
function json(response: ServerResponse, status: number, value: unknown): true { response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); response.end(JSON.stringify(value)); return true }
function readJson(request: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []; let size = 0, large = Number(request.headers['content-length'] ?? 0) > 128 * 1024
    request.on('data', (chunk: Buffer | string) => { if (large) return; const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk); size += bytes.length; if (size > 128 * 1024) { large = true; chunks.length = 0 } else chunks.push(bytes) })
    request.on('end', () => { if (large) return reject(new Error('Request exceeds 128 KiB.')); try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))) } catch { reject(new Error('Invalid JSON.')) } })
    request.on('error', reject)
  })
}

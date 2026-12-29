import { z } from 'zod'
import type { WhiteboardDocument } from './review-whiteboard-model'
import type { WhiteboardComment } from './review-whiteboard-comments'

const safeId = z.string().regex(/^[\w-]{1,128}$/)
const point = z.object({ x: z.number().finite(), y: z.number().finite() }).strict()
const node = z.object({ id: safeId, type: z.string().max(32), text: z.string().max(2000), x: z.number().finite(), y: z.number().finite(), width: z.number().finite(), height: z.number().finite(), rotation: z.number().finite() }).strict()
const edge = z.object({ id: safeId, from: safeId.optional(), to: safeId.optional(), start: point.optional(), end: point.optional(), label: z.string().max(500), route: z.string().max(32) }).strict()
export const whiteboardContextSchema = z.object({
  kind: z.literal('whiteboard'), boardId: safeId, title: z.string().max(200), revision: z.string().regex(/^[a-f0-9]{64}$/),
  pageId: safeId, pageName: z.string().max(100), nodes: z.array(node).max(20), connections: z.array(edge).max(80),
  neighbors: z.array(node).max(40), truncated: z.boolean(),
  comment: z.object({ id: safeId, text: z.string().max(6000), point, nodeId: safeId.optional(), replies: z.array(z.string().max(6000)).max(20) }).strict().optional()
}).strict()
export type WhiteboardContext = z.infer<typeof whiteboardContextSchema>

export function whiteboardContext(document: WhiteboardDocument, revision: string, pageId: string, nodeIds: string[], connectionIds: string[], comment?: WhiteboardComment): WhiteboardContext {
  const page = document.pages.find(item => item.id === pageId)
  if (!page) throw new Error('Selected page is no longer available.')
  if (nodeIds.length > 20 || connectionIds.length > 20 || new Set(nodeIds).size !== nodeIds.length || new Set(connectionIds).size !== connectionIds.length) throw new Error('Select at most 20 distinct nodes and 20 connections.')
  if (comment && (comment.boardId !== document.id || comment.pageId !== pageId)) throw new Error('Comment is not on the selected page.')
  const selected = document.nodes.filter(item => item.pageId === pageId && nodeIds.includes(item.id))
  const explicit = document.connections.filter(item => item.pageId === pageId && connectionIds.includes(item.id))
  if (selected.length !== nodeIds.length || explicit.length !== connectionIds.length) throw new Error('Selected content is no longer available.')
  if (!selected.length && !explicit.length && !comment) throw new Error('Select an object or choose a comment to send.')
  const allEdges = [...explicit, ...document.connections.filter(item => item.pageId === pageId && !connectionIds.includes(item.id) && ((item.from && nodeIds.includes(item.from)) || (item.to && nodeIds.includes(item.to))))]
  const selectedEdges = allEdges.slice(0, 80), neighborIds = new Set(selectedEdges.flatMap(item => [item.from, item.to]).filter((id): id is string => Boolean(id) && !nodeIds.includes(id!)))
  const neighbors = document.nodes.filter(item => item.pageId === pageId && neighborIds.has(item.id))
  const compactNode = (item: WhiteboardDocument['nodes'][number]) => ({ id: item.id, type: item.type, text: item.text.slice(0, 2000), x: item.x, y: item.y, width: item.width, height: item.height, rotation: item.rotation })
  return whiteboardContextSchema.parse({ kind: 'whiteboard', boardId: document.id, title: document.title, revision, pageId, pageName: page.name,
    nodes: selected.map(compactNode), connections: selectedEdges.map(({ id, from, to, start, end, label, route }) => ({ id, from, to, start, end, label, route })),
    neighbors: neighbors.slice(0, 40).map(compactNode), truncated: allEdges.length > 80 || neighbors.length > 40 || selected.some(item => item.text.length > 2000) || Boolean(comment && comment.replies.length > 20),
    ...(comment ? { comment: { id: comment.id, text: comment.text, point: comment.point, ...(comment.nodeId ? { nodeId: comment.nodeId } : {}), replies: comment.replies.slice(-20).map(item => item.text) } } : {}) })
}

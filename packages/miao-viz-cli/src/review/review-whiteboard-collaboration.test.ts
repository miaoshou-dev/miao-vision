import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { afterEach, describe, expect, it } from 'vitest'
import { ReviewConversationStore } from './review-conversation'
import { handleWhiteboardRequest } from './review-whiteboard-api'
import { ReviewWhiteboardStore } from './review-whiteboard-store'

const dirs: string[] = []
function setup() { const dir = mkdtempSync(join(tmpdir(), 'whiteboard-collab-')); dirs.push(dir); return { dir, boards: new ReviewWhiteboardStore(dir), messages: new ReviewConversationStore(join(dir, 'messages.json')) } }
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }) })
function request(method: string, url: string, body?: unknown, origin = 'http://127.0.0.1:43179') {
  const stream = Readable.from(body === undefined ? [] : [JSON.stringify(body)]) as Readable & { method: string; url: string; headers: Record<string, string> }
  stream.method = method; stream.url = url; stream.headers = { host: '127.0.0.1:43179', origin, 'content-type': 'application/json' }; return stream
}
async function call(boards: ReviewWhiteboardStore, messages: ReviewConversationStore, method: string, path: string, input?: unknown, origin?: string) {
  const res = { status: 0, body: '', writeHead(status: number) { this.status = status }, end(body = '') { this.body = body } }
  await handleWhiteboardRequest(request(method, path, input, origin) as never, res as never, boards, messages)
  return { status: res.status, body: JSON.parse(res.body) }
}
describe('Whiteboard collaboration', () => {
  // @lat: [[tests#Viewer Whiteboard#Persists comments and replies independently]]
  it('persists comments, replies, resolution and deleted-object anchors independently of board revisions', async () => {
    const { dir, boards, messages } = setup(), board = boards.create('Comments', 'mindmap'), node = board.document.nodes[0], path = `/api/whiteboards/${board.document.id}/comments`
    const data = { revision: board.revision, pageId: node.pageId, nodeId: node.id, point: { x: node.x, y: node.y }, text: 'Please clarify' }
    expect((await call(boards, messages, 'POST', path, data, 'https://invalid.example')).status).toBe(403)
    expect((await call(boards, messages, 'POST', path, { ...data, revision: 'stale' })).status).toBe(409)
    const created = await call(boards, messages, 'POST', path, data)
    expect(created.status).toBe(201)
    const id = created.body.value.id
    expect((await call(boards, messages, 'POST', `${path}/${id}/reply`, { text: 'Done' })).status).toBe(201)
    expect((await call(boards, messages, 'POST', `${path}/${id}/resolve`, { resolved: true })).status).toBe(200)
    const reopened = new ReviewWhiteboardStore(dir)
    expect(reopened.comments.list(board.document.id)).toMatchObject([{ nodeId: node.id, resolved: true, replies: [{ text: 'Done' }] }])
    expect(reopened.get(board.document.id)?.revision).toBe(board.revision)
    const without = { ...board.document, nodes: board.document.nodes.filter(item => item.id !== node.id).map(item => ({ ...item, parentId: undefined })), connections: [] }
    boards.save(board.document.id, board.revision, without)
    expect(boards.comments.list(board.document.id)[0].point).toEqual(data.point)
  })

  // @lat: [[tests#Viewer Whiteboard#Hands selected context to the Agent queue]]
  it('hands only selected context and neighbors to the existing durable queue, with stale and retry protection', async () => {
    const { dir, boards, messages } = setup(), board = boards.create('Agent', 'mindmap'), node = board.document.nodes[1], path = `/api/whiteboards/${board.document.id}/ask`
    const body = { revision: board.revision, pageId: node.pageId, nodeIds: [node.id], connectionIds: [], text: 'Explain this', requestId: '5135d94b-0ff4-439e-936e-f2a1ccf2a001' }
    expect((await call(boards, messages, 'POST', path, { ...body, revision: '0'.repeat(64) })).status).toBe(409)
    expect((await call(boards, messages, 'POST', path, { ...body, nodeIds: ['missing'] })).status).toBe(400)
    const sent = await call(boards, messages, 'POST', path, body)
    expect(sent.status).toBe(201)
    expect((await call(boards, messages, 'POST', path, body)).body.value.id).toBe(sent.body.value.id)
    expect(messages.list()).toHaveLength(1)
    const received = messages.take(sent.body.value.id)!
    expect(received.runId).toBe(`whiteboard:${board.document.id}`)
    expect(received.whiteboardContext).toMatchObject({ boardId: board.document.id, pageId: node.pageId, revision: board.revision, nodes: [{ id: node.id, text: node.text }], connections: [{ from: board.document.nodes[0].id, to: node.id }], neighbors: [{ id: board.document.nodes[0].id }] })
    expect(JSON.stringify(received.whiteboardContext)).not.toContain(board.document.nodes[2].text)
    messages.reply(received.id, 'Reviewed')
    expect(new ReviewConversationStore(join(dir, 'messages.json')).list(received.runId)[0]).toMatchObject({ status: 'replied', reply: 'Reviewed' })
  })
})

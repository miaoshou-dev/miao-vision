import { Readable } from 'node:stream'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { handleWhiteboardRequest } from './review-whiteboard-api'
import { ReviewWhiteboardStore } from './review-whiteboard-store'
import { whiteboardPageHtml } from './review-whiteboard-page'
import { homeRuntime } from './review-home'
import { whiteboardRuntime as projectWhiteboardRuntime } from './review-whiteboard'

const dirs: string[] = []
function setup() { const dir = mkdtempSync(join(tmpdir(), 'miao-whiteboard-api-')); dirs.push(dir); return new ReviewWhiteboardStore(dir) }
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }) })
function request(method: string, url: string, body?: unknown) {
  const raw = body === undefined ? '' : JSON.stringify(body)
  const stream = Readable.from(raw ? [raw] : []) as Readable & { method: string; url: string; headers: Record<string, string> }
  stream.method = method; stream.url = url
  stream.headers = { host: '127.0.0.1:43179', origin: 'http://127.0.0.1:43179', 'content-type': 'application/json' }
  return stream
}
function response() {
  return { status: 0, body: '', writeHead(status: number) { this.status = status }, end(body = '') { this.body = body } }
}

describe('Whiteboard HTTP handler', () => {
  it('keeps the Viewer home Whiteboard controls syntactically valid', () => {
    expect(() => new Function(homeRuntime)).not.toThrow()
  })

  // @lat: [[tests#Viewer Whiteboard#Embeds a copy migration control in Project whiteboards]]
  it('keeps the Project whiteboard migration control syntactically valid', () => {
    expect(() => new Function(projectWhiteboardRuntime)).not.toThrow()
    expect(projectWhiteboardRuntime).toContain('/api/whiteboards/import-project')
  })
  // @lat: [[tests#Viewer Whiteboard#Serves create and read routes]]
  it('creates and reads a board without registering a ReviewRun', async () => {
    const store = setup(), created = response()
    expect(await handleWhiteboardRequest(request('POST', '/api/whiteboards', { title: 'Canvas', template: 'quadrant' }) as never, created as never, store)).toBe(true)
    expect(created.status).toBe(201)
    const board = JSON.parse(created.body).value
    const fetched = response()
    await handleWhiteboardRequest(request('GET', `/api/whiteboards/${board.document.id}`) as never, fetched as never, store)
    expect(JSON.parse(fetched.body).value.document.template).toBe('quadrant')
  })

  // @lat: [[tests#Viewer Whiteboard#Serves an independent editor page]]
  it('serves an independent editor page with parseable browser code', () => {
    const html = whiteboardPageHtml('board-1'), script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1]
    expect(html).toContain('pageButton')
    expect(html).toContain("import('/whiteboard-geometry.js')")
    expect(html).toContain('geometryRetry')
    expect(script).toBeTruthy()
    expect(() => new Function(script!)).not.toThrow()
  })

  it('serves the built WASM geometry glue and binary to the editor', async () => {
    const store = setup(), glue = response(), binary = response()
    await handleWhiteboardRequest(request('GET', '/whiteboard-geometry.js') as never, glue as never, store)
    await handleWhiteboardRequest(request('GET', '/whiteboard-geometry.wasm') as never, binary as never, store)
    expect(glue.status).toBe(200)
    expect(String(glue.body)).toContain('plan_elbow_route')
    expect(binary.status).toBe(200)
    expect(Buffer.byteLength(binary.body)).toBeGreaterThan(100_000)
  })

  // @lat: [[tests#Viewer Whiteboard#Routes Project migration requests safely]]
  it('migrates Project draft data through a same-origin API request', async () => {
    const store = setup(), migrated = response()
    await handleWhiteboardRequest(request('POST', '/api/whiteboards/import-project', { runId: 'project-1', draft: { objects: [{ kind: 'note', x: 10, y: 20, text: 'Draft' }], lines: [{ x1: 1, y1: 2, x2: 3, y2: 4 }] } }) as never, migrated as never, store)
    expect(migrated.status).toBe(201)
    expect(JSON.parse(migrated.body).value.document.connections[0].start).toEqual({ x: 1, y: 2 })
    const denied = request('POST', '/api/whiteboards/import-project', { runId: 'project-1', draft: { objects: [], lines: [] } })
    denied.headers.origin = 'https://remote.invalid'
    const forbidden = response()
    await handleWhiteboardRequest(denied as never, forbidden as never, store)
    expect(forbidden.status).toBe(403)
  })

  // @lat: [[tests#Viewer Whiteboard#Protects saves and reports stale revisions]]
  it('protects write routes and reports stale revisions with a conflict response', async () => {
    const store = setup(), board = store.create('Board', 'blank')
    const forbidden = request('PUT', `/api/whiteboards/${board.document.id}`, { expectedRevision: board.revision, document: board.document })
    forbidden.headers.origin = 'https://remote.invalid'
    const denied = response()
    await handleWhiteboardRequest(forbidden as never, denied as never, store)
    expect(denied.status).toBe(403)
    const stale = response()
    await handleWhiteboardRequest(request('PUT', `/api/whiteboards/${board.document.id}`, { expectedRevision: 'stale', document: board.document }) as never, stale as never, store)
    expect(stale.status).toBe(409)
    expect(JSON.parse(stale.body).code).toBe('WHITEBOARD_CONFLICT')
  })
})

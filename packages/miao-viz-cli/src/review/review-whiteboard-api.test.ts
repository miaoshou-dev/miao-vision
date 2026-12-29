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
  // @lat: [[tests#Viewer Whiteboard#Saves and imports larger image documents]]
  it('saves, reloads and imports an image document larger than the old request limit', async () => {
    const store = setup(), initial = store.create('Large', 'blank'), base = initial.document
    const image = { ...base.nodes[0], id: 'image-1', type: 'image', pageId: base.activePageId, x: 0, y: 0, width: 320, height: 240, rotation: 0, z: 0, locked: false, text: '', author: 'You', style: { fill: 'transparent', stroke: 'transparent', color: '#eee', fontSize: 16, bold: false, italic: false, underline: false, align: 'left' }, payload: { kind: 'image', dataUrl: 'data:image/png;base64,' + Buffer.alloc(600_000).toString('base64'), alt: 'large.png' } }
    const document = { ...base, nodes: [image] }, saved = response()
    await handleWhiteboardRequest(request('PUT', `/api/whiteboards/${base.id}`, { expectedRevision: initial.revision, document }) as never, saved as never, store)
    expect(saved.status).toBe(200)
    const fetched = response()
    await handleWhiteboardRequest(request('GET', `/api/whiteboards/${base.id}`) as never, fetched as never, store)
    const assetId = JSON.parse(fetched.body).value.document.nodes[0].payload.assetId
    expect(assetId).toMatch(/^png-[a-f0-9]{64}$/)
    expect(store.assets.read(assetId).bytes).toEqual(Buffer.alloc(600_000))
    const imported = response()
    await handleWhiteboardRequest(request('POST', '/api/whiteboards/import', { document }) as never, imported as never, store)
    expect(imported.status).toBe(201)
    expect(JSON.parse(imported.body).value.document.nodes[0].payload.assetId).toBe(assetId)
  })

  it('rejects an oversized request with a useful error without changing the board', async () => {
    const store = setup(), board = store.create('Limit', 'blank'), tooLarge = request('PUT', `/api/whiteboards/${board.document.id}`, { expectedRevision: board.revision, document: board.document })
    tooLarge.headers['content-length'] = String(34 * 1024 * 1024)
    const rejected = response()
    await handleWhiteboardRequest(tooLarge as never, rejected as never, store)
    expect(rejected.status).toBe(400)
    expect(JSON.parse(rejected.body).message).toContain('33 MiB')
    expect(store.get(board.document.id)?.revision).toBe(board.revision)
  })

  it('enforces local origins for uploads and serves deduplicated image bytes', async () => {
    const store = setup(), bytes = Buffer.from('image bytes')
    const upload = () => {
      const stream = Readable.from([bytes]) as Readable & { method: string; url: string; headers: Record<string, string> }
      stream.method = 'POST'; stream.url = '/api/whiteboard-assets'
      stream.headers = { host: '127.0.0.1:43179', origin: 'http://127.0.0.1:43179', 'content-type': 'image/png' }
      return stream
    }
    const denied = upload(); denied.headers.origin = 'https://remote.invalid'
    const forbidden = response()
    await handleWhiteboardRequest(denied as never, forbidden as never, store)
    expect(forbidden.status).toBe(403)
    const uploaded = response()
    await handleWhiteboardRequest(upload() as never, uploaded as never, store)
    expect(uploaded.status).toBe(201)
    const id = JSON.parse(uploaded.body).value.assetId, fetched = response()
    await handleWhiteboardRequest(request('GET', `/api/whiteboard-assets/${id}`) as never, fetched as never, store)
    expect(fetched.status).toBe(200)
    expect(fetched.body).toEqual(bytes)
    const missing = response()
    await handleWhiteboardRequest(request('GET', `/api/whiteboard-assets/png-${'0'.repeat(64)}`) as never, missing as never, store)
    expect(missing.status).toBe(404)
  })

})

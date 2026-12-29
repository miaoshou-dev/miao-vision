import { handleWhiteboardCollaboration } from './review-whiteboard-collaboration-api'
import type { ReviewConversationStore } from './review-conversation'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ReviewWhiteboardStore, WhiteboardConflictError } from './review-whiteboard-store'
import { MAX_WHITEBOARD_BYTES, MAX_WHITEBOARD_IMAGE_BYTES, whiteboardTemplates } from './review-whiteboard-model'
import { whiteboardPageHtml } from './review-whiteboard-page'

export async function handleWhiteboardRequest(request: IncomingMessage, response: ServerResponse, store: ReviewWhiteboardStore, conversations?: ReviewConversationStore): Promise<boolean> {
  const url = new URL(request.url ?? '/', 'http://127.0.0.1')
  if (await handleWhiteboardCollaboration(request, response, store, conversations)) return true
  if (request.method === 'GET' && (url.pathname === '/whiteboard-geometry.js' || url.pathname === '/whiteboard-geometry.wasm')) {
    const wasm = url.pathname.endsWith('.wasm')
    try {
      const asset = readFileSync(join(__dirname, 'whiteboard-geom', wasm ? 'miao_whiteboard_geom_bg.wasm' : 'miao_whiteboard_geom.js'))
      response.writeHead(200, { 'content-type': wasm ? 'application/wasm' : 'text/javascript; charset=utf-8', 'cache-control': 'public, max-age=3600' })
      response.end(asset)
    } catch {
      return json(response, 503, { ok: false, code: 'WHITEBOARD_GEOMETRY_UNAVAILABLE', message: 'Whiteboard geometry assets are not built. Run crates/miao-whiteboard-geom/build-wasm.sh.' })
    }
    return true
  }
  const page = /^\/whiteboard\/([\w-]+)$/.exec(url.pathname)
  if (request.method === 'GET' && page) {
    if (!store.get(decodeURIComponent(page[1]))) return json(response, 404, { ok: false, code: 'WHITEBOARD_NOT_FOUND', message: 'Whiteboard not found.' })
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
    response.end(whiteboardPageHtml(decodeURIComponent(page[1])))
    return true
  }
  const imageMatch = /^\/api\/whiteboard-assets\/((?:png|jpeg|gif|webp)-[a-f0-9]{64})$/.exec(url.pathname)
  if (request.method === 'GET' && imageMatch) {
    try {
      const image = store.assets.read(imageMatch[1])
      response.writeHead(200, { 'content-type': image.mime, 'x-content-type-options': 'nosniff', 'cache-control': 'private, max-age=31536000, immutable' })
      response.end(image.bytes)
    } catch { return json(response, 404, { ok: false, code: 'WHITEBOARD_ASSET_NOT_FOUND', message: 'Whiteboard image is missing or damaged.' }) }
    return true
  }
  if (request.method === 'POST' && url.pathname === '/api/whiteboard-assets') {
    if (!sameOriginRequest(request)) return json(response, 403, { ok: false, code: 'ORIGIN_FORBIDDEN', message: 'Image upload must originate from this local Viewer.' })
    try {
      const mime = request.headers['content-type'] ?? ''
      const bytes = await readBytes(request, MAX_WHITEBOARD_IMAGE_BYTES)
      return json(response, 201, { ok: true, value: { assetId: store.assets.put(bytes, mime) } })
    } catch (error) { return json(response, 400, { ok: false, code: 'WHITEBOARD_ASSET_FAILED', message: error instanceof Error ? error.message : 'Image upload failed.' }) }
  }
  if (url.pathname === '/api/whiteboards/templates' && request.method === 'GET') return json(response, 200, { ok: true, value: whiteboardTemplates })
  if (url.pathname === '/api/whiteboards' && request.method === 'GET') return json(response, 200, { ok: true, value: store.list() })
  if (url.pathname === '/api/whiteboards/import' && request.method === 'POST') {
    if (!sameOriginJsonRequest(request)) return json(response, 403, { ok: false, code: 'ORIGIN_FORBIDDEN', message: 'Whiteboard import must originate from this local Viewer.' })
    try {
      const body = await readBody(request)
      if (!body?.document) throw new Error('A Whiteboard document is required.')
      return json(response, 201, { ok: true, value: store.importDocument(body.document) })
    } catch (error) { return json(response, 400, { ok: false, code: 'WHITEBOARD_IMPORT_FAILED', message: error instanceof Error ? error.message : 'Whiteboard import failed.' }) }
  }
  if (url.pathname === '/api/whiteboards/import-project' && request.method === 'POST') {
    if (!sameOriginJsonRequest(request)) return json(response, 403, { ok: false, code: 'ORIGIN_FORBIDDEN', message: 'Project Whiteboard migration must originate from this local Viewer.' })
    try {
      const body = await readBody(request)
      if (typeof body?.runId !== 'string' || !body.draft) throw new Error('A Project run ID and draft are required.')
      return json(response, 201, { ok: true, value: store.importProjectDraft(body.runId, body.draft) })
    } catch (error) { return json(response, 400, { ok: false, code: 'WHITEBOARD_MIGRATION_FAILED', message: error instanceof Error ? error.message : 'Project Whiteboard migration failed.' }) }
  }
  if (url.pathname === '/api/whiteboards' && request.method === 'POST') {
    if (!sameOriginJsonRequest(request)) return json(response, 403, { ok: false, code: 'ORIGIN_FORBIDDEN', message: 'Whiteboard creation must originate from this local Viewer.' })
    try {
      const body = await readBody(request)
      if (typeof body?.title !== 'string' || typeof body.template !== 'string' || !whiteboardTemplates.includes(body.template as typeof whiteboardTemplates[number])) throw new Error('A title and supported template are required.')
      return json(response, 201, { ok: true, value: store.create(body.title, body.template as typeof whiteboardTemplates[number]) })
    } catch (error) { return json(response, 400, { ok: false, code: 'WHITEBOARD_CREATE_FAILED', message: error instanceof Error ? error.message : 'Whiteboard creation failed.' }) }
  }
  const match = /^\/api\/whiteboards\/([\w-]+)(?:\/(versions|restore))?$/.exec(url.pathname)
  if (match && request.method === 'GET') {
    const record = store.get(decodeURIComponent(match[1]))
    if (!record) return json(response, 404, { ok: false, code: 'WHITEBOARD_NOT_FOUND', message: 'Whiteboard not found.' })
    return json(response, 200, { ok: true, value: match[2] === 'versions' ? record.versions.map(({ document: _document, ...version }) => version) : record })
  }
  if (match && request.method === 'PUT' && !match[2]) {
    if (!sameOriginJsonRequest(request)) return json(response, 403, { ok: false, code: 'ORIGIN_FORBIDDEN', message: 'Whiteboard save must originate from this local Viewer.' })
    try {
      const body = await readBody(request)
      if (typeof body?.expectedRevision !== 'string' || !body.document) throw new Error('Document and expectedRevision are required.')
      return json(response, 200, { ok: true, value: store.save(decodeURIComponent(match[1]), body.expectedRevision, body.document, typeof body.note === 'string' ? body.note : '保存') })
    } catch (error) { return saveError(response, error, 'WHITEBOARD_SAVE_FAILED', 'Whiteboard save failed.') }
  }
  if (match && request.method === 'POST' && match[2] === 'restore') {
    if (!sameOriginJsonRequest(request)) return json(response, 403, { ok: false, code: 'ORIGIN_FORBIDDEN', message: 'Version restore must originate from this local Viewer.' })
    try {
      const body = await readBody(request)
      if (typeof body?.versionId !== 'string' || typeof body.expectedRevision !== 'string') throw new Error('Version ID and expectedRevision are required.')
      return json(response, 200, { ok: true, value: store.restore(decodeURIComponent(match[1]), body.versionId, body.expectedRevision) })
    } catch (error) { return saveError(response, error, 'WHITEBOARD_RESTORE_FAILED', 'Version restore failed.') }
  }
  return false
}

function saveError(response: ServerResponse, error: unknown, code: string, fallback: string) {
  if (error instanceof WhiteboardConflictError) return json(response, 409, { ok: false, code: 'WHITEBOARD_CONFLICT', message: error.message, value: { currentRevision: error.currentRevision } })
  return json(response, 400, { ok: false, code, message: error instanceof Error ? error.message : fallback })
}
function json(response: ServerResponse, status: number, value: unknown): true {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  response.end(JSON.stringify(value))
  return true
}
function sameOriginJsonRequest(request: IncomingMessage): boolean {
  return sameOriginRequest(request) && Boolean(request.headers['content-type']?.startsWith('application/json'))
}
function sameOriginRequest(request: IncomingMessage): boolean {
  const host = request.headers.host ?? ''
  return /^127\.0\.0\.1:\d+$/.test(host) && request.headers.origin === `http://${host}`
}
function readBody(request: IncomingMessage): Promise<Record<string, unknown> | null> {
  const limit = MAX_WHITEBOARD_BYTES + 1024 * 1024
  return new Promise((resolveBody, rejectBody) => {
    const chunks: Buffer[] = []
    let size = 0, tooLarge = Number(request.headers['content-length'] ?? 0) > limit
    request.on('data', (chunk: Buffer | string) => {
      if (tooLarge) return
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += buffer.length
      if (size > limit) { tooLarge = true; chunks.length = 0; return }
      chunks.push(buffer)
    })
    request.on('end', () => {
      try {
        if (tooLarge) return rejectBody(new Error('Whiteboard request exceeds the 33 MiB limit.'))
        const value: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        resolveBody(value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null)
      } catch { resolveBody(null) }
    })
    request.on('error', () => resolveBody(null))
  })
}

function readBytes(request: IncomingMessage, limit: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0, tooLarge = Number(request.headers['content-length'] ?? 0) > limit
    request.on('data', (chunk: Buffer | string) => {
      if (tooLarge) return
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += bytes.length
      if (size > limit) { tooLarge = true; chunks.length = 0 } else chunks.push(bytes)
    })
    request.on('end', () => tooLarge ? reject(new Error('Image exceeds the 10 MiB limit.')) : resolve(Buffer.concat(chunks)))
    request.on('error', reject)
  })
}

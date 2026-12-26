import type { IncomingMessage, ServerResponse } from 'node:http'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ReviewWhiteboardStore, WhiteboardConflictError } from './review-whiteboard-store'
import { whiteboardTemplates } from './review-whiteboard-model'
import { whiteboardPageHtml } from './review-whiteboard-page'

export async function handleWhiteboardRequest(request: IncomingMessage, response: ServerResponse, store: ReviewWhiteboardStore): Promise<boolean> {
  const url = new URL(request.url ?? '/', 'http://127.0.0.1')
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
  const host = request.headers.host ?? ''
  return /^127\.0\.0\.1:\d+$/.test(host) && request.headers.origin === `http://${host}` && Boolean(request.headers['content-type']?.startsWith('application/json'))
}
function readBody(request: IncomingMessage): Promise<Record<string, unknown> | null> {
  return new Promise(resolveBody => {
    let body = '', tooLarge = Number(request.headers['content-length'] ?? 0) > 512 * 1024
    if (tooLarge) { resolveBody(null); return }
    request.setEncoding('utf8')
    request.on('data', chunk => { body += chunk; if (Buffer.byteLength(body) > 512 * 1024) tooLarge = true })
    request.on('end', () => { try { const value = JSON.parse(body); resolveBody(!tooLarge && value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null) } catch { resolveBody(null) } })
    request.on('error', () => resolveBody(null))
  })
}

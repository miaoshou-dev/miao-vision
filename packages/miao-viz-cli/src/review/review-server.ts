import { MIME_TYPES } from './review-mime'
import { chartRevisionSnapshot } from './review-deck-chart'
import { chartPreview, confirmChartRevision, proposeChartRevision, reconcileChartRevision } from './review-deck-chart-agent'
import { confirmTextRevision, proposeTextRevision, reconcileTextRevision, textRevisionSnapshot } from './review-deck-agent'
const deckSaveLocks = new Set<string>()
import { saveDeckCover } from './review-deck-save'
import { saveReportTitle, titleSourceHash } from './review-report-save'
import { taskRevisionSnapshot } from './review-project-task'
import { reportChartSnapshot } from './review-report-chart'
import { confirmTaskRevision, proposeTaskRevision, reconcileTaskRevision } from './review-project-task-agent'
import { readViewerSnapshot } from './review-snapshot'
import { saveViewerInput } from './review-upload'
import { ReviewStorageError } from './review-atomic'
import { prepareReviewStorage } from './review-storage'
import { reviewStoragePaths } from './review-paths'
import { claimReviewInstance } from './review-instance'
import { ReviewHostBindings } from './review-host'
import { ReviewConversationStore } from './review-conversation'
import { createViewerArtifact, parseCreateRequest, viewerTemplates } from './review-create'
import { handleRecurringRequest } from './review-recurring-api'
import { exportRuntimeStatus, ExportRuntimeError } from '../../../../skills/miao-vision/scripts/export-runtime.mjs'
import { saveReviewTitle } from './review-title-edit'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, resolve, relative, isAbsolute, join } from 'node:path'
import { ReviewStore, type StoredRevision } from './review-store'
import type { ReviewEvent } from './review-events'
import { listViewerLibraryArtifacts, withViewerBackLink } from './review-library'
import { artifactSpecMap, batchSummary, revisionActions, visualDiff } from './review-p2'
import { summarizeReviewChanges } from './review-changes'
import { reviewViewerHtml } from './review-ui'
import { createReviewExport, reviewExportSource, type ReviewExportFormat } from './review-export'
import { listThemes } from '../themes'
import { POSTER_THEME_REGISTRY } from '../poster/poster-theme'
import { createRevisionRequest, patchSetSchema, planRevision, revisionPlanSchema, validatePatchSet } from './review-revision'
import { ReviewWhiteboardStore } from './review-whiteboard-store'
import { handleWhiteboardRequest } from './review-whiteboard-api'
export const DEFAULT_REVIEW_PORT = 43179
export interface ReviewServer {
  readonly port: number
  readonly url: string
  readonly store: ReviewStore
  close(): Promise<void>
}
export interface StartReviewServerOptions {
  port?: number
  artifactRoot?: string
  retryRun?: (runId: string) => Promise<unknown>
  applyRevision?: (revision: StoredRevision) => Promise<{ childRunId: string }>
  recordWorkflow?: (runId: string, args: Record<string, unknown>) => void
  initializeStorage?: (directory: string) => void
}
export async function startReviewServer(options: StartReviewServerOptions = {}): Promise<ReviewServer> {
  const artifactRoot = reviewStoragePaths(options.artifactRoot ?? process.cwd()).root
  let store: ReviewStore, conversations: ReviewConversationStore, hosts: ReviewHostBindings, whiteboards: ReviewWhiteboardStore
  const clients = new Map<string, Set<ServerResponse>>()
  const server = createServer((request, response) => {
    if (!store) { respondJson(response, 503, { ok: false, code: 'VIEWER_STARTING', message: 'Viewer storage is not ready.' }); return }
    void handleRequest(request, response, store, artifactRoot, clients, options.retryRun, options.applyRevision, conversations, hosts, options.recordWorkflow, whiteboards).catch(error => {
      if (!response.headersSent) respondJson(response, 500, { ok: false, code: 'VIEWER_STORAGE_ERROR', message: error instanceof Error ? error.message : 'Viewer operation failed.' })
      else response.end()
    })
  })
  try {
    await listen(server, options.port ?? 0)
  } catch (error) {
    if (options.port && (error as NodeJS.ErrnoException).code === 'EADDRINUSE') {
      throw new Error(`Review Viewer port ${options.port} is already in use. Stop the existing Viewer or choose another port with --port.`, { cause: error })
    }
    throw error
  }
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Review server did not expose a TCP port.')
  const url = `http://127.0.0.1:${address.port}/`
  let instance: Server
  try { instance = await claimReviewInstance(artifactRoot, url) }
  catch (error) { await new Promise<void>(resolveClose => server.close(() => resolveClose())); throw error }
  try {
    const directory = prepareReviewStorage(artifactRoot)
    store = new ReviewStore(20, join(directory, 'runs.json'))
    conversations = new ReviewConversationStore(join(directory, 'conversations.json'))
    hosts = new ReviewHostBindings(join(directory, 'hosts.json'))
    whiteboards = new ReviewWhiteboardStore(directory)
    options.initializeStorage?.(directory)
  } catch (error) {
    await new Promise<void>(resolveClose => server.close(() => resolveClose()))
    await new Promise<void>(resolveClose => instance.close(() => resolveClose()))
    throw error
  }
  return {
    port: address.port,
    url,
    store,
    close: async () => {
      for (const streams of clients.values()) for (const client of streams) client.end()
      await new Promise<void>((resolveClose, reject) => server.close(error => error ? reject(error) : resolveClose()))
      await new Promise<void>((resolveClose, reject) => instance.close(error => error ? reject(error) : resolveClose()))
    }
  }
}
async function handleRequest(request: IncomingMessage, response: ServerResponse, store: ReviewStore, artifactRoot: string, clients: Map<string, Set<ServerResponse>>, retryRun?: (runId: string) => Promise<unknown>, applyRevision?: (revision: StoredRevision) => Promise<{ childRunId: string }>, conversations?: ReviewConversationStore, hosts?: ReviewHostBindings, recordWorkflow?: (runId: string, args: Record<string, unknown>) => void, whiteboards?: ReviewWhiteboardStore): Promise<void> {
  const url = new URL(request.url ?? '/', 'http://127.0.0.1')
  const ownerOf = (id: string) => hosts!.owner(id, current => store.get(current)?.parentRunId)
  if (await handleRecurringRequest(request, response, url, artifactRoot, store, respondJson, readJsonBody)) return
  if (await handleWhiteboardRequest(request, response, whiteboards!, conversations)) return
  if (url.pathname === '/api/conversation/chart-preview' && request.method === 'GET') { try { const png = chartPreview(url.searchParams.get('id') ?? '', url.searchParams.get('digest') ?? '', conversations!, artifactRoot); response.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); response.end(png); return } catch { return respondJson(response, 404, { ok: false, code: 'PREVIEW_UNAVAILABLE', message: '候选预览不可用。' }) } }
  if (url.pathname === '/api/conversation/host' && request.method === 'GET') {
    const runId = url.searchParams.get('runId') ?? ''
    const owner = ownerOf(runId)
    return respondJson(response, 200, { ok: true, value: { bound: Boolean(owner), online: Boolean(owner && hosts!.online(owner)), sessions: owner ? [] : hosts!.active(), canBind: !owner && hosts!.active().length > 0 } })
  }
  if (url.pathname === '/api/conversation' && request.method === 'GET') {
    const runId = url.searchParams.get('runId') ?? undefined
    return respondJson(response, 200, { ok: true, value: conversations!.list(runId).map(message => message.taskRevision ? reconcileTaskRevision(message.id, store, conversations!) ?? message : message.chartRevision ? reconcileChartRevision(message.id, store, conversations!) ?? message : reconcileTextRevision(message.id, store, conversations!) ?? message) })
  }
  if (url.pathname.startsWith('/api/conversation') && request.method === 'POST') {
    const host = request.headers.host ?? ''
    if (!/^127\.0\.0\.1:\d+$/.test(host) || request.headers.origin !== `http://${host}` || !request.headers['content-type']?.startsWith('application/json')) return respondJson(response, 403, { ok: false, code: 'ORIGIN_FORBIDDEN', message: 'Conversation requests must originate from this local Viewer.' })
    const body = await readJsonBody(request)
    try {
      if (url.pathname === '/api/conversation/host') {
        if (typeof body?.session !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(body.session)) throw new Error('Valid session ID required.')
        hosts!.heartbeat(body.session)
        const waiting = conversations!.list().filter(message => message.status === 'waiting' && ownerOf(message.runId) === body.session)
        return respondJson(response, 200, { ok: true, value: waiting.map(({ id, attempt }) => ({ id, attempt: attempt ?? 0 })) })
      }
      if (url.pathname === '/api/conversation/bind') {
        if (typeof body?.runId !== 'string' || !(store.get(body.runId)?.artifact || (body.runId.startsWith('whiteboard:') && whiteboards!.get(body.runId.slice(11))))) throw new Error('An available artifact is required.')
        const active = hosts!.active()
        const session = typeof body.session === 'string' ? body.session : active.length === 1 ? active[0] : undefined
        if (!session || !active.includes(session)) throw new Error('Choose an online Pi session to bind this artifact.')
        hosts!.bind(body.runId, session)
        return respondJson(response, 200, { ok: true, value: { bound: true, online: true } })
      }
      if (url.pathname === '/api/conversation/unbind') {
        if (typeof body?.runId !== 'string' || !(store.get(body.runId)?.artifact || (body.runId.startsWith('whiteboard:') && whiteboards!.get(body.runId.slice(11))))) throw new Error('An available artifact is required.')
        hosts!.unbind(body.runId)
        return respondJson(response, 200, { ok: true, value: { bound: false } })
      }
      if (url.pathname === '/api/conversation/renotify') {
        if (typeof body?.id !== 'string' || typeof body.runId !== 'string' || !(store.get(body.runId) || (body.runId.startsWith('whiteboard:') && whiteboards!.get(body.runId.slice(11))))) throw new Error('Run and message ID are required.')
        return respondJson(response, 200, { ok: true, value: conversations!.renotify(body.id, body.runId) })
      }
      if (url.pathname === '/api/conversation/requeue') {
        if (typeof body?.id !== 'string' || typeof body.runId !== 'string' || !(store.get(body.runId) || (body.runId.startsWith('whiteboard:') && whiteboards!.get(body.runId.slice(11))))) throw new Error('Run and message ID are required.')
        return respondJson(response, 200, { ok: true, value: conversations!.requeue(body.id, body.runId) })
      }
      if (url.pathname === '/api/conversation/take') {
        const id = typeof body?.id === 'string' ? body.id : undefined
        const session = typeof body?.session === 'string' ? body.session : undefined
        return respondJson(response, 200, { ok: true, value: conversations!.take(id, session ? message => !ownerOf(message.runId) || ownerOf(message.runId) === session : undefined) ?? null })
      }
      if (url.pathname === '/api/conversation/propose-chart') return respondJson(response, 200, { ok: true, value: await proposeChartRevision(body?.id, body?.operation, body?.explanation, store, conversations!, artifactRoot) })
      if (url.pathname === '/api/conversation/cancel-candidate') { if (typeof body?.id !== 'string' || typeof body.digest !== 'string') throw new Error('需要请求 ID 和候选校验值。'); return respondJson(response, 200, { ok: true, value: conversations!.cancelRevision(body.id, body.digest) }) }
      if (url.pathname === '/api/conversation/propose-task') return respondJson(response, 200, { ok: true, value: proposeTaskRevision(body?.id, body?.changes, body?.explanation, store, conversations!) })
      if (url.pathname === '/api/conversation/confirm-task') { if (typeof body?.id !== 'string' || typeof body.digest !== 'string') throw new Error('需要请求 ID 和候选校验值。'); return respondJson(response, 200, { ok: true, value: await confirmTaskRevision(body.id, body.digest, store, conversations!, artifactRoot, deckSaveLocks) }) }
      if (url.pathname === '/api/conversation/confirm-chart') { if (typeof body?.id !== 'string' || typeof body.digest !== 'string') throw new Error('Message ID and candidate digest are required.'); return respondJson(response, 200, { ok: true, value: await confirmChartRevision(body.id, body.digest, store, conversations!, artifactRoot, deckSaveLocks) }) }
      if (url.pathname === '/api/conversation/propose-text') return respondJson(response, 200, { ok: true, value: proposeTextRevision(body?.id, body?.value, body?.explanation, store, conversations!) })
      if (url.pathname === '/api/conversation/confirm-text') {
        if (typeof body?.id !== 'string' || typeof body.digest !== 'string') throw new Error('Message ID and candidate digest are required.')
        return respondJson(response, 200, { ok: true, value: await confirmTextRevision(body.id, body.digest, store, conversations!, artifactRoot, deckSaveLocks) })
      }
      if (url.pathname === '/api/conversation/fail') {
        if (typeof body?.id !== 'string' || typeof body.error !== 'string' || !body.error.trim() || body.error.length > 2000) throw new Error('Message ID and failure reason are required.')
        return respondJson(response, 200, { ok: true, value: conversations!.fail(body.id, body.error.trim()) })
      }
      if (url.pathname === '/api/conversation/reply') {
        if (typeof body?.id !== 'string' || typeof body.reply !== 'string' || !body.reply.trim() || body.reply.length > 12000) throw new Error('Message ID and reply are required.')
        return respondJson(response, 200, { ok: true, value: conversations!.reply(body.id, body.reply.trim()) })
      }
      if (url.pathname !== '/api/conversation' || typeof body?.runId !== 'string' || typeof body.text !== 'string' || !body.text.trim() || body.text.length > 6000) throw new Error('Run and message are required.')
      const run = store.get(body.runId)
      if (!run?.artifact) throw new Error('Select an available artifact first.')
      const requested = Array.isArray(body.targets) ? body.targets : []
      if (requested.length > 40) throw new Error('Too many selected targets.')
      const map = artifactSpecMap(run) as { items: Array<{ id: string; kind: string; path: string; title?: string; slideIndex?: number; directEdit?: boolean }> }
      const taskRevision = body.taskId !== undefined ? (typeof body.taskId === 'string' && body.taskId.length <= 300 && !requested.length ? taskRevisionSnapshot(run, body.taskId) : (() => { throw new Error('请选择一个项目任务。') })()) : undefined
      const targets = taskRevision ? [{ id: taskRevision.taskId, kind: 'projectTask', path: 'tasks/' + encodeURIComponent(taskRevision.taskId), title: taskRevision.original.title }] : requested.map(target => {
        const found = map.items.find(item => item.id === target?.id && item.kind === target?.kind && item.path === target?.path)
        if (!found) throw new Error('Selected target is no longer available.')
        return { id: found.id, kind: found.kind, path: found.path, ...(found.title ? { title: found.title } : {}) }
      })
      if (body.requestId !== undefined && (typeof body.requestId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.requestId))) throw new Error('Invalid request ID.')
      const textRevision = body.textRevision === true ? (targets.length === 1 ? textRevisionSnapshot(run, targets[0]) : (() => { throw new Error('请选择一个可直接保存的文字对象。') })()) : undefined
      const chartRevision = body.chartRevision === true ? (targets.length === 1 ? run.kind === 'report' ? reportChartSnapshot(run, targets[0]) : chartRevisionSnapshot(run, targets[0], artifactRoot) : (() => { throw new Error('请选择一张图表。') })()) : undefined
      if (Number(Boolean(textRevision)) + Number(Boolean(chartRevision)) + Number(Boolean(taskRevision)) > 1) throw new Error('只能选择一种修订类型。')
      return respondJson(response, 201, { ok: true, value: conversations!.send(run.runId, body.text.trim(), targets, body.requestId as string | undefined, textRevision, chartRevision, undefined, taskRevision) })
    } catch (error) { if (error instanceof ReviewStorageError) throw error; return respondJson(response, 400, { ok: false, code: 'CONVERSATION_FAILED', message: error instanceof Error ? error.message : 'Conversation request failed.' }) }
  }
  if (request.method === 'POST' && url.pathname === '/api/workflows') {
    const host = request.headers.host ?? ''
    if (!/^127\.0\.0\.1:\d+$/.test(host) || request.headers.origin !== `http://${host}` || !request.headers['content-type']?.startsWith('application/json')) return respondJson(response, 403, { ok: false, code: 'ORIGIN_FORBIDDEN', message: 'Workflow registration requires this Viewer origin.' })
    const body = await readJsonBody(request)
    if (!recordWorkflow || typeof body?.runId !== 'string' || !store.get(body.runId) || !body.args || typeof body.args !== 'object' || Array.isArray(body.args)) return respondJson(response, 400, { ok: false, code: 'INVALID_WORKFLOW', message: 'An existing run and workflow arguments are required.' })
    try { recordWorkflow(body.runId, body.args as Record<string, unknown>) }
    catch (error) { if (error instanceof ReviewStorageError) throw error; return respondJson(response, 400, { ok: false, code: 'WORKFLOW_REGISTRATION_FAILED', message: error instanceof Error ? error.message : 'Workflow registration failed.' }) }
    return respondJson(response, 200, { ok: true })
  }
  if (request.method === 'POST' && url.pathname === '/api/create/input') {
    const host = request.headers.host ?? ''
    if (!/^127\.0\.0\.1:\d+$/.test(host) || request.headers.origin !== `http://${host}` || request.headers['content-type'] !== 'application/octet-stream') return respondJson(response, 403, { ok: false, code: 'ORIGIN_FORBIDDEN', message: 'File selection must originate from this local Viewer.' })
    try {
      const path = await saveViewerInput(request, artifactRoot, url.searchParams.get('name') ?? '')
      return respondJson(response, 201, { ok: true, value: { path } })
    } catch (error) { return respondJson(response, 400, { ok: false, code: 'INVALID_INPUT', message: error instanceof Error ? error.message : 'Could not save input.' }) }
  }
  if (request.method === 'GET' && url.pathname === '/api/create/templates') return respondJson(response, 200, { ok: true, value: viewerTemplates() })
  if (request.method === 'POST' && url.pathname === '/api/create') {
    const host = request.headers.host ?? ''
    if (!/^127\.0\.0\.1:\d+$/.test(host) || request.headers.origin !== `http://${host}` || !request.headers['content-type']?.startsWith('application/json')) return respondJson(response, 403, { ok: false, code: 'ORIGIN_FORBIDDEN', message: 'Creation must originate from this local Viewer.' })
    try {
      const input = parseCreateRequest(await readJsonBody(request))
      const result = await createViewerArtifact(input, artifactRoot, `http://${host}/`)
      if (!store.get(result.runId)?.artifact) return respondJson(response, 502, { ok: false, code: 'VIEWER_PUBLICATION_FAILED', message: 'Artifact was created but could not be registered in Viewer.', value: result })
      return respondJson(response, 201, { ok: true, value: result })
    } catch (error) { if (error instanceof ReviewStorageError) throw error; return respondJson(response, 400, { ok: false, code: 'CREATE_FAILED', message: error instanceof Error ? error.message : 'Creation failed.' }) }
  }
  if (request.method === 'POST' && url.pathname === '/api/runs') {
    const body = await readJsonBody(request)
    if (!body || typeof body.runId !== 'string' || !['report', 'deck', 'article'].includes(String(body.kind)) || typeof body.title !== 'string' || (body.parentRunId !== undefined && typeof body.parentRunId !== 'string')) {
      return respondJson(response, 400, { ok: false, code: 'INVALID_RUN', message: 'runId, kind, and title are required.' })
    }
    const existing = store.get(body.runId)
    if (existing) return respondJson(response, 200, { ok: true, value: existing })
    const run = store.create({ runId: body.runId, kind: body.kind as 'report' | 'deck' | 'article', title: body.title, ...(typeof body.parentRunId === 'string' ? { parentRunId: body.parentRunId } : {}) })
    return respondJson(response, 201, { ok: true, value: run })
  }
  const coverSave = /^\/api\/runs\/([^/]+)\/cover-save$/.exec(url.pathname)
  if (request.method === 'POST' && coverSave) {
    const host = request.headers.host ?? ''
    if (!/^127\.0\.0\.1:\d+$/.test(host) || request.headers.origin !== `http://${host}` || !request.headers['content-type']?.startsWith('application/json')) return respondJson(response, 403, { ok: false, code: 'ORIGIN_FORBIDDEN', message: 'Save must originate from this local Viewer.' })
    const run = store.get(decodeURIComponent(coverSave[1]))
    if (!run?.artifact) return respondJson(response, 404, { ok: false, code: 'RUN_NOT_FOUND', message: 'Artifact not found.' })
    const newer = store.list().find(item => item.parentRunId === run.runId && item.artifact && ['ready', 'warning'].includes(item.status))
    if (deckSaveLocks.has(run.runId) || newer) return respondJson(response, 409, { ok: false, code: 'DECK_SAVE_CONFLICT', message: '此版本已有新版本或正在保存，请比较后重新应用草稿。', value: { baseRunId: run.runId, currentRunId: newer?.runId } })
    deckSaveLocks.add(run.runId)
    try {
      const result = await saveDeckCover(run, artifactRoot, store, await readJsonBody(request))
      const child = store.get(result.runId)
      if (!child?.artifact || !['ready', 'warning'].includes(child.status)) throw new Error('新版本未能完成发布，请重试。')
      return respondJson(response, 201, { ok: true, value: result })
    } catch (error) { const message = error instanceof Error ? error.message : '保存失败。'; const conflict = /源 Spec.*变化|已有新版本/.test(message); const newer = store.list().find(item => item.parentRunId === run.runId && item.artifact && ['ready', 'warning'].includes(item.status)); return respondJson(response, conflict ? 409 : 400, { ok: false, code: conflict ? 'DECK_SAVE_CONFLICT' : 'DECK_SAVE_FAILED', message, ...(conflict ? { value: { baseRunId: run.runId, currentRunId: newer?.runId } } : {}) }) } finally { deckSaveLocks.delete(run.runId) }
  }
  const titleMatch = /^\/api\/runs\/([^/]+)\/title$/.exec(url.pathname)
  if (request.method === 'GET' && titleMatch) {
    try { return respondJson(response, 200, { ok: true, value: { specHash: titleSourceHash(store.get(decodeURIComponent(titleMatch[1]))) } }) } catch (error) { return respondJson(response, 409, { ok: false, code: 'SOURCE_UNAVAILABLE', message: error instanceof Error ? error.message : '无法核对来源。' }) }
  }
  if (request.method === 'POST' && titleMatch) {
    if (request.headers.origin && request.headers.origin !== `http://${request.headers.host}`) return respondJson(response, 403, { ok: false, code: 'ORIGIN_FORBIDDEN', message: 'Title edits must originate from this Viewer.' })
    const run = store.get(decodeURIComponent(titleMatch[1]))
    if (!run) return respondJson(response, 404, { ok: false, code: 'RUN_NOT_FOUND', message: 'Review run not found.' })
    const body = await readJsonBody(request)
    try {
      if (run.kind === 'report' && run.artifact?.composition?.title && !run.artifact.composition.poster?.length) {
        if (request.headers.origin !== `http://${request.headers.host}` || !request.headers['content-type']?.startsWith('application/json')) throw new Error('保存必须来自本地 Viewer。')
        return respondJson(response, 201, { ok: true, value: await saveReportTitle(run, store, artifactRoot, body, deckSaveLocks) })
      }
      saveReviewTitle(run, body?.title, body?.expectedTitle, body?.expectedSpecHash)
      store.publish({ ...run.artifact!, sequence: (run.events.at(-1)?.sequence ?? -1) + 1, timestamp: new Date().toISOString() })
      return respondJson(response, 200, { ok: true, value: store.get(run.runId) })
    } catch (error) { if (error instanceof ReviewStorageError) throw error;
      return respondJson(response, 409, { ok: false, code: 'TITLE_EDIT_FAILED', message: error instanceof Error ? error.message : 'Title save failed.' })
    }
  }
  const eventMatch = /^\/api\/runs\/([^/]+)\/events$/.exec(url.pathname)
  if (request.method === 'POST' && eventMatch) {
    const body = await readJsonBody(request)
    try {
      store.publish(body as ReviewEvent)
      return respondJson(response, 202, { ok: true })
    } catch (error) { if (error instanceof ReviewStorageError) throw error;
      return respondJson(response, 400, { ok: false, code: 'INVALID_REVIEW_EVENT', message: error instanceof Error ? error.message : 'Invalid review event.' })
    }
  }
  const retryMatch = /^\/api\/runs\/([^/]+)\/retry$/.exec(url.pathname)
  if (request.method === 'POST' && retryMatch) {
    const runId = decodeURIComponent(retryMatch[1])
    if (!store.get(runId)) return respondJson(response, 404, { ok: false, code: 'RUN_NOT_FOUND', message: 'Review run not found.' })
    if (!retryRun) return respondJson(response, 409, { ok: false, code: 'RETRY_UNAVAILABLE', message: 'This run was not started by a retry-capable MCP workflow.' })
    try {
      return respondJson(response, 202, { ok: true, value: await retryRun(runId) })
    } catch (error) { if (error instanceof ReviewStorageError) throw error;
      return respondJson(response, 409, { ok: false, code: 'RETRY_FAILED', message: error instanceof Error ? error.message : 'Unable to retry this run.' })
    }
  }
  const createRevisionMatch = /^\/api\/runs\/([^/]+)\/revisions$/.exec(url.pathname)
  if (request.method === 'POST' && createRevisionMatch) {
    const run = store.get(decodeURIComponent(createRevisionMatch[1]))
    const body = await readJsonBody(request)
    if (!run || !body) return respondJson(response, 404, { ok: false, code: 'RUN_NOT_FOUND', message: 'Review run not found.' })
    try {
      const requestModel = createRevisionRequest(run, {
        instruction: String(body.instruction ?? ''),
        targets: Array.isArray(body.targets) ? body.targets : [],
        ...(body.theme && typeof body.theme === 'object' ? { theme: body.theme as { id: string, path: 'theme' | 'poster.theme' } } : {})
      })
      const plan = planRevision(requestModel)
      return respondJson(response, 201, { ok: true, value: store.saveRevision(requestModel, plan) })
    } catch (error) { if (error instanceof ReviewStorageError) throw error;
      return respondJson(response, 400, { ok: false, code: 'INVALID_REVISION_REQUEST', message: error instanceof Error ? error.message : 'Invalid revision request.' })
    }
  }
  const revisionMatch = /^\/api\/revisions\/([^/]+)(?:\/(confirm|apply))?$/.exec(url.pathname)
  if (revisionMatch) {
    const revision = store.revision(decodeURIComponent(revisionMatch[1]))
    if (!revision) return respondJson(response, 404, { ok: false, code: 'REVISION_NOT_FOUND', message: 'Revision request not found.' })
    if (request.method === 'GET' && !revisionMatch[2]) return respondJson(response, 200, { ok: true, value: revision })
    if (request.method !== 'POST' || !revisionMatch[2]) return respondJson(response, 405, { ok: false, code: 'METHOD_NOT_ALLOWED', message: 'Revision endpoint only supports reading, confirmation, and application.' })
    if (revisionMatch[2] === 'confirm') {
      if (revision.plan.status !== 'draft') return respondJson(response, 409, { ok: false, code: 'REVISION_NOT_DRAFT', message: 'Only a draft revision can be confirmed.' })
      const plan = revisionPlanSchema.parse({ ...revision.plan, status: 'confirmed' })
      return respondJson(response, 200, { ok: true, value: store.updateRevision(revision.request.revisionId, plan) })
    }
    if (revision.plan.status !== 'confirmed') return respondJson(response, 409, { ok: false, code: 'REVISION_NOT_CONFIRMED', message: 'Confirm the revision plan before applying it.' })
    const body = await readJsonBody(request)
    try {
      const source = reviewExportSource(store.get(revision.request.parentRunId)!)
      const themeIds = source?.kind === 'poster' ? POSTER_THEME_REGISTRY.map(theme => theme.id) : listThemes().map(theme => theme.name)
      const patchSet = validatePatchSet(revision.request, patchSetSchema.parse(body), themeIds)
      if (!applyRevision) return respondJson(response, 409, { ok: false, code: 'REVISION_EXECUTOR_UNAVAILABLE', message: 'Use the connected Agent MCP tool to apply this confirmed revision.' })
      const updated = store.updateRevision(revision.request.revisionId, revisionPlanSchema.parse({ ...revision.plan, patchSet }))!
      const result = await applyRevision(updated)
      const applied = revisionPlanSchema.parse({ ...updated.plan, status: 'applied', childRunId: result.childRunId })
      return respondJson(response, 202, { ok: true, value: store.updateRevision(revision.request.revisionId, applied) })
    } catch (error) { if (error instanceof ReviewStorageError) throw error;
      const failed = revisionPlanSchema.parse({ ...revision.plan, status: 'failed', risks: [...revision.plan.risks, error instanceof Error ? error.message : 'Revision application failed.'] })
      store.updateRevision(revision.request.revisionId, failed)
      return respondJson(response, 400, { ok: false, code: 'INVALID_PATCH_SET', message: error instanceof Error ? error.message : 'Invalid PatchSet.' })
    }
  }
  if (request.method !== 'GET') return respondJson(response, 405, { ok: false, code: 'METHOD_NOT_ALLOWED', message: 'Review server only accepts run/event writes and read requests.' })
  if (url.pathname === '/api/health') return respondJson(response, 200, { ok: true })
  if (url.pathname === '/api/runs') return respondJson(response, 200, { ok: true, value: store.list() })
  if (url.pathname === '/api/library/artifacts') return respondJson(response, 200, { ok: true, value: listViewerLibraryArtifacts(artifactRoot) })
  if (url.pathname === '/api/runs/history') return respondJson(response, 200, { ok: true, value: store.history() })
  const exportMatch = /^\/api\/runs\/([^/]+)\/export(?:\/(pdf|png|pptx))?$/.exec(url.pathname)
  if (exportMatch) {
    const run = store.get(decodeURIComponent(exportMatch[1]))
    if (!run) return respondJson(response, 404, { ok: false, code: 'RUN_NOT_FOUND', message: 'Review run not found.' })
    const source = reviewExportSource(run)
    if (!exportMatch[2]) return respondJson(response, 200, { ok: true, value: { kind: source?.kind ?? run.kind, formats: source?.formats ?? [], runtime: exportRuntimeStatus() } })
    const format = exportMatch[2] as ReviewExportFormat
    if (!source?.formats.includes(format)) return respondJson(response, 409, { ok: false, code: 'EXPORT_UNAVAILABLE', message: 'This format is unavailable for the selected artifact.' })
    try {
      const output = await createReviewExport(run, format)
      response.writeHead(200, {
        'Content-Type': format === 'pdf' ? 'application/pdf' : format === 'png' ? 'image/png' : 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'Content-Disposition': `attachment; filename="${encodeURIComponent(output.filename)}"; filename*=UTF-8''${encodeURIComponent(output.filename)}`,
        'Content-Length': statSync(output.path).size,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff'
      })
      response.end(readFileSync(output.path))
      return
    } catch (error) { if (error instanceof ReviewStorageError) throw error;
      return respondJson(response, 500, error instanceof ExportRuntimeError ? error.result : { ok: false, code: 'EXPORT_FAILED', message: error instanceof Error ? error.message : 'Export failed.' })
    }
  }
  if (url.pathname === '/api/compare') {
    const before = store.get(url.searchParams.get('before') ?? '')
    const after = store.get(url.searchParams.get('after') ?? '')
    if (!before || !after) return respondJson(response, 404, { ok: false, code: 'RUN_NOT_FOUND', message: 'Both review runs must exist.' })
    if (before.kind !== after.kind) return respondJson(response, 400, { ok: false, code: 'ARTIFACT_KIND_MISMATCH', message: 'Compare two artifacts of the same kind.' })
    return respondJson(response, 200, { ok: true, value: {
      beforeRunId: before.runId, afterRunId: after.runId,
      beforeUrl: before.artifact ? `/artifacts/${encodeURIComponent(before.runId)}/primary` : undefined,
      afterUrl: after.artifact ? `/artifacts/${encodeURIComponent(after.runId)}/primary` : undefined,
      changes: summarizeReviewChanges(after, before)
    } })
  }
  if (url.pathname === '/api/batch') return respondJson(response, 200, { ok: true, value: batchSummary(store.list()) })
  const themesMatch = /^\/api\/runs\/([^/]+)\/themes$/.exec(url.pathname)
  if (themesMatch) {
    const run = store.get(decodeURIComponent(themesMatch[1]))
    if (!run) return respondJson(response, 404, { ok: false, code: 'RUN_NOT_FOUND', message: 'Review run not found.' })
    const source = reviewExportSource(run)
    const isPoster = source?.kind === 'poster'
    if (run.kind === 'article') return respondJson(response, 200, { ok: true, value: { targetPath: null, currentTheme: null, themes: [] } })
    const themes = isPoster
      ? POSTER_THEME_REGISTRY.map(theme => ({ id: theme.id, label: theme.label, background: theme.tokens.background, accent: theme.tokens.accent }))
      : listThemes().map(theme => ({ id: theme.name, label: theme.name, background: theme.svg.background, accent: theme.svg.palette[0] ?? theme.svg.labelColor }))
    return respondJson(response, 200, { ok: true, value: {
      targetPath: isPoster ? 'poster.theme' : 'theme',
      currentTheme: run.artifact?.composition?.theme ?? null,
      themes
    } })
  }
  const changesMatch = /^\/api\/runs\/([^/]+)\/changes$/.exec(url.pathname)
  if (changesMatch) {
    const run = store.get(decodeURIComponent(changesMatch[1]))
    if (!run) return respondJson(response, 404, { ok: false, code: 'RUN_NOT_FOUND', message: 'Review run not found.' })
    const parent = run.parentRunId ? store.get(run.parentRunId) : undefined
    return respondJson(response, 200, { ok: true, value: summarizeReviewChanges(run, parent) })
  }
  const snapshotMatch = /^\/api\/runs\/([^/]+)\/snapshot$/.exec(url.pathname)
  if (request.method === 'GET' && snapshotMatch) {
    const run = store.get(decodeURIComponent(snapshotMatch[1]))
    if (!run?.artifact) return respondJson(response, 404, { ok: false, code: 'RUN_NOT_FOUND', message: 'Artifact not found.' })
    try { return respondJson(response, 200, { ok: true, value: readViewerSnapshot(run, artifactRoot) }) }
    catch { return respondJson(response, 200, { ok: true, value: null }) }
  }
  const p2Match = /^\/api\/runs\/([^/]+)\/(spec-map|revision-actions|visual-diff)$/.exec(url.pathname)
  if (p2Match) {
    const run = store.get(decodeURIComponent(p2Match[1]))
    if (!run) return respondJson(response, 404, { ok: false, code: 'RUN_NOT_FOUND', message: 'Review run not found.' })
    const parent = run.parentRunId ? store.get(run.parentRunId) : undefined
    const value = p2Match[2] === 'spec-map' ? artifactSpecMap(run) : p2Match[2] === 'revision-actions' ? revisionActions(run, parent) : visualDiff(run, parent)
    return respondJson(response, 200, { ok: true, value })
  }
  const evidenceMatch = /^\/api\/runs\/([^/]+)\/evidence$/.exec(url.pathname)
  if (evidenceMatch) {
    const run = store.get(decodeURIComponent(evidenceMatch[1]))
    if (!run) return respondJson(response, 404, { ok: false, code: 'RUN_NOT_FOUND', message: 'Review run not found.' })
    return respondJson(response, 200, {
      ok: true,
      value: {
        runId: run.runId,
        verified: run.artifact?.verified === true,
        coverage: run.artifact?.coverage ?? null,
        evidence: run.artifact?.evidence ?? null,
        dataQuality: run.artifact?.dataQuality ?? null,
        items: run.artifact?.evidenceItems ?? [],
        issues: run.issues
      }
    })
  }
  const runMatch = /^\/api\/runs\/([^/]+)$/.exec(url.pathname)
  if (runMatch) {
    const run = store.get(decodeURIComponent(runMatch[1]))
    return run ? respondJson(response, 200, { ok: true, value: run }) : respondJson(response, 404, { ok: false, code: 'RUN_NOT_FOUND', message: 'Review run not found.' })
  }
  const streamMatch = /^\/api\/runs\/([^/]+)\/events$/.exec(url.pathname)
  if (streamMatch) return streamEvents(response, decodeURIComponent(streamMatch[1]), store, clients)
  if (url.pathname === '/' || url.pathname === '/index.html' || /^\/(?:recurring\/[0-9a-f-]+(?:\/(?:compare|edit))?|runs\/[^/]+\/(?:edit|review|compare))$/.test(url.pathname)) return respondHtml(response, reviewViewerHtml())
  const namedArtifact = /^\/artifacts\/([^/]+)\/(primary|preview)$/.exec(url.pathname)
  if (namedArtifact) return serveNamedArtifact(request, response, decodeURIComponent(namedArtifact[1]), namedArtifact[2] as 'primary' | 'preview', store, url.searchParams.get('returnTo') ?? undefined)
  if (url.pathname.startsWith('/artifacts/')) return serveArtifact(request, response, url.pathname.slice('/artifacts/'.length), artifactRoot, url.searchParams.get('returnTo') ?? undefined)
  return respondJson(response, 404, { ok: false, code: 'NOT_FOUND', message: 'Review server route not found.' })
}
function streamEvents(response: ServerResponse, runId: string, store: ReviewStore, clients: Map<string, Set<ServerResponse>>): void {
  const run = store.get(runId)
  if (!run) return respondJson(response, 404, { ok: false, code: 'RUN_NOT_FOUND', message: 'Review run not found.' })
  response.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' })
  response.write(': ready\n\n')
  for (const event of run.events) response.write(`data: ${JSON.stringify(event)}\n\n`)
  const listeners = clients.get(runId) ?? new Set<ServerResponse>()
  listeners.add(response)
  clients.set(runId, listeners)
  const unsubscribe = store.on(runId, (event: ReviewEvent) => {
    if (!response.writableEnded) response.write(`data: ${JSON.stringify(event)}\n\n`)
  })
  response.on('close', () => { unsubscribe(); listeners.delete(response); if (!listeners.size) clients.delete(runId) })
}
function serveArtifact(request: IncomingMessage, response: ServerResponse, encodedPath: string, artifactRoot: string, returnTo?: string): void {
  const requested = decodeURIComponent(encodedPath)
  const absolute = resolve(artifactRoot, requested)
  const rel = relative(artifactRoot, absolute)
  if (rel.startsWith('..') || isAbsolute(rel)) return respondJson(response, 403, { ok: false, code: 'ARTIFACT_PATH_FORBIDDEN', message: 'Artifact is outside the review root.' })
  if (!existsSync(absolute) || !statSync(absolute).isFile()) return respondJson(response, 404, { ok: false, code: 'ARTIFACT_NOT_FOUND', message: 'Artifact not found.' })
  response.writeHead(200, { 'Content-Type': MIME_TYPES[extname(absolute).toLowerCase()] ?? 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' })
  const content = readFileSync(absolute)
  response.end(/\.html?$/i.test(absolute) ? withViewerBackLink(content.toString('utf8'), request.headers['sec-fetch-dest'] !== 'iframe', returnTo) : content)
}
function serveNamedArtifact(request: IncomingMessage, response: ServerResponse, runId: string, kind: 'primary' | 'preview', store: ReviewStore, returnTo?: string): void {
  const artifact = store.get(runId)?.artifact
  const file = kind === 'primary' ? artifact?.primaryPath : artifact?.previewPath
  if (!file) return respondJson(response, 404, { ok: false, code: 'ARTIFACT_NOT_FOUND', message: 'Artifact not found.' })
  const absolute = resolve(file)
  if (!existsSync(absolute) || !statSync(absolute).isFile()) return respondJson(response, 404, { ok: false, code: 'ARTIFACT_NOT_FOUND', message: 'Artifact not found.' })
  response.writeHead(200, { 'Content-Type': MIME_TYPES[extname(absolute).toLowerCase()] ?? 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' })
  const content = readFileSync(absolute)
  response.end(/\.html?$/i.test(absolute) ? withViewerBackLink(content.toString('utf8'), request.headers['sec-fetch-dest'] !== 'iframe', returnTo) : content)
}
function listen(server: Server, port: number): Promise<void> {
  return new Promise((resolveListen, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => { server.removeListener('error', reject); resolveListen() })
  })
}
function respondJson(response: ServerResponse, status: number, value: unknown): void {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  response.end(JSON.stringify(value))
}
function respondHtml(response: ServerResponse, html: string): void {
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
  response.end(html)
}
function readJsonBody(request: IncomingMessage): Promise<Record<string, unknown> | null> {
  return new Promise(resolveBody => {
    let body = ''
    request.setEncoding('utf8')
    request.on('data', chunk => { body += chunk; if (body.length > 512 * 1024) request.destroy() })
    request.on('end', () => { try { resolveBody(JSON.parse(body) as Record<string, unknown>) } catch { resolveBody(null) } })
    request.on('error', () => resolveBody(null))
  })
}

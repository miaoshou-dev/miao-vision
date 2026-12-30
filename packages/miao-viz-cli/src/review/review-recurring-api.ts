import type { IncomingMessage, ServerResponse } from 'node:http'
import { ReviewStorageError } from './review-atomic'
import type { ReviewStore } from './review-store'
import { details, editLatestPeriod, initializeRecurring, listRecurring, periodChanges, updateRecurring } from './review-recurring'

type Respond = (response: ServerResponse, status: number, value: unknown) => void
type ReadBody = (request: IncomingMessage) => Promise<Record<string, unknown> | null>

export async function handleRecurringRequest(request: IncomingMessage, response: ServerResponse, url: URL, root: string, store: ReviewStore, respond: Respond, readBody: ReadBody): Promise<boolean> {
  if (url.pathname === '/api/recurring' && request.method === 'GET') { respond(response, 200, { ok: true, value: listRecurring(root, store) }); return true }
  const match = /^\/api\/recurring\/([0-9a-f-]+)(?:\/(update|changes|edit))?$/.exec(url.pathname)
  if (match && request.method === 'GET' && match[2] === 'changes') {
    try { respond(response, 200, { ok: true, value: periodChanges(root, match[1], url.searchParams.get('period') ?? '', url.searchParams.get('before') ?? '') }) }
    catch (error) { respond(response, 404, { ok: false, message: error instanceof Error ? error.message : '未找到周期变化。' }) }
    return true
  }
  if (match && request.method === 'GET' && !match[2]) {
    try { respond(response, 200, { ok: true, value: details(root, match[1], store) }) }
    catch (error) { respond(response, 404, { ok: false, message: error instanceof Error ? error.message : '未找到周期报告。' }) }
    return true
  }
  if (request.method !== 'POST' || (url.pathname !== '/api/recurring' && (match?.[2] !== 'update' && match?.[2] !== 'edit'))) return false
  const host = request.headers.host ?? ''
  if (!/^127\.0\.0\.1:\d+$/.test(host) || request.headers.origin !== `http://${host}` || !request.headers['content-type']?.startsWith('application/json')) { respond(response, 403, { ok: false, code: 'ORIGIN_FORBIDDEN', message: '操作必须来自本地 Viewer。' }); return true }
  try {
    const body = await readBody(request)
    if (!body) throw new Error('请输入周期报告信息。')
    if (match?.[2] === 'edit') respond(response, 200, { ok: true, value: await editLatestPeriod(root, match[1], body, store) })
    else if (match) respond(response, 200, { ok: true, value: await updateRecurring(root, match[1], body, store, `http://${host}/`) })
    else {
      const run = typeof body.runId === 'string' ? store.get(body.runId) : undefined
      if (!run) throw new Error('请选择已有报告。')
      respond(response, 200, { ok: true, value: await initializeRecurring(root, run, body, body.dryRun === true, store) })
    }
  } catch (error) {
    if (error instanceof ReviewStorageError) throw error
    const message = error instanceof Error ? error.message : '周期报告操作失败。'
    if (match?.[2] === 'edit') {
      respond(response, 400, { ok: false, code: 'REPORT_EDIT_CONFLICT', message,
        repairHint: 'Refresh the latest period and preview a compatible chart operation before saving.' })
    } else respond(response, 400, { ok: false, code: 'RECURRING_FAILED', message })
  }
  return true
}

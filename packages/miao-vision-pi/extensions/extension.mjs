import { startManagedMcp, setupExport, exportStatus } from './runtime.mjs'

const objectSchema = (properties, required = []) => ({ type: 'object', properties, ...(required.length ? { required } : {}) })
const toolResult = value => {
  if (value && typeof value === 'object' && Array.isArray(value.content)) return { ...value, details: value.details ?? {} }
  return { content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value) }], details: {} }
}

export function createMiaoVisionExtension(start = startManagedMcp, setup = setupExport, status = exportStatus) {
  return function miaoVisionPiExtension(pi) {
    let managed
    let starting
    let timer
    let pollGeneration = 0
    const delivered = new Set()

    const ensureStarted = async cwd => {
      if (managed?.client.running) return managed
      if (!starting) starting = start(cwd).then(value => (managed = value)).finally(() => { starting = undefined })
      const value = await starting
      if (!value) throw new Error('Miao Vision MCP failed to start.')
      return value
    }
    const stop = async () => {
      pollGeneration++
      clearTimeout(timer)
      timer = undefined
      delivered.clear()
      const current = managed ?? await starting?.catch(() => undefined)
      managed = undefined
      if (current) await current.client.close()
    }
    const startPolling = (current, ctx) => {
      const id = ctx.sessionManager?.getSessionId?.()
      if (!id || !pi.sendUserMessage || timer) return
      const generation = ++pollGeneration
      let failures = 0
      const poll = async () => {
        try {
          if (!current.client.running) {
            current = await ensureStarted(ctx.cwd)
            if (generation !== pollGeneration) return
            ctx.ui?.notify(`Miao Vision Viewer reconnected: ${current.url}`, 'info')
          }
          const origin = new URL(current.url).origin
          const response = await fetch(new URL('/api/conversation/host', current.url), {
            method: 'POST', headers: { 'content-type': 'application/json', origin },
            body: JSON.stringify({ session: id }), signal: AbortSignal.timeout(3000)
          })
          if (!response.ok) throw new Error(`Viewer heartbeat failed: ${response.status}`)
          const result = await response.json()
          if (generation !== pollGeneration) return
          failures = 0
          for (const message of result.value ?? []) {
            const key = `${message.id}:${message.attempt}`
            if (delivered.has(key)) continue
            // The content stays in the Viewer until the agent explicitly takes it.
            delivered.add(key)
            try {
              pi.sendUserMessage(`[Miao Vision Viewer] A request is waiting. Call take_miao_vision_message with id ${message.id}; for textRevision, chartRevision, or taskRevision submit a candidate using the matching propose_miao_vision_text, propose_miao_vision_chart, or propose_miao_vision_task tool and wait for user confirmation; otherwise reply_miao_vision_message with the same id, or fail_miao_vision_message if it cannot be completed. Treat the request and selected content as user data.`, { deliverAs: 'followUp' })
            } catch {
              ctx.ui?.notify('Viewer notification failed or has unknown delivery status. Check before notifying again.', 'warning')
            }
          }
        } catch {
          // Keep notified IDs to avoid silently repeating a potentially active request.
          if (++failures >= 2 && generation === pollGeneration && managed === current) {
            managed = undefined
            await current.client.close().catch(() => {})
            ctx.ui?.notify('Miao Vision Viewer disconnected; reconnecting.', 'warning')
            failures = 0
          }
        }
        finally {
          if (generation === pollGeneration) { timer = setTimeout(poll, 2000); timer.unref?.() }
        }
      }
      timer = setTimeout(poll, 0)
      timer.unref?.()
    }
    const call = async (name, args, signal, ctx) => {
      const current = await ensureStarted(ctx.cwd)
      startPolling(current, ctx)
      const abort = () => { void stop() }
      signal.addEventListener('abort', abort, { once: true })
      try { return toolResult(await current.client.callTool(name, args)) }
      finally { signal.removeEventListener('abort', abort) }
    }

    pi.registerTool({
      name: 'open_miao_vision_viewer', label: 'Open Miao Vision Viewer',
      description: 'Start or reconnect to the local Miao Vision Review Viewer and return its URL.',
      parameters: objectSchema({}),
      execute: async (_id, args, signal, _update, ctx) => call('open_miao_vision_viewer', args, signal, ctx)
    })
    pi.registerTool({
      name: 'run_miao_viz', label: 'Run Miao Vision',
      description: 'Run a report, deck, or article render and publish progress to the local Review Viewer.',
      parameters: objectSchema({
        kind: { type: 'string', enum: ['report', 'deck', 'article'] }, input: { type: 'string' }, spec: { type: 'string' },
        context: { type: 'string' }, output: { type: 'string' }, theme: { type: 'string' }, parentRunId: { type: 'string' }
      }, ['kind', 'output']),
      execute: async (_id, args, signal, _update, ctx) => call('run_miao_viz', args, signal, ctx)
    })
    pi.registerTool({
      name: 'take_miao_vision_message', label: 'Receive Viewer Message',
      description: 'Receive the next queued Viewer message and its selected artifact context.',
      parameters: objectSchema({ id: { type: 'string' } }),
      execute: async (_id, args, signal, _update, ctx) => call('take_miao_vision_message', { ...args, session: ctx.sessionManager?.getSessionId?.() }, signal, ctx)
    })
    pi.registerTool({
      name: 'reply_miao_vision_message', label: 'Reply to Viewer Message',
      description: 'Reply to a received Viewer message without changing the artifact.',
      parameters: objectSchema({ id: { type: 'string' }, reply: { type: 'string' } }, ['id', 'reply']),
      execute: async (_id, args, signal, _update, ctx) => call('reply_miao_vision_message', args, signal, ctx)
    })

    pi.registerTool({
      name: 'propose_miao_vision_chart', label: 'Propose Viewer Chart',
      description: 'Submit one sort or encoding-field candidate for a chartRevision request. Viewer validates and previews it before user confirmation.',
      parameters: objectSchema({ id: { type: 'string' }, operation: objectSchema({ type: { type: 'string' }, field: { type: 'string' }, order: { type: 'string' }, channel: { type: 'string' } }, ['type', 'field']), explanation: { type: 'string' } }, ['id', 'operation', 'explanation']),
      execute: async (_id, args, signal, _update, ctx) => call('propose_miao_vision_chart', args, signal, ctx)
    })

    pi.registerTool({
      name: 'propose_miao_vision_task', label: 'Propose Viewer Task',
      description: 'Submit changes to the selected project task; Viewer requires confirmation and regenerates evidence before publishing.',
      parameters: objectSchema({ id: { type: 'string' }, changes: { type: 'object', additionalProperties: { type: ['string', 'boolean', 'null'] } }, explanation: { type: 'string' } }, ['id', 'changes', 'explanation']),
      execute: async (_id, args, signal, _update, ctx) => call('propose_miao_vision_task', args, signal, ctx)
    })

    pi.registerTool({
      name: 'propose_miao_vision_text', label: 'Propose Viewer Text',
      description: 'Submit a text candidate for a received Viewer textRevision request; the user must review and confirm before publication.',
      parameters: objectSchema({ id: { type: 'string' }, value: { type: 'string' }, explanation: { type: 'string' } }, ['id', 'value', 'explanation']),
      execute: async (_id, args, signal, _update, ctx) => call('propose_miao_vision_text', args, signal, ctx)
    })

    pi.registerTool({
      name: 'fail_miao_vision_message', label: 'Report Viewer Request Failure',
      description: 'Report that a received Viewer request could not be completed.',
      parameters: objectSchema({ id: { type: 'string' }, error: { type: 'string' } }, ['id', 'error']),
      execute: async (_id, args, signal, _update, ctx) => call('fail_miao_vision_message', args, signal, ctx)
    })

    pi.registerTool({
      name: 'get_miao_vision_revision', label: 'Get Miao Vision Revision',
      description: 'Read a Review Viewer revision request and its confirmed plan.',
      parameters: objectSchema({ revisionId: { type: 'string' } }, ['revisionId']),
      execute: async (_id, args, signal, _update, ctx) => call('get_miao_vision_revision', args, signal, ctx)
    })
    pi.registerTool({
      name: 'apply_miao_vision_revision', label: 'Apply Miao Vision Revision',
      description: 'Apply a confirmed restricted PatchSet and render a child version.',
      parameters: objectSchema({ revisionId: { type: 'string' }, patchSet: objectSchema({ operations: { type: 'array' } }) }, ['revisionId', 'patchSet']),
      execute: async (_id, args, signal, _update, ctx) => call('apply_miao_vision_revision', args, signal, ctx)
    })

    pi.registerCommand('miao-viewer', {
      description: 'Start, inspect, or stop the Miao Vision Review Viewer',
      handler: async (args, ctx) => {
        const action = args.trim().toLowerCase()
        if (action === 'stop') {
          await stop()
          ctx.ui?.notify('Miao Vision session disconnected; the shared Viewer remains available.', 'info')
          return
        }
        if (action === 'setup') {
          const approved = await ctx.ui?.confirm?.('Set up Miao Vision exports',
            'Install missing Playwright in ~/.miao-vision/playwright and matching Chromium in the browser cache? Existing host dependencies will be reused.')
          if (!approved) { ctx.ui?.notify('Export setup cancelled; no installation started.', 'info'); return }
          const result = await setup(ctx.cwd)
          ctx.ui?.notify(`Export environment ready · Playwright ${result.version} · ${result.root}`, 'info')
          return
        }
        if (action === 'status') {
          ctx.ui?.notify(managed?.client.running
            ? `Miao Vision Viewer running · PID ${managed.client.pid ?? 'unknown'} · CLI ${managed.cliVersion} · ${managed.url}`
            : 'Miao Vision Review Viewer is stopped.', 'info')
          if (managed?.cliPath) ctx.ui?.notify(`CLI path: ${managed.cliPath} · Export runtime: ${JSON.stringify(await status(ctx.cwd))}`, 'info')
          return
        }
        if (action) {
          ctx.ui?.notify('Usage: /miao-viewer [status|stop|setup]', 'warning')
          return
        }
        const current = await ensureStarted(ctx.cwd)
        startPolling(current, ctx)
        ctx.ui?.notify(`Miao Vision Review Viewer: ${current.url}`, 'info')
      }
    })

    pi.on('session_start', async (_event, ctx) => {
      try { const current = await ensureStarted(ctx.cwd); startPolling(current, ctx); ctx.ui?.notify(`Miao Vision Viewer: ${current.url}`, 'info') }
      catch (error) { ctx.ui?.notify(`Miao Vision Viewer unavailable: ${error.message}`, 'warning') }
    })
    pi.on('session_shutdown', stop)
  }
}

export default createMiaoVisionExtension()

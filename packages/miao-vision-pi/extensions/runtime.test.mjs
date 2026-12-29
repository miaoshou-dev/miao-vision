import assert from 'node:assert/strict'
import test from 'node:test'
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resolveCli } from './runtime.mjs'

test('Pi accepts compatible non-recommended global CLI and requires Viewer capability', { skip: process.platform === 'win32' }, () => {
  const root = mkdtempSync(join(tmpdir(), 'pi-global-cli-'))
  const executable = join(root, 'miao-viz')
  const original = process.env.PATH
  try {
    process.env.PATH = `${root}:${original}`
    writeFileSync(executable, '#!/bin/sh\nif [ "$1" = "--version" ]; then echo 0.9.5; else echo "$*"; fi\n')
    chmodSync(executable, 0o755)
    assert.equal(resolveCli().version, '0.9.5')
    writeFileSync(executable, '#!/bin/sh\ncase "$1" in --version) echo 0.9.5;; review) exit 1;; *) echo "$*";; esac\n')
    assert.throws(() => resolveCli(), /capabilities required/)
  } finally { process.env.PATH = original; rmSync(root, { recursive: true, force: true }) }
})

test('Pi shares Viewer and restores retry and confirmed revisions after Viewer restart', { skip: process.platform === 'win32', timeout: 60000 }, async () => {
  const { startManagedMcp } = await import('./runtime.mjs')
  const { createHash } = await import('node:crypto')
  const { spawn, spawnSync } = await import('node:child_process')
  const { McpProcessClient } = await import('./mcp-client.mjs')
  const { resolve } = await import('node:path')
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'pi-shared-viewer-')))
  symlinkSync(resolve('node_modules'), join(root, 'node_modules'), 'dir')
  const originalPath = process.env.PATH, originalUrl = process.env.MIAO_VISION_VIEWER_URL, originalHome = process.env.MIAO_VISION_HOME, originalPlaywrightRoot = process.env.MIAO_VIZ_PLAYWRIGHT_ROOT
  process.env.PATH = `${resolve('node_modules/.bin')}:${originalPath}`
  delete process.env.MIAO_VISION_VIEWER_URL
  process.env.MIAO_VISION_HOME = join(root, 'test-home')
  process.env.MIAO_VIZ_PLAYWRIGHT_ROOT = process.cwd()
  const port = 20000 + createHash('sha256').update(root).digest().readUInt32BE(0) % 40000
  const key = createHash('sha256').update(root).digest('hex').slice(0, 16)
  const legacy = join(tmpdir(), 'miao-vision-review', key)
  mkdirSync(legacy, { recursive: true })
  writeFileSync(join(legacy, 'runs.json'), JSON.stringify({ runs: [{ runId: 'legacy-run', kind: 'report', title: 'Legacy', status: 'ready', startedAt: new Date().toISOString(), events: [], issues: [] }], revisions: [] }))
  writeFileSync(join(legacy, 'conversations.json'), JSON.stringify([{ id: 'legacy-message', runId: 'legacy-run', text: 'Persist me', status: 'waiting', targets: [], createdAt: new Date().toISOString() }]))
  writeFileSync(join(legacy, 'hosts.json'), JSON.stringify({ 'legacy-run': 'legacy-session' }))
  writeFileSync(join(legacy, 'workflows.json'), JSON.stringify({ 'legacy-run': { kind: 'article', input: join(root, 'legacy.md'), output: join(root, 'legacy.html') } }))
  let processes = [], identity, otherClient
  try {
    processes = await Promise.all([startManagedMcp(root), startManagedMcp(root)])
    assert.equal(processes[0].url, processes[1].url)
    identity = await (await fetch(`http://127.0.0.1:${port}/`)).json()
    assert.equal(identity.root, root)
    assert.equal(identity.url, processes[0].url)
    assert.equal((await (await fetch(`${identity.url}api/conversation?runId=legacy-run`)).json()).value[0].id, 'legacy-message')
    assert.equal((await (await fetch(`${identity.url}api/conversation/host?runId=legacy-run`)).json()).value.bound, true)
    assert.ok(JSON.parse(readFileSync(join(identity.storage, 'workflows.json'), 'utf8'))['legacy-run'])
    rmSync(legacy, { recursive: true, force: true })
    const deckSpec = join(root, 'deck.yaml')
    copyFileSync(resolve('packages/miao-viz-cli/examples/sales-deck.yaml'), deckSpec)
    const result = await processes[0].client.callTool('run_miao_viz', { kind: 'deck', input: resolve('packages/miao-viz-cli/examples/sales.csv'), spec: deckSpec, output: join(root, 'deck.html') })
    const runId = JSON.parse(result.content[0].text).runId
    const map = await (await fetch(`${identity.url}api/runs/${runId}/spec-map`)).json()
    const target = map.value.items.find(item => item.kind === 'chart' && item.title)
    assert.ok(target)
    const post = async (path, body) => {
      const response = await fetch(identity.url + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: new URL(identity.url).origin }, body: JSON.stringify(body) })
      const data = await response.json()
      assert.equal(response.ok, true, JSON.stringify(data))
      return data.value
    }
    const textTarget = map.value.items.find(item => item.kind === 'slideTitle' && item.directEdit)
    assert.ok(textTarget)
    const message = await post('api/conversation', { runId, text: 'Clarify this title', targets: [textTarget], textRevision: true })
    const received = await processes[0].client.callTool('take_miao_vision_message', { id: message.id })
    assert.equal(JSON.parse(received.content[0].text).textRevision.state, 'waiting')
    const proposed = await processes[0].client.callTool('propose_miao_vision_text', { id: message.id, value: 'Clearer title', explanation: 'Clarifies the topic' })
    const candidateDigest = JSON.parse(proposed.content[0].text).textRevision.candidate.digest
    const revision = await post(`api/runs/${runId}/revisions`, { instruction: 'Update the chart title', targets: [target] })
    const revisionId = revision.request.revisionId
    await post(`api/revisions/${revisionId}/confirm`, {})
    const caller = join(root, 'other-cwd')
    mkdirSync(caller)
    copyFileSync(deckSpec, join(caller, 'deck.yaml'))
    copyFileSync(resolve('packages/miao-viz-cli/examples/sales.csv'), join(caller, 'sales.csv'))
    const attached = spawn(process.execPath, [resolve('packages/miao-viz-cli/dist/cli.cjs'), 'review', 'mcp', '--review-url', identity.url], { cwd: caller, stdio: ['pipe', 'pipe', 'pipe'] })
    otherClient = new McpProcessClient(attached)
    await otherClient.initialize()
    const relativeResult = await otherClient.callTool('run_miao_viz', { kind: 'deck', input: 'sales.csv', spec: 'deck.yaml', output: 'relative.html' })
    const relativeRunId = JSON.parse(relativeResult.content[0].text).runId
    const relativeMap = (await (await fetch(`${identity.url}api/runs/${relativeRunId}/spec-map`)).json()).value
    const chartTarget = relativeMap.items.find(item => item.kind === 'chart' && item.slideIndex === 1)
    const chartMessage = await post('api/conversation', { runId: relativeRunId, text: 'Reverse the chart order', targets: [chartTarget], chartRevision: true })
    await otherClient.callTool('take_miao_vision_message', { id: chartMessage.id })
    const chartProposed = await otherClient.callTool('propose_miao_vision_chart', { id: chartMessage.id, operation: { type: 'sort', field: 'month', order: 'desc' }, explanation: 'Show latest first' })
    const chartDigest = JSON.parse(chartProposed.content[0].text).chartRevision.candidate.digest
    await otherClient.close()
    const missingInput = join(root, 'missing.csv')
    let failedRunId
    try {
      await processes[0].client.callTool('run_miao_viz', { kind: 'deck', input: missingInput, spec: deckSpec, output: join(root, 'failed.html') })
      assert.fail('The run with a missing input should fail')
    } catch (error) {
      failedRunId = /Workflow (run-[\w-]+) failed/.exec(error.message)?.[1]
      assert.ok(failedRunId, error.message)
    }
    process.kill(identity.pid, 'SIGTERM')
    for (let attempt = 0; attempt < 100; attempt++) {
      try { await fetch(`http://127.0.0.1:${port}/`) } catch { break }
      await new Promise(resolveWait => setTimeout(resolveWait, 50))
    }
    const reconnected = await startManagedMcp(root)
    processes.push(reconnected)
    identity = await (await fetch(`http://127.0.0.1:${port}/`)).json()
    assert.equal((await (await fetch(`${identity.url}api/conversation?runId=legacy-run`)).json()).value[0].id, 'legacy-message')
    assert.equal((await (await fetch(`${identity.url}api/conversation/host?runId=legacy-run`)).json()).value.bound, true)
    const restoredText = (await (await fetch(`${identity.url}api/conversation?runId=${runId}`)).json()).value.find(item => item.id === message.id)
    assert.equal(restoredText.textRevision.state, 'candidate')
    const confirmedText = await post('api/conversation/confirm-text', { id: message.id, digest: candidateDigest })
    assert.equal(confirmedText.textRevision.state, 'completed')
    assert.equal((await (await fetch(`${identity.url}api/runs/${confirmedText.textRevision.childRunId}`)).json()).value.parentRunId, runId)
    const restoredChart = (await (await fetch(`${identity.url}api/conversation?runId=${relativeRunId}`)).json()).value.find(item => item.id === chartMessage.id)
    assert.equal(restoredChart.chartRevision.state, 'candidate')
    const confirmedChart = await post('api/conversation/confirm-chart', { id: chartMessage.id, digest: chartDigest })
    assert.equal(confirmedChart.chartRevision.state, 'completed')
    assert.equal((await (await fetch(`${identity.url}api/runs/${confirmedChart.chartRevision.childRunId}`)).json()).value.parentRunId, relativeRunId)
    const missing = await fetch(`${identity.url}api/runs/${failedRunId}/retry`, { method: 'POST' })
    assert.equal(missing.status, 409)
    assert.equal((await missing.json()).code, 'RETRY_FAILED')
    copyFileSync(resolve('packages/miao-viz-cli/examples/sales.csv'), missingInput)
    const recovered = await post(`api/runs/${failedRunId}/retry`, {})
    assert.equal((await (await fetch(`${identity.url}api/runs/${recovered.runId}`)).json()).value.parentRunId, failedRunId)
    const relativeRetry = await post(`api/runs/${relativeRunId}/retry`, {})
    assert.equal((await (await fetch(`${identity.url}api/runs/${relativeRetry.runId}`)).json()).value.artifact.primaryPath, join(caller, 'relative.html'))
    const retry = await post(`api/runs/${runId}/retry`, {})
    assert.ok(retry.runId)
    assert.equal((await (await fetch(`${identity.url}api/runs/${retry.runId}`)).json()).value.parentRunId, runId)
    const applied = await reconnected.client.callTool('apply_miao_vision_revision', { revisionId, patchSet: { operations: [{ op: 'replace', path: target.path + '.title', value: 'Updated title' }] } })
    assert.equal(JSON.parse(applied.content[0].text).plan.status, 'applied')
    const second = spawnSync(resolve('node_modules/.bin/miao-viz'), ['review', 'serve', '--port', '0', '--artifact-root', root], { encoding: 'utf8', timeout: 5000 })
    assert.notEqual(second.status, 0)
    await Promise.all(processes.map(item => item.client.close()))
    assert.equal((await fetch(identity.url + 'api/health')).status, 200)
    process.kill(identity.pid, 'SIGTERM')
    for (let attempt = 0; attempt < 100; attempt++) {
      try { await fetch(`http://127.0.0.1:${port}/`) } catch { break }
      await new Promise(resolveWait => setTimeout(resolveWait, 50))
    }
    const workflowPath = join(identity.storage, 'workflows.json')
    assert.ok(readFileSync(`${workflowPath}.bak`, 'utf8').includes('legacy-run'))
    writeFileSync(workflowPath, '{broken')
    await assert.rejects(startManagedMcp(root), error => error.message.includes(workflowPath) && error.message.includes('.bak'))
    assert.equal(readFileSync(workflowPath, 'utf8'), '{broken')
    renameSync(workflowPath, `${workflowPath}.corrupt`)
    copyFileSync(`${workflowPath}.bak`, workflowPath)
    const restored = await startManagedMcp(root)
    processes.push(restored)
    identity = await (await fetch(`http://127.0.0.1:${port}/`)).json()
    assert.equal((await fetch(`${identity.url}api/health`)).status, 200)
    assert.equal(readFileSync(`${workflowPath}.corrupt`, 'utf8'), '{broken')
  } finally {
    await Promise.all(processes.map(item => item.client.close()))
    await otherClient?.close()
    if (identity?.pid) { try { process.kill(identity.pid, 'SIGTERM') } catch {} }
    process.env.PATH = originalPath
    if (originalPlaywrightRoot === undefined) delete process.env.MIAO_VIZ_PLAYWRIGHT_ROOT
    else process.env.MIAO_VIZ_PLAYWRIGHT_ROOT = originalPlaywrightRoot
    if (originalHome === undefined) delete process.env.MIAO_VISION_HOME
    else process.env.MIAO_VISION_HOME = originalHome
    if (originalUrl === undefined) delete process.env.MIAO_VISION_VIEWER_URL
    else process.env.MIAO_VISION_VIEWER_URL = originalUrl
    rmSync(legacy, { recursive: true, force: true })
    rmSync(root, { recursive: true, force: true })
  }
})

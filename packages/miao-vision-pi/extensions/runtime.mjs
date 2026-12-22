import { existsSync, realpathSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawn, spawnSync } from 'node:child_process'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { McpProcessClient } from './mcp-client.mjs'

const extensionDir = dirname(fileURLToPath(import.meta.url))

export function resolveCheckScript() {
  const candidates = [
    resolve(extensionDir, '../skills/miao-vision/scripts/check-miao-viz.mjs'),
    resolve(extensionDir, '../../../skills/miao-vision/scripts/check-miao-viz.mjs')
  ]
  return candidates.find(existsSync)
}

export function resolveCli() {
  const script = resolveCheckScript()
  if (!script) throw new Error('Bundled Miao Vision CLI checker was not found. Reinstall @miao-vision/pi.')
  const result = spawnSync(process.execPath, [script, '--viewer', '--print-path'], { encoding: 'utf8' })
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || 'Compatible miao-viz CLI was not found.').trim()
    throw new Error(detail)
  }
  const executable = result.stdout.trim()
  if (!executable) throw new Error('Miao Vision CLI checker returned an empty executable path.')
  // Windows npm shims must be launched through the installed Node entry.
  const call = process.platform === 'win32' && /\.(cmd|bat)$/i.test(executable)
    ? { command: process.execPath, args: [resolve(dirname(executable), 'node_modules/@miao-vision/cli/dist/cli.cjs'), '--version'] }
    : { command: executable, args: ['--version'] }
  const version = spawnSync(call.command, call.args, { encoding: 'utf8' })
  return { executable, version: version.status === 0 ? version.stdout.trim() : 'unknown' }
}

async function sharedViewer(cwd, executable, cli) {
  const root = realpathSync(resolve(cwd))
  const digest = createHash('sha256').update(root).digest()
  const port = 20000 + digest.readUInt32BE(0) % 40000
  const home = process.env.MIAO_VISION_HOME ? resolve(process.env.MIAO_VISION_HOME) : join(homedir(), '.miao-vision')
  const storage = join(home, 'review', digest.toString('hex').slice(0, 16))
  const discover = async () => {
    let response
    try { response = await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(500) }) }
    catch { return undefined }
    let identity
    try { identity = await response.json() } catch { throw new Error('Viewer discovery port is occupied by another service.') }
    if (identity?.service !== 'miao-vision-review' || identity.root !== root || !/^http:\/\/127\.0\.0\.1:\d+\/$/.test(identity.url)) throw new Error('Viewer discovery port belongs to another project or service.')
    if (identity.storage !== storage) throw new Error(`The running Viewer uses a different storage location (${identity.storage ?? 'unknown'}). Stop it before changing MIAO_VISION_HOME.`)
    try { if (!(await fetch(new URL('/api/health', identity.url), { signal: AbortSignal.timeout(500) })).ok) return undefined } catch { return undefined }
    return identity.url
  }
  const existing = await discover()
  if (existing) return existing
  const invocation = cli.cliInvocation(executable, ['review', 'serve', '--port', '0', '--artifact-root', root])
  const daemon = spawn(invocation.command, invocation.args, { cwd: root, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, MIAO_VIZ_PLAYWRIGHT_ROOT: resolve(extensionDir, '..') } })
  let detail = '', exited = false
  daemon.stdout.on('data', chunk => { detail = (detail + String(chunk)).slice(-8000) })
  daemon.stderr.on('data', chunk => { detail = (detail + String(chunk)).slice(-8000) })
  daemon.on('error', error => { detail = error.message; exited = true })
  daemon.on('exit', () => { exited = true })
  daemon.stdout.unref?.(); daemon.stderr.unref?.(); daemon.unref()
  for (let attempt = 0; attempt < 100; attempt++) {
    await new Promise(resolveWait => setTimeout(resolveWait, 100))
    const url = await discover()
    if (url) return url
    if (exited && attempt >= 10) break
  }
  let message = detail.trim()
  try { const parsed = JSON.parse(message); message = parsed.message ?? parsed.error?.message ?? message } catch {}
  throw new Error(`Unable to start the shared Miao Vision Viewer. ${message || 'Check the CLI and discovery port.'}`)
}

export async function startManagedMcp(cwd) {
  const cli = resolveCli()
  const helpers = await runtimeHelpers()
  const viewerUrl = process.env.MIAO_VISION_VIEWER_URL ?? await sharedViewer(cwd, cli.executable, helpers.cli)
  const args = ['review', 'mcp', '--review-url', viewerUrl]
  const invocation = helpers.cli.cliInvocation(cli.executable, args)
  const child = spawn(invocation.command, invocation.args, {
    cwd,
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env, MIAO_VIZ_PLAYWRIGHT_ROOT: resolve(extensionDir, '..') }
  })
  const client = new McpProcessClient(child)
  try {
    const initialized = await client.initialize()
    const opened = await client.callTool('open_miao_vision_viewer', {})
    const text = opened?.content?.find?.(item => item?.type === 'text')?.text ?? ''
    const url = /https?:\/\/127\.0\.0\.1:\d+\//.exec(text)?.[0]
    if (!url) throw new Error('Miao Vision MCP did not return a Viewer URL.')
    return { client, url, cliPath: cli.executable, exportRuntime: helpers.exports.exportRuntimeStatus({ cwd, hostRoot: resolve(extensionDir, '..') }), cliVersion: initialized?.serverInfo?.version ?? cli.version }
  } catch (error) {
    await client.close()
    throw error
  }
}

async function runtimeHelpers() {
  const checker = resolveCheckScript()
  if (!checker) throw new Error('Bundled runtime helpers were not found. Reinstall @miao-vision/pi.')
  const base = dirname(checker)
  return {
    cli: await import(pathToFileURL(resolve(base, 'cli-runtime.mjs')).href),
    exports: await import(pathToFileURL(resolve(base, 'export-runtime.mjs')).href),
    setup: await import(pathToFileURL(resolve(base, 'setup-export.mjs')).href)
  }
}

export async function exportStatus(cwd) {
  const helpers = await runtimeHelpers()
  return helpers.exports.exportRuntimeStatus({ cwd, hostRoot: resolve(extensionDir, '..') })
}

export async function setupExport(cwd) {
  const helpers = await runtimeHelpers()
  return helpers.setup.setupExport({ cwd, hostRoot: resolve(extensionDir, '..'), install: true })
}

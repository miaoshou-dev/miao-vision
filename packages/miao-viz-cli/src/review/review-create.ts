import { writeViewerSnapshot } from './review-snapshot'
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { copyFileSync, mkdirSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { extname, isAbsolute, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { TEMPLATE_REGISTRY, templateInfo } from '../report-template-registry'

const execFileAsync = promisify(execFile)
const patterns = ['executive-brief', 'business-review'] as const
export type CreateKind = 'report' | 'poster' | 'deck' | 'project'
export interface CreateRequest {
  kind: CreateKind
  input: string
  intent: string
  template: string
  projectConfig?: string
  periodStart?: string
  periodEnd?: string
}

export function viewerTemplates() {
  return {
    report: TEMPLATE_REGISTRY.filter(t => t.layoutPreset !== 'poster' && t.id !== 'project-periodic').map(templateInfo),
    poster: TEMPLATE_REGISTRY.filter(t => t.layoutPreset === 'poster').map(templateInfo),
    project: TEMPLATE_REGISTRY.filter(t => t.id === 'project-periodic').map(templateInfo),
    deck: patterns.map(id => ({ id, bestFor: [id === 'business-review' ? 'Business review' : 'Executive brief'], requires: [] }))
  }
}

export function parseCreateRequest(value: unknown): CreateRequest {
  if (!value || typeof value !== 'object') throw new Error('Creation request is required.')
  const input = value as Record<string, unknown>
  if (!['report', 'poster', 'deck', 'project'].includes(String(input.kind))) throw new Error('Invalid artifact type.')
  const kind = input.kind as CreateKind
  for (const key of ['input', 'intent', 'template'] as const) {
    if (typeof input[key] !== 'string' || !input[key].trim() || input[key].length > 4096) throw new Error(`${key} is required.`)
  }
  if (!isAbsolute(input.input as string)) throw new Error('Input must be an absolute local path.')
  if (!viewerTemplates()[kind].some(t => t.id === input.template)) throw new Error('Template does not belong to the selected artifact type.')
  if (kind === 'project') {
    if (typeof input.projectConfig !== 'string' || !isAbsolute(input.projectConfig)) throw new Error('Project configuration must be an absolute local path.')
    if (![input.periodStart, input.periodEnd].every(v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v))) throw new Error('Project period dates are required (YYYY-MM-DD).')
  }
  return input as unknown as CreateRequest
}

function localFile(path: string): string {
  const resolved = realpathSync(path)
  if (!statSync(resolved).isFile()) throw new Error('Input must be a local file.')
  return resolved
}

export async function createViewerArtifact(request: CreateRequest, artifactRoot: string, viewerUrl: string, cliPath = process.argv[1]) {
  if (!cliPath) throw new Error('CLI executable is unavailable.')
  const originalInput = localFile(request.input)
  const originalConfig = request.kind === 'project' ? localFile(request.projectConfig!) : undefined
  const root = resolve(artifactRoot)
  const directory = join(root, '.miao-viewer', randomUUID())
  mkdirSync(directory, { recursive: true })
  const input = join(directory, 'input' + extname(originalInput).toLowerCase())
  copyFileSync(originalInput, input)
  const config = originalConfig ? join(directory, 'project-config.json') : undefined
  if (config && originalConfig) copyFileSync(originalConfig, config)
  writeViewerSnapshot(directory, input, config ? { config, start: request.periodStart!, end: request.periodEnd! } : undefined)
  const context = join(directory, 'context.json'), profile = join(directory, 'profile.json')
  const spec = join(directory, 'spec.yaml'), output = join(directory, 'artifact.html')
  const runId = `viewer-${randomUUID()}`
  const projectArgs = config ? ['--project-config', config, '--period-start', request.periodStart!, '--period-end', request.periodEnd!] : []
  async function command(args: string[]) {
    const native = /(?:\/\$bunfs\/|^B:\\~BUN\\)/.test(cliPath!)
    try {
      const { stdout } = await execFileAsync(process.execPath, native ? args : [cliPath!, ...args], { maxBuffer: 16 * 1024 * 1024, timeout: 120000 })
      const result = JSON.parse(stdout.trim()) as { ok?: boolean; message?: string; code?: string }
      if (!result.ok) throw new Error(result.message || result.code || 'Command failed.')
      return result
    } catch (error) {
      const failure = error as { stdout?: string; stderr?: string; message?: string }
      try { const parsed = JSON.parse(failure.stdout || '') as { message?: string }; if (parsed.message) throw new Error(parsed.message) } catch (parsedError) { if (parsedError instanceof Error && !(parsedError instanceof SyntaxError)) throw parsedError }
      throw new Error(failure.stderr?.trim() || failure.message || 'Command failed.')
    }
  }
  await command(['data', 'analyze', input, '--intent', request.intent, '--output', context, ...projectArgs])
  if (request.kind === 'deck') {
    await command(['deck', 'instantiate', request.template, '--context', context, '--output', spec])
    await command(['deck', 'validate', '--spec', spec, '--context', context])
  } else {
    const result = await command(['data', 'profile', input])
    writeFileSync(profile, JSON.stringify(result), 'utf8')
    await command(['spec', 'template', 'instantiate', request.template, '--context', context, '--output', spec])
    await command(['spec', 'validate', '--spec', spec, '--profile', profile, '--context', context, '--verify'])
  }
  const kind = request.kind === 'deck' ? 'deck' : 'report'
  await command(['render', kind, '--input', input, '--spec', spec, '--context', context, '--output', output, '--review-url', viewerUrl, '--review-run-id', runId, ...projectArgs])
  return { runId, output, spec, context }
}

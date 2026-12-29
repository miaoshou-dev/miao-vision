import { writeViewerSnapshot } from './review-snapshot'
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { copyFileSync, mkdirSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { extname, isAbsolute, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { TEMPLATE_REGISTRY, templateInfo } from '../report-template-registry'

const execFileAsync = promisify(execFile)
const patterns = ['executive-brief', 'business-review'] as const
const templateCopy: Record<string, { name: string, description: string }> = {
  'snapshot-overview': { name: '静态对比与排名', description: '比较关键指标和类别排名，适合没有日期字段的数据' },
  'trend-ranking-overview': { name: '趋势与排名', description: '查看指标随时间的变化，并比较类别排名' },
  'full-detail-report': { name: '完整经营分析', description: '汇总关键指标、趋势、排名和明细表' },
  'composition-review': { name: '占比构成分析', description: '拆解总量在不同类别中的占比' },
  'executive-scorecard': { name: '目标达成概览', description: '集中查看关键指标和目标完成情况' },
  'distribution-diagnostics': { name: '数值分布诊断', description: '查看数值区间、分布形态和组间差异' },
  'conversion-journey': { name: '转化流程分析', description: '比较流程各阶段的数量和转化' },
  'variance-bridge': { name: '变化来源拆解', description: '查看各类别对总量变化的贡献' },
  'cohort-comparison': { name: '分组趋势对比', description: '比较不同群体随时间的表现' },
  'relationship-analysis': { name: '指标关联分析', description: '探索两个数值指标之间的关系' },
  'data-poster-trend': { name: '趋势海报', description: '用单页展示指标随时间的变化' },
  'content-poster-timeline': { name: '事件时间线', description: '按时间整理事件、阶段或产品历程' },
  'data-poster-share': { name: '构成占比海报', description: '展示不同类别对整体的占比' },
  'data-poster-ranking': { name: '类别排名海报', description: '按指标高低排列类别' },
  'data-poster-comparison': { name: '并列对比海报', description: '并排比较类别或两项指标' },
  'data-poster-flow': { name: '流程转化海报', description: '展示流程阶段和逐步转化' },
  'data-poster-geo': { name: '地理分布海报', description: '按地区展示和比较指标' },
  'executive-brief': { name: '高管简报', description: '快速汇报关键结果和行动重点' },
  'business-review': { name: '经营复盘', description: '回顾业务表现、趋势和主要变化' },
  'project-periodic': { name: '项目周期报告', description: '汇总项目进度、里程碑和状态' }
}

function viewerTemplateInfo(template: Parameters<typeof templateInfo>[0]) {
  return { ...templateInfo(template), ...templateCopy[template.id] }
}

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
    report: TEMPLATE_REGISTRY.filter(t => t.layoutPreset !== 'poster' && t.id !== 'project-periodic').map(viewerTemplateInfo),
    poster: TEMPLATE_REGISTRY.filter(t => t.layoutPreset === 'poster').map(viewerTemplateInfo),
    project: TEMPLATE_REGISTRY.filter(t => t.id === 'project-periodic').map(viewerTemplateInfo),
    deck: patterns.map(id => ({ id, ...templateCopy[id], bestFor: [id === 'business-review' ? 'Business review' : 'Executive brief'], requires: [] }))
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

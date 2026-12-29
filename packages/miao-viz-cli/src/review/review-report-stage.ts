import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import * as YAML from 'yaml'
import type { ReviewRunSnapshot } from './review-events'
import type { ReviewStore } from './review-store'
import { captureDeckPublication } from './review-deck-publication'
import { escapeHtml } from '../infographic/primitives/svg'
import { replaceReportText } from './review-report-text'
import { recoverReportSources } from './review-report-recovery'

const hash = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex')
const exec = promisify(execFile)

/** Fail closed unless every recorded source still matches the published report. */
export function reportSources(run: ReviewRunSnapshot) {
  if (run.kind !== 'report') throw new Error('此作品不是报告。')
  const c = recoverReportSources(run)
  if (!c.sourceSpecPath || !c.sourceInputPath || !c.sourceContextPath) throw new Error('缺少版本来源文件，无法按校验值恢复，请重新生成报告。')
  const verify = () => {
    const missing = [[c.sourceSpecPath, '源 Spec'], [c.sourceInputPath, '原始输入'], [c.sourceContextPath, '分析上下文'], ...(c.sourceProjectConfigPath ? [[c.sourceProjectConfigPath, '项目配置']] : [])].filter(([path]) => !existsSync(path!)).map(([, name]) => name)
    if (missing.length) throw new Error(`无法读取${missing.join('、')}，请恢复原始文件或重新生成报告。`)
    if (hash(c.sourceSpecPath!) !== c.sourceSpecHash || hash(c.sourceInputPath!) !== c.sourceInputHash || hash(c.sourceContextPath!) !== c.sourceContextHash) throw new Error('报告来源已变化，请重新生成后再修改。')
    if (c.sourceProjectConfigPath && (!c.sourceProjectConfigHash || !c.sourceProjectPeriod || hash(c.sourceProjectConfigPath) !== c.sourceProjectConfigHash)) throw new Error('项目配置已变化或周期缺失，请重新生成报告。')
  }
  verify()
  return { composition: c, verify }
}

/** Re-render a title change privately, validate it, and atomically register a child. */
export async function publishReportText(run: ReviewRunSnapshot, store: ReviewStore, root: string, path: string, original: string, value: string, runId: string, cliPath = process.argv[1]) {
  if (!cliPath) throw new Error('CLI 不可用。')
  const { composition: c, verify } = reportSources(run)
  const source = c.sourceSpecPath!, raw = readFileSync(source, 'utf8')
  const doc = extname(source).toLowerCase() === '.json' ? JSON.parse(raw) : YAML.parse(raw)
  if (!doc || doc.layout?.preset === 'poster') throw new Error('来源已变化，无法发布。')
  replaceReportText(doc, path, original, value)
  const base = join(resolve(root), '.miao-viewer'); mkdirSync(base, { recursive: true })
  const directory = join(base, randomUUID()); mkdirSync(directory)
  const spec = join(directory, 'spec.yaml'), input = join(directory, 'input' + extname(c.sourceInputPath!)), context = join(directory, 'context.json'), profile = join(directory, 'profile.json'), output = join(directory, 'artifact.html')
  let published = false
  try {
    copyFileSync(c.sourceInputPath!, input); copyFileSync(c.sourceContextPath!, context)
    const snapshot = join(dirname(source), 'viewer-snapshot.json')
    if (existsSync(snapshot)) copyFileSync(snapshot, join(directory, 'viewer-snapshot.json'))
    if (hash(input) !== c.sourceInputHash || hash(context) !== c.sourceContextHash) throw new Error('暂存来源与基准不一致。')
    writeFileSync(spec, YAML.stringify(doc))
    const stagedSpecHash = hash(spec)
    const options = c.sourceOptions!, renderOptions = [...(options.sheet ? ['--sheet', options.sheet] : []), ...(options.limit !== undefined ? ['--limit', String(options.limit)] : []), ...(options.theme ? ['--theme', options.theme] : [])]
    let projectArgs: string[] = []
    if (c.sourceProjectConfigPath && c.sourceProjectPeriod) {
      const config = join(directory, 'project-config.json'); copyFileSync(c.sourceProjectConfigPath, config)
      if (hash(config) !== c.sourceProjectConfigHash) throw new Error('暂存项目配置与基准不一致。')
      projectArgs = ['--project-config', config, '--period-start', c.sourceProjectPeriod.start, '--period-end', c.sourceProjectPeriod.end]
    }
    const command = async (args: string[]) => {
      const native = /(?:\/\$bunfs\/|^B:\\~BUN\\)/.test(cliPath)
      try { const result = await exec(process.execPath, native ? args : [cliPath, ...args], { maxBuffer: 16 * 1024 * 1024, timeout: 120000 }); const parsed = JSON.parse(result.stdout); if (!parsed.ok) throw new Error(parsed.message || '验证失败'); return parsed }
      catch (error) { const e = error as { stdout?: string; message?: string }; try { const parsed = JSON.parse(e.stdout || ''); if (parsed.message) throw new Error(parsed.message) } catch (cause) { if (cause instanceof Error && !(cause instanceof SyntaxError)) throw cause } throw new Error(e.message || '生成失败') }
    }
    writeFileSync(profile, JSON.stringify(await command(['data', 'profile', input, ...(options.sheet ? ['--sheet', options.sheet] : []), ...(options.limit !== undefined ? ['--limit', String(options.limit)] : [])])))
    await command(['spec', 'validate', '--spec', spec, '--profile', profile, '--context', context, '--verify'])
    const child = await captureDeckPublication(runId, run, async url => { await command(['render', 'report', '--input', input, '--spec', spec, '--context', context, '--output', output, ...renderOptions, ...projectArgs, '--review-url', url, '--review-run-id', runId, '--review-parent-run-id', run.runId]) })
    if (!child.artifact || child.artifact.primaryPath !== output || !existsSync(output) || !reportShowsCandidate(readFileSync(output, 'utf8'), path, value)) throw new Error('新版本没有在目标位置显示候选文字，未发布。')
    store.commitChild(child, run.runId, () => { verify(); if (hash(input) !== c.sourceInputHash || hash(context) !== c.sourceContextHash || hash(spec) !== stagedSpecHash || (c.sourceProjectConfigHash && hash(join(directory, 'project-config.json')) !== c.sourceProjectConfigHash)) throw new Error('暂存来源在生成期间发生变化。') }); published = true
    return { runId }
  } finally { if (!published) rmSync(directory, { recursive: true, force: true }) }
}

/** Verify the renderer exposed the replacement in its expected semantic element. */
export function reportShowsCandidate(html: string, path: string, value: string): boolean {
  const escaped = escapeHtml(value)
  if (path === 'title') return html.includes(`<h1>${escaped}</h1>`)
  if (/^charts\[\d+\]\.title$/.test(path)) return html.includes(`<h2>${escaped}</h2>`)
  if (/^insights\[\d+\](?:\.text)?$/.test(path)) return html.includes(`>${escaped}</li>`) || html.includes(`>${escaped}<`)
  return false
}

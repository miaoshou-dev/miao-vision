import { parseDeckCommandContext } from '../deck-context-dispatch'
import { captureDeckPublication } from './review-deck-publication'
import { checkDeckTextOverflow } from './review-deck-overflow'
import type { ReviewStore } from './review-store'
import type { DeckSpec } from '../deck-types'
import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync, accessSync, constants } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import * as YAML from 'yaml'
import type { ReviewRunSnapshot } from './review-events'


export type DeckStageSource = { source: string; dir: string; base: string; inputSource?: string; context: string; hasContext: boolean; raw: string }

export function readDeckStageSource(run: ReviewRunSnapshot, root: string, expectedHash: unknown): DeckStageSource {
  const source = run.artifact?.composition?.sourceSpecPath
  if (run.kind !== 'deck' || !run.artifact) throw new Error('此作品不能直接保存文字。')
  const readable = (path: string) => { try { accessSync(path, constants.R_OK); return statSync(path).isFile() } catch { return false } }
  const missing: string[] = []
  if (!source || !readable(source)) missing.push('源 Spec')
  const dir = source ? dirname(resolve(source)) : ''
  const names = (() => { try { return readdirSync(dir) } catch { return [] } })()
  const inputName = names.find(name => /^input\.(csv|tsv|json|xlsx|xls)$/i.test(name) && readable(join(dir, name)))
  const recordedInput = run.artifact.composition?.sourceInputPath
  const inputSource = recordedInput && readable(recordedInput) ? resolve(recordedInput) : inputName ? join(dir, inputName) : findFingerprintMatchedInput(run, root, readable)
  const recordedContext = run.artifact.composition?.sourceContextPath
  const context = recordedContext && readable(recordedContext) ? resolve(recordedContext) : join(dir || '.', 'context.json')
  const hasContext = readable(context)
  let narrativeOnly = false
  if (hasContext) { try { const parsed = parseDeckCommandContext(JSON.parse(readFileSync(context, 'utf8')), { contextPath: context }); narrativeOnly = parsed.ok && !parsed.value.analyzeContext } catch { /* The CLI reports malformed context during validation. */ } }
  if (!inputSource && !narrativeOnly) missing.push('原始输入（input 文件）')
  if (!hasContext && run.artifact.verified) missing.push('分析上下文（context.json）')
  if (missing.length) {
    const recovery = missing.includes('原始输入（input 文件）')
      ? '请重新打开包含原始数据的版本，或重新运行生成流程后再保存。'
      : '请恢复对应源文件后重试。'
    throw new Error(`缺少或无法读取：${missing.join('、')}。${recovery} 草稿仍保留。`)
  }
  const basePath = join(resolve(root), '.miao-viewer'); mkdirSync(basePath, { recursive: true })
  const base = realpathSync(basePath)
  const raw = readFileSync(source!, 'utf8')
  if (expectedHash !== createHash('sha256').update(raw).digest('hex')) throw new Error('源 Spec 已变化，请刷新后重试；草稿仍保留。')
  return { source: source!, dir, base, inputSource, context, hasContext, raw }
}

function findFingerprintMatchedInput(run: ReviewRunSnapshot, root: string, readable: (path: string) => boolean): string | undefined {
  const expected = run.artifact?.fingerprints?.dataFingerprint
  if (!expected) return undefined
  const directory = join(resolve(root), '.miao-viewer', 'inputs')
  let names: string[]
  try { names = readdirSync(directory) } catch { return undefined }
  for (const name of names) {
    if (!/\.(csv|tsv|json|xlsx|xls)$/i.test(name)) continue
    const candidate = join(directory, name)
    if (!readable(candidate)) continue
    try { if (createHash('sha256').update(readFileSync(candidate)).digest('hex') === expected) return candidate } catch { /* Ignore files removed during discovery. */ }
  }
  return undefined
}

const exec = promisify(execFile)

export async function stageDeckRevision(run: ReviewRunSnapshot, store: ReviewStore, sourceInfo: DeckStageSource, doc: DeckSpec, slideIndexes: number[], options: { preview?: boolean; publicationId?: string; verifySources?: () => void; verifyStaged?: (input: string | undefined) => void; expectedSpecHash?: string } = {}, cliPath = process.argv[1]) {
  if (!cliPath) throw new Error('CLI 不可用。')
  const { source, dir, base, inputSource, context, hasContext, raw } = sourceInfo
  const publicationId = options.publicationId
  const sourceOptions = run.artifact?.composition?.sourceOptions
  const renderOptions = [...(sourceOptions?.sheet ? ['--sheet', sourceOptions.sheet] : []), ...(sourceOptions?.limit !== undefined ? ['--limit', String(sourceOptions.limit)] : []), ...(sourceOptions?.theme ? ['--theme', sourceOptions.theme] : [])]
  const verify = () => { if (createHash('sha256').update(readFileSync(source)).digest('hex') !== createHash('sha256').update(raw).digest('hex')) throw new Error('源 Spec 在保存期间发生变化，请刷新后重试。'); options.verifySources?.(); options.verifyStaged?.(input) }
  if (!hasContext && doc.slides.some(slide => slide.claimStatus === 'verified-claim' || slide.evidence?.length || slide.derivedFrom?.length || slide.check || slide.metrics?.some(metric => metric.provenance) || slide.charts?.some(chart => chart.provenance))) throw new Error('缺少或无法读取：分析上下文（context.json）；此 Deck 含证据，草稿仍保留。')
  const destination = join(base, randomUUID()); mkdirSync(destination)
  const spec = join(destination, 'spec.yaml'), input = inputSource ? join(destination, 'input' + extname(inputSource)) : undefined, output = join(destination, 'artifact.html')
  let published = false
  try {
  if (input && inputSource) copyFileSync(inputSource, input)
  options.verifyStaged?.(input)
  const stagedContext = join(destination, 'context.json')
  if (hasContext) {
    const rawContext = readFileSync(context, 'utf8')
    const parsed = parseDeckCommandContext(JSON.parse(rawContext), { contextPath: context })
    if (parsed.ok && parsed.value.kind === 'deck' && input && inputSource) {
      const sourceContext = JSON.parse(rawContext)
      for (const entry of sourceContext.sources ?? []) if (entry.kind === 'data' && resolve(entry.path) === resolve(inputSource)) entry.path = input
      writeFileSync(stagedContext, JSON.stringify(sourceContext), 'utf8')
    } else writeFileSync(stagedContext, rawContext, 'utf8')
  }
  if (existsSync(join(dir, 'viewer-snapshot.json'))) copyFileSync(join(dir, 'viewer-snapshot.json'), join(destination, 'viewer-snapshot.json'))
  writeFileSync(spec, YAML.stringify(doc), 'utf8')
  const candidateSpecHash = createHash('sha256').update(readFileSync(spec)).digest('hex')
  if (options.expectedSpecHash && candidateSpecHash !== options.expectedSpecHash) throw new Error('候选 Spec 已变化，请重新预览。')
  async function command(args: string[]) {
    const native = /(?:\/\$bunfs\/|^B:\\~BUN\\)/.test(cliPath!)
    try {
      const result = await exec(process.execPath, native ? args : [cliPath!, ...args], { maxBuffer: 16 * 1024 * 1024, timeout: 120000 })
      const parsed = JSON.parse(result.stdout.trim())
      if (!parsed.ok) throw new Error(parsed.message || parsed.code || '验证失败')
      return parsed
    } catch (error) {
      const failure = error as { stdout?: string; message?: string }
      try { const result = JSON.parse(failure.stdout || ''); if (result.message) throw new Error(result.message) } catch (e) { if (e instanceof Error && !(e instanceof SyntaxError)) throw e }
      throw new Error(failure.message || '保存失败')
    }
  }
    if (hasContext) await command(['deck', 'validate', '--spec', spec, '--context', stagedContext])
    if (options.preview) {
      await command(['render', 'deck', ...(input ? ['--input', input] : []), '--spec', spec, ...renderOptions, ...(hasContext ? ['--context', stagedContext] : []), '--output', output])
      await checkDeckTextOverflow(output, slideIndexes)
      verify()
      published = true
      return { previewPath: output, candidateSpecHash, previewHash: createHash('sha256').update(readFileSync(output)).digest('hex') }
    }
    const runId = publicationId ?? `viewer-${randomUUID()}`
    const child = await captureDeckPublication(runId, run, async url => {
      await command(['render', 'deck', ...(input ? ['--input', input] : []), '--spec', spec, ...renderOptions, ...(hasContext ? ['--context', stagedContext] : []), '--output', output, '--review-url', url, '--review-run-id', runId, '--review-parent-run-id', run.runId])
    })
    if (child.artifact?.primaryPath !== output || child.artifact.composition?.sourceSpecPath !== spec || !existsSync(output) || statSync(output).size === 0) throw new Error('生成的版本文件不完整，草稿仍保留。')
    await checkDeckTextOverflow(output, slideIndexes)
    store.commitChild(child, run.runId, () => {
      verify()
      if (options.expectedSpecHash && createHash('sha256').update(readFileSync(spec)).digest('hex') !== options.expectedSpecHash) throw new Error('候选 Spec 在发布期间变化。')
    })
    published = true
    return { runId, specHash: createHash('sha256').update(readFileSync(spec)).digest('hex') }
  } finally {
    if (!published) rmSync(destination, { recursive: true, force: true })
  }
}

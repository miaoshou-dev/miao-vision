import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, join, relative, resolve } from 'node:path'
import { promisify } from 'node:util'
import * as YAML from 'yaml'
import type { ReviewRunSnapshot } from './review-events'

const exec = promisify(execFile)

/** Commit cover text as a validated child artifact without changing its parent. */
export async function saveDeckCover(run: ReviewRunSnapshot, root: string, origin: string, body: unknown, cliPath = process.argv[1]) {
  const data = body as { specHash?: unknown; changes?: unknown }
  const source = run.artifact?.composition?.sourceSpecPath
  if (run.kind !== 'deck' || !source || !run.artifact || !cliPath) throw new Error('此作品不能直接保存封面。')
  const base = realpathSync(join(resolve(root), '.miao-viewer'))
  const dir = realpathSync(dirname(source)), rel = relative(base, dir)
  if (!/^[0-9a-f-]{36}$/i.test(rel) || realpathSync(source) !== join(dir, basename(source))) throw new Error('直接保存需要 Viewer 创建的本地作品。')
  const raw = readFileSync(source, 'utf8')
  if (data?.specHash !== createHash('sha256').update(raw).digest('hex')) throw new Error('源 Spec 已变化，请刷新后重试；草稿仍保留。')
  if (!Array.isArray(data.changes) || !data.changes.length || data.changes.length > 3) throw new Error('请选择需要保存的封面文字。')
  const doc = extname(source).toLowerCase() === '.json' ? JSON.parse(raw) : YAML.parse(raw)
  if (doc?.slides?.[0]?.layout !== 'cover') throw new Error('第一页不是支持的封面。')
  const seen = new Set<string>()
  for (const change of data.changes) {
    if (!change || !['title', 'claim', 'eyebrow'].includes(change.field) || seen.has(change.field) || typeof change.value !== 'string' || change.value.length > 1000) throw new Error('封面文字无效。')
    if (change.field === 'title' && !change.value.trim()) throw new Error('封面标题不能为空。')
    seen.add(change.field); doc.slides[0][change.field] = change.value
  }
  const inputName = readdirSync(dir).find(name => /^input\.(csv|tsv|json|xlsx|xls)$/i.test(name))
  const context = join(dir, 'context.json')
  if (!inputName || !existsSync(context)) throw new Error('缺少原始输入或分析上下文，无法重新生成。')
  const destination = join(base, randomUUID()); mkdirSync(destination)
  const spec = join(destination, 'spec.yaml'), input = join(destination, inputName), output = join(destination, 'artifact.html')
  copyFileSync(join(dir, inputName), input); copyFileSync(context, join(destination, 'context.json'))
  if (existsSync(join(dir, 'viewer-snapshot.json'))) copyFileSync(join(dir, 'viewer-snapshot.json'), join(destination, 'viewer-snapshot.json'))
  writeFileSync(spec, YAML.stringify(doc), 'utf8')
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
  await command(['deck', 'validate', '--spec', spec, '--context', context])
  // Validate and render before publishing, so a failed render cannot become the selected version.
  await command(['render', 'deck', '--input', input, '--spec', spec, '--context', context, '--output', output])
  if (createHash('sha256').update(readFileSync(source)).digest('hex') !== data.specHash) throw new Error('源 Spec 在保存期间发生变化，请刷新后重试。')
  const runId = `viewer-${randomUUID()}`
  await command(['render', 'deck', '--input', input, '--spec', spec, '--context', context, '--output', output, '--review-url', origin, '--review-run-id', runId, '--review-parent-run-id', run.runId])
  return { runId }
}

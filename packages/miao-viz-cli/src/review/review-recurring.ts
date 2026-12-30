import { periodControls, editPeriod } from './review-period-edit'
import { createHash, randomUUID } from 'node:crypto'
import { execFile } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, statSync, unlinkSync } from 'node:fs'
import { extname, isAbsolute, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { projectPeriodSchema } from '../project-config'
import { buildProjectPeriodBrief } from '../project-period-brief'
import { readProjectSnapshot } from '../project-report-update'
import { compareEvidence } from '../report-changes'
import { hashValue, readRunManifest } from '../report-project-storage'
import type { ReviewRunSnapshot } from './review-events'
import type { ReviewStore } from './review-store'
import { reportSources } from './review-report-stage'
import { writeViewerSnapshot } from './review-snapshot'
import { writeReviewData } from './review-atomic'

const exec = promisify(execFile)
const locks = new Set<string>()
interface Period { id: string; start: string; end: string; runId: string; status: string }
interface Recurring { id: string; name: string; frequency: string; periods: Period[] }
const folder = (root: string) => join(resolve(root), '.miao-viewer', 'recurring')
const validId = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
const metaPath = (root: string, id: string) => { if (!validId(id)) throw new Error('无效的周期报告 ID。'); return join(folder(root), id, 'viewer.json') }
function read(root: string, id: string): Recurring {
  const value = JSON.parse(readFileSync(metaPath(root, id), 'utf8')) as Recurring
  if (value.id !== id || !Array.isArray(value.periods)) throw new Error('周期报告信息无效，请检查本地文件。')
  return value
}
function save(root: string, value: Recurring) { writeReviewData(metaPath(root, value.id), JSON.stringify(value)) }
function request(value: Record<string, unknown>) {
  const name = typeof value.name === 'string' ? value.name.trim() : ''
  const frequency = String(value.frequency ?? '')
  const period = projectPeriodSchema.parse({ start: value.start, end: value.end })
  if (!name || name.length > 200 || !['weekly', 'monthly', 'quarterly', 'custom'].includes(frequency)) throw new Error('请输入报告名称并选择更新频率。')
  return { name, frequency, ...period }
}
async function command(cliPath: string, args: string[]) {
  const native = /(?:\/\$bunfs\/|^B:\\~BUN\\)/.test(cliPath)
  try {
    const { stdout } = await exec(process.execPath, native ? args : [cliPath, ...args], { maxBuffer: 16 * 1024 * 1024, timeout: 120000 })
    const result = JSON.parse(stdout) as { ok: boolean; value?: any; message?: string }
    if (!result.ok) throw new Error(result.message || '周期报告命令失败。')
    return result.value
  } catch (error) {
    const failure = error as { stdout?: string; message?: string }
    try { const parsed = JSON.parse(failure.stdout || '') as { message?: string }; if (parsed.message) throw new Error(parsed.message) } catch (e) { if (e instanceof Error && !(e instanceof SyntaxError)) throw e }
    throw new Error(failure.message || '周期报告命令失败。')
  }
}
function initArgs(root: string, run: ReviewRunSnapshot, input: ReturnType<typeof request>, target: string) {
  if (run.kind !== 'report' || !run.artifact?.verified || run.artifact.composition?.poster?.length) throw new Error('请选择已验证的数据报告或项目报告。')
  const { composition: c } = reportSources(run)
  if (c.sourceProjectPeriod && (c.sourceProjectPeriod.start !== input.start || c.sourceProjectPeriod.end !== input.end)) throw new Error('首期日期必须与项目报告的数据周期一致。')
  return ['report', 'init', target, '--input', c.sourceInputPath!, '--spec', c.sourceSpecPath!, '--context', c.sourceContextPath!, '--period', input.start, ...(c.sourceOptions?.sheet ? ['--sheet', c.sourceOptions.sheet] : []), ...(c.sourceProjectConfigPath ? ['--project-config', c.sourceProjectConfigPath, '--period-start', input.start, '--period-end', input.end] : [])]
}
export function listRecurring(root: string, store: ReviewStore) {
  if (!existsSync(folder(root))) return []
  return readdirSync(folder(root), { withFileTypes: true }).filter(entry => entry.isDirectory() && validId(entry.name) && existsSync(metaPath(root, entry.name))).map(entry => details(root, entry.name, store))
}
export function details(root: string, id: string, store: ReviewStore) {
  const item = read(root, id), runs = store.list(), visited = new Set<string>()
  const children = (runId: string): string[] => {
    if (visited.has(runId)) return []
    visited.add(runId)
    return runs.filter(run => run.parentRunId === runId && run.artifact).sort((a, b) => a.startedAt.localeCompare(b.startedAt)).flatMap(run => [run.runId, ...children(run.runId)])
  }
  const periods = item.periods.map(period => ({ ...period, versions: [period.runId, ...children(period.runId)].map(runId => runs.find(run => run.runId === runId)).filter(Boolean) }))
  return { ...item, periods, controls: periodControls(join(folder(root),id), periods[0]?.versions.at(-1)) }
}
export function periodChanges(root: string, id: string, periodId: string, beforeId: string) {
  const item = read(root, id), period = item.periods.find(value => value.id === periodId), before = item.periods.find(value => value.id === beforeId)
  if (!period || !before || before.end >= period.start) throw new Error('请选择时间在本期之前的比较周期。')
  const target = folder(root), directory = join(target, id, 'runs', period.id), prior = join(target, id, 'runs', before.id)
  const manifest = readRunManifest(join(directory, 'manifest.json')), priorManifest = readRunManifest(join(prior, 'manifest.json'))
  if (!manifest || !priorManifest || !['ready', 'needs_review'].includes(manifest.status) || !['ready', 'needs_review'].includes(priorManifest.status)) throw new Error('周期结果不可用。')
  if (manifest.schemaVersion === 4 && priorManifest.schemaVersion === 4) {
    const snapshot = readProjectSnapshot(join(directory, 'project-snapshot.json')), baseline = readProjectSnapshot(join(prior, 'project-snapshot.json'))
    if (hashValue(snapshot) !== manifest.snapshotHash || hashValue(baseline) !== priorManifest.snapshotHash || manifest.projectConfigHash !== priorManifest.projectConfigHash) throw new Error('周期快照或配置已变化，无法安全比较。')
    const brief = buildProjectPeriodBrief(snapshot, baseline, before.id, priorManifest.status === 'needs_review')
    return { kind: 'project', baselineRunId: before.id, changes: brief.changes, warnings: brief.warnings }
  }
  const current = JSON.parse(readFileSync(join(directory, 'context.json'), 'utf8')), previous = JSON.parse(readFileSync(join(prior, 'context.json'), 'utf8'))
  if (manifest.evidenceResultHash !== hashValue(current.evidence) || priorManifest.evidenceResultHash !== hashValue(previous.evidence)) throw new Error('周期证据已变化，无法安全比较。')
  return { kind: 'report', ...compareEvidence(previous.evidence, current.evidence, before.id) }
}
export async function initializeRecurring(root: string, run: ReviewRunSnapshot, value: Record<string, unknown>, dryRun: boolean, store: ReviewStore, cliPath = process.argv[1]) {
  if (!cliPath) throw new Error('CLI 不可用。')
  const key = 'init:' + run.runId
  if (locks.has(key)) throw new Error('该报告正在设置周期，请稍后重试。')
  locks.add(key)
  try {
    const data = request(value), id = randomUUID(), target = join(folder(root), id)
    if (listRecurring(root, store).some(item => item.periods.some(period => period.runId === run.runId || period.versions.some(version => version?.runId === run.runId)))) throw new Error('该报告已属于周期报告。')
    const args = initArgs(root, run, data, target)
    const preview = await command(cliPath, [...args, '--dry-run'])
    if (dryRun) return { preview, name: data.name, frequency: data.frequency, start: data.start, end: data.end }
    reportSources(run)
    const result = await command(cliPath, args)
    let first = run
    const seen = new Set([run.runId])
    while (first.parentRunId && !seen.has(first.parentRunId)) {
      const parent = store.get(first.parentRunId)
      if (!parent?.artifact || parent.kind !== 'report') break
      first = parent; seen.add(first.runId)
    }
    const item: Recurring = { id, name: data.name, frequency: data.frequency, periods: [{ id: data.start, start: data.start, end: data.end, runId: first.runId, status: result.status }] }
    store.pin(first.runId)
    save(root, item)
    return details(root, id, store)
  } finally { locks.delete(key) }
}
export async function updateRecurring(root: string, id: string, value: Record<string, unknown>, store: ReviewStore, viewerUrl: string, cliPath = process.argv[1]) {
  if (!cliPath) throw new Error('CLI 不可用。')
  if (locks.has(id)) throw new Error('该周期报告正在更新，请稍后重试。')
  locks.add(id)
  try {
    const item = read(root, id), period = projectPeriodSchema.parse({ start: value.start, end: value.end })
    if (item.periods.some(p => p.start <= period.end && period.start <= p.end)) throw new Error('报告周期与已有周期重叠，请选择不重叠的日期。')
    if (!existsSync(join(folder(root), id, 'project-config.json')) && item.periods.some(p => p.end >= period.start)) throw new Error('普通周期报告须按时间顺序更新，暂不支持补录较早周期。')
    if (typeof value.input !== 'string' || !isAbsolute(value.input)) throw new Error('请选择本期本地数据文件。')
    const original = realpathSync(value.input)
    if (!statSync(original).isFile()) throw new Error('请选择本期本地数据文件。')
    const target = join(folder(root), id), directory = join(resolve(root), '.miao-viewer', randomUUID())
    mkdirSync(directory, { recursive: true })
    const input = join(directory, 'input' + extname(original).toLowerCase()); copyFileSync(original, input)
    const config = join(target, 'project-config.json'), isProject = existsSync(config), runId = `viewer-${randomUUID()}`, output = join(directory, 'artifact.html')
    const pending = join(target, 'pending-' + period.start + '.json'), manifestPath = join(target, 'runs', period.start, 'manifest.json')
    const inputHash = createHash('sha256').update(readFileSync(input)).digest('hex')
    let result: { status: string; artifacts: { html: string; preview?: string } }
    if (existsSync(manifestPath)) {
      if (!existsSync(pending)) throw new Error('该周期已有未登记的结果，请保留项目文件并检查后恢复。')
      const saved = JSON.parse(readFileSync(pending, 'utf8')) as { start: string; end: string; inputHash: string }
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { status: string; inputHash: string; artifacts?: { html?: string; preview?: string } }
      if (saved.start !== period.start || saved.end !== period.end || saved.inputHash !== inputHash || manifest.inputHash !== inputHash) throw new Error('待恢复周期的数据或日期不一致，请使用原始输入重试。')
      if (!['ready', 'needs_review'].includes(manifest.status) || !manifest.artifacts?.html) throw new Error('该周期此前生成失败，请保留项目文件并检查错误；不要覆盖原始记录。')
      result = { status: manifest.status, artifacts: { html: join(target, 'runs', period.start, manifest.artifacts.html), ...(manifest.artifacts.preview ? { preview: join(target, 'runs', period.start, manifest.artifacts.preview) } : {}) } }
    } else {
      writeReviewData(pending, JSON.stringify({ ...period, inputHash }))
      result = await command(cliPath, ['report', 'update', target, '--input', input, '--period', period.start, '--format', 'html', ...(isProject ? ['--period-start', period.start, '--period-end', period.end] : [])])
    }
    const context = join(target, 'runs', period.start, 'context.json')
    const manifest = readRunManifest(manifestPath)
    if (!manifest) throw new Error('无法核对本期运行清单。')
    const spec = manifest.templateId ? join(target, 'runs', period.start, 'template.json') : join(target, 'report.yaml')
    if (manifest?.templateId && hashValue(JSON.parse(readFileSync(spec, 'utf8'))) !== manifest.specHash) throw new Error('本期模板已变化。')
    if (isProject) copyFileSync(config, join(directory, 'project-config.json'))
    const sheet = (JSON.parse(readFileSync(join(target, 'data-contract.json'), 'utf8')) as { sheet?: string }).sheet
    writeViewerSnapshot(directory, input, isProject ? { config: join(directory, 'project-config.json'), start: period.start, end: period.end } : undefined, sheet)
    await command(cliPath, ['render', 'report', '--input', input, '--spec', spec, '--context', context, '--output', output, '--review-url', viewerUrl, '--review-run-id', runId, ...(sheet ? ['--sheet', sheet] : []), ...(isProject ? ['--project-config', join(directory, 'project-config.json'), '--period-start', period.start, '--period-end', period.end] : [])])
    if (!store.get(runId)?.artifact) throw new Error('报告已生成，但 Viewer 登记失败。请保留周期项目文件以便恢复。')
    copyFileSync(result.artifacts.html, output)
    if (result.artifacts.preview) copyFileSync(result.artifacts.preview, join(directory, 'artifact.preview.png'))
    store.pin(runId)
    item.periods.push({ id: period.start, ...period, runId, status: result.status }); item.periods.sort ( (a, b) => b.end.localeCompare(a.end) )
    save(root, item)
    try { unlinkSync(pending) } catch { /* A stale recovery marker is harmless after registration. */ }
    return details(root, id, store)
  } finally { locks.delete(id) }
}

export async function editLatestPeriod(root: string, id: string, body: unknown, store: ReviewStore, cliPath?: string) {
  if (locks.has(id)) throw new Error('本期正在更新，请稍后重试。')
  locks.add(id)
  try {
    const latest = details(root, id, store).periods[0]
    const run = latest?.versions.at(-1)
    if (!run) throw new Error('没有可编辑的版本。')
    return await editPeriod(root, join(folder(root), id), latest.id, run, store, body, cliPath)
  } finally { locks.delete(id) }
}

import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { pathToFileURL } from 'node:url'
import * as YAML from 'yaml'
import { launchExportBrowser } from '../../../../skills/miao-vision/scripts/export-runtime.mjs'
import type { AgentReportSpec } from '../types'
import type { ReviewRunSnapshot } from './review-events'
import type { ReviewStore } from './review-store'
import type { ChartSnapshot } from './review-deck-chart'
import { reportSources } from './review-report-stage'
import { captureDeckPublication } from './review-deck-publication'

const exec = promisify(execFile), hash = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex')

/** Validate and render a private report chart candidate or publish the exact candidate. */
export async function stageReportChart(run: ReviewRunSnapshot, store: ReviewStore, root: string, snapshot: Pick<ChartSnapshot, 'chartId' | 'inputHash' | 'contextHash'>, doc: AgentReportSpec, options: { preview?: boolean; expectedSpecHash?: string; publicationId?: string }, cliPath = process.argv[1]) {
  if (!cliPath) throw new Error('CLI 不可用。')
  const { composition: c, verify } = reportSources(run), dir = join(resolve(root), '.miao-viewer', randomUUID()); mkdirSync(dir, { recursive: true })
  const input = join(dir, 'input' + extname(c.sourceInputPath!)), context = join(dir, 'context.json'), profile = join(dir, 'profile.json'), spec = join(dir, 'spec.yaml'), output = join(dir, 'artifact.html')
  let keep = false
  try {
    copyFileSync(c.sourceInputPath!, input); copyFileSync(c.sourceContextPath!, context)
    const viewerSnapshot = join(dirname(c.sourceSpecPath!), 'viewer-snapshot.json'); if (existsSync(viewerSnapshot)) copyFileSync(viewerSnapshot, join(dir, 'viewer-snapshot.json'))
    writeFileSync(spec, YAML.stringify(doc))
    const specHash = hash(spec)
    if (options.expectedSpecHash && specHash !== options.expectedSpecHash) throw new Error('候选 Spec 已变化，请重新预览。')
    const sourceOptions = c.sourceOptions!, flags = [...(sourceOptions.sheet ? ['--sheet', sourceOptions.sheet] : []), ...(sourceOptions.limit !== undefined ? ['--limit', String(sourceOptions.limit)] : []), ...(sourceOptions.theme ? ['--theme', sourceOptions.theme] : [])]
    const command = async (args: string[]) => {
      const native = /(?:\/\$bunfs\/|^B:\\~BUN\\)/.test(cliPath)
      try { const result = await exec(process.execPath, native ? args : [cliPath, ...args], { maxBuffer: 16 * 1024 * 1024, timeout: 120000 }); const parsed = JSON.parse(result.stdout); if (!parsed.ok) throw new Error(parsed.message || '验证失败。'); return parsed }
      catch (error) { const e = error as { stdout?: string; message?: string }; try { const parsed = JSON.parse(e.stdout || ''); if (parsed.message) throw new Error(parsed.message) } catch (cause) { if (cause instanceof Error && !(cause instanceof SyntaxError)) throw cause } throw new Error(e.message || '生成失败。') }
    }
    const check = () => { verify(); if (hash(input) !== snapshot.inputHash || hash(context) !== snapshot.contextHash || hash(spec) !== specHash) throw new Error('暂存来源已变化。') }
    check(); writeFileSync(profile, JSON.stringify(await command(['data', 'profile', input, ...(sourceOptions.sheet ? ['--sheet', sourceOptions.sheet] : []), ...(sourceOptions.limit !== undefined ? ['--limit', String(sourceOptions.limit)] : [])])))
    await command(['spec', 'validate', '--spec', spec, '--profile', profile, '--context', context, '--verify'])
    if (options.preview) {
      await command(['render', 'report', '--input', input, '--spec', spec, '--context', context, '--output', output, ...flags]); check()
      const image = join(dir, 'chart-preview.png'), browser = await launchExportBrowser()
      try { const page = await browser.newPage({ viewport: { width: 1280, height: 900 } }); await page.goto(pathToFileURL(output).href, { waitUntil: 'networkidle', timeout: 30000 }); await page.evaluate(() => document.fonts.ready); const charts = await page.locator('[data-miao-chart]').all(); const matches = []; for (const chart of charts) if (await chart.getAttribute('data-miao-chart') === snapshot.chartId) matches.push(chart); if (matches.length !== 1) throw new Error('无法定位候选图表。'); await matches[0].screenshot({ path: image, timeout: 30000 }) } finally { await browser.close() }
      check(); keep = true; return { previewPath: image, previewHash: hash(image), candidateSpecHash: specHash }
    }
    const runId = options.publicationId ?? `viewer-${randomUUID()}`
    const child = await captureDeckPublication(runId, run, async url => { await command(['render', 'report', '--input', input, '--spec', spec, '--context', context, '--output', output, ...flags, '--review-url', url, '--review-run-id', runId, '--review-parent-run-id', run.runId]) })
    if (child.artifact?.primaryPath !== output || !existsSync(output)) throw new Error('报告生成失败，未发布。')
    store.commitChild(child, run.runId, check); keep = true; return { runId }
  } finally { if (!keep) rmSync(dir, { recursive: true, force: true }) }
}

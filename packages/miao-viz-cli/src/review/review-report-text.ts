import { readSpec } from '../cli-utils'
import type { ReviewRunSnapshot } from './review-events'
import { artifactSpecMap } from './review-p2'
import { reportSources } from './review-report-stage'

type Target = { id: string; kind: string; path: string; title?: string }
type ReportDoc = { title?: string; layout?: { preset?: string }; charts?: Array<{ title?: string; provenance?: unknown }>; insights?: Array<string | { text: string; evidence?: string[]; derivedFrom?: string[]; provenance?: unknown; check?: unknown; claimArgs?: unknown }> }

/** Resolve only displayed report text that has no evidence or claim dependencies. */
export function reportTextTarget(run: ReviewRunSnapshot, target: Target): { path: string; original: string } {
  const { composition } = reportSources(run)
  const mapped = (artifactSpecMap(run) as { items: Array<Target & { evidenceIds?: string[] }> }).items.find(item => item.id === target.id && item.kind === target.kind && item.path === target.path)
  if (!mapped || mapped.evidenceIds?.length || composition.sourceProjectConfigPath && target.kind !== 'title') throw new Error('此内容关联证据或项目数据，暂不支持文字候选。')
  const doc = readSpec(composition.sourceSpecPath!) as ReportDoc
  if (doc.layout?.preset === 'poster') throw new Error('海报暂不支持此文字候选。')
  let path = '', original: string | undefined
  if (target.kind === 'title' && target.path === 'title') { path = 'title'; original = doc.title }
  const chart = /^charts\[(\d+)\]$/.exec(target.path)
  if (chart && ['chart', 'kpi', 'table'].includes(target.kind)) {
    const item = doc.charts?.[Number(chart[1])]
    if (item?.provenance) throw new Error('关联证据的图表不支持文字候选。')
    path = target.path + '.title'; original = item?.title
  }
  const insight = /^insights\[(\d+)\]$/.exec(target.path)
  if (insight && target.kind === 'insight') {
    const item = doc.insights?.[Number(insight[1])]
    if (item && typeof item === 'object' && (item.evidence?.length || item.derivedFrom?.length || item.provenance || item.check || item.claimArgs)) throw new Error('关联证据的洞察不支持文字候选。')
    path = target.path + (typeof item === 'string' ? '' : '.text'); original = typeof item === 'string' ? item : item?.text
  }
  if (!path || !original || original !== mapped.title || /\$evidence:/.test(original)) throw new Error('来源文字不可用、已变化或包含证据指令。')
  return { path, original }
}

/** Restrict writes to a resolved field and recheck its baseline. */
export function replaceReportText(doc: ReportDoc, path: string, original: string, value: string): void {
  if (path === 'title') { if (doc.title !== original) throw new Error('标题已变化。'); doc.title = value; return }
  const chart = /^charts\[(\d+)\]\.title$/.exec(path)
  if (chart) { const item = doc.charts?.[Number(chart[1])]; if (!item || item.provenance || item.title !== original) throw new Error('图表标题已变化。'); item.title = value; return }
  const insight = /^insights\[(\d+)\](\.text)?$/.exec(path)
  if (insight) { const index = Number(insight[1]), item = doc.insights?.[index]; if (!doc.insights || !item) throw new Error('洞察已变化。'); if (typeof item === 'string' && !insight[2] && item === original) { doc.insights[index] = value; return } if (typeof item === 'object' && insight[2] && !item.evidence?.length && !item.derivedFrom?.length && !item.provenance && !item.check && !item.claimArgs && item.text === original) { item.text = value; return } }
  throw new Error('文字目标已变化或受证据保护。')
}

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import * as YAML from 'yaml'
import { extname, resolve } from 'node:path'
import { z } from 'zod'
import { loadDataset } from '../data-loader'
import { profileDataset } from '../data-profiler'
import { prepareChartData } from '../data-transform'
import { parseDeckSpec, validateDeckFields } from '../deck-validator'
import type { DeckSpec } from '../deck-types'
import type { AgentChartSpec } from '../types'
import type { ReviewRunSnapshot } from './review-events'
import { artifactSpecMap } from './review-p2'
import { readDeckStageSource, type DeckStageSource } from './review-deck-stage'

const fieldName = z.string().min(1).max(300)
export const chartOperationSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('sort'), field: fieldName, order: z.enum(['asc', 'desc']) }).strict(),
  z.object({ type: z.literal('encoding'), channel: z.enum(['x', 'y', 'label', 'value', 'color', 'size']), field: fieldName }).strict()
])
export type ChartOperation = z.infer<typeof chartOperationSchema>
export interface ChartSnapshot {
  artifactKind?: 'report' | 'deck'
  specHash: string; path: string; slideIndex: number; chartIndex: number; chartId: string
  inputHash: string; contextHash?: string; sourceSpecPath: string; sourceInputPath: string; sourceContextPath?: string
  sourceOptions: { sheet?: string; limit?: number; theme?: string }; chartType: string; sortFields: string[]; encodingFields: string[]; channels: string[]
  originalSort?: { field: string; order: string }; originalEncoding: Record<string, string>; evidenceRefs: string[]
  state: 'waiting' | 'preparing' | 'candidate' | 'generating' | 'completed' | 'failed' | 'cancelled'
  candidate?: { operation: ChartOperation; explanation: string; digest: string; previewPath: string; previewHash: string; specHash: string }
  childRunId?: string; error?: string
}
type ChartTarget = { id: string; kind: string; path: string }
const digest = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex')
const rowsFields = (rows: Record<string, unknown>[]) => [...new Set(rows.flatMap(row => Object.keys(row)))].sort()
const channelsByType: Record<string, string[]> = { bar: ['x', 'y', 'color'], line: ['x', 'y', 'color'], area: ['x', 'y', 'color'], pie: ['label', 'value', 'color'], scatter: ['x', 'y', 'color', 'size'] }

/** Resolve a selected chart and reject evidence-linked or unsupported operations. */
export function chartRevisionSnapshot(run: ReviewRunSnapshot, target: ChartTarget, root: string): ChartSnapshot {
  if (run.kind !== 'deck' || target.kind !== 'chart') throw new Error('请选择一张 Deck 图表。')
  const map = artifactSpecMap(run) as { specHash?: string; items: Array<ChartTarget> }
  if (!map.specHash || !map.items.some(item => item.id === target.id && item.kind === 'chart' && item.path === target.path)) throw new Error('图表目标不可用。')
  const publishedHash = run.artifact?.composition?.sourceSpecHash ?? run.artifact?.fingerprints?.specHash
  if (!publishedHash || publishedHash !== map.specHash) throw new Error('源 Spec 与正式版本的基准不一致或无法核对。')
  const match = /^slides\[(\d+)\]\.charts\[(\d+)\]$/.exec(target.path)
  if (!match) throw new Error('图表目标路径无效。')
  const slideIndex = Number(match[1]), chartIndex = Number(match[2]), source = readDeckStageSource(run, root, map.specHash)
  if (!source.inputSource) throw new Error('图表修订需要可读取的原始数据。')
  const composition = run.artifact?.composition
  if (!composition?.sourceInputPath || resolve(composition.sourceInputPath) !== resolve(source.inputSource)) throw new Error('原始输入路径不可用或与正式版本不一致。')
  if (composition.sourceContextPath ? (!source.hasContext || resolve(composition.sourceContextPath) !== resolve(source.context) || !composition.sourceContextHash || digest(source.context) !== composition.sourceContextHash) : source.hasContext) throw new Error('分析上下文与正式版本不一致或无法核对。')
  const inputHash = digest(source.inputSource)
  if (!run.artifact?.fingerprints?.dataFingerprint || inputHash !== run.artifact.fingerprints.dataFingerprint) throw new Error('原始数据与正式版本不一致或无法核对。')
  const sourceOptions = run.artifact?.composition?.sourceOptions
  if (!sourceOptions) throw new Error('缺少原始渲染配置，无法确认图表数据，请重新生成作品。')
  const doc = parseSource(source), slide = doc.slides[slideIndex], chart = slide?.charts?.[chartIndex]
  if (!chart || chartIndex !== 0 || !['text-chart', 'metrics-chart', 'chart-full'].includes(slide.layout) || !['bar', 'line', 'area', 'pie', 'scatter'].includes(chart.type)) throw new Error('此图表版式或类型尚不支持受控修订。')
  if (run.artifact?.verified || chart.provenance || chart.annotations?.length || chart.references?.length || slide.claim || slide.annotation || slide.bullets?.length || slide.callout || slide.recommendation || slide.claimStatus === 'verified-claim' || slide.evidence?.length || slide.derivedFrom?.length || slide.check || slide.sourceRefs?.length || doc.slides.some(item => item.claimStatus === 'verified-claim' || item.evidence?.length || item.derivedFrom?.length || item.check)) throw new Error('图表或相关内容关联结论、标注或证据，当前无法证明修改后的语义，不能发布。')
  const data = loadDataset(source.inputSource, sourceOptions)
  if (!data.ok) throw new Error(data.message)
  const valid = validateDeckFields(doc, profileDataset(data.value))
  if (!valid.ok) throw new Error(valid.message)
  const transforms = chart.data?.transform ?? [], sorts = transforms.map((step, index) => step.type === 'sort' ? index : -1).filter(index => index >= 0)
  const sortIndex = sorts.length === 1 ? sorts[0] : -1
  const hasEncodingAggregate = Object.values(chart.encoding ?? {}).some(value => value?.aggregate)
  const canSort = sortIndex >= 0 && !hasEncodingAggregate && !transforms.slice(0, sortIndex).some(step => step.type === 'limit')
  const base = { ...chart, encoding: {} }
  const preSort = canSort ? prepareChartData(data.value.rows, { ...base, data: { ...chart.data, transform: transforms.slice(0, sortIndex) } }) : []
  const output = prepareChartData(data.value.rows, base)
  if (!output.length) throw new Error('图表转换结果为空，无法核对可用字段。')
  const channels = Object.entries(chart.encoding ?? {}).filter(([channel, value]) => channelsByType[chart.type].includes(channel) && typeof value?.field === 'string' && !value.aggregate).map(([channel]) => channel)
  const originalEncoding = Object.fromEntries(channels.map(channel => [channel, chart.encoding![channel]!.field!]))
  return { specHash: map.specHash, path: target.path, slideIndex, chartIndex, chartId: target.id, inputHash, ...(source.hasContext ? { contextHash: digest(source.context), sourceContextPath: source.context } : {}), sourceSpecPath: source.source, sourceInputPath: source.inputSource, sourceOptions, chartType: chart.type, sortFields: rowsFields(preSort), encodingFields: rowsFields(output), channels, ...(canSort ? { originalSort: { field: transforms[sortIndex].field ?? '', order: transforms[sortIndex].order ?? 'desc' } } : {}), originalEncoding, evidenceRefs: [], state: 'waiting' }
}

/** Apply one allowlisted operation to the selected chart in a Spec copy. */
export function applyChartOperation(source: DeckStageSource, snapshot: ChartSnapshot, rawOperation: unknown): { doc: DeckSpec; operation: ChartOperation } {
  verifyChartSources(source, snapshot)
  const operation = chartOperationSchema.parse(rawOperation), doc = parseSource(source)
  const chart = doc.slides[snapshot.slideIndex]?.charts?.[snapshot.chartIndex]
  if (!chart || chart.type !== snapshot.chartType) throw new Error('图表目标已变化。')
  if (operation.type === 'sort') {
    if (!snapshot.originalSort || !snapshot.sortFields.includes(operation.field)) throw new Error('排序字段在排序位置不可用，或图表没有可安全修改的排序。')
    const sort = chart.data?.transform?.find(step => step.type === 'sort')
    if (!sort) throw new Error('排序目标不存在。')
    if (sort.field === operation.field && (sort.order ?? 'desc') === operation.order) throw new Error('排序没有变化。')
    sort.field = operation.field; sort.order = operation.order
  } else {
    if (!snapshot.channels.includes(operation.channel) || !snapshot.encodingFields.includes(operation.field)) throw new Error('编码通道或字段不可用。')
    const encoding = chart.encoding?.[operation.channel]
    if (!encoding || encoding.field === operation.field) throw new Error('编码没有变化或目标不存在。')
    const data = loadDataset(source.inputSource!, snapshot.sourceOptions)
    if (!data.ok) throw new Error(data.message)
    const rows = prepareChartData(data.value.rows, { ...chart, encoding: {} })
    const values = rows.map(row => row[operation.field]).filter(value => value !== null && value !== undefined && value !== '')
    const numeric = ['y', 'value', 'size'].includes(operation.channel) || (chart.type === 'scatter' && operation.channel === 'x') || encoding.type === 'quantitative'
    if (!values.length) throw new Error('该字段没有可用值。')
    if (numeric && values.some(value => !Number.isFinite(Number(value)))) throw new Error('该编码通道需要数值字段。')
    if (encoding.type === 'temporal' && values.some(value => !Number.isFinite(Date.parse(String(value))))) throw new Error('该编码通道需要有效的日期字段。')
    if (chart.type === 'pie' && operation.channel === 'value' && (values.some(value => Number(value) < 0) || !values.some(value => Number(value) > 0))) throw new Error('饼图数值不能为负，且至少有一个正值。')
    encoding.field = operation.field
  }
  const dataset = loadDataset(source.inputSource!, snapshot.sourceOptions)
  if (!dataset.ok) throw new Error(dataset.message)
  const valid = validateDeckFields(doc, profileDataset(dataset.value))
  if (!valid.ok) throw new Error(valid.message)
  return { doc, operation }
}
export function verifyChartSources(source: DeckStageSource, snapshot: ChartSnapshot): void {
  if (!source.inputSource || digest(source.inputSource) !== snapshot.inputHash || (source.hasContext ? digest(source.context) : undefined) !== snapshot.contextHash) throw new Error('数据或分析上下文已变化，请重新请求。')
}
function parseSource(source: DeckStageSource): DeckSpec {
  const parsed = parseDeckSpec(extname(source.source).toLowerCase() === '.json' ? JSON.parse(source.raw) : YAML.parse(source.raw))
  if (!parsed.ok) throw new Error(parsed.message)
  return parsed.value
}

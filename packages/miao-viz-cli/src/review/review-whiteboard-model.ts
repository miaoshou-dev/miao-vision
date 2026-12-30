import { createHash, randomUUID } from 'node:crypto'
import { z } from 'zod'

export const MAX_WHITEBOARD_BYTES = 32 * 1024 * 1024
export const MAX_WHITEBOARD_IMAGE_BYTES = 10 * 1024 * 1024
export const whiteboardTemplates = ['blank', 'quadrant', 'timeline', 'mindmap', 'user-story', 'service-blueprint', 'swot', 'flowchart'] as const
export type WhiteboardTemplate = typeof whiteboardTemplates[number]

const safeId = z.string().min(1).max(128).regex(/^[\w-]+$/)
const point = z.object({ x: z.number().finite().min(-1_000_000).max(1_000_000), y: z.number().finite().min(-1_000_000).max(1_000_000) }).strict()
const node = z.object({
  id: safeId, type: z.enum(['note', 'shape', 'text', 'container', 'lane', 'milestone', 'stroke', 'image']),
  pageId: safeId.default('page-1'),
  x: z.number().finite().min(-1_000_000).max(1_000_000), y: z.number().finite().min(-1_000_000).max(1_000_000), rotation: z.number().finite().min(-360).max(360).default(0),
  width: z.number().finite().min(8).max(100_000), height: z.number().finite().min(8).max(100_000),
  z: z.number().int().min(-100_000).max(100_000), locked: z.boolean(), text: z.string().max(20_000),
  parentId: safeId.optional(), author: z.string().max(80).default('You'), style: z.object({ fill: z.string().max(64), stroke: z.string().max(64), strokeWidth: z.number().finite().min(0).max(20).default(1), color: z.string().max(64), fontSize: z.number().int().min(12).max(96).default(16), fontFamily: z.enum(['sans-serif', 'serif', 'monospace']).default('sans-serif'), bold: z.boolean().default(false), italic: z.boolean().default(false), underline: z.boolean().default(false), align: z.enum(['left', 'center', 'right']).default('left') }).strict(),
  payload: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('plain') }).strict(),
    z.object({ kind: z.literal('date'), date: z.string().max(32) }).strict(),
    z.object({ kind: z.literal('quadrant'), quadrant: z.enum(['urgent-important', 'important', 'urgent', 'later']) }).strict(),
    z.object({ kind: z.literal('swot'), part: z.enum(['strengths', 'weaknesses', 'opportunities', 'threats']) }).strict(),
    z.object({ kind: z.literal('mindmap'), relation: z.enum(['root', 'child']) }).strict(),
    z.object({ kind: z.literal('user-story'), field: z.enum(['role', 'want', 'benefit']) }).strict(),
    z.object({ kind: z.literal('shape'), shape: z.enum(['rect', 'round', 'ellipse', 'diamond', 'pill']) }).strict(),
    z.object({ kind: z.literal('stroke'), points: z.array(point).min(1).max(4_000), width: z.number().finite().min(1).max(40), color: z.string().max(64) }).strict(),
    z.object({ kind: z.literal('image'), dataUrl: z.string().max(Math.ceil(MAX_WHITEBOARD_IMAGE_BYTES / 3) * 4 + 32).regex(/^data:image\/(png|jpeg|gif|webp);base64,/).optional(), assetId: z.string().regex(/^(png|jpeg|gif|webp)-[a-f0-9]{64}$/).optional(), alt: z.string().max(500) }).strict()
  ])
}).strict()
const connection = z.object({ id: safeId, pageId: safeId.default('page-1'), from: safeId.optional(), to: safeId.optional(), start: point.optional(), end: point.optional(), fromSide: z.enum(['top', 'right', 'bottom', 'left']), toSide: z.enum(['top', 'right', 'bottom', 'left']), route: z.enum(['straight', 'elbow', 'curved']), color: z.string().max(64).default('#c8c8ce'), width: z.number().finite().min(0.5).max(20).default(3), jog: z.number().finite().min(-100_000).max(100_000).optional(), bends: z.object({ first: z.enum(['h', 'v']), at: z.array(z.number().finite().min(-1_000_000).max(1_000_000)).max(64) }).strict().optional(), curve: z.number().finite().min(-0.75).max(0.75).optional(), fromHead: z.enum(['none', 'arrow', 'circle']).optional(), toHead: z.enum(['none', 'arrow', 'circle']).optional(), label: z.string().max(500), locked: z.boolean() }).strict()
const view = z.object({ x: z.number().finite().min(-1_000_000).max(1_000_000), y: z.number().finite().min(-1_000_000).max(1_000_000), zoom: z.number().finite().min(0.1).max(4) }).strict()
const page = z.object({ id: safeId, name: z.string().trim().min(1).max(100), createdAt: z.string().datetime(), view }).strict()
const timer = z.object({ durationSeconds: z.number().int().min(1).max(21_600), endsAt: z.string().datetime().nullable() }).strict()

export const whiteboardDocumentSchema = z.object({
  schemaVersion: z.literal(2), id: safeId, title: z.string().trim().min(1).max(200), template: z.enum(whiteboardTemplates),
  createdAt: z.string().datetime(), updatedAt: z.string().datetime(), activePageId: safeId, pages: z.array(page).min(1).max(100), grid: z.object({ visible: z.boolean(), snap: z.boolean(), size: z.number().int().min(8).max(256) }).strict(), timer,
  nodes: z.array(node).max(5_000), connections: z.array(connection).max(10_000),
  structures: z.array(z.object({ id: safeId, type: z.enum(['group', 'lane', 'quadrant', 'timeline']), title: z.string().max(200), nodeIds: z.array(safeId).max(5_000) }).strict()).max(1_000)
}).strict().superRefine((doc, ctx) => {
  const ids = new Set<string>()
  for (const [i, item] of [...doc.nodes, ...doc.connections].entries()) {
    if (ids.has(item.id)) ctx.addIssue({ code: 'custom', path: ['nodes', i, 'id'], message: `Duplicate object id ${item.id}.` })
    ids.add(item.id)
  }
  const nodeIds = new Set(doc.nodes.map(item => item.id))
  const pages = new Set(doc.pages.map(item => item.id))
  if (pages.size !== doc.pages.length || !pages.has(doc.activePageId)) ctx.addIssue({ code: 'custom', path: ['activePageId'], message: 'Active page is missing or page IDs are duplicated.' })
  doc.nodes.forEach((item, i) => {
    if (item.payload.kind === 'image' && Boolean(item.payload.dataUrl) === Boolean(item.payload.assetId)) ctx.addIssue({ code: 'custom', path: ['nodes', i, 'payload'], message: 'Image must have exactly one data URL or asset ID.' })
    if (!pages.has(item.pageId)) ctx.addIssue({ code: 'custom', path: ['nodes', i, 'pageId'], message: 'Node page does not exist.' })
    if (item.parentId && (!nodeIds.has(item.parentId) || doc.nodes.find(parent => parent.id === item.parentId)?.pageId !== item.pageId)) ctx.addIssue({ code: 'custom', path: ['nodes', i, 'parentId'], message: 'Parent node does not exist on this page.' })
  })
  doc.connections.forEach((item, i) => {
    const from = item.from ? doc.nodes.find(node => node.id === item.from) : undefined, to = item.to ? doc.nodes.find(node => node.id === item.to) : undefined
    if (Boolean(item.from) === Boolean(item.start) || Boolean(item.to) === Boolean(item.end) || (from && from.pageId !== item.pageId) || (to && to.pageId !== item.pageId)) ctx.addIssue({ code: 'custom', path: ['connections', i], message: 'Each connection endpoint must reference a node on this page or provide a finite free point.' })
  })
  doc.structures.forEach((item, i) => {
    if (!nodeIds.has(item.id)) ctx.addIssue({ code: 'custom', path: ['structures', i, 'id'], message: 'Structure node does not exist.' })
    if (item.nodeIds.some(id => !nodeIds.has(id) || doc.nodes.find(node => node.id === id)?.pageId !== doc.nodes.find(node => node.id === item.id)?.pageId)) ctx.addIssue({ code: 'custom', path: ['structures', i, 'nodeIds'], message: 'Structure contains a missing node reference or a node on another page.' })
  })
})
export type WhiteboardDocument = z.infer<typeof whiteboardDocumentSchema>

export function migrateWhiteboardDocument(value: unknown): WhiteboardDocument {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return whiteboardDocumentSchema.parse(value)
  const input = value as Record<string, unknown>
  if (input.schemaVersion === 2) return whiteboardDocumentSchema.parse(input)
  if (input.schemaVersion !== 1) return whiteboardDocumentSchema.parse(input)
  const fallbackView = input.view && typeof input.view === 'object' ? input.view : { x: 0, y: 0, zoom: 1 }
  const pages = [{ id: 'page-1', name: 'Page 1', createdAt: input.createdAt, view: fallbackView }]
  const defaultStyle = { fill: '#91d98e', stroke: '#75c878', color: '#162d1a', fontSize: 16, bold: false, italic: false, underline: false, align: 'left' }
  const nodes = Array.isArray(input.nodes) ? input.nodes.map(item => item && typeof item === 'object' ? { ...item, pageId: 'page-1', rotation: (item as Record<string, unknown>).rotation ?? 0, author: (item as Record<string, unknown>).author ?? 'You', style: { ...defaultStyle, ...((item as Record<string, unknown>).style as object ?? {}) } } : item) : input.nodes
  const connections = Array.isArray(input.connections) ? input.connections.map(item => item && typeof item === 'object' ? { ...item, pageId: 'page-1' } : item) : input.connections
  const { view: _legacyView, ...rest } = input
  return whiteboardDocumentSchema.parse({ ...rest, schemaVersion: 2, pages, timer: { durationSeconds: 300, endsAt: null }, activePageId: 'page-1', nodes, connections })
}

export function createWhiteboardDocument(title: string, template: WhiteboardTemplate = 'blank', now = new Date()): WhiteboardDocument {
  const id = randomUUID(), stamp = now.toISOString()
  const pageId = 'page-1'
  const doc: WhiteboardDocument = { schemaVersion: 2, id, title: title.trim() || '未命名白板', template, createdAt: stamp, updatedAt: stamp, activePageId: pageId, pages: [{ id: pageId, name: 'Page 1', createdAt: stamp, view: { x: 0, y: 0, zoom: 1 } }], grid: { visible: true, snap: false, size: 24 }, timer: { durationSeconds: 300, endsAt: null }, nodes: [], connections: [], structures: [] }
  const add = (type: WhiteboardDocument['nodes'][number]['type'], x: number, y: number, text: string, payload: WhiteboardDocument['nodes'][number]['payload'] = { kind: 'plain' }, parentId?: string) => {
    const item = { id: randomUUID(), type, pageId, x, y, rotation: 0, width: type === 'lane' ? 760 : 180, height: type === 'lane' ? 180 : 88, z: doc.nodes.length, locked: false, text, parentId, author: 'You', style: { fill: '#24212d', stroke: '#75658e', color: '#f5f1fb', fontSize: 16, bold: false, italic: false, underline: false, align: 'left' as const }, payload }
    doc.nodes.push(item)
    return item.id
  }
  if (template === 'quadrant') {
    const zones = [
      { text: '重要', quadrant: 'important', x: -380, y: -240 },
      { text: '重要且紧急', quadrant: 'urgent-important', x: 40, y: -240 },
      { text: '稍后处理', quadrant: 'later', x: -380, y: 30 },
      { text: '紧急', quadrant: 'urgent', x: 40, y: 30 }
    ] as const
    zones.forEach(({ text, quadrant, x, y }) => {
      const id = add('container', x, y, text, { kind: 'quadrant', quadrant })
      const item = doc.nodes.at(-1)!
      Object.assign(item, { width: 340, height: 210, style: { ...item.style, fill: '#24212d', stroke: '#75658e', color: '#f5f1fb', fontSize: 20, bold: true } })
      doc.structures.push({ id, type: 'quadrant', title: text, nodeIds: [] })
    })
    const addAxis = (start: { x: number; y: number }, end: { x: number; y: number }, fromSide: WhiteboardDocument['connections'][number]['fromSide'], toSide: WhiteboardDocument['connections'][number]['toSide']) => {
      doc.connections.push({ id: randomUUID(), pageId, start, end, fromSide, toSide, route: 'straight', toHead: 'arrow', label: '', locked: true })
    }
    addAxis({ x: -430, y: 0 }, { x: 430, y: 0 }, 'left', 'right')
    addAxis({ x: 0, y: 290 }, { x: 0, y: -290 }, 'bottom', 'top')
    const xLabel = add('text', 90, 265, 'X  紧急程度  低 → 高')
    Object.assign(doc.nodes.find(item => item.id === xLabel)!, { width: 280, height: 40, style: { fill: 'transparent', stroke: 'transparent', color: '#d2c5ee', fontSize: 15, bold: true, align: 'center' } })
    const yLabel = add('text', -360, -325, 'Y  重要程度  低 ↓ 高')
    Object.assign(doc.nodes.find(item => item.id === yLabel)!, { width: 320, height: 40, style: { fill: 'transparent', stroke: 'transparent', color: '#d2c5ee', fontSize: 15, bold: true, align: 'left' } })
  } else if (template === 'swot') {
    const panels = [
      { title: '优势 Strengths', part: 'strengths', x: -360, y: -230, fill: '#24372f', stroke: '#72ad83' },
      { title: '劣势 Weaknesses', part: 'weaknesses', x: 40, y: -230, fill: '#3b2a31', stroke: '#bd788e' },
      { title: '机会 Opportunities', part: 'opportunities', x: -360, y: 40, fill: '#263344', stroke: '#7a9fc8' },
      { title: '威胁 Threats', part: 'threats', x: 40, y: 40, fill: '#383426', stroke: '#c0a76a' }
    ] as const
    panels.forEach(({ title, part, x, y, fill, stroke }) => {
      const id = add('container', x, y, title, { kind: 'swot', part })
      Object.assign(doc.nodes.find(item => item.id === id)!, { width: 340, height: 220, style: { ...doc.nodes.find(item => item.id === id)!.style, fill, stroke, color: '#f5f1fb', fontSize: 18, bold: true } })
      doc.structures.push({ id, type: 'quadrant', title, nodeIds: [] })
    })
    const heading = add('text', -160, -300, 'SWOT 分析')
    Object.assign(doc.nodes.find(item => item.id === heading)!, { width: 320, height: 44, style: { ...doc.nodes.find(item => item.id === heading)!.style, fill: 'transparent', stroke: 'transparent', color: '#d2c5ee', fontSize: 24, bold: true, align: 'center' } })
  } else if (template === 'flowchart') {
    const createShape = (shape: 'pill' | 'rect' | 'diamond', x: number, y: number, width: number, height: number, text: string, fill: string) => {
      const id = add('shape', x, y, text, { kind: 'shape', shape })
      Object.assign(doc.nodes.find(item => item.id === id)!, { width, height, style: { ...doc.nodes.find(item => item.id === id)!.style, fill, stroke: '#8c83a8', color: '#f5f1fb', fontSize: 17, bold: true, align: 'center' } })
      return id
    }
    const start = createShape('pill', -100, -390, 200, 60, '开始', '#2a4337')
    const collect = createShape('rect', -120, -260, 240, 80, '收集需求', '#292536')
    const decision = createShape('diamond', -130, -100, 260, 120, '满足条件？', '#3a3049')
    const approve = createShape('rect', 240, 70, 240, 80, '执行方案', '#263947')
    const revise = createShape('rect', -480, 70, 240, 80, '调整方案', '#45352b')
    const end = createShape('pill', -100, 280, 200, 60, '结束', '#2a4337')
    const connect = (from: string, to: string, fromSide: WhiteboardDocument['connections'][number]['fromSide'], toSide: WhiteboardDocument['connections'][number]['toSide'], label = '') => doc.connections.push({ id: randomUUID(), pageId, from, to, fromSide, toSide, route: 'elbow', label, locked: false })
    connect(start, collect, 'bottom', 'top')
    connect(collect, decision, 'bottom', 'top')
    connect(decision, approve, 'right', 'left', '是')
    connect(decision, revise, 'left', 'right', '否')
    connect(approve, end, 'bottom', 'right')
    connect(revise, end, 'bottom', 'left')
  } else if (template === 'timeline') {
    const lane = add('lane', -520, -240, '项目时间线', { kind: 'plain' })
    Object.assign(doc.nodes.find(item => item.id === lane)!, { width: 1040, height: 480, style: { ...doc.nodes.at(-1)!.style, fill: '#201d28', stroke: '#5d526e', color: '#f5f1fb', fontSize: 20, bold: true } })
    doc.structures.push({ id: lane, type: 'timeline', title: '项目时间线', nodeIds: [] })
    doc.connections.push({ id: randomUUID(), pageId, start: { x: -440, y: 0 }, end: { x: 440, y: 0 }, fromSide: 'left', toSide: 'right', route: 'straight', toHead: 'arrow', label: '', locked: true })
    const milestones = ['阶段一', '阶段二', '阶段三'].map((text, i) => {
      const date = new Date(now); date.setUTCDate(date.getUTCDate() + i * 14)
      const id = add('milestone', -360 + i * 260, i === 1 ? 72 : -178, text, { kind: 'date', date: date.toISOString().slice(0, 10) }, lane)
      const item = doc.nodes.at(-1)!
      Object.assign(item, { width: 200, height: 108, style: { ...item.style, fill: ['#2c2638', '#26333a', '#2e332c'][i], stroke: ['#9b82c8', '#7da9bb', '#8aaa7c'][i], color: '#f5f1fb', fontSize: 17, bold: true } })
      return id
    })
    doc.structures[0].nodeIds = milestones
    const direction = add('text', 208, 24, '时间由早到晚')
    Object.assign(doc.nodes.find(item => item.id === direction)!, { width: 220, height: 32, style: { fill: 'transparent', stroke: 'transparent', color: '#cfc2eb', fontSize: 13, bold: true, align: 'right' } })
  } else if (template === 'mindmap') {
    const root = add('note', 0, 98, '中心主题', { kind: 'mindmap', relation: 'root' })
    Object.assign(doc.nodes.at(-1)!, { width: 190, height: 76 })
    ;['分支一', '分支二', '分支三'].forEach((text, i) => { const child = add('note', 310, i * 112, text, { kind: 'mindmap', relation: 'child' }, root); Object.assign(doc.nodes.at(-1)!, { width: 178, height: 54 }); doc.connections.push({ id: randomUUID(), pageId, from: root, to: child, fromSide: 'right', toSide: 'left', route: 'curved', toHead: 'none', label: '', locked: false }) })
  } else if (template === 'user-story') {
    const fields = [['作为…', 'role'], ['我希望…', 'want'], ['以便…', 'benefit']] as const; const ids = fields.map(([text, field], i) => add('note', i * 220, 0, text, { kind: 'user-story', field })); doc.structures.push({ id: ids[0], type: 'group', title: '用户故事', nodeIds: ids })
  } else if (template === 'service-blueprint') {
    const lanes = [['用户行动', '示例：提交申请'], ['前台互动', '示例：确认信息'], ['后台流程', '示例：审核申请'], ['支持系统', '示例：更新记录']] as const; lanes.forEach(([text, example], i) => { const y = i * 190, id = add('lane', 0, y, text), child = add('note', 28, y + 58, example, { kind: 'plain' }, id); doc.structures.push({ id, type: 'lane', title: text, nodeIds: [child] }) })
  }
  return whiteboardDocumentSchema.parse(doc)
}

export function whiteboardRevision(doc: WhiteboardDocument): string {
  return createHash('sha256').update(JSON.stringify(doc)).digest('hex')
}


export function migrateProjectWhiteboardDraft(runId: string, input: unknown, now = new Date()): WhiteboardDocument {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Project Whiteboard draft must be an object.')
  const raw = input as { objects?: unknown; lines?: unknown }
  if (!Array.isArray(raw.objects) || !Array.isArray(raw.lines) || raw.objects.length > 5_000 || raw.lines.length > 10_000) throw new Error('Project Whiteboard draft has invalid object or line arrays.')
  const document = createWhiteboardDocument(`Project board ${runId}`, 'blank', now)
  const asNumber = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? Math.max(-1_000_000, Math.min(1_000_000, value)) : 0
  for (const value of raw.objects) {
    if (!value || typeof value !== 'object') continue
    const object = value as Record<string, unknown>
    const kind = object.kind === 'shape' || object.kind === 'text' ? object.kind : 'note'
    const mappedId = randomUUID()
    document.nodes.push({ id: mappedId, type: kind, pageId: document.activePageId, x: asNumber(object.x), y: asNumber(object.y), rotation: 0, width: 170, height: 110, z: document.nodes.length, locked: false, text: typeof object.text === 'string' ? object.text.slice(0, 20_000) : '', author: 'You', style: { fill: kind === 'note' ? '#f8e9a9' : '#f9fcf8', stroke: '#78a883', color: '#2b4534', fontSize: 16, bold: false, italic: false, underline: false, align: 'left' }, payload: kind === 'shape' ? { kind: 'shape', shape: 'rect' } : { kind: 'plain' } })
  }
  for (const value of raw.lines) {
    if (!value || typeof value !== 'object') continue
    const line = value as Record<string, unknown>
    const start = { x: asNumber(line.x1), y: asNumber(line.y1) }, end = { x: asNumber(line.x2), y: asNumber(line.y2) }
    document.connections.push({ id: randomUUID(), pageId: document.activePageId, start, end, fromSide: 'right', toSide: 'left', route: 'straight', label: '', locked: false })
  }
  return whiteboardDocumentSchema.parse(document)
}

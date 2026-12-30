import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createWhiteboardDocument, whiteboardDocumentSchema, whiteboardRevision } from './review-whiteboard-model'
import { ReviewWhiteboardStore, WhiteboardConflictError } from './review-whiteboard-store'

const directories: string[] = []
function directory() { const path = mkdtempSync(join(tmpdir(), 'miao-whiteboard-')); directories.push(path); return path }
afterEach(() => { for (const path of directories.splice(0)) rmSync(path, { recursive: true, force: true }) })

describe('ReviewWhiteboardStore', () => {
  // @lat: [[tests#Viewer Whiteboard#Creates validated semantic templates]]
  it('creates editable semantic template objects and validates their references', () => {
    const board = createWhiteboardDocument('Map', 'mindmap')
    expect(board.nodes).toHaveLength(4)
    expect(board.connections).toHaveLength(3)
    expect(board.nodes.filter(item => item.parentId)).toHaveLength(3)
    expect(whiteboardDocumentSchema.safeParse(board).success).toBe(true)
    expect(board.nodes.every(item => item.style.fontFamily === 'sans-serif')).toBe(true)
    expect(whiteboardDocumentSchema.safeParse({ ...board, nodes: board.nodes.map(item => ({ ...item, style: { ...item.style, fontFamily: 'serif' } })) }).success).toBe(true)
    expect(whiteboardDocumentSchema.safeParse({ ...board, nodes: board.nodes.map(item => ({ ...item, style: { ...item.style, fontFamily: 'unknown' } })) }).success).toBe(false)
    const timeline = createWhiteboardDocument('Timeline', 'timeline'), story = createWhiteboardDocument('Story', 'user-story'), blueprint = createWhiteboardDocument('Blueprint', 'service-blueprint')
    expect(timeline.structures[0].nodeIds).toHaveLength(3)
    expect(timeline.nodes.filter(item => item.payload.kind === 'date').every(item => item.payload.kind === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(item.payload.date))).toBe(true)
    expect(story.nodes.map(item => item.payload.kind === 'user-story' ? item.payload.field : null)).toEqual(['role', 'want', 'benefit'])
    expect(blueprint.structures.every(item => item.nodeIds.length === 1 && blueprint.nodes.find(node => node.id === item.nodeIds[0])?.parentId === item.id)).toBe(true)
    expect(whiteboardDocumentSchema.safeParse({ ...board, connections: [{ ...board.connections[0], to: 'missing', end: { x: 0, y: 0 } }] }).success).toBe(false)
    expect(whiteboardDocumentSchema.safeParse({ ...board, structures: [{ id: 'missing', type: 'group', title: 'broken', nodeIds: [] }] }).success).toBe(false)
    const swot = createWhiteboardDocument('SWOT', 'swot'), flowchart = createWhiteboardDocument('Flowchart', 'flowchart')
    expect(swot.nodes.filter(item => item.payload.kind === 'swot')).toHaveLength(4)
    expect(flowchart.nodes.filter(item => item.type === 'shape')).toHaveLength(6)
    expect(flowchart.connections).toHaveLength(6)
    expect(flowchart.connections.every(item => item.route === 'elbow')).toBe(true)
    expect(whiteboardDocumentSchema.safeParse(swot).success).toBe(true)
    expect(whiteboardDocumentSchema.safeParse(flowchart).success).toBe(true)
  })

  // @lat: [[tests#Viewer Whiteboard#Creates validated semantic templates#Shows timeline dates and direction]]
  it('places dated milestones around a labeled left-to-right timeline axis', () => {
    const timeline = createWhiteboardDocument('Timeline', 'timeline', new Date('2026-12-28T00:00:00.000Z'))
    const lane = timeline.nodes.find(item => item.type === 'lane')!
    const milestones = timeline.nodes.filter(item => item.type === 'milestone')
    expect(lane).toMatchObject({ x: -520, y: -240, width: 1040, height: 480, text: '项目时间线' })
    expect(milestones.map(item => [item.x, item.y, item.width, item.height, item.text, item.payload.kind === 'date' ? item.payload.date : ''])).toEqual([
      [-360, -178, 200, 108, '阶段一', '2026-12-28'],
      [-100, 72, 200, 108, '阶段二', '2027-01-11'],
      [160, -178, 200, 108, '阶段三', '2027-01-25']
    ])
    expect(timeline.connections).toHaveLength(1)
    expect(timeline.connections[0]).toMatchObject({ start: { x: -440, y: 0 }, end: { x: 440, y: 0 }, toHead: 'arrow', color: '#c8c8ce', width: 3 })
    expect(timeline.nodes.find(item => item.text === '时间由早到晚')).toMatchObject({ x: 208, y: 24, width: 220 })
  })

  // @lat: [[tests#Viewer Whiteboard#Creates validated semantic templates#Shows quadrant positions and labeled axes]]
  it('places quadrant panels around editable importance and urgency axes', () => {
    const quadrant = createWhiteboardDocument('Priorities', 'quadrant')
    const zones = Object.fromEntries(quadrant.nodes.filter(item => item.payload.kind === 'quadrant').map(item => item.payload.kind === 'quadrant' ? [item.payload.quadrant, item] : ['', item]))
    expect(zones.important).toMatchObject({ x: -380, y: -240, width: 340, height: 210, text: '重要' })
    expect(zones['urgent-important']).toMatchObject({ x: 40, y: -240, text: '重要且紧急' })
    expect(zones.later).toMatchObject({ x: -380, y: 30, text: '稍后处理' })
    expect(zones.urgent).toMatchObject({ x: 40, y: 30, text: '紧急' })
    expect(quadrant.connections).toHaveLength(2)
    expect(quadrant.connections.map(item => [item.start, item.end])).toEqual([[{ x: -430, y: 0 }, { x: 430, y: 0 }], [{ x: 0, y: 290 }, { x: 0, y: -290 }]])
    expect(quadrant.nodes.filter(item => item.type === 'text').map(item => item.text)).toEqual(['X  紧急程度  低 → 高', 'Y  重要程度  低 ↓ 高'])
    expect(whiteboardDocumentSchema.safeParse(quadrant).success).toBe(true)
  })

  // @lat: [[tests#Viewer Whiteboard#Keeps multiple whiteboards accessible]]
  it('keeps earlier whiteboards in the library when another is created', () => {
    const path = directory(), store = new ReviewWhiteboardStore(path)
    const first = store.create('demo1', 'quadrant')
    const second = store.create('demo2', 'timeline')
    expect(store.list().map(board => board.title)).toEqual(['demo2', 'demo1'])
    const reopened = new ReviewWhiteboardStore(path)
    expect(reopened.get(first.document.id)?.document.title).toBe('demo1')
    expect(reopened.get(second.document.id)?.document.title).toBe('demo2')
  })

  // @lat: [[tests#Viewer Whiteboard#Persists versions and rejects stale saves]]
  it('persists atomic versions, restores snapshots, and rejects stale saves', () => {
    const path = directory(), store = new ReviewWhiteboardStore(path), initial = store.create('Roadmap', 'timeline')
    const changed = { ...initial.document, title: 'New roadmap', nodes: [...initial.document.nodes, { ...initial.document.nodes[0], id: 'added', x: 900, text: 'New item' }] }
    const saved = store.save(initial.document.id, initial.revision, changed)
    expect(saved.versions).toHaveLength(2)
    expect(() => store.save(initial.document.id, initial.revision, changed)).toThrow(WhiteboardConflictError)
    const restored = store.restore(initial.document.id, initial.versions[0].id, saved.revision)
    expect(restored.document.title).toBe('Roadmap')
    expect(new ReviewWhiteboardStore(path).get(initial.document.id)?.document.title).toBe('Roadmap')
  })

  // @lat: [[tests#Viewer Whiteboard#Preserves damaged storage]]
  it('preserves a corrupt index and reports it instead of replacing it', () => {
    const path = directory()
    writeFileSync(join(path, 'whiteboards.json'), '{bad json')
    expect(() => new ReviewWhiteboardStore(path)).toThrow('original was preserved')
    expect(() => new ReviewWhiteboardStore(path)).toThrow()
  })

  // @lat: [[tests#Viewer Whiteboard#Migrates prior document schema]]
  it('migrates version-one documents and their snapshots to page-aware schema', () => {
    const path = directory(), source = createWhiteboardDocument('Legacy', 'mindmap')
    const legacy = { ...source, schemaVersion: 1, view: source.pages[0].view, nodes: source.nodes.map(({ pageId: _pageId, rotation: _rotation, author: _author, style, ...node }) => ({ ...node, style: { fill: style.fill, stroke: style.stroke, color: style.color } })), connections: source.connections.map(({ pageId: _pageId, ...connection }) => connection) } as unknown as Record<string, unknown>
    delete legacy.activePageId; delete legacy.pages; delete legacy.timer
    const record = { document: legacy, revision: 'legacy-revision', versions: [{ id: 'legacy-version', createdAt: source.createdAt, note: 'created', revision: 'legacy-revision', document: legacy }] }
    writeFileSync(join(path, 'whiteboards.json'), JSON.stringify({ [source.id]: record }))
    const loaded = new ReviewWhiteboardStore(path).get(source.id)!
    expect(loaded.document.schemaVersion).toBe(2)
    expect(loaded.document.pages).toHaveLength(1)
    expect(loaded.document.nodes.every(node => node.pageId === 'page-1')).toBe(true)
    expect(loaded.versions[0].document.connections).toHaveLength(3)
  })

  // @lat: [[tests#Viewer Whiteboard#Imports native Whiteboard JSON safely]]
  it('imports a validated document as a new board while retaining its content', () => {
    const store = new ReviewWhiteboardStore(directory()), source = createWhiteboardDocument('Imported', 'service-blueprint')
    const imported = store.importDocument(source)
    expect(imported.document.id).not.toBe(source.id)
    expect(imported.document.title).toBe('Imported')
    expect(imported.document.nodes).toHaveLength(source.nodes.length)
    expect(store.list()).toHaveLength(1)
    expect(() => store.importDocument({ ...source, nodes: [{ ...source.nodes[0], x: NaN }] })).toThrow()
  })

  // @lat: [[tests#Viewer Whiteboard#Migrates Project local drafts without losing free lines]]
  it('copies Project local drafts into a new board with editable free-endpoint connections', () => {
    const path = directory(), store = new ReviewWhiteboardStore(path), draft = { objects: [{ id: 'old-note', kind: 'note', x: 24, y: 48, text: 'Keep this text' }, { id: 'old-shape', kind: 'shape', x: 260, y: 48, text: 'Shape' }], lines: [{ id: 'old-line', x1: 194, y1: 80, x2: 260, y2: 80 }] }
    const record = store.importProjectDraft('project-run', draft)
    expect(record.document.nodes.map(node => node.text)).toEqual(['Keep this text', 'Shape'])
    expect(record.document.connections).toHaveLength(1)
    expect(record.document.connections[0]).toMatchObject({ start: { x: 194, y: 80 }, end: { x: 260, y: 80 } })
    expect(draft.objects).toHaveLength(2)
    expect(new ReviewWhiteboardStore(path).get(record.document.id)?.document.connections).toHaveLength(1)
  })
  // @lat: [[tests#Viewer Whiteboard#Stores image assets separately and preserves history]]
  it('migrates legacy inline images on save, deduplicates them, and restores old snapshots', () => {
    const path = directory(), base = createWhiteboardDocument('Legacy image', 'blank')
    const template = createWhiteboardDocument('Sample', 'mindmap').nodes[0]
    const bytes = Buffer.from('old image bytes'), dataUrl = 'data:image/png;base64,' + bytes.toString('base64')
    const image = { ...template, id: 'image', type: 'image', payload: { kind: 'image', dataUrl, alt: 'old.png' } }
    const legacy = whiteboardDocumentSchema.parse({ ...base, nodes: [image] }), revision = whiteboardRevision(legacy)
    writeFileSync(join(path, 'whiteboards.json'), JSON.stringify({ [base.id]: { document: legacy, revision, versions: [{ id: revision.slice(0, 16), createdAt: base.createdAt, note: 'old', revision, document: legacy }] } }))
    const store = new ReviewWhiteboardStore(path), saved = store.save(base.id, revision, legacy)
    const payload = saved.document.nodes[0].payload
    expect(payload.kind).toBe('image')
    if (payload.kind !== 'image' || !payload.assetId) throw new Error('Expected a stored image')
    expect(payload.dataUrl).toBeUndefined()
    expect(store.assets.read(payload.assetId).bytes).toEqual(bytes)
    expect(store.assets.put(bytes, 'image/png')).toBe(payload.assetId)
    const restored = store.restore(base.id, revision.slice(0, 16), saved.revision)
    expect(restored.document.nodes[0].payload).toEqual(payload)
    expect(new ReviewWhiteboardStore(path).get(base.id)?.document.nodes[0].payload).toEqual(payload)
    expect(() => store.save(base.id, restored.revision, { ...restored.document, nodes: [{ ...restored.document.nodes[0], payload: { kind: 'image', assetId: 'png-' + '0'.repeat(64), alt: '' } }] })).toThrow('missing')
    expect(store.get(base.id)?.revision).toBe(restored.revision)
  })

})

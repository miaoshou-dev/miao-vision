import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createWhiteboardDocument, whiteboardDocumentSchema } from './review-whiteboard-model'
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
    const timeline = createWhiteboardDocument('Timeline', 'timeline'), story = createWhiteboardDocument('Story', 'user-story'), blueprint = createWhiteboardDocument('Blueprint', 'service-blueprint')
    expect(timeline.structures[0].nodeIds).toHaveLength(3)
    expect(timeline.nodes.filter(item => item.payload.kind === 'date').every(item => item.payload.kind === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(item.payload.date))).toBe(true)
    expect(story.nodes.map(item => item.payload.kind === 'user-story' ? item.payload.field : null)).toEqual(['role', 'want', 'benefit'])
    expect(blueprint.structures.every(item => item.nodeIds.length === 1 && blueprint.nodes.find(node => node.id === item.nodeIds[0])?.parentId === item.id)).toBe(true)
    expect(whiteboardDocumentSchema.safeParse({ ...board, connections: [{ ...board.connections[0], to: 'missing', end: { x: 0, y: 0 } }] }).success).toBe(false)
    expect(whiteboardDocumentSchema.safeParse({ ...board, structures: [{ id: 'missing', type: 'group', title: 'broken', nodeIds: [] }] }).success).toBe(false)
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
})

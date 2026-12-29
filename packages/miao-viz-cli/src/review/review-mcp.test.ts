import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ChildProcess } from 'node:child_process'
import { afterEach, describe, expect, it } from 'vitest'
import { handleRequest } from './review-mcp'
import { startReviewServer } from './review-server'

const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

describe('Review MCP Whiteboard tools', () => {
  // @lat: [[tests#Viewer Whiteboard#Exposes durable Whiteboard operations through MCP]]
  it('lists, creates, reads, saves, versions, and restores a Whiteboard', async () => {
    const root = mkdtempSync(join(tmpdir(), 'miao-whiteboard-mcp-'))
    roots.push(root)
    const server = await startReviewServer({ artifactRoot: root })
    const children = new Set<ChildProcess>()
    const call = async (name: string, args: Record<string, unknown> = {}) => {
      const result = await handleRequest({ method: 'tools/call', params: { name, arguments: args } }, server, new Map(), children) as { content: { text: string }[] }
      return JSON.parse(result.content[0].text)
    }
    try {
      const listed = await call('list_miao_vision_whiteboards')
      expect(listed).toEqual([])
      const created = await call('create_miao_vision_whiteboard', { title: 'MCP board', template: 'blank' })
      expect(created.document.title).toBe('MCP board')
      const id = created.document.id as string
      const fetched = await call('get_miao_vision_whiteboard', { whiteboardId: id })
      expect(fetched.revision).toBe(created.revision)
      const changed = { ...fetched.document, title: 'Edited from MCP' }
      const saved = await call('save_miao_vision_whiteboard', { whiteboardId: id, expectedRevision: fetched.revision, document: changed, note: 'Rename board' })
      expect(saved.document.title).toBe('Edited from MCP')
      const versions = await call('list_miao_vision_whiteboard_versions', { whiteboardId: id })
      expect(versions).toHaveLength(2)
      const restored = await call('restore_miao_vision_whiteboard_version', { whiteboardId: id, versionId: versions[0].id, expectedRevision: saved.revision })
      expect(restored.document.title).toBe('MCP board')
      await expect(call('save_miao_vision_whiteboard', { whiteboardId: id, expectedRevision: 'stale', document: changed })).rejects.toThrow('WHITEBOARD_CONFLICT')
    } finally {
      await server.close()
    }
  })
})

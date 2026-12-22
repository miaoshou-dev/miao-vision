import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { prepareReviewStorage } from './review-storage'
import { reviewStoragePaths } from './review-paths'
import { ReviewStorageError, writeReviewData } from './review-atomic'
import { startReviewServer } from './review-server'
import { ReviewWorkflowStore } from './review-workflows'
import { ReviewStore } from './review-store'
import { ReviewConversationStore } from './review-conversation'
import { ReviewHostBindings } from './review-host'

const originalHome = process.env.MIAO_VISION_HOME
const clean: string[] = []
afterEach(() => {
  if (originalHome === undefined) delete process.env.MIAO_VISION_HOME
  else process.env.MIAO_VISION_HOME = originalHome
  for (const path of clean.splice(0)) rmSync(path, { recursive: true, force: true })
})
function setup() {
  const root = mkdtempSync(join(tmpdir(), 'review-storage-test-'))
  clean.push(root)
  process.env.MIAO_VISION_HOME = join(root, 'home')
  const paths = reviewStoragePaths(join(root, 'project'))
  clean.push(paths.legacy)
  mkdirSync(paths.legacy, { recursive: true })
  return paths
}

describe('Viewer durable storage', () => {
  it('migrates all four caches once without deleting or replacing old data', () => {
    const { root, durable, legacy } = setup()
    writeFileSync(join(legacy, 'runs.json'), JSON.stringify({ runs: [{ runId: 'run', kind: 'report', events: [] }], revisions: [] }))
    writeFileSync(join(legacy, 'conversations.json'), JSON.stringify([{ id: 'message', runId: 'run', text: 'Hello', status: 'waiting', targets: [] }]))
    writeFileSync(join(legacy, 'hosts.json'), JSON.stringify({ run: 'session' }))
    new ReviewWorkflowStore(join(legacy, 'workflows.json')).set('run', { kind: 'article', input: '/tmp/a.md', output: '/tmp/out.html' })
    expect(prepareReviewStorage(root)).toBe(durable)
    for (const name of ['runs.json', 'conversations.json', 'hosts.json', 'workflows.json']) {
      expect(readFileSync(join(durable, name), 'utf8')).toBe(readFileSync(join(legacy, name), 'utf8'))
      if (process.platform !== 'win32') expect(statSync(join(durable, name)).mode & 0o777).toBe(0o600)
    }
    writeFileSync(join(legacy, 'hosts.json'), '{"run":"different"}')
    expect(prepareReviewStorage(root)).toBe(durable)
    expect(JSON.parse(readFileSync(join(durable, 'hosts.json'), 'utf8'))).toEqual({ run: 'session' })
  })
  it('leaves the source untouched and retries migration after corrupt input is repaired', () => {
    const { root, durable, legacy } = setup()
    writeFileSync(join(legacy, 'runs.json'), '{broken')
    writeFileSync(join(legacy, 'hosts.json'), '{"run":"session"}')
    expect(() => prepareReviewStorage(root)).toThrow(/original was not changed/)
    expect(readFileSync(join(legacy, 'runs.json'), 'utf8')).toBe('{broken')
    expect(existsSync(join(durable, '.migration-complete'))).toBe(false)
    expect(existsSync(join(durable, 'hosts.json'))).toBe(false)
    writeFileSync(join(legacy, 'runs.json'), '{"runs":[],"revisions":[]}')
    prepareReviewStorage(root)
    expect(existsSync(join(durable, '.migration-complete'))).toBe(true)
  })
  it('does not reset corrupt stores or retain in-memory changes when persistence fails', () => {
    const { root } = setup()
    mkdirSync(root, { recursive: true })
    const corrupt = join(root, 'corrupt.json')
    writeFileSync(corrupt, '{broken')
    expect(() => new ReviewStore(20, corrupt)).toThrow('corrupt.json.bak')
    expect(() => new ReviewConversationStore(corrupt)).toThrow('corrupt.json.bak')
    expect(() => new ReviewHostBindings(corrupt)).toThrow('corrupt.json.bak')
    expect(readFileSync(corrupt, 'utf8')).toBe('{broken')
    const blocked = join(root, 'blocked')
    writeFileSync(blocked, 'not a directory')
    const store = new ReviewStore(20, join(blocked, 'runs.json'))
    expect(() => store.create({ runId: 'run', kind: 'report', title: 'Report' })).toThrow()
    expect(store.list()).toEqual([])
  })
  it('reports a failed workflow write as a structured storage error', async () => {
    const { root, durable } = setup()
    const server = await startReviewServer({ artifactRoot: root, recordWorkflow: () => { throw new ReviewStorageError(join(durable, 'workflows.json'), new Error('disk full')) } })
    try {
      server.store.create({ runId: 'run', kind: 'article', title: 'Article' })
      const response = await fetch(`${server.url}api/workflows`, { method: 'POST', headers: { origin: new URL(server.url).origin, 'content-type': 'application/json' }, body: JSON.stringify({ runId: 'run', args: { kind: 'article', input: '/tmp/a.md', output: '/tmp/a.html' } }) })
      expect(response.status).toBe(500)
      expect(await response.json()).toMatchObject({ ok: false, code: 'VIEWER_STORAGE_ERROR', message: expect.stringContaining('workflows.json') })
    } finally { await server.close() }
  })
  it('refuses conflicting partially migrated data without changing either copy', () => {
    const { root, durable, legacy } = setup()
    mkdirSync(durable, { recursive: true })
    writeFileSync(join(legacy, 'hosts.json'), '{"run":"old"}')
    writeFileSync(join(durable, 'hosts.json'), '{"run":"new"}')
    expect(() => prepareReviewStorage(root)).toThrow('Conflicting Viewer data')
    expect(readFileSync(join(legacy, 'hosts.json'), 'utf8')).toBe('{"run":"old"}')
    expect(readFileSync(join(durable, 'hosts.json'), 'utf8')).toBe('{"run":"new"}')
    expect(existsSync(join(durable, '.migration-complete'))).toBe(false)
  })
  it('keeps the previous version and reports corruption without replacing either copy', () => {
    const { root, durable } = setup()
    prepareReviewStorage(root)
    const path = join(durable, 'hosts.json')
    writeReviewData(path, '{"run":"first"}')
    writeReviewData(path, '{"run":"second"}')
    expect(readFileSync(`${path}.bak`, 'utf8')).toBe('{"run":"first"}')
    writeFileSync(path, '{broken')
    expect(() => prepareReviewStorage(root)).toThrow(/hosts\.json\.bak/)
    expect(readFileSync(path, 'utf8')).toBe('{broken')
    expect(readFileSync(`${path}.bak`, 'utf8')).toBe('{"run":"first"}')
  })
})

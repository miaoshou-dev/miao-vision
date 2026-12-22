import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { normalizeWorkflow, ReviewWorkflowStore } from './review-workflows'

describe('Viewer workflow persistence', () => {
  it('persists only normalized workflow inputs and restores them after restart', () => {
    const root = mkdtempSync(join(tmpdir(), 'miao-workflows-'))
    const path = join(root, 'workflows.json')
    const store = new ReviewWorkflowStore(path)
    const input = normalizeWorkflow({ kind: 'report', input: 'data.csv', spec: 'spec.yaml', output: 'report.html', context: 'context.json', ignored: 'secret' }, root)
    store.set('run-1', input)
    expect(new ReviewWorkflowStore(path).get('run-1')).toEqual({ kind: 'report', input: join(root, 'data.csv'), spec: join(root, 'spec.yaml'), output: join(root, 'report.html'), context: join(root, 'context.json') })
    expect(readFileSync(path, 'utf8')).not.toContain('secret')
    if (process.platform !== 'win32') expect(statSync(path).mode & 0o777).toBe(0o600)
  })
  it('rejects malformed or relative persisted paths and preserves memory if writing fails', () => {
    const root = mkdtempSync(join(tmpdir(), 'miao-workflow-errors-'))
    const path = join(root, 'workflows.json')
    writeFileSync(path, '{')
    expect(() => new ReviewWorkflowStore(path)).toThrow()
    writeFileSync(path, JSON.stringify({ run: { kind: 'article', input: 'relative.md', output: '/tmp/out.html' } }))
    expect(() => new ReviewWorkflowStore(path)).toThrow('absolute')
    const store = new ReviewWorkflowStore(join(root, 'new.json'))
    expect(() => store.set('run', { kind: 'article', input: 'relative.md', output: '/tmp/out.html' })).toThrow('absolute')
    expect(store.get('run')).toBeUndefined()
    const blocked = new ReviewWorkflowStore(join(root, 'directory', 'file.json'))
    writeFileSync(join(root, 'directory'), 'not a directory')
    expect(() => blocked.set('run', { kind: 'article', input: '/tmp/a.md', output: '/tmp/out.html' })).toThrow()
    expect(blocked.get('run')).toBeUndefined()
  })
})

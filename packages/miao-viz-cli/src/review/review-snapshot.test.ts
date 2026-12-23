import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { writeViewerSnapshot, readViewerSnapshot } from './review-snapshot'
import type { ReviewRunSnapshot } from './review-events'

describe('Viewer input snapshot', () => {
  it('keeps bounded report rows and normalizes project tasks with the existing mapping', () => {
    const directory = mkdtempSync(join(tmpdir(), 'viewer-snapshot-'))
    writeViewerSnapshot(directory, resolve('test_data/project_reports/normal-1.csv'), { config: resolve('test_data/project_reports/config.json'), start: '2026-10-01', end: '2026-10-07' })
    const snapshot = JSON.parse(readFileSync(join(directory, 'viewer-snapshot.json'), 'utf8'))
    expect(snapshot.rows.length).toBeGreaterThan(0)
    expect(snapshot.tasks[0]).toMatchObject({ task_id: expect.any(String), title: expect.any(String), status: expect.any(String) })
  })
  it('reads only snapshots next to Viewer-created artifacts', () => {
    const root = mkdtempSync(join(tmpdir(), 'viewer-root-'))
    const directory = join(root, '.miao-viewer', '12345678-1234-1234-1234-123456789abc')
    mkdirSync(directory, { recursive: true })
    const primary = join(directory, 'artifact.html')
    writeFileSync(primary, '')
    writeFileSync(join(directory, 'viewer-snapshot.json'), '{"rows":[]}')
    const run = { artifact: { primaryPath: primary } } as ReviewRunSnapshot
    expect(readViewerSnapshot(run, root)).toEqual({ rows: [] })
    const outside = join(root, 'other.html'); writeFileSync(outside, '')
    expect(readViewerSnapshot({ artifact: { primaryPath: outside } } as ReviewRunSnapshot, root)).toBeNull()
  })
})

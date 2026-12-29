import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { listViewerLibraryArtifacts, withViewerBackLink } from './review-library'

const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

describe('Viewer library artifact discovery', () => {
  it('adds the return link only to top-level artifact pages', () => {
    const html = '<html><body>Artifact</body></html>'
    expect(withViewerBackLink(html, false)).toBe(html)
    expect(withViewerBackLink(html)).toContain('href="/?view=library"')
    expect(withViewerBackLink(html, true, '/?selected=deck')).toContain('href="/?selected=deck" aria-label="返回审阅"')
    expect(withViewerBackLink(html, true, 'https://example.com')).toContain('href="/?view=library"')
  })

  it('lists existing Viewer artifacts and skips incomplete directories and symlinks', () => {
    const root = mkdtempSync(join(tmpdir(), 'miao-library-'))
    roots.push(root)
    const artifactDir = join(root, '.miao-viewer', 'saved-run')
    mkdirSync(artifactDir, { recursive: true })
    writeFileSync(join(artifactDir, 'artifact.html'), '<html><head><title>Quarterly &amp; Sales</title></head></html>')
    mkdirSync(join(root, '.miao-viewer', 'incomplete'), { recursive: true })
    symlinkSync(artifactDir, join(root, '.miao-viewer', 'linked-run'))

    expect(listViewerLibraryArtifacts(root)).toEqual([
      expect.objectContaining({ path: '.miao-viewer/saved-run/artifact.html', title: 'Quarterly &amp; Sales' })
    ])
  })

  it('returns an empty list when the Viewer artifact directory is absent', () => {
    const root = mkdtempSync(join(tmpdir(), 'miao-library-'))
    roots.push(root)
    expect(listViewerLibraryArtifacts(root)).toEqual([])
  })
})

import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

export interface ViewerLibraryArtifact {
  path: string
  title: string
  modifiedAt: string
}

export function withViewerBackLink(html: string, isTopLevelDocument = true, returnTo = '/?view=library'): string {
  if (!isTopLevelDocument) return html
  const safeTarget = viewerReturnPath(returnTo).replace(/&/g, '&amp;')
  const label = safeTarget.includes('view=library') ? '返回作品库' : '返回审阅'
  const link = `<a href="${safeTarget}" aria-label="${label}" style="position:fixed;z-index:2147483647;top:12px;left:12px;padding:8px 11px;border:1px solid #ffffff38;border-radius:8px;background:#211e29eF;color:#fff;font:12px/1.2 -apple-system,BlinkMacSystemFont,sans-serif;text-decoration:none;box-shadow:0 2px 12px #0004">← ${label}</a>`
  return /<body\b[^>]*>/i.test(html) ? html.replace(/<body\b[^>]*>/i, match => match + link) : link + html
}

function viewerReturnPath(value: string): string {
  try {
    const target = new URL(value, 'http://viewer.local')
    return target.origin === 'http://viewer.local' && value.startsWith('/') && !value.startsWith('//')
      ? target.pathname + target.search + target.hash
      : '/?view=library'
  } catch { return '/?view=library' }
}

/** Finds Viewer-created HTML files that are not necessarily present in runs.json. */
export function listViewerLibraryArtifacts(artifactRoot: string): ViewerLibraryArtifact[] {
  const directory = join(resolve(artifactRoot), '.miao-viewer')
  let entries
  try {
    if (!lstatSync(directory).isDirectory()) return []
    entries = readdirSync(directory, { withFileTypes: true })
  } catch { return [] }
  const artifacts: ViewerLibraryArtifact[] = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const file = join(directory, entry.name, 'artifact.html')
    try {
      const stat = lstatSync(file)
      if (!stat.isFile()) continue
      const html = readFileSync(file, 'utf8')
      const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g, ' ').trim()
      artifacts.push({ path: relative(resolve(artifactRoot), file).split('\\').join('/'), title: title || entry.name, modifiedAt: stat.mtime.toISOString() })
    } catch { /* Ignore incomplete or unreadable artifact directories. */ }
  }
  return artifacts.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt))
}

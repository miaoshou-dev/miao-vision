import { createHash } from 'node:crypto'
import { existsSync, realpathSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

export function reviewStoragePaths(artifactRoot: string): { root: string; durable: string; legacy: string } {
  const path = resolve(artifactRoot)
  const root = existsSync(path) ? realpathSync(path) : path
  const key = createHash('sha256').update(root).digest('hex').slice(0, 16)
  const home = process.env.MIAO_VISION_HOME ? resolve(process.env.MIAO_VISION_HOME) : join(homedir(), '.miao-vision')
  return { root, durable: join(home, 'review', key), legacy: join(tmpdir(), 'miao-vision-review', key) }
}

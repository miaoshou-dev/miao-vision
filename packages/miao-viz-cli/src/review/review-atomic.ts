import { randomUUID } from 'node:crypto'
import { copyFileSync, existsSync, fsyncSync, openSync, closeSync, mkdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

export class ReviewStorageError extends Error {
  constructor(path: string, cause: unknown) {
    super(`Unable to save Viewer data at ${path}. The previous version was not replaced; check available disk space and permissions.`, { cause })
    this.name = 'ReviewStorageError'
  }
}

/** Keep the previous version before atomically replacing local state. */
export function writeReviewData(path: string, data: string): void {
  const temp = `${path}.${randomUUID()}.tmp`, backupTemp = `${path}.${randomUUID()}.backup`
  try {
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
    writeFileSync(temp, data, { encoding: 'utf8', mode: 0o600, flag: 'wx' })
    syncFile(temp)
    if (existsSync(path)) { copyFileSync(path, backupTemp); syncFile(backupTemp); renameSync(backupTemp, `${path}.bak`) }
    renameSync(temp, path)
    // Directory sync is unavailable on some platforms; file sync still completes there.
    try { syncFile(dirname(path)) } catch { /* Best effort on platforms without directory fsync. */ }
  } catch (error) {
    throw new ReviewStorageError(path, error)
  } finally {
    for (const file of [temp, backupTemp]) try { unlinkSync(file) } catch { /* Already absent. */ }
  }
}

function syncFile(path: string): void {
  const descriptor = openSync(path, 'r')
  try { fsyncSync(descriptor) } finally { closeSync(descriptor) }
}

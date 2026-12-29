import { randomUUID } from 'node:crypto'
import { closeSync, existsSync, fsyncSync, linkSync, mkdirSync, openSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { reviewStoragePaths } from './review-paths'
import { reviewEventSchema } from './review-events'
import { ReviewWorkflowStore } from './review-workflows'

export const reviewStorageFiles = ['runs.json', 'conversations.json', 'hosts.json', 'workflows.json'] as const

function validate(path: string, name: typeof reviewStorageFiles[number]): void {
  if (!existsSync(path)) return
  try {
    if (name === 'workflows.json') { new ReviewWorkflowStore(path); return }
    const data: unknown = JSON.parse(readFileSync(path, 'utf8'))
    if (name === 'runs.json') {
      const raw = data as { runs?: unknown; revisions?: unknown }
      const runs = Array.isArray(data) ? data : raw?.runs
      const revisions = Array.isArray(data) ? [] : raw?.revisions ?? []
      if (!Array.isArray(runs) || !Array.isArray(revisions) || runs.some(run => !run || typeof run.runId !== 'string' || !['report', 'deck', 'article'].includes(run.kind) || !Array.isArray(run.events) || run.events.some((event: unknown) => !reviewEventSchema.safeParse(event).success)) || revisions.some(revision => !revision?.request?.revisionId || revision?.plan?.revisionId !== revision.request.revisionId)) throw new Error('Invalid run history.')
    } else if (name === 'conversations.json') {
      if (!Array.isArray(data) || data.some(item => !item || typeof item.id !== 'string' || typeof item.runId !== 'string' || typeof item.text !== 'string' || !['waiting', 'taken', 'replied', 'failed'].includes(item.status) || !Array.isArray(item.targets))) throw new Error('Invalid conversation history.')
    } else if (!data || typeof data !== 'object' || Array.isArray(data) || Object.entries(data).some(([key, value]) => !key || (value !== null && typeof value !== 'string'))) throw new Error('Invalid session bindings.')
  } catch (error) {
    throw new Error(`Viewer data is unreadable or invalid: ${path}. The original was not changed. Stop all Viewers, inspect it, and restore a verified backup if available (${path}.bak). ${error instanceof Error ? error.message : ''}`, { cause: error })
  }
}

/** Called only after the project Viewer has acquired its single-instance listener. */
export function prepareReviewStorage(artifactRoot: string): string {
  const { durable, legacy } = reviewStoragePaths(artifactRoot)
  const marker = join(durable, '.migration-complete')
  mkdirSync(durable, { recursive: true, mode: 0o700 })
  if (existsSync(marker) && readFileSync(marker, 'utf8') !== '1\n') throw new Error(`Invalid Viewer migration marker: ${marker}. No data was changed; inspect the durable and legacy directories before recovery.`)
  for (const name of reviewStorageFiles) {
    const target = join(durable, name)
    const source = join(legacy, name)
    try { validate(target, name) } catch (error) {
      if (existsSync(source)) throw new Error(`${error instanceof Error ? error.message : 'Viewer data is invalid.'} An older unmigrated copy may be available at ${source}; verify it before restoring.`, { cause: error })
      throw error
    }
    if (!existsSync(marker) && existsSync(target) && existsSync(source) && !readFileSync(target).equals(readFileSync(source))) throw new Error(`Conflicting Viewer data at ${target} and ${source}. Neither copy was changed. Compare and back up both before selecting a copy for migration.`)
    if (!existsSync(marker) && !existsSync(target)) validate(source, name)
  }
  if (!existsSync(marker)) {
    for (const name of reviewStorageFiles) {
      const target = join(durable, name), source = join(legacy, name)
      if (!existsSync(source) || existsSync(target)) continue
      const temporary = `${target}.${randomUUID()}.migration`
      try {
        writeFileSync(temporary, readFileSync(source), { mode: 0o600, flag: 'wx' })
        syncMigrationFile(temporary)
        try { linkSync(temporary, target) } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error }
      } finally { try { unlinkSync(temporary) } catch { /* Already absent. */ } }
    }
    try { syncMigrationFile(durable) } catch { /* Directory sync is unavailable on some platforms. */ }
    const temporary = `${marker}.${randomUUID()}.tmp`
    try {
      writeFileSync(temporary, '1\n', { mode: 0o600, flag: 'wx' })
      syncMigrationFile(temporary)
      linkSync(temporary, marker)
      try { syncMigrationFile(durable) } catch { /* Directory sync is unavailable on some platforms. */ }
    } finally { try { unlinkSync(temporary) } catch { /* Already absent. */ } }
  }
  return durable
}


function syncMigrationFile(path: string): void {
  const descriptor = openSync(path, 'r')
  try { fsyncSync(descriptor) } finally { closeSync(descriptor) }
}

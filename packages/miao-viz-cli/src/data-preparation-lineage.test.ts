import { expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { readPreparationLineage, writePreparationLineage } from './data-preparation-lineage'

it('ties preparation counts to the exact output rows and rejects stale metadata', () => {
  const root = mkdtempSync(join(tmpdir(), 'prepare-lineage-'))
  const path = join(root, 'lineage.json')
  const rows = [{ order: 1 }, { order: 2 }]
  try {
    const counts = { inputRows: 4, excludedRows: 1, duplicateRows: 1, outputRows: 2 }
    writePreparationLineage(path, rows, counts)
    expect(readPreparationLineage(path, rows)).toEqual(counts)
    expect(() => readPreparationLineage(path, [...rows, { order: 3 }])).toThrow('does not match')
    expect(() => writePreparationLineage(path, rows, counts)).toThrow('already exists')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

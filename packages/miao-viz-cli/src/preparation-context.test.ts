import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { analyzeContextSchema, parseAnalyzeContext } from './context-schema'

it('round trips preparation counts through full and compact analyze contexts', () => {
  const source = JSON.parse(readFileSync('test_data/artifact-verification-eval/context.json', 'utf8'))
  const context = parseAnalyzeContext(source)
  expect(context).toBeTruthy()
  const withPreparation = { ...context!, dataPreparation: {
    inputRows: 13, excludedRows: 1, duplicateRows: 1, outputRows: 11
  } }
  const full = analyzeContextSchema.safeParse(withPreparation)
  expect(full.success, full.success ? '' : JSON.stringify(full.error.issues)).toBe(true)
  expect(parseAnalyzeContext(withPreparation)?.dataPreparation).toEqual(withPreparation.dataPreparation)
})

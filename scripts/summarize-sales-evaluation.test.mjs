import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { parseCsv, summarizeSalesRuns } from './summarize-sales-evaluation.mjs'

const template = readFileSync(new URL('../test_data/evaluation/sales/run-log-template.csv', import.meta.url), 'utf8').trim()
const header = template.split(',')
const hash = 'a'.repeat(64)
function row(group, index, total = 100 + index) {
  const value = {
    group, run_id: `${group}-${index}`, model: 'test model', configuration: 'fixed setup', input_hash: hash,
    install_seconds: '0', first_report_seconds: String(40 + index), review_seconds: '12', edit_seconds: '9',
    period_1_seconds: '0', period_2_seconds: '8', period_3_seconds: '6', total_human_seconds: '35',
    retry_reasons: 'none', tokens: '', facts_passed: '4', facts_total: '4', quality_failures: '0', notes: 'checked'
  }
  return header.map(key => value[key]).join(',')
}

test('summarizes three comparable runs per group and preserves run details', () => {
  const text = [template, ...['native_codex','miao_vision'].flatMap(group => [1,2,3].map(index => row(group,index)))].join('\n')
  const result = summarizeSalesRuns(text)
  assert.equal(result.groups.native_codex.runs, 3)
  assert.equal(result.groups.native_codex.median_total_human_seconds, 35)
  assert.equal(result.groups.miao_vision.facts_passed, 12)
  assert.equal(result.runs.length, 6)
})

test('rejects incomplete comparisons, changed inputs, and invalid facts', () => {
  const onlyOneGroup = [template, ...[1,2,3].map(index => row('native_codex',index))].join('\n')
  assert.throws(() => summarizeSalesRuns(onlyOneGroup), /at least three completed runs/)
  const changed = [template, ...[
    ...[1,2,3].map(index => row('native_codex',index)),
    ...[1,2,3].map(index => row('miao_vision',index).replace(hash,'b'.repeat(64)))
  ]].join('\n')
  assert.throws(() => summarizeSalesRuns(changed), /same input hash/)
  const badFacts = row('miao_vision',1).replace(',4,4,0,checked', ',5,4,0,checked')
  assert.throws(() => summarizeSalesRuns([template,row('native_codex',1),row('native_codex',2),row('native_codex',3),badFacts,row('miao_vision',2),row('miao_vision',3)].join('\n')), /facts_passed exceeds/)
  const badTotal = row('native_codex',1).replace(',35,none,', ',36,none,')
  assert.throws(() => summarizeSalesRuns([template,badTotal,row('native_codex',2),row('native_codex',3),...[1,2,3].map(index => row('miao_vision',index))].join('\n')), /total_human_seconds must equal/)
})

test('parses quoted commas in operator notes', () => {
  assert.deepEqual(parseCsv('one,two\n"needs review, retry",done'), [['one','two'],['needs review, retry','done']])
})

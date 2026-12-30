import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const headers = ['group','run_id','model','configuration','input_hash','install_seconds','first_report_seconds',
  'review_seconds','edit_seconds','period_1_seconds','period_2_seconds','period_3_seconds',
  'total_human_seconds','retry_reasons','tokens','facts_passed','facts_total','quality_failures','notes']
const timeFields = ['first_report_seconds','review_seconds','edit_seconds','period_1_seconds',
  'period_2_seconds','period_3_seconds','total_human_seconds']

export function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/)
  return lines.map((line, lineIndex) => {
    const values = []
    let value = '', quoted = false
    for (let i = 0; i < line.length; i++) {
      const char = line[i]
      if (char === '"' && quoted && line[i + 1] === '"') { value += '"'; i++ }
      else if (char === '"') quoted = !quoted
      else if (char === ',' && !quoted) { values.push(value); value = '' }
      else value += char
    }
    if (quoted) throw new Error(`Unclosed CSV quote on line ${lineIndex + 1}.`)
    values.push(value)
    return values
  })
}

export function summarizeSalesRuns(text) {
  const [header, ...rows] = parseCsv(text)
  if (JSON.stringify(header) !== JSON.stringify(headers)) throw new Error('Run log columns do not match the template.')
  if (rows.some(row => row.length !== headers.length)) throw new Error('Run log contains a row with the wrong number of columns.')
  const runs = rows.map((values, index) => {
    const run = Object.fromEntries(headers.map((key, i) => [key, values[i].trim()]))
    if (!['native_codex','miao_vision'].includes(run.group)) throw new Error(`Row ${index + 2}: invalid group.`)
    for (const key of ['run_id','model','configuration']) if (!run[key]) throw new Error(`Row ${index + 2}: missing ${key}.`)
    if (!/^[0-9a-f]{64}$/.test(run.input_hash)) throw new Error(`Row ${index + 2}: invalid input_hash.`)
    for (const key of timeFields) run[key] = number(run[key], key, index)
    run.install_seconds = run.install_seconds ? number(run.install_seconds, 'install_seconds', index) : null
    run.tokens = run.tokens ? number(run.tokens, 'tokens', index) : null
    run.facts_passed = number(run.facts_passed, 'facts_passed', index)
    run.facts_total = number(run.facts_total, 'facts_total', index)
    run.quality_failures = number(run.quality_failures, 'quality_failures', index)
    if (run.facts_passed > run.facts_total) throw new Error(`Row ${index + 2}: facts_passed exceeds facts_total.`)
    const measuredTotal = ['review_seconds','edit_seconds','period_1_seconds','period_2_seconds','period_3_seconds']
      .reduce((sum, key) => sum + run[key], 0)
    if (run.total_human_seconds !== measuredTotal) throw new Error(`Row ${index + 2}: total_human_seconds must equal review, edit, and period times.`)
    return run
  })
  if (new Set(runs.map(run => run.run_id)).size !== runs.length) throw new Error('Every run_id must be unique.')
  if (new Set(runs.map(run => run.input_hash)).size !== 1) throw new Error('All runs must use the same input hash.')
  const groups = Object.fromEntries(['native_codex','miao_vision'].map(group => {
    const selected = runs.filter(run => run.group === group)
    if (selected.length < 3) throw new Error(`${group} needs at least three completed runs.`)
    return [group, {
      runs: selected.length,
      median_total_human_seconds: median(selected.map(run => run.total_human_seconds)),
      median_first_report_seconds: median(selected.map(run => run.first_report_seconds)),
      facts_passed: selected.reduce((sum, run) => sum + run.facts_passed, 0),
      facts_total: selected.reduce((sum, run) => sum + run.facts_total, 0),
      quality_failures: selected.reduce((sum, run) => sum + run.quality_failures, 0)
    }]
  }))
  return { schemaVersion: 1, groups, runs }
}

function number(value, label, index) {
  const parsed = Number(value)
  if (!value || !Number.isFinite(parsed) || parsed < 0) throw new Error(`Row ${index + 2}: invalid ${label}.`)
  return parsed
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  const [input, output] = process.argv.slice(2)
  if (!input || !output) throw new Error('Usage: node scripts/summarize-sales-evaluation.mjs <completed-run-log.csv> <new-summary.json>')
  const summary = summarizeSalesRuns(readFileSync(input, 'utf8'))
  writeFileSync(output, JSON.stringify(summary, null, 2) + '\n', { flag: 'wx' })
  console.log(`Saved sales evaluation summary: ${resolve(output)}`)
}

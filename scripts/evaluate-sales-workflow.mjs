import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { performance } from 'node:perf_hooks'

const root = mkdtempSync(join(tmpdir(), 'miao-sales-workflow-'))
const cli = resolve('scripts/miao-viz.mjs')
const inputs = ['1', '2', '3'].map(period => resolve(`test_data/evaluation/sales/${period}.csv`))
const policy = join(root, 'policy.json')
writeFileSync(policy, JSON.stringify({ statusField: '状态', excludeStatuses: ['退款'], orderIdField: '订单编号' }))

function run(args) {
  const stdout = execFileSync(process.execPath, [cli, ...args], { encoding: 'utf8' })
  const result = JSON.parse(stdout)
  if (result.ok !== true) throw new Error(`${args.join(' ')} failed: ${JSON.stringify(result)}`)
  return result.value
}

function timed(name, action, stages) {
  const start = performance.now()
  const value = action()
  stages[name] = Math.round(performance.now() - start)
  return value
}

const stages = {}
const prepared = inputs.map((input, index) => {
  const output = join(root, `period-${index + 1}.json`)
  const lineage = join(root, `period-${index + 1}.lineage.json`)
  timed(`prepare_${index + 1}`, () => run(['data', 'prepare', input, '--policy', policy,
    '--output', output, '--lineage-output', lineage]), stages)
  return { output, lineage }
})
const context = join(root, 'context.json')
const profile = join(root, 'profile.json')
const spec = join(root, 'report.yaml')
timed('analyze', () => run(['data', 'analyze', prepared[0].output, '--preparation-lineage', prepared[0].lineage,
  '--intent', '按地区实付金额排名', '--output', context]), stages)
timed('profile', () => writeFileSync(profile, JSON.stringify(run(['data', 'profile', prepared[0].output]))), stages)
timed('instantiate', () => run(['spec', 'block', 'instantiate', 'snapshot-ranking', '--context', context, '--output', spec]), stages)
timed('validate', () => run(['spec', 'validate', '--spec', spec, '--profile', profile, '--context', context, '--verify']), stages)
timed('render', () => run(['render', 'report', '--input', prepared[0].output, '--spec', spec,
  '--context', context, '--output', join(root, 'first.html')]), stages)
const project = join(root, 'project')
timed('report_init', () => run(['report', 'init', project, '--input', prepared[0].output, '--spec', spec,
  '--context', context, '--period', '2026-01', '--period-start', '2026-01-01', '--period-end', '2026-01-31']), stages)
for (let index = 1; index < prepared.length; index++) {
  const month = String(index + 1).padStart(2, '0')
  const end = index === 1 ? '28' : '31'
  timed(`report_update_${index + 1}`, () => run(['report', 'update', project, '--input', prepared[index].output,
    '--period', `2026-${month}`, '--period-start', `2026-${month}-01`, '--period-end', `2026-${month}-${end}`]), stages)
}

const factOutput = execFileSync(process.execPath, ['--test', 'scripts/evaluation-sales.test.mjs'], { encoding: 'utf8' })
const factsTotal = Number(factOutput.match(/ℹ tests (\d+)/)?.[1] ?? 0)
const factsPassed = Number(factOutput.match(/ℹ pass (\d+)/)?.[1] ?? 0)
const totalMs = Object.values(stages).reduce((sum, value) => sum + value, 0)
const inputHashes = inputs.map(input => ({ file: input.split('/').at(-1), sha256: createHash('sha256').update(readFileSync(input)).digest('hex') }))
const record = {
  group: 'miao_vision_cli',
  run_id: new Date().toISOString(),
  input_hash: createHash('sha256').update(JSON.stringify(inputHashes)).digest('hex'),
  input_hashes: inputHashes,
  automated_stage_ms: stages,
  automated_total_ms: totalMs,
  facts_passed: factsPassed,
  facts_total: factsTotal,
  human_review_seconds: null,
  human_edit_seconds: null,
  tokens: null,
  output_directory: root
}
process.stdout.write(`${JSON.stringify(record, null, 2)}\n`)

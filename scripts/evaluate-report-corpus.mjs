import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

// This deterministic smoke run is not an agent evaluation or a quality score.
const root = resolve('test_data/evaluation/cases')
const output = process.argv[2] ? resolve(process.argv[2]) : mkdtempSync(join(tmpdir(), 'miao-evaluation-'))
const { mkdirSync } = await import('node:fs')
mkdirSync(output, { recursive: true })
if (readdirSync(output).length) throw new Error(`Output directory must be empty: ${output}`)
const cases = readdirSync(root).sort()
if (cases.length !== 10) throw new Error(`Expected 10 cases; found ${cases.length}`)
const cli = resolve('packages/miao-viz-cli/dist/cli.cjs')
const results = []
for (const id of cases) {
  const folder = join(root, id)
  const task = JSON.parse(readFileSync(join(folder, 'case.json'), 'utf8'))
  if (task.id !== id || !task.question || !task.source || !Object.keys(task.expected).length) throw new Error(`Invalid task: ${id}`)
  const dir = join(output, id)
  mkdirSync(dir, { recursive: true })
  const context = join(dir, 'context.json'), profile = join(dir, 'profile.json')
  const spec = join(dir, 'spec.yaml'), html = join(dir, 'report.html')
  const input = join(folder, 'input.csv')
  const steps = [
    ['analyze', ['data', 'analyze', input, '--intent', task.question, '--output', context]],
    ['profile', ['data', 'profile', input]],
    ['instantiate', ['spec', 'block', 'instantiate', 'trend-ranking', '--context', context, '--output', spec]],
    ['validate', ['spec', 'validate', '--spec', spec, '--profile', profile, '--context', context, '--verify']],
    ['render', ['render', 'report', '--input', input, '--spec', spec, '--context', context, '--output', html]]
  ]
  const run = { id, mode: 'fixed-block-smoke', steps: [], quality: 'not_evaluated' }
  for (const [name, args] of steps) {
    const p = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' })
    let result
    try { result = JSON.parse(p.stdout) } catch { result = { ok: false, message: 'Non-JSON output' } }
    writeFileSync(join(dir, `${name}.json`), JSON.stringify({ exitCode: p.status, result, stderr: p.stderr }, null, 2))
    if (name === 'profile' && result.ok) writeFileSync(profile, JSON.stringify(result))
    run.steps.push({ name, ok: p.status === 0 && result.ok === true, code: result.code ?? null })
    if (!run.steps.at(-1).ok) break
  }
  results.push(run)
  console.log(`${id}: ${run.steps.at(-1).ok ? 'rendered' : `failed at ${run.steps.at(-1).name}`}`)
}
writeFileSync(join(output, 'summary.json'), JSON.stringify({ mode: 'fixed-block-smoke', results }, null, 2))
console.log(`Results: ${output}`)
if (results.some(r => r.steps.length !== 5 || !r.steps.at(-1).ok)) process.exitCode = 1

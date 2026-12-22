import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'

test('project evaluation runs a verified two-period report', { timeout: 60000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'miao-eval-project-'))
  const folder = resolve('test_data/evaluation/cases/10-project')
  const cli = resolve('packages/miao-viz-cli/dist/cli.cjs')
  const config = join(folder, 'project-config.json'), input = join(folder, 'period-1.csv')
  const context = join(dir, 'context.json'), spec = join(dir, 'spec.yaml'), profile = join(dir, 'profile.json'), project = join(dir, 'project')
  function run(args) {
    const p = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' })
    assert.equal(p.status, 0, p.stderr || p.stdout)
    const result = JSON.parse(p.stdout)
    assert.equal(result.ok, true, JSON.stringify(result))
    return result
  }
  run(['data','analyze',input,'--project-config',config,'--period-start','2026-01-19','--period-end','2026-01-25','--output',context])
  writeFileSync(profile, JSON.stringify(run(['data','profile',input])))
  run(['spec','block','instantiate','project-status','--context',context,'--output',spec])
  run(['spec','validate','--spec',spec,'--profile',profile,'--context',context,'--verify'])
  run(['render','report','--input',input,'--spec',spec,'--context',context,'--output',join(dir,'report.html')])
  run(['report','init',project,'--input',input,'--spec',spec,'--context',context,'--project-config',config,'--period','W1','--period-start','2026-01-19','--period-end','2026-01-25'])
  const update = run(['report','update',project,'--input',join(folder,'period-2.csv'),'--period','W2','--period-start','2026-01-26','--period-end','2026-02-01'])
  const brief = update.value.projectBrief
  assert.equal(brief.baselineRunId, 'W1')
  assert.deepEqual(brief.changes.map(c=>[c.taskId,c.kind]), [['T1','completed'],['T2','due_date'],['T3','added']])
  assert.ok(brief.warnings.some(w=>w.code==='PROJECT_COMPLETION_DATE_MISSING'))
  assert.equal(brief.status, 'needs_review')
  assert.ok(readFileSync(update.value.artifacts.html, 'utf8').includes('T3'))
})

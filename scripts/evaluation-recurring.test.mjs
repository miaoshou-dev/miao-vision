import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'

test('activity control preserves totals and new category across periods', { timeout: 60000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'miao-eval-recurring-'))
  const folder = resolve('test_data/evaluation/cases/09-activities')
  const cli = resolve('packages/miao-viz-cli/dist/cli.cjs')
  const input = join(folder,'control-1.csv'), context = join(dir,'context.json'), spec = join(dir,'spec.yaml')
  const profile = join(dir,'profile.json'), project = join(dir,'project')
  function run(args) {
    const p = spawnSync(process.execPath, [cli, ...args], { encoding:'utf8' })
    assert.equal(p.status, 0, p.stderr || p.stdout)
    const result = JSON.parse(p.stdout)
    assert.equal(result.ok, true, JSON.stringify(result))
    return result
  }
  run(['data','analyze',input,'--intent','活动类别','--output',context])
  writeFileSync(profile, JSON.stringify(run(['data','profile',input])))
  run(['spec','block','instantiate','snapshot-ranking','--context',context,'--output',spec])
  run(['spec','validate','--spec',spec,'--profile',profile,'--context',context,'--verify'])
  run(['render','report','--input',input,'--spec',spec,'--context',context,'--output',join(dir,'report.html')])
  run(['report','init',project,'--input',input,'--spec',spec,'--context',context,'--period','month1'])
  const update=run(['report','update',project,'--input',join(folder,'control-2.csv'),'--period','month2'])
  const changes=JSON.parse(readFileSync(update.value.artifacts.changes,'utf8'))
  assert.equal(changes.baselineRunId,'month1')
  const metric=changes.metrics.find(x=>x.metric==='total_events')
  assert.deepEqual([metric.previous,metric.current,metric.absolute],[6,10,4])
  assert.ok(changes.rankings.some(x=>x.item==='音乐'&&x.kind==='entered'))
  assert.ok(readFileSync(update.value.artifacts.html,'utf8').includes('音乐'))
})

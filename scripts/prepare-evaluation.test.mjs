import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'

test('blind package contains only prompts and intended input files', () => {
  const out=mkdtempSync(join(tmpdir(),'miao-eval-blind-'))
  const r=spawnSync(process.execPath,['scripts/prepare-evaluation.mjs',out],{encoding:'utf8'})
  assert.equal(r.status,0,r.stderr)
  const cases=readdirSync(out); assert.equal(cases.length,10)
  for(const id of cases) {
    const files=readdirSync(join(out,id))
    const allowed=id==='10-project'?['period-1.csv','period-2.csv','project-config.json','prompt.txt']:
      id==='09-activities'?['period-1.csv','period-2.csv','prompt.txt']:['input.csv','prompt.txt']
    assert.deepEqual(files.sort(),allowed.sort())
    assert.match(readFileSync(join(out,id,'prompt.txt'),'utf8'),/Miao Vision/)
  }
  const again=spawnSync(process.execPath,['scripts/prepare-evaluation.mjs',out],{encoding:'utf8'})
  assert.notEqual(again.status,0)
})

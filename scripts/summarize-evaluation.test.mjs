import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

test('aggregates complete reviews and rejects missing facts', () => {
  const root='test_data/evaluation/cases', dir=mkdtempSync(join(tmpdir(),'miao-review-')), output=join(tmpdir(),`miao-score-${Date.now()}.json`)
  for(const id of readdirSync(root)) {
    const gold=JSON.parse(readFileSync(join(root,id,'case.json'),'utf8'))
    const facts=Object.keys(gold.expected).map(key=>({key,status:'correct',evidence_verified:true,evidence_location:'evidence.json'}))
    const stage={artifact:'report.html',facts,severe_errors:[],scores:{correctness:40,evidence:30,task_and_presentation:20}}
    const review={case_id:id,date:'2026-11-09',cli_version:'test',agent_and_model:'test',clarification_rounds:0,agent_self_repair_rounds:0,user_revision_rounds:0,new_request_rounds:0,first:stage,final:stage}
    writeFileSync(join(dir,`${id}.json`),JSON.stringify(review))
  }
  let run=spawnSync(process.execPath,['scripts/summarize-evaluation.mjs',dir,output],{encoding:'utf8'})
  assert.equal(run.status,0,run.stderr)
  const summary=JSON.parse(readFileSync(output,'utf8'))
  assert.equal(summary.first.passed,10);assert.equal(summary.final.passed,10);assert.equal(summary.revision_median,0)
  const path=join(dir,'01-flights.json'), review=JSON.parse(readFileSync(path,'utf8'))
  review.first.facts.pop();writeFileSync(path,JSON.stringify(review))
  run=spawnSync(process.execPath,['scripts/summarize-evaluation.mjs',dir,`${output}.invalid`],{encoding:'utf8'})
  assert.notEqual(run.status,0);assert.match(run.stderr,/facts do not match/)
})

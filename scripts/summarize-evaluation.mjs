import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const [reviewArg, outputArg] = process.argv.slice(2)
if (!reviewArg || !outputArg) throw new Error('Usage: node scripts/summarize-evaluation.mjs <review-directory> <new-summary.json>')
const reviewDir=resolve(reviewArg), output=resolve(outputArg), root=resolve('test_data/evaluation/cases')
const ids=readdirSync(root).sort(), found=readdirSync(reviewDir).filter(x=>x.endsWith('.json')).sort()
if (ids.length!==10 || JSON.stringify(found)!==JSON.stringify(ids.map(id=>`${id}.json`).sort())) throw new Error('Review directory must contain exactly one JSON file for each of the ten case IDs')
const requireNumber=(v,min,max,label)=>{if (!Number.isInteger(v)||v<min||v>max) throw new Error(`Invalid ${label}`)}
const result=[]
for (const id of ids) {
  const gold=JSON.parse(readFileSync(join(root,id,'case.json'),'utf8'))
  const review=JSON.parse(readFileSync(join(reviewDir,`${id}.json`),'utf8'))
  if(review.case_id!==id || !review.agent_and_model || !review.cli_version || !review.date) throw new Error(`${id}: missing run metadata`)
  for(const key of ['clarification_rounds','agent_self_repair_rounds','user_revision_rounds','new_request_rounds']) requireNumber(review[key],0,100,key)
  const stages={}
  for(const name of ['first','final']) {
    const stage=review[name]
    if (!stage || !Array.isArray(stage.facts) || !Array.isArray(stage.severe_errors) || !stage.artifact) throw new Error(`${id}: missing ${name} review`)
    const expected=Object.keys(gold.expected).sort(), seen=stage.facts.map(f=>f.key).sort()
    if(JSON.stringify(expected)!==JSON.stringify(seen)) throw new Error(`${id}: ${name} facts do not match expected facts`)
    for(const f of stage.facts) {
      if (!['correct','incorrect','missing'].includes(f.status) || typeof f.evidence_verified!=='boolean') throw new Error(`${id}: invalid fact ${f.key}`)
      if(f.evidence_verified && (f.status!=='correct' || !f.evidence_location)) throw new Error(`${id}: verified evidence needs a correct fact and location`)
    }
    const {correctness,evidence,task_and_presentation}=stage.scores || {}
    requireNumber(correctness,0,40,'correctness'); requireNumber(evidence,0,30,'evidence'); requireNumber(task_and_presentation,0,20,'task_and_presentation')
    const revisionCost=name==='first'?10:review.user_revision_rounds===0?10:review.user_revision_rounds===1?7:review.user_revision_rounds===2?4:0
    const score=correctness+evidence+task_and_presentation+revisionCost
    const correct=stage.facts.filter(x=>x.status==='correct').length
    const covered=stage.facts.filter(x=>x.evidence_verified).length
    stages[name]={score,pass:score>=80&&correct===expected.length&&covered===expected.length&&stage.severe_errors.length===0,correct,covered,required:expected.length,severe_errors:stage.severe_errors}
  }
  result.push({id,user_revision_rounds:review.user_revision_rounds,clarification_rounds:review.clarification_rounds,...stages})
}
function totals(stage) { const r=result.map(x=>x[stage]); return {passed:r.filter(x=>x.pass).length,correct:r.reduce((n,x)=>n+x.correct,0),evidence_covered:r.reduce((n,x)=>n+x.covered,0),required:r.reduce((n,x)=>n+x.required,0),severe_errors:r.reduce((n,x)=>n+x.severe_errors.length,0)} }
const revisions=result.map(x=>x.user_revision_rounds).sort((a,b)=>a-b)
writeFileSync(output,JSON.stringify({first:totals('first'),final:totals('final'),revision_median:(revisions[4]+revisions[5])/2,cases:result},null,2)+'\n',{flag:'wx'})
console.log(`Saved summary: ${output}`)

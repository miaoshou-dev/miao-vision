import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
const root='test_data/evaluation/cases'
test('technical audit accounts for every reference fact without user revision claims', () => {
  const audit=JSON.parse(readFileSync('test_data/evaluation/baselines/2026-11-09-facts.json','utf8'))
  assert.equal(audit.independent_agent_run,false)
  const ids=readdirSync(root).sort()
  assert.deepEqual(audit.records.map(r=>r.case_id).sort(),ids)
  for(const record of audit.records) {
    const expected=JSON.parse(readFileSync(join(root,record.case_id,'case.json'),'utf8')).expected
    assert.deepEqual(record.facts.map(f=>f.key).sort(),Object.keys(expected).sort())
    assert.equal(record.user_revision_rounds,null)
    for(const f of record.facts) {
      assert.ok(['correct','incorrect','missing'].includes(f.status))
      if(f.status==='correct') {
        assert.equal(f.evidence_verified,true)
        assert.ok(f.evidence_location)
        assert.equal(String(expected[f.key]),f.observed,`${record.case_id}: ${f.key}`)
      } else assert.equal(f.evidence_verified,false)
    }
  }
})

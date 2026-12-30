import { expect, it } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { activeTemplate, commitTemplateVersion } from './report-template-version'
import { atomicWriteJson, hashValue } from './report-project-storage'
import { replayOperation } from './report-template-replay'
import type { AgentReportSpec } from './types'

it('loads legacy projects, ignores uncommitted versions, and fails closed for corrupted ancestry', () => {
  const root = mkdtempSync(join(tmpdir(),'template-version-'))
  try {
    const base: AgentReportSpec = {charts:[{id:'r',type:'bar',title:'Sales',encoding:{}}]}
    const plan = hashValue('plan')
    expect(activeTemplate(root,base,plan).doc).toEqual(base)
    const operation = {type:'orientation', value:'horizontal'}
    const doc = replayOperation(base,'r',operation)
    const record = {parent:hashValue(base),plan,operation,chartId:'r',source:'v1',after:'feb',specHash:hashValue(doc)}
    const id = hashValue(record)
    const file = join(root,'templates',id+'.json')
    atomicWriteJson(file,record)
    expect(activeTemplate(root,base,plan).doc).toEqual(base)
    atomicWriteJson(join(root,'templates','active.json'),id)
    expect(activeTemplate(root,base,plan)).toEqual({id,doc})
    expect(() => activeTemplate(root,base,hashValue('new plan'))).toThrow()
    writeFileSync(file,'{}')
    expect(() => activeTemplate(root,base,plan)).toThrow()
  } finally { rmSync(root,{recursive:true,force:true}) }
})

it('replays successive future operations from their parent without importing period-only changes', () => {
  const root = mkdtempSync(join(tmpdir(),'template-version-chain-'))
  try {
    const base: AgentReportSpec = {charts:[{id:'r',type:'bar',title:'Sales',encoding:{x:{field:'Region'},y:{field:'total_Amount'}},
      data:{transform:[{type:'sort',field:'total_Amount',order:'desc'},{type:'limit',value:10}]}}]}
    const plan = hashValue('plan')
    const initial = hashValue(base)
    const firstOperation = {type:'orientation',value:'horizontal'} as const
    const firstDoc = replayOperation(base,'r',firstOperation)
    const first = {parent:initial,plan,operation:firstOperation,chartId:'r',source:'feb-horizontal',after:'2026-02',specHash:hashValue(firstDoc)}
    const firstId = hashValue(first)
    atomicWriteJson(join(root,'templates',firstId+'.json'),first)
    atomicWriteJson(join(root,'templates','active.json'),firstId)

    const secondOperation = {type:'topN',value:5} as const
    const secondDoc = replayOperation(firstDoc,'r',secondOperation)
    const second = {parent:firstId,plan,operation:secondOperation,chartId:'r',source:'mar-top5',after:'2026-03',specHash:hashValue(secondDoc)}
    const secondId = hashValue(second)
    atomicWriteJson(join(root,'templates',secondId+'.json'),second)
    atomicWriteJson(join(root,'templates','active.json'),secondId)

    const loaded = activeTemplate(root,base,plan)
    expect(loaded.doc).toEqual(secondDoc)
    expect(loaded.doc.charts[0].variant).toBe('horizontal')
    expect(loaded.doc.charts[0].data?.transform?.at(-1)).toEqual({type:'limit',value:5})
    expect(base.charts[0].variant).toBeUndefined()
  } finally { rmSync(root,{recursive:true,force:true}) }
})

it('keeps the old active template when publishing is interrupted before the head write', () => {
  const root = mkdtempSync(join(tmpdir(),'template-version-interrupt-'))
  try {
    const base: AgentReportSpec = {charts:[{id:'r',type:'bar',title:'Sales',encoding:{}}]}
    const plan = hashValue('plan')
    const parent = hashValue(base)
    const operation = {type:'orientation',value:'horizontal'} as const
    const doc = replayOperation(base,'r',operation)
    const record = {parent,plan,operation,chartId:'r',source:'period-edit',after:'2026-02',specHash:hashValue(doc)}
    const id = hashValue(record)
    const interruptedWriter = (path: string, value: unknown) => {
      if (path.endsWith('active.json')) throw new Error('simulated interrupted head write')
      atomicWriteJson(path,value)
    }
    expect(() => commitTemplateVersion(root,id,record,interruptedWriter)).toThrow('simulated interrupted')
    expect(activeTemplate(root,base,plan)).toEqual({id:parent,doc:base})
  } finally { rmSync(root,{recursive:true,force:true}) }
})

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

// Technical baseline: catalog selection only. This does not simulate an AI agent or evaluate quality.
const root = resolve('test_data/evaluation/cases')
const out = process.argv[2] ? resolve(process.argv[2]) : mkdtempSync(join(tmpdir(), 'miao-eval-adaptive-'))
mkdirSync(out, { recursive: true })
if (readdirSync(out).length) throw new Error(`Output directory must be empty: ${out}`)
const cli = resolve('packages/miao-viz-cli/dist/cli.cjs')
const git = spawnSync('git', ['rev-parse', 'HEAD'], { encoding:'utf8' }).stdout.trim()
const cliSha256 = createHash('sha256').update(readFileSync(cli)).digest('hex')
const results = []
for (const id of readdirSync(root).sort()) {
  const folder = join(root,id), task = JSON.parse(readFileSync(join(folder,'case.json'),'utf8'))
  const dir=join(out,id); mkdirSync(dir)
  const periodic=id==='09-activities'||id==='10-project'
  const input=join(folder,periodic?'period-1.csv':'input.csv')
  const context=join(dir,'context.json'), profile=join(dir,'profile.json'), spec=join(dir,'spec.yaml')
  const output=join(dir,'report.html'), project=join(dir,'project')
  const inputFiles=periodic?[input,join(folder,'period-2.csv')]:[input]
  if (id==='10-project') inputFiles.push(join(folder,'project-config.json'))
  const inputHashes=Object.fromEntries(inputFiles.map(file=>[file.split('/').at(-1),createHash('sha256').update(readFileSync(file)).digest('hex')]))
  const run={id, data_kind:task.data_kind, input_sha256:inputHashes,steps:[],quality:'not_evaluated'}
  function execute(name,args) {
    const p=spawnSync(process.execPath,[cli,...args],{encoding:'utf8',maxBuffer:20*1024*1024})
    let value; try { value=JSON.parse(p.stdout) } catch { value={ok:false,code:'INVALID_JSON',message:p.stderr} }
    writeFileSync(join(dir,`${name}.json`),JSON.stringify({exitCode:p.status,result:value,stderr:p.stderr},null,2))
    const pass=p.status===0&&value.ok===true
    run.steps.push({name,ok:pass,code:value.code??null})
    if (!pass) throw new Error(`${name}: ${value.code||p.stderr}`)
    return value
  }
  try {
    const isProject=id==='10-project', config=join(folder,'project-config.json')
    const dates=['--period-start','2026-01-19','--period-end','2026-01-25']
    execute('analyze',['data','analyze',input,'--intent',task.question,...(isProject?['--project-config',config,...dates]:[]),'--output',context])
    writeFileSync(profile,JSON.stringify(execute('profile',['data','profile',input])))
    const ctx=JSON.parse(readFileSync(context,'utf8')).value
    const entries=ctx.catalog?.blocks||[]
    const block=isProject?'project-status':entries.find(x=>x.id==='snapshot-ranking')?.id ?? entries[0]?.id
    run.block=block??null
    if(!block) throw new Error('No catalog block is applicable')
    execute('instantiate',['spec','block','instantiate',block,'--context',context,'--output',spec])
    execute('validate',['spec','validate','--spec',spec,'--profile',profile,'--context',context,'--verify'])
    execute('render',['render','report','--input',input,'--spec',spec,'--context',context,'--output',output])
    if(periodic) {
      execute('init',['report','init',project,'--input',input,'--spec',spec,'--context',context,...(isProject?['--project-config',config]:[]),'--period','period1',...(isProject?dates:[])])
      execute('update',['report','update',project,'--input',join(folder,'period-2.csv'),'--period','period2',...(isProject?['--period-start','2026-01-26','--period-end','2026-02-01']:[])])
    }
  } catch(e) { run.stopped=String(e.message) }
  results.push(run)
  console.log(`${id}: ${run.stopped ?? 'technical workflow completed'}`)
}
writeFileSync(join(out,'summary.json'),JSON.stringify({created_at:new Date().toISOString(),git_head:git,cli_sha256:cliSha256,node:process.version,mode:'catalog-block-technical-baseline',notes:'Not an agent run; no score or quality assessment.',results},null,2)+'\n')
console.log(`Results: ${out}`)
if(results.some(x=>x.stopped)) process.exitCode=1

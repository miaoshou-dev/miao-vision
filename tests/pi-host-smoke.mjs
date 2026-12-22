import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
const root=realpathSync(mkdtempSync(join(tmpdir(),'miao-real-pi-')))
process.env.MIAO_VISION_HOME=join(root,'test-home')
let requests=0
const server=createServer(async(req,res)=>{
  let raw='';for await(const chunk of req) raw+=chunk
  let body;try { body=JSON.parse(raw) } catch {res.writeHead(400);res.end();return}
  requests++
  const last=body.messages.at(-1)
  let tool
  if(last?.role==='user') { const id=JSON.stringify(last.content).match(/with id ([\w-]+)/)?.[1]; tool={name:'take_miao_vision_message',arguments:JSON.stringify({id})} }
  else if(last?.role==='tool' && last.name!=='reply_miao_vision_message') { let value; try { value=JSON.parse(last.content) } catch { value={} }; if(value?.id && value.status === 'taken') tool={name:'reply_miao_vision_message',arguments:JSON.stringify({id:value.id,reply:'Verified Pi reply'})} }
  res.writeHead(200,{'content-type':'text/event-stream'})
  const delta=tool?{role:'assistant',tool_calls:[{index:0,id:'call_'+requests,type:'function',function:tool}]}:{role:'assistant',content:'Done.'}
  res.write('data: '+JSON.stringify({id:'chatcmpl-test',object:'chat.completion.chunk',created:1,model:'fake',choices:[{index:0,delta,finish_reason:null}]})+'\n\n')
  res.write('data: '+JSON.stringify({id:'chatcmpl-test',object:'chat.completion.chunk',created:1,model:'fake',choices:[{index:0,delta:{},finish_reason:tool?'tool_calls':'stop'}]})+'\n\n')
  res.end('data: [DONE]\n\n')
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const port=server.address().port
const provider=join(root,'provider.ts')
writeFileSync(provider,`export default function(pi) { pi.registerProvider('miao-test', { baseUrl: 'http://127.0.0.1:${port}/v1', apiKey: 'test', api: 'openai-completions', models: [{ id: 'fake', name: 'Fake', reasoning: false, input: ['text'], cost: {input:0,output:0,cacheRead:0,cacheWrite:0}, contextWindow: 128000, maxTokens: 1000 }] }) }`)
let stderr='', url, pi; const lines=[]
let standaloneUrl, viewerPid
function startPi() {
 url=undefined
 pi=spawn('pi',['--mode','rpc','--session-id','miao-e2e','--session-dir',join(root,'sessions'),'--no-extensions','--no-skills','--no-context-files','--provider','miao-test','--model','fake','-e',resolve('packages/miao-vision-pi/extensions/index.ts'),'-e',provider],{cwd:root,env:{...process.env,PATH:resolve('node_modules/.bin')+':'+process.env.PATH},stdio:['pipe','pipe','pipe']})
 pi.stderr.on('data',x=>stderr+=x)
 createInterface({input:pi.stdout}).on('line',line=>{lines.push(line); const m=line.match(/http:\/\/127\.0\.0\.1:\d+\//);if(m)url=m[0]})
}
startPi()
async function wait(fn,label) {const end=Date.now()+25000;while(Date.now()<end){const v=await fn();if(v)return v;await new Promise(r=>setTimeout(r,100))} throw Error(label+'\n'+lines.slice(-10).join('\n')+'\n'+stderr)}
try {
 await wait(()=>url,'No Viewer URL')
 standaloneUrl = url
 const discoveryPort=20000+createHash('sha256').update(root).digest().readUInt32BE(0)%40000
 const identity=await (await fetch(`http://127.0.0.1:${discoveryPort}/`)).json()
 assert.equal(identity.root,root)
 viewerPid=identity.pid
 const post=async(path,data)=>{const resp=await fetch(url+path,{method:'POST',headers:{origin:new URL(url).origin,'content-type':'application/json'},body:JSON.stringify(data)}); const value=await resp.json(); if(!resp.ok)throw Error(JSON.stringify(value));return value}
 await post('api/runs',{runId:'test-run',kind:'report',title:'Test'})
 const artifact=join(root,'artifact.html');writeFileSync(artifact,'<h1>Test</h1>')
 await post('api/runs/test-run/events',{type:'artifact.updated',runId:'test-run',sequence:0,timestamp:new Date().toISOString(),kind:'report',primaryPath:artifact,verified:true,deliveryStatus:'ready'})
 await wait(async()=> (await (await fetch(url+'api/conversation/host?runId=test-run')).json()).value.canBind,'No Pi heartbeat')
 await post('api/conversation/bind',{runId:'test-run'})
 const msg=(await post('api/conversation',{runId:'test-run',text:'Explain the chart',targets:[]})).value
 const result=await wait(async()=>{const b=await (await fetch(url+'api/conversation?runId=test-run')).json();return b.value.find(m=>m.id===msg.id&&m.status==='replied')},'No Pi reply')
 assert.equal(result.reply, 'Verified Pi reply')
 assert.ok(lines.some(x => x.includes('agent_start')))
 assert.ok(lines.some(x => x.includes('take_miao_vision_message')))
 assert.ok(lines.some(x => x.includes('reply_miao_vision_message')))
 await wait(()=>lines.some(x=>x.includes('agent_settled')), 'Pi did not settle')
 const oldPi=pi
 const exited=new Promise(resolve=>oldPi.once('exit',resolve))
 oldPi.stdin.end()
 await exited
 await wait(async()=> !(await (await fetch(standaloneUrl+'api/conversation/host?runId=test-run')).json()).value.online, 'Session did not go offline')
 const pending=(await post('api/conversation',{runId:'test-run',text:'After reconnect',targets:[]})).value
 assert.equal(pending.status, 'waiting')
 startPi()
 await wait(()=>url,'No reconnected Viewer URL')
 const restored=await wait(async()=>{try { const b=await (await fetch(url+'api/conversation?runId=test-run')).json();return b.value.find(m=>m.id===pending.id&&m.status==='replied') } catch { return false }},'Pending message was not delivered after reconnect')
 assert.equal(restored.reply, 'Verified Pi reply')
 console.log('Pi host wake, offline enqueue, reply, and restart recovery passed with a local deterministic model.')
} finally { pi.stdin.end(); pi.kill('SIGTERM'); if(viewerPid) try { process.kill(viewerPid,'SIGTERM') } catch {}; server.close(); rmSync(root,{recursive:true,force:true}) }

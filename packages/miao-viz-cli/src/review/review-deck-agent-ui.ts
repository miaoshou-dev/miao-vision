export const deckAgentRuntime = String.raw`
function renderDeckTextCandidate(card,message,refresh) {
 const revision=message.textRevision;if(!revision)return;
 const state=document.createElement('small'), labels={waiting:'等待文字候选',candidate:'待确认',generating:'正在生成正式版本',completed:'已完成',failed:'发布失败',cancelled:'已取消'};
 state.textContent='文字修订 · '+(labels[revision.state]||revision.state)+(current()?.kind==='deck'?' · 第 '+(revision.slideIndex+1)+' 页':'')+' · 基准 '+message.runId;
 if(revision.error)state.textContent+='：'+revision.error;card.append(state);
 if(!revision.candidate)return;
 const before=document.createElement('p'),after=document.createElement('p'),reason=document.createElement('p');
 before.textContent='原文：'+revision.original;after.textContent='候选：'+revision.candidate.value;reason.textContent='说明：'+revision.candidate.explanation+(current()?.kind==='deck'?'；候选尚未发布，确认后将执行 Spec、数据、证据和布局校验。':'；候选尚未发布，确认后将验证 Spec、数据和证据并生成版本。');card.append(before,after,reason);
 if(revision.state==='completed'){const done=document.createElement('small');done.textContent='已发布版本：'+revision.childRunId;card.append(done);return}
 if(!['candidate','failed','generating'].includes(revision.state))return;
 const button=document.createElement('button');button.type='button';button.className='primary';button.textContent=revision.state==='generating'?'检查或重试发布':'确认候选并生成版本';
 button.onclick=async()=>{button.disabled=true;try{const response=await fetch('/api/conversation/confirm-text',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:message.id,digest:revision.candidate.digest})}),body=await response.json();if(!response.ok)throw Error(body.message);const child=body.value?.textRevision?.childRunId;if(child&&current()?.runId===message.runId){ui.currentId=child;ui.targetId=child;ui.baseId=message.runId;ui.signature=null;await load()}await refresh()}catch(error){const output=document.getElementById('conversationError');output.hidden=false;output.textContent=error.message;await refresh()}finally{button.disabled=false}};card.append(button);
}
`

export const deckChartRuntime = String.raw`
function renderDeckChartCandidate(card,message,refresh) {
 const revision=message.chartRevision;if(!revision)return;
 const state=document.createElement('small'), labels={waiting:'等待图表候选',preparing:'校验并生成预览',candidate:'待确认',generating:'正在生成正式版本',completed:'已完成',failed:'处理失败',cancelled:'已取消'};
 state.textContent='图表修订 · '+(labels[revision.state]||revision.state)+(revision.artifactKind==='report'?' · 报告图表':' · 第 '+(revision.slideIndex+1)+' 页')+' · 基准 '+message.runId;if(revision.error)state.textContent+='：'+revision.error;card.append(state);
 const candidate=revision.candidate;if(!candidate)return;const operation=candidate.operation, diff=document.createElement('p'), detail=document.createElement('p');
 diff.textContent=operation.type==='sort'?'排序：'+revision.originalSort?.field+' '+revision.originalSort?.order+' → '+operation.field+' '+operation.order:'字段映射 '+operation.channel+'：'+revision.originalEncoding[operation.channel]+' → '+operation.field;
 detail.textContent='说明：'+candidate.explanation+'；预览已通过字段、Spec 和布局检查，确认后重新校验并发布。';card.append(diff,detail);
 const preview=document.createElement('img');preview.alt='图表候选预览';preview.style.maxWidth='100%';preview.src='/api/conversation/chart-preview?id='+encodeURIComponent(message.id)+'&digest='+encodeURIComponent(candidate.digest);card.append(preview);
 if(revision.state==='completed'){const done=document.createElement('small');done.textContent='已发布版本：'+revision.childRunId;card.append(done);return}
 if(!['candidate','failed','generating'].includes(revision.state))return;
 const button=document.createElement('button');button.type='button';button.className='primary';button.textContent=revision.state==='generating'?'检查或重试图表发布':'确认图表候选并生成版本';
 button.onclick=async()=>{button.disabled=true;try{const response=await fetch('/api/conversation/confirm-chart',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:message.id,digest:candidate.digest})}),body=await response.json();if(!response.ok)throw Error(body.message);const child=body.value?.chartRevision?.childRunId;if(child&&current()?.runId===message.runId){ui.currentId=child;ui.targetId=child;ui.baseId=message.runId;ui.moduleIds=[];ui.signature=null;await load()}await refresh()}catch(error){const output=document.getElementById('conversationError');output.hidden=false;output.textContent=error.message;await refresh()}finally{button.disabled=false}};card.append(button);
}
`

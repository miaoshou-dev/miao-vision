export const deckConflictRuntime = String.raw`
async function showDeckConflict(run, currentRunId, message) {
 let panel=document.getElementById('deckConflict'); if(!panel){panel=document.createElement('section');panel.id='deckConflict';panel.className='group';$('deckSaveState').after(panel)}
 panel.replaceChildren(); panel.hidden=false;
 const heading=document.createElement('strong'), detail=document.createElement('p');heading.textContent='版本冲突';detail.className='hint';detail.textContent=message+' 基准版本：'+run.runId+'；当前版本：'+(currentRunId || '源 Spec 已变化或正在保存')+'。原草稿保留。';panel.append(heading,detail);
 if(!currentRunId)return;
 let latest; try { const response=await fetch('/api/runs/'+encodeURIComponent(currentRunId)+'/spec-map'); const body=await response.json();if(response.ok)latest=body.value } catch {}
 if(!latest)return;
 const drafts=readDeckTextDrafts(run), list=document.createElement('div');
 const baseSlides=run.artifact?.composition?.slides || [], newSlides=latest.items.filter(item=>item.kind==='slide');
 function unchangedTarget(path,draft) { const target=latest.items.find(item=>item.path===path&&item.directEdit), match=/^slides\[(\d+)\]/.exec(path); const index=match && Number(match[1]); const before=baseSlides.find(slide=>slide.slideIndex===index), after=newSlides.find(slide=>slide.slideIndex===index); return target && before?.hash && before.hash===after?.hash && target.title===draft.original ? target : null; }
 for(const [path,draft] of Object.entries(drafts)) { const target=latest.items.find(item=>item.path===path && item.directEdit);const safe=unchangedTarget(path,draft);const row=document.createElement('p');row.className='hint';row.textContent=path+'：基准「'+draft.original+'」；当前「'+(target?.title ?? '目标不可用')+'」；草稿「'+draft.value+'」'+(safe?'（可重新应用）':'（页面或内容变化，需手动处理）');list.append(row) }
 panel.append(list);const button=document.createElement('button');button.type='button';button.className='ghost';button.textContent='打开新版本并重新应用未冲突草稿';
 button.onclick=async()=>{const child={runId:currentRunId}, next={...readDeckTextDrafts(child)};let count=0;for(const [path,draft] of Object.entries(drafts)){const target=unchangedTarget(path,draft);if(target&&!next[path]){next[path]={...draft,original:target.title,specHash:latest.specHash};count++}}if(!writeDeckTextDrafts(child,next)){detail.textContent='无法保存到浏览器，原草稿保留。';return}ui.currentId=currentRunId;ui.targetId=currentRunId;ui.baseId=run.runId;ui.moduleIds=[];ui.signature=null;panel.hidden=true;await load();toast('已重新应用 '+count+' 处未冲突草稿；冲突草稿仍保留在基准版本。')};panel.append(button);
}
`

/** Browser draft records bind each edit to its original version and Spec hash. */
export const deckTextDraftRuntime = String.raw`
const deckDraftMemory = new Map(), deckDraftUnreadable = new Set();
function deckTextDraftKey(run) { return 'miao-viewer-deck-text-v2:' + run.runId; }
function readDeckTextDrafts(run) {
 const key=deckTextDraftKey(run); if(deckDraftMemory.has(key)) return deckDraftMemory.get(key);
 try { const raw=localStorage.getItem(key); if(!raw)return {}; const parsed=JSON.parse(raw); if(!parsed||typeof parsed!=='object'||Array.isArray(parsed)) throw Error('invalid'); return parsed; }
 catch { deckDraftUnreadable.add(key); setDeckSaveState('error','草稿无法读取，原数据已保留；刷新可能丢失新修改'); return {}; }
}
function writeDeckTextDrafts(run, records) {
 const key=deckTextDraftKey(run); deckDraftMemory.set(key,records);
 if(deckDraftUnreadable.has(key)) { setDeckSaveState('error','原草稿无法读取，新修改暂存在当前页面'); return false; }
 try { localStorage.setItem(key,JSON.stringify(records)); deckDraftMemory.delete(key); return true; }
 catch { setDeckSaveState('error','草稿存储失败，刷新可能丢失修改'); return false; }
}
function deckTextDraft(run,item) {
 const records=readDeckTextDrafts(run); if(records[item.path])return records[item.path];
 try {
  const value=localStorage.getItem('miao-viewer-text-draft:'+run.runId+':'+item.path) ?? localStorage.getItem('miao-viewer-deck-draft:'+run.runId+':'+item.path);
  if(value===null)return null;
  const hash=run.artifact?.fingerprints?.specHash;
  const record={path:item.path,original:item.title,value,updatedAt:new Date().toISOString(),specHash:hash || null,legacy:true};
  records[item.path]=record; writeDeckTextDrafts(run,records); return record;
 } catch { setDeckSaveState('error','草稿存储不可用，刷新可能丢失修改'); return null; }
}
function setDeckTextDraft(run,item,value) {
 const records=readDeckTextDrafts(run), existing=deckTextDraft(run,item);
 const next={...records};
 if(value===item.title && (!existing || existing.original===item.title)) delete next[item.path];
 else next[item.path]={path:item.path,original:existing?.original ?? item.title,value,updatedAt:new Date().toISOString(),specHash:existing?.specHash ?? ui.coverSpecHash ?? null};
 const saved=writeDeckTextDrafts(run,next);
 if(saved && !next[item.path]) { try { localStorage.removeItem('miao-viewer-text-draft:'+run.runId+':'+item.path); localStorage.removeItem('miao-viewer-deck-draft:'+run.runId+':'+item.path); } catch {} }
 return saved;
}
function discardDeckTextDraft(run,item) {
 const records={...readDeckTextDrafts(run)}; delete records[item.path];
 if(!writeDeckTextDrafts(run,records)) return false;
 try { localStorage.removeItem('miao-viewer-text-draft:'+run.runId+':'+item.path); localStorage.removeItem('miao-viewer-deck-draft:'+run.runId+':'+item.path); return true; } catch { return false; }
}
function carryDeckTextDrafts(run, childId, childHash, changes) {
 const records={...readDeckTextDrafts(run)};
 for(const change of changes) if(records[change.path]?.value===change.value) delete records[change.path];
 const child={runId:childId}, target={...readDeckTextDrafts(child)};
 for(const [path,record] of Object.entries(records)) { const submitted=changes.find(change=>change.path===path); target[path]={...record, original:submitted ? submitted.value : record.original, specHash:childHash}; }
 const saved=writeDeckTextDrafts(child,target);
 if(saved) writeDeckTextDrafts(run,records);
 return saved;
}
`

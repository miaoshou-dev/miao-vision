export const runtimeMindmap = `
const mindmapPalette=[['#2c253b','#8f77b2','#b69bf3'],['#20332f','#588d7e','#85cbb2'],['#352a29','#a77b62','#e4ad83'],['#252e3e','#667fa8','#93b7ed']];
function mindmapInfo(n,document=doc){
 if(!n||n.payload?.kind!=='mindmap')return null;
 const list=document.nodes.filter(item=>item.pageId===n.pageId&&item.payload?.kind==='mindmap'),byId=new Map(list.map(item=>[item.id,item]));
 let current=n,depth=0,seen=new Set();
 while(current.parentId&&byId.has(current.parentId)&&!seen.has(current.id)&&depth<5000){seen.add(current.id);const parent=byId.get(current.parentId);if(parent.payload.relation==='root')break;current=parent;depth++}
 const root=n.payload.relation==='root',branches=list.filter(item=>item.parentId===current.parentId),index=Math.max(0,branches.findIndex(item=>item.id===current.id));
 return{root,depth:root?0:depth+1,palette:mindmapPalette[index%mindmapPalette.length]}
}
function mindmapStyle(n,document=doc){
 const info=mindmapInfo(n,document);if(!info)return n.style;
 const legacy=n.style.fill==='#24212d'&&n.style.stroke==='#75658e';
 if(!legacy)return n.style;
 const [fill,stroke]=info.palette;
 return {...n.style,fill:info.root?'#59447f':info.depth===1?fill:'#211f28',stroke:info.root?'#a38bc7':info.depth===1?stroke:'#48434f',color:'#f5f1fb',fontSize:n.style.fontSize===16?(info.root?20:info.depth===1?16:14):n.style.fontSize,bold:n.style.bold||info.root||info.depth===1}
}
function mindmapEdge(c,a,b,document=doc){return Boolean(a&&b&&a.payload?.kind==='mindmap'&&b.payload?.kind==='mindmap'&&b.parentId===a.id)}
function mindmapPath(start,end){const mid=(start.x+end.x)/2;return 'M '+start.x+' '+start.y+' C '+mid+' '+start.y+' '+mid+' '+end.y+' '+end.x+' '+end.y}
function arrangeMindmap(previous){
 const list=nodes().filter(n=>n.payload?.kind==='mindmap');if(!list.length){say('当前页面没有思维导图节点',true);return false}
 if(list.some(n=>n.locked)){say('请先解锁思维导图节点再整理',true);return false}
 const byId=new Map(list.map(n=>[n.id,n])),children=new Map(list.map(n=>[n.id,[]]));
 for(const n of list)if(n.parentId&&byId.has(n.parentId))children.get(n.parentId).push(n);
 const roots=list.filter(n=>!n.parentId||!byId.has(n.parentId)),visited=new Set(),visiting=new Set(),heights=new Map();
 function measure(n,depth){if(depth>500||visiting.has(n.id)||visited.has(n.id))throw Error('思维导图存在循环或层级过深，无法整理');visiting.add(n.id);let total=0;const items=children.get(n.id);for(const child of items)total+=measure(child,depth+1);if(items.length>1)total+=(items.length-1)*24;visiting.delete(n.id);visited.add(n.id);const height=Math.max(n.height,total);heights.set(n.id,height);return height}
 try{for(const root of roots)measure(root,0);if(visited.size!==list.length)throw Error('思维导图存在循环，无法整理')}catch(error){say(error.message,true);return false}
 const before=previous??snapshot(),depthWidths=[];function widths(n,depth){depthWidths[depth]=Math.max(depthWidths[depth]||0,n.width);for(const child of children.get(n.id))widths(child,depth+1)}for(const root of roots)widths(root,0);
 const cols=[0];for(let i=1;i<depthWidths.length;i++)cols[i]=cols[i-1]+depthWidths[i-1]+120;
 let top=Math.min(...roots.map(n=>n.y)),left=Math.min(...roots.map(n=>n.x));const positions=[];
 function place(n,depth,y){positions.push({n,x:left+cols[depth],y:y+(heights.get(n.id)-n.height)/2});let cursor=y;for(const child of children.get(n.id)){place(child,depth+1,cursor);cursor+=heights.get(child.id)+24}}
 for(const root of roots){place(root,0,top);top+=heights.get(root.id)+64}if(positions.some(p=>Math.abs(p.x)>1000000||Math.abs(p.y)>1000000)){say('布局超出画布范围，请移动思维导图后重试',true);return false}for(const p of positions){p.n.x=p.x;p.n.y=p.y}scheduleChange(before);say('已自动整理思维导图');return true
}
function addMindmapChild(){
 const parent=doc.nodes.find(n=>selected.has(n.id)&&n.payload?.kind==='mindmap');if(!parent||parent.locked)return;
 if(nodes().some(n=>n.payload?.kind==='mindmap'&&n.locked)){say('请先解锁思维导图节点再添加分支',true);return}
 if(doc.nodes.length>=5000||doc.connections.length>=10000){say('白板对象已达上限',true);return}
 const before=snapshot(),id=crypto.randomUUID(),item={...structuredClone(parent),id,parentId:parent.id,x:parent.x+parent.width+120,y:parent.y,width:178,height:54,z:doc.nodes.length,locked:false,text:'新主题',payload:{kind:'mindmap',relation:'child'},style:{...parent.style,fill:'#24212d',stroke:'#75658e',fontSize:16,bold:false}};
 doc.nodes.push(item);doc.connections.push({id:crypto.randomUUID(),pageId:parent.pageId,from:parent.id,to:id,fromSide:'right',toSide:'left',route:'curved',toHead:'none',label:'',locked:false});selected=new Set([id]);if(!arrangeMindmap(before)){doc=JSON.parse(before);selected=new Set([parent.id]);draw();return}const body=world.querySelector('[data-id="'+CSS.escape(id)+'"] [data-text]');if(body)beginTextEdit(body)
}

`

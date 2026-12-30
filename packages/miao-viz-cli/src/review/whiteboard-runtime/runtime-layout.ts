export const runtimeLayout = `
function fitTextNode(item,body){
  if(item.type!=='note'&&item.type!=='shape')return false;
  const host=body.closest('[data-id]');
  if(!host)return false;
  const style=getComputedStyle(host),pad=value=>Number.parseFloat(value)||0;
  const probe=body.cloneNode(true);
  probe.removeAttribute('data-text');
  Object.assign(probe.style,{position:'fixed',left:'-100000px',top:'0',display:'block',width:'max-content',maxWidth:'none',whiteSpace:'pre',overflowWrap:'normal',visibility:'hidden'});
  document.body.append(probe);
  const width=Math.min(640,Math.max(item.width,probe.scrollWidth+pad(style.paddingLeft)+pad(style.paddingRight)+2));
  probe.remove();
  const grewWidth=width>item.width;
  if(grewWidth){item.width=width;host.style.width=width+'px'}
  const height=Math.min(100_000,Math.max(item.height,body.scrollHeight+pad(style.paddingTop)+pad(style.paddingBottom)));
  const grewHeight=height>item.height;
  if(grewHeight){item.height=height;host.style.height=height+'px'}
  return grewWidth||grewHeight;
}
`

/* 虚拟合看。按原页取可见窗口，保留裁边之外的原图和每一处页界。 */
((g)=>{
'use strict';
const I=g.Illustration,{need}=g.Edition;
const alignmentURL=new URL('spread-align.js',document.currentScript.src).href;
let aligning;
function alignmentTool(){
 if(g.SpreadAlign)return Promise.resolve(g.SpreadAlign);
 if(!aligning)aligning=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.onload=()=>g.SpreadAlign?resolve(g.SpreadAlign):script.onerror();
  script.onerror=()=>{script.remove();aligning=null;reject(Error('无法载入重叠对齐工具，请检查本机程序是否完整。'))};
  script.src=alignmentURL;document.head.append(script)
 });
 return aligning
}
const el=(tag,txt='',cls='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=txt;return e};
// 试读按当前排法取原页，页界、标签和标记只叠在预览上。以实际整数像素分界反推原页框。
async function readingRaster(plan,frames,sourceOf,signal){
 const density=Math.max(...plan.boxes.map(q=>frames.get(q.pageId)[1]/q.fh));
 const ratio=Math.min(density,4600/plan.width,4600/plan.height,Math.sqrt(10000000/(plan.width*plan.height)));
 const cv=document.createElement('canvas'),boxes=[];
 cv.width=Math.round(plan.width*ratio);cv.height=Math.round(plan.height*ratio);
 need(Math.min(cv.width,cv.height)>=48,'合看图太窄，请减少合看的页数。');
 const ctx=cv.getContext('2d',{willReadFrequently:true});need(ctx,'无法分配跨页试读画布。');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);
 try{
  for(const q of plan.boxes){
   const src=await sourceOf(q.pageId);signal.throwIfAborted();
   const x=Math.round(q.x*ratio),y=Math.round(q.y*ratio);
   const w=Math.round((q.x+q.w)*ratio)-x,h=Math.round((q.y+q.h)*ratio)-y;
   need(w>0&&h>0,'原页在合看中太窄，请调整裁边或减少页数。');
   const fw=w*q.fw/q.w,fh=h*q.fh/q.h;
   boxes.push({x,y,w,h,fw,fh,l:q.l,t:q.t,pageId:q.pageId});
   // 分片读取，避免对整张大图反复缩放。每块都由同一条整数边界起算。
   for(let j=0;j<h;j+=2000)for(let i=0;i<w;i+=2000){
    const sw=Math.min(2000,w-i),sh=Math.min(2000,h-j),l=q.l+i/fw,t=q.t+j/fh;
    const tile=await src.read([l,t,sw/fw,sh/fh],sw,sh,signal);
    try{
     signal.throwIfAborted();
     if(tile.rawBounds){
      const [u,v,a,b]=tile.rawBounds;
      ctx.drawImage(tile,(l-u)*tile.width/a,(t-v)*tile.height/b,sw/fw*tile.width/a,sh/fh*tile.height/b,x+i,y+j,sw,sh)
     }else ctx.drawImage(tile,x+i,y+j,sw,sh)
    }finally{tile.width=tile.height=0}
   }
  }
  return {cv,boxes,tall:plan.tall}
 }catch(err){cv.width=cv.height=0;throw err}
}
function locateCell(raster,rect){
 const area=([l,t,r,b])=>(r-l)*(b-t);
 const total=raster.boxes.reduce((n,q)=>{const z=I.clip(q,rect);return n+(z?area(z):0)},0);
 need(total>0,'所选字格落在页外空白处，请核对原页边界后重选。');
 return {gap:total<area(rect),pieces:I.split(raster,rect)}
}
function open({b,a,page,source,initial,cut,parent,apply,visit,save}){
 const x=I.index(b,a),ref=i=>x.at(b.pages[i]).pageId,number=pid=>x.byId.get(pid).i+1;
 const first=Math.min(page,Math.max(0,b.pages.length-2));
 const draft=initial?I.layout(initial):{id:crypto.randomUUID(),revision:1,name:'合看 '+((a.spreads?.length||0)+1),note:'',direction:'rtl',
  parts:b.pages.slice(first,first+2).map((_,i)=>I.part(ref(first+i)))};
 let active=draft.parts.find(p=>p.pageId===ref(page))||draft.parts[0];
 const dlg=el('dialog');dlg.id='spreadDesk';dlg.setAttribute('aria-label','跨页大图');
 dlg.innerHTML='<div class="sp-top"><h2>跨页大图</h2><span id="spBook"></span><div class="sp-flex"></div><button id="spClose">关闭</button><button class="solid" id="spSave">保留组合</button></div>'+
 '<div class="sp-grid"><div class="sp-left"><div class="sp-tools"><button id="spSingle">看原页</button><button id="spSeam">页缝</button><button id="spDraw">跨页圈图</button><div class="sp-flex"></div><button id="spLess" aria-label="缩小合看">−</button><button id="spFit" title="恢复全图">适屏</button><button id="spMore" aria-label="放大合看">＋</button></div>'+
 '<div id="spView" tabindex="0" aria-label="大图窗口，可拖动或用方向键平移"><div id="spWorld"></div></div>'+
 '<div class="sp-foot"><div id="spJumps"></div><span id="spQuality"></span></div></div>'+
 '<div class="sp-right"><div id="spArea" hidden><h3>新圈局部</h3><label>图名<input id="spAreaName" maxlength="120"></label><p id="spPieces"></p><div class="sp-row"><button id="spDiscard">取消这次圈图</button><button class="solid" id="spLink">保留并选句</button></div></div>'+
 '<div id="spControls"><div class="sp-row"><h3>页面排列</h3><button id="spNew" class="flat">新建组合</button></div>'+
 '<label>合看名称<input id="spName" maxlength="120"></label><label>按以下次序排列<select id="spDir"></select></label>'+
 '<div id="spMembers"></div><div class="sp-row"><select id="spPage" aria-label="添加原页"></select><button id="spAdd">添加</button></div>'+
 '<details id="spAdjust"><summary>裁边与对齐</summary><div id="spInputs"></div><button id="spReset" class="flat">还原这张</button></details>'+
 '<label>排法依据与缺失处<textarea id="spNote" rows="2" maxlength="1200" placeholder="如版心朝内，页缝有缺字"></textarea></label></div>'+
 '<div id="spSaved"></div></div></div><div id="spMsg" role="status"></div>';
 parent.append(dlg);
 const $=k=>dlg.querySelector('#sp'+k),view=$('View'),world=$('World'),frames=new Map(),cache=new Map();
 let changed=false,scene=null,scale=1,base=1,solo=false,boundaries=true,draw=false,drag=null,area=null,seq=0,job=null,timer,loaded=false;
 let hits=[];
 let previous=null,viewport=null;
 const geometryKey=()=>JSON.stringify([draft.direction,draft.parts]);
 const say=(s,bad=false)=>{$('Msg').textContent=s;$('Msg').classList.toggle('warn',bad)};
 const safe=f=>async e=>{try{await f(e)}catch(err){if(dlg.open&&err.name!=='AbortError')say(err.message||'合看未完成',true)}};
 const btn=(text,fn,cls='')=>{const w=el('button',text,cls);w.onclick=safe(fn);return w};
 const plain=()=>solo||draft.parts.length===1;
 const current=()=>solo?{...draft,parts:[I.part(active.pageId)]}:draft;
 const previews=new Map();
 const sourceOf=async pid=>{
  if(!cache.has(pid))cache.set(pid,source(x.byId.get(pid).p).catch(e=>{cache.delete(pid);throw e}));
  return cache.get(pid)
 };
 function put(e,x,y,w,h){
  e.style.left=x+'px';e.style.top=y+'px';e.style.width=w+'px';e.style.height=h+'px'
 }
 function point(cx,cy){
  const r=world.getBoundingClientRect();return [(cx-r.left)/scale,(cy-r.top)/scale]
 }
 function move(x,y,sx=view.clientWidth/2,sy=view.clientHeight/2){
  view.scrollLeft=world.offsetLeft+x*scale-sx;view.scrollTop=world.offsetTop+y*scale-sy
 }
 function center(){
  const r=view.getBoundingClientRect();return point(r.left+view.clientWidth/2,r.top+view.clientHeight/2)
 }
 function rememberView(){
  viewport={width:view.clientWidth,height:view.clientHeight,center:center()}
 }
 function mark(rect,cls,name=''){
  const w=el('div','',cls);put(w,rect[0]*scale,rect[1]*scale,(rect[2]-rect[0])*scale,(rect[3]-rect[1])*scale);
  if(name)w.append(el('span',name));world.append(w);return w
 }
 function paint(){
  world.replaceChildren();const W=scale*scene.width,H=scale*scene.height;
  world.style.width=W+'px';world.style.height=H+'px';
  world.style.marginTop=Math.max(0,(view.clientHeight-H-28)/2)+'px';
  for(const [i,q] of scene.boxes.entries()){
   const block=el('div','','sp-tile');block.dataset.page=number(q.pageId);
   put(block,q.x*scale,q.y*scale,q.w*scale,q.h*scale);world.append(block);q.node=block;
   if(previews.has(q.pageId))block.append(previews.get(q.pageId));
   if(boundaries){
    const tag=el('div','第 '+number(q.pageId)+' 张','sp-tag');tag.style.left=q.x*scale+'px';tag.style.top=q.y*scale+'px';world.append(tag);
    if(i){
     const seam=el('div','','sp-seam '+(scene.tall?'horizontal':'vertical'));if(scene.tall)put(seam,0,q.y*scale,W,0);else put(seam,q.x*scale,0,0,H);
     world.append(seam)
    }
   }
  }
  for(const c of initial?.cuts||[]){
   const regions=[];
   for(const fid of c.figureIds){
    const f=x.figures.get(fid),q=scene.boxes.find(b=>b.pageId===f.pageId),r=q&&I.project(q,f.rect);
    if(r)regions.push(r)
   }
   if(boundaries&&!area)regions.forEach((r,i)=>mark(r,'sp-region',!i?c.name:''))
  }
  if(area)mark(area.bounds,'sp-preview',area.name);
  if(!area)for(const r of hits)mark(r,'sp-reading-hit');
  $('Fit').textContent=Math.round(scale/base*100)+'%';$('Seam').setAttribute('aria-pressed',boundaries)
 }
 function queue(ms=70){
  if(!scene)return;clearTimeout(timer);job?.abort();job=new AbortController();const {signal}=job;
  $('Quality').textContent='读取可见区域…';loaded=false;status();
  timer=setTimeout(async()=>{
   try{
    const [u,v]=point(view.getBoundingClientRect().left,view.getBoundingClientRect().top);
    const margin=42/scale,r=[u-margin,v-margin,u+view.clientWidth/scale+margin,v+view.clientHeight/scale+margin];
    const ratio=Math.min(2,window.devicePixelRatio||1);
    let n=0;
    for(const q of scene.boxes){
     const z=I.clip(q,r);if(!z){q.node.querySelector('.sp-detail')?.remove();continue}
     const [l,t,R,B]=z,w=R-l,h=B-t;
     const src=await sourceOf(q.pageId);signal.throwIfAborted();
     const cv=await src.read([q.l+(l-q.x)/q.fw,q.t+(t-q.y)/q.fh,w/q.fw,h/q.fh],w*scale*ratio,h*scale*ratio,signal);
     signal.throwIfAborted();
     if(cv.rawBounds){
      const [u,v,rw,rh]=cv.rawBounds;
      put(cv,(u-q.l)*q.fw*scale,(v-q.t)*q.fh*scale,rw*q.fw*scale,rh*q.fh*scale)
     }else put(cv,(l-q.x)*scale,(t-q.y)*scale,w*scale,h*scale);
     cv.className='sp-detail';
     if(!previews.has(q.pageId)&&Math.abs(w-q.w)<.001&&Math.abs(h-q.h)<.001){
      const small=document.createElement('canvas'),k=Math.min(1,960/Math.max(cv.width,cv.height));
      small.width=Math.max(1,Math.round(cv.width*k));small.height=Math.max(1,Math.round(cv.height*k));
      small.getContext('2d').drawImage(cv,0,0,small.width,small.height);small.className='sp-preview-page';
      previews.set(q.pageId,small)
     }
     const preview=previews.get(q.pageId);q.node.replaceChildren(...(preview?[preview,cv]:[cv]));n++
    }
    $('Quality').textContent=n?'原件局部 · '+n+' 张':'当前位置无原图';loaded=!!n;status()
   }catch(e){if(!signal.aborted){$('Quality').textContent='读取中断';say('原件局部载入失败。请缩小或切换原页重试。'+e.message,true)}}
  },ms)
 }
 function setScale(k,pos,offset){
  if(!scene)return;
  scale=Math.max(base,Math.min(k,base*256,8000000/Math.max(scene.width,scene.height)));
  paint();move(...(pos||[scene.width/2,scene.height/2]),...(offset||[]));rememberView();queue(10)
 }
 function fit(){
  if(!scene)return;
  base=Math.min(Math.max(50,view.clientWidth-30)/scene.width,Math.max(50,view.clientHeight-30)/scene.height);
  setScale(base)
 }
 function focus(rect){
  const [l,t,r,b]=rect;
  setScale(.78*Math.min(view.clientWidth/(r-l),view.clientHeight/(b-t)),[(l+r)/2,(t+b)/2])
 }
 function focusCut(c){
  const ranges=[];
  for(const k of c.figureIds){
   const f=x.figures.get(k),q=scene?.boxes.find(q=>q.pageId===f.pageId),r=q&&I.project(q,f.rect);
   if(r)ranges.push(r)
  }
  need(ranges.length,'请返回组合查看此局部');
  focus([0,1,2,3].map(i=>(i<2?Math.min:Math.max)(...ranges.map(r=>r[i]))))
 }
 function jumps(){
  const box=$('Jumps');box.replaceChildren(btn('全图',fit));
  scene.boxes.forEach((q,i)=>{
   if(i)box.append(btn('缝 '+i,()=>{
    const prev=scene.boxes[i-1],mid=scene.tall?(q.x+q.w/2+prev.x+prev.w/2)/2:(q.y+q.h/2+prev.y+prev.h/2)/2;
    const axis=scene.tall?q.y:q.x;
    setScale(Math.max(base*2.4,(scene.tall?view.clientWidth:view.clientHeight)/550),scene.tall?[mid,axis]:[axis,mid])
   },'sp-joint'));
   box.append(btn('第 '+number(q.pageId)+' 张',()=>focus([q.x,q.y,q.x+q.w,q.y+q.h])))
  })
 }
 function status(){
  $('Single').textContent=solo?'回合看':'看原页';$('Single').disabled=draft.parts.length<2||!!area;
  $('Draw').textContent=draw?'取消框选':plain()?'圈局部':'跨页圈图';
  $('Draw').disabled=!loaded||!!area;$('Save').disabled=!loaded||plain()&&!area;$('Link').disabled=!loaded;
  $('Save').textContent=area?'保留局部':'保留组合';
  $('Area').hidden=!area;$('Controls').inert=!!area;$('Saved').hidden=!!area;
  $('Export').disabled=!loaded||plain()||!!area;
  $('Read').disabled=!loaded||plain()||!!area||draw;
  $('Align').disabled=$('Read').disabled;
  $('UndoAlign').hidden=!previous||plain();
  $('UndoAlign').disabled=$('Read').disabled;
  world.classList.toggle('sp-pen',draw);view.classList.toggle('sp-pen',draw)
 }
 function stop(){
  drag=null;draw=false;world.querySelector('.sp-temp')?.remove();status()
 }
 async function refresh(after){
  if(previous&&geometryKey()!==previous.key)previous=null;
  clearReading();
  const serial=++seq;clearTimeout(timer);job?.abort();scene=null;loaded=false;previews.clear();stop();
  world.replaceChildren();$('Jumps').replaceChildren();$('Quality').textContent='核对尺寸…';
  const plan=current();
  for(const {pageId} of plan.parts){
   const info=await sourceOf(pageId);if(seq!==serial||!dlg.open)return;
   const orig=x.byId.get(pageId).page.frame;
   need(!orig||orig.every((n,i)=>n===info.frame[i]),'显示尺寸与原页记录不符。');
   frames.set(pageId,info.frame)
  }
  scene=I.compose(a.pages.map(p=>({pageId:p.pageId,frame:frames.get(p.pageId)})),plan);
  status();fit();jumps();if(after)after();
  say(solo?'正在看完整原页，临时隐藏裁边与错位。':'按住拖动画面，双击放大，按住 Ctrl 滚轮缩放。页缝两侧请分别核对原件。')
 }
 function fields(){
  $('Adjust').querySelector('summary').textContent='第 '+number(active.pageId)+' 张 · 裁边与对齐';
  const box=$('Inputs');box.replaceChildren();
  const change=(name,k,value,min,max,apply)=>{
   const field=el('label',name),w=el('input');w.id='sp'+k;w.type='number';w.step=k.startsWith('Crop')?'0.01':'0.1';w.min=min;w.max=max;w.value=value;
   w.onchange=safe(async()=>{
    const n=w.valueAsNumber;
    if(!w.checkValidity()||!Number.isFinite(n)){w.value=value;throw Error('数值需在 '+min+' 与 '+max+' 之间，步长 '+w.step)}
    const prev=structuredClone(active);apply(n);
    try{I.compose(a.pages.map(p=>({pageId:p.pageId,frame:[1,1]})),draft)}
    catch(e){Object.assign(active,prev);w.value=value;throw e}
    value=n;changed=true;solo=false;await refresh()
   });
   field.append(w);box.append(field)
  };
  ['左边 %','上边 %','右边 %','下边 %'].forEach((name,i)=>change(name,'Crop'+i,active.trim[i]/100,0,95,n=>active.trim[i]=Math.round(n*100)));
  change('大小 %','Scale',active.scale/10,50,200,n=>active.scale=Math.round(n*10));
  change(draft.direction==='ttb'?'向右移 %':'向下移 %','Offset',active.offset/10,-100,100,n=>active.offset=Math.round(n*10));
  box.append(el('small','负数反向移动。横排以等高为基准，纵排以等宽为基准。只裁显示范围。'))
 }
 function members(){
  const list=$('Members');list.replaceChildren();
  const pagePick=$('Page');pagePick.replaceChildren();
  for(const [i,p] of b.pages.entries())if(!draft.parts.some(q=>q.pageId===ref(i)))
   pagePick.add(new Option('第 '+(i+1)+' 张　'+(p.label||b.files[p.file].name),i));
  const last=number(draft.parts.at(-1).pageId);if(Array.from(pagePick.options).some(o=>+o.value===last))pagePick.value=last;
  $('Add').disabled=!pagePick.options.length||draft.parts.length>=12;
  draft.parts.forEach((p,j)=>{
   const row=el('div','','sp-member'),n=number(p.pageId);
   const switchPage=btn((j+1)+'　原件第 '+n+' 张',async()=>{
    active=p;members();$('Adjust').open=true;if(solo)await refresh()
   });
   switchPage.title=b.files[b.pages[n-1].file].name;switchPage.setAttribute('aria-pressed',p===active);
   const shift=dir=>async()=>{
    const k=j+dir;[draft.parts[k],draft.parts[j]]=[p,draft.parts[k]];active=p;changed=true;solo=false;members();await refresh()
   };
   const up=btn('↑',shift(-1)),down=btn('↓',shift(1)),del=btn('×',async()=>{
    draft.parts.splice(j,1);active=draft.parts[Math.min(j,draft.parts.length-1)];changed=true;solo=false;members();await refresh()
   });
   up.disabled=j===0;down.disabled=j===draft.parts.length-1;del.disabled=draft.parts.length===1;
   for(const [w,t] of [[up,'前移'],[down,'后移'],[del,'移出组合']])w.setAttribute('aria-label',t+'第 '+n+' 张');
   row.append(switchPage,up,down,del);list.append(row)
  });
  fields();status()
 }
 function finish(connect){
  need(loaded,'尚未完成原页定位。');
  if(area){area.name=$('AreaName').value.trim();need(area.name,'请填写局部名称')}
  const single=plain();
  if(single&&!area)throw Error('单页查看可直接关闭，或先圈一个局部。');
  if(single&&changed&&solo)throw Error('排法已有更改，请先取消这次圈图并返回合看，保留组合后再圈单页。');
  const d=current();d.name=$('Name').value.trim();d.note=$('Note').value;
  need(d.name,'请填写合看名称');
  if(apply({draft:d,frames,area,connect,mutated:changed,single}))close()
 }
 // 分开预览和应用，采用前不更改排法或清除读数。已有图框沿用原页坐标和既有修订机制。
 async function compareEdges(){
  const plan=scene,key=geometryKey(),tool=await alignmentTool();
  if(!dlg.open||!loaded||plain()||area||draw||scene!==plan||key!==geometryKey())return;
  const result=await tool.open({parent:dlg,plan,frames,sourceOf,number,parts:draft.parts,active:active.pageId});
  if(!result)return;
  need(plan===scene&&key===geometryKey(),'排法已变，请重新对照。');
  const {first,second,markY}=result;
  const parts=draft.parts.map(p=>p.pageId===first.pageId?first:p.pageId===second.pageId?second:p);
  const proposal=I.compose(a.pages.map(p=>({pageId:p.pageId,frame:frames.get(p.pageId)})),{...draft,parts});
  for(const cut of initial?.cuts||[])for(const id of cut.figureIds){
   const f=x.figures.get(id),q=proposal.boxes.find(s=>s.pageId===f.pageId);
   need(q&&I.project(q,f.rect),'对齐后会裁掉已有局部「'+cut.name+'」的一部分原页框。请另建组合或手动调整。')
  }
  previous={parts:draft.parts,changed,name:draft.name,note:draft.note,active:active.pageId};
  draft.parts=parts;active=second;changed=true;previous.key=geometryKey();
  members();await refresh(()=>{
   const q=scene.boxes.find(v=>v.pageId===first.pageId),vertical=scene.tall;
   const axis=vertical?q.y+q.h:q.x+q.w;
   const along=vertical?q.x+(markY-q.l)*q.fw:q.y+(markY-q.t)*q.fh;
   setScale(Math.max(base*2.3,(vertical?view.clientWidth:view.clientHeight)/460),vertical?[along,axis]:[axis,along])
  });
  say('已调整本次合看。请检查接缝和相邻页，满意后再点「保留组合」。可撤回本次对齐。')
 }
 async function undoAlign(){
  need(previous&&previous.key===geometryKey(),'排法已变。');
  draft.parts=previous.parts;active=draft.parts.find(p=>p.pageId===previous.active);
  changed=previous.changed||draft.name!==previous.name||draft.note!==previous.note;
  previous=null;members();await refresh();say('已撤回对齐，恢复之前的排法。')
 }
 // 临时试读不改变页图、合看组合、已校稿或图文关联。改变几何排法即撤下读数。
 function clearReading(){
  hits=[];$('Readout').replaceChildren();$('Readout').hidden=true;
  world.querySelectorAll('.sp-reading-hit').forEach(n=>n.remove())
 }
 function showReading(grid,locations,readings,dimensions){
  clearReading();
  const panel=$('Readout'),cross=locations.flatMap((q,k)=>q.pieces.length>1?[k]:[]);
  const bar=el('div','','sp-row'),nav=el('div','','sp-row'),label=el('strong'),list=el('div','','sp-chars'),info=el('p'),actions=el('div','','sp-row');
  const end=grid.ends,where=k=>end.findIndex(v=>v>k),start=j=>end[j-1]||0;
  let at=cross[0]??0;
  const position=k=>locations[k].pieces.map(p=>number(p.pageId)).join('、');
  const lead=k=>g.HanGrid.lead({pp:readings[k]})||'□';
  const prev=btn('上一列',()=>jump(start(where(at)-1))),next=btn('下一列',()=>jump(end[where(at)]));
  const across=btn('下一跨缝',()=>jump(cross.find(k=>k>at)??cross[0]));
  across.hidden=!cross.length;
  function jump(k){
   at=k;
   const j=where(k),lo=start(j),side=g.HanGrid.side(grid.cells[k]),loc=locations[k],pp=readings[k];
   label.textContent='第 '+(j+1)+' / '+end.length+' 列';prev.disabled=!j;next.disabled=j===end.length-1;
   const top=list.scrollTop;list.replaceChildren();
   for(let i=lo;i<end[j];i++){
    const c=grid.cells[i],pos=g.HanGrid.side(c);
    if(pos&&(i===lo||c.mini!==grid.cells[i-1].mini))list.append(el('small',pos));
    const w=btn(lead(i),()=>jump(i));
    const seam=locations[i].pieces.length>1,weak=readings[i]?.weak||!readings[i]||locations[i].gap;
    w.classList.toggle('sp-cross',seam);w.classList.toggle('sp-doubt',weak);w.setAttribute('aria-pressed',String(k===i));
    w.title='第 '+(i-lo+1)+' 格 · 第 '+position(i)+' 张'+(seam?' · 跨缝':'')+(weak?' · 请复查':'');
    w.setAttribute('aria-label',lead(i)+' '+w.title);list.append(w)
   }
   list.scrollTop=top;
   const selected=list.querySelector('[aria-pressed=true]').getBoundingClientRect(),viewBox=list.getBoundingClientRect();
   if(selected.top<viewBox.top||selected.bottom>viewBox.bottom)list.scrollTop+=selected.top-viewBox.top-viewBox.height/2;
   info.textContent='第 '+(k-lo+1)+' 格'+(side?' · '+side:'')+' · 第 '+position(k)+' 张'+(loc.pieces.length>1?' · 跨缝':'')+
    (loc.gap?' · 含页外空白':'')+(pp?.weak?' · 弱读':'')+'　'+(pp?[...pp.chars].join(' / '):'缺读');
   hits=loc.pieces.map(p=>I.project(scene.boxes.find(q=>q.pageId===p.pageId),p.rect));
   const [l,t,r,b]=[0,1,2,3].map(i=>(i<2?Math.min:Math.max)(...hits.map(r=>r[i]))),pad=Math.max(r-l,b-t)*1.65;
   focus([l-pad,t-pad,r+pad,b+pad]);
   say('紫框为字格在各原页的位置。跨缝字请核对接缝的错位、重叠或缺失。')
  }
  const download=()=>{
   const records=grid.cells.map((c,k)=>({
    column:where(k)+1,row:k-start(where(k))+1,box:c.b,side:g.HanGrid.side(c),candidate:readings[k]?.chars||'',weak:!!readings[k]?.weak,
    group:readings[k]?[readings[k].first+1,readings[k].last]:null,gap:locations[k].gap,sources:locations[k].pieces.map(({pageId,rect})=>{
     const p=x.byId.get(pageId).p;return {index:number(pageId),page:p.n,sha256:b.files[p.file].sha,rect}
    })
   }));
   const parts=draft.parts.map(({pageId,...rest})=>({...rest,index:number(pageId),frame:frames.get(pageId)}));
   const report={v:1,model:'PP-OCRv5_mobile_rec',notice:'合看快速试读，未核。box 为临时图像像素，rect 为该原页宽高的百万分比，均为左、上、右、下。group 为同读起止格，按导出顺序从 1 计。',dimensions,direction:draft.direction,parts,records};
   save(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}),'跨页试读_待核.json')
  };
  bar.append(el('h3','快速试读 · '+cross.length+' 格跨缝'),btn('清除',()=>{clearReading();say('已清除临时试读。')}));
  nav.append(prev,label,next);actions.append(across,btn('导出定位',download));
  panel.append(bar,el('small','按列点字回看。紫线标出跨缝，棕色为待查。改排或关闭后清除，不写入原稿。'),nav,list,info,actions);
  panel.hidden=false;panel.parentElement.parentElement.scrollTop=0;jump(at)
 }
 async function readSpread(){
  need(loaded&&!plain()&&!area&&!draw,'请先回到合看全图。');
  const plan=scene,control=new AbortController(),{signal}=control;
  const wait=el('dialog'),message=el('p','正在读取合看原页…'),halt=btn('停止',abort);
  function abort(){control.abort();halt.disabled=true;message.textContent='正在停止…'}
  wait.id='spReading';message.setAttribute('role','status');wait.setAttribute('aria-label','跨页试读');wait.append(message,halt);dlg.append(wait);
  wait.oncancel=e=>{e.preventDefault();e.stopPropagation();abort()};
  const progress=s=>{if(!signal.aborted)message.textContent=s};
  let raster;
  try{
   wait.showModal();
   raster=await readingRaster(plan,frames,sourceOf,signal);
   const groups=await g.HanPicture.find(raster.cv,signal,progress);
   signal.throwIfAborted();wait.close();
   const grid=await g.HanPicture.pick(dlg,raster.cv,groups,'fast',raster);
   if(!grid){say('已取消试读，原页和组合未更改。');return}
   wait.showModal();
   const locations=grid.cells.map(c=>locateCell(raster,c.b));
   const out=await g.HanEnhance.run(raster.cv,grid,signal,(k,n)=>progress('本机快速试读　'+k+' / '+n));
   signal.throwIfAborted();need(plan===scene,'合看排法已变，请重新试读。');
   showReading(grid,locations,out,[raster.cv.width,raster.cv.height])
  }catch(err){
   if(!signal.aborted)throw err;
   say('已停止试读，原页和组合未更改。')
  }finally{
   if(raster)raster.cv.width=raster.cv.height=0;
   wait.close();wait.remove()
  }
 }
 // 有上限的阅览副本。页缝和可见顺序始终标出，灰底代表没有采到原件。
 async function preview(){
  need(loaded&&!plain()&&!area,'请先回到合看全图，保留或取消未完成的框选');
  const plan=scene,ratio=Math.min(4800/plan.width,4800/plan.height,Math.sqrt(10000000/(plan.width*plan.height)));
  const c=document.createElement('canvas');c.width=Math.max(1040,Math.ceil(plan.width*ratio));c.height=Math.ceil(plan.height*ratio)+100;
  const d=c.getContext('2d'),control=new AbortController(),left=Math.floor((c.width-plan.width*ratio)/2);
  need(d,'无法分配合看图，请缩小组合');
  dlg.inert=true;say('正在本机生成带页界的阅览图…');
  try{
   d.fillStyle='#d9dfdb';d.fillRect(0,0,c.width,c.height);
   for(const q of plan.boxes){
    const src=await sourceOf(q.pageId);
    const cv=await src.read([q.l,q.t,q.w/q.fw,q.h/q.fh],q.w*ratio,q.h*ratio,control.signal);
    const x0=Math.round(q.x*ratio),y0=Math.round(q.y*ratio);
    const dest=[left+x0,y0,Math.round((q.x+q.w)*ratio)-x0,Math.round((q.y+q.h)*ratio)-y0];
    if(cv.rawBounds){
     const [u,v,rw,rh]=cv.rawBounds;
     d.drawImage(cv,(q.l-u)*cv.width/rw,(q.t-v)*cv.height/rh,q.w/q.fw*cv.width/rw,q.h/q.fh*cv.height/rh,...dest)
    }else d.drawImage(cv,...dest);
    cv.width=cv.height=0
   }
   for(const [i,q] of plan.boxes.entries()){
    const x=left+q.x*ratio,y=q.y*ratio;
    if(i){
     d.beginPath();d.strokeStyle='#b7542a';d.lineWidth=3;d.setLineDash([10,9]);
     if(plan.tall){d.moveTo(0,y);d.lineTo(c.width,y)}else{d.moveTo(x,0);d.lineTo(x,c.height-100)}
     d.stroke()
    }
    d.fillStyle='#163e35';d.fillRect(x,y,116,38);d.font='22px sans-serif';d.fillStyle='#fff';d.fillText('第 '+number(q.pageId)+' 张',x+9,y+27,100)
   }
   d.fillStyle='#fff';d.fillRect(0,c.height-100,c.width,100);d.fillStyle='#163e35';
   d.font='bold 27px sans-serif';d.fillText('人工合看阅览图　·　'+b.title+'　'+b.edition+'　'+$('Name').value,20,c.height-61,c.width-40);
   d.font='23px sans-serif';d.fillText('虚线为页界，灰底为空缺。排法和缺失请核原件。　'+I.directions[draft.direction]+'　'+draft.parts.map(p=>number(p.pageId)).join('、'),20,c.height-21,c.width-40);
   const blob=await new Promise(r=>c.toBlob(r));need(blob,'合看图生成失败');
   save(blob,(b.title||'史料').replace(/[^\p{L}\p{N}_-]/gu,'_').slice(0,64)+'_合看阅览.png');
   say('已请求下载带页界的阅览图。继续编辑请另存图文项目。')
  }finally{dlg.inert=false;c.width=c.height=0}
 }
 function saved(){
  const w=$('Saved');w.replaceChildren();
  if(initial?.cuts.length){
   w.append(el('h3','已圈跨页局部'));
   for(const c of initial.cuts){
    const r=el('div','','sp-row');
    r.append(btn(c.name,async()=>{
     if(solo){solo=false;await refresh()}focusCut(c)
    },'sp-name'),btn('选原句',async()=>{
     if(solo){solo=false;await refresh();say('已返回合看，核对后再点“选原句”。');return}finish(c)
    },'flat'));w.append(r);
    for(const l of a.links.filter(l=>c.figureIds.every(fid=>l.figureIds.includes(fid)))){
     for(const t of l.anchors)w.append(btn('第 '+number(t.pageId)+' 张 · '+l.state+'　'+t.quote.slice(0,50),()=>{
      if(discard()){close();visit(l,t)}
     },'flat sp-citation'))
    }
   }
  }
  w.append(el('small','组合只记录排法和各页坐标。缺口不会补绘，读序与材质等解释须另行核查。'))
 }
 function before(e){if(changed||area){e.preventDefault();e.returnValue=''}}
 function close(){
  seq++;clearTimeout(timer);job?.abort();observer.disconnect();cache.clear();window.removeEventListener('beforeunload',before);dlg.close();dlg.remove()
 }
 function discard(){return !(changed||area)||confirm('放弃这次未保留的排法和框选？')}
 function cancel(){if(discard())close()}
 dlg.oncancel=e=>{e.preventDefault();if(draw)stop();else cancel()};
 window.addEventListener('beforeunload',before);
 $('Book').textContent=b.title+'　·　'+(b.edition||'版本未标');
 $('Close').onclick=cancel;$('Save').onclick=safe(()=>finish(false));$('Link').onclick=safe(()=>finish(true));
 $('Discard').onclick=()=>{area=null;status();paint();queue()};
 $('AreaName').oninput=()=>{
  if(!area)return;
  area.name=$('AreaName').value;const span=world.querySelector('.sp-preview span');
  if(span)span.textContent=area.name
 };
 $('New').hidden=!initial;
 $('New').onclick=()=>{if(discard()){close();open({b,a,page,source,parent,apply,visit,save})}};
 const output=btn('导出合看图',preview);output.id='spExport';$('Close').before(output);
 const read=btn('跨页试读',readSpread),readout=el('div');
 read.id='spRead';read.title='按当前排法临时识读竖排题字';read.hidden=!(g.HanPicture&&g.HanEnhance&&g.HanGrid);
 const join=btn('重叠对齐',compareEdges),undo=btn('撤回本次对齐',undoAlign),tools=el('div','','sp-row sp-align-tools');
 join.id='spAlign';join.title='两张原件有重复画面时，先看对齐建议';undo.id='spUndoAlign';undo.hidden=true;tools.append(join,read);
 readout.id='spReadout';readout.hidden=true;$('Controls').prepend(tools,undo,readout);
 $('Name').value=draft.name;$('Note').value=draft.note;
 $('Name').oninput=$('Note').oninput=()=>{changed=true};
 for(const [v,s] of Object.entries(I.directions))$('Dir').add(new Option(s,v));
 $('Dir').value=draft.direction;
 $('Dir').onchange=safe(async()=>{draft.direction=$('Dir').value;changed=true;solo=false;fields();await refresh()});
 $('Add').onclick=safe(async()=>{
  active=I.part(ref(+$('Page').value));draft.parts.push(active);
  changed=true;solo=false;members();await refresh()
 });
 $('Reset').onclick=safe(async()=>{Object.assign(active,I.part(active.pageId));changed=true;solo=false;fields();await refresh()});
 $('Single').onclick=safe(async()=>{solo=!solo;await refresh()});
 $('Seam').onclick=()=>{if(scene){boundaries=!boundaries;stop();paint();queue(0)}};
 $('Draw').onclick=()=>{draw=!draw;status();say(draw?(plain()?'在原图上拖出所需局部。':'请越过页缝拖出局部，保留后可关联原句。'):'已取消圈图')};
 for(const [k,r] of [['More',1.5],['Less',1/1.5]])$(k).onclick=()=>{if(scene)setScale(scale*r,center())};
 $('Fit').onclick=fit;
 function zoomAt(e,r){
  const {clientX:x,clientY:y}=e,v=view.getBoundingClientRect();
  setScale(scale*r,point(x,y),[x-v.left,y-v.top])
 }
 view.onwheel=e=>{if(scene&&e.ctrlKey){e.preventDefault();zoomAt(e,e.deltaY<0?1.25:.8)}};
 view.ondblclick=e=>{if(scene&&!draw)zoomAt(e,2)};
 view.onscroll=()=>{
  if(scene&&viewport?.width===view.clientWidth&&viewport?.height===view.clientHeight)rememberView();
  queue()
 };
 view.onpointerdown=e=>{
  if(!scene||drag||e.button!==0||!draw&&e.pointerType==='touch')return;
  view.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,u:view.scrollLeft,v:view.scrollTop,start:point(e.clientX,e.clientY)};
  if(draw)drag.box=el('div','','sp-temp');
  if(draw)world.append(drag.box)
 };
 view.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(!draw){view.scrollLeft=drag.u+drag.x-e.clientX;view.scrollTop=drag.v+drag.y-e.clientY;return}
  const [x,y]=drag.start,[u,v]=point(e.clientX,e.clientY);
  const r=[Math.max(0,Math.min(x,u)),Math.max(0,Math.min(y,v)),Math.min(scene.width,Math.max(x,u)),Math.min(scene.height,Math.max(y,v))];
  drag.r=r;put(drag.box,r[0]*scale,r[1]*scale,Math.max(0,r[2]-r[0])*scale,Math.max(0,r[3]-r[1])*scale)
 };
 view.onpointercancel=stop;
 view.onpointerup=safe(e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(!draw){drag=null;return}
  view.onpointermove(e);const {r}=drag;stop();
  need((r[2]-r[0])*scale>=4&&(r[3]-r[1])*scale>=4,'框过小，请放大后重选');
  const parts=I.split(scene,r);need(plain()||parts.length>=2,'只覆盖到一张原页。请越过页缝，或点“看原页”圈单页局部。');
  const name=plain()?'原页局部':'跨页局部 '+((initial?.cuts.length||0)+1);
  area={bounds:r,name};$('AreaName').value=name;
  $('Pieces').textContent='覆盖第 '+parts.map(v=>number(v.pageId)).join('、')+' 张，分别保存 '+parts.length+' 个原页框。';
  $('Area').hidden=false;$('Area').parentElement.scrollTop=0;
  status();paint();queue();say('核对各页局部后，保留图框或继续关联原句。')
 });
 const observer=new ResizeObserver(()=>{
  if(!scene)return;
  const next=Math.min(Math.max(50,view.clientWidth-30)/scene.width,Math.max(50,view.clientHeight-30)/scene.height);
  if(Math.abs(next-base)<1e-7&&viewport?.width===view.clientWidth&&viewport?.height===view.clientHeight)return;
  // 宽窄屏切换时 scrollLeft 可能已被浏览器截短，使用上一次稳定视口的原页中心。
  const k=scale/base,cp=viewport?.center||center();base=next;setScale(k*base,k>1?cp:null)
 });
 dlg.showModal();members();saved();observer.observe(view);
 safe(()=>refresh(cut?()=>focusCut(cut):null))()
}
g.SpreadView={open};
})(globalThis);

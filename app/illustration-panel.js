/* 面板内独立编辑，保留时一次替换。原图只读，所有图层共用同一正向整页。 */
((g)=>{
'use strict';
const I=g.Illustration,E=g.Edition,{need}=E;
const matchURL=new URL('illustration-match.js',document.currentScript.src).href;
let matching;
function matchTool(){
 if(g.IllustrationMatch)return Promise.resolve(g.IllustrationMatch);
 if(!matching)matching=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.onload=()=>g.IllustrationMatch?resolve(g.IllustrationMatch):script.onerror();
  script.onerror=()=>{script.remove();matching=null;reject(Error('无法载入配对助手，请检查本机程序是否完整。'))};
  script.src=matchURL;document.head.append(script)
 });
 return matching
}
const el=(tag,text='',cls='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e};
function open(host){
 const {b}=host,dlg=el('dialog');dlg.id='figDesk';dlg.setAttribute('aria-label','图文互证');
 dlg.innerHTML='<div class="fi-head"><h2>图文互证</h2><span id="fiName"></span><div class="spacer"></div><button id="fiUndo">撤销</button><button id="fiCancel">取消</button><button id="fiKeep" class="solid">保留并返回</button></div>'+
 '<div class="fi-main"><div class="fi-left"><div class="fi-tools"><button id="fiPrev" aria-label="上一页">‹</button><select id="fiPage" aria-label="图文原页"></select><button id="fiNext" aria-label="下一页">›</button><div class="spacer"></div><button id="fiMinus" aria-label="缩小原页">−</button><button id="fiZoom" title="恢复适屏">100%</button><button id="fiPlus" aria-label="放大原页">＋</button><button id="fiDraw">圈图</button></div>'+
 '<div id="fiView"><div id="fiSheet"><div id="fiInk"></div></div></div><div id="fiLoc"></div></div>'+
 '<div class="fi-right"><div class="fi-tabs"><button id="fiIndex">索引</button><button id="fiFigures">选图</button><button id="fiTexts">选句</button><button id="fiEdit">核对</button></div><div id="fiContent"></div></div></div><div role="status" id="fiMsg"></div>';
 document.body.append(dlg);
 const $=s=>dlg.querySelector('#fi'+s),body=$('Content'),paper=$('Sheet'),view=$('View');
 let a=structuredClone(host.illustration)||I.create(b),x=I.index(b,a),page=host.index,unit=b.pages[page].units[host.slot].id;
 let mode=a.links.length?'Index':'Figures',sheet=null,ticket=0,zoom=1,draw=null,drag=null,target=null,query='',scope='已确认';
 let selected=[],quotes=[],oldId='',form={},formDirty=false,history=false,detailId='',sourceLayer='',focusQuote=null;
 let changed=false,working=false;
 const undo=[],initial=a.revision;
 const say=(s='',bad=false)=>{$('Msg').textContent=s;$('Msg').classList.toggle('warn',bad)};
 const safe=f=>async e=>{try{await f(e)}catch(err){say(err.message||'操作未完成',true)}};
 const btn=(label,f,cls='',id='')=>{const w=el('button',label,cls);w.onclick=safe(f);if(id)w.id='fi'+id;return w};
 const row=(...kids)=>{const w=el('div','','fi-row');w.append(...kids);return w};
 const hint=s=>el('p',s,'fi-hint');
 const label=(s,w)=>{const v=el('label',s,'fi-field');v.append(w);return v};
 function select(entries,value,f,id){
  const w=el('select');if(id)w.id='fi'+id;
  for(const it of entries)w.add(Array.isArray(it)?new Option(it[1],it[0]):new Option(it,it));
  w.value=value;w.onchange=safe(()=>f(w.value));return w
 }
 function input(value,n,id,lines=0){
  const e=el(lines?'textarea':'input');e.value=value||'';e.maxLength=n;e.id='fi'+id;if(lines)e.rows=lines;return e
 }
 const badge=s=>el('span',s,'fi-badge'+(s==='已确认'?' good':''));
 const pageRef=()=>x.at(b.pages[page]),where=id=>'第 '+(x.byId.get(id).i+1)+' 张';
 const figName=f=>I.title(f)+' · '+where(f.pageId);
 const initialForm=()=>({relation:'说明',basis:'',checked:false,statement:'',stance:'无法判断',evidence:'',scope:'',alternatives:'',approved:false});
 const askReset=()=>!formDirty||confirm('放弃未登记的选图、选句和判断？已登记的改动会保留。');
 function reset(){
  selected=[];quotes=[];form=initialForm();oldId='';formDirty=false;detailId='';focusQuote=null
 }
 reset();
 function touchForm(){formDirty=true;form.checked=form.approved=false;tabs()}
 function commit(f){
  // 历史、原句和图框只追加或替换。仅分开复制可能原地变化的页尺寸及核验状态。
  const before={...a,pages:a.pages.map(p=>({...p})),figures:a.figures.slice(),history:a.history.slice(),
   ...(a.spreads?{spreads:structuredClone(a.spreads)}:{}),
   links:a.links.map(l=>({...l,claim:l.claim?{...l.claim}:null}))};
  try{f();I.validate(b,a)}
  catch(e){a=before;x=I.index(b,a);throw e}
  x=I.index(b,a);changed=true;
  undo.push(before);if(undo.length>16)undo.shift()
 }
 function stopDraw(){
  drag=draw=null;paper.classList.remove('fi-draw');$('Draw').textContent='圈图';$('Ink').querySelector('.fi-temp')?.remove()
 }
 function fit(){
  if(!sheet)return;
  paper.style.width=Math.max(50,Math.min(view.clientWidth-28,(view.clientHeight-28)*sheet.width/sheet.height)*zoom)+'px';
  $('Zoom').textContent=Math.round(zoom*100)+'%';
  if(target){
   const r=target;
   view.scrollLeft=paper.offsetLeft+(r[0]+r[2]/2)*paper.clientWidth-view.clientWidth/2;
   view.scrollTop=paper.offsetTop+(r[1]+r[3]/2)*paper.clientHeight-view.clientHeight/2
  }
 }
 const observer=new ResizeObserver(fit);observer.observe(view);
 function mark(e,r){
  ['left','top','width','height'].forEach((k,i)=>e.style[k]=r[i]*100+'%')
 }
 const box=f=>{const [l,t,r,b]=f.rect;return [l,t,r-l,b-t].map(v=>v/I.M)};
 function overlay(){
  const ink=$('Ink');ink.replaceChildren();
  if(!sheet)return;
  for(const [j,f] of a.figures.entries())if(f.pageId===pageRef().pageId){
   const region=btn('',()=>showFigure(f),'fi-rect'+(selected.includes(f.id)||detail()?.figureIds.includes(f.id)?' picked':''));
   region.title=I.title(f);region.setAttribute('aria-label','查看图框 '+(j+1)+' '+I.title(f));
   region.append(el('span',String(j+1)));mark(region,box(f));ink.append(region)
  }
  if(focusQuote&&x.units.get(focusQuote.unitId)?.i===page){
   const v=el('div','','fi-quote');mark(v,focusQuote.unitBox);ink.append(v)
  }
 }
 async function show(i,r=null){
  if(!b.pages[i])return;
  stopDraw();const seq=++ticket;
  if(i!==page||!sheet){
   page=i;zoom=1;sheet?.remove();sheet=null;$('Ink').replaceChildren();$('Loc').textContent='正在载入原页…';
   $('Page').value=i;$('Prev').disabled=i===0;$('Next').disabled=i===b.pages.length-1;
   const c=await host.sheet(b.pages[i]);if(!dlg.open||seq!==ticket)return;
   const size=pageRef().frame;
   need(!size||size[0]===c.width&&size[1]===c.height,'原页尺寸已变，请核原件');
   sheet=c;paper.prepend(c)
  }
  const p=b.pages[i];target=r;
  if(r)zoom=Math.min(5,Math.max(1,.86/Math.max(r[2],r[3])));
  else view.scrollTop=view.scrollLeft=0;
  $('Loc').textContent=b.files[p.file].name+'　原件第 '+p.n+' 张　印页 '+(p.label||'未标')+'　·　'+b.files[p.file].sha.slice(0,12);
  fit();overlay()
 }
 function jumpFigure(f){
  focusQuote=null;const current=x.figures.get(f.id);
  if(current)safe(()=>show(x.byId.get(current.pageId).i,box(current)))()
 }
 function jumpQuote(t){
  const row=x.units.get(t.unitId);if(!row)return;
  focusQuote=t;unit=t.unitId;sourceLayer=t.layer;safe(()=>show(row.i,t.unitBox))()
 }
 function tabs(){
  for(const id of ['Index','Figures','Texts','Edit'])$(id).setAttribute('aria-pressed',mode===id);
  $('Figures').textContent='选图'+(selected.length?' '+selected.length:'');
  $('Texts').textContent='选句'+(quotes.length?' '+quotes.length:'');
  $('Edit').textContent=(oldId?'改订':'核对')+(formDirty?' ·':'');
  $('Undo').disabled=!undo.length;
  $('Keep').textContent=changed?'保留并返回':'返回校译'
 }
 function render(next=mode,top=true){
  stopDraw();mode=next;tabs();overlay();
  const y=body.scrollTop;body.replaceChildren();
  ({Figures:figures,Texts:texts,Edit:edit,Index:list})[mode]();body.scrollTop=top?0:y
 }
 const detail=()=>a.links.find(l=>l.id===detailId);
 function showFigure(f){
  jumpFigure(f);render('Figures');const w=$('F'+f.id);w?.scrollIntoView({block:'nearest'});w?.focus({preventScroll:true})
 }
 function start(f=null){
  if(draw){stopDraw();say('已取消圈图');return}
  need(sheet,'请等原页载入');
  draw={f,page};$('Draw').textContent='取消框选';paper.classList.add('fi-draw');
  say(f?'在原页拖出新边界，相关关联会转为需复核。':'在原页拖出矩形。可与旧图、文字重叠。')
 }
 const point=e=>{
  const r=paper.getBoundingClientRect(),v=n=>Math.max(0,Math.min(I.M,Math.round(n*I.M)));
  return [v((e.clientX-r.left)/r.width),v((e.clientY-r.top)/r.height)]
 };
 paper.onpointerdown=e=>{
  if(!draw||drag||e.button!==0)return;
  e.preventDefault();paper.setPointerCapture(e.pointerId);const w=el('div','','fi-temp');$('Ink').append(w);
  drag={id:e.pointerId,w,p:point(e)}
 };
 paper.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const [x,y]=drag.p,[u,v]=point(e);drag.rect=[Math.min(x,u),Math.min(y,v),Math.max(x,u),Math.max(y,v)];
  mark(drag.w,box(drag))
 };
 paper.onpointercancel=()=>{stopDraw();say('已取消框选')};
 paper.onpointerup=safe(e=>{
  if(!drag||e.pointerId!==drag.id)return;
  paper.onpointermove(e);const {rect}=drag,{f}=draw;stopDraw();
  need((rect[2]-rect[0])*paper.clientWidth>=4*I.M&&(rect[3]-rect[1])*paper.clientHeight>=4*I.M,'框太小，请放大后重画。');
  let current;
  commit(()=>{current=I.setFigure(b,a,pageRef().pageId,[sheet.width,sheet.height],rect,f?.name||'',f?.group||'',f?.role||'整幅',f)});
  if(!f&&!selected.includes(current.id))selected.push(current.id);
  if(oldId||quotes.length)touchForm();
  focusQuote=null;render('Figures');$('F'+current.id).scrollIntoView({block:'nearest'});
  say(f?'已重画。相关关联需重新核对。':'已圈图，可直接保留无题图，或选句建立关联。')
 });
 function meta(f){
  const sub=el('dialog','','fi-sub'),name=input(f.name,120,'Title'),group=input(f.group,80,'Group');
  const type=select(I.role,f.role,()=>{},'Role');
  const close=()=>{sub.close();sub.remove()};
  sub.oncancel=close;
  const count=I.depends(a,f.id).length;
  sub.append(el('h2','图框信息'),label('题名或自拟简称，可留空',name),label('图组，同名归为一组，可跨页',group),label('类型',type),
   hint(count?'改动会将 '+count+' 条关联转入需复核。':'名称属于索引信息，不会写入原句。'),
   row(btn('取消',close),btn('保存图框',()=>{
    if(name.value!==f.name||group.value!==f.group||type.value!==f.role){
     commit(()=>I.setFigure(b,a,f.pageId,x.byId.get(f.pageId).page.frame,f.rect,name.value,group.value,type.value,f));
     if(selected.includes(f.id)&&oldId)touchForm()
    }
    close();render('Figures',false);say('已保存图框信息。')
   },'solid','Update')));
  dlg.append(sub);sub.showModal()
 }
 function spread(s=null,cut=null){
  stopDraw();
  SpreadView.open({b,a,page,source:host.spreadSource,initial:s,cut,parent:dlg,save:host.save,
   visit(l,t){
    detailId=l.id;history=false;render('Index');jumpQuote(t);
    say('已定位文字所在段。点“跨页合看”可返回局部。')
   },
   apply({draft,frames,area,connect,mutated,single}){
    if(connect&&!askReset())return false;
    let next=a.spreads?.find(v=>v.id===draft.id),keys=connect?.figureIds;
    if(single&&area){
     const q=I.split(I.compose(a.pages.map(p=>({...p,frame:frames.get(p.pageId)})),draft),area.bounds)[0];
     commit(()=>{keys=[I.setFigure(b,a,q.pageId,frames.get(q.pageId),q.rect,area.name,'','局部').id]})
    }else if(!single&&(!next||mutated||area)){
     commit(()=>{next=I.setSpread(b,a,draft,frames,area?[area]:[])});
     if(area)keys=next.cuts.at(-1).figureIds
    }
    if(connect&&keys?.length){
     reset();selected=keys.slice();mode='Texts';say('已选中 '+keys.length+' 个原页局部。可切换文字所在页，按原句建立关联。')
    }else{
     detailId='';history=false;mode='Index';
     if(mutated||area||!s)say('已保留到图文工作区。点“保留并返回”后再保存项目。')
    }
    render(mode);return true
   }
  })
 }
 function joined(){
  const items=a.spreads||[];
  if(!items.length)return;
  const w=el('div','','fi-joined');w.append(row(el('h3','跨页合看 · '+items.length),btn('新建组合',()=>spread(),'flat','AddSpread')));
  for(const s of items){
   const refs=a.links.filter(l=>l.layouts?.some(v=>v.id===s.id));
   w.append(row(btn(s.name+' · '+s.parts.length+' 张',()=>spread(s),'flat fi-jump'),btn('移除排法',()=>{
    if(!confirm('移除排法及跨页局部分组？保留各页图框，'+refs.length+' 条相关关联将转入需复核。'))return;
    commit(()=>I.removeSpread(a,s));render('Index');say('已移除排法，原页图框仍在。')
   },'flat danger')))
  }
  body.append(w)
 }
 $('Draw').after(btn('跨页大图',()=>spread(a.spreads?.find(s=>s.parts.some(p=>p.pageId===pageRef().pageId))),'','Spread'));
 async function match(){
  need(sheet,'请等原页载入后再配对。');
  stopDraw();
  const seq=ticket,ref=pageRef(),source=sheet;
  $('Match').disabled=true;
  try{
   const tool=await matchTool();if(!dlg.open||ticket!==seq)return;
   const cuts=(a.spreads||[]).flatMap(s=>s.cuts.map(c=>({
    label:s.name+' · '+c.name+'（'+c.figureIds.length+' 页）',ids:c.figureIds,
    load:signal=>tool.readCut(s,c,x,a.pages,host.spreadSource,signal)
   })));
   const plan=await tool.open({sheet:source,page:page+1,ref,save:host.save,cuts,
    units:b.pages[page].units.filter(u=>u.kind!=='空白').map(u=>({
     id:u.id,box:u.box,witness:u.witness,text:u.text,ready:I.ready(x,u)
    })),figures:a.figures.filter(f=>f.pageId===ref.pageId)});
   if(!plan||!dlg.open||seq!==ticket||sheet!==source)return;
   const q=plan.quote,t=q?I.anchor(x,q.unitId,q.layer,q.start,q.end):null;
   if(t&&!askReset())return;
   const keys=plan.items.filter(f=>f.id).map(f=>f.id),fresh=plan.items.filter(f=>!f.id);
   if(fresh.length)commit(()=>{
    for(const f of fresh)keys.push(I.setFigure(b,a,ref.pageId,[sheet.width,sheet.height],f.rect,'','','局部').id)
   });
   if(t){
    reset();selected=keys;quotes=[t];focusQuote=t;unit=t.unitId;sourceLayer=t.layer;touchForm();render('Edit');
    say('图和原句已选，尚未登记。请核对位置、补充依据，或清空选择。')
   }else{
    render('Figures');say('新增 '+fresh.length+' 个图框，可重画或撤销。没有登记关联。')
   }
  }finally{$('Match').disabled=false}
 }
 $('Figures').before(btn('配对',match,'','Match'));
 function figures(){
  body.append(row(el('h3','全书图框 · '+a.figures.length),btn('去选句 →',()=>render('Texts'),'solid','ToText')));
  if(!a.figures.length)body.append(el('h3','先在原件上圈出一幅图'),hint('点「圈图」后拖动。整幅与局部可分别框选。没有文字也可以只保存图框。'));
  else body.append(hint('勾选多幅图可共用说明。点题名定位，点「命名与分组」整理同组图。'));
  for(const [j,f] of a.figures.entries()){
   const w=el('div','','fi-card'),ck=el('input');ck.type='checkbox';ck.checked=selected.includes(f.id);
   ck.setAttribute('aria-label','选择图 '+(j+1));ck.onchange=()=>{
    if(ck.checked)selected.push(f.id);else selected=selected.filter(k=>k!==f.id);
    touchForm();overlay()
   };
   const refs=I.depends(a,f.id);
   w.append(row(ck,btn((j+1)+'　'+figName(f),()=>jumpFigure(f),'flat fi-jump','F'+f.id)),
    hint([f.role,f.group||'未分组',refs.length+' 条关联'].join('　·　')),
    row(btn('命名与分组',()=>meta(f)),btn('重画',async()=>{focusQuote=null;await show(x.byId.get(f.pageId).i,box(f));if(pageRef().pageId===f.pageId)start(f)}),
    btn('移除',()=>{
     const part=a.spreads?.some(s=>s.cuts.some(c=>c.figureIds.includes(f.id)));
     if(!confirm('移除「'+I.title(f)+'」并撤回 '+refs.length+' 条关联？'+(part?'该跨页框将拆开，其他原页图框保留。':'')+'原件仍保留，旧记录可查历史。'))return;
     commit(()=>I.removeFigure(a,f));selected=selected.filter(k=>k!==f.id);if(!a.links.some(l=>l.id===oldId))oldId='';
     if(formDirty||quotes.length)touchForm();render('Figures',false);say('图框已移除，可撤销。')
    },'danger')));
   for(const l of refs)w.append(linkButton(l));body.append(w)
  }
 }
 function linkButton(l){
  return btn(l.state+' · '+l.relation+'　'+l.anchors.map(t=>t.quote).join(' / ').slice(0,38),()=>inspect(l),'flat fi-jump')
 }
 function texts(){
  const row0=x.units.get(unit),{p,u,i}=row0;
  const choosePage=select(b.pages.map((p,k)=>[k,'第 '+(k+1)+' 张　'+(p.label?'印页 '+p.label:'')]),i,v=>{
   unit=b.pages[+v].units[0].id;sourceLayer='';focusQuote=null;render();return show(+v)
  },'SourcePage');
  const chooseUnit=select(p.units.map((v,k)=>[v.id,(k+1)+' · '+v.kind+'　'+(v.witness||v.text||v.zh||'未录文字').slice(0,22)]),unit,v=>{
   unit=v;sourceLayer='';focusQuote=null;render();return show(i,x.units.get(v).u.box)
  },'Unit');
  body.append(row(el('h3','选择文字'),btn('去核对 →',()=>render('Edit'),'solid','ToEdit')),
   label('文字所在页，可与图框跨页',choosePage),label('段落',chooseUnit));
  const layers=Object.entries(I.layers).filter(([k])=>u[k]?.trim());
  if(!layers.length||u.kind==='空白'){
   body.append(hint('本段还没有文字。可先保留图框并返回校译，录入文字或用「中文逐字校读」，核过原文再连句。'))
  }else{
   if(!layers.some(([k])=>k===sourceLayer))sourceLayer=layers[0][0];
   const layer=select(layers,sourceLayer,k=>{sourceLayer=k;focusQuote=null;render()},'Layer');
   const ok=I.ready(x,u)&&sourceLayer===(u.witness!=null?'witness':'text');
   const area=input(u[sourceLayer],60000,'Source',4);area.readOnly=true;area.setAttribute('aria-label','选取原句');
   body.append(row(layer,badge(ok?'已确认':'仅可待核'),btn('定位此段',()=>{
    focusQuote={unitId:u.id,unitBox:u.box};return show(i,u.box)
   },'flat')),area,hint('拖选一个完整词句，或直接添加整段。'+(ok?'':'仅已核的忠实转写或无独立忠实稿的已核原文可确认。')));
   if(focusQuote?.unitId===unit&&focusQuote.layer===sourceLayer&&focusQuote.source===area.value){
    const t=focusQuote;area.setSelectionRange(t.start,t.end);
    const mark=el('mark',t.quote);body.append(mark)
   }
   const take=whole=>{
    // textarea 将 CRLF 显示为单个换行，锚点必须保留来源字符串的真实下标。
    const raw=u[sourceLayer],pos=n=>{let k=0;while(n-->0)k+=raw.slice(k,k+2)==='\r\n'?2:1;return k};
    const t=I.anchor(x,unit,sourceLayer,whole?0:pos(area.selectionStart),whole?raw.length:pos(area.selectionEnd));
    need(!quotes.some(o=>o.unitId===unit&&o.layer===sourceLayer&&o.start===t.start&&o.end===t.end),'已经选过这句');
    quotes.push(t);touchForm();jumpQuote(t);render('Texts',false);say('已选 '+quotes.length+' 条文字，可继续跨页选句。')
   };
   body.append(row(btn('添加选句',()=>take(false),'solid','Add'),btn('添加整段',()=>take(true),'','All')))
  }
  if(quotes.length)body.append(el('h4','已选文字'),quoteRows(true));
  const links=a.links.filter(l=>l.anchors.some(t=>t.unitId===unit));
  if(links.length){body.append(el('h4','本段关联'));for(const l of links)body.append(linkButton(l))}
 }
 function quoteRows(removable,items=quotes){
  const w=el('div');
  for(const t of items){
   const jump=btn(where(t.pageId)+' · '+I.layers[t.layer]+'　'+t.quote,()=>{jumpQuote(t);render('Texts')},'flat fi-jump');
   const r=row(jump);if(removable)r.append(btn('移除',()=>{quotes=quotes.filter(q=>q!==t);touchForm();render(mode,false)},'flat danger'));
   w.append(r);if(I.reason(x,t))w.append(hint('旧快照 · '+I.reason(x,t)+'，请移除后重选'))
  }
  return w
 }
 function edit(){
  const old=a.links.find(l=>l.id===oldId);
  body.append(row(el('h3',old?'改订关联':'新建关联'),btn('清空选择',()=>{if(askReset()){reset();render('Figures')}},'flat','Reset')));
  if(old?.reason)body.append(hint('需复核 · '+old.reason+'。请核对变更后的图框，旧引文须重新选取。'));
  if(!selected.length||!quotes.length){
   body.append(hint('至少选一幅图和一条文字。同一组材料可分别登记多条判断。'),
    row(btn('选图 · '+selected.length,()=>render('Figures')),btn('选句 · '+quotes.length,()=>render('Texts'))))
  }
  for(const fid of selected){const f=x.figures.get(fid);if(f)body.append(btn('图　'+figName(f),()=>jumpFigure(f),'flat fi-jump'))}
  body.append(quoteRows(true));
  if(g.IllustrationMatch&&quotes.length===1&&quotes[0].layer!=='zh'&&!old)
   body.append(hint('核查提示 · '+g.IllustrationMatch.cues(quotes[0].quote).join(' ')));
  function field(s,k,n=2){
   const t=input(form[k],2000,k,n);
   t.oninput=()=>{form[k]=t.value;formDirty=true;tabs();if(k==='basis'){form.checked=false;$('Checked').checked=false}form.approved=false;$('Approved').checked=false};
   return label(s,t)
  }
  function check(s,k,id){
   const w=el('input');w.id='fi'+id;w.type='checkbox';w.checked=form[k];
   w.onchange=()=>{form[k]=w.checked;formDirty=true;tabs();if(!form.checked){form.approved=false;$('Approved').checked=false}};
   const v=el('label','','fi-check');v.append(w,document.createTextNode(s));return v
  }
  const eligible=quotes.length&&quotes.every(t=>t.checked&&!I.reason(x,t))&&selected.length;
  body.append(label('图文关系',select(I.relations,form.relation,v=>{form.relation=v;touchForm();render(mode,false)},'Relation')),
   field('关联依据，为什么指向这里','basis'),check('我已核对图框和原句的对应关系','checked','Checked'));
  $('Checked').disabled=!eligible;
  if(!eligible)body.append(hint('只可登记待核。检查两端是否选齐。若选句后才核原文，请先移除旧句再重新选择。'));
  const extra=el('details');extra.open=!!form.statement;
  extra.append(el('summary','文图一致性与古文释义 · 可选'),field('古文所说或你的释义，一次记一项','statement'),
   label('观察结果',select(I.stances,form.stance,v=>{form.stance=v;formDirty=true;form.approved=false;$('Approved').checked=false;tabs()},'Stance')),
   field('图中可见细节，或为什么无法判定','evidence'),field('谁的说法、时间或适用范围','scope',1),field('其他解释或待考出处','alternatives',1),
   check('我已单独复核这条判断','approved','Approved'));
  body.append(extra);
  const register=()=>{
   const has=[form.statement,form.evidence,form.scope,form.alternatives].some(s=>s.trim())||form.approved;
   const claim=has?{statement:form.statement,stance:form.stance,evidence:form.evidence,scope:form.scope,alternatives:form.alternatives,state:form.approved?'已确认':'待核'}:null;
   let saved;
   commit(()=>{saved=I.link(b,a,{figureIds:selected,anchors:quotes,relation:form.relation,basis:form.basis,confirmed:form.checked,claim},old)});
   reset();scope=saved.state;query='';inspect(saved);say('关联已登记 · '+saved.state+'。保留并返回后可保存项目。')
  };
  body.append(row(btn(old?'保存改订':'登记关联',register,'solid','Record'),btn('继续选句',()=>render('Texts'),'flat')))
 }
 function inspect(l){
  detailId=l.id;history=false;render('Index');jumpFigure(l.figures[0]);
  say(l.reason?'旧关联已退出已确认索引。请对照原件改订，或撤回关联。':'点图名查看局部，点原句查看文字所在页。关联与判断分别复核。')
 }
 function list(){
  if(history){
   body.append(row(el('h3','变更历史 · '+a.history.length),btn('回索引',()=>{history=false;render()})));
   for(const h of [...a.history].reverse()){
    const v=el('details'),k=h.before;
    v.append(el('summary',(h.previousRevision+1)+'　'+h.action+(h.reason?' · '+h.reason:'')),hint(h.time));
    if(k?.anchors){
     v.append(hint('当时的状态 · '+k.state+'　'+k.relation),el('p',k.anchors.map(t=>t.quote).join(' / ')),hint(k.basis));
     if(k.claim)v.append(el('p',k.claim.statement+' · '+k.claim.stance+'　'+k.claim.evidence))
    }
    if(k)v.append(el('pre',JSON.stringify(k,null,2)));body.append(v)
   }
   return
  }
  const l=detail();
  if(l){
   body.append(row(btn('‹ 回索引',()=>{detailId='';render();say('选择一条记录可双向查看图文。')},'flat','Back'),badge(l.state),el('h3',l.relation)));
   if(l.reason)body.append(el('p','需复核 · '+l.reason+'。下方保留旧引文，点图查看当前范围。','warn'));
   for(const s of I.owners(a,l.figureIds))body.append(btn('跨页合看 · '+s.name,()=>spread(s,s.cuts.find(c=>c.figureIds.every(k=>l.figureIds.includes(k)))),'solid fi-jump'));
   for(const f of l.figures)body.append(btn('图　'+figName(f),()=>jumpFigure(f),'flat fi-jump'));
   body.append(quoteRows(false,l.anchors),el('h4','人工关联依据'),el('p',l.basis||'待补'));
   const c=l.claim;
   if(c){
    body.append(row(el('h4','研究者判断'),badge(c.state)),el('p',c.statement),el('strong',c.stance),el('p',c.evidence||'可见依据待补'));
    if(c.scope)body.append(hint('范围　'+c.scope));
    if(c.alternatives)body.append(hint('另解　'+c.alternatives))
   }
   const ops=row(btn('改订',()=>{
    if(!askReset())return;reset();oldId=l.id;selected=l.figureIds.slice();quotes=structuredClone(l.anchors);
    form={...form,...c,relation:l.relation,basis:l.basis,checked:l.state==='已确认',approved:c?.state==='已确认'};
    render('Edit')
   },'','Revise'),btn('撤回',()=>{
    if(!confirm('撤回整条关联及所附判断？历史仍可查看。'))return;
    commit(()=>I.withdraw(a,l));if(l.id===oldId)reset();detailId='';render();say('已撤回，可在历史中查看。')
   },'danger','Withdraw'));
   if(l.state==='已确认')ops.append(btn('导出引用卡',()=>{
    host.download(I.cite(b,a,l),host.base+'_图文引用_'+l.id.slice(0,8)+'.txt');say('已请求下载当前工作区的引用卡。待核判断不会写入。')
   },'solid','Cite'));
   body.append(ops);return
  }
  const q=input(query,120,'Query');q.type='search';q.placeholder='查题名、图组、原句或关系';q.setAttribute('aria-label','检索图文');
  const results=el('div','','fi-results'),count=el('span','','fi-hint');
  function refresh(){
   const items=I.search(b,a,query,scope);count.textContent=items.length+' 项';results.replaceChildren();
   for(const l of items){
    if(!l.anchors){results.append(btn(figName(l),()=>showFigure(l),'fi-entry'));continue}
    const v=btn('',()=>inspect(l),'fi-entry');
    const names=l.figures.map(I.title);
    const caption=l.layouts?.length?[...new Set(names)].join('、')+' · 跨 '+new Set(l.figures.map(f=>f.pageId)).size+' 张':names.join('、');
    v.append(row(el('strong',caption),badge(l.state)),
     el('span',l.anchors.map(t=>t.quote).join('　/　'),'fi-line'),
     el('small',l.relation+'　·　'+[...new Set(l.anchors.map(t=>where(t.pageId)))].join('、')+(l.reason?'　'+l.reason:'')+(l.claim?'　判断'+l.claim.state:'')));
    results.append(v)
   }
   if(!items.length)results.append(hint(a.figures.length?'没有符合条件的记录。可切换范围查看待核或未关联图。':'点「圈图」开始，或从「选句」查看本页。'))
  }
  q.oninput=()=>{query=q.value;refresh()};
  body.append(row(el('h3','图文索引'),btn('新建关联',()=>{if(askReset()){reset();render('Figures')}},'solid','New')),
   q,row(select(['已确认','待核','需复核','未关联图','全部'],scope,v=>{scope=v;refresh()},'Scope'),count,btn('变更历史',()=>{history=true;render()},'flat','History')),
   hint('“已确认”只查已核关联的图名、图组、关系和原句。切到“全部”可查释义与待核判断。'),results);
  joined();refresh()
 }
 function before(e){if(changed||formDirty){e.preventDefault();e.returnValue=''}}
 function close(){
  observer.disconnect();window.removeEventListener('beforeunload',before);ticket++;dlg.close();dlg.remove()
 }
 function cancel(){if(!working&&(!(changed||formDirty)||confirm('放弃这次图文编辑？校译稿和上次保留的记录不变。')))close()}
 dlg.oncancel=e=>{e.preventDefault();cancel()};
 window.addEventListener('beforeunload',before);
 $('Cancel').onclick=cancel;
 $('Keep').onclick=safe(async()=>{
  if(working)return;
  if(formDirty){render('Edit');say('还有未登记的选句或判断。请先登记关联，或点「清空选择」只保留已完成的改动。',true);return}
  working=true;dlg.inert=true;
  try{
   const row=focusQuote&&x.units.get(focusQuote.unitId);
   const i=row?.i??page,j=row?row.p.units.indexOf(row.u):i===host.index?host.slot:0;
   if(await host.finish(changed?a:null,i,j))close()
  }finally{working=false;dlg.inert=false}
 });
 $('Undo').onclick=safe(()=>{
  if(!undo.length||!askReset())return;
  a=undo.pop();x=I.index(b,a);changed=a.revision!==initial;reset();history=false;scope='全部';query='';render('Index');say('已撤销上一步，校译文字不变。')
 });
 $('Name').textContent=b.title+'　·　'+(b.edition||'版本未标');
 for(const k of ['Index','Figures','Texts','Edit'])$(k).onclick=safe(()=>{
  if(k==='Index'){detailId='';history=false}
  say(({Index:'选择一条记录可双向查看图文。',Figures:'在原页圈图，或勾选图框后去选句。',Texts:'选句可以跨页。点原句下方的关联可返回对应图框。',Edit:'登记关联后，保留并返回校译页保存项目。'})[k]);
  render(k)
 });
 for(const [i,p] of b.pages.entries())$('Page').add(new Option((i+1)+' / '+b.pages.length,i));
 $('Page').title='原件页序，在选句页可另选文字所在页';
 $('Page').onchange=safe(()=>show(+$('Page').value));
 $('Prev').onclick=safe(()=>show(page-1));$('Next').onclick=safe(()=>show(page+1));
 $('Draw').onclick=safe(()=>start());
 for(const [id,v] of [['Minus',.8],['Plus',1.25],['Zoom',0]])$(id).onclick=()=>{
  stopDraw();zoom=Math.min(8,Math.max(1,zoom*v));if(!v)target=null;fit()
 };
 dlg.showModal();render();safe(()=>show(page))();
 if(host.startSpread)spread(a.spreads?.[0]);
 say('圈图后可直接保留。选择原句并登记关联，才能双向查找。')
}
g.IllustrationPanel={open};
})(globalThis);

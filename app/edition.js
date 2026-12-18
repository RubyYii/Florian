(() => {
'use strict';
const $=s=>document.getElementById(s),C=Edition, {need}=C;
const local=location.hostname==='127.0.0.1'&&document.querySelector('[name=local-assistant]');
$('mode').textContent=local?'本机智能版':location.protocol==='file:'?'本机离线':'网页版';
let b,files=[],pdfs=new Map(),index=0,slot=0,zoom=1,serial=0,rev=0,dirty=false,busy=false;
let drawing=null,run=null,first=true,illustration=null;
const I=Illustration;
const pg=()=>b.pages[index],cur=()=>pg().units[slot],active=()=>({p:pg(),u:cur(),i:index});
const op=(f)=>async(...args)=>{try{await f(...args)}catch(e){tell(e.message||'操作未完成',true)}};
const tell=(s,bad=false)=>{const e=$('panel').open?$('err'):$('msg');e.textContent=s;e.classList.toggle('warn',bad)};
const on=(id,fn)=>$(id).onclick=op(fn);
const node=(tag,s,cls)=>{const v=document.createElement(tag);if(s!=null)v.textContent=s;if(cls)v.className=cls;return v};
function button(s,f,cl=''){const v=node('button',s,cl);v.type='button';v.onclick=op(f);return v}
function add(...x){$('modal').append(...x)}
function row(...a){const r=node('div',null,'row');r.append(...a);return r}
function para(t){return node('p',t)}
function field(label,val='',type='text',n=280){
 const x=node(type==='area'?'textarea':type==='select'?'select':'input');
 if(type==='select')for(const a of val)x.add(new Option(a[1],a[0]));
 else{if(type==='area')x.rows=4;else x.type=type;x.value=val;if(n)x.maxLength=n}
 const l=node('label',label);l.append(x);add(l);return x
}
function panel(t){
 $('title').textContent=t;$('modal').replaceChildren();$('err').textContent='';
 if(!$('panel').open)$('panel').showModal();$('panel').scrollTop=0
}
function close(){if(!busy)$('panel').close()}
on('close',close);$('panel').oncancel=e=>{if(busy)e.preventDefault()};
async function wait(fn){
 need(!busy,'正在处理上次操作');busy=true;$('modal').inert=true;$('close').disabled=true;
 try{return await fn()}finally{busy=false;$('modal').inert=false;$('close').disabled=false}
}
function artStatus(){
 const n=illustration?.links.filter(l=>l.state==='需复核').length||0;
 $('illustrate').disabled=!b;
 $('illustrate').textContent=n?'图文互证 · '+n+' 待复核':'图文互证';
 $('illustrate').classList.toggle('warn',!!n);
 $('illustrate').title=illustration?illustration.figures.length+' 幅图，'+illustration.links.length+' 条关联，'+n+' 条需复核':'框图、连句与核对图文';
 $('save').textContent=illustration?'保存图文项目':'保存项目'
}
function touch(){
 if(illustration&&I.sync(b,illustration))artStatus();
 rev++;dirty=true;copies.schedule();$('dirty').textContent='有未保存更改'
}
window.addEventListener('beforeunload',e=>{if(dirty||busy||run){e.preventDefault();e.returnValue=''}});
function save(blob,name){
 const a=node('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),40000)
}
const base=()=>b.title.replace(/[^\p{L}\p{N}_-]/gu,'_').slice(0,68)||'校译';
function download(s,name){save(new Blob(['\ufeff',s],{type:'text/plain;charset=utf-8'}),name)}
async function fileInfo(f,name,type){
 need(f.size&&f.size<=512*1024**2,'文件为空或超过 512 MiB');
 return {name,type,size:f.size,sha:await C.digest(await f.arrayBuffer())}
}
const starter=(title,edition='')=>({v:1,title,edition,terms:'',pages:[],files:[],log:[]});
async function sample(){
 await document.fonts.load('40px Historical');
 const data=starter('城中来信','自拟练习，非史料');data.terms='Freiheit=自由\nStadt=城市';
 const blobs=[];
 const paragraphs=[
 ['Im Herbst kam ein Brief aus der Stadt.','Die Freunde lasen ihn bei offenem Fenster.','Von der Freiheit sprachen sie lange,','doch nicht alle dachten dabei an dasselbe.','Ein Wort blieb unleserlich. *)'],
 ['Am nächsten Morgen kam die Antwort.','Man kann eine Frage wiederholen,','ohne sie zu beantworten.','Ein Name fehlte in der Abschrift. **）']
 ];
 for(let i=0;i<2;i++){
  const c=node('canvas');c.width=1140;c.height=1410;const ctx=c.getContext('2d');
  ctx.fillStyle='#fffaf0';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#352e25';
  const s=(x,y,t,pt=43,f='Historical')=>{ctx.font=pt+'px '+f;ctx.fillText(t,x,y,933)};
  s(95,94,'LESEÜBUNG     /     I',23,'Georgia');s(991,94,''+(i+17),30,'Georgia');
  ctx.fillRect(95,130,950,2);s(95,254,'Briefe aus der Stadt.',72);s(95,324,i?'Zweiter Brief.':'Erster Brief.',36);
  const ls=paragraphs[i].map(x=>x.replace('）',')'));ls.forEach((l,j)=>s(97,469+85*j,l,48));
  ctx.fillRect(95,937,247,2);const notes=i?['der Handschrift.','*) Der Name ist nicht überliefert.']:['*) Das letzte Wort fehlt auch auf der Rückseite','des Blattes. Vergleiche die zweite Seite'];
  notes.forEach((l,j)=>s(100,1018+75*j,l,36));s(95,1298,'E R F U N D E N E S    B E I S P I E L',19,'Georgia');
  const blob=await new Promise(r=>c.toBlob(r));blobs.push(blob);
  data.files.push(await fileInfo(blob,'练习'+(i+1)+'.png','png'));
  const p=C.newPage(i);p.label=String(17+i);
  const text=Object.assign(C.unit('正文',[.064,.281,.864,i?.247:.315]),{line:'1–'+ls.length,text:ls.join('\n'),zh:i?'':'秋日里，城里来了一封信。朋友们开着窗读信。他们谈了很久的自由，彼此心中所想却未必相同。有一个字仍旧辨认不清。*)',via:i?'':'自拟练习'});
  const note=Object.assign(C.unit('原注',[.064,i?.74:.675,.87,i?.054:.115]),{line:i?'N2':'N1–2',mark:i?'*)':'*)',parent:text.id,text:i?notes[1]:notes.join('\n'),memo:i?'正文双星，页注单星，照录原样。':'下页有续文。',doubt:i?'注号与正文不一致，请对照图。':''});
  p.units=[text,note];
  if(i)p.units.splice(1,0,Object.assign(C.unit('续注',[.064,.675,.865,.058]),{line:'N1',mark:'无号',parent:data.pages[0].units[1].id,text:notes[0]}));
  data.pages.push(p)
 }
 return {b:data,files:blobs}
}
let engine;
async function pdf(file){
 if(!engine){
  const mod=async s=>{const url=URL.createObjectURL(new Blob([s],{type:'text/javascript'}));try{return await import(url)}finally{URL.revokeObjectURL(url)}};
  globalThis.pdfjsWorker=await mod(window.PDF_JS_WORKER);engine=await mod(window.PDF_JS_LIBRARY)
 }
 const job=engine.getDocument({data:new Uint8Array(await file.arrayBuffer()),useSystemFonts:true,useWorkerFetch:false,useWasm:true,BinaryDataFactory:LocalPDFData,isEvalSupported:false,verbosity:0});
 job.onPassword=()=>job.destroy();
 return job.promise
}
async function loadLegacy(f){
 const head=await f.slice(0,12).arrayBuffer();
 need(new TextDecoder().decode(head.slice(0,8))==='FLORIAN2','仅支持 Florian 2 的 .florian 项目');
 const n=new DataView(head).getUint32(8,true);let pos=n+12;
 need(pos<=f.size&&n<=110*1024**2,'清单长度无效');
 const {data,seal}=JSON.parse(await f.slice(12,pos).text());
 need(data&&seal===await C.digest(new TextEncoder().encode(JSON.stringify(data))),'旧项目清单校验失败');
 const r=data.reader,book=r.book;let blob;
 for(const m of data.files){
  need(Number.isInteger(m.size)&&m.size>0&&pos+m.size<=f.size,'旧项目原件长度不符');
  if(m.hash===book.sha256)blob=f.slice(pos,pos+m.size,'application/pdf');
  pos+=m.size
 }
 need(pos===f.size&&blob,'找不到 01 的 PDF');const src=await fileInfo(blob,book.filename,'pdf');
 need(src.sha===book.sha256,'旧项目 PDF 指纹不符');
 const a=starter(book.title,book.edition);a.files=[src];
 a.pages=book.pages.map((p,i)=>{
  const v=C.newPage(0,i+1);v.label=p.printed;v.raw=p.raw;
  const u=v.units[0],review=data.review,notes=Array.isArray(review?.notes)?review.notes.filter(t=>t?.page===i+1&&t.decision==='存疑'):[];
  const stale=review?.stale?.[i+1];
  Object.assign(u,{text:p.text,zh:r.translations?.[i]||'',via:r.translations?.[i]?'旧项目译稿':'',memo:'从旧版 01 只读导入，核验状态重新确认。'});
  if(notes.length||stale){
   u.stale=!!stale;
   u.doubt=[stale?'原译稿待复查。'+stale:'',notes.length?'原项目仍有 '+notes.length+' 处存疑。'+notes.slice(0,8).map(t=>t.a).join('、'):''].filter(Boolean).join(' ').slice(0,1500);
  }
  return v
 });return {b:a,files:[blob]}
}
async function opened(selected){
 const f=selected[0];need(f,'先选择资料');
 if(selected.length===1&&/\.fedit$/i.test(f.name))return C.unpack(f);
 if(selected.length===1&&/\.florian$/i.test(f.name))return loadLegacy(f);
 const data=starter(f.name.replace(/\.[^.]+$/,'').slice(0,230));
 if(selected.length===1&&/\.pdf$/i.test(f.name)){
  data.files=[await fileInfo(f,f.name,'pdf')];
  const source=await pdf(f);
  need(source.numPages<=5000,'请把超过 5000 张的原件分卷');
  data.pages=Array.from({length:source.numPages},(_,i)=>C.newPage(0,i+1));
  return {b:data,files:[f],docs:new Map([[0,source]])}
 }
 need(selected.length<=1000&&selected.every(d=>/\.(png|jpe?g)$/i.test(d.name)),'每次选择一份 PDF、一个项目，或一组 PNG / JPG');
 const list=selected.slice().sort((a,b)=>a.name.localeCompare(b.name,'zh-CN',{numeric:true}));
 for(const [i,x] of list.entries()){
  const im=await createImageBitmap(x);im.close();
  data.files.push(await fileInfo(x,x.name,/png$/i.test(x.name)?'png':'jpg'));data.pages.push(C.newPage(i))
 }
 return {b:data,files:list}
}
async function sheet(p,docs=pdfs,arr=files,readRaw=true){
 const c=node('canvas');
 if(docs.has(p.file)){
  const page=await docs.get(p.file).getPage(p.n),bounds=page.getViewport({scale:1}),vp=page.getViewport({scale:2400/Math.max(bounds.width,bounds.height)});
  c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);
  await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
  if(readRaw&&!p.raw)try{
   const tc=await page.getTextContent();
   const raw=tc.items.map(x=>(x.str||'')+(x.hasEOL?'\n':' ')).join('').trim();p.raw=C.clean(raw)?raw:''
  }catch{}
 }else{
  const im=await createImageBitmap(arr[p.file]);
  const k=Math.min(1,4600/Math.max(im.width,im.height));
  c.width=Math.ceil(im.width*k);c.height=Math.ceil(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);im.close()
 }
 return c
}
// 单页预览尺寸与图文框使用同一参考系。合看仅在可见范围内重新从原件采样。
async function spreadSource(p){
 const doc=pdfs.get(p.file),blob=files[p.file];
 const pdf=doc?await doc.getPage(p.n):null;
 const img=pdf?null:await createImageBitmap(blob);
 const raw=pdf?pdf.getViewport({scale:1}):img,W=raw.width,H=raw.height;img?.close();
 const ratio=pdf?2400/Math.max(W,H):Math.min(1,4600/Math.max(W,H));
 const ref=pdf?pdf.getViewport({scale:ratio}):{width:W*ratio,height:H*ratio};
 const frame=[Math.ceil(ref.width),Math.ceil(ref.height)];
 return {frame,native:pdf?null:[W,H],async read([x,y,w,h],cw,ch,signal){
  signal.throwIfAborted();
  const k=Math.min(1,3072/Math.max(cw,ch),Math.sqrt(4500000/(cw*ch)),pdf?1:Math.max(W*w/cw,H*h/ch));
  const c=node('canvas');c.width=Math.max(1,Math.ceil(cw*k));c.height=Math.max(1,Math.ceil(ch*k));
  // 到达原像素后按整数边界裁取，避免半像素偏移把细线平均成灰底。
  const L=Math.max(0,Math.floor(W*x)),T=Math.max(0,Math.floor(H*y));
  const sw=Math.min(W,Math.ceil(W*(x+w)))-L,sh=Math.min(H,Math.ceil(H*(y+h)))-T;
  const native=!pdf&&cw>=W*w&&ch>=H*h&&sw>0&&sh>0&&sw<=3072&&sh<=3072&&sw*sh<=4500000;
  if(native){c.width=sw;c.height=sh;c.rawBounds=[L/W,T/H,sw/W,sh/H];c.style.imageRendering='pixelated'}
  const ctx=c.getContext('2d');need(ctx,'浏览器无法分配局部画布，请缩小显示。');
  if(pdf){
   const scale=c.width/(w*W),vp=pdf.getViewport({scale});
   const yScale=c.height/(h*vp.height);
   const task=pdf.render({canvasContext:ctx,viewport:vp,transform:[1,0,0,yScale,-x*vp.width,-y*vp.height*yScale]});
   const abort=()=>task.cancel();signal.addEventListener('abort',abort,{once:true});
   try{await task.promise}finally{signal.removeEventListener('abort',abort)}
  }else{
   const im=await createImageBitmap(blob);
   try{
    signal.throwIfAborted();
    if(native){ctx.imageSmoothingEnabled=false;ctx.drawImage(im,L,T,sw,sh,0,0,sw,sh)}
    else ctx.drawImage(im,x*W,y*H,w*W,h*H,0,0,c.width,c.height)
   }finally{im.close()}
  }
  signal.throwIfAborted();return c
 }}
}
async function install(x){
 const docs=x.docs||new Map();C.validate(x.b);
 const art=x.illustration||null;
 if(art)I.validate(x.b,art);
 for(const [i,f] of x.b.files.entries())if(f.type==='pdf'&&!docs.has(i))docs.set(i,await pdf(x.files[i]));
 for(const [i,f] of x.b.files.entries()){
  const pp=x.b.pages.filter(p=>p.file===i);
  if(docs.has(i))need(docs.get(i).numPages===pp.length&&pp.every((p,k)=>p.n===k+1),'项目的 PDF 张序不匹配');
  else{
   need(pp.length===1&&pp[0].n===1,'图像索引有误');
   if(!x.docs){const im=await createImageBitmap(x.files[i]);im.close()}
  }
 }
 if(art){
  for(const p of art.pages)if(p.frame){
   let w,h;
   if(docs.has(p.fileIndex)){
    const page=await docs.get(p.fileIndex).getPage(p.physicalPage),r=page.getViewport({scale:1});
    const v=page.getViewport({scale:2400/Math.max(r.width,r.height)});w=v.width;h=v.height
   }else{
    const img=await createImageBitmap(x.files[p.fileIndex]);
    const k=Math.min(1,4600/Math.max(img.width,img.height));w=img.width*k;h=img.height*k;img.close()
   }
   need(p.frame[0]===Math.ceil(w)&&p.frame[1]===Math.ceil(h),'图文页尺寸与原件不符，未替换当前项目')
  }
 }
 const canvas=await sheet(x.b.pages[0],docs,x.files);
 if(copies.enabled)copies.stop();
 const old=pdfs;pdfs=docs;b=x.b;files=x.files;illustration=art;artStatus();
 old.forEach(d=>d.destroy().catch(()=>{}));rev++;dirty=false;index=slot=0;zoom=1;
 $('find').value='';$('filter').selectedIndex=0;$('dirty').textContent='';
 display(canvas);await go(0,0,true);
 tell(first?'这是自拟练习。点原件框切换正文和原注，也可打开自己的 PDF 或校译项目。':'已载入 '+b.pages.length+' 张原件。每页按印刷页码单独登记。');first=false
}
function display(c){c.id='leaf';$('leaf').replaceWith(c)}
function fit(){
 const v=$('viewer'),c=$('leaf'),pad=parseFloat(getComputedStyle(v).paddingLeft)*2;
 $('paper').style.width=Math.max(100,Math.min(v.clientWidth-pad,(v.clientHeight-pad)*c.width/c.height)*zoom)+'px';
 $('fit').textContent=Math.round(zoom*100)+'%'
}
window.addEventListener('resize',fit);
function centerBox(){
 const [x,y,w,h]=cur().box,viewer=$('viewer'),paper=$('paper'),pad=parseFloat(getComputedStyle(viewer).paddingLeft);
 viewer.scrollLeft=(x+w/2)*paper.clientWidth+pad-viewer.clientWidth/2;
 viewer.scrollTop=(y+h/2)*paper.clientHeight+pad-viewer.clientHeight/2
}
on('focusBox',()=>{
 const [,,w,h]=cur().box,v=$('viewer'),c=$('leaf'),pad=parseFloat(getComputedStyle(v).paddingLeft)*2;
 zoom=1;fit();
 const scale=Math.min((v.clientWidth-pad)/(w*c.clientWidth),(v.clientHeight-pad)/(h*c.clientHeight));
 zoom=Math.min(5,Math.max(1,scale));fit();centerBox()
});
function mark(node,box){['left','top','width','height'].forEach((s,i)=>node.style[s]=100*box[i]+'%')}
function boxes(){
 $('boxes').replaceChildren(...pg().units.map((u,i)=>{
  const a=button('',()=>go(index,i),i===slot?'region selected':'region');a.setAttribute('aria-label',u.kind+' '+(i+1));a.title=u.kind+' '+(u.line||i+1);mark(a,u.box);return a
 }))
}
function drawPages(){
 const s=$('find').value.trim().toLowerCase(),f=$('filter').selectedIndex,old=$('pages').scrollTop;
 let ready=0,num=0,maybe=0;const nav=document.createDocumentFragment();
 b.pages.forEach((p,i)=>{
  const n=p.units.length,checked=p.units.filter(x=>x.approved).length,open=p.units.filter(x=>C.status(x)==='存疑').length;
  num+=n;ready+=checked;maybe+=open;
  if((f===1&&!open)||(f===2&&n===checked)||(f===3&&!p.units.some(x=>x.stale)))return;
  if(s&&!(String(i+1)+' '+p.label+' '+p.units.map(u=>u.text+' '+u.zh+' '+u.memo).join(' ')).toLowerCase().includes(s))return;
  const a=button('',()=>go(i,0),i===index?'active':'');
  a.append(node('span',null,'dot '+(open?'amber':n===checked?'done':'')),node('b','图 '+String(i+1).padStart(2,'0')+'　'+(p.label?'页 '+p.label:'未标页码')),node('small',checked+'/'+n+' 已复核'+(open?'　'+open+' 存疑':'')));nav.append(a)
 });
 $('pages').replaceChildren(nav);$('pages').scrollTop=old;
 if(!$('pages').children.length)$('pages').append(node('small','无匹配页，试试清空筛选。'));
 $('count').textContent=ready+'/'+num;$('total').textContent=b.pages.length+' 张原件，'+maybe+' 处存疑';$('progress').value=ready/num
}
// 三层共用原件定位。只有显式保存第一层或从第二层开始推读后，底稿才与后续编辑分离。
function refreshLayers(u){
 const draft=u.witness==null;
 $('witnessStatus').textContent=draft?'遮蔽预览':'独立保存';
 $('witnessText').textContent=C.witness(u)||'请录入眼前可见的文字，模糊处用〔缺〕占位。';
 $('witnessNote').textContent=draft?'暂按第二层遮去推读。请核对图像后单独保存。':'与第二层分开保存。修改推读稿不会覆盖这份转写。';
 $('editWitness').disabled=u.kind==='空白';
 $('useWitness').disabled=!u.witness||u.text===u.witness||u.kind==='空白';
 $('guessCount').textContent=C.guesses(u.text).length?C.guesses(u.text).length+' 处推读':'';
}
on('editWitness',()=>{
 const {p,u,i}=active();need(!busy&&!run&&u.kind!=='空白','先结束识别，再选有字的片段。');
 panel('第一层 · 忠实转写稿');add(node('small',C.locator(b,{p,u,i})),
  para('按原图保留拼写、行末断词和注号。不能辨认处写〔缺〕。保存后第二、三层文字不变，核验状态重置。'));
 const edit=field('可见原文',C.witness(u),'area',60000);edit.id='witnessEdit';edit.spellcheck=false;edit.rows=9;
 const mask=button('用第二层遮蔽稿重新起草',()=>{
  if(edit.value!==C.witness(u)&&!confirm('放弃编辑框中的更改，重新提取可见部分？'))return;
  edit.value=C.visibleOnly(u.text)
 });
 const save=button('单独保存忠实稿',()=>{
  need(cur()===u,'当前片段已变化，请重新打开。');
  C.setWitness(b,u,edit.value);touch();close();loadEditor();$('witnessPanel').open=true;tell('忠实稿已单独登记，请另存项目。')
 },'solid');save.id='saveWitness';add(row(save,mask))
});
on('useWitness',()=>{
 const u=cur();need(u.witness&&u.kind!=='空白','请先保存忠实转写。');
 if(u.text&&!confirm('用忠实稿重建第二层？当前推读稿会记入校读记录，译文保留待核。'))return;
 C.log(b,u,'从忠实稿重建第二层',u.text);C.changed(b,u,'text',u.witness);touch();loadEditor();tell('第二层已从忠实稿起草。')
});
function refresh(){
 const u=cur();refreshLayers(u);
 $('state').textContent=C.status(u);$('state').className=u.doubt&&!u.decision||u.stale?'warn':'';
 $('confirmSource').textContent=u.checked?'原文已核 ✓':'核过原文';
 $('approve').textContent=u.approved?'已复核 ✓':'完成译文复核';
 $('confirmSource').disabled=u.checked;$('approve').disabled=!u.checked||u.approved;
 $('via').textContent=u.via;$('badge').textContent=(u.doubt.trim()||C.noteRisk(b,u))?(u.decision.trim()?'有结论':'待处理'):u.memo?'有记录':'';
 $('alerts').replaceChildren(...[C.noteRisk(b,u),C.anchorHint(pg(),u),C.continuationRisk(b,u),...C.hints(u,b.terms)].filter(Boolean).map(x=>node('span',x)));
 $('gloss').textContent=b.terms.split('\n').filter(s=>s.includes('=')&&s.split('=')[0].trim()&&u.text.includes(s.split('=')[0].trim())).join('　');
 drawPages()
}
function reads(){
 const u=cur();$('candidates').replaceChildren();const options=[];
 if(pg().raw)options.push(['PDF 整页文字层',pg().raw]);
 u.ocr.forEach((v,i)=>options.push([i?'B · fraktur':'A · deu_latf',v]));
 if(u.detail)u.detail.texts.forEach((v,i)=>options.push([DetailOCR.labels[u.detail.radius]+(i?' · fraktur':' · deu_latf'),v]));
 $('candidateTitle').textContent=options.length?'原始读数　'+options.length+' 份可比对':'原始读数　尚未识别';
 if(!options.length)$('candidates').append(para('点击原件下方的“双读本段”，或直接按图录入。'));
 for(const [name,val] of options){
  const adopt=button('采用为校读稿',()=>{
   if(u.text&&!confirm('以这个候选替换校读稿？旧读法保留在校读记录。'))return;
   C.log(b,u,'采用 '+name,u.text);C.changed(b,u,'text',val);touch();loadEditor();tell('已写入候选。请逐字核对原图。')
  });adopt.disabled=!val||name.startsWith('PDF')&&u.box.join(',')!=='0,0,1,1';
  $('candidates').append(row(node('b',name),adopt),node('pre',val||'未读出文字'))
 }
 if(u.ocr.length===2){
  const tokens=u.ocr.map(s=>s.match(/[0-9]+(?:[-—][0-9]+)?/g)||[]);
  $('candidates').append(para('数字 A　'+(tokens[0].join(' · ')||'无')+'\n数字 B　'+(tokens[1].join(' · ')||'无')))
 }
}
const contextRow=({u,p,i})=>({uid:u.id,title:b.title,lead:KnowledgeAid.lead(p,u,b.pages[b.pages.indexOf(p)-1]),brokenStart:KnowledgeAid.brokenStart(p,u),sha:b.files[p.file].sha,page:p.n,text:u.text,zh:u.zh,terms:b.terms,kind:u.kind,readings:u.choice?.items,adjacent:KnowledgeAid.adjacent(p,u),apparatus:KnowledgeAid.apparatus(p,u),location:C.locator(b,{u,p,i})});
const library=KnowledgePanel.bind({id:'kb-editor',ink:(...args)=>critical.variantInk(...args),source:$('text'),translation:$('zh'),current:()=>contextRow(active()),
 all:()=>C.all(b).map(contextRow),save:download,revision:()=>rev,
 async exportBook(out,check){
  const {copy,changes}=KnowledgeAid.revise(b,out);
  need(changes.length,'没有可统一的旧译。已复核或过期译稿不会被批改。');
  const edits=changes.flatMap(x=>x.edits);
  const list=[...new Set(edits.map(e=>e.before+' → '+e.after))];
  if(!confirm('另存 '+changes.length+' 段、'+edits.length+' 处译名调整。当前项目不变。副本包含原件、旧译和参照出处。\n'+list.slice(0,20).join('\n')+(list.length>20?'\n其余见清单。':'')))return;
  const blob=await C.pack(copy,files,I.fork(illustration));await check();save(blob,base()+'_跨书统一待核.fedit');
  tell('已请求下载参校副本，当前稿未变。请复查译名及上下文。')
 },apply(a){
  const u=cur();need(C.clean(a.draft)&&C.markersKept(u.text,a.draft),'译稿过长或缺少推读标记');
  C.log(b,u,'跨书统一译名',u.zh);
  const origin=[...new Set(a.edits.map(e=>e.before+' → '+e.after+'　'+KnowledgeAid.label(e.ref)))].join('\n');
  C.log(b,u,'译名参照',origin.slice(0,9000));C.changed(b,u,'zh',a.draft);u.via='跨书参校 · 待核';
  touch();loadEditor();tell('已保留旧译与出处，译名仍需复核。')
 }});
function loadEditor(){
 const u=cur(),p=pg();$('label').value=p.label;critical.update(u);
 $('hanProof').textContent='中文逐字校读'+(u.han?' · '+u.han.cells.length+' 格':'');
 for(const k of ['kind','line','text','zh','memo','doubt','decision','mark'])$(k).value=u[k];
 $('segments').replaceChildren(...p.units.map((v,i)=>button((i+1)+' '+v.kind+(v.mark?' '+v.mark:'')+(v.approved?' ✓':''),()=>go(index,i),i===slot?'active':'')));
 const sel=$('segments').querySelector('.active');$('segments').scrollLeft=sel.offsetLeft-$('segments').offsetLeft-12;
 $('notes').hidden=!C.needsParent(u);
 $('parent').replaceChildren(new Option('选择对应段',''));
 if(C.needsParent(u)){
  $('parent').add(new Option('卷外或未收入（校记注明）','outside'));for(const x of C.all(b))if(x.u.kind===(u.kind==='续注'?'原注':'正文'))$('parent').add(new Option(C.locator(b,x),x.u.id));
  $('parent').value=u.parent;$('jump').disabled=!u.parent||u.parent==='outside'
 }
 $('relations').replaceChildren(...C.all(b).filter(v=>v.u.parent===u.id).map(v=>button('↳ '+C.locator(b,v),()=>go(v.i,v.p.units.indexOf(v.u)),'flat')));
 $('crit').open=!!u.doubt&&!u.decision;$('reads').open=!u.text&&!!(u.ocr.length||u.detail||p.raw);
 reads();boxes();refresh();library.refresh()
}
async function go(i,j=0,prepared=false){
 if(!b.pages[i]?.units[j])return;
 const ticket=++serial;drawOff();const diff=index!==i;
 if(diff&&!prepared){const cv=await sheet(b.pages[i]);if(serial!==ticket)return;display(cv)}
 index=i;slot=j;$('name').textContent=b.title;$('ver').textContent=b.edition;
 $('pageNum').textContent=(i+1)+' / '+b.pages.length;$('prev').disabled=!i;$('next').disabled=i===b.pages.length-1;
 $('stamp').textContent='SHA-256  '+b.files[pg().file].sha.slice(0,12)+'…';$('stamp').title=b.files[pg().file].sha;
 if(diff||prepared){zoom=1;$('viewer').scrollTop=0}fit();loadEditor();$('body').scrollTop=0;
 const chosen=$('pages').querySelector('.active');if(chosen&&innerWidth>840)chosen.scrollIntoView({block:'nearest'});
 if(zoom>1)centerBox()
 if(!run)tell('图 '+(i+1)+'　'+b.files[pg().file].name+'　'+cur().kind+' '+(j+1))
}


function drawOff(){
 drawing=null;$('paper').classList.remove('drawing');$('selection').hidden=true;
 for(const k of ['crop','reframe'])$(k).classList.remove('on')
}
function draw(mode){
 need(!run,'请先停止识别');const old=drawing?.mode;drawOff();
 if(old===mode){tell('已取消框选');return}
 drawing={mode};$(mode).classList.add('on');$('paper').classList.add('drawing');
 tell('在原件上按住拖动选择区域。再点一次按钮可取消。')
}
function pt(e){const r=$('paper').getBoundingClientRect(),cap=x=>Math.max(0,Math.min(1,x));return [cap((e.clientX-r.left)/r.width),cap((e.clientY-r.top)/r.height)]}
$('paper').onpointerdown=e=>{if(!drawing||e.button!==0)return;e.preventDefault();drawing.start=pt(e);drawing.pointer=e.pointerId;$('paper').setPointerCapture(e.pointerId)};
$('paper').onpointermove=e=>{
 if(!drawing?.start||drawing.pointer!==e.pointerId)return;
 const [x,y]=drawing.start,[a,d]=pt(e);drawing.box=[Math.min(x,a),Math.min(y,d),Math.abs(x-a),Math.abs(y-d)];
 $('selection').hidden=false;mark($('selection'),drawing.box)
};
$('paper').onpointercancel=drawOff;
$('paper').onpointerup=op(async e=>{
 if(!drawing?.start||drawing.pointer!==e.pointerId)return;
 $('paper').onpointermove(e);const {box,mode}=drawing;drawOff();
 need(!run&&box[2]>.025&&box[3]>.009,'区域太小，请放大后重选');
 const p=pg(),u=cur();
 if(mode==='crop'){
  const v=C.unit($('cropKind').value,box);
  need(p.units.length<250,'每页已达 250 段');need(!p.units.some(x=>x.kind==='空白'),'请先将空白页改回正文');
  if(p.units.length===1&&!u.witness&&!u.text&&!u.zh&&!u.memo&&!u.han&&!u.ocr.length&&!u.detail&&!u.fine&&!u.choice&&!u.wordLog?.length&&!u.greek?.length&&!u.doubt&&!u.mark&&!u.parent&&u.box.join(',')==='0,0,1,1'&&!u.checked&&!C.all(b).some(x=>x.u.parent===u.id))p.units=[];
  p.units.push(v);slot=p.units.length-1;C.log(b,v,'框选新段')
 }else{
  if((u.ocr.length||u.detail||u.fine||u.choice||u.han||u.greek?.length)&&!confirm('重画将清除旧框 OCR 候选、逐字记录和本段字样，原文和译文保留并转待核。'))return;
  C.log(b,u,'改变取图范围',JSON.stringify(u.box));u.box=box;u.ocr=[];delete u.detail;delete u.fine;delete u.choice;delete u.greek;delete u.han;if(u.decision)C.log(b,u,'重画前结论',u.decision);u.decision='';C.reset(u);
  for(const s of C.all(b))if(s.u.parent===u.id)C.reset(s.u,false)
 }
 touch();await go(index,slot);tell('框选已保存。可双读本段，或手工录入。')
});
for(const k of ['kind','cropKind'])for(const t of C.kinds)if(k==='kind'||t!=='空白')$(k).add(new Option(t,t));
for(const k of ['crop','reframe'])on(k,()=>draw(k));
for(const [id,size] of [['down',-.25],['up',.25],['fit',0]])on(id,()=>{zoom=size?Math.max(.75,Math.min(5,zoom+size)):1;fit();centerBox()});
on('prev',()=>go(index-1));on('next',()=>go(index+1));
$('filter').onchange=drawPages;$('find').oninput=drawPages;
function jumpTo(u){const v=C.all(b).find(x=>x.u.id===u);if(v)return go(v.i,v.p.units.indexOf(v.u))}
on('jump',()=>jumpTo(cur().parent));
on('skip',()=>{
 const arr=C.all(b),at=arr.findIndex(q=>q.u===cur()),others=[...arr.slice(at+1),...arr.slice(0,at)];
 const x=others.find(q=>!q.u.approved);
 if(x){$('filter').selectedIndex=0;$('find').value='';return jumpTo(x.u.id)}
 tell(cur().approved?'全书均已标记复核。':'只剩当前段待核。')
});
function invalidateLinks(u){for(const v of C.all(b))if(v.u.parent===u.id)C.reset(v.u,false)}
$('label').oninput=()=>{
 const p=pg();p.label=$('label').value;
 for(const u of p.units){C.reset(u);invalidateLinks(u)}touch();refresh()
};
for(const k of ['text','zh','line','doubt','memo','mark','decision','kind','parent']){
 const control=$(k);
 control.onfocus=()=>{control.before=control.value;control.start=cur()};
 control.oninput=()=>{
  const u=cur();
  if(k==='kind'&&(run||C.all(b).some(x=>x.u.parent===u.id))){control.value=u.kind;tell('识别时或仍有其他段关联时，请勿更改类型。',true);return}
  C.changed(b,u,k,control.value);touch();$('decision').value=u.decision;
  if(['kind','parent'].includes(k)){loadEditor();return}
  if(k==='mark')$('segments').querySelector('.active').textContent=(slot+1)+' '+u.kind+' '+u.mark;
  refresh()
 };
 control.onchange=()=>{
  if(control.start===cur()&&control.before!==control.value){
   C.log(b,cur(),'编辑'+({text:'校读稿',zh:'译稿',kind:'分区',memo:'校记',line:'行号',parent:'挂接',mark:'注号',decision:'结论',doubt:'疑点'}[k]),control.before||'');control.before=control.value
  }
 }
}
on('flag',()=>{
 const t=$('text');t.focus();t.setRangeText('〔缺〕',t.selectionStart,t.selectionEnd,'end');t.dispatchEvent(new Event('input'));
 if(!cur().doubt)cur().doubt='缺字待核，请查原件或注明保留缺字';
 $('doubt').value=cur().doubt;$('crit').open=true;refresh()
});
for(const [id,act] of [['confirmSource','核原文'],['approve','核译文']])on(id,()=>{
 if(C.obstacle(b,pg(),cur())||C.continuationRisk(b,cur()))$('crit').open=true;
 if(id==='confirmSource'&&cur().parent==='outside'&&!confirm('请确认已经查到外部原页，校记中注明了来源。未查到请取消，保留存疑。'))return;
 if(id==='approve'&&(cur().stale||C.hints(cur(),b.terms).length)&&!confirm('已逐项核对提示、更新旧稿并核实译义？此操作只记录你的复核。'))return;
 C.manual(b,pg(),cur(),act);touch();loadEditor();tell(act+'已登记。更改文字后请重新核对。')
});
on('pagesAudit',()=>{
 panel('检查页序与注号');
 add(para('按登记的阿拉伯数字印页检查相邻跳页和重复。检查原注中的数字和星号，也提示两稿都读成加号等可疑符号的情况。有复读时优先查复读候选。续注按人工关联核对。不会擅自更改印页或注号。'));
 let n=0,total=0;
 function report(i,j,text){
  total++;
  if(total>200)return;
  const item=node('div',null,'item');
  item.append(node('span','图 '+(i+1)+'　'+text),button('定位',async()=>{close();await go(i,j);if(j||C.needsParent(cur()))$('crit').open=true}));add(item)
 }
 b.pages.forEach((p,i)=>{
  if(!p.label.trim())n++;
  const left=b.pages[i-1]?.label?.trim(),right=p.label.trim();
  if(/^\d{1,8}$/.test(left)&&/^\d{1,8}$/.test(right)&&+left+1!==+right)report(i,0,'印页 '+left+' → '+right+'，核查是否换卷、跳页或重页。');
  p.units.forEach((u,j)=>{
   const flag=C.noteRisk(b,u)||C.continuationRisk(b,u),risk=C.readingRisk(u);
   if(risk)report(i,j,risk);
   if(C.needsParent(u)&&!u.parent)report(i,j,[u.kind+'尚未关联',C.anchorHint(p,u)].filter(Boolean).join('。'));
   else if(flag)report(i,j,flag+(u.decision?'（已有结论）':''));
   else if(u.parent==='outside')report(i,j,'指向卷外，请核对校记中的出处');
  })
 });
 add(para('共 '+total+' 项提示，'+n+' 张未标印页。'+(total>200?'只列前 200 项。':'')+'未发现异常也不能排除漏页、缺注。'))
});
on('arrange',()=>{
 need(!run,'请等识别停止');panel('本页阅读顺序');const p=pg(),u=cur();
 const render=()=>{
  $('modal').replaceChildren();add(para('导出按此顺序排列。原图保持不变，有注释关联的段落须先解除关联。'));
  p.units.forEach((q,i)=>{
   const r=node('div',null,'item');
   const move=dir=>{const j=i+dir;if(!p.units[j])return;[p.units[i],p.units[j]]=[p.units[j],p.units[i]];slot=p.units.indexOf(u);touch();loadEditor();render()};
   r.append(node('span',(i+1)+'　'+q.kind+' '+q.text.slice(0,20)),button('↑',()=>move(-1)),button('↓',()=>move(1)),button('移除',()=>{
    need(p.units.length>1,'每页至少保留一个区域。可用“重画本段”调整边界。');
    need(!C.all(b).some(v=>v.u.parent===q.id),'此段仍被引用，先调整相关注释。');
    const n=I.affected(illustration,q.id);
    if(!confirm('移除这个区域及其校译文字、逐字记录和字样？原图仍会保留。'+(n?'\n同时撤回 '+n+' 条图文关联，旧引文留在图文历史。':'')))return;
    C.log(b,q,'移除区域',q.text+'\n'+q.zh);p.units.splice(i,1);slot=Math.max(0,p.units.indexOf(u));touch();loadEditor();close()
   },'danger'));add(r)
  })
 };render()
});
on('open',()=>sourcePanel(location.hash==='#han'));
function sourcePanel(forHan){
 need(!run,'请先停止识别');panel('打开资料');add(para('选一份 PDF，或一组按文件名排序的 PNG / JPG。也可以打开 .fedit 项目，或只读提取旧 .florian 中 01 的 PDF、印页、原文和译稿。'));
 const input=node('input');input.type='file';input.multiple=true;input.accept='.pdf,.png,.jpg,.jpeg,.fedit,.florian';input.id='sourceFiles';input.setAttribute('aria-label','选择资料');add(input);
 const take=async demo=>{
  if(dirty&&!confirm('将切换资料，尚未保存的改动会丢失。确定继续？'))return;
  tell('正在本机读取和校验…');
  await wait(async()=>{
   const x=demo==='spread'?await SpreadDemo():demo==='art'?await IllustrationDemo():demo?await sample():await opened([...input.files]);
   if(x.illustration&&illustration?.projectId===x.illustration.projectId&&illustration.revision===x.illustration.revision&&
    (JSON.stringify(x.illustration)!==JSON.stringify(illustration)||JSON.stringify(b)!==JSON.stringify(x.b)))
    need(confirm('同一项目修订存在不同内容。建议先取消，保存当前稿，再用另一窗口对照。仍要切换吗？'),'已保留当前稿');
   await install(x)
  });
  const n=illustration?.links.filter(l=>l.state==='需复核').length;
  close();tell('已打开 '+b.title+'，共 '+b.pages.length+' 张。'+(n?n+' 条图文关联需复核。':'原件不会自动上传。'));
  if(demo==='spread')openArt(true);
  else if(demo==='art')$('illustrate').click();
  else if(!demo&&forHan&&cur().kind!=='空白')$('hanProof').click()
 };
 add(row(button('打开所选',()=>take(false),'solid'),button('练习用书',()=>take(true)),button('图文练习',()=>take('art')),button('跨页大图练习',()=>take('spread'))),para('打开新资料会替换当前工作区。未保存时请先取消并保存项目。旧项目中的书架等其他模块和核验状态不会导入。'))
}
on('meta',()=>{
 panel('底本与术语');const t=field('书名',b.title),v=field('版本或来源',b.edition),g=field('一行一条，如 Freiheit=自由',b.terms,'area',20000);
 add(para('术语只作提示，提供给模型前会完整预览。修改术语或底本信息后，已有译文会转成待复核。'),
 button('保存设置',()=>{
  need(t.value.trim(),'书名不能为空');
  if(t.value!==b.title||v.value!==b.edition||b.terms!==g.value){
   for(const {u} of C.all(b))if(u.kind!=='空白')C.reset(u,false);
   C.log(b,null,'底本与术语',b.title+'\n'+b.edition+'\n'+b.terms);
   b.title=t.value;b.edition=v.value;b.terms=g.value;touch();loadEditor();$('name').textContent=b.title;$('ver').textContent=b.edition
  }close()
 },'solid'),node('h3','当前原件完整指纹'),node('pre',b.files[pg().file].name+'\n'+b.files[pg().file].sha))
});
const copies=FlorianRecovery.create({
 kind:'edition',
 async capture(){
  need(b&&files.length,'请先载入校译原件。');
   const book=b,items=files,blob=await C.pack(book,items,illustration);
  const size=blob.size-items.reduce((s,f)=>s+f.size,0);
  return {title:book.title+' · '+book.pages.length+' 图',record:blob.slice(0,size),
   files:items.map((blob,i)=>({blob,hash:book.files[i].sha}))}
 },
 async restore(load){
  need(!busy&&!run,'请先停止识别。');
  if(dirty&&!confirm('将替换当前校译项目，尚未保存的编辑会丢失。继续恢复吗？'))return;
  const at=rev;
  await wait(async()=>{
   const {record,files:parts}=await load(),x=await C.unpack(new Blob([record,...parts]));
   need(at===rev,'校译稿已发生变化，请重新选择。');await install(x)
  });
  close();dirty=true;$('dirty').textContent='从备份恢复，请另存';tell('已核对原件并恢复校译项目。请另存 .fedit。')
 },
 report:(s,warning)=>{
  $('editorBackup').classList.toggle('error',warning);
  $('editorBackup').title=s;
  $('editorBackup').textContent=warning?'备份异常':copies.enabled?'备份已开':'本机备份';
  if(warning)tell('本机备份未完成。'+s,true)
 }
});
on('editorBackup',()=>{
 need(!run&&!busy,'请先结束识别。');panel('分段校译 · 本机备份');
 const host=node('div');host.id='editorVersions';
 add(para('开启后保留本次最近三个版本。相同的 PDF 或图像只保存一份。正式校译稿、字框和已登记的校记会随项目保存，尚未采用的弹窗建议须单独导出。'),
 para('仅限此浏览器与站点。打开其他项目或关闭窗口后停止。清理浏览器、重启智能版或换机前请另存 .fedit，不宜在共用电脑开启。'),host);
 copies.mount(host,'为当前校译项目开启自动备份')
});
on('save',async()=>{
 const version=rev,title=base()+(illustration?'_图文':''),blob=await C.pack(b,files,illustration);
 save(blob,title+'.fedit');
 if(version===rev){
  if(illustration&&dirty){
   // 浏览器没有下载完成回执。直到读者核对文件前，切换资料和离开页面仍要提醒。
   const checked=button('已核对下载',()=>{
    if(version!==rev)return;
    dirty=false;$('dirty').textContent='已人工核对下载'
   },'flat');checked.id='downloadChecked';
   $('dirty').replaceChildren('下载待核 ',checked)
  }else{dirty=false;$('dirty').textContent='已请求保存'}
 }
 tell('已请求下载项目，含原始文件，请检查下载列表并妥善保存。')
});
on('export',()=>{
 panel('导出纯文本');add(para('工作稿保留未决项和来源。全部复核后才可导出复核稿。需要继续编辑时，请使用“保存项目”。'));
 if(illustration){
  const a=illustration;
  if(a.spreads?.length)add(para('旧版副本还会省略 '+a.spreads.length+' 组跨页排法和页缝定位。'));
  add(node('h3','旧版兼容'),para('仅校译副本会省去 '+a.figures.length+' 幅图框、'+a.links.length+' 条关联、'+a.links.filter(l=>l.claim).length+' 条判断和 '+a.history.length+' 条图文变更。原件和校译稿保留。'),
   button('导出仅校译副本',async()=>{
    if(!confirm('旧版副本不含图文记录。请另存并保管完整图文版。继续导出？'))return;
    const name=base();save(await C.pack(b,files),name+'_仅校译.fedit');close();tell('已请求下载兼容副本，当前图文稿未变。')
   }))
 }
 add(node('h3','按层导出'),para('三层沿用同一页码与段号。仅列已有文字的片段，底本无独立存稿时注明遮蔽预览。'));
 const choices=row();choices.className+=' layer-files';
 for(const [id,name] of Object.entries(C.layerNames)){
  const pick=button(name,()=>{download(C.layerText(b,id),base()+'_'+name+'.txt');close();tell('已请求下载 '+name)});
  pick.id='exportLayer-'+id;choices.append(pick)
 }
 add(choices);
 const marked=C.all(b).filter(x=>x.u.text.includes('〔推读'));
  if(marked.length){
   const list=node('details');list.id='guessList';
   list.append(node('summary','据上下文推读 · '+marked.length+' 段，点开定位'));
   for(const x of marked){
    const label=C.locator(b,x)+'　'+C.guesses(x.u.text).map(q=>q.mark).join('　');
    list.append(row(button(label,()=>{close();return jumpTo(x.u.id)})))
   }
   add(list,row(button('导出推读清单',()=>{download(C.guessIndex(b),base()+'_推读清单.txt');close();tell('已请求下载推读清单')})))
  }
 for(const [id,name] of [['both','德中对照工作稿'],['de','逐段原文'],['zh','中文译稿'],['clean','德中对照复核稿']]){
  add(row(button(name,()=>{const text=C.print(b,id);download(text,base()+'_'+name+'.txt');close();tell('已请求下载 '+name)},id==='both'?'solid':'')))
 }
});
on('log',()=>{
 panel('校读记录');add(para('当前项目内的操作记录。依本机时间排列，不构成独立审定。'));
 if(!b.log.length)add(para('暂无记录。'));
 const map=new Map(C.all(b).map(q=>[q.u.id,q]));
 for(const a of b.log.slice(-150).reverse()){
  const x=map.get(a.id);const d=node('details');d.append(node('summary',a.at.slice(0,16).replace('T',' ')+' UTC　'+a.action+'　'+(x?C.locator(b,x):'')),node('pre',a.old||'无先前文本'));
  if(x)d.append(button('定位',()=>{close();return jumpTo(a.id)}));add(d)
 }
 add(row(button('保存全部记录',()=>download(JSON.stringify(b.log,null,2),base()+'_记录.json'))))
});
on('guide',()=>{
 panel('从一张扫描图开始');add(para('先在自拟练习里点原件下方的小字，再点“关联到”右侧的箭头。到图 02 查看续注和星号不一致的原注。'),
 node('h3','1　打开与定位'),para('用“打开资料”选择图片、PDF 或校译项目。点顶栏书名登记版本和术语。图序与原书印页分开，印页不明写“未标”。'),
 node('h3','2　转写与存疑'),para('可直接双读整页，也可先选正文、原注、异文等类型，再点“框选新段”拖框。首次框选会替换未录入的空框。若已有文字请重画本段，避免重复。注释和续注可关联其他页。展开“原始读数”比对。'),
 node('h3','中文古籍、碑帖和书法'),para('先框一块同版式正文，点「中文逐字校读」。核对行列、繁简、拓片底色后识别。行草可手框，缺字填 □。人工字样、对照稿、OCR 和试读分存。保留字格后再保存项目。'),
 node('h3','图谱、插图和题记'),para('从“打开资料 → 图文练习”看两页自编桥图。点“图文互证”圈图、选句并登记关联。关联与研究判断分别复核。只保留图框也可以。返回后另存图文版，检查下载列表。旧版工坊请使用“导出”里的仅校译副本。'),
 node('h3','重墨、希腊文与跨页脚注'),para('「重墨逐行」先看分行预览，勾回有用的残行。「希腊文」可在本段框选混排的词并对照不同读数。先在校读稿选中文字，才会出现局部替换按钮。「跨页合读」对照脚注原图、查找相邻页候选并保留页界。'),
 node('h3','3　翻译与复核'),para('完成原文核对后可以手译或试译。批量试译只选已核且没有译文的段落，每次最多八段，发送前查看完整内容。AI 复校仅能读文字。普通窗口可以复制任务、粘贴返回结果。没有自动外发。'),
 node('h3','4　保存与接续'),para('保存项目会下载一份含原件的 .fedit 文件。请自行保管，关闭前确认文件已经落盘。再次打开后可以接着识别或复核。请保留最初的 .florian 文件。'))
});
on('detailRead',()=>{
 need(!run&&cur().kind!=='空白','请先结束识别，并选择有文字的区域。');
 panel('难页复读');
 add(para('建议先框选同一栏的 3–12 行。直接从原件重新取图，按一个文本块识别。只更新本段的复读候选，保留普通双读和校译稿。'),
     para('浅字先用原色，粘连可试轻减墨。强减墨可能擦掉星号、变音点和细笔画。'));
 const mode=field('处理方式',DetailOCR.labels.map((v,i)=>[i,v]),'select');
 mode.id='detailMode';mode.value=String(cur().detail?.radius??1);
 add(button('开始复读',()=>{close();return recognize(false,+mode.value)},'solid'));
});
async function recognize(many,radius=null){
 need(!run,'已有任务在识别');drawOff();
 const list=many?C.all(b).filter(v=>!v.u.ocr.length&&!v.u.checked&&v.u.kind!=='空白'):[active()];
 need(list.length&&list[0].u.kind!=='空白','没有待识别区域，已读区域可点双读本段重试');
 if(!many&&radius===null&&cur().ocr.length&&!confirm('替换当前两份识别候选？校读稿和译文保留。'))return;
 const job=run=new AbortController();$('stop').hidden=false;
 let count=0,last=-1,cv;
 try{
  for(const {u,p,i} of list){
   if(job.signal.aborted)break;
   tell('本机双读 '+(count+1)+' / '+list.length+'　图 '+(i+1)+' '+u.kind);
   let t,pair;
   if(radius!==null){
    t=(await DetailOCR.render(pdfs.get(p.file),p.n,u.box,radius,job.signal,files[p.file])).canvas;
   }else{
    if(last!==i){cv=await sheet(p);last=i}
    if(job.signal.aborted)break;
    const [x,y,w,h]=u.box;t=node('canvas');t.width=Math.max(1,Math.round(cv.width*w));t.height=Math.max(1,Math.round(cv.height*h));
    t.getContext('2d').drawImage(cv,cv.width*x,cv.height*y,cv.width*w,cv.height*h,0,0,t.width,t.height);
   }
   try{pair=await FrakturEngine.run(t,{models:['deu_latf','fraktur'],signal:job.signal,lineGrid:radius!==null})}
   finally{t.width=t.height=0}
   if(job.signal.aborted)break;
   const result=['deu_latf','fraktur'].map(k=>pair.find(r=>r.code===k)?.text);
   need(result.every(s=>C.clean(s)),'识别结果异常，保留原稿');need(result.some(s=>s.trim()),'未识别出文字，请检查该框或将空白页单独标为“空白”');
   if(radius===null)u.ocr=result;
   else u.detail={radius,box:u.box.slice(),texts:result};
   count++;C.log(b,u,radius===null?'离线双读':DetailOCR.labels[radius]);touch();
   if(u===cur()){reads();$('reads').open=true;refresh()}
  }
  tell((job.signal.aborted?'已停':'完成识别')+'，已保存 '+count+' 组候选。请展开“原始读数”比对。')
 }catch(e){tell(job.signal.aborted?'已停止。下次批量识别会跳过已完成的区域。':'已暂停，完成 '+count+' 组。'+e.message,!job.signal.aborted)}
 finally{run=null;$('stop').hidden=true;refresh()}
}
on('recognize',()=>recognize(false));on('queue',()=>recognize(true));on('stop',()=>run?.abort());


function ai(mode,many=false){
 need(!run,'请等识别结束或停止');
 const rows=many?C.all(b).filter(x=>x.u.checked&&x.u.kind!=='空白'&&!x.u.zh.trim()).slice(0,8):[active()];
 need(rows.length,'没有可批译的段落。先核过原文，批译仅处理译文为空的段落。');
 need(rows.every(x=>x.u.text.trim()&&(mode==='audit'||x.u.checked)),mode==='audit'?'请先录入校读稿':'请先核过原文');
 const assist=library.task(rows.map(contextRow));
 let context=false,refs=null,prompt=C.prompt(b,rows,mode),version=rev;
 panel(mode==='audit'?'AI 复校　仅比对文字':'AI 试译　'+rows.length+' 段');
 add(para('只发送下方预览文字，含术语和关联段摘要，不发送书影、文件名或全书。文献可含不可信内容。请确认材料可以外发。'));
 const choice=node('input');choice.type='checkbox';choice.id='withContext';
 const cc=node('label');cc.append(choice,' 附相邻正文或已关联的前后注段，各至多 280 字符（跨卷请勿勾选）');add(cc);
 const extra=node('input');extra.type='checkbox';extra.id='withLibrary';
 if(assist){
  const l=node('label');l.append(extra,' 本次附上命中译名、短引和出处（含书名、篇页），请先检查下方预览');add(l)
 }
 choice.onchange=extra.onchange=op(()=>{
  try{
   const supplement=extra.checked?assist.items:null;
   need(!supplement||assist.valid(),'参照已变动，请重新打开。');
   const next=C.prompt(b,rows,mode,choice.checked,supplement);
   context=choice.checked;refs=supplement;prompt=next;pre.textContent=next;results.replaceChildren();t.value='';$('err').textContent=''
  }catch(e){choice.checked=context;extra.checked=!!refs;throw e}
 });
 const pre=node('pre',prompt);pre.id='prompt';add(pre);
 const results=node('div');
 function propose(text,via){
  results.replaceChildren();$('err').textContent='';
  need(!refs||assist.valid(),'参照书目已变动，请重新预览。');
  const staged=C.parse(text,rows);
  if(mode==='translate'&&assist?.valid()){
   const report=rows.map((r,i)=>library.analyse({...contextRow(r),zh:staged[i]}));
   for(const [i,a]of report.entries()){
    if(a.missing.length)results.append(para('第 '+(i+1)+' 段译名待查　'+a.missing.map(x=>x.form+' → '+x.zh).join('、')));
    if(a.edits.length)results.append(para('第 '+(i+1)+' 段有 '+a.edits.length+' 处旧译。采用后可在跨书参校里预览统一稿。'))
   }
  }
  if(mode==='translate')need(rows.every(({u},i)=>C.markersKept(u.text,staged[i])),'请核对译稿中的推读标记，标记的内容和出现次数须与原文相同。');
  results.append(node('h3',mode==='audit'?'复校意见，逐项回看原图':'候选译文，尚未写入'));
  rows.forEach(({p,u,i},k)=>results.append(node('b',C.locator(b,{p,u,i})),node('pre',u.text+(u.zh?'\n原译　'+u.zh:'')+'\n\n'+staged[k])));
  results.append(button(mode==='audit'?'记入存疑，保留校读稿':'采用为待核草稿',()=>{
   need(rev===version&&(!refs||assist.valid())&&prompt===C.prompt(b,rows,mode,context,refs),'原文或参照已变化，请重新预览');
   if(mode==='translate'&&rows.some(x=>x.u.zh)&&!confirm('替换现有译文并将原译记入校读记录？'))return;
   if(mode==='audit')need(rows.every((r,k)=>r.u.doubt.length+staged[k].length+20<60000),'疑点过长，请手工摘记');
   rows.forEach(({u},k)=>{
    if(mode==='audit'){
     C.log(b,u,'采纳为待核建议',u.doubt);C.changed(b,u,'doubt',[u.doubt,'模型建议　'+staged[k]].filter(Boolean).join('\n'))
    }else{
     C.log(b,u,'采用译文草稿 '+via,u.zh);C.changed(b,u,'zh',staged[k]);u.via=via+' · 待人工核对';u.stale=false;u.approved=false
    }
   });touch();close();loadEditor();tell('已登记 '+rows.length+' 条候选，仍需对照原页。')
  },'solid'));
  results.scrollIntoView({block:'nearest'})
 }
 add(row(button('下载任务文本',async()=>{if(refs)await assist.validate();download(prompt,'分段任务.txt')})));
 if(local){
  const provider=field('处理渠道',[['codex','Codex · 本人登录，计入账户用量'],['deepseek','DeepSeek · 另计 API 费用，需启动时配置']],'select');
  const send=button('确认发送这一次',async()=>{
   results.replaceChildren();need(rev===version,'材料已变动，请重新预览');
   const before=prompt;
   if(refs)await assist.validate();
   need(prompt===before&&rev===version&&$('panel').open&&pre.isConnected,'预览已变动，请重试。');
   const channel=provider.value;tell('等待回复，失败不会自动重试或更换渠道。');
   const data=await wait(async()=>{
    const r=await fetch('run',{method:'POST',redirect:'error',headers:{'X-Florian':'preview','Content-Type':'application/json'},body:JSON.stringify({prompt,provider:channel,approved:channel}),signal:AbortSignal.timeout(150000)});
    const res=await r.json();need(r.ok&&typeof res.text==='string',res.error||'未收到结果');return res
   });need(prompt===before&&rev===version&&pre.isConnected,'预览已变动，已丢弃旧回复。');propose(data.text,channel)
  },'solid');
  provider.onchange=()=>{results.replaceChildren();send.textContent=provider.value==='deepseek'?'同意另行计费并发送一次':'确认发送这一次'};
  add(row(send))
 }else add(para('当前离线。用“启动校译智能版.cmd”可在本机预览后单次发送。也可自行运行文字任务，在这里粘贴 JSON。'));
 const t=field('粘贴返回的 JSON','','area',50000);t.id='reply';t.rows=3;t.oninput=()=>results.replaceChildren();
 add(row(button('检查并预览',()=>propose(t.value,'导入的候选'))),results)
}
on('translate',()=>ai('translate'));on('batch',()=>ai('translate',true));on('audit',()=>ai('audit'));
on('illustrate',()=>openArt(false));
function openArt(startSpread){
 need(b&&!run&&!busy,'请先停止识别或等待载入。');drawOff();serial++;
 const version=rev;
 IllustrationPanel.open({b,illustration,index,slot,base:base(),download,save,spreadSource,startSpread,sheet:p=>sheet(p,pdfs,files,false),
  async finish(next,i,j){
   need(rev===version,'底稿发生变化，请取消后重新进入。');
   if(next){
    I.validate(b,next);
    if((!illustration||next.schema===2&&illustration.schema!==2)&&!confirm('保留后请另存为“'+base()+'_图文.fedit”。'+(next.schema===2?'跨页记录需使用当前新版。':'')+'旧版工坊只能打开“导出”中的仅校译副本。继续吗？'))return false;
    illustration=next;artStatus();touch()
   }
   if(i!==index||j!==slot)await go(i,j);
   if(next)tell('图文改动已保留在工作区。请点「保存图文项目」并检查下载。');
   return true
  }})
}
on('hanProof',()=>{
 need(b&&!busy&&!run,'请先结束当前识别或等待载入。');drawOff();
 const v=active();need(v.u.kind!=='空白','请先选择有文字的段落。');
 HanProof.open({openSource:()=>sourcePanel(true),book:b,...v,leaf:$('leaf'),sheet,active,touch,loadEditor,tell,download,save,base,
  selection:[$('text').selectionStart,$('text').selectionEnd]})
});
const critical=CriticalUI.bind({$,on,op,library,contextRow,node,button,row,panel,close,add,para,tell,wait,book:()=>b,active,loadEditor,go,touch,download,
 ready(){need(!run&&!busy,'请先结束当前操作。');drawOff()},
 async render(p,box,radius,signal){
  const {canvas,sourceWidth,sourceHeight}=await DetailOCR.render(pdfs.get(p.file),p.n,box,radius,signal,files[p.file]);
  canvas.dataset.fullWidth=sourceWidth;canvas.dataset.fullHeight=sourceHeight;return canvas
 }
});
$('open').disabled=true;
(async()=>{try{
 const saved=$('initialProject');
 if(saved&&location.protocol==='file:'){
  first=false;const buf=Uint8Array.from(atob(saved.textContent.trim()),c=>c.charCodeAt(0));
  await install(await C.unpack(new Blob([buf])));saved.remove();
  if(cur().han)$('hanProof').click();else tell('本机试校样张。第 2 张有跨页续注和注号差异。编辑后请另存项目。')
  }else if(location.hash==='#spread'){
   first=false;await install(await SpreadDemo());openArt(true)
  }else if(location.hash==='#illustration'){
   first=false;await install(await IllustrationDemo());$('illustrate').click()
  }else if(location.hash==='#han'){
  first=false;await install(await HanProof.practice());$('hanProof').click()
 }else{
  await install(await sample());
  const task=new URLSearchParams(location.search).get('start');
  if(task==='read'){
   await go(0,1);
   $('crossRead').click()
  }else if(task==='translate'){
   const field=$('zh');field.focus();field.scrollIntoView({block:'center'});
   tell('自拟练习。可对照原件修改中文译稿，点「保存项目」下载 .fedit。AI 试译需要本机智能版。')
  }
 }
}catch(e){tell('初始材料未载入，仍可打开资料。'+e.message,true)}finally{$('open').disabled=false}})();
})();

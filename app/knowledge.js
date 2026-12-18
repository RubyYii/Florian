// 跨项目书目。这里只构造可检索的摘录，不保存工作稿、PDF 或译文。
(()=>{
'use strict';
// 内置示例经手动核对、另存项目或单独导出后仍是练习材料。
const samples=new Set(D.books.map(b=>b.sha256));
samples.add('d2e70cf47eafa34957289f368ae0ed619a7d5979f3bc721b0c8949d09aeafd9a'); // 十七语种自编练习原件
const practice=b=>samples.has(b?.sha256)||(b?.edition==='自编双栏练习'&&b.category==='自编练习');
const S=ShelfSource,limit=110*1024**2,hash=h=>typeof h==='string'&&/^[a-f0-9]{64}$/.test(h);
const label=s=>s.trim().normalize('NFC'),key=s=>label(s).toLowerCase();
const projectName=s=>failIf(!safe(s,96)||/[\r\n\t]/.test(s),'请填写 1–96 字的项目名。');
const title=(a)=>a.filter(Boolean).join(' · ');
const allowed=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>keys.includes(k));
const validURL=t=>{
 if(!t)return true;
 try{const u=new URL(t);return /^https?:\/\//i.test(t)&&!u.username&&!u.password&&!/\s/.test(t)}catch{return false}
};
function region(r){
 return {uid:r.uid,box:r.box.slice(),line:r.line,kind:r.kind,mark:r.mark,parent:r.parent}
}
function checkRows(rows){
 failIf(!Array.isArray(rows)||!rows.length,'没有可收录的原文或资料卡。内置练习不入库，请先核对自己的原文或保存资料卡。');
 const groups=new Map();
 for(const r of rows){
  failIf(!r||!safe(r.text,60000)||!safe(r.title,320)||!safe(r.loc,2200)||!['01','02','01+02','03','参照'].includes(r.origin),'知识库的摘录或出处有误。');
  if(r.origin==='参照'){KnowledgeAid.validate(r);continue}
  if(r.origin==='03'){
   failIf(!allowed(r,['origin','title','loc','kind','text','url'])||!['手录摘文','整理摘要','读者已核','已对电子文本'].includes(r.kind)||
    !Edition.clean(r.url,2048)||!validURL(r.url),'资料卡的类型或链接有误。');
   continue
  }
  failIf(!allowed(r,['origin','title','loc','kind','text','pdf','printed','sha','id','reading','region'])||
   !hash(r.sha)||samples.has(r.sha)||!hash(r.reading)||typeof r.id!=='string'||!/^[-_a-z0-9]{1,32}#[1-9]\d{0,3}$/i.test(r.id)||!r.id.endsWith('#'+r.pdf)||
   !Number.isInteger(r.pdf)||r.pdf<1||r.pdf>5000||!safe(r.printed,80)||S.uncertain(r.text)||
   r.kind!==(r.region?'已核段':'已核页'),'原文的定位、指纹或标记有误。');
  if(r.region){
   const id=r.sha+r.reading;
   if(!groups.has(id))groups.set(id,[]);
   groups.get(id).push({pdf:r.pdf,printed:r.printed,text:r.text,checked:true,raw:'',region:r.region})
  }
 }
 for(const pages of groups.values())S.validate({key:'K',selection:{type:'segments',total:5000},pages});
}
function builder(){
 const rows=[],seen=new Map();
 async function addBook(b,source,skip=()=>false){
  if(practice(b)||b.sampleReading===true)return;
  const reading=b.reading||await S.fingerprint(b);
  for(const p of b.pages){
   if(!p.checked||skip(p)||S.uncertain(p.text))continue;
   const a=p.region,id=S.id(b,p),k=JSON.stringify([b.sha256,id,p.printed,p.text]);
   if(seen.has(k)){
    const prev=seen.get(k);
    if(prev.origin!==source)prev.origin='01+02';
    continue
   }
   const loc=title([b.edition,b.category,'PDF '+p.pdf,'印页 '+p.printed,a&&title([a.kind,a.line&&'行 '+a.line,a.mark])]);
   const r={origin:source,title:b.title,loc,kind:a?'已核段':'已核页',text:p.text,pdf:p.pdf,printed:p.printed,id,sha:b.sha256,reading};
   if(a)r.region=region(a);
   rows.push(r);seen.set(k,r)
  }
 }
 function cards(list){
  Sources.prepare(list); // 只校验，绝不执行返回的替换操作。
  for(const v of list){
   rows.push({origin:'03',title:v.source,loc:title([v.stage,v.date,v.place,v.weather&&'天气 '+v.weather,v.land&&'地形 '+v.land,v.size&&'人数 '+v.size]),
    kind:v.kind,text:v.text,url:v.url||''})
  }
 }
 return {rows,addBook,cards}
}
async function workbench(d){
 const out=builder(),r=d.reader,s=d.shelf;
 const review=Reader.inspect(r,d.review);
 Shelf.prepare(s);
 const blocked=new Set(ReviewLog.open(review).map(n=>n.page)),held=new Set(s.suspended||[]);
 if(!r.sample)await out.addBook(r.book,'01',p=>blocked.has(p.pdf));
 if(!s.pack)for(const b of s.books){
  const same=!r.sample&&r.book.sha256===b.sha256&&r.book.key===b.key&&!S.segments(b);
  await out.addBook(b,'02',p=>{
   if(held.has(S.id(b,p)))return true;
   if(!same)return false;
   const a=r.book.pages[p.pdf-1];
   return !a?.checked||blocked.has(p.pdf)||a.text!==p.text||a.printed!==p.printed
  })
 }
 out.cards(d.sources||[]);
 return out.rows
}
async function current(){
 Shelf.observe();
 const rows=await workbench({reader:Reader.snapshot(),review:Reader.review(),shelf:Shelf.snapshot(),sources:Sources.snapshot()});
 return project(rows,'当前工坊')
}
async function project(rows,format,name=''){
 checkRows(rows);
 const serialized=JSON.stringify(rows);
 failIf(new Blob([serialized]).size>limit-2048,'单个项目的摘录超过 110 MiB，请拆分后收录。');
 return {rows,format,name,stamp:await digest(new TextEncoder().encode(serialized))}
}
async function checkedStudies(d){
 failIf(!Array.isArray(d.cases)||d.cases.length>500||await seal(d.cases)!==d.sha256,'03 工作稿校验未通过。');
 const rows=[];
 for(const c of d.cases){
  failIf(!safe(c?.name,120)||!Array.isArray(c.sources),'03 的战役资料不全。');
  for(const s of c.sources){
   if(s.review==='待核')continue;
   failIf(!['读者已核','已对电子文本'].includes(s.review)||!safe(s.title,320)||!safe(s.edition,550)||!safe(s.loc,550)||!safe(s.scope,350)||
    !safe(s.raw,40000)||!safe(s.quote,1500)||!s.raw.includes(s.quote)||S.uncertain(s.raw)||/〔缺|\[缺字|\[待补/.test(s.raw),'03 的核对状态或短引与原文不符。');
   rows.push({origin:'03',title:s.title,loc:title([c.name,s.edition,s.loc,s.scope]),kind:s.review,text:s.raw,url:s.url||''})
  }
 }
 return rows
}
async function fromFile(file){
 const name=file.name.replace(/\.(?:florian|fedit|json|tsv)$/i,'').slice(0,96);
 let rows,format;
 if(/\.tsv$/i.test(file.name)){
  failIf(file.size>32*1024**2,'参照表超过 32 MiB，请分开收录。');
  rows=KnowledgeAid.parseTable(await file.text());format='参照表'
 }else if(/\.florian$/i.test(file.name)){
  const {d,map}=await ProjectArchive.inspect(file);
  const doc=await Reader.pdfData(await map.get(d.reader.book.sha256).arrayBuffer());
  try{failIf(doc.numPages!==d.reader.book.pages.length,'01 原件页数与项目不一致。')}finally{await doc.destroy()}
  rows=await workbench(d);format='工坊项目'
 }else if(/\.fedit$/i.test(file.name)){
  failIf(file.size>271*1024**2,'分段项目文件过大。');
  const {b,files}=await Edition.unpack(file),{book}=S.fromEdition(b),out=builder();
  book.reading=await S.fingerprint(book);await S.verify(book,files[0]);
  await out.addBook(book,'01');rows=out.rows;format='分段校译'
 }else if(/\.json$/i.test(file.name)){
  const data=await jsonFile(file),out=builder();
  if(data?.kind==='florian-concordance-v1'){
   failIf(!Array.isArray(data.rows)||!data.rows.length,'参照表没有条目。');
   rows=data.rows.map(KnowledgeAid.validate);format='参照表'
  }else if(data?.kind==='sources-v1'){
   failIf(!Array.isArray(data.rows)||data.seal!==await seal(data.rows),'资料卡校验未通过。');
   out.cards(data.rows);rows=out.rows;format='资料卡'
  }else if(data?.kind==='evidence-v1'){
   failIf(!Array.isArray(data.items)||data.seal!==await seal(data.items),'书架原文导出文件校验未通过。');
   const ids=new Set();
   rows=data.items.filter(v=>!practice(v)).map(v=>{
    failIf(!v||!safe(v.edition,280)||!safe(v.category,100)||ids.has(v.id),'书架出处不全或编号重复。');
    ids.add(v.id);
    const a=v.region,loc=title([v.edition,v.category,'PDF '+v.pdf,'印页 '+v.printed,a&&title([a.kind,a.line&&'行 '+a.line,a.mark])]);
    return {origin:'02',title:v.title,loc,kind:a?'已核段':'已核页',text:v.text,pdf:v.pdf,printed:v.printed,
     id:v.id,sha:v.sha256,reading:v.reading||data.seal,...(a?{region:region(a)}:{})}
   });
   format='书架导出'
  }else if(data?.kind==='checked-v1'){
   checkBook(data.book,true);
   failIf(data.seal!==await seal(data.book),'核对稿校验未通过。');
   await out.addBook(data.book,'01');rows=out.rows;format='核对稿'
  }else if(data?.format==='florian-readings-v1'){
   rows=await checkedStudies(data);format='战役空间对读'
  }else if(data?.kind==='florian-library-v1'){
   failIf(!Array.isArray(data.projects)||!data.projects.length||data.seal!==await seal(data.projects),'知识库备份校验未通过。');
   const items=[];
   for(const item of data.projects){
    projectName(item.name);
    items.push(await project(item.rows,'备份恢复',item.name))
   }
   return items
  }else throw Error('不支持此 JSON。可用核对稿、书架导出、资料卡、03 对读工作稿或跨项目库备份。')
 }else throw Error('请选择 .florian、.fedit、参照表 TSV 或支持的 JSON。');
 return [await project(rows,format,name)]
}
const {tx,list}=KnowledgeStore;
function plan(existing,items){
 const names=new Set(),at=Date.now();
 return items.map(item=>{
  projectName(item.name);
  const k=key(item.name),previous=existing.find(p=>p.key===k);
  failIf(names.has(k),'本批项目名重复，请分别命名。');names.add(k);
  const next={...item,name:label(item.name),key:k,time:at,version:crypto.randomUUID()};
  return {key:k,was:previous?.version,next,previous,count:next.rows.length,
   action:!previous?'新增':previous.stamp===item.stamp?'无变化':'替换'}
 })
}
async function commit(plan){
 return tx('readwrite',(s,done,attempt)=>{
  for(const change of plan){
   const r=s.get(change.key);
   r.onsuccess=()=>attempt(()=>{
    failIf(r.result?.version!==change.was,'另一个窗口已更新项目，请刷新后重新预览。');
    if(change.action==='无变化')return;
    if(change.next)s.put(change.next);else s.delete(change.key)
   })
  }
  done(plan.filter(c=>c.action!=='无变化').length)
 }).then(count=>{if(count)KnowledgeStore.notify();return count})
}
const remove=project=>commit([{key:project.key,was:project.version}]);
// 只向旁证集追加。不把同名的原文项目当作外部资料集替换。
async function appendReference(name,row){
 projectName(name);
 failIf(row?.origin!=='参照'||row.kind!=='待核旁证','只可追加待核旁证。');
 KnowledgeAid.validate(row);
 const existing=await list(),prior=existing.find(p=>p.key===key(name)),rows=prior?.rows||[];
 failIf(rows.some(r=>r.origin!=='参照'||r.kind!=='待核旁证'),'已有同名项目包含其他类型的材料。请换个项目名。');
 if(rows.some(r=>['url','title','loc','text'].every(k=>r[k]===row[k])))return false;
 const item=await project([...rows,row],'外部资料',name);
 return !!await commit(plan(existing,[item]))
}
async function backup(list){
 const projects=list.map(({name,rows})=>({name,rows}));
 const data={kind:'florian-library-v1',projects,seal:await seal(projects)};
 failIf(new Blob([JSON.stringify(data)]).size>limit,'备份大于 110 MiB，请按项目分别备份。');
 return JSON.stringify(data)
}
function pairs(rows){
 const groups=new Map(),joined=[];
 for(const r of rows)if(r.region){
  const id=r.sha+r.reading;
  if(!groups.has(id))groups.set(id,[]);
  groups.get(id).push(r)
 }
 for(const pages of groups.values()){
  for(const [i,j]of S.joins({pages,selection:{type:'segments'}}))joined.push([pages[i],pages[j]])
 }
 return joined
}
function description(r){
 return title([r.origin,r.kind,r.title,r.loc,r.sense,r.aliases,r.variants,r.cues,r.zh,r.id,r.reading&&'校读稿 '+r.reading.slice(0,12)])
}
function search(list,scope,type,q,mode){
 q=q.trim();const find=SourceSearch.query(q,mode),meta=SourceSearch.compile(q,mode),all=[];
 for(const p of list){
  if(scope&&scope!==p.key)continue;
  const rows=p.rows.filter(r=>!type||(type==='docs'?!['03','参照'].includes(r.origin):type==='cards'?r.origin==='03':type==='待核'?r.kind==='待核旁证':r.origin.split('+').includes(type)));
  for(const r of rows){
   const hit=q?find({id:r.id,printed:r.printed||'',text:r.text}):{};
   if(hit||(!/^(?:印页\s*)?(?:\d+|[ivxlcdm]+)$/i.test(q)&&meta(description(r))))all.push({p,r,hit:hit||{why:'出处'}})
  }
  if(q&&mode!=='exact')for(const [r,end]of pairs(rows)){
   const across=SourceSearch.across(q,mode,r.text,end.text);
   if(across)all.push({p,r,hit:across[0],end,tail:across[1]})
  }
 }
 return all
}
window.Knowledge=Object.freeze({current,fromFile,description,list,plan,commit,remove,backup,search,appendReference});
})();

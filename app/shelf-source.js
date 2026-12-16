// 每条证据沿用原 PDF 页号。分段不相互拼接，全文与选段分开核验。
((root)=>{
'use strict';
const uncertain=t=>/〔(?:拟补|推读)|⟦|⟧/u.test(t);
const segments=b=>b.selection?.type==='segments';
const id=(b,p)=>b.key+(p.region?'_'+p.region.uid:'')+'#'+p.pdf;
function validate(b){
 const c=b.selection,part=segments(b),ids=new Map();
 failIf(!c||Object.keys(c).some(k=>!['type','total'].includes(k))||!['pages','segments'].includes(c.type)||!Number.isInteger(c.total)||c.total<1||c.total>(part?5000:500)||!Array.isArray(b.pages)||!b.pages.length||b.pages.length>(part?5000:c.total),'已核范围的页数或段数无效。');
 let prev=0;
 for(const p of b.pages){
  failIf(!p||!Number.isInteger(p.pdf)||p.pdf<1||p.pdf>c.total||p.pdf<prev||(!part&&p.pdf===prev)||p.checked!==true||p.raw!==''||!safe(p.text,part?60000:30000)||!safe(p.printed,part?80:40)||uncertain(p.text)||Object.keys(p).some(k=>!['pdf','printed','text','checked','raw','region'].includes(k)),'已核原文页序、内容或核验状态异常。');
  prev=p.pdf;
  if(!part){failIf('region' in p,'页级核对稿包含未知分段。');continue}
  const a=p.region;
  failIf(!a||Object.keys(a).some(k=>!['uid','box','line','kind','mark','parent'].includes(k))||!/^u[a-f0-9]{1,17}$/.test(a.uid)||ids.has(a.uid)||b.key.length+a.uid.length+1>32||
   !['正文','原注','续注','异文','页眉'].includes(a.kind)||!Edition.clean(a.line,45)||!Edition.clean(a.mark,80)||!Edition.clean(a.parent,32)||
   !Array.isArray(a.box)||a.box.length!==4||a.box.some(v=>!Number.isFinite(v)||v<0||v>1)||a.box[2]<=0||a.box[3]<=0||a.box[0]+a.box[2]>1.00001||a.box[1]+a.box[3]>1.00001,'已核段的编号、位置或类别无效。');
  ids.set(a.uid,a);
 }
 for(const a of ids.values()){
  if(!Edition.needsParent(a)){failIf(!!a.parent,'正文不应挂接到其他段。');continue}
  failIf(!a.mark.trim()||a.parent!=='outside'&&ids.get(a.parent)?.kind!==(a.kind==='续注'?'原注':'正文'),'注释缺少已核的关联段。');
 }
}
function pages(b,notes){
 const blocked=new Set(notes.map(r=>r.page));
 const rows=b.pages.filter(p=>p.checked&&!blocked.has(p.pdf)).map(({pdf,printed,text})=>({pdf,printed,text,checked:true,raw:''}));
 failIf(!rows.length,'还没有可入架的已核页。');
 const {key,title,edition,category,filename,sha256}=b;
 return {key,title,edition,category,filename,sha256,selection:{type:'pages',total:b.pages.length},pages:rows};
}
function fromEdition(b){
 const f=b.files[0];
 failIf(b.files.length!==1||f.type!=='pdf'||f.size>150*1024**2,'分段入架支持单份 150 MiB 以内的 PDF 校译项目。');
 failIf(!b.pages.every((p,i)=>p.file===0&&p.n===i+1),'校译项目的 PDF 页序不连续。');
 const all=Edition.all(b),byId=new Map(all.map(({u})=>[u.id,u]));
 // v15 的第二层可能含推读。无独立忠实稿的旧项目不能用推读代替原字。
 const original=u=>u.witness??u.text;
 const ready=u=>!!u&&u.checked&&u.kind!=='空白'&&!u.text.includes('〔拟补')&&!uncertain(original(u))&&(!u.parent||u.parent==='outside'||ready(byId.get(u.parent)));
 const included=all.filter(({u})=>ready(u));
 failIf(!included.length,'没有可入架的已核段。请核过原文，注释还须核过所关联的正文。');
 const rows=included.map(({p,u})=>({pdf:p.n,printed:p.label,raw:'',text:original(u),checked:true,
   region:{uid:u.id,box:u.box.slice(),line:u.line,kind:u.kind,mark:u.mark,parent:u.parent}}));
 const book={key:'E-'+f.sha.slice(0,10),title:b.title,edition:b.edition.trim()||'版本待核',filename:f.name,sha256:f.sha,
  category:'分段校译 · 已核原文',selection:{type:'segments',total:b.pages.length},pages:rows};
 checkBook(book,true,true);
 return {book,skipped:all.length-rows.length};
}
const fingerprint=b=>seal([b.sha256,b.key,b.title,b.edition,b.category,b.selection||null,b.pages.map(p=>[p.pdf,p.printed,p.text,p.region||null])]);
async function verify(b,file){
 if(b.selection||b.reading)failIf(b.reading!==await fingerprint(b),'书架核对稿指纹不符，请重新导入。');
 if(!b.selection)return;
 const pdf=await Reader.pdfData(await file.arrayBuffer());
 try{failIf(pdf.numPages!==b.selection.total,'已核范围与原 PDF 页数不符。')}
 finally{await pdf.destroy()}
}
function joins(b){
 if(!segments(b))return [];
 const chains=new Map(),pairs=[];
 for(const [i,p] of b.pages.entries())if(p.region.kind==='原注')chains.set(p.region.uid,{head:i,rows:[i]});
 for(const [i,p] of b.pages.entries())if(p.region.kind==='续注')chains.get(p.region.parent)?.rows.push(i);
 for(const {head,rows} of chains.values()){
  const note=b.pages[head];
  if(rows.length<2||new Set(rows.map(i=>b.pages[i].pdf)).size!==rows.length)continue;
  for(let k=1;k<rows.length;k++){
   const a=rows[k-1],c=rows[k],next=b.pages[c];
   if(b.pages[a].pdf+1!==next.pdf||Edition.compareMarks(note.region.mark,next.region.mark)==='异号')break;
   pairs.push([a,c])
  }
 }
 return pairs
}
function describe(b){
 return b.selection?(segments(b)?b.pages.length+' 段 · 来自 '+new Set(b.pages.map(p=>p.pdf)).size+' / '+b.selection.total+' 页':b.pages.length+' / '+b.selection.total+' 页'):b.pages.length+' 页';
}
root.ShelfSource=Object.freeze({uncertain,pages,validate,fromEdition,id,segments,joins,fingerprint,verify,describe});
})(globalThis);

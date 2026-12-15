'use strict';
const Core=(()=>{
 const cap=32*1024*1024, copy=v=>structuredClone(v), id=()=>crypto.randomUUID(), unique=a=>Array.from(new Set(a));
 const requireOk=(v,s)=>{if(!v)throw Error(s)};
 const text=(x,n=2400,opt=false)=>typeof x==='string'&&x.length<=n&&(opt||x.trim())&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u202a-\u202e\u2066-\u2069]/.test(x);
 const safeUrl=s=>{if(!s)return true;try{const u=new URL(s);return /^https?:\/\//i.test(s)&&['https:','http:'].includes(u.protocol)&&!u.username&&!u.password&&!/\s/.test(s)}catch{return false}};
 const seal=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(data)))),c=>c.toString(16).padStart(2,'0')).join('');
 const uniqueIds=a=>a.every(x=>x&&typeof x.id==='string'&&/^[A-Za-z0-9_-]{1,88}$/.test(x.id))&&unique(a.map(x=>x.id)).length===a.length;
 const checkFields=(o,keys,optional={})=>{
  requireOk(o&&typeof o==='object'&&!Array.isArray(o),'记录须为对象。');
  for(const [k,n] of Object.entries({...keys,...optional}))requireOk(text(o[k],n,k in optional),'字段缺失、过长或含控制字符（'+k+'）。');
 };
 const fresh=(name,period='')=>({id:id(),name,period,sources:[],issues:[]});
 const question=(title,tag='待考')=>({id:id(),title,tag,links:[],judgment:null,memo:'',assumption:null});
 const ref=()=>({id:id(),title:'',edition:'',url:'',type:'原文摘录',family:'',loc:'',quote:'',raw:'',scope:'',review:'待核',memo:'',origin:'手动录入',prior:''});
 function checkRef(s){
  checkFields(s,{title:320,type:80,origin:1200,review:20},{edition:550,url:2048,family:220,loc:550,quote:1500,raw:40000,scope:350,memo:2400,prior:40000});
  requireOk(safeUrl(s.url),'出处链接只接受完整的 http 或 https 地址。');
  if(s.importHash!==undefined)requireOk(typeof s.importHash==='string'&&/^[0-9a-f]{64}$/.test(s.importHash),'原始导入行的校验值无效。');
  requireOk(['已对电子文本','读者已核','待核'].includes(s.review),'核对标记无效。');
  requireOk(!s.quote||s.raw.includes(s.quote),'短引必须逐字出现在该条原文片段中。');
  if(s.review!=='待核'){
   requireOk(s.loc.trim()&&s.edition.trim()&&s.scope.trim()&&s.quote.trim()&&s.raw.trim(),'对过原文后，请填写版本、位置、对象或范围、原文及短引。');
   requireOk(!/〔拟补|〔缺|\[待补|\[缺字/.test(s.raw),'片段含拟补或缺字，暂留待核。');
  }
 }
 function validate(cases){
  requireOk(Array.isArray(cases)&&cases.length>=1&&cases.length<=500&&uniqueIds(cases),'战役列表无效、编号重复或超过 500 项。');
  requireOk(unique(cases.map(c=>c.name)).length===cases.length,'同名战役请加版本区分。');let count=0;
  for(const c of cases){
   checkFields(c,{name:120},{period:220});
   requireOk(Array.isArray(c.sources)&&Array.isArray(c.issues)&&uniqueIds(c.sources)&&uniqueIds(c.issues),'材料或问题编号无效。');
   count+=c.sources.length+c.issues.length;requireOk(count<=30000,'资料和问题合计超过 30,000 条，请分库存放。');
   const idx=new Set(c.sources.map(s=>s.id));c.sources.forEach(checkRef);
   for(const q of c.issues){
    checkFields(q,{title:240,tag:40},{memo:2400});
    requireOk(Array.isArray(q.links)&&q.links.length<=200&&unique(q.links.map(r=>r.sid)).length===q.links.length,'材料关联重复或超过 200 条。');
    for(const r of q.links){
     requireOk(idx.has(r.sid),'问题引用的材料不存在。');checkFields(r,{role:32},{note:1000});
    }
    if(q.judgment!==null){
     checkFields(q.judgment,{summary:2400,limit:2400,need:1800,by:50,stamp:64});
     requireOk(/^[\da-f]{64}$/.test(q.judgment.stamp),'判读绑定无效。');
    }
    if(q.assumption!==null)checkFields(q.assumption,{condition:1800},{effect:2400,unknown:1800});
   }
  }
  return cases
 }
 const linked=(c,q)=>{const byId=new Map(c.sources.map(s=>[s.id,s]));return q.links.map(r=>({...r,s:byId.get(r.sid)}))};
 // 备注保留独立身份。改动原文、版本、定位、用户解释或主张都会使旧判断暂停。
 const payload=(c,q)=>{
  const j=q.judgment;
  return [c.name,c.period,q.title,q.tag,j.summary,j.limit,j.need,j.by,linked(c,q).map(({s,role,note})=>[s.id,s.title,s.edition,s.url,s.type,s.family,s.loc,s.raw,s.quote,s.scope,s.review,s.origin,s.prior,role,note])];
 };
 const stamp=(c,q)=>seal(payload(c,q));
 const validCites=q=>{
  const hits=Array.from(q.judgment.summary.matchAll(/〔(\d+)〕/g),m=>Number(m[1]));
  return hits.length>0&&hits.every(x=>x>=1&&x<=q.links.length)&&!q.judgment.summary.replace(/〔\d+〕/g,'').match(/[〔〕]/)
 };
 async function state(c,q){
  const rows=linked(c,q),pending=rows.filter(r=>r.s.review==='待核').length;
  if(!rows.length)return {ok:false,rows,label:'缺材料',reason:'尚未关联可核对的材料。'};
  if(pending)return {ok:false,rows,label:'待核原文',reason:'有 '+pending+' 条关联材料未核。请先逐条核对，或解除与本题无关的关联。'};
  if(!q.judgment)return {ok:false,rows,label:'待判读',reason:'原文已经列出。请分清材料记述的对象与范围，再记录你的判断。'};
  if(!validCites(q)||await stamp(c,q)!==q.judgment.stamp)return {ok:false,rows,label:'待重审',reason:'依据或说明发生变化，原判读已收起。请对照新材料后再确认。'};
  return {ok:true,rows,label:q.judgment.by,reason:''}
 }
 async function sign(c,q){
  requireOk(q.links.length&&linked(c,q).every(r=>r.s.review!=='待核'),'请先关联原文，逐条核对再保存判读。');
  requireOk(validCites(q),'请在判读中插入对应的引文编号，并移除超出范围的编号。');q.judgment.stamp=await stamp(c,q)
 }
 const pack=async cases=>{validate(cases);const obj={format:'florian-readings-v1',cases,sha256:await seal(cases)};
  requireOk(new Blob([JSON.stringify(obj)]).size<=cap,'工作稿超过 32 MiB，请分战役保存。');return obj};
 const unpack=async d=>{requireOk(d?.format==='florian-readings-v1'&&d.sha256===await seal(d.cases),'工作稿格式或校验不符，已保留当前内容。');return validate(d.cases)};
 const clean=s=>String(s??'').replace(/^\uFEFF/,'').trim();
 const flat=s=>s.trim().toLocaleLowerCase().replace(/\s+/g,' ');
 // 文件行不含读者选出的短引。补录或改正其余字段时只留原行指纹，避免旧表冲掉复核。
 const inputKey=s=>JSON.stringify([s.title,s.edition,s.loc,s.url,s.raw,s.prior,s.type,s.scope,s.origin,s.family]);
 const key=s=>JSON.stringify([inputKey(s),s.quote]);
 async function rememberImport(s,t){
  if(!s.importHash&&/^(讲解稿索引|批量导入|checked-v1|evidence-v1|整理摘要 · 场景标签|手录摘文 · 场景标签)/.test(s.origin)&&inputKey(s)!==inputKey(t))t.importHash=await seal(inputKey(s))
 }
 const grouped=rows=>{
  const tags=new Map();
  rows.forEach(({s},i)=>{
   for(const v of [s.url?(/\.pdf(#|$)/i.test(s.url)?'同一份 PDF|':'同一网页|')+s.url.split('#')[0]:'',s.family?'同一来源组|'+s.family:'',s.edition?'同一版本标记|'+s.title+' · '+s.edition:'']){
    if(!v)continue;if(!tags.has(v))tags.set(v,[]);tags.get(v).push(i+1)
   }
  });
  const used=new Set(),out=[];
  for(const [k,ns] of tags){if(ns.length>1&&!used.has(ns.join())){used.add(ns.join());out.push({label:k.split('|')[0],name:k.slice(k.indexOf('|')+1),ns})}}
  return out
 };
 const header='战役\t问题\t来源\t版本\t定位\t对象与范围\t原文片段\t网址\t来源组';
 function batch(raw){
  const lines=String(raw).replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n');
  requireOk(lines.shift()===header,'请保留 TSV 模板首行的 9 个列名，使用制表符分隔。');
  const out=[];
  lines.forEach((s,i)=>{
   if(!s.trim())return;
   const cols=s.split('\t').map(clean);
   requireOk(cols.length===9&&cols[0]&&cols[1]&&cols[2]&&cols[6],'第 '+(i+2)+' 行需要 9 列，至少填写战役、问题、来源和原文片段。');
   const [battle,topic,title,edition,loc,scope,raw,url,family]=cols;
   out.push({battle,topic,s:{...ref(),title,edition,loc,scope,raw,url,family,origin:'批量导入 · 未核原件'}})
  });
  requireOk(out.length,'表内没有资料行。');return out
 }
 async function legacy(d,battle){
  const rows=[],add=s=>rows.push({battle,topic:'',s:{...ref(),...s}});
  if(d?.kind==='sources-v1'){
   requireOk(Array.isArray(d.rows)&&d.rows.length<=200&&await seal(d.rows)===d.seal,'资料卡校验失败或数量超限。');
   for(const r of d.rows){
    checkFields(r,{source:320,text:35000,kind:25,stage:210},{date:150,place:350,url:2048,weather:500,land:1000,size:500});
    requireOk(['手录摘文','整理摘要'].includes(r.kind),'无法识别的旧卡类型。');
    const where=[r.stage,r.date,r.place].filter(Boolean).join(' · ');
    add({title:r.source,edition:'工坊资料卡 · 版本待核',url:r.url,prior:[r.text,r.weather,r.land,r.size].filter(Boolean).join('\n'),origin:r.kind+' · 场景标签（待核） '+where,raw:'',type:'资料卡线索'})
   }
  }else if(d?.kind==='evidence-v1'||d?.kind==='checked-v1'){
   const b=d.book,checked=d.kind==='checked-v1',data=checked?b:d.items;
   requireOk(data&&await seal(data)===d.seal,'来源文件校验失败。');
   const items=checked?b.pages.map(r=>{requireOk(r.checked===true,'含未核页面。');return {...r,id:b.key+'#'+r.pdf,title:b.title,edition:b.edition,sha256:b.sha256}}):data;
   requireOk(Array.isArray(items)&&items.length<=10000,'缺页或页数超限。');
   const ids=new Set();
   for(const r of items){
    checkFields(r,{title:320,edition:240,printed:100,text:40000,id:95,sha256:64});
    requireOk(/^[0-9a-f]{64}$/.test(r.sha256)&&Number.isInteger(r.pdf)&&r.pdf>0&&r.id.endsWith('#'+r.pdf)&&!ids.has(r.id),'页码或原件指纹有误。');
    ids.add(r.id);
    add({title:r.title,edition:r.edition,loc:r.id+' · PDF 第 '+r.pdf+' 页 · 印页 '+r.printed,type:'转写页',origin:d.kind+' · 仅核对文件校验值，未载入 PDF',family:'PDF '+r.sha256,raw:r.text})
   }
  }else throw Error('支持工坊资料卡、书架证据、核对稿、TSV 或本工具工作稿。请勿载入含个人原件的 .florian 文件。');
  requireOk(rows.length,'资料文件为空。');return rows
 }
 async function merge(cases,rows){
  const next=copy(cases),index=new Map(),memo=new Map(),held=[];
  let added=0,skipped=0,links=0,topics=0;
  for(const c of next)index.set(c.name,c);
  for(const x of rows){
   if(!index.has(x.battle)){const c=fresh(x.battle);next.push(c);index.set(c.name,c)}
   const c=index.get(x.battle);let m=memo.get(c);
   if(!m){
    m={keys:new Map(),previous:new Set(),qs:new Map(c.issues.map(q=>[q.title,q]))};memo.set(c,m);
    for(const s of c.sources){
     const k=inputKey(s);m.keys.set(k,m.keys.has(k)?null:s);
     if(s.importHash)m.previous.add(s.importHash)
    }
   }
   const k=inputKey(x.s);let s=m.keys.get(k);
   if(s===null||(!s&&m.previous.size&&m.previous.has(await seal(k)))){
    held.push([x.battle,x.topic,x.s.title,x.s.loc,s===null?'已有多个短引':'本地已修订'].filter(Boolean).join(' · '));continue
   }
   if(!s){s=x.s;m.keys.set(k,s);c.sources.push(s);added++}else skipped++;
   if(x.topic){
    if(!m.qs.has(x.topic)){const q=question(x.topic);m.qs.set(x.topic,q);c.issues.push(q);topics++}
    const q=m.qs.get(x.topic);
    if(!q.links.some(r=>r.sid===s.id)){q.links.push({sid:s.id,role:'待辨',note:''});links++}
   }
  }
  requireOk(unique(next.map(c=>c.name)).length===next.length,'同名战役无法区分，请换一个名称。');
  return {next:validate(next),added,skipped,links,topics,held,first:next.findIndex(c=>c.name===rows[0].battle)}
 }
 return {validate,state,stamp,sign,pack,unpack,copy,id,fresh,question,ref,checkRef,checkFields,seal,requireOk,unique,grouped,linked,header,batch,legacy,merge,cap,key,rememberImport}
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Core;

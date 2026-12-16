// 复核属于当前书的校读过程。随项目保存，不加入已核证据或其他书。
(()=>{
'use strict';
const validPage=(i,n)=>Number.isInteger(i)&&i>0&&i<=n;
const list=(v,limit,ok)=>Array.isArray(v)&&v.length<=limit&&v.every(ok);
const str=(v,m)=>typeof v==='string'&&v.length<=m;
const box=(b,w,h)=>Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[0]>=0&&b[1]>=0&&b[2]<=w&&b[3]<=h&&b[2]>b[0]&&b[3]>b[1];
const codes=new Set(Object.keys(ScriptProof.names));
function fresh(hash){return {version:1,hash,seq:0,scans:{},notes:[],learned:[],terms:[],stale:{},undo:[],queue:{}}}
function validScan(s){
 if(!s||!validPage(s.width,1800)||!validPage(s.height,1800)||!validPage(s.serial,1e9))return false;
 const {layout,top,mid,ink,radius}=s.settings||{};
 if(radius!==undefined&&(![0,1,2].includes(radius)||!ink||ink.level!=='off'))return false;
 if(!['columns','head','left','right','auto'].includes(layout)||!Number.isFinite(top)||!Number.isFinite(mid)||top<0||top>60||mid<20||mid>80)return false;
 if(ink){
  const a=ink.region;
  if(!['off','light','normal','strong'].includes(ink.level)||!box(a,1000,1000)||!a.every(Number.isInteger)||!!ink.cropped!==a.some((v,i)=>v!==InkCore.full[i]))return false;
 }
 if(!list(s.m,2,m=>m&&codes.has(m.code)&&str(m.text,30000)&&(m.noteHints==null||InlineNotes.validHints(m))&&
   (m.byChar==null||m.byChar===true&&ScriptProof.east(m.code))&&
   list(m.b,11000,b=>b===null||box(b,s.width,s.height))&&m.b.length===ScriptProof.units(m.text,!!m.byChar).length&&
   (m.q==null||list(m.q,11000,q=>q===null||Number.isFinite(q)&&q>=0&&q<=100)&&m.q.length===m.b.length)&&
   (m.shared==null||list(m.shared,11000,i=>Number.isInteger(i)&&i>=0&&i<m.b.length))))return false;
 if(s.m.length===1)return true;
 if(s.m.length!==2||!ScriptProof.match(s.m[0].code,s.m[1].code))return false;
 const [x,y]=s.m.map(m=>m.b.length);
 return x+y<=11000&&x*y<=7500000&&s.m.every(m=>!!m.byChar===ScriptProof.east(m.code))
}
function prepare(data,book){
 if(data==null)return fresh(book.sha256);
 const n=book.pages.length,p=i=>validPage(i,n),map=(v,test)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.entries(v).every(([k,x])=>String(+k)===k&&p(+k)&&test(x));
 const pair=r=>r&&safe(r.from,90)&&safe(r.to,90);
 failIf(data.version!==1||data.hash!==book.sha256||!Number.isInteger(data.seq)||data.seq<0||data.seq>1e9||
  !map(data.scans,x=>validScan(x)&&x.serial<=data.seq)||!map(data.stale,v=>safe(v,160))||
  !list(data.notes,100000,r=>r&&p(r.page)&&safe(r.id,80)&&str(r.a,160)&&str(r.b,160)&&str(r.context,220)&&safe(r.decision,110)&&(r.replacement==null||str(r.replacement,90))&&(r.editKey==null||Number.isInteger(r.editKey))&&(!r.box||box(r.box,1800,1800)))||
  !list(data.learned,30000,r=>pair(r)&&p(r.page)&&Number.isInteger(r.key))||!list(data.terms,200,r=>pair(r)&&safe(r.kind,10))||
  !list(data.undo,80,r=>r&&p(r.page)&&str(r.text,30000)&&(r.noteHints==null||InlineNotes.validHints(r))&&str(r.after,30000)&&(!r.ocrSource||safe(r.ocrSource))&&list(r.corrections,1500,v=>safe(v,700))&&Number.isInteger(r.key))||
  !BookQueue.validate(data.queue,n),'校读复核数据与本书不符，未替换当前项目。');
 const seen=new Set();
 for(const r of data.notes){
  failIf(seen.has(r.id)||!r.id.startsWith(r.page+'.'),'存疑条目编号异常。');seen.add(r.id);
  if(r.decision==='存疑')failIf(book.pages[r.page-1].checked,'存疑页不能同时标记已核。')
 }
 return data
}
function pack(state,n,out,settings,c){
 const m=out.map(item=>{
  const {code,text,noteHints}=item,byChar=ScriptProof.east(code),tokens=ScriptProof.tokens({...item,byChar});
  const b=tokens.map(t=>box(t.box,c.width,c.height)?t.box.slice():null);
  const q=tokens.map(t=>t.score),shared=tokens.flatMap((t,i)=>t.sharedBox?[i]:[]);
  return {code,text,b,...(byChar?{byChar:true}:{}),...(q.some(Number.isFinite)?{q}:{}),...(shared.length?{shared}:{}),...(noteHints?.length?{noteHints:clone(noteHints)}:{})}
 });
 const s={serial:state.seq+1,settings:clone(settings),width:c.width,height:c.height,m};
 failIf(!validScan(s)||!m.some(r=>r.text.trim()),'识别结果为空或无法安全定位，请缩小范围后重试。');
 const old=state.scans[n];
 if(old&&JSON.stringify(old.m)===JSON.stringify(m)&&JSON.stringify(old.settings)===JSON.stringify(s.settings))return old;
 state.seq++;state.scans[n]=s;
 return s
}
function unpack(s){
 return s.m.map(({code,text,b,q,shared,noteHints,byChar=false})=>{
  const pieces=ScriptProof.units(text,byChar),multi=new Set(shared);
  const words=pieces.flatMap((unit,i)=>b[i]?[{...unit,box:b[i],score:q?.[i]??null,sharedBox:multi.has(i)}]:[]);
  return {code,text,words,byChar,...(noteHints?.length?{noteHints:clone(noteHints)}:{})}
 })
}
function learn(state,page,key,from,to){
 if(!safe(from,90)||!safe(to,90)||from===to||/[\s〔〕]/u.test(from+to))return;
 state.learned.push({page,key,from,to});if(state.learned.length>30000)state.learned.shift()
}
function checkpoint(state,p,before,after,kind,example){
 if(!before||before.text===after&&before.ocrSource===p.ocrSource)return;
 const key=++state.seq;
 const r={page:p.pdf,key,text:before.text,after,ocrSource:before.ocrSource||null,corrections:(before.corrections||[]).slice(),kind};
 if(before.noteHints?.length)r.noteHints=clone(before.noteHints);
 const h=state.undo;
 if(kind==='键入'&&h.at(-1)?.kind===kind&&h.at(-1).page===p.pdf&&h.at(-1).after===r.text&&Date.now()-h.at(-1).time<950){
  h.at(-1).after=after;h.at(-1).time=Date.now()
 }else h.push({...r,time:Date.now()});
 if(h.length>80)h.shift();
 let budget=2500000;
 for(let j=h.length-1;j>=0;j--){
  const v=h[j];budget-=v.text.length+v.after.length+(v.ocrSource||'').length+v.corrections.reduce((n,s)=>n+s.length,0);
  if(budget<0&&j<h.length-1){h.splice(0,j+1);break}
 }
 if(example)learn(state,p.pdf,key,...example)
}
function proofRows(data,page){return data.notes.filter(n=>n.page===page)}
function open(data,page){return data.notes.filter(n=>n.decision==='存疑'&&(page==null||n.page===page))}
function note(state,p,row){
 const old=state.notes.find(n=>n.id===row.id);
 if(old)Object.assign(old,row);
 else {failIf(state.notes.length>=100000,'复核记录已满，请导出并分册。');state.notes.push({...row,page:p.pdf})}
 if(row.decision==='存疑')p.checked=false
}
function issueText(data,n){
 return open(data,n).map(r=>'〔存疑〕'+[r.a,r.b].filter(Boolean).join(' / ')+'　'+r.context)
}
window.ReviewLog={fresh,prepare,pack,unpack,checkpoint,note,open,proofRows,issueText};
})();

// 仅在用户选择开启后写入。三个入口各自保存记录，文件按 SHA-256 共用。
// 暂存区与知识库用不同数据库，清理恢复点不会清空正在使用的书目。
((g)=>{
'use strict';
const node=(tag,text)=>{const v=document.createElement(tag);if(text!=null)v.textContent=text;return v};
const dbName='florian-recovery-1',stores=['versions','records','originals'];
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
const newID=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('');
async function withStore(mode,op){
 const db=await new Promise((resolve,reject)=>{
  const q=indexedDB.open(dbName,1);
  q.onupgradeneeded=()=>{for(const t of stores)q.result.createObjectStore(t)};
  q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)
 });
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction(stores,mode),args=stores.map(t=>tx.objectStore(t));
  let result,reason;
  tx.oncomplete=()=>resolve(result);
  tx.onabort=()=>reject(reason||tx.error||Error('备份未写入。'));
  const run=f=>{try{f()}catch(e){reason=e;tx.abort()}};
  const request=args[0].getAll();
  request.onsuccess=()=>run(()=>op(request.result,...args,r=>{result=r},run))
 })}finally{db.close()}
}
const list=kind=>withStore('readonly',(rows,v,d,f,set)=>set(rows.filter(x=>x.kind===kind).sort((a,b)=>b.time-a.time)));
function prune(rows,drop,v,d,f){
 const keep=new Set(rows.filter(r=>!drop.includes(r)).flatMap(r=>r.hashes));
 for(const r of drop){
  v.delete(r.key);d.delete(r.key);
  for(const h of r.hashes)if(!keep.has(h))f.delete(h)
 }
}
const remove=key=>withStore('readwrite',(rows,v,d,f)=>prune(rows,rows.filter(r=>r.key===key),v,d,f));
async function store(kind,series,{title,record,files=[]},active){
 const hashes=files.map(t=>t.hash),body=await record.arrayBuffer(),digest=await hash(body);
 const have=await withStore('readonly',(rows,v,d,f,set)=>set(new Set(rows.flatMap(r=>r.hashes))));
 const copies=new Map();
 for(const {hash:h,blob}of files){
  if(!active())return;
  if(have.has(h)||copies.has(h))continue;
  // 脱离原磁盘 File，原件移动以后仍可恢复。每份只在首次写入时复制。
  const raw=await blob.arrayBuffer();
  if(await hash(raw)!==h)throw Error('原件已变化，请重新核对。');
  copies.set(h,new Blob([raw],{type:blob.type}))
 }
 if(!active())return;
 await withStore('readwrite',(rows,v,d,f)=>{
  if(!active())return;
  const prior=rows.filter(r=>r.series===series).sort((a,b)=>b.time-a.time);
  if(prior[0]?.digest===digest)return;
  const existing=new Set(rows.flatMap(r=>r.hashes));
  for(const h of new Set(hashes))if(!existing.has(h)){
   if(!copies.has(h))throw Error('其他窗口删除了同一原件，请再试。');
   f.add(copies.get(h),h)
  }
  const key=newID(),time=Math.max(Date.now(),(prior[0]?.time||0)+1);
  const entry={key,time,kind,series,title,digest,hashes};
  // 清单单独存入，避免 .fedit 切片仍引用包含全部原件的大 Blob。
  d.add(new Blob([body],{type:record.type}),key);v.add(entry,key);
  prune([...rows,entry],prior.slice(2),v,d,f)
 })
}
async function load(key){
 const x=await withStore('readonly',(rows,v,d,f,set,run)=>{
  const entry=rows.find(t=>t.key===key);if(!entry)throw Error('该版本已被替换或移除，请重新打开。');
  const item={entry,files:[]};set(item);
  const rec=d.get(key);rec.onsuccess=()=>run(()=>{item.record=rec.result});
  entry.hashes.forEach((h,i)=>{const r=f.get(h);r.onsuccess=()=>run(()=>{if(!r.result)throw Error('备份原件缺失。');item.files[i]=r.result})})
 });
 if(!x.record||await hash(await x.record.arrayBuffer())!==x.entry.digest)throw Error('备份记录不完整，请改用其他版本。');
 return x
}
function create({kind,capture,restore,action='恢复',report=()=>{}}){
 let timer,first=0,series='',generation=0,output=null,panel=null,latest='',bad=false,queue=Promise.resolve(),draw=0;
 const message=(s,warn=false)=>{
  latest=s;bad=warn;
  if(output){output.textContent=s;output.classList.toggle('error',warn)}
  report(s,warn)
 };
 const error=e=>message(e.name==='QuotaExceededError'?'浏览器空间不足，请另存文件。':e.message||'本机存储不可用，请另存文件。',true);
 async function render(){
  if(!panel||!panel.isConnected)return;
  const ticket=++draw,rows=await list(kind);
  if(ticket!==draw)return;
  panel.replaceChildren();
  if(!rows.length){panel.append(node('small','此浏览器还没有保留版本。'));return}
  for(const r of rows){
   const line=node('div');line.className='fr-version';
   const title=node('div'),time=node('small',new Date(r.time).toLocaleString()+' · '+r.digest.slice(0,8));
   title.append(node('strong',r.title),node('br'),time);
   const take=node('button',action),del=node('button','移除');take.type=del.type='button';
   take.onclick=async()=>{
    if(take.disabled)return;
    take.disabled=true;
    try{await restore(load.bind(null,r.key),r)}catch(e){error(e)}finally{take.disabled=false}
   };
   del.onclick=async()=>{
    if(!confirm('移除此浏览器中的这个版本？正在编辑的内容不变。'))return;
    try{await remove(r.key);message('已移除所选版本。');await render()}catch(e){error(e)}
   };
   line.append(title,take,del);panel.append(line)
  }
 }
 const stop=()=>{
  generation++;clearTimeout(timer);first=0;series='';
  if(output){
   const host=output.parentNode;
   host.querySelector('.fr-toggle').checked=false;
   host.querySelector('#'+kind+'-now').disabled=true
  }
  message('自动备份已关闭。已写入的版本仍可恢复或移除。')
 };
 function saveNow(){
  clearTimeout(timer);first=0;
  if(!series)return;
  const n=generation,key=series,active=()=>n===generation;
  queue=queue.then(async()=>{
   if(!active())return;
   const bundle=await capture();
   if(!active())return;
   if(!bundle){message('知识库为空，未写入。收录资料后将自动备份。');return}
   await store(kind,key,bundle,active);
   if(active()){message('本机已备份 · '+new Date().toLocaleTimeString());await render()}
  }).catch(e=>{if(active())error(e)});
  return queue
 }
 function schedule(){
  if(!series)return;
  clearTimeout(timer);if(!first)first=Date.now();
  timer=setTimeout(saveNow,Math.max(0,Math.min(1600,12000-(Date.now()-first))))
 }
 function mount(host,caption){
  const check=node('input');check.type='checkbox';check.className='fr-toggle';check.id=kind+'-auto';check.checked=!!series;
  const label=node('label');label.htmlFor=check.id;label.append(check,' '+caption);
  const save=node('button','立即备份');save.type='button';save.id=kind+'-now';save.disabled=!series;
  output=node('p');output.setAttribute('role','status');output.className='fr-msg';output.textContent=latest;output.classList.toggle('error',bad);
  panel=node('div');panel.className='fr-list';panel.id=kind+'-versions';
  host.replaceChildren(label,save,output,panel);
  check.onchange=()=>{
   if(!check.checked){save.disabled=true;stop();return}
   generation++;series=newID();save.disabled=false;message('正在备份到此浏览器…');saveNow()
  };
  save.onclick=()=>{message('正在备份到此浏览器…');saveNow()};
  render().catch(error)
 }
 return Object.freeze({mount,schedule,stop,get enabled(){return !!series}})
}
g.FlorianRecovery=Object.freeze({create});
})(globalThis);

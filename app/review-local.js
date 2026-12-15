// 仅在读者为本书选择开启后保存一份本地校读备份。原 PDF 不随每次键入重写。
(()=>{
'use strict';
const $=k=>rootEl('rc-'+k);
let api,enabled=false,token=0,timer,ready,writing=Promise.resolve(),bookKey,waitingSince=0;
const message=s=>$('local-msg').textContent=s;
async function database(){
 if(!ready)ready=new Promise((resolve,reject)=>{
  const req=indexedDB.open('florian-reading-v1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('backup');
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error)
 }).catch(e=>{ready=null;throw e});
 return ready
}
async function io(mode,op){
 const db=await database();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('backup',mode),s=tx.objectStore('backup'),r=op(s);
  tx.oncomplete=()=>resolve(r?.result);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error)
 })
}
const read=k=>io('readonly',s=>s.get(k));
function disarm(){
 clearTimeout(timer);enabled=false;token++;waitingSince=0;
 $('arm').textContent='为本书开启';message('已关闭。保留的备份可恢复或删除。')
}
function problem(e){
 disarm();message('备份不可用，请另存 .florian。'+(e.name==='QuotaExceededError'?'本地可用空间不足。':e.message||'请检查当前浏览器的存储权限。'))
}
function write(first=false){
 const id=token;waitingSince=0;
 writing=writing.then(async()=>{
  if(!enabled||id!==token)return;
  const reader=Reader.snapshot(),review=Reader.review(),b=reader.book;
  if(b.sha256!==bookKey)return disarm();
  const meta={key:bookKey,title:b.title,at:new Date().toLocaleString()},record={reader,review};
  const file=first?api.file(b):null;
  if(first&&!file)throw Error('无法取得校读原件。');
  const sealValue=await seal(record);
  if(!enabled||id!==token)return;
  await io('readwrite',s=>{
   if(first)s.put(file,'file');
   s.put({...record,seal:sealValue},'reader');s.put(meta,'meta')
  });
  if(id===token)message('本机备份已更新 · '+meta.at+'。请另存项目以保留其他模块。')
 }).catch(e=>{if(id===token)problem(e)});
 return writing
}
function schedule(){
 if(!enabled)return;
 if(!waitingSince)waitingSince=Date.now();
 clearTimeout(timer);timer=setTimeout(()=>write(),Math.min(1200,Math.max(10,waitingSince+8500-Date.now())))
}
function bind(hooks){
 api=hooks;
 $('arm').onclick=async()=>{
  if(enabled)return disarm();
  try{
   const id=token,meta=await read('meta');
   if(id!==token||!confirm('在当前浏览器本地保存这本书的校读进度及原 PDF。未加密。'+(meta?'将覆盖本机旧备份《'+meta.title+'》 。':'')+'现在开启吗？'))return;
   token++;enabled=true;bookKey=Reader.snapshot().book.sha256;$('arm').textContent='关闭自动备份';message('正在写入第一份备份…');
   await write(true)
  }catch(e){problem(e)}
 };
 $('recover').onclick=async()=>{
  if(enabled)return message('请先关闭自动备份，再选择恢复。');
  try{
   const rev=api.version();await writing;
   const meta=await read('meta');
   if(!meta)return message('当前浏览器没有校读备份。');
   if(!confirm('恢复《'+meta.title+'》 · '+meta.at+'？将替换当前校读台，未保存修改会丢失。书架、地图和个人字表不变。'))return;
   const r=await read('reader'),f=await read('file');
   if(!r||!f||f.size>150*1024**2||meta.key!==r.reader.book.sha256||await seal({reader:r.reader,review:r.review})!==r.seal||await digest(await f.arrayBuffer())!==meta.key)throw Error('本地备份不完整。');
   const restore=await Reader.prepare(r.reader,f,r.review);
   if(enabled||api.version()!==rev)throw Error('恢复期间有新修改，已保留现状。');
   originals.set(meta.key,f);restore();window.changed();message('已恢复校读。自动备份已关闭，如要继续请重新开启。');notify('已恢复《'+meta.title+'》的校读记录。')
  }catch(e){problem(e)}
 };
 $('forget').onclick=async()=>{
  if(!confirm('删除这个浏览器内的校读备份和原件副本？已下载的文件不受影响。'))return;
  disarm();try{await writing;await io('readwrite',s=>s.clear());message('本机备份已删除。')}catch(e){problem(e)}
 };
 addEventListener('pagehide',()=>{if(enabled&&waitingSince)write()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&enabled&&waitingSince)write()})
}
window.ReviewLocal={bind,disarm,schedule};
})();

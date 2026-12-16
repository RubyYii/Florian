// 主工坊和分段校译在同一浏览器与站点下共用同一份本机书目。
((g)=>{
'use strict';
// 每个项目一条记录。预览之后如果另一窗口已有更新，整批撤销。
const store='projects';
async function database(){
 return new Promise((resolve,reject)=>{
  const r=indexedDB.open('florian-library-v1',1);
  r.onupgradeneeded=()=>r.result.createObjectStore(store,{keyPath:'key'});
  r.onerror=()=>reject(r.error);r.onsuccess=()=>resolve(r.result)
 })
}
async function tx(mode,fn){
 const db=await database();
 try{
  return await new Promise((resolve,reject)=>{
   const t=db.transaction(store,mode),s=t.objectStore(store);
   let result,reason;
   const attempt=f=>{try{f()}catch(e){reason=e;t.abort()}};
   t.oncomplete=()=>resolve(result);
   t.onabort=()=>reject(reason||t.error||Error('没有写入，请重试。'));
   attempt(()=>fn(s,r=>{result=r},attempt))
  })
 }finally{db.close()}
}
const list=()=>tx('readonly',(s,done)=>{
 const r=s.getAll();r.onsuccess=()=>done(r.result.sort((a,b)=>b.time-a.time||a.name.localeCompare(b.name)))
});
let channel;
function invalidate(){g.dispatchEvent(new Event('florian-library-changed'))}
try{
 if(g.document&&g.BroadcastChannel){
  channel=new BroadcastChannel('florian-library-v1');channel.onmessage=invalidate
 }
}catch{}
function notify(){invalidate();channel?.postMessage('refresh')}
g.KnowledgeStore=Object.freeze({tx,list,notify});
})(globalThis);

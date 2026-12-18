// 分卷只分割字节，合并后沿用 FLORIAN2 对清单和每份 PDF 的完整校验。
// 索引不含 PDF。按大小初筛、按 SHA-256 配对，不能用文件名猜测版本。
((g)=>{
'use strict';
const MiB=1024**2,limit=110*MiB,prefix=12,te=new TextEncoder(),td=new TextDecoder('utf-8',{fatal:true});
const fail=(bad,m)=>{if(bad)throw Error(m)};
const hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const valid=f=>Number.isSafeInteger(f?.size)&&f.size>0&&f.size<=150*MiB;
const label=n=>n<1024?n+' B':n<MiB?Math.ceil(n/1024)+' KiB':(n/MiB).toFixed(2).replace(/\.?0+$/,'')+' MiB';
function encode(tag,body){
 const h=new Uint8Array(prefix);
 h.set(te.encode(tag));new DataView(h.buffer).setUint32(8,body.length,true);
 return new Blob([h,body],{type:'application/octet-stream'})
}
async function decode(f,tag,cap){
 fail(!f||f.size<prefix,'文件不完整。');
 const h=await f.slice(0,prefix).arrayBuffer();
 fail(td.decode(h.slice(0,8))!==tag,'文件标识不符，请检查文件类型。');
 const end=prefix+new DataView(h).getUint32(8,true);
 fail(end>cap+prefix||end>f.size,'项目清单长度异常。');
 return {body:JSON.parse(td.decode(await f.slice(prefix,end).arrayBuffer())),end}
}
// 由同一份快照计算预览与实际写入长度。指纹的 64 个 ASCII 字符长度固定。
function plan(data,resolve){
 const files=[],pdfs=[],seen=new Set();
 let bytes=0;
 for(const b of [data.reader.book,...data.shelf.books]){
  if(seen.has(b.sha256))continue;
  const f=resolve(b);fail(!valid(f),'缺少原件或单份 PDF 超过 150 MiB。');
  seen.add(b.sha256);bytes+=f.size;files.push({hash:b.sha256,size:f.size});pdfs.push(f)
 }
 data.files=files;
 const text=JSON.stringify(data);
 const meta=te.encode(text).length+te.encode(JSON.stringify({data:null,seal:'0'.repeat(64)})).length-4;
 const size=bytes+meta+prefix;
 return {data,pdfs,bytes,meta,size,count:files.length,over:size>projectByteLimit,blocked:meta>limit}
}
function usable(p){
 fail(p.blocked,'文字和记录清单超过 110 MiB。请分开保存或分别导出核对稿、译文与地图。')
}
async function pack(p){
 usable(p);
 const id=await seal(p.data),body=te.encode(JSON.stringify({data:p.data,seal:id}));
 fail(body.length!==p.meta,'打包期间记录有变化，请重新打包。');
 const start=encode('FLORIAN2',body),full=new Blob([start,...p.pdfs],{type:'application/octet-stream'});
 fail(full.size!==p.size,'原件不可读取，请重新载入原 PDF。');
 return {id,full,index:encode('FLINDEX1',body)}
}
async function metadata(f,tag,referenced){
 const {body,end}=await decode(f,tag,limit),d=body?.data;
 fail(!d||!hash(body.seal)||await seal(d)!==body.seal||!Array.isArray(d.files)||![1,2,3,4].includes(d.tab),'项目内容变化或版本不受支持。');
 const refs=referenced(d),keys=new Set(refs.map(b=>b.sha256));
 fail(d.files.length!==keys.size,'项目记录与原件数量不一致。');
 for(const r of d.files)fail(!valid(r)||!hash(r.hash)||!keys.delete(r.hash),'原件长度或编号异常。');
 return {d,end,id:body.seal}
}
async function inspect(f,referenced,group){
 fail(!group&&f.size>projectByteLimit,'项目超过 320 MiB，请选择分卷或索引。');
 const {d,end,id}=await metadata(f,'FLORIAN2',referenced),map=new Map();
 fail(group&&group!==id,'卷标与项目不一致。');
 let offset=end;
 for(const r of d.files){
  fail(offset+r.size>f.size,'原件长度或编号异常。');
  const blob=f.slice(offset,offset+r.size,'application/pdf');offset+=r.size;
  fail(await digest(await blob.arrayBuffer())!==r.hash,'原 PDF 有变化，停止恢复。');map.set(r.hash,blob)
 }
 fail(offset!==f.size,'原件不全。');
 return {d,map}
}
async function relink(f,candidates,referenced,resolve,progress){
 const {d,end}=await metadata(f,'FLINDEX1',referenced);
 fail(end!==f.size,'索引尾部有多余数据。');
 const map=new Map(),todo=new Map(d.files.map(r=>[r.hash,r.size])),sizes=new Set(todo.values());
 const names=new Map([d.reader.book,...d.shelf.books].map(b=>[b.sha256,b.filename]));
 const accept=async(v,expected)=>{
  if(!valid(v)||!sizes.has(v.size))return;
  const key=await digest(await v.arrayBuffer());
  if(expected&&key!==expected)return;
  if(todo.get(key)===v.size){map.set(key,v.slice(0,v.size,'application/pdf'));todo.delete(key);progress?.('已核对原件 '+map.size+' / '+d.files.length)}
 };
 // 只复用指纹匹配的当前原件或随附练习，未由用户选中的磁盘文件绝不读取。
 for(const v of candidates){
  if(!todo.size)break;
  if(/\.pdf$/i.test(v.name))await accept(v)
 }
 for(const b of [d.reader.book,...d.shelf.books])if(todo.has(b.sha256))await accept(resolve(b),b.sha256);
 fail(todo.size,'缺少或版本不符的 PDF 共 '+todo.size+' 份。'+Array.from(todo.keys()).slice(0,3).map(k=>names.get(k)+'（'+k.slice(0,8)+'）').join('、')+'。请选择索引和对应原件。');
 return {d,map}
}
function split(archive,stepMiB=256){
 fail(!Number.isInteger(stepMiB)||stepMiB<1||stepMiB>256,'分卷大小无效。');
 const {id,full}=archive,step=stepMiB*MiB,total=full.size,count=Math.ceil(total/step);
 return Array.from({length:count},(_,i)=>{
  const head=encode('FLPART01',te.encode(JSON.stringify({id,step,total,i,count})));
  const blob=new Blob([head,full.slice(i*step,(i+1)*step)],{type:'application/octet-stream'});
  return {blob,name:'工坊-'+id.slice(0,12)+'-'+stepMiB+'M-'+String(i+1).padStart(3,'0')+'-of-'+count+'.flpart'}
 })
}
async function join(parts){
 fail(!parts.length,'请选择整组分卷。');
 let group;const chunks=new Map();
 for(const part of parts){
  const {body:b,end}=await decode(part,'FLPART01',1024);
  fail(!b||!hash(b.id)||!Number.isSafeInteger(b.step)||b.step<MiB||b.step>256*MiB||b.step%MiB||
   !Number.isSafeInteger(b.total)||b.total<prefix||b.count!==Math.ceil(b.total/b.step)||
   !Number.isInteger(b.i)||b.i<0||b.i>=b.count,'卷标不完整。');
  if(!group)group=b;
  fail(b.id!==group.id||b.step!==group.step||b.total!==group.total,'混入另一项目或另一组分卷。');
  fail(chunks.has(b.i),'第 '+(b.i+1)+' 卷重复。');
  fail(part.size-end!==Math.min(b.step,b.total-b.i*b.step),'第 '+(b.i+1)+' 卷长度异常。');
  chunks.set(b.i,part.slice(end))
 }
 if(chunks.size!==group.count){
  let i=0;while(chunks.has(i))i++;
  throw Error('分卷不齐。缺第 '+(i+1)+' 卷，已选 '+chunks.size+' / '+group.count+' 卷。')
 }
 return {blob:new Blob(Array.from({length:group.count},(_,i)=>chunks.get(i))),id:group.id}
}
g.ProjectFiles=Object.freeze({plan,pack,inspect,relink,split,join,label,limit,usable});
})(globalThis);

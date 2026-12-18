/* PP-OCRv5 mobile / server。只接收局部原图和框，不读取释文、人工字样或对照稿。 */
((g)=>{
'use strict';
const asset=new URL('vendor/han-model.js',document.currentScript.src).href;
const bytes=s=>Uint8Array.fromBase64?Uint8Array.fromBase64(s):Uint8Array.from(atob(s),v=>v.charCodeAt(0));
const moduleURL=code=>URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
let loading;
async function load(){
 if(!g.HanModelData)await new Promise((resolve,reject)=>{
  const tag=document.createElement('script');
  tag.onload=resolve;tag.onerror=()=>{tag.remove();reject(Error('本地增强模型未载入。请检查 app/vendor/han-model.js，或使用逐格双读。'))};
  tag.src=asset;document.head.append(tag)
 });
 const x=g.HanModelData,ort=g.ort;
 // file: 入口直接传入字节，阻止运行库通过相对路径再请求 wasm。
 const wasm=ort.env.wasm;
 wasm.numThreads=1;wasm.wasmBinary=bytes(x.wasm);
 const module=moduleURL(x.mjs);
 const mjs=moduleURL('import create from '+JSON.stringify(module)+'; export default opts=>create({...opts,locateFile:name=>name})');
 wasm.wasmPaths={mjs};
 try{
  const session=await ort.InferenceSession.create(bytes(x.model),{executionProviders:['wasm'],logSeverityLevel:3});
  shared={abc:x.abc,mjs:x.mjs,wasm:x.wasm};delete g.HanModelData;return {session,abc:x.abc}
 }finally{URL.revokeObjectURL(module);URL.revokeObjectURL(mjs)}
}
const side=48;
function prepare(src,boxes,white,ratio){
 const w=boxes.length*side,h=side,cv=document.createElement('canvas');cv.width=w;cv.height=h;
 const ctx=cv.getContext('2d',{willReadFrequently:true});
 ctx.fillStyle=white?'black':'white';ctx.fillRect(0,0,w,h);ctx.imageSmoothingQuality='high';
 boxes.forEach(([x,y,r,b],i)=>{
  const dw=side*(ratio?Math.min(1,(r-x)/(b-y)):1),dh=side*(ratio?Math.min(1,(b-y)/(r-x)):1);
  ctx.drawImage(src,x,y,r-x,b-y,i*side+(side-dw)/2,(side-dh)/2,dw,dh)
 });
 const rgba=ctx.getImageData(0,0,w,h).data,n=w*h,input=new Float32Array(n*3),hist=new Uint32Array(256);
 cv.width=0;
 for(let i=0;i<n;i++){
  let r=rgba[i*4],g=rgba[i*4+1],b=rgba[i*4+2];
  if(white){r=255-r;g=255-g;b=255-b}
  else if(r>g*1.24&&r-g>30)g=b=r; // 减轻朱印、朱栏的影响
  input[i]=b;input[i+n]=g;input[i+n*2]=r;hist[g]++
 }
 let lo=0,hi=255,k=0;
 while(k<n*.04)k+=hist[lo++];k=0;while(k<n*.23)k+=hist[hi--];
 if(hi-lo<26){lo=0;hi=255}
 for(let i=0;i<input.length;i++)input[i]=Math.max(-1,Math.min(1,(input[i]-lo)*2/(hi-lo)-1));
 return new g.ort.Tensor('float32',input,[1,3,h,w])
}
// 按帧的横向位置归回原框，漏读不移动后面的字。同一格的重复峰仅取最高值。
function decode(out,abc,n){
 const [,frames,size]=out.dims,slots=Array.from({length:n},()=>new Map());
 if(size!==abc.length||frames!==n*6)throw Error('增强模型与本地字表或图像尺寸不匹配。');
 for(let i=0;i<frames;i++){
  const f=out.data.subarray(i*size,(i+1)*size);
  if(f[0]>.9999)continue;
  const best=[];
  for(let j=1;j<size;j++){
   if(f[j]<.0001||best.length>=6&&best[5][1]>=f[j])continue;
   best.push([abc[j],f[j]]);best.sort((a,b)=>b[1]-a[1]);if(best.length>6)best.pop()
  }
  const slot=slots[Math.floor(i/6)];
  for(const [ch,score] of best)if(score>=.01&&/^\p{Script=Han}$/u.test(ch)&&score>(slot.get(ch)||0))slot.set(ch,score)
 }
 return slots.map(m=>{
  const a=[...m].sort((a,b)=>b[1]-a[1]).slice(0,3);
  return a.length?{chars:a.map(t=>t[0]).join(''),weak:a[0][1]<.70,peak:a[0][1]}:null
 })
}
// 大模型放在独立 Worker。每次只传本列当前组的像素，取消时丢弃整次未完成结果。
function backend(){
 let session,abc;
 self.onmessage=async({data:x})=>{
  try{
   if(x.model){
    const wasm=ort.env.wasm;abc=x.abc;wasm.numThreads=1;wasm.wasmBinary=x.wasm;
    const mod=URL.createObjectURL(new Blob([x.mjs],{type:'text/javascript'}));
    const mjs=URL.createObjectURL(new Blob(['import create from '+JSON.stringify(mod)+'; export default opts=>create({...opts,locateFile:name=>name})'],{type:'text/javascript'}));
    wasm.wasmPaths={mjs};
    try{session=await ort.InferenceSession.create(x.model,{executionProviders:['wasm'],logSeverityLevel:3})}
    finally{URL.revokeObjectURL(mod);URL.revokeObjectURL(mjs)}
    self.postMessage({result:true});return
   }
   const tensor=new ort.Tensor('float32',x.input,x.dims);
   let out;
   try{
    out=(await session.run({[session.inputNames[0]]:tensor}))[session.outputNames[0]];
    if(x.detect){
     if(out.dims.length!==4||out.dims[0]!==1||out.dims[1]!==1||out.dims[2]!==x.dims[2]||out.dims[3]!==x.dims[3])throw Error('文字检测输出尺寸不符。');
     const result=out.data.slice();self.postMessage({result},[result.buffer])
    }else self.postMessage({result:decode(out,abc,x.count)})
   }finally{tensor.dispose();out?.dispose()}
  }catch(e){self.postMessage({error:String(e.message||e)})}
 }
}
let shared,worker;
async function script(href,message){
 await new Promise((resolve,reject)=>{
  const tag=document.createElement('script');tag.src=href;
  tag.onload=()=>{tag.remove();resolve()};
  tag.onerror=()=>{tag.remove();reject(Error(message||'无法载入本机精读文件，请检查 app/vendor/han-page-*.js，或改用快速。'))};
  document.head.append(tag)
 })
}
function request(data,transfer,signal,active=worker){
 signal?.throwIfAborted();
 return new Promise((resolve,reject)=>{
  function finish(error,result){
   signal?.removeEventListener('abort',cancel);
   active.onmessage=active.onerror=null;
   if(error){active.terminate();if(active===worker)worker=null;reject(error)}else resolve(result)
  }
  function cancel(){finish(signal.reason)}
  signal?.addEventListener('abort',cancel,{once:true});
  active.onmessage=e=>finish(e.data.error?Error(e.data.error):null,e.data.result);
  active.onerror=e=>finish(Error((active===worker?'精读进程无法运行，请切换快速。':'图谱检测进程无法运行。')+(e.message||'')));
  try{active.postMessage(data,transfer)}catch(e){finish(e)}
 })
}
async function preciseReady(signal){
 if(worker)return;
 signal?.throwIfAborted();
 try{
  for(const i of [0,1]){
   await script(new URL('han-page-'+i+'.js',asset).href);signal?.throwIfAborted()
  }
  const model=new Uint8Array(84503027),wasm=bytes(shared.wasm);
  model.set(bytes(g.HanPageWeight0));model.set(bytes(g.HanPageWeight1),42000000);
  const url=moduleURL(g.HanPageRuntime+'\n;'+decode.toString()+'\n;('+backend.toString()+')()');
  try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
  await request({model,wasm,mjs:shared.mjs,abc:shared.abc},[model.buffer,wasm.buffer],signal)
 }finally{delete g.HanPageWeight0;delete g.HanPageWeight1;delete g.HanPageRuntime}
}
let busy=false;
// 仅在图谱分栏时临时创建检测进程。两种分辨率共用一次载入，不占用精读进程。
async function detect(signal,task){
 if(busy)throw Error('上一组识别还未结束。');
 signal.throwIfAborted();busy=true;let local;
 try{
  loading??=load().catch(e=>{loading=null;throw e});
  await loading;signal.throwIfAborted();
  await script(new URL('han-detect.js',asset).href,'无法载入图谱检测文件 app/vendor/han-detect.js。请检查本地文件或改用普通分栏。');
  signal.throwIfAborted();
  const model=bytes(g.HanDetectData.model),wasm=bytes(shared.wasm);
  const url=moduleURL(g.HanDetectData.runtime+'\n;('+backend.toString()+')()');
  try{local=new Worker(url)}finally{URL.revokeObjectURL(url)}
  delete g.HanDetectData;
  await request({model,wasm,mjs:shared.mjs},[model.buffer,wasm.buffer],signal,local);
  return await task((input,w,h)=>request({input,dims:[1,3,h,w],detect:true},[input.buffer],signal,local))
 }finally{delete g.HanDetectData;local?.terminate();busy=false}
}
async function run(src,{cells,rows,tone,ends},signal,progress=()=>{},precise=false,trace=null){
 if(!Number.isInteger(rows)||rows<1||cells.length%rows||ends&&(!Array.isArray(ends)||ends.at(-1)!==cells.length||!ends.every((n,i)=>Number.isInteger(n)&&n>(ends[i-1]||0))))throw Error('请先核对行列。');
 if(busy)throw Error('上一组识别还未结束。');
 signal?.throwIfAborted();busy=true;
 try{
  loading??=load().catch(e=>{loading=null;throw e});
  const {session,abc}=await loading,results=[];
  if(precise)await preciseReady(signal);
  let col=0;
  for(let first=0;first<cells.length;){
   const end=ends?ends[col]:first-first%rows+rows;
   let last=first+1;
   while(last<end&&last<first+9&&cells[first].mini===cells[last].mini)last++;
   progress(first,cells.length);
   await new Promise(resolve=>setTimeout(resolve,0));signal?.throwIfAborted();
   const boxes=cells.slice(first,last).map(c=>c.b);
   // 精读保留自动切出的字形宽高比。快速复读沿用原有的方格归一。
   const ratio=!!ends&&precise;
   const input=prepare(src,boxes,tone==='white',ratio);
   let out,values;
   try{
    if(precise)values=await request({input:input.data,dims:input.dims,count:last-first},[input.data.buffer],signal);
    else{
     out=(await session.run({[session.inputNames[0]]:input}))[session.outputNames[0]];
     values=decode(out,abc,last-first)
    }
    for(const v of values){
     trace?.push(v?.peak||0);
     if(v)delete v.peak;
     results.push(v&&{v:1,first,last,...v,...(precise?{engine:'server'}:{})})
    }
   }finally{input.dispose();out?.dispose()}
   if(last===end)col++;
   first=last
  }
  signal?.throwIfAborted();return results
 }finally{busy=false}
}
g.HanEnhance={run,detect};
})(globalThis);

'use strict';
// 本机草书入口。仅专用会话允许在回环地址调用一个预先安装的模型。
const {create}=require('./assistant.cjs');
const {spawn}=require('node:child_process');
const {createServer}=require('node:net');
const {setTimeout:pause}=require('node:timers/promises');
const model='kinyeah/bimai-chaoshu-ocr-v23:latest';
const prompt='只根據圖中可見筆畫逐字釋讀。禁止默寫唐詩或名帖全文。只輸出你確實看見的繁體字，看不清就停。';
function handler(port){
 if(!Number.isInteger(port)||port<1024||port>65535)throw Error('本机端口无效。');
 const endpoint='http://127.0.0.1:'+port+'/api/chat';
 let working=false;
 return async function line(req,res,reply){
  if(working)return reply(409,{error:'正在读取另一列。'});
  working=true;
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),180000);
  res.once('close',()=>ac.abort());
  try{
   let data='';
   for await(const b of req){data+=b;if(data.length>2097152)return reply(413,{error:'列图过大。'})}
   if(!/^\/9j\/[A-Za-z0-9+/]+=*$/.test(data)||data.length%4||data.length<128)return reply(400,{error:'列图格式不对。'});
   const body={model,stream:false,think:false,options:{temperature:0,num_ctx:4096,num_predict:72,seed:8},
    messages:[{role:'user',content:prompt,images:[data]}]};
   const r=await fetch(endpoint,{method:'POST',redirect:'error',body:JSON.stringify(body),headers:{'content-type':'application/json'},signal:ac.signal});
   if(!r.ok)throw Error();
   const result=await r.json();
   if(typeof result.message?.content!=='string'||result.done_reason==='length')return reply(200,{text:''});
   return reply(200,{text:result.message.content.slice(0,1024)})
  }catch{if(!res.destroyed)return reply(503,{error:'本机草书模型无响应。'})}
  finally{working=false;clearTimeout(timer)}
 }
}
async function main(open=!process.argv.includes('--no-open')){
 const test=createServer();
 await new Promise((resolve,reject)=>test.once('error',reject).listen(0,'127.0.0.1',resolve));
 const port=test.address().port,host='127.0.0.1:'+port;
 await new Promise(resolve=>test.close(resolve));
 const daemon=spawn('ollama',['serve'],{env:{...process.env,OLLAMA_HOST:host,OLLAMA_NO_CLOUD:'1'},windowsHide:true,stdio:'ignore'});
 process.on('exit',()=>daemon.kill());
 for(const s of ['SIGINT','SIGTERM'])process.on(s,()=>process.exit(0));
 daemon.on('error',()=>{console.error('请先在本机安装 Ollama。');process.exit(1)});
 daemon.on('exit',()=>{console.error('本机草书引擎已退出。');process.exit(1)});
 let ready;
 for(let i=0;i<80&&!ready;i++){
  await pause(250);
  try{ready=await (await fetch('http://'+host+'/api/tags',{redirect:'error',signal:AbortSignal.timeout(2500)})).json()}catch{}
 }
 if(!ready?.models?.some(m=>m.name===model))throw Error('未检测到本机模型 '+model+'。也可直接打开 01_史料校译.html 使用离线多切。');
 const app=create('',undefined,undefined,undefined,handler(port));
 const url=(await app.listen())+encodeURIComponent('01_史料校译.html')+'#han';
 console.log('已启用本机草书整列。仅点击“草书整列”时传列图给本机笔脉。关闭本窗口结束。\n'+url);
 if(open&&process.platform==='win32')spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,stdio:'ignore'}).unref();
 return {url,app}
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exit(1)});
module.exports={handler,model,main};

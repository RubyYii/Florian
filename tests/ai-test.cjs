const testRoot=require('node:path').resolve(__dirname,'..');process.argv[2]=testRoot;const runDir=require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'florian-check-'));process.chdir(runDir);require('node:fs').mkdirSync('evidence');
const {chromium}=require('playwright'),path=require('path'),assert=require('assert/strict'),fs=require('fs');
(async()=>{
 const {create,deepseek}=require(path.join(process.argv[2],'tools','assistant.cjs'));let count=0,apiCalls=0;const live=false;
 const svc=live?create():create('FakeForLocalTest',async prompt=>{
  count++;
  if(prompt.includes('/ 找原文'))return JSON.stringify({quotes:[{id:'A-v1#2',quote:'Fake invented text.'}]});
  if(prompt.includes('/ 污损'))return JSON.stringify({options:[{text:'bridge',reason:'grammar'}]});
  if(prompt.includes('/ 翻译'))throw Error('Codex 模拟额度不足');
  throw Error('unexpected')
 },async()=>true,async()=>{apiCalls++;return JSON.stringify({translation:'测试稿',summary:'概述'})});
 const url=await svc.listen(),b=await chromium.launch({channel:'chrome'});
 try{
 const p=await b.newPage();p.on('dialog',d=>d.accept());p.setDefaultTimeout(15000);
 p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,132))});
 const l=id=>p.locator('#'+id),ck=id=>l(id).click(),val=id=>l(id).inputValue(),go=async id=>{await ck(id);await ck('sendModel');await p.waitForFunction(()=>!document.getElementById('sendModel').disabled,null,{timeout:151000});console.log(id,(await l('aiState').textContent()).slice(0,103))};
 await p.goto(url);await p.waitForSelector('#m1-paper canvas');
 await l('m1-text').fill('In the evening, the bri〔缺〕e was closed. Nobody could cross the river.');
 await l('m1-text').evaluate(t=>{t.focus();t.setSelectionRange(t.value.indexOf('bri'),t.value.indexOf('e was')+1)});
 await go('m1-repair');console.log((await l('responseText').textContent()).slice(0,180));await ck('useResult');await p.locator('#m1-variants button').first().click();
 assert((await val('m1-text')).includes('〔拟补：bridge〕'));
 if(!live){
  await go('m1-ai');assert.equal(apiCalls,0);assert((await l('aiState').textContent()).includes('不足'));await ck('aiClose');
  await ck('m1-ai');await l('provider').selectOption('deepseek');await ck('sendModel');await ck('useResult');assert.equal(await val('m1-tr'),'测试稿');assert.equal(apiCalls,1);
  await ck('tab2');await go('m2-ai');assert((await l('aiState').textContent()).includes('拦下'));await ck('aiClose');
  const r=await fetch(url+'run',{method:'POST',body:'{}'});assert.equal(r.status,403);
  const q=await deepseek('sample','fake',async (u,opt)=>{assert.equal(u,'https://api.deepseek.com/chat/completions');assert.equal(JSON.parse(opt.body).model,'deepseek-flash');return {ok:true,json:async()=>({choices:[{message:{content:'ok'}}]})}});assert.equal(q,'ok');
  console.log('mock tests',count,apiCalls);
 }else{
  await ck('tab3');await p.locator('#sources summary').first().click();await ck('online');
  await p.waitForFunction(()=>!document.getElementById('online').disabled,null,{timeout:26000});
  console.log(await l('webStatus').textContent(),await p.locator('#webHits summary').allTextContents())
 }
 }finally{svc.server.close();await b.close()}
})().catch(e=>{console.error(e.message.slice(0,320));process.exitCode=1})

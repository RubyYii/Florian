'use strict';
// 只在本机模拟回复。检查实际收到的提示与预览逐字一致。
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {create}=require('../tools/assistant.cjs');
(async()=>{
 const messages=[],errors=[];
 const svc=create('',async text=>{
  messages.push(text);
  if(text.includes('/ 翻译与概述'))return JSON.stringify({translation:'码头工人。',summary:'自拟稿'});
  const input=JSON.parse(text.slice(text.indexOf('\n{')+1));
  return JSON.stringify({rows:input.items.map(x=>({id:x.id,text:'船长道恩到港。'}))})
 },async()=>true,async()=>{throw Error('external provider disabled')});
 const url=await svc.listen(),b=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 try{
  const p=await b.newPage(),l=id=>p.locator('#'+id),click=id=>l(id).click();
  p.setDefaultTimeout(12000);p.on('dialog',d=>d.accept());p.on('pageerror',e=>errors.push(e.message));
  await p.route(/^https?:/,r=>{
   if(r.request().url().startsWith(url))return r.continue();
   errors.push('external');return r.abort()
  });
  await p.goto(url);await p.waitForFunction(()=>window.Knowledge&&window.Reader);
  const seed='人物\tDorn\t多恩\t自拟航海录\t第 8 页\t船长\t\tHafen\t道恩\n术语\tPrivat\t不应进入请求\t未选资料\t卷三';
  const upload=async t=>l('kb-files').setInputFiles({name:'本机专用名称.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(t)});
  await click('kb-open');await upload(seed);await click('kb-confirm');await l('kb-count').filter({hasText:'1 个项目'}).waitFor();await click('kb-close');
  await l('m1-text').fill('Dorn am Hafen');await p.locator('#kb-reader > details > summary').click();await click('kb-reader-enable');
  await l('kb-reader').filter({hasText:'船长'}).waitFor();await click('m1-ai');
  assert(!(await l('toSend').innerText()).includes('自拟航海录'));await click('aiUseReferences');
  const query=await l('toSend').textContent();assert(query.includes('自拟航海录')&&!query.includes('不应进入')&&!query.includes('本机专用'));
  assert.equal(messages.length,0);await click('sendModel');await l('useResult').waitFor();
  assert.equal(messages[0],query);await click('aiClose');
  await p.goto(url+encodeURIComponent('01_史料校译.html'));
  await p.waitForFunction(()=>!document.querySelector('#open').disabled);
  await l('zh').fill('');await l('text').fill('Dorn am Hafen.');
  await p.locator('#kb-editor>details>summary').click();await click('kb-editor-enable');
  await l('kb-editor').filter({hasText:'船长'}).waitFor();
  await click('confirmSource');await click('batch');
  assert(!(await l('prompt').innerText()).includes('自拟航海录'));await click('withLibrary');
  const second=await l('prompt').textContent();assert(second.includes('自拟航海录')&&!second.includes('不应进入')&&!second.includes('本机专用'));
  await p.locator('#modal').getByRole('button',{name:'确认发送这一次'}).click();
  await l('modal').filter({hasText:'1 处旧译'}).waitFor();assert.equal(messages[1],second);
  await p.locator('#modal').getByRole('button',{name:'采用为待核草稿'}).click();assert.equal(await l('zh').inputValue(),'船长道恩到港。');
  await click('audit');await click('withLibrary');
  await p.evaluate(()=>KnowledgeStore.notify());
  await p.locator('#modal').getByRole('button',{name:'确认发送这一次'}).click();
  await l('err').filter({hasText:'参照'}).waitFor();assert.equal(messages.length,2);
  assert.deepEqual(errors,[]);console.log('PASS localhost, exact payloads, opt-in per call, batch, translation check, stale prompt refused, no external API')
 }finally{await b.close();svc.server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
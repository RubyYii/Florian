'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),a=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),shot=process.env.FLORIAN_CHECK;
(async()=>{
 const b=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 const p=await b.newPage({offline:true,acceptDownloads:true,viewport:{width:1536,height:1260}});
 const l=id=>p.locator('#'+id),clk=id=>l(id).click(),wait=(id,t)=>l(id).filter({hasText:t}).waitFor(),errors=[];
 const goto=f=>p.goto(pathToFileURL(path.join(root,f)).href),fill=(id,v)=>l(id).fill(v);
 const snap=async n=>{if(shot){fs.mkdirSync(shot,{recursive:true});await p.screenshot({path:path.join(shot,n+'.png')})}};
 const file=(name,v)=>({name,buffer:Buffer.isBuffer(v)?v:Buffer.from(v),mimeType:'application/octet-stream'});
 const download=async id=>{const [d]=await Promise.all([p.waitForEvent('download'),clk(id)]);return fs.readFileSync(await d.path())};
 p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')});
 const rows=[
  '术语\tGesetz\t律法\t自编练习\t第 5 页',
  '待核旁证\tDer fremde Lehrer suchte am stillen Hügel unter den alten grünen Linden.\t\t自编练习 II (1841)\t印页 15\t\t\t\t\t\t著作\t虚构讲师'
 ];
 const capture=async(label,name)=>{
  const group=p.locator('#kb-editor .ka-group > summary').filter({hasText:label});
  await group.waitFor();if(!await group.evaluate(x=>x.parentElement.open))await group.click();
  await group.evaluate(x=>x.scrollIntoView({block:'start'}));await snap(name);return group.locator('..')
 };
 try{
  await goto('打开工坊.html');await clk('kb-open');await wait('kb-count','0 个项目');
  await l('kb-files').setInputFiles(file('自拟语境.tsv',rows.join('\n')));await clk('kb-confirm');await wait('kb-count','2 条材料');
  await clk('kb-close');await goto('01_史料校译.html');await p.waitForFunction(()=>!document.querySelector('#open').disabled);
  const source='Das Gesetz des Moses und das Gesetz der Schwere. Der fremde Lehrer suchte am stillen Berg unter den alten grünen Linden.';
  await fill('text',source);await fill('zh','律法和物理法则。');
  await p.locator('#kb-editor > details > summary').click();await clk('kb-editor-enable');await wait('kb-editor','平行文本异文对齐');
  const t=await capture('术语与人物','senses');a.equal(await t.locator('.ka-block').count(),2);
  for(const word of ['律法','法则'])a((await t.innerText()).includes('语境建议「'+word+'」'));
  const d=await capture('平行文本异文对齐','aligned');
  a.deepEqual(await d.locator('mark').allTextContents(),['Berg','Hügel']);await d.getByRole('button',{name:'定位'}).first().click();
  a.equal(await l('text').evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),'Berg');
  a.equal(await l('zh').inputValue(),'律法和物理法则。');
  await fill('text',source.replace('Berg','〔缺〕'));await wait('kb-editor','可供推读');
  const missing=await capture('缺字与推读','lacuna');a((await missing.innerText()).includes('左 6 词，右 5 词'));
  await l('text').evaluate(el=>{el.focus();const i=el.value.indexOf('〔缺〕');el.setSelectionRange(i,i+3)});
  await clk('infer');await p.locator('#libraryGuesses button').first().click();a.equal(await l('guessValue').inputValue(),'Hügel');
  a((await l('guessWhy').inputValue()).includes('印页 15'));await clk('insertGuess');
  a((await l('memo').inputValue()).includes('印页 15'));a((await l('text').inputValue()).includes('〔推读·Hügel〕'));
  await wait('kb-editor','语境相合');a(!(await l('witnessText').innerText()).includes('Hügel'));
  const copy=await download('ka-save-review'),q=JSON.parse(copy.toString().replace(/^\ufeff/,'')).rows[0];
  a.equal(q.guesses[0].hits[0].value,'Hügel');a.equal(q.terms[1].semantic.zh,'法则');
  for(const width of [390,320]){await p.setViewportSize({width,height:940});a(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2))}
  a.deepEqual(errors,[]);console.log('PASS semantic choices, alignment, position, marked insertion, transcript, export, narrow widths, offline')
 }finally{await b.close()}
})().catch(e=>{console.error(String(e.stack).slice(-590));process.exitCode=1})

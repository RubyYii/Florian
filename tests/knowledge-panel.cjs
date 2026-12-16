'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),a=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),shot=process.env.FLORIAN_CHECK;
(async()=>{
 const b=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 const p=await b.newPage({offline:true,acceptDownloads:true,viewport:{width:1536,height:960}});
 const l=id=>p.locator('#'+id),clk=id=>l(id).click(),wait=(id,t)=>l(id).filter({hasText:t}).waitFor(),errors=[];
 const goto=f=>p.goto(pathToFileURL(path.join(root,f)).href),fill=(id,v)=>l(id).fill(v);
 const snap=async n=>{if(shot){fs.mkdirSync(shot,{recursive:true});await p.screenshot({path:path.join(shot,n+'.png')})}};
 const file=(name,v)=>({name,buffer:Buffer.isBuffer(v)?v:Buffer.from(v),mimeType:'application/octet-stream'});
 const download=async id=>{const [d]=await Promise.all([p.waitForEvent('download'),clk(id)]);return fs.readFileSync(await d.path())};
 p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')});
 const table=['人物\tDorn\t多恩\t航海录\t第 6 页\t船长\t\tSchiff|Hafen\t道恩','人物\tDorn\t多恩\t画谱\t第 7 页\t画家\t\tMaler|Gemälde\t道恩','术语\tWegweiser\t路标\t旧地志\t卷一\t\tWegweiſer\t\t指路牌','平行文本\tAm offenen Fenster glänzt ein Spiegel.\t窗边的镜子。\t自拟游记\t第 8 页'].join('\n');
 try{
  await goto('打开工坊.html');await clk('kb-open');await wait('kb-count','0 个项目');
  await p.locator('#kb-refs summary').click();a((await download('kb-template')).toString().includes('旧译'));
  const upload=x=>l('kb-files').setInputFiles(file('测试参照.tsv',x));
  await upload('术语\t词');await wait('kb-status','第 1 行');await upload(table);await clk('kb-confirm');await wait('kb-count','4 条材料');
  await l('kb-type').selectOption('参照');await fill('kb-q','船长');await clk('kb-search');await wait('kb-summary','1 条匹配');
  await clk('kb-manage');const backup=await download('kb-export');
  await clk('kb-close');await fill('m1-text','Dorn am Hafen.');await fill('m1-tr','道恩在港口。');
  await p.locator('#kb-reader > details > summary').click();await clk('kb-reader-enable');await wait('kb-reader','船长');
  await p.locator('#kb-reader .ka-group summary').filter({hasText:'统一'}).click();await p.locator('#kb-reader .ka-apply').click();
  await p.waitForFunction(()=>document.getElementById('m1-tr').value==='多恩在港口。');a.equal(await l('m1-tr').inputValue(),'多恩在港口。');a.equal(await l('m1-text').inputValue(),'Dorn am Hafen.');
  await goto('01_史料校译.html');await p.waitForFunction(()=>!document.querySelector('#open').disabled);
  const source='Dorn am Hafen sah den Wegweiser. Am offenen Fenster glänzt ein Spiegel.';
  await fill('zh','');await fill('text',source);await fill('zh','道恩在港口看见指路牌。窗边的镜子。');
  await p.locator('#kb-editor > details > summary').click();await clk('kb-editor-enable');await wait('kb-editor','船长');
  await l('kb-editor').scrollIntoViewIfNeeded();
  a(await p.locator('#kb-editor > details').evaluate(e=>e.offsetHeight<=innerHeight/2&&e.scrollHeight>e.clientHeight));
  await snap('terms');
  await clk('audit');a(!(await l('prompt').textContent()).includes('航海录'));await clk('withLibrary');
  a((await l('prompt').textContent()).includes('航海录'));a(!(await l('prompt').textContent()).includes('测试参照'));await clk('close');
  const arr=await download('ka-save-book'),unpacked=await p.evaluate(async bytes=>{const {b}=await Edition.unpack(new Blob([new Uint8Array(bytes)]));return [b.pages[0].units[0].zh,b.pages[0].units[0].text,b.log.at(-1).old]},Array.from(arr));
  a.equal(unpacked[0],'多恩在港口看见路标。窗边的镜子。');a.equal(unpacked[1],source);a(unpacked[2].includes('卷一'));
  a((await l('zh').inputValue()).includes('道恩'));
  await fill('text','Am offenen Fenster 〔缺〕 ein Spiegel.');await wait('kb-editor','可供推读');
  await l('text').evaluate(e=>{e.focus();const i=e.value.indexOf('〔缺〕');e.setSelectionRange(i,i+3)});
  await clk('infer');await p.locator('#libraryGuesses button').first().click();
  a.equal(await l('guessValue').inputValue(),'glänzt');await clk('insertGuess');a((await l('memo').inputValue()).includes('第 8 页'));
  a((await l('text').inputValue()).includes('〔推读·glänzt〕'));a(!(await l('witnessText').innerText()).includes('glänzt'));
  await wait('kb-editor','语境相合');
  for(const width of [390,320]){await p.setViewportSize({width,height:845});await l('kb-editor').scrollIntoViewIfNeeded();a(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));if(width===390)await snap('phone')}
  await p.evaluate(()=>KnowledgeStore.notify());await wait('kb-editor','已变动');a.deepEqual(errors,[]);a(backup);
  console.log('PASS offline TSV, main and standalone shared library, private preview, copy, marked inference, original evidence, updates, narrow widths')
 }catch(e){
  console.error(errors,await p.evaluate(()=>['kb-status','msg','err','kb-editor','kb-reader'].map(id=>document.getElementById(id)?.textContent.slice(0,165))));
  await snap('failure');throw e
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
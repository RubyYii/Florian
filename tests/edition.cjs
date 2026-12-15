'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),dir=process.env.FLORIAN_CHECK||fs.mkdtempSync(path.join(require('node:os').tmpdir(),'edition-test-')),name='01_史料校译.html',uri=pathToFileURL(path.join(root,name)).href;
const {create}=require('../tools/assistant.cjs');
const run=async()=>{
fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
let srv,errors=[],posts=[],remote=[];
const enter=async(url=uri)=>{
 const p=await browser.newPage({acceptDownloads:true,offline:url===uri,viewport:{width:1280,height:820}});
 p.setDefaultTimeout(12000);
 p.on('dialog',q=>q.accept());p.on('pageerror',e=>{errors.push(e.message);console.log('error',e.message)});
 await p.route(/https?:\/\//,r=>{if(r.request().url().startsWith('http://127.0.0.1:'))r.continue();else{remote.push(r.request().url());r.abort()}});
 await p.goto(url);await p.waitForFunction(()=>!document.querySelector('#open').disabled);
 assert.equal(await p.textContent('#name'),'城中来信');return p
};
const click=async(p,s)=>{const k=await p.locator('#pageNum').textContent();await p.locator(s).first().click();if(['#next','#prev','#jump'].includes(s))await p.waitForFunction(old=>document.querySelector('#pageNum').textContent!==old,k)};
const action=(p,s)=>p.locator('#modal').getByRole('button',{name:s,exact:true}).click();
const submit=async(p,paths,fail=false)=>{
 await click(p,'#open');await p.setInputFiles('#sourceFiles',paths);await action(p,'打开所选');
 if(!fail)await p.waitForFunction(()=>!document.querySelector('#panel').open);
 else await p.waitForFunction(()=>document.querySelector('#err').textContent&&!document.querySelector('#close').disabled)
};
const dl=async(p,f,file)=>{const [d]=await Promise.all([p.waitForEvent('download'),f()]);const target=path.join(dir,file);await d.saveAs(target);return target};
const by=(p,sel)=>p.locator(sel).inputValue();
try{
 const p=await enter();console.log('offline starter');
 for(const w of [1440,1024,875,768,390,350]){
  await p.setViewportSize({width:w,height:840});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'horizontal '+w)
 }
 await p.setViewportSize({width:1280,height:820});await click(p,'#confirmSource');await click(p,'#approve');
 assert.equal(await p.textContent('#state'),'已复核');
 await p.fill('#text',(await by(p,'#text'))+'!');
 assert.equal(await p.textContent('#state'),'需重核');assert.equal(await p.isDisabled('#approve'),true);
 await click(p,'#next');await click(p,'#segments button:nth-child(2)');await click(p,'#jump');
 assert.equal(await by(p,'#kind'),'原注');assert.equal(await by(p,'#label'),'17');
 await click(p,'#next');await click(p,'#segments button:nth-child(3)');await click(p,'#confirmSource');
 assert.match(await p.textContent('#msg'),/结论/);assert.equal(await p.isDisabled('#approve'),true);
 await p.fill('#decision','自拟案例，保留不一致');await click(p,'#confirmSource');
 assert.equal(await p.textContent('#state'),'待翻译');
 await click(p,'#export');await action(p,'德中对照复核稿');assert.match(await p.textContent('#err'),/没有复核/);await click(p,'#close');
 await click(p,'#batch');const prompt=await p.textContent('#prompt');assert(!prompt.includes('data:image'));const {items}=JSON.parse(prompt.slice(prompt.indexOf('\n{\n')+1));
 await p.fill('#reply','{"rows":[]}');await action(p,'检查并预览');assert.match(await p.textContent('#err'),/不齐/);
 await p.fill('#reply',JSON.stringify({rows:items.map(x=>({id:x.id,text:'可复核的练习译稿。'}))}));await action(p,'检查并预览');assert.equal(await by(p,'#zh'),'');await action(p,'采用为待核草稿');
 assert.equal(await by(p,'#zh'),'可复核的练习译稿。');assert.equal(await p.textContent('#state'),'待核译');
 const sample=await dl(p,()=>click(p,'#save'),'test.fedit');
 const z=fs.readFileSync(sample);z[z.length-44]^=1;fs.writeFileSync(path.join(dir,'bad.fedit'),z);
 await submit(p,path.join(dir,'bad.fedit'),true);assert.match(await p.textContent('#err'),/原件校验/);await click(p,'#close');assert.equal(await by(p,'#zh'),'可复核的练习译稿。');
 await submit(p,sample);await click(p,'#next');await click(p,'#segments button:last-child');assert.equal(await by(p,'#zh'),'可复核的练习译稿。');console.log('links, stale, doubt, blocked export, invalid batch, save/open, integrity OK');
 await click(p,'#recognize');await p.locator('#stop').waitFor({state:'hidden',timeout:60000});
 console.log('ocr',await p.textContent('#msg'));assert.equal(await p.locator('#candidates pre').count(),2);
 const old=await by(p,'#text');await click(p,'#queue');await click(p,'#stop');await p.locator('#stop').waitFor({state:'hidden'});assert.equal(await by(p,'#text'),old);
 const png=await p.locator('#leaf').evaluate(c=>c.toDataURL().split(',')[1]);
 const file=path.join(dir,'train.png');fs.writeFileSync(file,Buffer.from(png,'base64'));
 await submit(p,file);const rect=await p.locator('#leaf').boundingBox();
 await click(p,'#crop');await p.mouse.move(rect.x+rect.width*.06,rect.y+rect.height*.27);await p.mouse.down();await p.mouse.move(rect.x+.95*rect.width,rect.y+.54*rect.height,{steps:6});await p.mouse.up();
 await p.waitForFunction(()=>parseFloat(document.querySelector('#boxes button').style.width)<95);
 await p.fill('#label','附页');await p.fill('#text','Wir lesen.');await click(p,'#confirmSource');await p.fill('#zh','我们阅读。');await click(p,'#approve');
 await click(p,'#export');const output=await dl(p,()=>action(p,'德中对照复核稿'),'checked.txt');assert.match(fs.readFileSync(output,'utf8'),/我们阅读。/);console.log('offline OCR / abort / crop / confirmed export OK');
 const orig=await browser.newPage();await orig.setContent('<h1>17 Test Seite</h1><p>Lesen und vergleichen.</p><p style="break-before:page">Zweite Seite.</p>');const pdf=path.join(dir,'de.pdf');await orig.pdf({path:pdf});await orig.close();
 await submit(p,pdf);assert.equal(await p.textContent('#pageNum'),'1 / 2');assert.match(await p.textContent('#candidates'),/vergleichen/);await click(p,'#next');assert.match(await p.textContent('#candidates'),/Zweite/);console.log('2 page PDF / text layer OK');
 const f=await dl(p,()=>click(p,'#save'),'pdf.fedit');await submit(p,f);assert.match(await p.textContent('#candidates'),/vergleichen/);
 if(fs.existsSync(path.join(root,'打开工坊.html'))){
  const w=await browser.newPage({offline:true,acceptDownloads:true});w.on('dialog',dlg=>dlg.accept());w.setDefaultTimeout(9000);await w.goto(pathToFileURL(path.join(root,'打开工坊.html')).href+'#1');assert.equal(await w.locator('a[href="01_史料校译.html"]').count(),1);
  await w.setInputFiles('#m1-direct',pdf);await w.waitForFunction(()=>document.querySelector('#m1-feedback').textContent.includes('已打开'));await w.fill('#m1-tr','接续原有译稿');await w.waitForFunction(()=>document.querySelector('#m1-text').value.length>0);const oldfile=await dl(w,()=>w.click('#saveAll'),'prev.florian');await submit(p,oldfile);assert((await by(p,'#text')).length>0);assert.equal(await by(p,'#zh'),'接续原有译稿');console.log('legacy .florian OK');await w.close()
 }
 srv=create('',async s=>{
  posts.push(s);const arr=JSON.parse(s.slice(s.indexOf('\n{\n')+1));
  return JSON.stringify({rows:arr.items.map(x=>({id:x.id,text:'模拟译文 '+x.kind}))})
 },async()=>true);
 const url=await srv.listen(),a=await enter(url+encodeURIComponent(name));assert.equal(await a.textContent('#mode'),'本机智能版');
 await click(a,'#confirmSource');await click(a,'#translate');await a.check('#withContext');const preview=await a.textContent('#prompt');assert.match(preview,/nächsten/);assert.equal(posts.length,0);
 await action(a,'确认发送这一次');await a.getByRole('button',{name:'采用为待核草稿'}).waitFor();assert.equal(posts.length,1);assert.equal(posts[0],preview);assert(!(await by(a,'#zh')).includes('模拟'));await action(a,'采用为待核草稿');assert.match(await by(a,'#zh'),/模拟/);assert.equal(await a.textContent('#state'),'待核译');
 await click(a,'#audit');await action(a,'确认发送这一次');await action(a,'记入存疑，保留校读稿');assert.equal(await a.textContent('#state'),'存疑');
 assert.equal(posts.length,2);assert.deepEqual(remote,[]);assert.deepEqual(errors,[]);console.log('mock service: preview equality, approval, audit, no external connections OK')
}finally{await browser.close();srv?.server.close()}
};
run().catch(e=>{console.error(e.stack.slice(0,1350));process.exitCode=1})

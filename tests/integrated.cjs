'use strict';
// Only generated data and the distributed exercises. A clean older checkout can be supplied in FLORIAN_PREVIOUS.
const path=require('node:path'), assert=require('node:assert/strict'), fs=require('node:fs');
const {createHash}=require('node:crypto'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const {PDFDocument}=require('../app/vendor/pdf-lib.min.js');
const {create}=require('../tools/assistant.cjs');
const root=path.resolve(__dirname,'..'),url=(home,name='打开工坊.html')=>pathToFileURL(path.join(home,name)).href;
const sha=b=>createHash('sha256').update(b).digest('hex');
const out=process.env.FLORIAN_CHECK||fs.mkdtempSync(path.join(require('node:os').tmpdir(),'florian-qa-'));
fs.mkdirSync(out,{recursive:true});
async function run(){
 const browser=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 let srv;
 const bad=[], watch=async(local='')=>{
  const p=await browser.newPage({acceptDownloads:true,offline:!local,viewport:{width:1420,height:940}});
  p.setDefaultTimeout(23000);
  p.on('dialog',d=>d.accept(d.type()==='prompt'?'自编页底待核':undefined));
  p.on('pageerror',e=>bad.push(e.message));p.on('response',r=>{if(r.status()>=400)bad.push([r.status(),r.url()])});
  await p.route(/^https?:/,r=>local&&r.request().url().startsWith(local)?r.continue():(bad.push(r.request().url()),r.abort()));
  return p
 };
 const start=async(p,dir)=>{await p.goto(url(dir)+'#1');await p.waitForSelector('#m1-paper canvas')};
 const save=async p=>{
  const [d]=await Promise.all([p.waitForEvent('download'),p.click('#saveAll')]);
  return {name:'example.florian',mimeType:'application/octet-stream',buffer:fs.readFileSync(await d.path())}
 };
 const load=async(p,f)=>{
  await p.setInputFiles('#openAll',f);
  await p.waitForFunction(()=>document.querySelector('#projectMsg').textContent.startsWith('已恢复项目'));
 };
 const pos=async p=>p.evaluate(()=>({review:Reader.review(),source:Reader.snapshot(),shelf:Shelf.snapshot(),battle:Campaign.snapshot()}));
 try{
  const older=await watch();await start(older,process.env.FLORIAN_PREVIOUS||root);
  await older.fill('#m1-tr','自编旧练习译文');
  await older.click('#tab2');await older.click('#m2-pin');await older.click('#tab3');
  await older.locator('#cmTicks button').nth(4).click();
  const fixture=await save(older);await older.close();
  const p=await watch();await start(p,root);await load(p,fixture);
  const oldState=await pos(p);assert.equal(oldState.battle.index,4);assert.equal(oldState.source.translations[0],'自编旧练习译文');assert.equal(oldState.shelf.pins.length,1);
  assert.equal(oldState.review.notes.length,0);
  console.log('PASS '+(process.env.FLORIAN_PREVIOUS?'old release → current':'round trip')+' translated exercise, pinned source and scene');
  await p.click('#tab1');await p.fill('#m1-tr','新练习稿');await p.click('#rc-mark');
  assert.equal(await p.locator('#m1-approve').isDisabled(),true);assert.equal((await pos(p)).review.notes.length,1);
  await p.click('#tab2');
  const doc=await PDFDocument.create();
  const pages=Array.from({length:500},(_,i)=>{
   const text='TestLeaf-'+String(i+1).padStart(3,'0');
   doc.addPage([360,280]).drawText(text,{x:20,y:200,size:12});
   return {checked:true,pdf:i+1,printed:String(i+10),raw:text,text}
  });
  const pdf=Buffer.from(await doc.save()),book={key:'QA-500',title:'自编页序',category:'练习',edition:'自编',filename:'example.pdf',sha256:sha(pdf),pages};
  const data=b=>[{name:'example.pdf',mimeType:'application/pdf',buffer:pdf},{name:'example.checked.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({kind:'checked-v1',book:b,seal:sha(JSON.stringify(b))}))}];
  await p.setInputFiles('#m2-load',data(book));await p.locator('#m2-library').filter({hasText:'500 页'}).waitFor();
  await p.fill('#m2-q','TestLeaf-500');await p.press('#m2-q','Enter');await p.click('#m2-pin');
  assert.equal(await p.textContent('#m2-evi'),'TestLeaf-500');assert.equal(await p.isDisabled('#m2-after'),true);
  await p.setInputFiles('#m2-load',data({...book,pages:[...pages,{...pages[0],pdf:501}]}));
  await p.locator('#m2-feedback').filter({hasText:'每册限'}).waitFor();
  assert.equal((await pos(p)).shelf.books[0].pages.length,500);
  await p.click('#tab3');await p.selectOption('#cmLibrary','1');await p.locator('#cmTicks button').nth(2).click();
  const before=await pos(p);assert.equal(before.battle.book,1);assert.equal(before.battle.index,2);
  const saved=await save(p);await p.close();const fresh=await watch();await start(fresh,root);await load(fresh,saved);
  const after=await pos(fresh);
  for(const k of Object.keys(before))assert.equal(sha(JSON.stringify(after[k])),sha(JSON.stringify(before[k])),k);
  console.log('PASS 01 pending note & translation, 02 generated 500-page PDF and last-page search, 501 rejected, 03 switched cases, reloaded all four records');
  await fresh.click('#tab2');assert.equal(await fresh.textContent('#m2-evi'),'TestLeaf-500');
  for(const part of [1,2,3]){
   await fresh.click('#tab'+part);
   for(const width of [320,390,1440]){
    await fresh.setViewportSize({width,height:900});await fresh.waitForTimeout(220);
    assert(await fresh.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'overflow '+part+' at '+width);
   }
  }
  await fresh.close();
  srv=create('',async()=>{throw Error('model disabled')},async()=>true);
  const local=await srv.listen(),loop=await watch(local);
  await loop.goto(local+'#1');await loop.waitForSelector('#m1-paper canvas');
  assert(await loop.evaluate(()=>new Set([...document.querySelectorAll('[id]')].map(e=>e.id)).size===document.querySelectorAll('[id]').length),'duplicate workbench id');
  assert.equal(await loop.locator('a[href="01_史料校译.html"]').count(),1);
  assert.equal(await loop.locator('a[href="03_战役空间对读.html"]').count(),1);
  // Prevent a return to one network round trip per parser-blocking script on Pages.
  const checkScripts=async p=>{
   const scripts=await p.locator('script[src^="app/"]').evaluateAll(nodes=>nodes.map(s=>({src:s.src,defer:s.defer,async:s.async})));
   assert(scripts.length>0);
   for(const script of scripts)assert(script.defer&&!script.async,script.src);
  };
  await checkScripts(loop);
  for(const [name,selector] of [['01_史料校译.html','#leaf'],['03_战役空间对读.html','body'],['字形对照.html','#gx-view .gx-key'],['使用帮助.html','#part1']]){
   await loop.goto(local+encodeURIComponent(name));await loop.waitForSelector(selector,{state:'attached'});assert((await loop.innerText('body')).trim().length>80,name);
   if(name==='01_史料校译.html')await checkScripts(loop);
  }
  for(const name of ['.env','tools/assistant.cjs','backups/test','published.fedit','private/notes.json','data.florian','part.flpart','book.flindex','app/collation/空表.tsv']){
   assert.equal((await fetch(local+encodeURIComponent(name))).status,403,name);
  }
  assert.deepEqual(bad,[]);console.log('PASS offline navigation, unique DOM ids, local service entry points and private path exclusions');
 }finally{srv?.server.close();await browser.close()}
}
run().catch(e=>{console.error(e.stack);process.exitCode=1});

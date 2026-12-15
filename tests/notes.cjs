// 只用自编文字和内存生成的两页 PDF。拦截剪贴板写入，不改系统剪贴板。
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),dest=process.argv[2]||fs.mkdtempSync(path.join(os.tmpdir(),'florian-inline-'));
fs.mkdirSync(dest,{recursive:true});
const engine=process.env.EDGE?'msedge':'chrome',pathFor=n=>path.join(dest,engine+'-'+n);
(async()=>{
 const b=await chromium.launch({channel:engine,headless:true});
 const page=await b.newPage({offline:true,viewport:{width:1440,height:1040},acceptDownloads:true});
 const errors=[],requests=[],id=s=>page.locator('#'+s),click=s=>id(s).click(),fill=(s,t)=>id(s).fill(t);
 const scan=()=>page.evaluate(()=>Reader.snapshot().book);
 const download=async key=>{const [d]=await Promise.all([page.waitForEvent('download'),click(key)]);return d.path()};
 const read=async key=>fs.readFileSync(await download(key),'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
 const next=async key=>{await click(key);await page.waitForFunction(()=>!document.querySelector('#m1-ocr').disabled)};
 page.on('dialog',d=>d.accept());
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack?.slice(0,250))});
 page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
 page.setDefaultTimeout(16000);
 await page.addInitScript(()=>{
  Object.defineProperty(navigator,'clipboard',{value:{write:async items=>{
    const data={};for(const type of items[0].types)data[type]=await (await items[0].getType(type)).text();window.lastWrite=data;
  }}});
 });
 try{
  await page.goto(pathToFileURL(path.join(root,'打开工坊.html')).href);await page.waitForSelector('#m1-paper canvas');
  const pdf=await page.evaluate(async()=>{
    const d=await PDFLib.PDFDocument.create();
    const font=await d.embedFont(PDFLib.StandardFonts.TimesRoman);
    for(const [n,s,text]of [['126','Ein Brief aus dem Garten.','Berlin 1797. S. 42.'],['127','Die zweite Nachricht.','Heft 7, S. 8.']]){
      const p=d.addPage([480,580]);
      function draw(t,x,y,size){p.drawText(t,{x,y,size,font})}
      draw(s,45,482,17);draw(n,45+font.widthOfTextAtSize(s,17),489,10);draw('Am Abend kam der Bote.',45,450,17);
      draw(n,45,84,8);draw(text,62,79,13);
    }
    return Array.from(await d.save());
  });
  await id('m1-direct').setInputFiles({name:'notes-test.pdf',mimeType:'application/pdf',buffer:Buffer.from(pdf)});
  await page.waitForFunction(()=>document.getElementById('m1-feedback').textContent.includes('已打开'));
  const base=await scan();
  const list=await page.evaluate(()=>InlineNotes.analyze(Reader.snapshot().book.pages));
  console.log('PDF text layer',JSON.stringify(base.pages.map(p=>[p.raw,p.noteHints])),list.map(p=>p.plain));
  assert.deepEqual(list.map(p=>p.pairs.length),[1,1]);
  assert(list[0].plain.includes('【注释：Berlin 1797. S. 42.】'));assert(!list[0].plain.includes('126'));
  await page.locator('#fn-more > summary').click();
  await click('fn-copy');await page.waitForFunction(()=>!!window.lastWrite);
  const payload=await page.evaluate(()=>window.lastWrite);
  assert.equal(payload['text/plain'],list.map(v=>v.plain).join('\n\n'));
  assert(payload['text/html'].includes('color:#135e58')&&payload['text/html'].includes('【注释：Heft 7, S. 8.】'));
  assert.equal(await read('fn-txt'),payload['text/plain']);
  const draft=await read('m1-txt'),html=await read('m1-html');
  for(const v of list)assert(draft.includes(v.plain)&&html.includes(v.html));
  assert.deepEqual(await scan(),base);
  await page.evaluate(()=>window.lastWrite=null);await click('fn-this');await page.waitForFunction(()=>!!window.lastWrite);
  assert.equal(await page.evaluate(()=>lastWrite['text/plain']),list[0].plain);
  await fill('m1-text','Ein Ersatz.');await click('rc-undo');
  assert.deepEqual((await scan()).pages[0].noteHints,base.pages[0].noteHints);
  assert.equal(await read('fn-txt'),payload['text/plain']);
  await fill('m1-printed','32');await click('m1-approve');await next('m1-next');
  await fill('m1-printed','33');await click('m1-approve');
  const checked=JSON.parse(await read('m1-checked'));
  assert.equal(checked.book.pages[0].text,base.pages[0].raw);
  assert(!JSON.stringify(checked).includes('noteHints'));await next('m1-prev');
  console.log('PASS automatic PDF layout, clipboard payloads, TXT/HTML, checked source unchanged');
  await fill('m1-text','Der Brief kam am Morgen.?\\n? Berlin 1797. S. 42.'.replace('\\n','\n'));
  await page.locator('#fn-adjust > summary').click();await fill('fn-id','126');
  const select=which=>page.evaluate(which=>{const e=document.querySelector('#m1-text'),i=which?e.value.lastIndexOf('?'):e.value.indexOf('?');e.setSelectionRange(i,i+1)},which);
  await select(false);await click('fn-ref');await select(true);await click('fn-def');
  assert.equal(await id('fn-preview').textContent(),'Der Brief kam am Morgen.【注释：Berlin 1797. S. 42.】');
  const snap=await scan();assert.equal(snap.pages[0].noteHints.length,2);
  const archive=await download('saveAll');
  await select(false);await click('fn-remove');assert.equal((await scan()).pages[0].noteHints.length,1);
  await id('openAll').setInputFiles(archive);
  await page.waitForFunction(()=>document.querySelector('#projectMsg').textContent.includes('已恢复'));
  assert.deepEqual((await scan()).pages[0],snap.pages[0]);
  await page.waitForFunction(()=>document.querySelector('#fn-preview').textContent.includes('【注释：Berlin'));
  await fill('m1-text','Ein Brief ohne Datum.¹ Die Nachricht war kurz.²\n¹ S. 6. Erste Angabe.\n¹ S. 8. Weitere Angabe.\n² Gedruckt im Heft <script>alert(1)</script>.');
  await page.waitForTimeout(300);assert.equal(await page.locator('#fn-preview script').count(),0);
  assert.equal(await page.locator('#fn-preview span').count(),1);
  assert((await id('fn-status').textContent()).includes('待核'));
  await page.locator('#fn-adjust > summary').click();
  await fill('m1-text','Im Mai öffnete sich der Garten.¹ Am frühen Morgen kam der Bote.² Die Gäste blieben bis zum Abend.³\n\n¹ Gartenbuch, S. 12.\n² Brief vom 3. Mai, Blatt 7.\n³ Notiz im Gästebuch.');
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#fn-preview [data-note]').count(),3);
  assert.equal(await id('fn-preview').textContent(),'Im Mai öffnete sich der Garten.【注释：Gartenbuch, S. 12.】 Am frühen Morgen kam der Bote.【注释：Brief vom 3. Mai, Blatt 7.】 Die Gäste blieben bis zum Abend.【注释：Notiz im Gästebuch.】');
  await id('notice').waitFor({state:'hidden'});
  for(const width of [1440,390,320]){
   await page.setViewportSize({width,height:1040});
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await id('m1-notes').screenshot({path:pathFor('inline-'+width+'.png')});
  }
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  console.log('PASS manual mapping, undo, archive, escaped preview, duplicate safeguard, 1440/390/320, offline');
 }catch(e){await page.screenshot({path:pathFor('inline-error.png')});throw e}finally{await b.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});

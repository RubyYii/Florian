// Exercise the bundled example, a fresh French queue and single-model comparison offline.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),dir=path.resolve(process.argv[2]||fs.mkdtempSync(path.join(require('node:os').tmpdir(),'demo17-'))),channel=process.env.EDGE?'msedge':'chrome';
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel}),p=await b.newPage({offline:true,acceptDownloads:true,viewport:{width:1360,height:950}}),bad=[],traffic=[];
 let refuse=false,seen=0;
 p.on('pageerror',e=>{console.log(e.stack);bad.push(e.message)});p.on('request',r=>{if(/^https?:/.test(r.url()))traffic.push(r.url())});
 p.on('dialog',d=>{if(refuse&&d.type()==='confirm'){seen++;return d.dismiss()}return d.accept()});p.setDefaultTimeout(16000);
 const id=k=>p.locator('#'+k),click=k=>id(k).click(),val=k=>id(k).inputValue(),pick=(k,v)=>id(k).selectOption(v);
 const ready=()=>p.waitForSelector('#m1-paper canvas'),saved=()=>p.getByRole('button',{name:'查看本页已存候选'}).click();
 async function shot(name,target,offset){
  await p.locator('#notice').waitFor({state:'hidden'});await p.evaluate(()=>document.fonts.ready);
  await p.locator(target).first().evaluate((e,y)=>window.scrollBy({top:e.getBoundingClientRect().top-y,behavior:'instant'}),offset);
  await p.waitForTimeout(350);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  await p.screenshot({path:path.join(dir,channel+'-'+name+'.png')})
 }
 try{
  await p.goto(pathToFileURL(path.join(root,'打开工坊.html')).href);await ready();
  await click('m1-demo17');await p.waitForFunction(()=>Reader.snapshot().book.key==='GLYPH-17');await ready();
  assert.equal(await p.evaluate(()=>Reader.snapshot().book.pages.length),17);
  const payload=Buffer.from(await p.evaluate(()=>window.florianScriptTrial),'base64');
  assert.equal(require('node:crypto').createHash('sha256').update(payload).digest('hex'),'6a906a3d4577cb699eec240632dfd2b865cd7218aeee427bb6361192edd316f3');
  await saved();assert.equal(await val('pr-pair'),'dual-fra');await shot('desktop','#m1-proof',120);
  await pick('m1-page','13');await ready();await saved();
  assert.equal(await val('pr-pair'),'dual-fas');await shot('rtl','#m1-proof',100);
  await p.setViewportSize({width:390,height:845});await shot('mobile','.pr-detail',116);
  await p.setViewportSize({width:1360,height:950});
  await pick('m1-layout','columns');assert.match(await id('m1-cutInfo').innerText(),/正文先右后左/);
  await pick('m1-lang','fra');assert.match(await id('m1-cutInfo').innerText(),/正文先左后右/);
  await pick('m1-lang','chi_tra_vert');assert.match(await id('m1-cutInfo').innerText(),/正文先右后左/);
  await pick('m1-layout','auto');
  await id('m1-text').fill('Conserver ce texte.');refuse=true;await click('m1-demo17');
  await p.waitForFunction(()=>!document.querySelector('#saveAll').disabled);assert.equal(seen,1);
  assert.equal(await val('m1-text'),'Conserver ce texte.');refuse=false;
  console.log('PASS sample identity, French and Persian recall, reading order, cancel with unsaved text');
  const png=await p.evaluate(()=>{
   const c=document.createElement('canvas');c.width=940;c.height=260;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
   g.fillStyle='#000';g.font='italic 54px Georgia';g.fillText('Une lettre de Marie.',52,90);g.fillText('Les fleurs du jardin.',52,180);return c.toDataURL().split(',')[1]
  });
  await id('m1-code').fill('FR-QA');await id('m1-title').fill('Essai');await id('m1-images').setInputFiles({name:'fr.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await p.waitForFunction(()=>Reader.snapshot().book.key==='FR-QA');await ready();
  await id('bq-desk').evaluate(e=>{for(let v=e;v;v=v.parentNode)if(v.tagName==='DETAILS')v.open=true});
  await pick('bq-model','dual-fra');await click('bq-start');
  await p.waitForFunction(()=>Reader.review().queue?.marks==='D',null,{timeout:60000});await saved();
  assert.equal(await val('pr-pair'),'dual-fra');assert.equal(await val('m1-text'),'');
  await pick('m1-lang','fra');await click('m1-ocr');await id('m1-ocrResult').waitFor({state:'visible',timeout:40000});
  const first=await val('m1-ocrText');assert(first.trim());
  await click('m1-compareOcr');await id('m1-ocrCompareBox').waitFor({state:'visible',timeout:50000});
  assert.equal(await val('m1-lang'),'latin');assert.equal(await val('pr-pair'),'dual-fra');
  assert.equal(await val('refLanguage'),'fra');assert(await p.evaluate(()=>!window.FlorianOCR.latin));
  assert.equal(await val('m1-ocrCompare'),first);await click('m1-swapOcr');
  assert.equal(await val('m1-lang'),'fra');assert.equal(await val('m1-ocrText'),first);assert.equal(await val('m1-text'),'');
  assert.deepEqual(bad,[]);assert.deepEqual(traffic,[]);
  console.log('PASS real French batch pair, single-model compare, swap, unchanged draft, HTTP 0',channel)
 }catch(e){await p.screenshot({path:path.join(dir,channel+'-error.png')});console.error((await p.locator('body').innerText()).slice(0,1100));throw e}
 finally{await b.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1})

// node tests/halle.cjs [optional directory for screenshots]. File URLs and a local preview only.
'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url'),{create}=require('../tools/assistant.cjs');
const root=path.resolve(__dirname,'..'),folder=path.join(root,'示例','halle-1839'),out=process.argv[2];
const assets=require('../示例/halle-1839/sources.json');
const local=f=>pathToFileURL(path.join(root,f)).href;
assert.equal(assets.items.length,17);
assert.equal(assets.rights,'http://creativecommons.org/publicdomain/mark/1.0/');
for(const item of assets.items){
 const file=fs.readFileSync(path.join(folder,item.file));
 assert.equal(crypto.createHash('sha256').update(file).digest('hex'),item.sha256);
 assert.match(item.url,/^https:\/\/api-digital\.ub\.uni-koeln\.de\/iiif\/image\/retro_2488087-5_023764-/);
}
if(out)fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 const service=create('',async()=>{throw Error('No model calls')},async()=>true);
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1400,height:940}}),errors=[];
  const $=s=>p.locator(s),click=s=>$(s).click(),visible=(s,value=true)=>$(s).waitFor({state:value?'visible':'hidden'});
  const shot=async name=>{if(out)await p.screenshot({path:path.join(out,name+'.png'),fullPage:true})};
  const fit=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const esc=async s=>{await p.keyboard.press('Escape');await visible(s,false)};
  const read=async col=>{
   await p.waitForFunction(col=>{
    const img=document.getElementById('scan');
    return img.getAttribute('src')==='示例/halle-1839/'+col+'.jpg'&&img.naturalWidth>2000&&!img.parentElement.hidden;
   },col);
   const info=assets.items.find(a=>a.file===col+'.jpg');
   assert.equal(await $('#sourceImage').getAttribute('href'),info.url);
  };
  const checkMark=async()=>assert.ok(await $('#highlight').evaluate(e=>{
   const a=e.getBoundingClientRect(),b=document.getElementById('stage').getBoundingClientRect();
   return a.width>40&&a.top>=b.top&&a.bottom<=b.bottom&&a.left>=b.left&&a.right<=b.right;
  }));
  p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  await p.goto(local('index.html'));await shot('home');await click('article [href="halle.html"]');
  await visible('.entryImg');await fit();await shot('hall');
  assert.equal(await $('.strip a').count(),8);
  assert.equal(await $('.who').count(),3);
  await p.evaluate(()=>Promise.all(Array.from(document.querySelectorAll('main img,header img'),i=>i.decode())));
  for(const trigger of ['.de .who','.zh .who','.nameSpot']){
   await click(trigger);await visible('#person');
   assert.equal(await $('#name').innerText(),'Eduard Meyen');
   assert.match(await $('#person .refs a').first().getAttribute('href'),/gnd136929834\.html$/);
   await $('.signImg img').evaluate(img=>img.decode());await shot('person');
   await click('.signature');await read(2095);await checkMark();await shot('sign');
   await esc('#viewer');await visible('#person');await esc('#person');
   assert(await $(trigger).evaluate(e=>document.activeElement===e));
  }
  await click('.enlarge');await read('contents');await checkMark();
  assert(await $('.turn').isHidden());await shot('contents');await esc('#viewer');
  await click('.de .where');
  for(let i=0;i<8;i++){
   const n=2081+i*2;
   await read(n);
   assert.equal(await $('#pages').inputValue(),String(n));assert.equal(await $('#prev').isDisabled(),i===0);
   assert.equal(await $('#next').isDisabled(),i===7);
   assert.match(await $('#scanLabel').innerText(),new RegExp(i<4?'261':'262'));
   if(i===0){
    const width=()=>$('#sheet').evaluate(e=>e.offsetWidth);
    const start=await width();await click('#plus');assert(await width()>start);await click('#minus');await click('#fit');assert(await width()<start);
    await click('#fit');await shot('scan');
   }
   if(i<7)await p.keyboard.press('ArrowRight');
  }
  await p.keyboard.press('ArrowLeft');await read(2093);await $('#pages').selectOption('2087');await read(2087);
  await click('#viewer [data-dismiss]');await visible('#viewer',false);
  await click('.numberSpot');await read(2081);await p.goBack();await visible('#viewer',false);
  await click('.plates [data-view="2086"]');await read(2085);await checkMark();await shot('pause');
  await click('#resume');await read(2093);await checkMark();await shot('resume');await esc('#viewer');
  for(const width of [1100,820,670,390,320]){
   await p.setViewportSize({width,height:826});await fit();if(width===390)await shot('hall-phone');
   await click('.zh .where');await read(2081);
   assert(await $('.controls').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
   if(width===390)await shot('scan-phone');await esc('#viewer');
   await click('.line .who');await visible('#person');if(width===390)await shot('person-phone');
   await click('.signature');await read(2095);await checkMark();await esc('#viewer');await esc('#person');
   await click('.plates [data-view="2086"]');await read(2085);await checkMark();await click('#resume');await read(2093);await checkMark();await esc('#viewer');
  }
  await p.goto(local('halle.html')+'#meyen');await visible('#person');await esc('#person');
  await p.goto(local('halle.html')+'#2096');await read(2095);await checkMark();await esc('#viewer');
  await p.goto(local('halle.html')+'#bad');assert.equal(await $('dialog[open]').count(),0);
  await p.goto(local('打开工坊.html')+'#1');await visible('#module1 a[href="halle.html"]');
  assert.deepEqual(errors,[]);
  const url=await service.listen(),q=await browser.newPage();
  await q.route('**/*',r=>r.request().url().startsWith(url)?r.continue():(errors.push('external contact'),r.abort()));
  q.on('pageerror',e=>errors.push(e.message));q.on('response',r=>{if(r.status()>=400)errors.push(r.status())});
  await q.goto(url+'halle.html#meyen');await q.locator('.signature').click();
  await q.locator('#highlight').waitFor({timeout:7000});
  assert.equal(await q.locator('#scan').evaluate(e=>e.naturalWidth),2199);
  assert.ok(await q.locator('.brand').evaluate(a=>a.href.endsWith(encodeURI('打开工坊.html#1'))));
  assert.deepEqual(errors,[]);
  console.log('PASS annual volume: original hashes, three name entry points, contents, signature, eight pairs, focus, keyboard, hashes, widths 320–1400, offline and local server');
 }finally{service.server.close();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

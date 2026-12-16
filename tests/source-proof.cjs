'use strict';
// 只使用程序自建的三页文件。页面中间是独立的 8x8 纯黑 JPEG 2000 图层。
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const P=require('../app/vendor/pdf-lib.min.js');
const url=pathToFileURL(path.resolve(__dirname,'../打开工坊.html')).href;
const channel=process.env.EDGE?'msedge':'chrome';
async function fixture(){
 const doc=await P.PDFDocument.create(),page=doc.addPage([160,160]);
 const tile=Buffer.from('/0//UQApAAAAAAAIAAAACAAAAAAAAAAAAAAACAAAAAgAAAAAAAAAAAABBwEB/1IADAAAAAEAAwQEAAH/XAANQEBISFBISFBISFD/ZAAlAAFDcmVhdGVkIGJ5IE9wZW5KUEVHIHZlcnNpb24gMi41LjT/kAAKAAAAAAAVAAH/k9+ACAeAgID/2Q==','base64');
 const stream=doc.context.stream(new Uint8Array(tile),{Type:'XObject',Subtype:'Image',Width:8,Height:8,ColorSpace:'DeviceGray',BitsPerComponent:8,Filter:'JPXDecode'});
 const key=page.node.newXObject('Square',doc.context.register(stream));
 page.pushOperators(P.pushGraphicsState(),P.concatTransformationMatrix(80,0,0,80,40,40),P.drawObject(key),P.popGraphicsState());
 doc.addPage([160,160]).drawText('PRIVATE-RAW',{size:10,x:20,y:65});
 doc.addPage([160,160]);
 return Buffer.from(await doc.save());
}
async function run(){
 const pdf=await fixture();
 const browser=await chromium.launch({channel,headless:true});
 const p=await browser.newPage({offline:true,acceptDownloads:true,viewport:{width:1400,height:920}});
 const errors=[],network=[];
 p.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('dialog',d=>d.accept(d.type()==='prompt'?'读者复核':undefined));
 p.setDefaultTimeout(12000);
 const l=id=>p.locator('#'+id),click=id=>l(id).click(),fill=(id,t)=>l(id).fill(t),get=id=>l(id).textContent();
 const snapshot=()=>p.evaluate(()=>Shelf.snapshot());
 const settle=()=>p.waitForSelector('#m1-paper canvas',{state:'attached'});
 const search=async q=>{await fill('m2-q',q);await l('m2-q').press('Enter');return p.locator('#m2-hits .hit').count()};
 const page=async n=>{await l('m1-page').selectOption(String(n-1));await settle()};
 const download=async id=>{
  const [d]=await Promise.all([p.waitForEvent('download'),click(id)]);
  return fs.readFileSync(await d.path())
 };
 const exported=async()=>JSON.parse((await download('m2-pack')).toString('utf8'));
 const restore=async buffer=>{
  await p.goto(url.split('#')[0]+'#1');await p.reload();await settle();
  await l('openAll').setInputFiles({name:'saved.florian',mimeType:'application/octet-stream',buffer});
  await p.waitForFunction(()=>document.querySelector('#projectMsg').textContent.includes('已恢复项目'));
  await l('m2-q').waitFor()
 };
 const approve=async(n,t)=>{
  await page(n);await fill('m1-printed',String(90+n));await fill('m1-text',t);
  await fill('m1-tr','PRIVATE-TRANSLATION');await click('m1-approve');
 };
 const square=()=>p.evaluate(()=>{
  const c=document.querySelector('#m1-paper canvas'),g=c.getContext('2d');
  return [g.getImageData(4,4,1,1).data[0],g.getImageData(c.width/2,c.height/2,1,1).data[0]]
 });
 try{
  await p.goto(url);await settle();
  await fill('m1-code','Trial-1');
  await l('m1-direct').setInputFiles({name:'trial.pdf',mimeType:'application/pdf',buffer:pdf});
  await p.waitForFunction(()=>Reader.snapshot().book.key==='Trial-1');await settle();
  assert.deepEqual(await square(),[255,0],'JPEG 2000 layer was lost');
  assert.equal(await l('m1-partial').isVisible(),false);
  await approve(1,'Die Brücke ist frei.');await approve(3,'Der Weg-\nweiſer ist da.');
  assert.ok(await l('m1-send').isDisabled());await click('m1-partial');await l('m2-q').waitFor();
  const first=(await snapshot()).books[0],hash=first.reading;
  assert.deepEqual(first.pages.map(x=>x.pdf),[1,3]);assert.equal(hash.length,64);
  assert.ok(!JSON.stringify(first).includes('PRIVATE-'));
  assert.ok((await get('m2-coverage')).includes('2 / 3'));
  assert.equal(await search('Wegweiser'),1);
  assert.equal(await p.locator('#m2-evi mark').textContent(),'Weg-\nweiſer');
  assert.equal(await get('m2-adjacent'),'');
  await click('m2-before');assert.match(await get('m2-loc'),/Trial-1#1/);await click('m2-pin');
  await click('m2-after');assert.match(await get('m2-loc'),/Trial-1#3/);
  assert.equal(await search('印页 93'),1);
  assert.deepEqual((await exported()).items.map(x=>x.pdf),[1,3]);
  await p.evaluate(()=>{window.askModel=(_,input)=>{window.preview=input}});
  await click('m2-ai');
  const preview=await p.evaluate(()=>window.preview);
  assert.equal(preview.pagesInScope,2);assert.ok(!JSON.stringify(preview).includes('PRIVATE-'));
  console.log('PASS offline JPX, sparse publication, real PDF page numbers, gap, source highlight, preview and export');
  await click('tab1');await page(1);await click('m1-approve');await click('tab2');
  assert.equal(await search('Brücke'),0);assert.equal((await snapshot()).pins.length,0);
  assert.match(await get('m2-coverage'),/暂停/);
  assert.deepEqual((await exported()).items.map(x=>x.pdf),[3]);
  await click('m2-ai');assert.equal(await p.evaluate(()=>window.preview.pagesInScope),1);
  const held=await download('saveAll');
  await click('tab1');await click('m1-reset');await click('tab2');
  assert.equal(await search('Brücke'),0,'switched reader must not restore a withdrawn page');
  await restore(await download('saveAll'));
  assert.equal(await search('Brücke'),0);assert.deepEqual((await snapshot()).suspended,['Trial-1#1']);
  await restore(held);await click('tab1');
  await fill('m1-text','Die Brücke ist nicht frei.');await click('m1-approve');
  await click('tab2');assert.equal(await search('Brücke'),0);await click('tab1');
  await click('m1-partial');await l('m2-q').waitFor();
  assert.notEqual((await snapshot()).books[0].reading,hash);
  assert.equal(await search('nicht frei'),1);assert.equal((await snapshot()).suspended,undefined);
  await click('tab1');await approve(2,'Die Mitte.');
  assert.equal(await l('m1-partial').isVisible(),false);
  assert.equal(JSON.parse((await download('m1-checked')).toString()).kind,'checked-v1');
  await click('m1-send');await l('m2-q').waitFor();
  assert.equal((await snapshot()).books[0].pages.length,3);
  console.log('PASS withdrawal, reader switch, persisted hold, revised reading fingerprint and legacy full-book export');
  await click('m2-reset');
  const packed=await p.evaluate(async data=>{
   const bytes=new Uint8Array(data),file=new Blob([bytes]),E=Edition;
   const b={v:1,title:'试验卷'.repeat(36),edition:'测试版',terms:'',log:[],files:[{name:'trial.pdf',type:'pdf',size:bytes.length,sha:await E.digest(bytes)}],
    pages:[1,2,3].map(n=>Object.assign(E.newPage(0,n),{label:String(90+n)}))};
   const [a,d,c]=b.pages;
   const body=Object.assign(a.units[0],{box:[.2,.2,.6,.5],text:'Die Brücke *)',line:'L1–2',checked:true,zh:'PRIVATE-ZH',memo:'PRIVATE-MEMO'});
   const note=Object.assign(E.unit('原注',[.1,.75,.7,.2]),{mark:'*)',parent:body.id,text:'*) Anfang',checked:true});
   a.units.push(note);
   Object.assign(d.units[0],{text:'PRIVATE-BODY *)',doubt:'PRIVATE-DOUBT'});
   d.units.push(Object.assign(E.unit('原注'),{mark:'*)',text:'*) PRIVATE-CHILD',checked:true,parent:d.units[0].id}));
   Object.assign(c.units[0],{kind:'续注',mark:'*)',parent:note.id,text:'Fortsetzung',checked:true});
   const pack=async()=>Array.from(new Uint8Array(await (await E.pack(b,[file])).arrayBuffer()));
   // 书架只取独立忠实稿，不能把第二层的推读当成原文。旧稿没有忠实稿则跳过推读段。
   body.witness=body.text;body.text='Die 〔推读·PRIVATE-GUESS〕 *)';body.decision='原图已核';
   a.units.push(Object.assign(E.unit(),{text:'〔推读·PRIVATE-OLD〕',checked:true,decision:'旧稿有拟读'}));
   const good=await pack();
   body.checked=false;
   const none=await pack();
   body.detail={radius:1,texts:['a','b'],box:[0,0,1,1]};
   let rejected=false;try{E.validate(b)}catch{rejected=true}
   return {good,none,rejected}
  },Array.from(pdf));
  assert.ok(packed.rejected);
  const feed=arr=>l('m2-edition').setInputFiles({name:'segments.fedit',mimeType:'application/octet-stream',buffer:Buffer.from(arr)});
  await feed(packed.good);
  await p.waitForFunction(()=>Shelf.snapshot().books[0]?.selection?.type==='segments');
  const selected=(await snapshot()).books[0];
  assert.deepEqual(selected.pages.map(x=>x.pdf),[1,1,3]);assert.ok(!JSON.stringify(selected).includes('PRIVATE-'));
  assert.equal(await search('Fortsetzung'),1);
  await p.locator('#m2-linked button').first().click();assert.equal(await get('m2-evi'),'*) Anfang');
  await p.locator('#m2-linked button').filter({hasText:'回到正文'}).click();assert.equal(await get('m2-evi'),'Die Brücke *)');
  await click('m2-view');await p.waitForSelector('#m2-facsimile canvas');
  const stroke=await p.evaluate(()=>Array.from(document.querySelector('#m2-facsimile canvas').getContext('2d').getImageData(400,600,1,1).data));
  assert.deepEqual(stroke,[178,67,22,255]);
  const proof=await exported();
  assert.equal(proof.items[1].region.parent,proof.items[0].region.uid);
  assert.equal(proof.items[2].region.parent,proof.items[1].region.uid);
  assert.ok(!JSON.stringify(proof).includes('PRIVATE-'));
  await feed(packed.none);await p.waitForFunction(()=>document.querySelector('#m2-feedback').textContent.includes('没有可入架'));
  const broken=packed.good.slice();broken[96]^=1;
  await feed(broken);await p.waitForFunction(()=>document.querySelector('#m2-feedback').textContent.includes('校验未通过'));
  assert.equal((await snapshot()).books[0].reading,selected.reading);
  await restore(await download('saveAll'));
  assert.equal(await search('Fortsetzung'),1);assert.equal(await p.locator('#m2-linked button').count(),1);
  for(const width of [390,320]){
   await p.setViewportSize({width,height:850});
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflow '+width);
   assert.ok(await l('m2-q').evaluate(x=>x.getBoundingClientRect().width>210));
  }
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  console.log('PASS segment ancestry, linked continuation, original region, provenance, invalid packages, mobile and re-open, HTTP 0',channel);
 }catch(e){
  for(const id of ['m1-feedback','m2-feedback','projectMsg'])console.log(id,await get(id));
  console.log('page errors',errors,'network',network);
  throw e
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});

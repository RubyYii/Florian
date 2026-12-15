// Offline only. Uses synthetic documents. Run node tests/scan-curve.cjs [screenshot directory].
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {create}=require('../tools/assistant.cjs');
const root=path.resolve(__dirname,'..'),out=process.argv[2],channel=process.env.EDGE?'msedge':'chrome';
async function scanTests(){
 const browser=await chromium.launch({channel}),errors=[];
 let service;
 try{
  const p=await browser.newPage({offline:true,acceptDownloads:true,viewport:{width:1390,height:1950}});
  p.setDefaultTimeout(17000);
  p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('unexpected network request')});
  const el=k=>p.locator('#m1-'+k),paper=p.locator('#m1-paper canvas');
  const click=async k=>el(k).click();
  const snap=async name=>{
   if(!out)return;
   fs.mkdirSync(out,{recursive:true});
   await el('original').evaluate(e=>window.scrollBy(0,e.getBoundingClientRect().top-120));
   await el('original').screenshot({path:path.join(out,channel+'-'+name+'.png'),animations:'disabled'})
  };
  const download=async k=>{
   const [d]=await Promise.all([p.waitForEvent('download'),click(k)]);
   return fs.readFileSync(await d.path())
  };
  const rawHash=()=>paper.evaluate(async c=>{
   const img=c.getContext('2d').getImageData(0,0,c.width,c.height);
   return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',img.data))).join('')
  });
  await p.goto(pathToFileURL(path.join(root,'打开工坊.html')).href+'#1');await paper.waitFor();
  const cases=await p.evaluate(()=>{
   // Known quadratic rules, oppositely bent lines and disjoint ink colours.
   const w=1000,h=1300,canvas=document.createElement('canvas'),g=canvas.getContext('2d');
   canvas.width=w;canvas.height=h;
   const items=[];
   for(const test of ['curved','no-rule','reverse','flat','empty','border','table','broken','shadow']){
    g.fillStyle='white';g.fillRect(0,0,w,h);
    const sign=test==='reverse'?-1:test==='flat'?0:1;
    const center=y=>Math.round(500+sign*(78*((y/h)**2)-25));
    if(test!=='empty'){
     g.fillStyle='#222';g.font='bold 23px Georgia';g.textAlign='center';
     g.fillText('FIELD LETTERS',500,61);
     g.font='21px Georgia';g.textAlign='left';
     for(let n=0;n<33;n++){
      const y=119+34*n;
      for(const side of [-1,1]){
       const text=(side<0?'Red birds fly over the river.':'Blue boats sail into the bay.')+' '+String(n+1).padStart(2,'0');
       g.fillStyle=side<0?'#820f13':'#14397e';
       for(let i=0;i<text.length;i++){
        const dx=(i*13+24)+(side<0?-447:0),dy=sign*Math.round(17*(dx/430)**2);
        g.fillText(text[i],center(y+dy)+dx,y+dy)
       }
      }
     }
     g.fillStyle='#111';
     for(let y=88;y<1240;y++){
      if(['curved','reverse','flat'].includes(test)||(test==='broken'&&y%103>1))g.fillRect(center(y)-1,y,3,1);
      if(test==='table'){g.fillRect(306,y,2,1);g.fillRect(689,y,2,1)}
      if(test==='border')g.fillRect(45,y,3,1);
      if(test==='shadow')g.fillRect(center(y)-9,y,18,1)
     }
    }
    const m=ScanCurve.detect(canvas),v={test,found:!!m};
    if(m){
     const result=ScanCurve.render(m);
     v.report=result.report;
     v.miss=Math.max(...Array.from({length:1130},(_,i)=>Math.abs(center(95+i)-m.rule.pos[95+i])));
     const leaks=(c,side)=>{
      let n=0;const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      for(let i=0;i<a.length;i+=4)if(side*(a[i]-a[i+2])>35)n++;
      return n
     };
     v.leaks=leaks(result.left,-1)+leaks(result.right,1)
    }
    if(items.length<3)v.data=canvas.toDataURL('image/png').split(',')[1];
    items.push(v)
   }
   return items
  });
  console.log('Geometry',cases.map(({data,...r})=>r));
  for(const c of cases){
   if(['curved','reverse','flat','broken'].includes(c.test)){
    assert(c.found,c.test);assert(c.miss<1,c.test);assert.equal(c.leaks,0,c.test);
    if(c.test==='flat')assert(c.report.columns.every(b=>!b.bend&&!b.stretch));
    else assert(c.report.columns.every(b=>b.bend>4),c.test)
   }else assert(!c.found,c.test)
  }
  const files=cases.slice(0,3).map((c,i)=>({name:'test-'+(i+1)+'.png',mimeType:'image/png',buffer:Buffer.from(c.data,'base64')}));
  await el('images').setInputFiles(files);
  const waitPage=page=>p.waitForFunction(n=>document.querySelector('#m1-page').value===String(n-1)&&document.querySelector('#m1-paper canvas')?.height>=1449&&document.querySelector('#m1-currentbook').textContent.includes('test-1'),page);
  await waitPage(1);
  await el('lang').selectOption('eng');
  const original=await rawHash(),pdf=await download('getsource');
  await snap('original');
  await click('correct');await el('processed').waitFor({state:'visible'});
  assert.match(await el('cutInfo').innerText(),/滑块/);
  assert.equal(await el('layout').inputValue(),'columns');
  assert((await el('correctInfo').textContent()).includes('弯行'));
  const report=()=>el('processed').evaluate(e=>JSON.parse(e.dataset.report));
  assert((await report()).drift>50);
  await snap('preview');
  assert(await p.evaluate(()=>{
   const initial=window.confirm;
   try{window.confirm=()=>false;return !window.useSourceForProof()&&!document.getElementById('m1-processed').hidden}
   finally{window.confirm=initial}
  }),'declining the switch to dual reading keeps the corrected preview');
  const png=await download('savePreview');assert.equal(png.subarray(1,4).toString(),'PNG');
  await click('viewOriginal');assert.equal(await p.locator('#m1-paper .curve-guide').count(),1);
  await snap('guide');
  const oldTop=await el('top').inputValue();await el('top').press('ArrowRight');
  assert.notEqual(await el('top').inputValue(),oldTop);
  assert.match(await el('cutInfo').innerText(),/蓝线/);assert(await el('processed').isHidden());
  await click('viewPreview');await el('flatten').uncheck();assert((await report()).columns.every(c=>!c.bend));
  await el('flatten').check();await click('correct');
  assert.equal(await el('layout').inputValue(),'auto');assert(await el('processed').isHidden());assert.equal(await rawHash(),original);
  await click('suggest');assert.equal(await el('correct').getAttribute('aria-pressed'),'true');
  await click('viewPreview');
  for(const width of [390,320]){
   await p.setViewportSize({width,height:1700});
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' px horizontal overflow');
   await snap('narrow-'+width)
  }
  await p.setViewportSize({width:1390,height:1950});
  await click('next');await waitPage(2);assert(await el('processed').isHidden());
  await click('correct');assert.match(await el('correctInfo').textContent(),/未找到/);
  assert.equal(await el('layout').inputValue(),'auto');assert.equal(await el('correct').getAttribute('aria-pressed'),'false');
  await snap('fallback');
  await click('next');await waitPage(3);await click('correct');assert((await report()).drift<-50);
  await el('page').selectOption('0');await waitPage(1);assert.equal(await rawHash(),original);
  await el('text').fill('Existing transcript');await el('batchCurve').locator('summary').click();
  await el('beginCurve').fill('4');await click('runCurve');
  assert.match(await el('batchStatus').textContent(),/范围/);
  await el('beginCurve').fill('1');await click('runCurve');await click('stopCurve');
  await el('runCurve').waitFor({state:'visible'});await p.waitForFunction(()=>!document.querySelector('#m1-runCurve').disabled);
  assert.match(await el('batchStatus').textContent(),/停止/);
  await click('runCurve');await el('stopCurve').waitFor({state:'hidden',timeout:105000});
  console.log('Batch',await el('batchStatus').textContent());
  assert.match(await el('batchStatus').textContent(),/候选 2 页.*跳过第 2 页/);
  const txt=(await download('getBatch')).toString('utf8');
  assert.match(txt,/PDF 第 2 页 · 跳过/);assert.match(txt,/PDF 第 3 页 · 待核对/);
  await click('readBatch');const result=await el('ocrText').inputValue();
  assert(result.length>600);
  assert.equal(await el('text').inputValue(),'Existing transcript');
  assert.deepEqual(await download('getsource'),pdf);assert.equal(await rawHash(),original);
  await snap('batch');
  await click('next');await waitPage(2);
  assert(await el('readBatch').isHidden());assert(await el('ocrResult').isHidden());
  await click('next');await waitPage(3);await click('readBatch');
  await click('ocrApply');assert((await el('text').inputValue()).length>600);
  await click('prev');await waitPage(2);assert.equal(await el('text').inputValue(),'');
  await el('images').setInputFiles([files[1]]);await p.waitForFunction(()=>document.querySelector('#m1-currentbook').textContent.includes('test-2')&&document.querySelector('#m1-paper canvas'));
  assert(await el('batchCurve').isHidden());assert(await el('readBatch').isHidden());
  assert(await el('getBatch').isHidden());
  await p.close();
  service=create('',async()=>{throw Error('no model')},async()=>true);
  const url=await service.listen(),q=await browser.newPage();
  await q.route('**/*',r=>r.request().url().startsWith(url)?r.continue():(errors.push('network'),r.abort()));
  q.on('pageerror',e=>errors.push(e.message));q.on('dialog',d=>d.accept());
  await q.goto(url+'#1');await q.waitForSelector('#m1-paper canvas');
  assert(await q.evaluate(()=>typeof window.ScanCurve?.render==='function'));
  await q.setInputFiles('#m1-images',files[0]);
  await q.waitForFunction(()=>document.querySelector('#m1-paper canvas')?.height>=1449);
  await q.click('#m1-correct');await q.waitForSelector('#m1-processed canvas',{timeout:5000});
  assert.deepEqual(errors,[]);
 }finally{service?.server.close();await browser.close()}
 console.log('PASS',channel,'file + local service, source unchanged, toggles, skipped pages, batch, 320/390');
}
scanTests().catch(e=>{console.error(e.stack);process.exitCode=1});

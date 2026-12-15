// Offline examples at the same entry points as the public site. Exercise text never feeds OCR.
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright'),out=process.argv[2],home=pathToFileURL(path.resolve(__dirname,'..','index.html')).href;
if(out)fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 try{
  const p=await b.newPage({offline:true,viewport:{width:1390,height:960}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  p.setDefaultTimeout(9000);
  const id=k=>p.locator('#m1-'+k),shot=async key=>{if(out)await p.screenshot({path:path.join(out,key+'.png')})};
  for(const code of ['ara','fas']){
   await p.goto(home);await p.locator('article a[href*="demo='+code+'"]').click();
   await id('paper').locator('canvas').waitFor();
   assert.equal(await id('lang').inputValue(),code);
   assert.equal(await id('layout').inputValue(),'columns');
   assert.equal(await id('text').inputValue(),'');
   assert.equal(await id('text').getAttribute('dir'),'rtl');
   assert.equal(await id('reference').getAttribute('lang'),code==='ara'?'ar':'fa');
   assert.ok(await id('ocrResult').isHidden());
   await shot(code+'-start');
   await id('ocr').click();await id('ocrText').waitFor({timeout:70000});
   const value=await id('ocrText').inputValue();
   assert.ok(value.length>15&&/\p{Script=Arabic}/u.test(value));
   assert.equal(await id('text').inputValue(),'');
   await id('practice').locator('summary').click();
   await id('practiceHint').filter({hasText:'识别候选'}).waitFor();
   const source=await id('reference').textContent();
   assert.equal(source.split('\n\n').length,2);
   const normal=v=>v.split('\n').map(s=>s.replace(/[\u200e\u200f\u061c]/g,'').trim()).filter(Boolean);
   const expected=normal(source),actual=normal(value);
   if(expected.length===actual.length)assert.equal(await id('reference').locator('mark').count(),expected.filter((s,i)=>s!==actual[i]).length);
   console.log(code,'unmodified OCR',JSON.stringify(value));
   await id('ocrApply').click();assert.equal(await id('text').inputValue(),value);
   await id('practiceHint').filter({hasText:'转写'}).waitFor();
   await id('original').evaluate(e=>window.scrollBy(0,e.getBoundingClientRect().top-120));await shot(code+'-compare');
   await id('text').fill(source);await id('practiceHint').filter({hasText:'六行练习原文相符'}).waitFor();
   await id('text').fill('X\nY');await id('practiceHint').filter({hasText:'行数'}).waitFor();
   assert.equal(await id('first').textContent(),value);
   for(const width of [390,320]){
    await p.setViewportSize({width,height:820});await id('original').scrollIntoViewIfNeeded();
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'narrow page '+width);
   }
   await p.setViewportSize({width:1390,height:960});
   await id('reset').click();await id('paper').locator('canvas').waitFor();
   assert.ok(await id('practice').isHidden()&&await id('import').isVisible());
   assert.equal(await id('lang').inputValue(),'eng');assert.ok(!p.url().includes('demo='));
  }
  await p.goto(home.replace('index.html',encodeURI('打开工坊.html')+'?demo=unknown#1'));
  await id('paper').locator('canvas').waitFor();assert.ok(await id('practice').isHidden());
  assert.deepEqual(errors,[]);console.log('PASS practice links, default settings, live OCR, comparison, reset and unsupported input');
 }finally{await b.close()}
})().catch(e=>{console.error(String(e.stack).slice(0,680));process.exitCode=1});

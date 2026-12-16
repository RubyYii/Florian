'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),a=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 try{
  const p=await browser.newPage({offline:true,acceptDownloads:true,viewport:{width:1280,height:840}});
  const errors=[],l=id=>p.locator('#'+id),click=id=>l(id).click();
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')});p.on('dialog',d=>d.accept());
  const download=async id=>{const [d]=await Promise.all([p.waitForEvent('download'),click(id)]);return fs.readFileSync(await d.path())};
  await p.goto(pathToFileURL(path.join(__dirname,'..','01_史料校译.html')).href);
  await p.waitForFunction(()=>!document.querySelector('#open').disabled);
  await l('text').fill('Ein 〔缺〕 am Fluß.');
  await p.locator('#witnessPanel summary').click();await click('editWitness');
  await l('witnessEdit').fill('Ein 〔推读·Baum〕 am Fluß.');await click('saveWitness');a.match(await l('err').innerText(),/忠实/);
  await l('witnessEdit').fill('Ein 〔缺〕 am Fluß.');await click('saveWitness');
  await l('text').evaluate(e=>{e.focus();e.setSelectionRange(4,7)});await click('infer');
  await l('guessValue').fill('Baum');await l('guessWhy').fill('仅为演示');await click('insertGuess');
  await l('zh').fill('河边一棵树〔推读·Baum〕。');
  a.equal(await l('witnessText').innerText(),'Ein 〔缺〕 am Fluß.');
  const buffer=await download('save');await click('open');await l('sourceFiles').setInputFiles({buffer,name:'test.fedit',mimeType:'application/octet-stream'});
  await l('modal').getByRole('button',{name:'打开所选'}).click();await p.waitForFunction(()=>!document.querySelector('#panel').open);
  for(const [id,expect]of [['witness','Ein 〔缺〕'],['reading','Ein 〔推读·Baum〕'],['research','河边一棵树〔推读·Baum〕']]){
   await click('export');const text=(await download('exportLayer-'+id)).toString('utf8');a.ok(text.includes(expect));if(id==='witness')a(!text.includes('Baum'))
  }
  for(const width of [390,320]){
   await p.setViewportSize({width,height:820});await click('export');
   a(await l('panel').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
   a(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await click('close')
  }
  a.deepEqual(errors,[]);console.log('PASS 3 independent exports, save/reopen, manual conjecture, rejects supplied witness, narrow screens and no requests')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
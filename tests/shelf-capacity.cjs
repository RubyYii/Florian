'use strict';
// 仅生成自编 PDF 和逐页核对稿，离线验证导入、原件、对读、重开和失败时的原状保留。
const {chromium}=require('playwright'),a=require('node:assert/strict'),{createHash}=require('node:crypto');
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const {PDFDocument}=require('../app/vendor/pdf-lib.min.js');
const sha=b=>createHash('sha256').update(b).digest('hex');
const file=(name,buffer,mimeType='application/octet-stream')=>({name,buffer,mimeType});
async function pair(i,key='BK-'+i){
 const pdf=await PDFDocument.create(),page=pdf.addPage([300,400]);
 page.drawText('Test volume '+i,{x:40,y:300});
 const raw=Buffer.from(await pdf.save()),filename=key+'.pdf';
 const book={key,title:'河道录 '+i,edition:'自编第 '+i+' 卷',category:'测试',filename,sha256:sha(raw),
  pages:[{pdf:1,printed:String(i),checked:true,text:'渡口记载 第 '+i+' 卷',raw:''}]};
 const data={kind:'checked-v1',book,seal:sha(JSON.stringify(book))};
 return [file(filename,raw,'application/pdf'),file(key+'.checked.json',Buffer.from(JSON.stringify(data)),'application/json')]
}
async function run(){
 const browser=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 const p=await browser.newPage({offline:true,acceptDownloads:true,viewport:{width:1320,height:920}});
 p.setDefaultTimeout(12000);
 const errors=[],l=id=>p.locator('#'+id),click=id=>l(id).click(),wait=(id,t)=>l(id).filter({hasText:t}).waitFor();
 const snapshot=()=>p.evaluate(()=>[Shelf.snapshot(),[...originals.keys()]]);
 const download=async id=>{
  const [d]=await Promise.all([p.waitForEvent('download'),click(id)]);
  return fs.readFileSync(await d.path())
 };
 const search=async q=>{await l('m2-q').fill(q);await l('m2-q').press('Enter')};
 const screenshot=async name=>{
  if(process.env.FLORIAN_CHECK)await p.screenshot({path:path.join(process.env.FLORIAN_CHECK,name+'.png')})
 };
 p.on('dialog',d=>d.accept());p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 try{
  await p.goto(pathToFileURL(path.resolve(__dirname,'../打开工坊.html')).href+'#2');
  await l('m2-q').waitFor();
  const pairs=await Promise.all(Array.from({length:64},(_,i)=>pair(i+1)));
  await l('m2-load').setInputFiles([...pairs.map(x=>x[0]),...pairs.map(x=>x[1]).reverse()]);
  await wait('m2-library','64 份资料');
  await search('渡口记载');a.equal(await p.locator('#m2-hits .hit').count(),64);
  await search('第 1 卷');await click('m2-pin');await search('第 64 卷');await click('m2-pin');
  a.equal(await p.locator('#m2-cards article').count(),2);
  await screenshot('shelf64');
  const saved=await download('saveAll'),manifest=JSON.parse(saved.subarray(12,12+saved.readUInt32LE(8)));
  a.equal(manifest.data.shelf.books.length,64);a.equal(manifest.data.files.length,65);
  await p.reload();await l('openAll').setInputFiles(file('64.florian',saved));await wait('projectMsg','已恢复项目');
  a.equal(await p.locator('#m2-cards article').count(),2);
  await wait('m2-evi','第 64 卷');await click('m2-view');await p.waitForSelector('#m2-facsimile canvas');
  a.deepEqual(await download('m2-getsource'),pairs[63][0].buffer);
  await click('m2-view');
  a.equal(await p.evaluate(async()=> (await Knowledge.current()).rows.length),64);
  console.log('PASS 64 pairs in one batch, 65 originals, all hits, two pins, reload, render, PDF bytes and knowledge preview');
  const before=await snapshot(),bad=await pair(66,'BK-1');
  await l('m2-load').setInputFiles([...await pair(65),...bad]);await wait('m2-feedback','已配对另一份资料');
  a.deepEqual(await snapshot(),before);
  const corrupt=Buffer.from(saved);corrupt[corrupt.length-1]^=1;
  await l('openAll').setInputFiles(file('bad.florian',corrupt));await wait('projectMsg','原 PDF 有变化');
  a.deepEqual(await snapshot(),before);
  await click('tab1');await l('m1-code').fill('Extra65');
  await l('m1-direct').setInputFiles((await pair(65))[0]);await p.waitForFunction(()=>Reader.snapshot().book.key==='Extra65');
  await l('m1-printed').fill('65');await l('m1-text').fill('新核渡口记载');await click('m1-approve');await click('m1-send');
  await wait('m2-library','65 份资料');await wait('m2-evi','新核渡口记载');
  const next=await download('saveAll');
  a.equal(JSON.parse(next.subarray(12,12+next.readUInt32LE(8))).data.files.length,65);
  await p.reload();await l('openAll').setInputFiles(file('65.florian',next));
  await wait('projectMsg','已恢复项目');await wait('m2-library','65 份资料');
  await search('渡口记载');a.equal(await p.locator('#m2-hits .hit').count(),65);
  // 只模拟原件大小，不生成几百 MiB 的测试数据。超限时仍可用原文，保存必须拒绝。
  await p.evaluate(()=>{
   for(const b of Shelf.snapshot().books.slice(0,3))originals.set(b.sha256,{size:110*1024**2})
  });
  await search('第 1 卷');await wait('m2-coverage','无法整包保存');await wait('m2-evi','第 1 卷');
  await click('saveAll');await wait('projectMsg','项目原件合计过大');
  console.log('PASS simulated 330 MiB of PDF metadata, warning, local search and save refusal');
  a.deepEqual(errors,[]);
  console.log('PASS rejected conflicting batch and corrupted last PDF without mutation, appended from 01, reused reader PDF, 65 books reopened offline');
 }catch(e){
  console.error(await p.evaluate(()=>['m2-library','m2-feedback','m2-answer','projectMsg','m1-feedback'].map(k=>document.getElementById(k)?.textContent)),errors);
  await screenshot('shelf-error');throw e
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});

'use strict';
// node tests/project-volumes.cjs [--large]。使用真正的未压缩 PDF 数据，以文件路径传入浏览器。
const {chromium}=require('playwright'),a=require('node:assert/strict'),{createHash}=require('node:crypto');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os'),{pathToFileURL}=require('node:url');
const {PDFDocument}=require('../app/vendor/pdf-lib.min.js');
const sha=b=>createHash('sha256').update(b).digest('hex');
const large=process.argv.includes('--large'),MiB=1024**2;
const folder=fs.mkdtempSync(path.join(process.env.FLORIAN_CHECK||os.tmpdir(),'f-volumes-'));
const out=name=>path.join(folder,name);
async function pair(i,n){
 const pdf=await PDFDocument.create(),key='Test-'+i,filename=key+'.pdf';
 pdf.addPage([300,400]).drawText('Test volume '+i,{x:40,y:300});
 pdf.context.register(pdf.context.stream(new Uint8Array(n*MiB).fill(i)));
 const raw=await pdf.save({useObjectStreams:false});a(raw.length>n*MiB);
 const book={key,title:'河道录 '+i,edition:'自编第 '+i+' 卷',category:'测试',filename,sha256:sha(raw),
  pages:[{pdf:1,printed:String(i),checked:true,text:'渡口记载 第 '+i+' 卷',raw:''}]};
 const f=out(filename),g=out(key+'.checked.json');
 fs.writeFileSync(f,raw);fs.writeFileSync(g,JSON.stringify({kind:'checked-v1',book,seal:sha(JSON.stringify(book))}));
 return {f,g,hash:book.sha256}
}
async function run(){
 const browser=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 const context=await browser.newContext({offline:true,acceptDownloads:true,viewport:{width:1320,height:920}}),p=await context.newPage();
 p.setDefaultTimeout(large?90000:16500);
 const errors=[],l=id=>p.locator('#'+id),click=id=>l(id).click(),wait=(id,t)=>l(id).filter({hasText:t}).waitFor();
 const download=async b=>{
  const [d]=await Promise.all([p.waitForEvent('download'),b.click()]);
  const f=out(d.suggestedFilename());await d.saveAs(f);return f
 };
 const start=pathToFileURL(path.resolve(__dirname,'../打开工坊.html')).href+'#2';
 const key=()=>p.evaluate(()=>Reader.snapshot().book.key);
 const open=async(files,msg)=>{
  await l('openAll').setInputFiles(files);await wait('projectMsg',msg);
  await p.waitForFunction(()=>!document.getElementById('saveAll').disabled)
 };
 const check=async()=>{
  a.equal(await key(),'Independent');
  a.deepEqual(await p.evaluate(()=>[...originals.keys()].sort()),docs.map(v=>v.hash).sort());
  await l('m2-q').fill('第 2 卷');await l('m2-q').press('Enter');await wait('m2-evi','第 2 卷')
 };
 const docs=[];
 p.on('dialog',d=>d.accept());p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 try{
  await p.goto(start);await l('m2-q').waitFor();
  for(let i=1;i<=4;i++)docs.push(await pair(i,large?(i<4?100:30):5));
  const sizes=docs.map(v=>fs.statSync(v.f).size);
  const size=sizes.reduce((x,y)=>x+y);a.equal(size>320*MiB,large);console.log('PDF bytes',sizes,size);
  await l('m2-load').setInputFiles(docs.slice(0,3).flatMap(v=>[v.f,v.g]));await wait('m2-library','3 份资料');
  a.equal(await l('m2-coverage').isVisible(),false);
  await click('tab1');await l('m1-code').fill('Independent');await l('m1-direct').setInputFiles(docs[3].f);
  await p.waitForFunction(()=>Reader.snapshot().book.key==='Independent');
  await click('tab2');await l('m2-q').fill('第 1 卷');await l('m2-q').press('Enter');await wait('m2-evi','第 1 卷');
  let whole;
  if(large){
   await wait('m2-coverage','无法整包保存');await wait('projectSize','需处理');
   console.log('before saving:',await l('m2-coverage').textContent());
   await click('saveAll');await wait('projectMsg','项目原件合计过大')
  }else{
   whole=await download(l('saveAll'));await click('projectCenter')
  }
  await wait('storePdfs','4 份原件');a.equal(await l('storageFull').isDisabled(),large);
  await l('storeStep').selectOption(large?'256':'16');await click('storeSplit');
  const parts=p.locator('#storeParts button');await parts.nth(1).waitFor();a.equal(await parts.count(),2);
  if(process.env.FLORIAN_CHECK)await p.screenshot({path:path.join(process.env.FLORIAN_CHECK,'volumes.png')});
  const v1=await download(parts.first()),v2=await download(parts.last()),index=await download(l('storeIndex'));
  const n=size+fs.statSync(index).size;
  if(whole)a.equal(fs.statSync(whole).size,n);
  a.equal(await l('storeTotal').textContent(),await p.evaluate(n=>ProjectFiles.label(n),n));
  console.log('total',n,'volumes',[v1,v2].map(f=>fs.statSync(f).size),'index',fs.statSync(index).size);
  await click('storageClose');
  if(!large){
   // 只模拟大小，原件总量尚不到 320 MiB，加入文字记录才超过。
   await p.evaluate(()=>{
    let n=0;
    for(const h of originals.keys())originals.set(h,{size:80*1024**2-(n++?0:2048)});
    changed()
   });
   await wait('projectSize','需处理');await wait('m2-coverage','无法整包保存');await click('saveAll');
   await wait('projectMsg','项目含记录超过 320 MiB');await click('storageClose');
   console.log('PASS simulated boundary: records alone push the project over 320 MiB')
  }
  await p.reload();await l('m2-q').waitFor();
  const original=await key();a.notEqual(original,'Independent');
  await open([v2],'缺第 1 卷');a.equal(await key(),original);
  await open([v2,v2],'卷重复');a.equal(await key(),original);
  if(!large){
   const wrong=out('wrong.flpart'),body=fs.readFileSync(v2),pos=body.indexOf('"id":"')+6;
   a(pos>6);body[pos]=body[pos]===48?49:48;fs.writeFileSync(wrong,body);
   await open([v1,wrong],'混入');a.equal(await key(),original);
   const bad=fs.readFileSync(v2);bad[bad.length-36]^=1;fs.writeFileSync(wrong,bad);
   await open([v1,wrong],'原 PDF 有变化');a.equal(await key(),original);
  }
  await open([v2,v1],'已恢复项目');await check();console.log('volumes verified');
  await p.reload();await l('m2-q').waitFor();
  const files=docs.map(v=>v.f),renamed=out('renamed.pdf');fs.copyFileSync(files[0],renamed);
  const fd=fs.openSync(files[0],'r+');fs.writeSync(fd,Buffer.from('!'),0,1,4);fs.closeSync(fd);
  await open([index,...files],'缺少或版本不符');a.equal(await key(),original);
  if(large){
   await open([index,renamed,...files.slice(1)],'已恢复项目')
  }else{
   await click('projectCenter');await p.locator('#storeLink summary').click();
   await l('linkIndex').setInputFiles(index);await l('linkPDF').setInputFiles([renamed,...files.slice(1)]);
   await wait('linkCount','4 份 PDF');await click('linkRead');await wait('projectMsg','已恢复项目')
  }
  await check();
  if(large){
   // 测试文件都是本次生成的。关掉原编辑页，将四份项目原件改名，再用同一浏览器的新页面恢复。
   await click('tab1');await l('m1-tr').fill('换页前的译稿');
   await click('projectCenter');await click('storageHistory');await l('main-auto').check();
   await p.locator('#main-versions .fr-version').first().waitFor();
   await click('storageClose');await l('m1-tr').fill('原件移走后仍应保留的译稿');
   await click('projectCenter');await click('storageHistory');await click('main-now');
   await p.locator('#main-versions .fr-version').nth(1).waitFor();
   const used=await p.evaluate(async()=>{
    const db=await new Promise((ok,no)=>{const q=indexedDB.open('florian-recovery-1');q.onsuccess=()=>ok(q.result);q.onerror=no});
    const raw=await new Promise((ok,no)=>{const q=db.transaction('originals').objectStore('originals').getAll();q.onsuccess=()=>ok(q.result);q.onerror=no});
    db.close();return raw.map(v=>v.size)
   });
   a.equal(used.length,4);a.equal(used.reduce((a,b)=>a+b),size);
   await p.close();
   for(const [i,f]of [renamed,...files.slice(1)].entries())fs.renameSync(f,out('moved-'+i+'.bin'));
   const fresh=await context.newPage();fresh.setDefaultTimeout(90000);
   fresh.on('pageerror',e=>errors.push(e.message));fresh.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
   await fresh.goto(start);await fresh.click('#projectCenter');await fresh.click('#storageHistory');
   const latest=fresh.locator('#main-versions .fr-version').first();
   await latest.waitFor();a(!await fresh.locator('#main-auto').isChecked());
   await latest.getByText('恢复').click();await fresh.locator('#projectMsg').filter({hasText:'已恢复项目'}).waitFor();
   a.equal(await fresh.locator('#m1-tr').inputValue(),'原件移走后仍应保留的译稿');
   a.equal(await fresh.evaluate(()=>Reader.snapshot().book.key),'Independent');
   a.deepEqual(await fresh.evaluate(()=>[...originals.keys()].sort()),docs.map(v=>v.hash).sort());
   await fresh.click('#tab2');await fresh.fill('#m2-q','第 3 卷');await fresh.press('#m2-q','Enter');
   await fresh.locator('#m2-evi').filter({hasText:'第 3 卷'}).waitFor();
   if(process.env.FLORIAN_CHECK)await fresh.screenshot({path:path.join(process.env.FLORIAN_CHECK,'large-restored.png')});
   await fresh.click('#m2-view');await fresh.waitForSelector('#m2-facsimile canvas');
   await fresh.locator('#m2-facsimile canvas').scrollIntoViewIfNeeded();
   if(process.env.FLORIAN_CHECK)await fresh.screenshot({path:path.join(process.env.FLORIAN_CHECK,'large-original.png')});
   console.log('PASS closed editor and renamed sources; restored newest translation, shelf and hashes; 2 versions share 4 originals:',size)
  }
  a.deepEqual(errors,[]);console.log('PASS',large?'large':'normal','split, rejoin, rejection, relink, search')
 }catch(e){if(!p.isClosed())console.log(await l('projectMsg').textContent().catch(()=>''));throw e}
 finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{
 for(const f of fs.readdirSync(folder))fs.unlinkSync(out(f));fs.rmdirSync(folder)
});

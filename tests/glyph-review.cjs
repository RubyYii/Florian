// 仅用自编材料走离线校读与本地服务。测试模型给定读数，字形分类单独穷举。
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('path'),os=require('os'),assert=require('assert/strict'),{pathToFileURL}=require('url');
const root=path.resolve(__dirname,'..'),dir=process.argv[2]?path.resolve(process.argv[2]):fs.mkdtempSync(path.join(os.tmpdir(),'florian-glyphs-'));
const channel=process.env.EDGE?'msedge':'chrome';
(async()=>{
 const b=await chromium.launch({channel}),p=await b.newPage({offline:true,acceptDownloads:true,viewport:{width:1440,height:960}}),errors=[],traffic=[];
 const id=k=>p.locator('#'+k),click=k=>id(k).click(),fill=(k,v)=>id(k).fill(v),value=k=>id(k).inputValue(),press=(k,v)=>id(k).selectOption(v),snap=n=>p.screenshot({path:path.join(dir,n+'.png')});
 p.setDefaultTimeout(12000);p.on('dialog',d=>d.accept());p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().startsWith('http'))traffic.push(r.url())});
 let service;
 try{
 await p.goto(pathToFileURL(path.join(root,'打开工坊.html')).href);await p.waitForSelector('#m1-paper canvas');
 const exercise=await p.evaluate(()=>{
  const f=FrakturProof,tests=[];
  for(const [n,group] of f.groups.entries()){
   if(n>5)break;
   const set=n===0?['ſ','s','f']:group[1];
   for(const a of set)for(const b of set)if(a!==b)tests.push([a,b,f.classify('da'+a+'en','da'+b+'en').includes(n)])
  }
  for(const [a,b,n] of [['tröften','tröſten',0],['buﬅen','buften',0],['Geſchidte','Geſchibte',3],['Necht','Recht',1],['Theofrit','Theokrit',6],['bat','hat',8],['meinen','meiuen',7],['Adolf','Avolf',9],['Schluß','S<luß',11],['ck','>',11],['leßtlich','letztlich',12],['III.','111.',13],['Individualitäten','Jndividualitäten',13],['Mögen','Mogen',16],['Von','Bon',15],['1589','1889',17],['abend','Abend',f.groups.length-1],['Buch','Buck',11],['Erne','Enne',7],['„Recht“','Necht.',1],['i','j',18],['u','v',19],['ſ','t',20],['F','S',21],['a','o',22],['U','V',23],['ﬂ','ſl',0],['ſz','ſs',12]])tests.push([a,b,f.classify(a,b).includes(n)]);
  for(const token of ['für','Fuß','weiß','läßt','1.','baß','Buſen','tröſten','beſtimmt','feine'])tests.push([token,token,!f.classify(token,token).length]);
  const a=f.align({text:'Die Sonne und der Mond.'},{text:'Die Sonne der Mond.'});
  tests.push(['gap','und',a.length===5&&a[2].a?.text==='und'&&!a[2].b&&a[3].a?.text===a[3].b?.text]);
  return tests
 });
 assert.deepEqual(exercise.filter(x=>!x[2]),[]);console.log('PASS',exercise.length,'tests, all six groups both ways; known negatives and gap alignment');
 await p.locator('#alphabet > summary').click();
 for(const lang of ['eng','deu','lat','ita','rus','fra','nor','nld','pol','spa','por','jpn']){
  await press('m1-lang',lang);assert.equal(await value('refLanguage'),lang)
 }
 await press('m1-lang','deu_latf');await p.locator('#alphabet').evaluate(e=>e.scrollIntoView({block:'start'}));await p.evaluate(()=>document.fonts.ready);await snap(channel+'-embedded');
 await fill('m1-text','tröften für Fuß');await p.evaluate(()=>document.querySelector('#m1-text').setSelectionRange(3,4));
 await p.locator('[data-glyph="ſ"]').first().click();assert.equal(await value('m1-text'),'tröften für Fuß');await p.locator('.gx-action').first().click();
 assert.equal(await value('m1-text'),'tröſten für Fuß');
 await p.evaluate(()=>document.querySelector('#m1-text').setSelectionRange(3,4));await press('gx-mode','reading');await p.locator('.gx-action').first().click();assert.equal(await value('m1-text'),'trösten für Fuß');
 await press('refLanguage','jpn');await fill('gx-search','U+1B002');await p.evaluate(()=>document.querySelector('#m1-text').setSelectionRange(0,1));await p.locator('.gx-action').first().click();assert.equal(await value('m1-text'),'𛀂rösten für Fuß');
 console.log('PASS embedded guided replacements and split long s / f / ß + hentaigana');
 await p.evaluate(()=>{
  const lines=['tröften für Fuß bat Recht. Kinn Abend und lesen.','tröſten für Fuß bat Necht. Rinn Abend und lesen.'];
  window.FrakturEngine={async run(){return lines.map((text,i)=>({code:i?'fraktur':'deu_latf',text,words:[],ms:1}))}}
 });
 const old=await value('m1-text');await click('pr-run');await p.waitForSelector('.pr-panel');assert.equal(await value('m1-text'),old);
 await fill('pr-find','trö');await p.getByRole('button',{name:'存疑，稍后查',exact:true}).click();await press('pr-kind','doubt');
 assert.match(await p.locator('.pr-detail').innerText(),/tröſten/);assert.equal(await value('m1-text'),old);
 await p.getByRole('button',{name:'已看，保留现状',exact:true}).click();assert.match(await p.locator('.pr-detail').innerText(),/没有匹配项/);
 await press('pr-kind','diff');await fill('pr-find','');
 await p.locator('.pr-panel > details > summary').click();await click('pr-adopt-0');await fill('pr-find','trö');await click('pr-change');assert.equal(await value('m1-text'),'tröſten für Fuß bat Recht. Kinn Abend und lesen.');
 await press('pr-kind','same');await fill('pr-find','bat');await fill('pr-own','hatte');await click('pr-put');
 await press('pr-kind','diff');await fill('pr-find','Kinn');await click('pr-change');
 const finalText='tröſten für Fuß hatte Recht. Rinn Abend und lesen.';assert.equal(await value('m1-text'),finalText);
 await press('pr-kind','done');await click('pr-change');assert.match(await value('m1-text'),/Kinn/);await click('pr-change');assert.equal(await value('m1-text'),finalText);
 assert.equal(await id('m1-first').textContent(),'tröften für Fuß bat Recht. Kinn Abend und lesen.');
 assert(!await p.evaluate(()=>Reader.snapshot().book.pages[0].checked));
 const [log]=await Promise.all([p.waitForEvent('download'),click('pr-export')]);const out=JSON.parse(fs.readFileSync(await log.path(),'utf8'));
 assert.equal(out.pairs.filter(r=>r.decision).length,3);assert.equal(out.sha256,await p.evaluate(()=>Reader.snapshot().book.sha256));
 await press('pr-kind','all');await fill('pr-find','für');await fill('m1-text',finalText+'x');assert.equal(await id('pr-own').count(),0);
 await fill('m1-text',finalText);const [d]=await Promise.all([p.waitForEvent('download'),click('saveAll')]);await click('m1-next');await p.waitForSelector('#m1-paper canvas');assert(!await p.locator('.pr-panel').isVisible());
 await id('openAll').setInputFiles(await d.path());await p.waitForFunction(()=>document.querySelector('#projectMsg').innerText.includes('已恢复'));assert.equal(await value('m1-text'),finalText);assert((await id('m1-log').textContent()).includes('bat → hatte'));
 assert((await id('m1-first').textContent()).includes('tröften'));console.log('PASS apply, length-changing edit, stale state, temporary report, archive + reopen, raw OCR unchanged');
 for(const w of [390,320]){await p.setViewportSize({width:w,height:850});await p.locator('#alphabet').evaluate(e=>e.open=true);await p.locator('#alphabet').evaluate(e=>e.scrollIntoView({block:'start'}));await snap(channel+'-embed-'+w);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false)}
 assert.deepEqual(errors,[]);assert.deepEqual(traffic,[]);
 const {create}=require(path.join(root,'tools/assistant.cjs'));service=create('',async()=>{throw Error('must not make API calls')},async()=>true);const url=await service.listen();
 const local=await b.newPage();local.on('pageerror',e=>errors.push(e.message));await local.goto(url);await local.waitForSelector('#pr-run');assert(await local.evaluate(()=>!!window.FrakturEngine));
 const url2=await local.locator('#scriptSources a').evaluate(a=>a.href);await local.goto(url2);await local.waitForSelector('#gx-view .gx-key');
 assert.deepEqual(errors,[]);console.log('PASS offline file and 127.0.0.1 launch, no external requests');
 fs.writeFileSync(path.join(dir,channel+'-review-results.json'),JSON.stringify({channel,exercise,errors,traffic},null,2))
 }catch(e){console.log('errors',errors);await snap('test-error');throw e}finally{service?.server.close();await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

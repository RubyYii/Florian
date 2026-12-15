// 仅用合成读数。真 OCR 另由 ink 和 book-queue 核验。
const {chromium}=require('playwright'),assert=require('assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),{pathToFileURL}=require('node:url');
const dir=process.argv[2]?path.resolve(process.argv[2]):fs.mkdtempSync(path.join(os.tmpdir(),'fl-read-')),app=path.resolve(__dirname,'..');
fs.mkdirSync(dir,{recursive:true});
const channel=process.env.EDGE?'msedge':'chrome';
(async()=>{
 const b=await chromium.launch({channel}),p=await b.newPage({offline:true,acceptDownloads:true,viewport:{width:1410,height:1020}}),errors=[],traffic=[],passed=[];
 const id=k=>p.locator('#'+k),click=k=>id(k).click(),value=k=>id(k).inputValue(),fill=(k,v)=>id(k).fill(v),select=(k,v)=>id(k).selectOption(v);
 const say=s=>{console.log('PASS',s);passed.push(s)},snap=n=>p.screenshot({path:path.join(dir,channel+'-rev-'+n+'.png')});
 const download=async k=>{const [d]=await Promise.all([p.waitForEvent('download'),click(k)]);return d.path()};
 const old=()=>p.evaluate(()=>Reader.snapshot()),log=()=>p.evaluate(()=>Reader.review()),ready=()=>p.waitForSelector('#m1-paper canvas');
 const open=async f=>{await id('openAll').setInputFiles(f);await p.waitForFunction(()=>document.querySelector('#projectMsg').textContent.startsWith('已恢复'));await ready()};
 const wait=async(n=140)=>p.waitForTimeout(n);
 const confirm=()=>p.getByRole('button',{name:'存疑，稍后查',exact:true}).click();
 const go=async k=>{await click('m1-'+k);await ready()};
 let prompt='人工补查 <标题> & 书名';
 p.on('pageerror',e=>errors.push(e.stack));p.on('request',r=>{if(/^https?:/.test(r.url()))traffic.push(r.url())});p.on('dialog',d=>d.type()==='prompt'?d.accept(prompt):d.accept());p.setDefaultTimeout(6500);
 try{
  await p.goto(pathToFileURL(path.join(app,'打开工坊.html')).href);await ready();
  await p.evaluate(()=>{
   window.sim=['Er hat Recht. Meyer 1839.','Er bat Necht. Meyer 1889.'];
   window.FrakturEngine={run:async(canvas,o)=>window.sim.map((text,i)=>({code:i?'fraktur':'deu_latf',text,words:[]}))}
  });
  for(const [a,b] of [['C','G'],['O','Q'],['P','B'],['U','A'],['H','N'],['T','F'],['cl','d'],['r','v'],['a','e'],['i','l'],['ſ','h'],['6','9'],['1','7'],['ß','ss'],['ä','ae'],['ſch','sch'],['ﬁ','ſi']])assert(await p.evaluate(([x,y])=>FrakturProof.classify(x,y).length>0,[a,b]),a+' vs '+b);
  say('additional letter / ligature / digit cases');
  await fill('m1-printed','25');await fill('m1-text','Er hat Recht. Meyer 1839.');await fill('m1-tr','他是对的。');await fill('m1-sum','肯定。');
  await click('rc-confirm');await click('m1-approve');assert((await old()).book.pages[0].checked);
  const clean=await old();await click('pr-run');await p.waitForSelector('.pr-panel');assert.deepEqual(await old(),clean);
  await select('pr-kind','diff');await fill('pr-find','Recht');await confirm();assert(await id('m1-approve').isDisabled());
  assert(!(await old()).book.pages[0].checked);
  await go('next');await go('prev');assert(await id('m1-approve').isDisabled());
  await click('rc-next');await p.waitForSelector('#rc-focus:not([hidden])');assert((await id('rc-focus').textContent()).includes('Necht.'));
  await p.getByRole('button',{name:'打开对应候选'}).click();assert(await id('pr-change').isVisible());
  await click('rc-summary');await id('m1-review').evaluate(e=>e.scrollIntoView({block:'start'}));await snap('pending');
  const arc=await download('saveAll');await open(arc);assert(await id('m1-approve').isDisabled());
  assert.equal((await log()).notes[0].decision,'存疑');
  await click('rc-next');await p.getByRole('button',{name:'打开对应候选'}).click();
  await p.getByRole('button',{name:'已看，保留现状',exact:true}).click();assert(!(await id('m1-approve').isDisabled()));
  await select('pr-kind','diff');await fill('pr-find','hat');await fill('pr-own','hatte');await click('pr-put');
  assert.equal(await value('m1-text'),'Er hatte Recht. Meyer 1839.');
  assert(await id('rc-stale').isVisible());assert.equal((await log()).learned[0].to,'hatte');
  await go('next');await go('prev');await p.getByRole('button',{name:'查看本页已存候选'}).click();
  await select('pr-kind','diff');await fill('pr-find','Meyer');await fill('pr-find','Recht');assert(await id('pr-change').isVisible());
  await click('rc-undo');assert.equal(await value('m1-text'),'Er hat Recht. Meyer 1839.');assert.equal((await log()).learned.length,0);
  say('explicit doubt clears checked, blocks reapproval, survives navigation + portable archive; word mapping and undo');
  await fill('m1-text','Er hat nicht Recht. Meyer 1839.');assert(await id('rc-stale').isVisible());assert.equal(await value('m1-tr'),'他是对的。');assert.equal(await value('m1-sum'),'肯定。');
  await click('rc-mark');assert(await id('m1-approve').isDisabled());
  for(const k of ['m1-txt','m1-html']){
   const s=fs.readFileSync(await download(k),'utf8');assert(s.includes('译稿待复查')&&s.includes('存疑'));
   if(k==='m1-html')assert(!s.includes('<标题>')&&s.includes('&lt;标题&gt;'))
  }
  await p.evaluate(()=>window.sim=['Anders.', 'Andere.']);await click('pr-run');
  assert(await id('m1-approve').isDisabled());assert((await log()).notes.some(q=>q.a===prompt&&q.decision==='存疑'));
  await click('rc-confirm');assert(!await id('rc-stale').isVisible());
  const arc2=await download('saveAll');await open(arc2);
  assert(!await id('rc-stale').isVisible());assert(await id('m1-approve').isDisabled());
  for(let i=0;i<4&&await id('m1-approve').isDisabled();i++){await click('rc-next');await p.getByRole('button',{name:'已回看，解除存疑'}).click()}
  assert(!await id('m1-approve').isDisabled());say('negation edit invalidates translation, preserves text, reports are escaped; manual doubt survives rescan');
  await id('rc-local').locator('summary').click();await click('rc-arm');await p.waitForFunction(()=>document.querySelector('#rc-local-msg').textContent.includes('已更新'));
  await fill('m1-text','Eine neue Lesart.');await wait(1650);
  await click('rc-arm');await fill('m1-text','Not saved to recovery slot');await click('rc-recover');
  await p.waitForFunction(()=>document.querySelector('#m1-text').value==='Eine neue Lesart.');
  await click('rc-forget');await p.waitForFunction(()=>document.querySelector('#rc-local-msg').textContent.includes('已删除'));
  await click('rc-recover');await p.waitForFunction(()=>document.querySelector('#rc-local-msg').textContent.includes('没有校读'));
  say('opt-in local recovery, pause, restore and deletion');
  await p.evaluate(()=>{const a=Reader.review(),b=Reader.snapshot().book; a.hash='0'.repeat(64);try{ReviewLog.prepare(a,b)}catch{return}throw Error('wrong hash')});
  await p.evaluate(()=>{const a=Reader.review(),b=Reader.snapshot().book;a.scans[1].m[0].b[0]=[0,1,9000,20];try{ReviewLog.prepare(a,b)}catch{return}throw Error('invalid box')});
  await p.evaluate(()=>{const a=Reader.review(),b=Reader.snapshot().book;a.notes[0].decision='存疑';b.pages[0].checked=true;try{ReviewLog.prepare(a,b)}catch{return}throw Error('invalid simultaneous checked and doubt')});
  say('invalid references, boxes, pending/checked conflicts rejected');
  await id('rc-desk').evaluate(e=>e.open=true);await id('bq-desk').evaluate(e=>e.open=true);
  await id('rc-check').locator('details').first().evaluate(e=>e.open=true);
  for(const w of [1280,390,320]){
   await p.setViewportSize({width:w,height:900});await id('m1-review').evaluate(e=>e.scrollIntoView({block:'start'}));await wait();
   await snap(String(w));assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+w)
  }
  assert.deepEqual(errors,[]);assert.deepEqual(traffic,[]);say('narrow and desktop including expanded tools, no external requests');
  fs.writeFileSync(path.join(dir,channel+'-review-validation.json'),JSON.stringify({passed,traffic,errors},null,2))
 }catch(e){await snap('failure');console.log('ERRORS',errors,'STATUS',await id('rc-local-msg').textContent(),await id('projectMsg').textContent());throw e}
 finally{await b.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1})

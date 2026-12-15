// Integration with self-authored data only. Verify ordering, manual mode, queued pairs, old records and script boundaries.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),dir=path.resolve(process.argv[2]||fs.mkdtempSync(path.join(require('node:os').tmpdir(),'fl-script-'))),channel=process.env.EDGE?'msedge':'chrome';
fs.mkdirSync(dir,{recursive:true});
const exercise=process.argv[3]||{name:'demo.florian',mimeType:'application/octet-stream',buffer:Buffer.from(JSON.parse(fs.readFileSync(path.join(root,'app','vendor','script-trial.js'),'utf8').match(/florianScriptTrial\s*=\s*("[^"]+")/)[1]),'base64')};
(async()=>{
 const b=await chromium.launch({channel}),p=await b.newPage({offline:true,acceptDownloads:true,viewport:{width:1390,height:940}}),bad=[],traffic=[];
 p.on('pageerror',e=>{console.log(e.stack);bad.push(e.message)});p.on('request',r=>{if(/^https?:/.test(r.url()))traffic.push(r.url())});p.on('dialog',d=>d.accept());p.setDefaultTimeout(14000);
 const id=k=>p.locator('#'+k),click=k=>id(k).click(),val=k=>id(k).inputValue(),pick=(k,v)=>id(k).selectOption(v),fill=(k,v)=>id(k).fill(v);
 const ready=()=>p.waitForSelector('#m1-paper canvas'),load=async f=>{await id('openAll').setInputFiles(f);await p.waitForFunction(()=>document.querySelector('#projectMsg').textContent.startsWith('已恢复'));await ready()};
 const shot=async(t,loc='m1-proof')=>{await p.evaluate(()=>document.fonts.ready);await id(loc).screenshot({path:path.join(dir,channel+'-'+t+'.png')})};
 const go=async n=>{await pick('m1-page',String(n-1));await ready();await p.getByRole('button',{name:'查看本页已存候选'}).click()};
 const state=()=>p.evaluate(()=>[Reader.snapshot(),Reader.review()]);
 const exportFile=async k=>{const [d]=await Promise.all([p.waitForEvent('download'),click(k)]);return d.path()};
 const more=async()=>{if(!await id('pr-adopt-0').isVisible())await p.locator('.pr-panel>details>summary').first().click()};
 try{
 await p.goto(pathToFileURL(path.join(root,'打开工坊.html')).href);await ready();
 const rules=await p.evaluate(()=>{
  const S=ScriptProof,pairs=[
   ['lat','ꝑ','p'],['lat','q̄','q'],['ita','qn̄','qn'],['rus','міръ','миръ'],['rus','т','ш'],['fra','cœur','coeur'],['fra','ç','c'],
   ['nor','Aa','Å'],['nld','ĳ','ij'],['pol','l','ł'],['pol','z','ź'],['pol','z','ż'],['spa','ano','año'],['por','pão','pao'],['eng','þ','p'],
   ['ell','σ','ς'],['ell','ἄ','α'],['jpn','シ','ツ'],['jpn','ぐ','く'],['chi','未','末'],['chi','學','学'],['kor','가','카'],['ara','ت','ب'],['ara','٢','2'],
   ['fas','ك','ک'],['fas','ي','ی'],['fas','ب','پ'],['fas','۷','7']];
  const fails=[];
  for(const k of ['lat','ita','fra','nor','nld','pol','spa','por','eng'])for(const [a,b] of [['ſ','f'],['s','ſ'],['R','K'],['N','R'],['D','O'],['b','d'],['E','G'],['W','M']])pairs.push([k,a,b]);
  for(const [k,a,b] of pairs){
    if(!S.classify(a,b,k).length||!S.classify(b,a,k).length||S.classify(a,a,k).length)fails.push([k,a,b])
  }
  if(S.classify('國','學','chi').length||S.classify('a','z','fra').length)fails.push('unrelated forms');
  for(const [key,v] of Object.entries(S.pairs)){
   if(!S.match(...v)||S.select(v[0],key)!==key||!LetterData.data[S.lang(v[0])]||!document.querySelector('#bq-model [value="'+key+'"]'))fails.push(key)
  }
  for(const c of ['ara','fas','chi_tra_vert','kor_vert','jpn_vert','eng']){
   const z=S.sortZones(['报头','左栏','右栏'].map(label=>({label})),c);
   if(z[0].label!=='报头'||z[1].label!==(c==='eng'?'左栏':'右栏'))fails.push(c)
  }
  const units=S.units('𛀅き\u3099本日1998',true);
  if(units.length!==5||units[0].end!==2||units[1].text!=='き\u3099'||units.at(-1).text!=='1998')fails.push(units);
  const kinds=[['ſ','s','form'],['f','ſ','body'],['á','a','body'],['م','ن','body'],['ی','ي','body'],['aͤ','ä','form'],['A','a','body'],['Na.','Na,','form']];
  for(const [a,b,want] of kinds)if(S.category({diff:true,a:{text:a},b:{text:b}})!==want)fails.push([a,b]);
  return {checks:pairs.length,cases:Object.keys(S.pairs).length,fails}
 });
 assert.deepEqual(rules.fails,[]);console.log('PASS script cases',rules.checks,rules.cases);
 await load(exercise);
 const [book,rv]=await state();assert.equal(book.book.pages.length,17);assert.equal(Object.keys(rv.scans).length,17);
 const checks=await p.evaluate(()=>{
   const check=f=>{const d=Reader.review();f(d.scans[1]);try{ReviewLog.prepare(d,Reader.snapshot().book);return false}catch{return true}};
   const legacy=Reader.review();delete legacy.scans[17].m[0].q;delete legacy.scans[17].m[1].q;ReviewLog.prepare(legacy,Reader.snapshot().book);
   const c=Reader.review().scans[1].m;
   return [check(s=>s.m[0].q[0]=-1),check(s=>s.m[1].code='greek'),check(s=>s.m[0].q.push(5)),check(s=>s.m[0].shared=[189900]),check(s=>s.m[0].byChar=true),c.every(m=>m.q?.length>0)]
 });
 assert(checks.every(Boolean),checks);
 await go(11);const same=await state();
 const gap=p.locator('.rc-cover details');assert(await gap.count());await gap.locator('summary').click();
 const local=gap.locator('.pr-local');await local.click();await p.waitForFunction(()=>!document.querySelector('.rc-cover .pr-local').disabled,null,{timeout:130000});
 const text=await gap.locator('textarea').evaluateAll(es=>es.map(e=>e.value));assert(text.length,'local retry blank');
 console.log('PASS localized retry',JSON.stringify(text));assert.deepEqual(await state(),same);await shot('retry');
 await go(14);assert.equal(await val('pr-pair'),'dual-fas');assert((await p.locator('#m1-layout option[value="columns"]').innerText()).includes('先右'));
 await shot('rtl');await go(1);assert.equal(await val('pr-pair'),'dual-fra');await shot('fr');
 await pick('pr-pair','dual-pol');await more();assert(await id('pr-adopt-0').isDisabled());
 await p.getByRole('button',{name:'调回识别时的设置'}).click();assert.equal(await val('pr-pair'),'dual-fra');
 await click('pr-adopt-0');await pick('pr-kind','core');await fill('pr-find','Cœur');assert(await id('pr-change').isVisible());await click('pr-change');assert((await val('m1-text')).includes('Cæur'));await click('rc-undo');assert((await val('m1-text')).includes('Cœur'));
 await go(10);await click('pr-lookup');await fill('gx-search','U+1B005');await p.locator('[data-glyph="𛀅"]').first().click();await id('m1-text').evaluate(t=>t.setSelectionRange(0,0));await click('gx-insert-at');assert.equal(await val('m1-text'),'𛀅');
 await id('m1-text').evaluate(t=>t.setSelectionRange(1,1));await click('gx-insert-at');assert.equal(await val('m1-text'),'𛀅','no splitting astral text');
 await id('m1-text').evaluate(t=>t.setSelectionRange(0,2));await click('gx-insert-at');assert.equal(await val('m1-text'),'𛀅','never overwrites selection');await click('rc-undo');assert.equal(await val('m1-text'),'');
 console.log('PASS correction / undo, language guards, manual entry, supplementary kana');
 await go(14);await id('m1-text').fill('میروم');await click('pr-lookup');await fill('gx-search','U+200C');await id('m1-text').evaluate(t=>t.setSelectionRange(2,2));await click('insertZwnj');assert.equal(await val('m1-text'),'می‌روم');
 for(const width of [390,320]){
  await p.setViewportSize({width,height:850});await ready();await p.waitForTimeout(130);
  const overflow=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
  assert(overflow[0]<=overflow[1]+1,overflow.join('/'));await shot('mobile-'+width)
 }
 await p.setViewportSize({width:1310,height:960});
 await go(15);await p.evaluate(()=>{
  window.FrakturEngine={run:async(c,{models})=>models.map((code,i)=>({code,text:i?'末日本':'未日本',words:[{text:i?'末日本':'未日本',start:0,end:3,box:[12,15,280,63],score:65}]}))}
 });
 await click('pr-run');await more();await click('pr-adopt-0');await pick('pr-kind','core');await click('pr-change');assert.equal(await val('m1-text'),'末日本');
 await pick('pr-kind','low');await fill('pr-find','本');await p.getByRole('button',{name:'存疑，稍后查'}).click();
 const data=await state(),archive=await exportFile('saveAll');await load(archive);assert.deepEqual(await state(),data);
 await p.getByRole('button',{name:'查看本页已存候选'}).click();await pick('pr-kind','doubt');assert((await p.locator('.pr-list').innerText()).includes('本'));assert.equal(await val('pr-pair'),'dual-chi_tra');
 console.log('PASS restored CJK, pending, first-character replacement, 320/390');
 await p.evaluate(()=>{
  window.FrakturEngine={run:async(c,{models})=>models.map((code,i)=>({code,text:i?'salle ſage bon prix':'ſalle sage bon prix',words:[['ſalle',0,85],['sage',6,65],['bon',11,92],['prix',15,44]].map(([s,start,score],j)=>({text:(i?'salle ſage bon prix':'ſalle sage bon prix').slice(start,start+s.length),start,end:start+s.length,box:[30+125*j,30,110+125*j,68],score}))}))}
 });
 await pick('pr-pair','dual-fra');await click('pr-run');await pick('pr-kind','form');await pick('pr-order','score');const head=()=>p.locator('.pr-readings strong').first().innerText();
 assert.equal(await head(),'sage');await pick('pr-order','page');assert.equal(await head(),'ſalle');await pick('pr-kind','low');assert.equal(await head(),'prix');
 const file=await exportFile('pr-export'),report=JSON.parse(fs.readFileSync(file));assert.equal(report.language,'fra');assert.equal(report.pairs[3].a.score,44);
 console.log('PASS confidence and original order, report, isolated low score');
 assert.deepEqual(traffic,[]);assert.deepEqual(bad,[]);console.log('PASS',channel,'all offline');
 }catch(e){await p.screenshot({path:path.join(dir,channel+'-failure.png')}).catch(()=>{});throw e}finally{await b.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1})

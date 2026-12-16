'use strict';
// 仅使用自编资料；浏览器临时上下文独立于个人书目。
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const shot=process.env.FLORIAN_CHECK;
const input=(name,x)=>({name,buffer:Buffer.isBuffer(x)?x:Buffer.from(JSON.stringify(x)),mimeType:'application/octet-stream'});
async function run(){
 const browser=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 const p=await browser.newPage({offline:true,acceptDownloads:true,viewport:{width:1440,height:940}});
 const errors=[],l=id=>p.locator('#'+id),clk=id=>l(id).click(),fill=(id,t)=>l(id).fill(t);
 const wait=(id,t)=>l(id).filter({hasText:t}).waitFor({timeout:18000});
 const current=()=>p.evaluate(async()=>(await Knowledge.list()).map(p=>[p.name,p.stamp,p.rows.length]));
 const upload=f=>l('kb-files').setInputFiles(f),download=async b=>{
  const [d]=await Promise.all([p.waitForEvent('download'),clk(b)]);return fs.readFileSync(await d.path())
 };
 const screenshot=async file=>{if(shot){fs.mkdirSync(shot,{recursive:true});await p.screenshot({path:path.join(shot,file+'.png')})}};
 const search=async(q,mode='wrap')=>{
  await l('kb-mode').selectOption(mode);await fill('kb-q',q);await clk('kb-search');
  return p.locator('#kb-results > article').count()
 };
 let accept=true;
 p.on('dialog',d=>accept?d.accept():d.dismiss());
 p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url())});
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(17000);
 try{
  await p.goto(pathToFileURL(path.join(root,'打开工坊.html')).href);
  await p.waitForFunction(()=>window.Knowledge&&window.Reader&&window.Sources);
  const fx=await p.evaluate(async()=>{
   const pdf=await PDFLib.PDFDocument.create();pdf.addPage([300,400]);pdf.addPage([300,400]);
   const data=await pdf.save(),blob=new Blob([data]),E=Edition;
   const b={v:1,title:'河流与驿路',edition:'影印本',terms:'',log:[],files:[{type:'pdf',name:'river.pdf',sha:await E.digest(data),size:data.length}],
    pages:[1,2].map(n=>({...E.newPage(0,n),label:String(n+18)}))};
   Object.assign(b.pages[0].units[0],{checked:true,box:[.15,.18,.7,.2],text:'Der Weg-\nweiſer 〔推读·EXCLUDED〕 am Fluß. *)',witness:'Der Weg-\nweiſer 〔缺〕 am Fluß. *)',decision:'保留缺字',zh:'EXCLUDED',memo:'EXCLUDED'});
   const note=Object.assign(E.unit('原注'),{checked:true,text:'*) Vor der alten',mark:'*)',parent:b.pages[0].units[0].id});
   b.pages[0].units.push(note);
   b.pages[1].units[0].text='EXCLUDED';
   b.pages[1].units.push(Object.assign(E.unit('续注'),{checked:true,text:'Schule. ἄνθρωπος und seyn.',mark:'无号',parent:note.id}));
   const card=async t=>{
    const rows=[{stage:'渡河',source:'北岸日录',kind:'手录摘文',date:'五月三日',place:'北岸',url:'',text:t,weather:'',size:'',land:''}];
    return {kind:'sources-v1',rows,seal:await seal(rows)}
   };
   const cases=[{name:'河谷考证',sources:[{title:'往来簿',edition:'整理本',loc:'卷二',scope:'南渡',review:'读者已核',raw:'南岸新置驿站一处。',quote:'驿站',memo:'EXCLUDED'},{review:'待核',raw:'EXCLUDED'}]}];
   return {book:Array.from(new Uint8Array(await (await E.pack(b,[blob])).arrayBuffer())),pdf:Array.from(data),
    study:{format:'florian-readings-v1',cases,sha256:await seal(cases)},card:await card('北岸渡口新设 Wegweiser。'),revision:await card('北岸渡口复开。')}
  });
  await clk('kb-open');await wait('kb-count','0 个项目');await screenshot('empty');
  await clk('kb-current');await wait('kb-status','没有可收录');
  // 人工勾选或转入书架不会改变内置示例的性质。
  await clk('kb-close');await fill('m1-printed','5');await fill('m1-text','练习文字。');
  await clk('m1-approve');await clk('m1-partial');await l('m2-q').waitFor();
  const trial=await download('m2-pack');
  await clk('kb-open');await clk('kb-current');await wait('kb-status','内置练习不入库');
  await upload(input('练习导出.json',trial));await wait('kb-status','内置练习不入库');
  a.deepEqual(await current(),[]);await clk('kb-close');await p.reload();
  await clk('tab1');await clk('kb-open');await wait('kb-count','0 个项目');
  const files=[input('驿路校译.fedit',Buffer.from(fx.book)),input('沿河录.json',fx.card),input('河谷对读.json',fx.study)];
  await upload(files);await l('kb-confirm').waitFor();a.equal((await current()).length,0);
  await screenshot('preview');await clk('kb-cancel');a.deepEqual(await current(),[]);
  await upload(files);await clk('kb-confirm');await wait('kb-count','3 个项目');await wait('kb-count','5 条材料');
  const first=await current();a(!JSON.stringify(await p.evaluate(()=>Knowledge.list())).includes('EXCLUDED'));
  a.equal(await search('Wegweiser'),2);await screenshot('results');
  await p.locator('#kb-results .kb-pin').nth(0).click();await p.locator('#kb-results .kb-pin').nth(1).click();await clk('kb-compare');
  a.equal(await p.locator('#kb-pair article').count(),2);await screenshot('compare');
  await l('kb-chosen').locator('button').first().click();
  await l('kb-chosen').locator('button').first().click();
  await l('kb-project').selectOption('沿河录');await search('渡口');
  await p.locator('#kb-results .kb-pin').first().click();
  await l('kb-project').selectOption('驿路校译');await search('Fluß');
  await p.locator('#kb-results .kb-pin').first().click();await clk('kb-compare');
  a.deepEqual(await p.locator('#kb-pair .kb-project').allTextContents(),['沿河录','驿路校译']);
  await clk('kb-clear');a.equal(await p.locator('#kb-results .kb-pin[aria-pressed=true]').count(),2);
  a.equal(await search('ανθρωπος','greek'),1);a.equal(await p.locator('#kb-results mark').first().textContent(),'ἄνθρωπος');
  a.equal(await search('sein','german'),1);a.equal(await search('alten Schule','exact'),0);a.equal(await search('alten Schule'),1);
  a.deepEqual(await p.locator('#kb-results mark').allTextContents(),['alten','Schule']);
  a.equal(await search('印页 1'),0);a.equal(await search('印页 19'),2);a.equal(await search('南渡'),1);
  await clk('kb-clear');await l('kb-project').selectOption('驿路校译');a.equal(await search('Wegweiser'),1);
  await p.locator('#kb-results details summary').first().click();
  const pick=p.locator('#kb-results input[type=file]').first();
  await pick.setInputFiles(input('bad.pdf',Buffer.from('INVALID')));await wait('kb-results','指纹不一致');
  await pick.setInputFiles(input('river.pdf',Buffer.from(fx.pdf)));await p.waitForSelector('#kb-results canvas');
  await clk('kb-clear');await search('Wegweiser');
  for(const width of [390,320]){
   await p.setViewportSize({width,height:840});
   a(await l('kb').evaluate(d=>d.scrollWidth<=d.clientWidth+1),'overflow '+width);
   const disclosure=p.locator('#kb-results details summary').first();
   a((await disclosure.boundingBox()).height>=44,'source control too short');
   if(width===390)await screenshot('mobile');
   await disclosure.click();a.equal(await disclosure.evaluate(n=>n.parentNode.open),true);
   await disclosure.click()
  }
  await p.setViewportSize({width:1440,height:940});
  await clk('kb-close');await p.reload();await clk('kb-open');await wait('kb-count','3 个项目');a.deepEqual(await current(),first);
  console.log('PASS persistence, provenance and exclusions, Greek, hyphenation, spelling, pairs, crossing notes, project scope, PDF hash and narrow widths');
  await upload(files);await clk('kb-confirm');await wait('kb-status','没有重复');a.deepEqual(await current(),first);
  const bad={...fx.card,seal:'0'.repeat(64)};
  await upload([input('未收录.json',fx.revision),input('破损.json',bad)]);await wait('kb-status','校验');a.deepEqual(await current(),first);
  await upload(input('沿河录.json',fx.revision));await wait('kb-drafts','替换');accept=false;await clk('kb-confirm');await wait('kb-status','没有替换');a.deepEqual(await current(),first);
  accept=true;await clk('kb-confirm');await wait('kb-status','已保存');a.equal(await search('Wegweiser'),1);
  await clk('kb-clear');await clk('kb-manage');const pack=await download('kb-export');
  a(!pack.toString().includes('EXCLUDED'));await p.locator('#kb-list .kb-remove').first().click();await wait('kb-count','2 个项目');
  await upload(input('备份.json',pack));await clk('kb-confirm');await wait('kb-count','3 个项目');a.equal(await search('复开'),1);
  a(await p.evaluate(async()=>{
   const one=(await Knowledge.list())[0];
   try{await Knowledge.commit([{key:one.key,was:'stale'}]);return false}catch{return (await Knowledge.list()).length===3}
  }));
  await clk('kb-close');await clk('tab2');await fill('m2-q','复开');await clk('kb-shelf');await wait('kb-summary','1 条匹配');await clk('kb-close');
  await clk('tab4');await clk('war-library');await fill('war-query','复开');await clk('kb-war');await wait('kb-summary','1 条匹配');await clk('kb-close');
  await clk('tab1');await fill('m1-code','Short1');await l('m1-direct').setInputFiles(input('own.pdf',Buffer.from(fx.pdf)));
  await p.waitForFunction(()=>Reader.snapshot().book.key==='Short1');await fill('m1-printed','78');await fill('m1-text','河畔有两座桥。');
  await fill('m1-tr','EXCLUDED');await clk('m1-approve');await clk('m1-partial');await l('m2-q').waitFor();
  await clk('tab3');await p.evaluate(()=>Sources.prepare([{source:'见闻记',stage:'夜渡',place:'桥下',kind:'整理摘要',text:'渡河另有一说。',weather:'',land:'',size:'',date:'',url:''}])());
  await clk('kb-open');await clk('kb-current');await p.locator('#kb-drafts input').fill('河畔笔记');await clk('kb-confirm');await wait('kb-count','4 个项目');
  a.equal(await search('两座桥'),1);a.equal(await search('另有一说'),1);await clk('kb-close');
  await clk('tab2');const saved=await download('saveAll');
  const evidence=await download('m2-pack');
  const data=await p.evaluate(async bytes=>(await Knowledge.fromFile(new File([new Uint8Array(bytes)],'export.json')))[0].rows,Array.from(evidence));
  a.equal(data.length,1);a.equal(data[0].origin,'02');a.equal(data[0].text,'河畔有两座桥。');
  a(!saved.includes(Buffer.from('驿路校译')),'global library spilled into project');
  await clk('tab1');await clk('m1-approve');await clk('tab2');await clk('kb-open');await clk('kb-current');
  await p.locator('#kb-drafts input').fill('河畔笔记');await clk('kb-confirm');await wait('kb-status','已保存');a.equal(await search('两座桥'),0);
  const snap=()=>p.evaluate(()=>JSON.stringify([Reader.snapshot(),Shelf.snapshot(),Sources.snapshot()]));
  const was=await snap();await upload(input('保存时的工坊.florian',saved));await clk('kb-confirm');await wait('kb-count','5 个项目');
  a.equal(await search('两座桥'),1);a.equal(await snap(),was);
  const broken=Buffer.from(saved);broken[broken.length-1]^=1;
  await upload(input('损坏.florian',broken));await wait('kb-status','有变化');a.equal((await current()).length,5);a.equal(await snap(),was);
  a(!JSON.stringify(await p.evaluate(()=>Knowledge.list())).includes('EXCLUDED'));
  a.deepEqual(errors,[]);
  console.log('PASS no duplicate, import integrity, same-name update, delete and restore, stale transaction, 01/02/03/04, current vs saved, no network');
 }catch(e){
  console.error(await p.evaluate(()=>['kb-status','kb-count','kb-summary','m2-feedback','m1-feedback','projectMsg'].map(id=>document.getElementById(id)?.textContent)),errors);
  await screenshot('failure');throw e
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});

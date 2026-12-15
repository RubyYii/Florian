// 自编书页，离线。可选第一参数是本地检查图片和报告目录。
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const app=path.resolve(__dirname,'../app'),dest=process.argv[2]&&path.resolve(process.argv[2]);
const channel=process.env.EDGE?'msedge':'chrome';
if(dest)fs.mkdirSync(dest,{recursive:true});
const state={
 book:{key:'CHECK-A',title:'排印练习（自编）',edition:'甲',pages:[
  {text:'Meyer wohnt seit 1848 in Berlin. Die Brücke ist nicht offen. Buſen.'},
  {text:'Meyen in Berlin, 1861. 13 Boote. Auf der Land-'},
  {text:'straße las Meyer: Bufen und Meyers. Er konnte'},
  {text:'nicht reisen. Bufen.'},
  {text:'Herr Meyer meldet 1842. Er ist nicht da.'},
  {text:'Meyerhof und Meyers. Nur 12 Briefe. 1901.'},
  {text:'No. 13. Not only Meyer. 1912.'}
 ]},
 index:0,
 translations:['迈尔从 1849 年住在柏林。桥通行。','梅延在柏林，一八六一年。14 艘船。','迈尔在路上读。他能','去旅行。','陈旧的译稿 1942。','只有十二封信。一九〇一年。','第13号。不止迈尔。1912。'],
 summaries:['1890 年，没有守桥人。'],stale:[5],
 learned:[{from:'Bufen',to:'Buſen',page:1},{from:'Bufen',to:'Buſen',page:1},{from:'Bufen',to:'Busen',page:2}],
 terms:[{from:'Meyer',to:'梅耶',kind:'人名'},{from:'Meyen',to:'梅延',kind:'人名'},{from:'Berlin',to:'柏林',kind:'地名'}]
};
global.window={};require(path.join(app,'book-check.js'));
const {inspect,report}=window.BookCheck;
assert.equal(window.BookCheck.locate('Meyerhof, Meyer.','Meyer'),10);
assert.equal(window.BookCheck.locate('Meyen.','Meyer'),-1);
assert.equal(window.BookCheck.locate('Buſen','ſ'),2);
const before=JSON.stringify(state),result=inspect(state);
const count=(kind)=>result.alerts.filter(a=>a.kind===kind).map(a=>a.links[0][0]);
assert.equal(JSON.stringify(state),before);
assert.deepEqual(result.terms[0].hits,[1,3,5,7]);
assert.deepEqual(result.terms[0].missing,[1,3,7]);
assert.deepEqual(result.terms[1].hits,[2]);
assert.deepEqual(result.terms[2].missing,[]);
assert.equal(result.compared,6);assert.equal(result.history.length,2);
assert.deepEqual(result.history[0].origins,[1]);
assert.deepEqual(result.history[0].targets,[3,4]);assert.ok(result.history.every(h=>h.conflict));
for(const [kind,pages] of Object.entries({'年份':[1],'否定词':[1],'数字':[2],'旧稿':[5],'跨页断词':[2],'跨页否定':[3],'人名':[1],'译名':[1,3,7]}))assert.deepEqual(count(kind),pages,kind);
assert.equal(result.alerts.find(a=>a.kind==='跨页断词').links[1][1],'straße');
assert.match(report(state,result),/Bufen → Buſen/);
assert.ok(!report(state,result).includes('1890'));
const scan=(text,zh,terms=[])=>inspect({book:{pages:[{text}]},translations:[zh],terms});
for(const [a,b] of [
 ['Er ist nicht da.','他不在。'],['No. 2.','第 2 号。'],['Not only the two.','他俩也在。'],
 ['Im Jahr 1904','一九〇四年'],['Im Jahr 1904.','１９０４ 年。'],['In 1842.','一千八百四十二年。'],
 ['He had 12 books.','他有十二本书。'],['1904. Never!',''],['1904. Never!','No Chinese.'],
 ['Er ist nichtig.','无效。'],['Er spricht.','〔上接第 20 页〕他说。'],['A report.','一份报告。']
])assert.equal(scan(a,b).alerts.length,0,a);
for(const a of ['Er ist nicht da.','We never went.','Nessun testo non letto.','Il ne vient pas.','Она не здесь.','Niet hier.'])assert.ok(scan(a,'人在这里。').alerts.some(a=>a.kind==='否定词'),a);
assert.equal(scan('Meyer und Meyen.','两位。').alerts.filter(a=>a.kind==='人名').length,1);
assert.deepEqual(scan('A. Smith and X.','译文。',[{kind:'人名',from:'A. Smith',to:'史密斯'}]).terms[0].hits,[1]);
assert.deepEqual(scan('石门。','石门。',[{kind:'地名',from:'石门',to:'石门'}]).terms[0].hits,[1]);
assert.equal(scan('北门 19 号。','北门 20 号。').alerts[0].kind,'数字');
assert.deepEqual(scan('20.','二十。').alerts,[]);
assert.deepEqual(scan('Am 01.04.1900.','1900 年 4 月 1 日。').alerts,[]);
assert.deepEqual(scan('On 3 May, we left.','5 月 3 日，我们出发了。').alerts,[]);
assert.deepEqual(scan('Am 1. März 1901','1901 年 3 月 1 日。').alerts,[]);
assert.equal(scan('On May 3.','4 月 3 日。').alerts[0].kind,'数字');
assert.deepEqual(inspect({book:{pages:[{text:'für'},{text:'Buſen'}]},learned:[{from:'ſ',to:'f',page:1}]}).history[0].targets,[2]);
assert.deepEqual(inspect({book:{pages:[{text:''},{text:'nicht erlaubt'}]},translations:['','允许']}).alerts.map(a=>a.kind),['否定词']);
assert.deepEqual(scan('A.B.','译文。',[{kind:'术语',from:'[.*',to:'字面'}]).terms[0].hits,[]);
assert.deepEqual(inspect({book:{pages:[{text:'Das Wort-'},{text:'Neuer Satz.'}]}}).alerts,[]);
assert.equal(inspect({book:{pages:[{text:'Meyer sieht 1931.'},{text:'Meyen sieht 1932.'}]}}).alerts.length,1);
assert.equal(inspect({book:{pages:[]},terms:[],learned:[{},null]}).history.length,0);
(async()=>{
 const b=await chromium.launch({channel,headless:true});
 const p=await b.newPage({offline:true,acceptDownloads:true,viewport:{width:1110,height:770}});
 const errors=[],requests=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
 p.setDefaultTimeout(4500);
 try{
  await p.setContent('<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body><div class="sheet lab" style="padding:16px;margin:0 auto;max-width:1080px"><div id="host"></div></div></body></html>');
  for(const f of ['workbench.css','book-check.css'])await p.addStyleTag({path:path.join(app,f)});
  await p.addScriptTag({path:path.join(app,'book-check.js')});
  await p.evaluate(s=>{
   window.s=s;window.jumps=[];window.writes=0;
   window.control=BookCheck.mount(document.querySelector('#host'),{
    get:()=>s,
    jump:(page,t)=>{jumps.push([page,t]);s.index=page-1;control.refresh()},
    setTerms:v=>{s.terms=v;window.writes++}
   });
  },state);
  const q=k=>p.locator('.bc-'+k),click=k=>q(k).click(),jump=async(f,pdf)=>f.locator('[data-page="'+pdf+'"]').first().click();
  const shot=async n=>{if(dest)await p.screenshot({path:path.join(dest,channel+'-'+n+'.png'),fullPage:true})};
  const fit=async()=>assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('.bc-panel,.bc-panel *')].filter(el=>el.clientWidth>0&&el.scrollWidth>el.clientWidth+2).map(el=>[el.className,el.scrollWidth,el.clientWidth])),[]);
  const summary=p.locator('.bc-panel>summary');
  assert.equal(await q('body').isVisible(),false);await summary.focus();await p.keyboard.press('Enter');
  await q('record').first().waitFor();await shot('alerts');await fit();
  assert.ok((await q('list').innerText()).includes('1849'));
  await click('history');await shot('history');
  await jump(q('record').first(),1);await jump(q('record').first(),4);
  assert.deepEqual(await p.evaluate(()=>jumps),[[1,'Buſen'],[4,'Bufen']]);
  await click('scope');await click('terms');assert.equal(await q('record').count(),0);
  await click('scope');assert.equal(await q('record').count(),3);
  await q('kind').selectOption({label:'术语'});await q('from').fill('Brücke');await q('to').fill('桥');await click('add');
  assert.equal(await p.evaluate(()=>s.terms.length),4);
  await shot('terms');await fit();
  await q('from').fill('Brücke');await q('to').fill('桥梁');await click('add');
  assert.match(await q('status').innerText(),/已登记/);assert.equal(await p.evaluate(()=>writes),1);
  await q('from').fill(' ');await click('add');assert.match(await q('status').innerText(),/请填写/);
  await q('from').fill('<img src=x onerror=alert(1)>');await q('to').fill('仅文本');await click('add');
  assert.equal(await p.locator('img').count(),0);
  await q('remove').last().click();assert.equal(await p.evaluate(()=>s.terms.length),4);
  const download=p.waitForEvent('download');await click('export');const file=await download;
  assert.equal(file.suggestedFilename(),'CHECK-A.book-check.txt');
  const saved=fs.readFileSync(await file.path(),'utf8');
  assert.match(saved,/全书校读检查/);assert.match(saved,/Meyen/);assert.match(saved,/Brücke → 桥/);assert.match(saved,/旧稿/);
  if(dest)fs.writeFileSync(path.join(dest,channel+'-检查报告.txt'),saved);
  assert.deepEqual(await p.evaluate(()=>s.book),state.book);
  assert.deepEqual(await p.evaluate(()=>s.translations),state.translations);
  await p.evaluate(()=>{s.terms.push({kind:'术语',from:'x'.repeat(90),to:'y'.repeat(90)});control.refresh()});
  await p.setViewportSize({width:320,height:820});
  for(const k of ['terms','history','alerts']){await click(k);await fit();await shot('mobile-'+k);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))}
  await click('terms');await q('from').fill('旧册的草稿');await q('to').fill('暂存');
  await p.evaluate(()=>{s.terms=Array.from({length:200},(_,i)=>({kind:'术语',from:'A'+i,to:'词'+i}));control.refresh()});
  await click('add');assert.match(await q('status').innerText(),/200/);assert.equal(await q('record').count(),12);
  await q('pager').getByText('下一组').click();assert.match(await q('list').innerText(),/A12/);
  await p.evaluate(()=>{s.book={key:'CHECK-B',title:'新册',pages:[{text:'Hallo.'}]};s.index=0;s.terms=[];s.learned=[];s.translations=[];control.refresh()});
  await click('terms');assert.equal(await q('from').inputValue(),'');assert.equal(await q('record').count(),0);
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  console.log(JSON.stringify({channel,synthetic:true,alerts:result.alerts.length,pages:result.total,matched:result.compared,requests,errors,report:true,layout:[1110,320]}));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

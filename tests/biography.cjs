// All material in this test is synthetic or public authority metadata.
// No provider or network calls other than a loopback server with fake model responses.
'use strict';
const fs=require('node:fs'),zlib=require('node:zlib'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),bio=require('../app/biography.js'),{create}=require('../tools/assistant.cjs');
const root=path.resolve(__dirname,'..');
const file=pathToFileURL(path.join(root,'打开工坊.html')).href;
const raw=zlib.gunzipSync(Buffer.from(fs.readFileSync(path.join(root,'app/vendor/db-2024.js'),'utf8').split('Data="')[1].split('"')[0],'base64'));
assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),bio.checksum);
const rows=JSON.parse(raw),db=bio.build(rows);
assert.equal(rows.length,107084);
assert.equal(new Set(rows.map(r=>r[0])).size,rows.length);
assert.equal(rows.reduce((n,r)=>n+r[5].length,0),60322);
assert.equal(rows.filter(r=>r[1]).length,101045);
for(const r of rows)assert.ok(bio.url(r).startsWith('https://www.deutsche-biographie.de/'));
const find=q=>bio.search(db,q,'1839');
for(const q of ['E. Meyen','Meyen, Eduard','136929834'])assert.equal(find(q)[0].row[1],'136929834');
assert.notEqual(find('Meyer')[0].row[1],'136929834');
assert.equal(rows.some(r=>r[1]==='136929834'),false);
assert.equal(bio.origin(find('E. Meyen')[0].row),'官网补录 2026-12-15');
for(const [q,id] of [['E. M?rike','118583107'],['Mörike, Eduard','118583107'],['Mörkie, E.','118583107'],
 ['J. W. Göthe','118540238'],['L. Feuerba〔缺〕h','118532758'],['E. Theodor Echtermeyer','118921517'],
 ['G. W. F. Hegel','118547739'],['GND 118547739','118547739'],['A. Ruge','118604023']]){
 assert.equal(find(q)[0]?.row[1],id,q)
}
assert.ok(find('E. Theodor Echtermeyer')[0].why.some(t=>t.includes('异名')));
const pair=find('Eduard Mörike');
assert.equal(pair[1].row[1],'120475952');
assert.match(pair[1].warn.join(),/出生晚于/);
assert.ok(!bio.search(db,'Eduard Mörike').some(h=>h.warn.join().includes('出生晚于')));
assert.equal(find('Qzzzzqxxyy').length,0);
assert.throws(()=>find('???'),/至少三个/);
assert.throws(()=>bio.search(db,'Schiller','18?'),/年份/);
assert.deepEqual(bio.scan(db,'I. Bd. Berlin. J. W. von Goethe. Eduard Mörike.').map(x=>x.fragment),['J. W. von Goethe','Eduard Mörike']);
console.log('PASS official snapshot, IDs, spelling, variants, mask, homonyms, warning, no hit, malformed input, page scan');
const story='Übungsbeispiel. 1839. Der Dichter Eduard Mörike ist auch Pfarrer.';
const name='Eduard Mörike';
async function query(p){
 const t=p.locator('#m1-text');
 await t.fill(story);await t.evaluate((t,name)=>{const a=t.value.indexOf(name);t.focus();t.setSelectionRange(a,a+name.length)},name);
 await p.locator('#m1-lookup').click();
}
const $=(p,id)=>p.locator('#'+id);
(async()=>{
 const browser=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 const requests=[],errors=[],prompts=[];
 const service=create('',async prompt=>{
  prompts.push(prompt);
  const input=JSON.parse(prompt.slice(prompt.indexOf('\n{')+1));
  assert.equal(input.context,story);assert.equal(input.candidates.length,2);
  const id=input.candidates.filter(c=>c.jobs.includes('Dichter'))[0].id;
  const good={id,quote:'Der Dichter Eduard Mörike',kind:'职业'};
  const options=[{...good,id:'not-in-index'},{...good,quote:'invented text'},{...good,comment:'extra field'},good];
  return JSON.stringify({matches:[options[prompts.length-1]]})
 },async()=>true);
 async function open(url=file){
  const p=await browser.newPage({offline:url===file,viewport:{width:1330,height:920}});
  p.setDefaultTimeout(9000);
  p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  p.on('request',r=>{if(/^http/.test(r.url())&&!r.url().startsWith('http://127.0.0.1:'))requests.push(r.url())});
  await p.goto(url);return p
 }
 try{
  const p=await open(),u=id=>$(p,'m1-'+id);
  await query(p);
  await u('nameResults').locator('[data-record="sfz64060"]').waitFor();
  await u('year').fill('1839');await u('year').press('Enter');
  await u('nameResults').locator('.bioConflict').first().waitFor();
  assert.equal(await u('nameResults').locator('article').count(),2);
  const card=u('nameResults').locator('article').first();
  assert.equal(await card.getByRole('link',{name:/官网条目/}).getAttribute('href'),'https://www.deutsche-biographie.de/gnd118583107.html');
  assert.equal(await card.getByRole('link',{name:/GND/}).getAttribute('href'),'https://explore.gnd.network/gnd/118583107');
  assert.equal(await u('nameWeb').getAttribute('href'),bio.searchURL(name));
  await u('nameNote').fill('Test <i>literal</i>');
  await card.locator('button').click();await u('nameResults').locator('article').nth(1).locator('button').click();
  await u('bioCount').click();assert.equal(await u('bioNotes').locator('a').count(),2);
  assert.equal(await u('bioNotes').locator('i').count(),0);
  await u('bioNotes').locator('button').last().click();
  assert.equal(await u('bioNotes').locator('a').count(),1);
  assert.equal(await u('text').inputValue(),story);
  const view=await p.evaluate(()=>Reader.snapshot());assert.equal(view.book.pages[0].checked,false);
  const download=async button=>{
   const [f]=await Promise.all([p.waitForEvent('download'),button.click()]);
   return fs.readFileSync(await f.path(),'utf8')
  };
  assert.match(await download(u('txt')),/人名旁证 · 未核/);
  const html=await download(u('html'));
  assert.match(html,/Test &lt;i&gt;literal&lt;\/i&gt;/);
  assert.ok(html.includes('href="https://www.deutsche-biographie.de/gnd118583107.html"'));
  await u('approve').click();await u('next').click();assert.equal(await u('bio').isVisible(),false);
  await u('approve').click();await u('next').click();await u('approve').click();
  assert.doesNotMatch(await download(u('checked')),/人名旁证|118583107/);
  await u('send').click();assert.doesNotMatch(await p.evaluate(()=>JSON.stringify(Shelf.snapshot())),/人名旁证|118583107/);
  await p.goto(file+'#1');await u('lookup').click();await u('bioDemo').click();await u('nameMore').locator('button').click();
  assert.ok(await u('nameResults').locator('article').count()>2);
  await p.setViewportSize({width:390,height:844});
  assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
  await u('name').fill('Qzzzzqxxyy');await u('searchName').click();await u('nameState').filter({hasText:'未命中'}).waitFor();
  assert.equal(await u('nameResults').locator('article').count(),0);
  assert.equal(await u('nameWeb').getAttribute('href'),bio.searchURL('Qzzzzqxxyy'));
  await u('text').fill('E. Meyen');
  await u('text').dblclick({position:{x:48,y:17}});
  await u('nameResults').locator('[data-record="gnd136929834"]').waitFor();
  assert.equal(await u('name').inputValue(),'E. Meyen');
  assert.equal(await u('text').inputValue(),'E. Meyen');
  await u('bioClose').click();await u('text').evaluate(t=>t.setSelectionRange(0,0));await u('lookup').click();
  assert.equal(await u('nameWeb').getAttribute('href'),null);
  await u('text').fill('another text');assert.ok(!await u('bio').isVisible());
  console.log('PASS offline UI, untrusted input, removal, exports, evidence isolation, page invalidation, 390 px');
  const loopback=await service.listen(),bad=await open(loopback);
  await bad.route('**/db-2024.js',r=>r.fulfill({contentType:'text/javascript',body:'window.FlorianBioData="'+zlib.gzipSync('[]').toString('base64')+'";'}));
  await query(bad);await $(bad,'m1-nameState').filter({hasText:'校验不符'}).waitFor();
  assert.equal(await $(bad,'m1-text').inputValue(),story);
  await bad.unroute('**/db-2024.js');await $(bad,'m1-searchName').click();
  await $(bad,'m1-nameResults').locator('article').first().waitFor();
  console.log('PASS invalid data rejected and local retry');
  const m=await open(loopback);await query(m);
  await $(m,'m1-matchNames').click();
  await $(m,'sendModel').waitFor();assert.equal(prompts.length,0);
  for(let i=0;i<4;i++){
   await $(m,'sendModel').click();
   await m.waitForFunction(()=>!document.getElementById('sendModel').disabled);
   if(i<3)assert.ok(!await $(m,'useResult').isVisible());
  }
  assert.equal(prompts.length,4);await $(m,'useResult').click();
  assert.match(await $(m,'m1-nameResults').locator('.bioClue').textContent(),/Der Dichter/);
  assert.equal(await $(m,'m1-text').inputValue(),story);
  assert.ok(!await $(m,'m1-bioSaved').isVisible());
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  console.log('PASS loopback preview, invalid IDs/quotes/extra fields blocked, valid hint only, no external traffic')
 }finally{service.server.close();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

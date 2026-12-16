'use strict';
const a=require('node:assert/strict'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url');
require('../app/edition-core');require('../app/han-grid');require('../app/han-study');require('../app/vendor/han-evidence');require('../app/vendor/han-metric');
const S=HanStudy,C=Edition,bank=HanEvidenceData;
const bytes=fs.readFileSync(path.resolve(__dirname,'../app/vendor/han-evidence.js'));
a.equal(require('crypto').createHash('sha256').update(bytes).digest('hex'),HanMetricData.src);
a.deepEqual(bank.fonts.map(t=>[...t.chars].length),[29589,3568,13906]);
for(const [s,ch] of [...'求牲分'].entries()){
 const i=[...bank.fonts[s].chars].indexOf(ch);
 const im=S.thumbnail(s,[ch,i]),match=S.query(im.p).sets[s][0];
 a.equal(match[0],ch);a.ok(match[2]>950);a.equal(S.thumbnail(s,['隱',i]),undefined)
}
a.equal(S.sample({ink:new Uint8Array(400),w:20},[0,0,20,20]),undefined);
const h={v:1,sha:'x',page:1,id:'t',box:[0,0,1,1],w:20,h:100,pw:20,ph:100,cols:1,rows:5,ends:[5],dir:'v',free:true,tone:'ink',lang:'tra',
 cells:[...'學而寺習之'].map((ok,i)=>({ok,b:[0,20*i,20,20*(i+1)]}))};
const c=h.cells[2];delete c.ok;
c.pp={v:1,chars:'寺時',weak:true,first:2,last:3};c.near=S.query(S.thumbnail(2,['分',[...bank.fonts[2].chars].indexOf('分')]).p);
const validate=z=>C.validateHan({id:'t',box:h.box,han:z},1,'x');
validate(h);const before=JSON.stringify(h);
const t=S.rank(h,2);a.equal(t.pick,'時');a.ok(t.pool.includes(t.pick));a.equal(t.pool[0],'寺');a.match(t.clue,/论语/);
a.equal(JSON.stringify(h),before);
for(const fn of [
 e=>e.v++,e=>e.sets.pop(),e=>e.sets[0].push(e.sets[0][0]),e=>e.sets[1][0][0]='!',e=>e.sets[1][1]=e.sets[1][0],e=>e.sets[2][0][1]=13906,e=>e.sets[0][0][2]=1001,e=>e.sets[0][4][2]=-1
]){
 const z=structuredClone(h);fn(z.cells[2].near);a.throws(()=>validate(z),/候选/)
}
const no=structuredClone(h);
delete no.cells[2].near;no.cells[2].pp.chars='寺';no.cells[2].t='時';no.cells[2].r='時';no.cells[2].note='時';
a.ok(!S.rank(no,2).pool.includes('時'));a.equal(S.rank(no,2).pick,'');
const oneSide=S.rank({...h,ends:[2,5]},2);a.equal(oneSide.pick,'');a.equal(oneSide.order[0].ch,'寺');a.match(oneSide.clue,/备选「時」/);
a.equal(S.rank({...h,ends:undefined},2).pick,'');
const unclued=structuredClone(h);
for(const i of [0,1,3,4]){unclued.cells[i].r=h.cells[i].ok;unclued.cells[i].t=h.cells[i].ok;delete unclued.cells[i].ok}
a.equal(S.rank(unclued,2).pick,'');
a.equal(S.csv(h,'auto').split('\r\n').length,6);
HanGrid.invalidate(h,2,1);a.equal(c.near,undefined);
async function test(){
 const ctrl=new AbortController();ctrl.abort();const snap=JSON.stringify(h);
 await a.rejects(()=>S.lookup({},h,ctrl.signal,()=>{}),{name:'AbortError'});a.equal(JSON.stringify(h),snap);
 console.log('PASS shape retrieval, two-sided clues, draft isolation, columns, CSV, atomic stop, 8 invalid records');
 const checkDir=process.env.HAN_CHECK;
 if(!checkDir)return;
 const {chromium}=require('playwright');
 const browser=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 try{
  const p=await browser.newPage({offline:true,acceptDownloads:true,viewport:{width:1430,height:960}}),errors=[];
  const q=id=>p.locator('#'+id),click=id=>q(id).click();
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});p.on('pageerror',e=>errors.push(e.message));
  p.on('dialog',d=>d.accept());
  await p.goto(pathToFileURL(path.resolve(__dirname,'../01_史料校译.html')).href+'#han');
  await click('hp-open');await q('sourceFiles').setInputFiles(path.resolve(checkDir,'arc-5.fedit'));
  await p.locator('#modal').getByRole('button',{name:'打开所选'}).click();
  await p.waitForSelector('.hp-examples canvas');await click('hp-hard');await p.waitForFunction(()=>!document.querySelector('#hp-body').inert);
  a.match(await q('hp-why').innerText(),/推读「日」/);a.equal(await q('hp-trial').inputValue(),'');
  const out=path.join(checkDir,'../view/');
  await p.screenshot({path:out+'review-'+(process.env.EDGE?'edge':'chrome')+'.png'});
  const [d]=await Promise.all([p.waitForEvent('download'),click('hp-analysis')]);const csv=fs.readFileSync(await d.path(),'utf8');
  a.match(csv,/终日不/);a.match(csv,/篆形/);
  const {b}=await C.unpack(new Blob([fs.readFileSync(path.resolve(checkDir,'arc-5.fedit'))]));
  const h2=b.pages[0].units[0].han;a.equal(csv.replace(/^\ufeff+/,''),S.csv(h2,'auto').replace(/^\ufeff+/,''));
  await q('hp-script').selectOption('0');a.equal(await p.locator('.hp-examples').count(),1);
  await q('hp-script').selectOption('auto');await p.locator('#hp-rank button').first().click();a.equal(await q('hp-trial').inputValue(),'日');
  await p.setViewportSize({width:390,height:844});await q('hp-near').scrollIntoViewIfNeeded();
  a.ok(await q('hanDialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1));await p.screenshot({path:out+'review-mobile.png'});
  await click('hp-keep');const [f]=await Promise.all([p.waitForEvent('download'),click('save')]);
  const u=(await C.unpack(new Blob([fs.readFileSync(await f.path())]))).b.pages[0].units[0];
  a.equal(u.han.cells[103].t,'日');a.deepEqual(u.han.cells[103].near,h2.cells[103].near);
  a.ok(!u.text&&!u.approved&&!u.checked&&!u.witness&&!u.han.cells[103].ok);a.deepEqual(errors,[]);
  console.log('PASS offline real import, jump to weak glyph, CSV contents, script selector, trial/reopen, mobile, no HTTP')
 }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});

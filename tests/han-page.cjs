'use strict';
// 合成练习页验证操作和失败保护。真实样本、参考字串和评测均在程序之外。
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path'),a=require('node:assert/strict'),fs=require('node:fs');
require('../app/edition-core');require('../app/han-grid');require('../app/han-page');
const G=HanGrid,C=Edition,H=HanPage;
for(const paper of [0,127,255])a.deepEqual(H.layout({w:500,h:450,gray:new Uint8Array(225000).fill(paper)}).cells,[]);
a.deepEqual(G.reference('甲乙\n丙\n丁戊己',1,6,[2,3,6]),[...'甲乙丙丁戊己']);
a.throws(()=>G.reference('甲乙\n丙丁\n戊己',1,6,[2,3,6]),/应有/);
a.deepEqual(G.position({ends:[2,3,6]},2),[2,1]);a.deepEqual(G.position({ends:[2,3,6]},4),[3,2]);
(async()=>{
 const browser=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 try{
  const p=await browser.newPage({offline:true,acceptDownloads:true,viewport:{width:1366,height:920}});
  const events=[],errors=[];let accept=true;
  p.on('request',r=>events.push(r.url()));p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>accept?d.accept():d.dismiss());
  const q=id=>p.locator('#'+id),click=id=>q(id).click(),done=()=>p.waitForFunction(()=>!document.querySelector('#hp-body').inert,null,{timeout:120000});
  const grab=async id=>{const [d]=await Promise.all([p.waitForEvent('download'),click(id)]);return fs.readFileSync(await d.path())};
  const open=async(name,buffer,mimeType='application/octet-stream')=>{
   await click('open');await q('sourceFiles').setInputFiles({name,mimeType,buffer});
   await p.locator('#modal').getByRole('button',{name:'打开所选'}).click();await q('hp-map').waitFor()
  };
  await p.goto(pathToFileURL(path.join(__dirname,'../01_史料校译.html')).href+'#han');await q('hp-map').waitFor();
  const before=await q('hp-size').innerText();await q('hp-trial').fill('雲');accept=false;
  await click('hp-page');await done();a.equal(await q('hp-trial').inputValue(),'雲');a.equal(await q('hp-size').innerText(),before);
  a.ok(!events.some(s=>s.includes('han-page-0.js')));accept=true;
  await q('hp-grade').selectOption('fine');await click('hp-page');
  await p.waitForFunction(()=>document.querySelector('#hp-status').innerText.includes('/'),null,{timeout:45000});
  a.ok(await q('hp-open').isDisabled());await click('hp-stop');await done();
  a.match(await q('hp-status').innerText(),/已停止/);a.equal(await q('hp-trial').inputValue(),'雲');
  await q('hp-grade').selectOption('fast');await click('hp-page');await done();
  const status=await q('hp-status').innerText();a.match(status,/整页完成.*快速/);a.equal(await q('hp-trial').inputValue(),'');
  const csv=(await grab('hp-export')).toString(),txt=(await grab('hp-txt')).toString();
  a.match(csv,/竖排分列/);a.match(csv,/PP-OCRv5_mobile_rec/);a.match(txt,/第 2 列 · 1 字/);
  await click('hp-keep');const raw=await grab('save'),{b}=await C.unpack(new Blob([raw])),u=b.pages[0].units[0],h=u.han;
  a.ok(h.ends.length>=2);a.equal(h.rows,h.cells.length);a.equal(h.ends.at(-1),h.rows);a.ok(u.text.startsWith('春□')&&!u.approved&&!u.checked);
  for(const [i,c] of h.cells.entries()){
   a.ok(!c.ok&&!c.t&&!c.r);
   if(c.pp)a.equal(G.position(h,c.pp.first)[0],G.position(h,c.pp.last-1)[0])
  }
  for(const bad of [null,[],[1,1,h.rows],[4,2,h.rows],[0,h.rows],[1.5,h.rows],[h.rows-1]]){
   const v=structuredClone(b);v.pages[0].units[0].han.ends=bad;a.throws(()=>C.validate(v),/列边界/)
  }
  const bad=structuredClone(b),x=bad.pages[0].units[0].han;
  x.cells[x.ends[0]].pp={v:1,chars:'甲',weak:false,first:x.ends[0]-1,last:x.ends[0]+1,engine:'server'};
  a.throws(()=>C.validate(bad),/增强/);x.cells[x.ends[0]].pp.first++;C.validate(bad);
  x.cells[x.ends[0]].pp.engine='other';a.throws(()=>C.validate(bad),/增强/);
  await open('整页.fedit',raw);a.equal((await grab('hp-export')).toString(),csv);
  await p.setViewportSize({width:390,height:844});await p.waitForFunction(()=>document.querySelector('#hp-map').clientWidth<=390);
  a.ok(await q('hanDialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
  if(process.env.HAN_CHECK)await p.screenshot({path:path.join(process.env.HAN_CHECK,'page-mobile.png')});
  await p.setViewportSize({width:1366,height:920});
  await click('hp-ref');await q('hp-input').fill(h.ends.map((v,j)=>'甲'.repeat(v-(h.ends[j-1]||0))).join('\n'));await click('hp-apply');
  a.match(await q('hp-status').innerText(),/已对位/);
  await click('hp-pop');await click('hp-keep');const popped=(await C.unpack(new Blob([await grab('save')]))).b.pages[0].units[0].han;
  a.equal(popped.ends.at(-1),h.rows-1);a.ok(popped.cells.every(c=>c.r==='甲'));
  await open('重切.fedit',raw);await click('hp-layout');await q('hp-cols').fill('2');await q('hp-rows').fill('4');await click('hp-reset');await click('hp-keep');
  const cut=(await C.unpack(new Blob([await grab('save')]))).b.pages[0].units[0].han;
  a.ok(!cut.ends&&cut.rows===4&&cut.cols===2);
  const blank=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=400;c.height=460;const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,400,460);return c.toDataURL().split(',')[1]});
  await open('空白页.png',Buffer.from(blank,'base64'),'image/png');const empty=await q('hp-size').innerText();
  await click('hp-page');await done();a.match(await q('hp-status').innerText(),/未检出/);a.equal(await q('hp-size').innerText(),empty);
  a.deepEqual(events.filter(u=>/^https?:/.test(u)),[]);a.deepEqual(errors,[]);
  console.log('PASS page, abort, blank, reopen, CSV/TXT, variable columns, invalid projects, mobile, manual recut, no HTTP.',status)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
require('../app/edition-core');require('../app/han-grid');require('../app/han-lines');
const L=HanLines,G=HanGrid,C=Edition;
const w=50,h=200,ink=new Uint8Array(w*h);
for(let y=0;y<h;y++){
 for(let x=8;x<42;x++)if((y+7)%50>14||x===25)ink[y*w+x]=240
}
const bs=[[0,0,50,60],[0,60,50,110],[0,110,50,155],[0,155,50,200]],c=L.profile({w,h,ink},bs);
const z=L.proposals(c);
a.deepEqual(new Set(z.map(o=>o.kind)),new Set(['原切','移界','合并','拆开']));
for(const {cuts} of z){a.equal(cuts[0],0);a.equal(cuts.at(-1),h);a.ok(cuts.every((v,i)=>!i||v>cuts[i-1]))}
const best=L.path(c,4);a.ok(best.every((y,i)=>Math.abs(y-i*50)<=7));
a.equal(L.clean('無法辨識這些字',6),'');a.equal(L.clean('永永永永',4),'');a.equal(L.clean('天地玄黃',1),'');
a.equal(L.clean('甲𠮷□。',3),'甲𠮷□');
const pp=Array.from('天地玄黃',ch=>({chars:ch,weak:false}));
a.deepEqual(L.align(pp,'天玄黃').mapped,[...'天□玄黃']);a.deepEqual(L.align(pp,'天人地玄黃').mapped,[...'天地玄黃']);
a.equal(L.combine({pp,trace:[.9,.98,.2,.5]},'無人草書'),'天地草書');
const mock=(cells,trace)=>cells.map(()=>{trace.push(.35);return {chars:'山',weak:true}});
(async()=>{
 const input={cells:bs.map(b=>({b})),ends:[4],rows:4,tone:'ink'},snapshot=structuredClone(input);
 global.HanEnhance={run:async (src,{cells},s,p,m,trace)=>mock(cells,trace)};
 const cancelled=new AbortController();
 await a.rejects(L.run(null,input,{w,h,ink},cancelled.signal,undefined,false,()=>{cancelled.abort();return '天地玄黃'}),{name:'AbortError'});
 a.deepEqual(input,snapshot);
 const fail=await L.run(null,input,{w,h,ink},new AbortController().signal,undefined,false,async()=>{throw Error('offline')});
 a.equal(fail.failed,true);a.equal(fail.page.lines[0].raw,'');a.equal(fail.page.lines[0].chosen,fail.page.lines[0].offline);
 const ok=await L.run(null,input,{w,h,ink},new AbortController().signal,undefined,false,async()=> '山川河');
 const line=ok.page.lines[0];a.equal(line.text,'山川河');a.equal(line.options[line.chosen].kind,'合并');
 const first=HanLines.inspect(ok.page,0);a.equal(first.mapped,'山');a.ok(first.together);
 a.equal(HanLines.inspect(ok.page,2).together,false);
 a.deepEqual(input,snapshot);
 const browser=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 try{
  const p=await browser.newPage({offline:true,acceptDownloads:true,viewport:{width:1366,height:900}});
  const errors=[];p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')});
  p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  const q=id=>p.locator('#'+id),click=id=>q(id).click(),done=()=>p.waitForFunction(()=>!document.querySelector('#hp-body').inert,null,{timeout:120000});
  const grab=async id=>{const [d]=await Promise.all([p.waitForEvent('download'),click(id)]);return fs.readFileSync(await d.path())};
  await p.goto(pathToFileURL(path.join(__dirname,'../01_史料校译.html')).href+'#han');await q('hp-map').waitFor();
  await q('hp-grade').selectOption('fast');await q('hp-trial').fill('草');
  await click('hp-cursive');await click('hp-stop');await done();
  a.equal(await q('hp-trial').inputValue(),'草');a.ok(await q('hp-joint').isHidden());
  await click('hp-cursive');await done();a.match(await q('hp-status').innerText(),/笔脉 0 列/);
  const more=q('hp-joint').locator('summary');await more.click();
  a.ok(await q('hp-joint').locator('.hp-line-options canvas').count()>=3);
  await q('hp-joint').locator('.hp-line-chars button').nth(2).click();a.match(await q('hp-place').innerText(),/3 字/);
  const csv=(await grab('hp-analysis')).toString('utf8');a.match(csv,/各切法首读与纵坐标/);a.match(csv,/合并/);
  await p.setViewportSize({width:390,height:844});
  a.ok(await q('hanDialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
  await p.setViewportSize({width:1366,height:900});
  await click('hp-keep');const raw=await grab('save'),{b}=await C.unpack(new Blob([raw]));
  const u=b.pages[0].units[0],han=u.han;a.ok(han.lines.every(l=>!l.raw&&l.chosen===l.offline));
  a.ok(!u.witness&&!u.approved&&han.cells.every(c=>!c.ok&&!c.t&&!c.r));
  for(const change of [l=>l.chosen=100,l=>l.options[0].cuts[1]=-1,l=>l.text='<script>',l=>l.raw='0',l=>l.offline=.1,l=>l.options=[]]){
   const v=structuredClone(b);change(v.pages[0].units[0].han.lines[0]);a.throws(()=>C.validate(v),/草书|整列/)
  }
  G.invalidate(han,0,1);a.ok(!han.lines);
  await click('open');await q('sourceFiles').setInputFiles({name:'再读.fedit',mimeType:'application/octet-stream',buffer:raw});
  await p.locator('#modal').getByRole('button',{name:'打开所选'}).click();await q('hp-joint').waitFor();
  await q('hp-grade').selectOption('fast');await click('hp-page');await done();
  a.ok(await q('hp-joint').isHidden());a.deepEqual(errors,[]);
  console.log('PASS DP, alignment, invalid reads, abort, fallback, original preserved, visual comparison, CSV, reopen, invalid project, mobile, ordinary page, no HTTP')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

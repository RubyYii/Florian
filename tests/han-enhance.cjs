'use strict';
// 自拟页，断网。测试候选独立性、项目往返、改框清除、低分留疑与纸色，不估计真实文献准确率。
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path'),a=require('node:assert/strict'),fs=require('node:fs');
require('../app/edition-core');require('../app/han-grid');
const G=HanGrid,C=Edition;
for(const vert of [true,false])for(const [paper,ink,expected] of [[118,19,'ink'],[146,225,'white'],[21,222,'white'],[236,48,'ink']]){
 const width=vert?44:308,height=vert?308:44,data=new Uint8ClampedArray(width*height*4);
 for(let i=0;i<width*height;i++){
  const x=i%width,y=Math.floor(i/width),u=vert?x:y,v=(vert?y:x)%44;
  const col=u>6&&u<37&&v>5&&v<38&&(u%6<3||v%9===0)?ink:paper;
  data.set([col,col,col,255],i*4)
 }
 const cv={width,height,getContext:()=>({getImageData:()=>({data})})},s=G.scan(cv);
 a.equal(s.tone,expected);a.equal(G.scan(cv,'white').tone,'white');
 const g=G.grid(s,vert?'v':'h');a.equal(g.cols,1);a.equal(g.rows,7);
 a.equal(G.grid(s,vert?'v':'h',1,5,false).cells.length,5)
}
const pp={v:1,chars:'𠀀風鳳',weak:true,first:0,last:1};
a.equal(G.read({pp}),'□');a.equal(G.lead({pp}),'𠀀');a.equal(G.read({pp:{...pp,weak:false},r:'□'}),'□');
a.equal(G.read({pp:{...pp,weak:false},s:'葉'}),'□');a.equal(G.read({pp,ok:'木'}),'木');
const group={cells:[0,1,2].map((v,i)=>({pp:{...pp,first:i<2?0:2,last:i<2?2:3},t:'竹'}))};
G.invalidate(group,1,1);a.deepEqual(group.cells.map(t=>!!t.pp),[false,false,true]);a.equal(group.cells[1].t,'竹');
(async()=>{
 const browser=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome',headless:true});
 try{
 const p=await browser.newPage({offline:true,acceptDownloads:true,viewport:{width:1330,height:900}});
 const events=[],errors=[];p.on('request',r=>events.push(r.url()));p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
 const q=id=>p.locator('#'+id),click=id=>q(id).click();
 const done=()=>p.waitForFunction(()=>!document.querySelector('#hp-body').inert,null,{timeout:60000});
 const grab=async id=>{const [d]=await Promise.all([p.waitForEvent('download'),click(id)]);return fs.readFileSync(await d.path())};
 await p.goto(pathToFileURL(path.join(__dirname,'../01_史料校译.html')).href+'#han');await q('hp-map').waitFor();
 a.ok(!events.some(u=>u.endsWith('han-model.js')));
 await q('hp-trial').fill('雲');await click('hp-enhance');await done();
 a.match(await q('hp-status').innerText(),/已复读/);a.equal(await q('hp-trial').inputValue(),'雲');
 a.ok(await q('hp-pp').locator('button').count()>0);
 await q('hp-pp').locator('button').first().click();a.equal(await q('hp-trial').inputValue(),await q('hp-pp').locator('button').first().innerText());
 a.match((await grab('hp-export')).toString(),/PP-OCRv5_mobile_rec/);a.match((await grab('hp-txt')).toString(),/增强首选/);
 await click('hp-keep');const raw=await grab('save'),{b}=await C.unpack(new Blob([raw])),u=b.pages[0].units[0];
 a.ok(!u.witness&&u.text.startsWith('春□')&&!u.approved&&!u.checked);
 const cells=u.han.cells;a.ok(cells.filter(c=>c.pp).length>20);
 for(const [i,c] of cells.entries())if(c.pp){a.equal(c.pp.first,7*Math.floor(i/7));a.equal(c.pp.last,c.pp.first+7);a.ok(!c.ok)}
 for(const bad of [null,{chars:'字字'},{chars:'<>'},{chars:'木木火金'},{weak:1},{v:2},{first:2},{last:8},{last:0}]){
  const bb=structuredClone(b);bb.pages[0].units[0].han.cells[0].pp=bad?{...pp,...bad}:null;
  a.throws(()=>C.validate(bb),/增强/)
 }
 await click('open');await q('sourceFiles').setInputFiles({name:'重开.fedit',mimeType:'application/octet-stream',buffer:raw});await p.locator('#modal').getByRole('button',{name:'打开所选'}).click();await q('hp-map').waitFor();
 a.ok(await q('hp-pp').isVisible());
 await p.setViewportSize({width:390,height:844});await p.waitForFunction(()=>document.querySelector('#hp-map').clientWidth<=390);
 a.ok(await q('hanDialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
 if(process.env.HAN_CHECK)await p.screenshot({path:path.join(process.env.HAN_CHECK,'pp-mobile.png')});
 await p.setViewportSize({width:1330,height:900});
 await q('hp-tone').selectOption('white');a.equal(await q('hp-pp').locator('button').count(),0);
 await click('hp-keep');const updated=(await C.unpack(new Blob([await grab('save')]))).b.pages[0].units[0].han.cells;
 a.ok(updated.every(c=>!c.pp));a.equal(updated[1].t,cells[1].t);
 a.equal(events.filter(u=>u.endsWith('han-model.js')).length,1);a.deepEqual(events.filter(u=>/^https?:/.test(u)),[]);a.deepEqual(errors,[]);
 console.log('PASS local model, grouped OCR, contrast, manual counts, group invalidation, weak/disputed readings, CSV/TXT, reopen, mobile, 9 invalid projects, no HTTP')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

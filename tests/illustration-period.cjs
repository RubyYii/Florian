// 自编图像。对照版面方向、透明像素、局部试读与配对状态隔离，绝不把测试字句当成史料。
'use strict';
const a=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
require('../app/illustration-match');
const M=IllustrationMatch;
function fixture(mode){
 const width=640,height=640,data=new Uint8ClampedArray(4*width*height).fill(255);
 function rect(x,y,u,v){
  for(let j=y;j<y+v;j++)for(let i=x;i<x+u;i++){
   const k=(mode==='side'?i*width+j:j*width+i)*4;data.fill(20,k,k+3)
  }
 }
 if(mode!=='only')rect(82,65,400,180);
 for(let y=mode==='only'?54:342;y<(mode==='only'?581:600);y+=mode==='only'?22:34)
  for(let x=45;x<590;x+=mode==='only'?23:27){
   rect(x,y,5,17);rect(x+5,y+3,9,4);rect(x+14,y,4,16)
  }
 return {width,height,data,getContext:()=>({getImageData:()=>({data})})}
}
const all=M.suggest(fixture('only'),[]);
a(all.band);a.equal(all.boxes.length,0);a(all.more.length);
for(const m of ['mixed','side']){
 const q=M.suggest(fixture(m),[]);
 a.equal(q.band.vertical,m==='side');a.equal(q.boxes.length,1);
 a(q.boxes[0][m==='side'?2:3]<5e5)
}
const pixel=M.sample({width:3,height:1,getContext:()=>({getImageData:()=>({data:[0,0,0,0,0,0,0,255,255,0,0,255]})})});
a.deepEqual([...pixel.lum],[255,0,64]);
const big=M.sample({width:2501,height:1003,getContext:()=>({getImageData:(x,y,w,h)=>({data:new Uint8Array(w*h*4).fill(255).map((v,i)=>i%4===3?v:73)})})});
a.equal(big.w,1024);a(big.lum.every(v=>v===73));
const s='هٰذَا،نَصٌّ؛مَا؟مثال';a.equal(M.clauses(s).length,4);a.equal(M.clauses(s).map(q=>q.quote).join(''),s);
a.equal(M.clauses('阿·甲').length,1);
console.log('PASS text rows, side columns, mixed art, transparent sheet, stripe boundaries, RTL offsets');
(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'}),bad=[];
 try{
  const p=await b.newPage({offline:true,viewport:{width:1210,height:820}});
  p.setDefaultTimeout(15000);
  p.on('pageerror',e=>bad.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))bad.push(r.url())});
  const url=f=>pathToFileURL(path.resolve(__dirname,'..',f)).href;
  await p.goto(url('01_史料校译.html')+'#han');await p.locator('#hp-map').waitFor();
  await p.addScriptTag({url:url('app/illustration-match.js')});
  await p.evaluate(pixels=>{
   const sheet=document.createElement('canvas');sheet.width=640;sheet.height=640;
   sheet.getContext('2d').putImageData(new ImageData(Uint8ClampedArray.from(atob(pixels),c=>c.charCodeAt(0)),640,640),0,0);
   window.srcSheet=sheet;window.before=sheet.toDataURL();window.stopped=0;window.readJobs=[];
   HanPicture.find=async()=>[];
   window.showTest=(empty=false)=>{
    const units=[{id:'a',box:[.08,.078,.78,.035],text:empty?'':'نَصٌّ،هنا'},{id:'b',box:[.1,.14,.1,.5],text:empty?'':'甲乙'}];
    window.plan=IllustrationMatch.open({sheet,page:1,units,ref:{},figures:empty?[{id:'kept',rect:[0,0,87000,87000]}]:[]});
   };
   window.FrakturEngine={run(canvas,{models,signal}){
    window.readJobs.push([canvas.width,canvas.height,...models]);
    if(window.blocked)return new Promise((_,reject)=>signal.addEventListener('abort',()=>{stopped++;reject(signal.reason)},{once:true}));
    return Promise.resolve(models.map(code=>({text:'مثال',code})))
   }};
   window.HanEnhance={run:async(c,{cells,rows},signal,_,precise)=>{
    if(rows!==2||cells[0].b[3]!==cells[1].b[1]||cells[1].b[3]!==c.height)throw Error('格子边界错误');
    return [{chars:'甲乙'},precise?null:{chars:'丙'}]
   }};
   showTest()
  },Buffer.from(fixture('only').data).toString('base64'));
  const id=s=>p.locator('#im'+s),click=s=>id(s).click(),ready=()=>p.locator('#imDesk[data-ready]').waitFor();
  const draw=async button=>{
   await click(button);const r=await id('Paper').boundingBox();
   await p.mouse.move(r.x+r.width*.15,r.y+r.height*.1);await p.mouse.down();
   await p.mouse.move(r.x+r.width*.55,r.y+r.height*.25,{steps:4});await p.mouse.up()
  };
  await ready();a.equal(await p.locator('.im-card').count(),0);a.match(await id('Status').textContent(),/密集文字/);
  await draw('Draw');await click('More');a(await id('Erase').isVisible());await click('Erase');
  a.equal(await p.locator('.im-card').count(),1);a(await id('Use').isDisabled());
  a.equal(await p.locator('#imParts button').first().evaluate(e=>getComputedStyle(e).direction),'rtl');
  await p.locator('#imProbe summary').click();await id('Method').selectOption('dual-ara');
  a(await p.locator('#imTone option[value="spaced"]').evaluate(option=>option.disabled));
  await click('Read');a.equal(await p.locator('#imReadings p[dir=rtl]').count(),2);
  a.match(await id('Readings').innerText(),/相同/);a(await id('Use').isDisabled());
  await draw('Area');a.equal(await p.locator('.im-manual').count(),0);a(await id('Restore').isVisible());
  a.equal(await id('Readings').innerText(),'');await click('Restore');a(await id('Restore').isHidden());
  await id('Method').selectOption('dual-lat');await id('Tone').selectOption('red');await click('Read');
  a.match(await id('Readings').innerText(),/色差/);
  await id('Tone').selectOption('raw');await p.evaluate(()=>{window.blocked=true});await click('Read');
  await id('Unit').selectOption('1');a.equal(await p.evaluate(()=>stopped),1);
  a.equal(await id('Readings').innerText(),'');await id('Method').selectOption('grid');
  for(const v of ['0','1.5','49','']){await id('Count').fill(v);a(await id('Read').isDisabled())}
  await id('Count').fill('2');await click('Read');a.deepEqual(await p.locator('#imReadings p').allTextContents(),['甲丙','甲□']);
  a.deepEqual(await p.locator('#imParts button').allTextContents(),['甲乙']);
  await p.setViewportSize({width:360,height:750});a(await id('Side').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  await p.locator('.im-card').first().click();await click('Use');
  const res=await p.evaluate(()=>plan);a.equal(res.quote.quote,'甲乙');a.equal(res.items.length,1);
  await p.evaluate(()=>{showTest(true)});await ready();a.equal(await p.locator('.im-card').count(),1);
  await p.locator('.im-card').click();a(await id('Use').isDisabled());a(await id('Keep').isDisabled());
  await p.locator('#imProbe summary').click();await id('Method').selectOption('dual-lat');
  await click('Read');await click('Read');a.equal(await p.evaluate(()=>stopped),2);
  await click('Read');await click('Close');a.equal(await p.evaluate(()=>stopped),3);
  a.equal(await p.evaluate(()=>plan),null);a(await p.evaluate(()=>srcSheet.toDataURL()===before));
  a.deepEqual(bad,[]);console.log('PASS optional proposals, RTL, temporary area, cancellation, grid, empty source, untouched original, mobile, offline',b.version())
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

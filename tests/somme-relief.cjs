'use strict';
const assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const disk=name=>pathToFileURL(path.join(root,name)).href;
const replay='示例/索姆河1916/索姆河_141天同图回放.html';

async function run(){
 const browser=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 try{
  const p=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  await p.route(/^https?:/,r=>{errors.push('unexpected network access');return r.abort()});
  await p.goto(disk('打开工坊.html')+'#4');
  await p.waitForFunction(()=>window.Wargame?.snapshot()==='1916-07-01/G95');
  const m=p.frames().find(f=>f.url().includes('141'));
  const color=m.locator('#show-relief'),lines=m.locator('#show-contours');
  const geometry=()=>m.evaluate(()=>JSON.stringify([W,H,scale,cx,cy,$('features').innerHTML,
    $$('.m-label,.hex-token').map(el=>el.outerHTML)]));
  const pixels=()=>m.evaluate(()=>{
   const c=$('relief-surface'),a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   let green=0,brown=0,ink=0,sum=0;
   for(let i=0;i<a.length;i+=4){
    if(a[i+3]){
     if(a[i+1]>a[i]+15)green++;
     if(a[i]>a[i+1]+25)brown++;
     ink++;sum=(Math.imul(sum,31)+a[i]+a[i+1]*257+a[i+3]*73)>>>0;
    }
   }
   return {green,brown,ink,sum};
  });
  assert(await color.isChecked());assert(!await lines.isChecked());
  const shape=await geometry(),base=await pixels();
  assert(base.green>1000&&base.brown>1000);
  assert.equal(await m.locator('.hex-token').count(),36);
  await lines.check();const both=await pixels();assert.notEqual(both.sum,base.sum);
  await color.uncheck();const onlyLines=await pixels();
  assert(onlyLines.ink>1000&&onlyLines.ink<base.ink*.6);
  await lines.uncheck();assert(await m.locator('#relief-surface').isHidden());
  assert.equal(shape===await geometry(),true);
  await m.locator('.tools [data-act="layers"]').click();
  await m.locator('#layers [data-relief="color"]').check();
  assert(await color.isChecked());assert.deepEqual(await pixels(),base);
  await m.locator('#layers [data-relief="lines"]').check();assert(await lines.isChecked());
  await m.locator('#layers button').click();
  await m.locator('#relief-key').click();
  assert.match(await m.locator('#mbody').innerText(),/213 米/);
  await m.locator('[data-act="close"]').click();
  await m.evaluate(()=>{seek(which.K119);action('focus')});
  const labels=await m.locator('#height-labels text').allTextContents();
  assert(labels.length&&labels.every(t=>+t>0&&+t%20===0));
  await lines.uncheck();assert.equal(await m.locator('#height-labels text').count(),0);
  // Pixel colors at low and high terrain must track the grid on zoom and pan.
  const samples=await m.evaluate(()=>{
   const d=SommeElevation,bytes=atob(d.samples);
   const probe=([x,y])=>{
    const c=$('relief-surface'),[u,v]=proj([x,y]);
    const pixel=c.getContext('2d').getImageData(Math.floor(u*c.width/W),Math.floor(v*c.height/H),1,1).data;
    const elev=bytes.charCodeAt(Math.round((y-d.top)/d.step)*d.width+Math.round((x-d.left)/d.step));
    return [elev,...pixel];
   };
   const points=[[402,752],[486,414]];
   action('all');const a=points.map(probe);
   zoom(1.55);cam.x+=48;cam.y-=15;draw();const b=points.map(probe);
   cam.x=5000;draw();const alpha=$('relief-surface').getContext('2d').getImageData(60,60,1,1).data[3];
   action('all');return {a,b,alpha};
  });
  for(const [lo,hi] of [samples.a,samples.b]){
   assert(lo[0]<hi[0]&&lo[1]<lo[2]&&hi[1]>hi[2]);assert.equal(lo[4],255);assert.equal(hi[4],255);
  }
  assert.equal(samples.alpha,0);
  await lines.check();
  await m.evaluate(()=>{jump(44,-1,3)});
  assert.equal(await m.locator('#map [data-mapid],.hex-token').count(),0);
  assert.deepEqual(await pixels(),both);
  for(const width of [1024,768,390,320]){
   await p.setViewportSize({width,height:844});
   await m.waitForFunction(w=>innerWidth===w&&W===$('canvas').clientWidth&&H===$('canvas').clientHeight,width);
   assert(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert(await color.isVisible()&&await lines.isVisible());
  }
  await p.setViewportSize({width:1440,height:900});
  await p.route('**/elevation.js*',r=>r.fulfill({contentType:'application/javascript',body:'const SommeElevation={width:25,height:8,step:4,samples:"AQ=="};'}));
  await p.goto(disk(replay));
  await p.locator('.hex-token').first().waitFor();
  assert(await p.locator('#relief-surface').isHidden());
  assert.match(await p.locator('#relief-tools').innerText(),/留空/);
  assert.equal(await p.locator('.hex-token').count(),36);
  console.log(JSON.stringify({samples,labels,errors}));assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});

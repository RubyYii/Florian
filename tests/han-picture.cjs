'use strict';
// 只用自编图页。录入、取消和保存走浏览器入口，另用可控候选复现未标弱读的分歧。
const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
require('../app/edition-core');require('../app/han-picture');
const fake={b:[0,0,20,20],cells:[[0,0,20,20]]};
a.equal(HanPicture.selected([[fake]],()=>false).rows,0);
a.throws(()=>HanPicture.selected([[{cells:Array(4602).fill(fake.b)}]]),/4601/);
const grid=HanPicture.selected([[fake,fake]]);grid.cells[0].b[0]=3;a.equal(fake.b[0],0);a.deepEqual(grid.ends,[1,2]);
(async()=>{
 const b=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'}),errors=[],requests=[];
 const p=await b.newPage({offline:true,viewport:{width:1366,height:920}});let accept=true;
 const el=k=>p.locator('#'+k),hp=id=>el('hp-'+id),click=id=>hp(id).click(),done=()=>p.waitForFunction(()=>!document.getElementById('hp-body').inert,null,{timeout:90000});
 const open=async(name,buffer)=>{
  if(await hp('open').isVisible())await click('open');else await el('open').click();
  await el('sourceFiles').setInputFiles({name,mimeType:name.endsWith('png')?'image/png':'application/octet-stream',buffer});
  await el('modal').getByRole('button',{name:'打开所选'}).click();await hp('map').waitFor()
 };
 const pick=async()=>{await click('picture');await hp('pick').waitFor()};
 const shot=async name=>{if(process.env.HAN_CHECK)await p.screenshot({path:path.join(process.env.HAN_CHECK,name+'.png')})};
 p.on('request',r=>requests.push(r.url()));p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>accept?d.accept():d.dismiss());
 try{
  await p.goto(pathToFileURL(path.resolve(__dirname,'../01_史料校译.html')).href+'#han');await hp('map').waitFor();
  a(!requests.some(u=>u.endsWith('han-detect.js')));
  const png=await p.evaluate(()=>{
   const c=document.createElement('canvas');c.width=1600;c.height=1100;const ctx=c.getContext('2d');
   ctx.fillStyle='#eee1c9';ctx.fillRect(0,0,c.width,c.height);
   ctx.fillStyle='#232323';ctx.font='42px SimSun,serif';ctx.textBaseline='top';ctx.textAlign='center';
   for(const [x,text] of [[1260,'春風吹過小橋東'],[1190,'橋邊垂柳映長堤'],[490,'一葉輕舟'],[420,'載月而歸']])
    Array.from(text).forEach((v,j)=>ctx.fillText(v,x,120+j*55));
   ctx.beginPath();ctx.ellipse(820,750,350,145,.15,0,Math.PI*2);ctx.fillStyle='#a75931';ctx.fill();
   ['#900020','#202088','#00a666','#f4c300','#171715'].forEach((v,i)=>{ctx.fillStyle=v;ctx.fillRect(500+i*80,1010,80,65)});
   return c.toDataURL().split(',')[1]
  });
  await open('scan.png',Buffer.from(png,'base64'));await hp('trial').fill('山');
  await click('picture');await click('stop');await done();a.match(await hp('status').innerText(),/停止/);a.equal(await hp('trial').inputValue(),'山');
  await pick();await shot('图谱选列');
  const groups=hp('pickGroups').locator('section');
  a.equal(await groups.count(),2);a.equal(await hp('pickMarks').locator('button').count(),4);
  await click('pickNone');a(await hp('pickRead').isDisabled());
  await groups.first().locator('.pc-row button').click();a.match(await hp('pickSummary').innerText(),/2 \/ 4 列/);
  await hp('pickMarks').locator('button').first().click();a.match(await hp('pickSummary').innerText(),/1 \/ 4 列/);
  await p.setViewportSize({width:390,height:844});await shot('图谱选列窄屏');a(await hp('pick').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  await p.keyboard.press('Escape');await done();a.equal(await hp('trial').inputValue(),'山');
  await p.setViewportSize({width:1366,height:920});await pick();
  accept=false;await click('pickRead');await done();a.equal(await hp('trial').inputValue(),'山');accept=true;
  await hp('grade').selectOption('fast');await pick();await groups.first().locator('.pc-row button').click();await click('pickRead');await done();
  a.match(await hp('status').innerText(),/图谱分栏 · 快速 · 2 列/);a.equal(await hp('trial').inputValue(),'');
  await click('keep');const [d]=await Promise.all([p.waitForEvent('download'),el('save').click()]);
  const archive=fs.readFileSync(await d.path()),{b:book}=await Edition.unpack(new Blob([archive])),u=book.pages[0].units[0];
  a.equal(book.files[0].sha,await Edition.digest(Buffer.from(png,'base64')));a(!u.approved&&!u.checked&&!u.text);
  a.equal(u.han.ends.length,2);a(u.han.cells.every(c=>c.b[0]>1050&&c.b[3]<570&&!c.t&&!c.ok));
  a(u.han.cells.some(c=>c.pp));await open('校读.fedit',archive);a.match(await hp('size').innerText(),/2 列/);
  // 手动补入一列，检查屏幕缩放后的纵横坐标和字格数量。
  await p.evaluate(()=>{HanPicture.find=async()=>[]});
  await pick();a(await hp('pickRead').isDisabled());await hp('pickCount').fill('4');await click('pickAdd');
  const area=await hp('pickMarks').boundingBox();
  const move=(x,y)=>p.mouse.move(area.x+x*area.width/1600,area.y+y*area.height/1100);
  await move(454,115);await p.mouse.down();await move(519,340);await p.mouse.up();
  a.match(await hp('pickSummary').innerText(),/1 \/ 1 列 · 4 格/);
  await p.evaluate(()=>{HanEnhance.run=async(src,page)=>page.cells.map((c,k)=>({v:1,first:0,last:4,chars:k===1?'骨膏':'舟',weak:false}))});
  await click('pickRead');await done();await click('alternate');a.match(await hp('place').innerText(),/2 字/);
  a.match(await hp('pp').innerText(),/膏/);a.equal(await hp('trial').inputValue(),'');a.match(await hp('xy').innerText(),/^45\d,17\d/);
  await hp('pp').getByRole('button',{name:'膏'}).click();a.equal(await hp('trial').inputValue(),'膏');a.equal(await hp('verified').inputValue(),'');
  await p.evaluate(()=>{HanEnhance.run=async(src,page,signal,report,fine)=>page.cells.map((c,k)=>({v:1,first:0,last:4,chars:k===1?(fine?'膏':'骨'):'舟',weak:false}))});
  await click('compare');await done();a.match(await hp('compareInfo').innerText(),/1 格首选不同/);
  a.match(await hp('compareChoices').innerText(),/骨/);a.match(await hp('compareChoices').innerText(),/膏/);
  a.equal(await hp('trial').inputValue(),'膏');a.equal(await hp('verified').inputValue(),'');
  await p.evaluate(()=>{HanEnhance.run=async(src,page,signal)=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}))});
  await click('compare');await click('stop');await done();a.match(await hp('status').innerText(),/已停止/);
  a.match(await hp('compareChoices').innerText(),/膏/);a.equal(await hp('trial').inputValue(),'膏');
  await p.evaluate(()=>{HanPicture.find=async()=>{throw Error('测试中断')}});
  await click('picture');await done();a.match(await hp('status').innerText(),/测试中断/);a.equal(await hp('trial').inputValue(),'膏');
  await click('pop');a.equal(await hp('compareChoices').innerText(),'');a(await hp('compareNext').isHidden());
  a.deepEqual(errors,[]);a.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);
  console.log('PASS offline, real detector, abort, two regions, column selection, cancel, read, archive, reopen, mobile, manual coordinates, alternative trial, error protection')
 }catch(e){console.error(errors,await hp('status').innerText().catch(()=>''));await shot('图谱排查');throw e}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

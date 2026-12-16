'use strict';
// 离线实测。书法只验证大小不齐的手框，黑底页由本机字体生成。
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict');
require('../app/edition-core');const C=Edition;
(async()=>{
 const b=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome',headless:true});
 try{
  const p=await b.newPage({viewport:{width:1300,height:860},acceptDownloads:true,offline:true});
  p.setDefaultTimeout(10000);const errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')});
  const q=id=>p.locator('#'+id),click=id=>q(id).click(),v=id=>q(id).innerText();
  const done=()=>p.waitForFunction(()=>!document.querySelector('#hp-body').inert,null,{timeout:100000});
  const grab=async id=>{const [d]=await Promise.all([p.waitForEvent('download'),click(id)]);return fs.readFileSync(await d.path())};
  const shot=async name=>{if(process.env.HAN_CHECK)await p.screenshot({path:path.join(process.env.HAN_CHECK,name+'.png')})};
  const save=async()=>{const data=await grab('save');return (await C.unpack(new Blob([data]))).b.pages[0].units[0]};
  const open=async files=>{await click('open');await q('sourceFiles').setInputFiles(files);await p.locator('#modal').getByRole('button',{name:'打开所选'}).click();await q('hp-map').waitFor()};
  const app=pathToFileURL(path.join(__dirname,'../01_史料校译.html')).href;
  await p.goto(app+'#han');await q('hp-map').waitFor();a.match(await v('hp-size'),/6列 × 7/);a.match(await v('hp-choices'),/風/);
  await shot('desktop');await p.setViewportSize({width:390,height:844});
  await p.waitForFunction(()=>document.querySelector('#hp-map').clientWidth<=390);
  a.equal(await q('hanDialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1),true);
  await shot('mobile');await p.setViewportSize({width:1300,height:860});
  await click('hp-ref');await q('hp-input').fill('短行');await click('hp-apply');a.match(await v('hp-status'),/应有 6 行/);await click('hp-hide');
  await click('hp-one');await done();a.match(await v('hp-reads'),/甲|乙/);console.log('single',await v('hp-reads'));
  await click('hp-all');await done();a.match(await v('hp-status'),/已对位/);
  await click('hp-batch');await q('hp-stop').click();await done();a.match(await v('hp-status'),/停止/);
  await q('hp-peers').locator('button').first().click();a.equal(await q('hp-trial').inputValue(),'風');
  await q('hp-note').fill('同页复现，先试读。');await click('hp-strip');a.match(await v('hp-list'),/试读/);
  const csv=(await grab('hp-export')).toString('utf8');a.match(csv,/同页复现/);a.match((await grab('hp-txt')).toString('utf8'),/〔推读·風〕/);
  const png=await grab('hp-png');a.equal(png.readUInt32BE(16),90);a.equal(png.readUInt32BE(20),84);
  await click('hp-keep');const saved=await grab('save'),u=(await C.unpack(new Blob([saved]))).b.pages[0].units[0];
  a.equal(u.han.cells[1].t,'風');a.equal(u.han.cells[1].ok,undefined);a.ok(!u.witness&&u.text.startsWith('春□'));
  await open({name:'续校.fedit',mimeType:'application/octet-stream',buffer:saved});a.equal(await q('hp-trial').inputValue(),'風');
  await click('hp-cancel');await q('text').evaluate(t=>{t.focus();t.setSelectionRange(1,2)});await click('hanProof');await click('hp-send');
  const r=await save();a.match(r.text,/春〔推读·風〕/);a.ok(r.witness.startsWith('春〔缺〕'));a.ok(!r.approved&&!r.checked);a.match(r.memo,/原图字框/);
  console.log('PASS direct entry, mobile, reference guard, OCR stop, trial, missing source, export, reopen');
  const generated=await p.evaluate(()=>{
   const img=(lines,dark,vertical)=>{
    const c=document.createElement('canvas');c.width=(vertical?lines.length:lines[0].length)*85;c.height=(vertical?lines[0].length:lines.length)*85;
    const ctx=c.getContext('2d');ctx.fillStyle=dark?'#13171a':'#ffffff';ctx.fillRect(0,0,c.width,c.height);
    ctx.font='62px "SimSun",serif';ctx.fillStyle=dark?'#e3e3e1':'#212121';ctx.textAlign='center';ctx.textBaseline='middle';
    lines.forEach((s,i)=>[...s].forEach((ch,j)=>ctx.fillText(ch,85*((vertical?lines.length-i-1:j)+.5),85*((vertical?j:i)+.52))));
    return c.toDataURL().split(',')[1]
   };
   return [img(['山水天地','石刻春風','山水長流'],true,true),img(['山水长流','风过小桥','山水天地'],false,false)]
  });
  await open(generated.map((s,k)=>({name:(k+1)+'.png',mimeType:'image/png',buffer:Buffer.from(s,'base64')})));
  a.equal(await q('hp-tone').inputValue(),'white');console.log('rubbing synthetic',await v('hp-size'));
  const layout=async()=>{if(!(await q('hp-setup').isVisible()))await click('hp-layout');await q('hp-cols').fill('3');await q('hp-rows').fill('4');await q('hp-fit').uncheck();await click('hp-reset')};
  await layout();await click('hp-batch');await done();a.match(await v('hp-status'),/已处理 12 格/);
  console.log('black page',await v('hp-status'));await q('hp-verified').fill('山');await click('hp-collect');
  await shot('rubbing');await click('hp-keep');const black=await save();a.equal(black.han.cells[0].ok,'山');a.ok(black.han.cells.some(c=>c.s||c.s2));a.ok(!black.witness&&!black.text);
  await click('next');await p.waitForFunction(()=>document.querySelector('#pageNum').innerText.startsWith('2'));
  await click('hanProof');a.equal(await q('hp-tone').inputValue(),'ink');await q('hp-lang').selectOption('sim');await q('hp-dir').selectOption('h');
  await layout();await click('hp-others');await done();a.match(await v('hp-peers'),/山/);
  await click('hp-batch');await done();a.match(await v('hp-status'),/已处理 12 格/);console.log('simplified',await v('hp-status'));
  await shot('horizontal');await click('hp-keep');const second=(await C.unpack(new Blob([await grab('save')]))).b.pages[1].units[0];
  a.equal(second.han.dir,'h');a.equal(second.han.lang,'sim');a.ok(second.han.cells.some(c=>c.lang==='sim'&&(c.s||c.s2)));
  await click('hanProof');await click('hp-free');
  const drag=async(x,y,r,s)=>{
   const rect=await q('hp-map').boundingBox(),px=x=>rect.x+rect.width*x,py=y=>rect.y+rect.height*y;
   await p.mouse.move(px(x),py(y));await p.mouse.down();await p.mouse.move(px(r),py(s),{steps:6});await p.mouse.up()
  };
  await drag(.01,.01,.24,.31);await drag(.26,.01,.52,.32);await click('hp-add');a.match(await v('hp-size'),/手框 · 2/);
  await q('hp-verified').fill('水');await click('hp-collect');await click('hp-frame');await drag(.25,.02,.5,.33);a.ok(!await q('hp-revoke').isVisible());
  await click('hp-keep');const free=(await C.unpack(new Blob([await grab('save')]))).b.pages[1].units[0].han;
  a.ok(free.free&&free.cells.length===2&&free.cells[1].flag&&!free.cells[1].ok);a.deepEqual(errors,[]);
  console.log('PASS black-on-light, white-on-black, traditional, simplified, cross-page human samples, freehand, reframe invalidation, no HTTP')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

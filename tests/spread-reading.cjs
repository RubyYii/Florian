'use strict';
// 只用内置自编横卷。固定候选和测试位置，检验不同方向下的页界、缺口与导出，不计 OCR 成绩。
const {chromium}=require('playwright'),fs=require('node:fs'),{pathToFileURL}=require('node:url'),path=require('node:path'),a=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'}),p=await browser.newPage({offline:true}),errors=[];
 const el=id=>p.locator('#'+id),click=id=>el(id).click(),ready=()=>p.waitForFunction(()=>document.querySelector('#spRead:enabled'));
 const panel=el('spReadout'),active=()=>panel.waitFor(),text=v=>el('spMsg').filter({hasText:v}).waitFor();
 const mode=m=>p.evaluate(m=>{window.testCase=m},m);
 const read=async()=>{await ready();await click('spRead');await el('hp-pick').waitFor();await click('hp-pickRead')};
 const json=async()=>{
  const [d]=await Promise.all([p.waitForEvent('download'),panel.getByText('导出定位').click()]);
  return JSON.parse(fs.readFileSync(await d.path()))
 };
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 p.on('dialog',d=>d.accept());p.setDefaultTimeout(12000);
 try{
  await p.goto(pathToFileURL(path.resolve(__dirname,'../01_史料校译.html')).href+'#spread');await ready();
  await p.evaluate(()=>{
   HanPicture.find=async()=>[];
   const pick=HanPicture.pick;
   HanPicture.pick=(parent,src,groups,grade,plan)=>{
    const [first,second]=plan.boxes,tall=plan.tall;
    const seam=tall?second.y:second.x;
    const mark=tall?Math.max(first.x,second.x)+25:Math.max(first.y,second.y)+25;
    const box=tall?[mark,seam-11,mark+22,seam+8]:[seam-11,mark,seam+8,mark+22];
    const single=tall?[mark,seam,mark+18,seam+22]:[seam,mark,seam+22,mark+22];
    if(testCase==='gap'||testCase==='blank'){
     const offset=plan.boxes.find(q=>q.x>32);if(!offset||!tall)throw Error('自编错位未生效');
     const t=offset.y+40;
     box.splice(0,4,offset.x-30,t,testCase==='gap'?offset.x+7:offset.x-8,t+22)
    }
    return pick(parent,src,[[{b:box,cells:[box]},{b:single,cells:[single]}]],grade,plan)
   };
   HanEnhance.run=async()=>{
    if(testCase==='throw')throw Error('自编试读中断');
    return [{chars:'春',first:0,last:1,weak:true},{chars:'水',first:1,last:2,weak:false}]
   };
   window.testCase='regular'
  });
  for(const dir of ['rtl','ltr','ttb']){
   if(dir!=='rtl'){
    await el('spDir').selectOption(dir);await ready();a(await panel.isHidden());a.equal(await p.locator('.sp-reading-hit').count(),0)
   }
   await read();await active();await ready();a.equal(await p.locator('.sp-reading-hit').count(),2);
   const report=await json();a.equal(report.direction,dir);const [z,one]=report.records;
   a.equal(z.sources.length,2);a.equal(z.gap,false);a.equal(one.sources.length,1);
   a.deepEqual(z.sources.map(q=>q.index),dir==='rtl'?[3,2]:[1,2]);
   a.equal(one.sources[0].index,2);a(z.sources.every(q=>q.rect.every(v=>Number.isInteger(v)&&v>=0&&v<=1000000)));
   await panel.getByText('下一列').click();await ready();a.equal(await p.locator('.sp-reading-hit').count(),1);
   await panel.getByText('下一跨缝').click();await ready();a.equal(await p.locator('.sp-reading-hit').count(),2);
  }
  await p.locator('#spMembers .sp-member').first().locator('button').first().click();
  await el('spOffset').fill('30');await el('spOffset').press('Tab');await ready();a(await panel.isHidden());
  await mode('gap');await read();await active();await ready();const partial=await json();a(partial.records[0].gap);a.match(await panel.innerText(),/含页外空白/);
  await mode('blank');await read();await text('页外空白处');a.deepEqual(await json(),partial);
  await mode('throw');await read();await text('自编试读中断');a.deepEqual(await json(),partial);
  await click('spRead');await el('hp-pick').waitFor();await p.keyboard.press('Escape');await text('已取消试读');a.deepEqual(await json(),partial);
  await panel.getByRole('button',{name:'清除',exact:true}).click();a(await panel.isHidden());a.equal(await p.locator('.sp-reading-hit').count(),0);
  a.deepEqual(errors,[]);console.log('PASS 三向合看、页缝端点、多页来源、原页定位、换排清除、空隙拦截、局部缺失提示、失败与取消不覆盖')
 }catch(e){console.log(errors,await el('spMsg').textContent({timeout:400}).catch(()=>''));throw e}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

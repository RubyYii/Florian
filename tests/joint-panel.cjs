'use strict';
// 面板交互用自编句和替身证据。实际像素的正反例在 joint-evidence.cjs。
const {chromium}=require('playwright'),a=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 try{
  const p=await browser.newPage({offline:true,viewport:{width:680,height:1120}});
  const errors=[];p.setDefaultTimeout(6500);p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>errors.push(r.url()));
  await p.setContent('<html lang="zh-CN"><meta charset="utf-8"><title>自编交互练习</title><style>body{font-family:system-ui;margin:16px}summary{cursor:pointer}button{border:1px solid #91aca4;border-radius:6px}textarea{width:100%}h3{color:#194e42}</style><h3>自编示例 · 对照练习</h3><textarea id="entry"></textarea><div id="review"></div></html>');
  await p.addStyleTag({path:path.resolve(__dirname,'../app/knowledge-panel.css')});
  for(const file of ['book-glyph','knowledge-aid','knowledge-panel'])await p.addScriptTag({path:path.resolve(__dirname,'../app/'+file+'.js')});
  await p.evaluate(()=>{
   const str=w=>'Der alte Lehrer fand am frühen Morgen den '+w+' unter den grünen Linden vor dem Dorfe.';
   const term={origin:'参照',kind:'术语',text:'Verstand',zh:'知性',title:'虚构词典',loc:'甲'};
   const row=(text,loc)=>({origin:'参照',kind:'待核旁证',series:'著作',author:'M. Beispiel',title:'M. Beispiel · Lesebuch',text,loc});
   const rows=[term,row(str('Wald'),'练习一'),row('Dem Lehrer ging sein kurzer Verstand verloren.','练习二'),row('Der menschliche Verstand benötigt Zeit zum Lernen.','练习三')];
   globalThis.KnowledgeStore={list:async()=>[{name:'练习',key:'school',stamp:'abc',rows}]};
   const source=document.querySelector('textarea'),translation=document.createElement('textarea');
   source.value='Das ist ein schwacher Verstand. '+str('Wall');
   const current=()=>({title:'M. Beispiel · Aufgabe',text:source.value,zh:'',uid:'demo',kind:'正文',page:1,sha:'0'.repeat(64)});
   const pic=text=>{
    const image=document.createElement('canvas');image.width=100;image.height=70;
    const g=image.getContext('2d');g.font='42px serif';g.fillText(text,4,51);
    return {image,text}
   };
   const ink=async(s,[x],signal)=>{
    if(globalThis.failure)throw Error('模拟读取失败');
    if(globalThis.delay)await new Promise(r=>signal.addEventListener('abort',r,{once:true}));
    return {records:[{...x,decision:'字形与参照有分歧',letters:[{index:3,from:'l',to:'d',side:-1,status:'可区分'}]}],pictures:[['Wall','l','l','d'].map(pic)]}
   };
   KnowledgePanel.bind({id:'review',source,translation,current,revision:()=>0,all:()=>[current()],save:d=>globalThis.report=JSON.parse(d),ink})
  });
  const q=s=>p.locator(s),click=t=>p.getByText(t,{exact:true}).first().click();
  await q('#review>details>summary').click();await q('#review-enable').click();
  const group=p.locator('.ka-group > summary').filter({hasText:'平行文本异文对齐'});await group.click();
  a((await q('#review').textContent()).includes('作者语境建议'));
  await q('.ka summary').filter({hasText:'参照项目'}).first().click();
  await q('#ka-use-author').uncheck();a(!(await q('#review').textContent()).includes('作者语境建议'));
  await q('#ka-use-author').check();await q('.ka summary').filter({hasText:'参照项目'}).first().click();await group.click();
  const check=()=>click('核对残字与参照');
  await p.evaluate(()=>globalThis.delay=true);await check();await click('停止核对');
  await p.getByText('已停止，保留原稿。',{exact:true}).waitFor();
  await p.evaluate(()=>globalThis.delay=false);await check();await q('.ka-ink').waitFor();
  a.equal(await q('.ka-ink canvas').count(),4);a((await q('#entry').inputValue()).includes('Wall'));
  if(process.env.FLORIAN_CHECK){
   fs.mkdirSync(process.env.FLORIAN_CHECK,{recursive:true});
   await p.getByRole('button',{name:'核对残字与参照'}).evaluate(el=>el.parentElement.scrollIntoView({block:'start'}));
   await p.screenshot({path:path.resolve(process.env.FLORIAN_CHECK,'synthetic.png'),fullPage:true})
  }
  for(const width of [390,320]){
   await p.setViewportSize({width,height:960});a(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2))
  }
  await q('#ka-save-review').click();await p.waitForFunction(()=>globalThis.report?.rows[0].ink?.length);
  await p.evaluate(()=>{globalThis.failure=true;globalThis.report=null});await q('#ka-save-review').click();
  await p.waitForFunction(()=>globalThis.report?.rows[0].inkIssue?.includes('模拟读取失败'));
  await q('#entry').fill('Geändert.');a.equal(await q('.ka-ink').count(),0);
  a.deepEqual(errors,[]);console.log('PASS offline author switch, partial export, stop, stale, narrow layout')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

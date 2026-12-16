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
   source.value='„Ein Haus am Fluss.“ Nein, das ist falsch! '+str('Wall');
   const readings=[{}];
   const current=()=>({readings,lead:[],title:'M. Beispiel · Aufgabe',text:source.value,zh:'',uid:'demo',kind:'正文',page:1,sha:'0'.repeat(64)});
   const pic=text=>{
    const image=document.createElement('canvas');image.width=100;image.height=70;
    const g=image.getContext('2d');g.font='42px serif';g.fillText(text,4,51);
    return {image,text}
   };
   const ink=async(s,[x],signal)=>{
    if(globalThis.failure)throw Error('模拟读取失败');
    if(globalThis.delay)await new Promise(r=>signal.addEventListener('abort',r,{once:true}));
    return {records:[{...x,decision:'字形与参照有分歧',split:{touching:true,parts:[{index:3,joined:true,side:-1,from:'l'}]},whole:{before:{key:'Wall',cost:125},after:{key:'Wald',cost:175},side:-1},letters:[{index:3,from:'l',to:'d',side:-1,status:'可区分'}]}],pictures:[['Wall','l','l','d'].map(pic)]}
   };
   KnowledgePanel.bind({id:'review',source,translation,current,revision:()=>0,all:()=>[current()],save:d=>globalThis.report=JSON.parse(d),ink})
  });
  const q=s=>p.locator(s),click=t=>p.getByText(t,{exact:true}).first().click();
  await q('#review>details>summary').click();await q('#review-enable').click();
  const voice=p.locator('.ka-group').filter({hasText:'话语归属'}).first();
  await voice.locator('summary').first().click();
  const card=voice.locator('.ka-voice').filter({hasText:'引录'}).first();
  await card.getByRole('button',{name:'定位'}).click();
  a((await q('#entry').evaluate(e=>e.value.slice(e.selectionStart,e.selectionEnd))).includes('Haus'));
  const trial=q('.ka-group').filter({hasText:'自选单词辨形'}).first();
  await trial.locator('summary').first().click();
  await trial.getByPlaceholder('另一种拼法').fill('Wald');await click('比对所选单词');
  a((await trial.textContent()).includes('请选完整'));
  await q('#entry').evaluate(e=>{const i=e.value.indexOf('Wall');e.setSelectionRange(i,i+4)});
  await click('比对所选单词');await trial.locator('.ka-ink').waitFor();
  a((await trial.textContent()).includes('整词距离'));a.equal(await trial.locator('canvas').count(),4);
  await q('#ka-save-review').click();await p.waitForFunction(()=>globalThis.report?.rows[0].voices?.length);
  a(!await p.evaluate(()=>globalThis.report.rows[0].ink?.some(t=>t.manual)));
  if(process.env.FLORIAN_CHECK){
   fs.mkdirSync(process.env.FLORIAN_CHECK,{recursive:true});
   for(const [name,loc] of [['voice',card],['word',trial.locator('.ka-block')]]){
    await loc.evaluate(el=>el.scrollIntoView({block:'start'}));
    await q('#review').screenshot({path:path.resolve(process.env.FLORIAN_CHECK,name+'-demo.png')})
   }
  }
  for(const width of [390,320]){
   await p.setViewportSize({width,height:960});a(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2))
  }
  await q('#entry').fill('Er glaubt, daß Rosa recht habe.');
  await q('.ka-voice').first().waitFor({state:'attached'});
  for(const other of ['自编的一段中文。','A school near the river.']){
   await q('#entry').fill(other);a.equal(await q('.ka-ink').count(),0);
   await q('#ka-save-review').waitFor();a.equal(await q('.ka-voice').count(),0)
  }
  a.deepEqual(errors,[]);console.log('PASS local voice, word comparison and manual isolation')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

'use strict';
// 从首页点击，不绕过导航直接调用校读函数。只用自编练习。
const {chromium}=require('playwright'),a=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
async function test(){
 const browser=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 const p=await browser.newPage({offline:true}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.dismiss());
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('unexpected network')});
 p.setDefaultTimeout(9500);
 const home=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
 const l=id=>p.locator('#'+id),screen=async name=>{
  if(process.env.FLORIAN_CHECK)await p.screenshot({path:path.join(process.env.FLORIAN_CHECK,name+'.png')})
 };
 const fit=async(label)=>{
  const {w,d,overflow}=await p.evaluate(()=>({w:innerWidth,d:document.documentElement.scrollWidth,
   overflow:[...document.querySelectorAll('dialog[open],.fp-body')].filter(x=>x.clientWidth&&x.scrollWidth>x.clientWidth+2).map(v=>v.id||v.className)}));
  a(d<=w+2,label+' overflows '+d+' at '+w);a.deepEqual(overflow,[],label+' overflow at '+w)
 };
 try{
  await p.goto(home);
  for(const width of [320,375,390,768,850,1024,1360]){
   await p.setViewportSize({width,height:900});await fit('home');
   a.equal(await p.locator('.jump a').count(),6);
   a(await p.evaluate(()=>document.querySelector('.jump').getBoundingClientRect().bottom<800));
   if([320,375,1360].includes(width))await screen('home-'+width)
  }
  for(const width of [1280,375]){
   await p.setViewportSize({width,height:width===375?840:920});
   for(const task of ['read','translate','han','library','search','storage']){
    await p.goto(home);await l('try-'+task).click();
    if(task==='read'){
     await l('noteSeam').waitFor();await p.locator('#modal .cr-facsimile canvas').nth(1).waitFor();
     a.match(await l('noteSeam').textContent(),/Handschrift/)
    }else if(task==='translate'){
     await p.waitForFunction(()=>document.activeElement.id==='zh');
     a.match(await l('zh').inputValue(),/自由/);a.match(await l('msg').textContent(),/本机智能版/)
    }else if(task==='han'){
     await l('hp-map').waitFor();a.match(await l('hp-size').textContent(),/6列 × 7/)
    }else if(task==='library'){
     await l('kb-count').filter({hasText:'0 个项目'}).waitFor();await l('kb-template').waitFor();
     a(await l('kb-refs').evaluate(d=>d.open));
     const result=l('kb-practice-results');a.equal(await result.locator('b').count(),2);
     await p.locator('#kb-practice [data-word=Hafen]').click();
     a.equal(await result.locator('b').count(),1);a.match(await result.textContent(),/船长/);
     await p.locator('#kb-practice [data-word=Wegweiser]').click();a.match(await result.textContent(),/路标/);
     await p.locator('#kb-practice [data-word=Nord]').click();a.equal(await p.evaluate(async()=> (await Knowledge.list()).length),0)
    }else if(task==='search'){
     await p.locator('#m2-hits .hit').nth(1).waitFor();a.match(await l('m2-evi').textContent(),/White Elm Ferry/i)
    }else{
     await l('storageBox').waitFor();await l('storePdfs').filter({hasText:'2 份原件'}).waitFor()
    }
    await screen(task+'-'+width);await fit(task);
    console.log('PASS',task,width)
   }
  }
  a.deepEqual(errors,[]);console.log('PASS 6 landing links, 7 home widths, no external requests')
 }catch(e){await screen('task-error');console.log('errors',errors);throw e}finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});

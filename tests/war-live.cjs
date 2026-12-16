// Opt in only. Runs public catalog queries, never any licensed endpoint.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
if(!process.argv.includes('--live')){console.log('使用 --live 实测公开接口。');process.exit(0)}
(async()=>{
 const b=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 try{
  const p=await b.newPage(),errors=[],sources=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(/Content Security Policy/i.test(m.text()))errors.push(m.text().slice(0,165))});
  p.on('dialog',d=>d.type()==='confirm'?d.accept():d.dismiss());
  p.on('request',r=>{
   if(r.resourceType()==='fetch'){
    sources.push(new URL(r.url()).host);
    if(r.headers().referer||r.headers().cookie||r.method()!=='GET')errors.push('unexpected query headers or method');
   }
  });
  const base=process.argv.includes('--pages')?'https://rubyyii.github.io/Florian/打开工坊.html#4':pathToFileURL(path.resolve(__dirname,'../打开工坊.html')).href+'#4';
  await p.goto(base,{waitUntil:'domcontentloaded',timeout:75000});
  await p.waitForFunction(()=>window.Wargame?.snapshot(),null,{timeout:75000});
  await p.click('#war-online-open');await p.fill('#ws-q','Somme 1916');
  const ids=process.argv.slice(2).filter(t=>!t.startsWith('--'));
  await p.getByText('全部公开',{exact:true}).click();
  if(ids.length){
   await p.click('#ws-total');
   for(const c of await p.locator('.wr-sources input').all())await c.setChecked(ids.includes(await c.getAttribute('value')));
  }
  await p.click('#ws-run');
  await p.waitForFunction(()=>document.getElementById('ws-stop').disabled&&document.querySelector('#ws-results [data-site]'),null,{timeout:280000});
  const rows=await p.locator('#ws-results [data-site]').evaluateAll(arr=>arr.map(e=>[e.dataset.site,e.querySelector('summary span').textContent,e.querySelectorAll('article').length,e.querySelector('.wr-warning')?.textContent]));
  console.log(JSON.stringify({rows,errors,count:sources.length}));
  assert.deepEqual(errors,[]);assert.equal(rows.length,ids.length||23);
  assert(rows.some(x=>x[2]>0));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

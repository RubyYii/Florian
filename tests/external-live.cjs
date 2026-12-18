'use strict';
// 手动联网冒烟测试。仅在指定 --live 时用五个公开站的自定测试词，不读取个人项目、不写知识库。
if(!process.argv.includes('--live')){console.log('SKIP 需要明确指定 --live 才访问五个公开检索接口。');process.exit(0)}
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 const p=await browser.newPage({viewport:{width:1400,height:930}});
 const l=id=>p.locator('#sx-'+id),errors=[],sent=[];
 p.setDefaultTimeout(24000);p.on('dialog',d=>d.accept());p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,290))});
 await p.route(/^https?:/,route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.protocol!=='https:'||!['www.deutschestextarchiv.de','api.deutsche-digitale-bibliothek.de','api.digitale-sammlungen.de','textgridlab.org','davidhume.org'].includes(u.host)||req.resourceType()!=='fetch'||req.headers().referer||req.headers().cookie){
   errors.push(u.host+' unexpected request');return route.abort()
  }
  sent.push(u.hostname);return route.continue()
 });
 const settled=()=>p.waitForFunction(()=>document.querySelector('#sx-main').getAttribute('aria-busy')==='false');
 try{
  await p.goto(pathToFileURL(path.resolve(__dirname,'..','打开工坊.html')).href+'#2');
  await l('open').click();assert.deepEqual(sent,[]);
  for(const [id,q] of [['dta','Freiheit'],['tg','Waldeinsamkeit'],['ddb','Immanuel Kant'],['mdz','https://www.digitale-sammlungen.de/en/view/bsb00012345?page=5'],['hume','T 2.3.9.8']]){
   try{
    await p.locator('[data-site="'+id+'"]').click();await l('q').fill(q);await l('send').click();await settled();
    const n=await l('results').locator('article').count();
    console.log(id,n,await l('status').textContent());assert(n);
    if(id==='mdz'){
     await l('results').getByText('读本页 OCR').click();await settled();
     assert.match(await l('status').textContent(),/机器 OCR 未校对/)
    }
    await l('results').getByText('预览收录').first().click();
    const url=await l('url').inputValue(),text=await l('text').inputValue();
    console.log(id,url,'length',text.length);assert(url.startsWith('https://')&&text.trim());
    if(id==='dta')assert.match(url,/\/book\/view\/.*\?p=\d+/);
    if(id==='tg')assert.match(url,/\/browse\/[a-z0-9]+\.\d+$/i);
    if(id==='ddb')assert(text.startsWith('【仅书目】'));
    if(id==='hume')assert(url.endsWith('/t/2/3/9#8')&&(await l('loc').inputValue()).includes('SBN 439'));
    if(id==='mdz')assert(url.endsWith('page=5')&&(await l('loc').inputValue()).includes('机器 OCR'));
   }catch(e){errors.push(id+' '+e.message.slice(0,200))}
   finally{if(await l('back').isVisible())await l('back').click()}
  }
  assert.deepEqual(errors,[]);assert.equal(sent.length,6);
  console.log('PASS 5 hosts, 6 browser requests including single-page OCR')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

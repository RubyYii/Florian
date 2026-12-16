'use strict';
// 缺省只用自编响应。--live 仅发送下方公开检索词，在同源空白页做浏览器 CORS 测试。
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const filename=path.join(__dirname,'..','app','war-academic.js'),script=fs.readFileSync(filename,'utf8');
const hosts=new Set(['zh.wikipedia.org','en.wikipedia.org','fr.wikipedia.org','de.wikipedia.org','api.crossref.org','openlibrary.org','archive.org','api.archives-ouvertes.fr','doaj.org']);
const sample='文献 & "origins" / 号 #1 ?redirect=https://example.org';
const expected={elsevier:'member:78',wiley:'member:311',taylor:'member:301',springer:'member:297',
  oxford:'member:286,type:journal-article',sage:'member:179',cambridge:'member:56',degruyter:'prefix:10.1515',
  brill:'prefix:10.1163',jstor:'prefix:10.2307',crossref:null};
function init(){
 const root={URL,setTimeout,clearTimeout,DOMException};
 vm.runInNewContext(script,root);
 return root.WarAcademic;
}
const mock=value=>new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}});
function request(fn){
 const ctrl=new AbortController();
 return {signal:ctrl.signal,fetch:async(url,opts)=>{
   assert.equal(opts.signal,ctrl.signal);assert.equal(opts.credentials,'omit');assert.equal(opts.referrerPolicy,'no-referrer');
   assert.equal(opts.redirect,'error');const u=new URL(url);assert.equal(u.protocol,'https:');assert(hosts.has(u.host));assert(!u.hash);
   return fn(u);
 }};
}
const cross=items=>({status:'ok','message-type':'work-list',message:{items,'total-results':items.length}});
const find=(id,all=init())=>all.find(a=>a.id===id);
async function unit(){
 const services=init();
 assert.equal(new Set(services.map(s=>s.id)).size,23);
 assert.equal(services.filter(s=>s.search).length,19);
 for(const s of services){
   const u=new URL(s.link(sample));assert.equal(u.protocol,'https:');assert(!u.hash);assert.notEqual(u.host,'example.org');
   if(s.search)await assert.rejects(s.search('  ',request(()=>assert.fail())),/检索词/);
 }
 for(const id of ['googlebooks','wos','jcr','proquest'])assert(!find(id).search);
 assert.equal(new URL(find('googlebooks').link('ISBN 0-451-52653-8')).searchParams.get('vid'),'ISBN0451526538');
 for(const [id,filter] of Object.entries(expected)){
   const site=find(id);assert.equal(site.group,'crossref');
   const prefix=filter?.match(/prefix:([^,]+)/)?.[1]||'10.9999',member=filter?.match(/member:(\d+)/)?.[1]||'99999';
   const work={DOI:prefix+'/a?b#c',title:['<i>模拟</i>书目'],type:'journal-article',member,publisher:'甲出版社',
     'container-title':['甲刊'],author:[{given:'A',family:'B'}],published:{'date-parts':[[2019]]}};
   const items=await site.search(sample,request(u=>{
     assert.equal(u.host,'api.crossref.org');assert.equal(u.searchParams.get('filter'),filter);assert.equal(u.searchParams.get('query.bibliographic'),sample);
     return mock(cross([work,{...work,DOI:'https://example.org/injected'},{...work,DOI:'10.9999/../../bad'}]));
   }));
   assert.equal(items.length,1);assert.equal(items[0].title,'模拟书目');assert.equal(items[0].url,'https://doi.org/'+prefix+'/a%3Fb%23c');
   assert.match(items[0].detail,/甲出版社/);assert.match(items[0].detail,/A B/);assert.equal(items[0].year,'2019');
 }
 for(const [id,record] of [['brill',{DOI:'10.1515/zzz'}],['oxford',{type:'book',member:286}],['wiley',{member:78}]]){
   await assert.rejects(find(id).search('x',request(()=>mock(cross([{title:['x'],DOI:'10.2222/zzz',...record}])))),/出处或编号/);
 }
 const wiki=(index,rev)=>({title:'模拟条目'+index,ns:0,lastrevid:rev,index,extract:'文字 <img src="file:bad"> 段落'});
 for(const lang of ['zh','en','fr','de']){
   const site=find('wiki-'+lang);
   const results=await site.search(sample,request(u=>{
     assert.equal(u.host,lang+'.wikipedia.org');assert.equal(u.searchParams.get('gsrsearch'),sample);
     return mock({query:{pages:[wiki(2,99),wiki(3,'http://bad'),wiki(1,17)]}});
   }));
   assert.equal(results.length,2);assert.equal(results[0].url,'https://'+lang+'.wikipedia.org/w/index.php?oldid=17');
   assert(!results[1].detail.includes('<'));assert.match(results[0].source,/CC BY-SA/);
 }
 const ol=await find('openlibrary').search(sample,request(()=>mock({numFound:1,docs:[{title:'模拟著作',key:'/works/OL123W',first_publish_year:1901}]})));
 assert.equal(ol[0].year,'1901');assert.equal(ol[0].url,'https://openlibrary.org/works/OL123W');
 const ia=await find('internetarchive').search(sample,request(u=>{
   assert.equal(u.searchParams.getAll('fl[]').length,5);
   return mock({responseHeader:{status:0},response:{numFound:3,docs:[{title:'目录',identifier:'item-1',mediatype:'texts'},
      {title:'错误类型',identifier:'item-2',mediatype:'image'},{title:'越界',identifier:'../bad',mediatype:'texts'}]}});
 }));
 assert.equal(ia.length,1);assert.equal(ia[0].url,'https://archive.org/details/item-1');
 const hal=await find('hal').search(sample,request(u=>{
   assert.equal(u.searchParams.get('rows'),'5');assert(u.searchParams.get('q').startsWith('"'));
   return mock({response:{numFound:2,docs:[{title_s:['模拟存档'],halId_s:'hal-00000000',version_i:2,uri_s:'https://example.org/bad'},
       {title_s:['坏编号'],halId_s:'../bad'}]}});
 }));
 assert.equal(hal.length,1);assert.equal(hal[0].url,'https://hal.science/hal-00000000v2');
 const id='1'.repeat(32);
 const doaj=await find('doaj').search(sample,request(u=>{
   assert.equal(u.pathname.split('/').length,5);assert.equal(u.searchParams.size,2);
   return mock({total:2,results:[{id,bibjson:{title:'模拟论文',year:'1919',identifier:[{type:'doi',id:'10.9999/x'}]}},
     {id:'bad',bibjson:{title:'无效编号'}}]});
 }));
 assert.equal(doaj.length,1);assert.equal(doaj[0].url,'https://doaj.org/article/'+id);assert.equal(doaj[0].doi,'10.9999/x');
 for(const [id,empty] of [['crossref',cross([])],['wiki-en',{batchcomplete:true}],['openlibrary',{numFound:0,docs:[]}],
   ['hal',{response:{numFound:0,docs:[]}}],['doaj',{total:0,results:[]}],
   ['internetarchive',{responseHeader:{status:0},response:{numFound:0,docs:[]}}]]){
   assert.equal((await find(id).search('x',request(()=>mock(empty)))).length,0);
   for(const bad of [{error:{}},{error:'limit'},{},cross([{title:['bad']}])]){
     await assert.rejects(find(id).search('x',request(()=>mock(bad))));
   }
   const ctrl=new AbortController();ctrl.abort();
   await assert.rejects(find(id).search('x',{signal:ctrl.signal,fetch:()=>assert.fail()}),{name:'AbortError'});
   await assert.rejects(find(id).search('x',request(()=>new Response('',{status:403}))),/403/);
 }
 const started=[],queued=init();
 await Promise.all(['wiley','sage'].map(id=>find(id,queued).search('x',request(()=>{started.push(Date.now());return mock(cross([]))}))));
 assert(started[1]-started[0]>=1000);
 const limited=init();
 await assert.rejects(find('wiley',limited).search('x',request(()=>new Response('',{status:429}))),/429/);
 await assert.rejects(find('elsevier',limited).search('x',request(()=>assert.fail())),/429/);
 console.log('war-academic offline OK · 23 sources / 19 searches · attribution, matching, escaping, abort, empty, HTTP, throttling');
}
async function live(){
 const {chromium}=require('playwright');
 const browser=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 try{
   const page=await browser.newPage(),doc='https://rubyyii.github.io/Florian/test-war-academic.html',bad=[],sent=[];
   page.on('requestfailed',r=>console.log(new URL(r.url()).host,r.failure()?.errorText));
   page.on('response',r=>{if(!r.ok())console.log(new URL(r.url()).host,r.status())});
   await page.route('**/*',r=>{
     const req=r.request(),u=new URL(req.url());
     if(req.url()===doc)return r.fulfill({contentType:'text/html',body:'<!doctype html><title>Test</title>'});
     if(!hosts.has(u.host)||u.protocol!=='https:'||req.resourceType()!=='fetch'||req.headers().referer||req.headers().cookie){
       bad.push(u.host);return r.abort();
     }
     sent.push(u.host);return r.continue();
   });
   await page.goto(doc);await page.addScriptTag({content:script});assert.equal(sent.length,0);
   const all=await page.evaluate(()=>WarAcademic.filter(s=>s.search).map(s=>s.id));
   const list=process.env.SOURCES?process.env.SOURCES.split(','):all,failed=[];
   const run=async id=>{
     assert(all.includes(id));
     const r=await page.evaluate(async id=>{
       const terms={'wiki-zh':'索姆河战役','wiki-fr':'Bataille de la Somme','wiki-de':'Schlacht an der Somme',hal:'bataille de la Somme'};
       try{
         const s=WarAcademic.find(s=>s.id===id),rows=await s.search(terms[id]||'Battle of the Somme',{signal:AbortSignal.timeout(20000),fetch:window.fetch.bind(window)});
         return {n:rows.length,first:rows[0]?.url,ok:rows.every(e=>e.title&&e.source&&e.detail&&/^https:\/\//.test(e.url))};
       }catch(e){return {error:e.message}}
     },id);
     console.log(id,r.error||r.n,r.first||'');if(!r.ok||!r.n||r.n>5)failed.push(id);
   };
   await Promise.all([Promise.all(list.filter(id=>!(id in expected)).map(run)),(async()=>{for(const id of list.filter(id=>id in expected))await run(id)})()]);
   assert.deepEqual(bad,[]);assert.deepEqual(failed,[]);assert.equal(sent.length,list.length);
   console.log('war-academic live OK · '+sent.length+' public browser requests, no credentials or referrer');
 }finally{await browser.close()}
}
(async()=>{await unit();if(process.argv.includes('--live'))await live()})().catch(e=>{console.error(e);process.exitCode=1});

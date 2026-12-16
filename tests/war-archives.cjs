'use strict';
// node tests/war-archives.cjs [--live] [--edge]
// 仅 --live 发出四条公开查询。独立空白页面，不打开工坊、原件、浏览器个人配置或项目。
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {readFileSync}=require('node:fs');
const source=readFileSync(path.resolve(__dirname,'../app/war-archives.js'),'utf8');
const endpoints={
 bundesarchiv:'https://api.deutsche-digitale-bibliothek.de/2/search/index/search/select',
 bnf:'https://catalogue.bnf.fr/api/SRU',
 garance:'https://sparql.archives-nationales.culture.gouv.fr/garance/sparql',
 archiveimages:'https://commons.wikimedia.org/w/api.php'
};
const live=process.argv.includes('--live');
(async()=>{
 const channel=process.argv.includes('--edge')||process.env.EDGE?'msedge':'chrome';
 const browser=await chromium.launch({channel});
 try{
  const p=await browser.newPage();
  const sent=[],errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const base='http://127.0.0.1:37380/';
  await p.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.href===base&&req.resourceType()==='document')return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="zh"><meta charset="utf-8"><title>Test</title></html>'});
   const endpoint=u.origin+u.pathname;
   if(!live||!Object.values(endpoints).includes(endpoint)||req.method()!=='GET'||req.resourceType()!=='fetch'||req.headers().cookie||req.headers().referer){
    errors.push('非预期请求 '+endpoint);return route.abort();
   }
   sent.push(endpoint);return route.continue();
  });
  await p.goto(base);
  await p.addScriptTag({content:source});
  assert.deepEqual(sent,[]);
  const counts=await p.evaluate(async endpoints=>{
   const test=(ok,message)=>{if(!ok)throw Error(message)};
   const services=globalThis.WarArchives;
   test(Array.isArray(services)&&new Set(services.map(x=>x.id)).size===services.length,'来源重复');
   const selected=services.filter(x=>x.search);
   test(selected.length===Object.keys(endpoints).length,'直连数量');
   for(const d of services){
    const a=new URL(d.link('')),b=new URL(d.link('Somme&x=1#https://invalid.example'));
    test(a.protocol==='https:'&&b.host===a.host&&!b.searchParams.has('x')&&!b.hash&&!!d.name&&!!d.note,d.id+' 地址或名称无效');
   }
   const fake='https://invalid.example/';
   const id='AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',gar='https://rdf.archives-nationales.culture.gouv.fr/place/TEST';
   const srw='http://www.loc.gov/zing/srw/',dc='http://purl.org/dc/elements/1.1/';
   const xml=(n,items)=>'<r:searchRetrieveResponse xmlns:r="'+srw+'" xmlns:t="'+dc+'"><r:numberOfRecords>'+n+'</r:numberOfRecords>'+items+'</r:searchRetrieveResponse>';
   const book='<r:record><t:identifier>http://catalogue.bnf.fr/ark:/12148/cb00000000x</t:identifier><t:title>模拟地图</t:title><t:creator>示例</t:creator><t:date>1916</t:date></r:record>';
   const ddb=docs=>({responseHeader:{status:0},response:{numFound:docs.length,docs}});
   const data={id,label:['模拟档号'],dataprovider_fct:['Bundesarchiv'],apd_reference_number:['模拟 42']};
   const fr=entries=>({head:{vars:['x','label']},results:{bindings:entries}});
   const place=url=>({x:{type:'uri',value:url},label:{type:'literal',value:'模拟地名'}});
   const image={ns:6,title:'File:模拟图.jpg',lastrevid:42,categories:[{ns:14,title:'Category:Images from Library and Archives Canada'}]};
   const media=pages=>({batchcomplete:true,query:{pages}});
   const cases={
    bundesarchiv:{ok:ddb(Array(7).fill(data)),empty:ddb([]),bad:[ddb([{...data,dataprovider_fct:['其他机构']}]),ddb([{...data,id:fake}]),{...ddb([]),responseHeader:{status:0,partialResults:true}}]},
    bnf:{ok:xml(1,book),empty:xml(0,''),bad:[xml(1,book.replace('catalogue.bnf.fr','evil.test')),xml(0,'<r:diagnostics><r:diagnostic/></r:diagnostics>'),'<!DOCTYPE doc>'+xml(1,book),xml(1,''),'unreadable']},
    garance:{ok:fr([place(gar)]),empty:fr([]),bad:[fr([place(fake)]),fr([place(gar+'/../')]),{error:'deadline',...fr([])}]},
    archiveimages:{ok:media([image]),empty:{batchcomplete:true},bad:[media([{...image,categories:[]}]),media([{...image,lastrevid:fake}]),{batchcomplete:true,warnings:[{}]},{error:{code:'cirrussearch-too-busy-error'}}]}
   };
   for(const s of selected){
    const c=cases[s.id],requests=[];
    const run=(data,status=200,signal,q='Somme 1916')=>s.search(q,{signal,fetch:async(u,o)=>{
     requests.push({u,o});
     return new Response(typeof data==='string'?data:JSON.stringify(data),{status});
    }});
    const r=await run(c.ok);
    test(r.length&&r.length<=5&&r.every(x=>x.title&&x.source&&x.detail&&/^https:\/\//.test(x.url)),s.id+' 合法记录');
    const {u,o}=requests[0],link=new URL(u);
    test(o.credentials==='omit'&&o.referrerPolicy==='no-referrer'&&o.redirect==='error'&&link.origin+link.pathname===endpoints[s.id],s.id+' 出站范围');
    if(s.id==='bnf')test(r[0].year==='1916'&&r[0].url==='https://catalogue.bnf.fr/ark:/12148/cb00000000x','书目编号');
    if(s.id==='archiveimages')test(r[0].detail.includes('加拿大')&&r[0].url.endsWith('oldid=42'),'图录来源');
    if(s.id==='bundesarchiv')test(r[0].detail.includes('模拟 42')&&link.searchParams.get('fq')==='dataprovider_fct:"Bundesarchiv"','德国馆藏限定');
    if(s.id==='garance')test(r[0].url===gar&&r[0].detail.includes('地名'),'实体链接');
    test((await run(c.empty)).length===0,s.id+' 真空结果');
    const rejected=async promise=>{try{await promise;return false}catch{return true}};
    for(const bad of [...c.bad,{},null,'<html>Blocked</html>'])test(await rejected(run(bad)),s.id+' 拒绝错误响应');
    test(await rejected(run(c.ok,429)),s.id+' 限速');
    const n=requests.length;
    test(await rejected(run(c.ok,200,AbortSignal.abort())),s.id+' 取消');
    test(await rejected(run(c.ok,200,undefined,'   '))&&requests.length===n,s.id+' 不应联网');
    await run(c.ok,200,undefined,'Somme" } UNION { ?x ?y ?z } # &flag=1');
    const escaped=new URL(requests.at(-1).u);
    test(!escaped.searchParams.has('flag')&&Array.from(escaped.searchParams.values()).every(v=>!v.includes('} UNION')),s.id+' 检索表达式转义');
   }
   return [selected.length,services.length-selected.length];
  },endpoints);
  assert.deepEqual(sent,[]);
  assert.deepEqual(errors,[]);
  console.log(channel,'模拟通过。直连',counts[0],'原站',counts[1]);
  if(live){
   const report=await p.evaluate(async()=>Promise.all(globalThis.WarArchives.filter(v=>v.search).map(async d=>{
    try{
     const q=d.id==='garance'?'Somme':'Somme 1916';
     const rows=await d.search(q,{fetch:window.fetch.bind(window),signal:AbortSignal.timeout(24000)});
     return [d.id,rows.length,rows[0]?.title?.slice(0,95),rows[0]?.url];
    }catch(e){return [d.id,0,String(e)]}
   })));
   console.table(report);
   assert.deepEqual(errors,[]);
   assert.deepEqual(sent.sort(),Object.values(endpoints).sort());
   assert.ok(report.every(x=>x[1]>=1&&x[1]<=5),'有原站未取到记录，详见上表');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

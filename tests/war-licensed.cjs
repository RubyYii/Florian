'use strict';
// Tests use synthetic responses and an empty environment. No host keys or network.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {Readable} = require('node:stream');
const {EventEmitter} = require('node:events');
const {test} = require('node:test');
const code = fs.readFileSync(require.resolve('../tools/war-licensed.cjs'), 'utf8');
const keys = {
  FLORIAN_GOOGLE_BOOKS_API_KEY:'test-books-secret',
  FLORIAN_WOS_API_KEY:'test-wos-secret',
  FLORIAN_JCR_API_KEY:'test-jcr-secret',
  FLORIAN_NARA_API_KEY:'test-nara-secret'
};
const sample = (body,status=200) => new Response(JSON.stringify(body), {
  status, headers:{'Content-Type':'application/json; charset=utf-8'}
});
async function send(body, response, opts={}) {
  const calls=[], replies=[], box={
    process:{env:opts.env||keys}, module:{}, URL, URLSearchParams, Buffer, TextDecoder,
    AbortController, AbortSignal, setTimeout, clearTimeout,
    fetch: async (url,options)=>{
      calls.push([new URL(url),options]);
      return typeof response==='function' ? response(options) : response;
    }
  };
  vm.runInNewContext(code,box,{filename:'war-licensed.cjs'});
  const req=Readable.from([Buffer.from(typeof body==='string'?body:JSON.stringify(body))]);
  req.method='POST';
  req.headers={'content-type':'application/json','x-florian':'preview',...opts.headers};
  const res=new EventEmitter();
  await box.module.exports(req,res,(status,payload)=>replies.push([status,JSON.parse(JSON.stringify(payload))]));
  assert.equal(replies.length,1);
  for(const key of Object.values(keys))assert(!JSON.stringify(replies).includes(key));
  return {status:replies[0][0],body:replies[0][1],calls};
}

test('rejects unconfirmed, invalid, oversized and unconfigured requests locally',async()=>{
  const request={id:'wos',q:'test'};
  for(const [body,options] of [
    [request,{env:{}}], [request,{headers:{'content-type':'text/plain'}}],
    [request,{headers:{'x-florian':''}}], [{...request,key:'never-in-browser'}],
    [{...request,url:'https://example.org'}],[{...request,id:'constructor'}],
    [{...request,id:['wos']}],[{...request,q:' '}],[{...request,q:'a\nb'}],
    [{...request,q:'a'.repeat(201)}],[{...request,q:'a'.repeat(4097)}],
    [{id:'jcr',q:'ab'}],['null'],['{']
  ]){
    const result=await send(body,undefined,options);
    assert(result.status>=400 && result.body.error);
    assert.equal(result.calls.length,0);
  }
});

test('Google Books returns official book links in source order and caps results',async()=>{
  const q='Somme &key=not-a-key';
  const items=Array.from({length:6},(_,i)=>({id:'book_'+i,volumeInfo:{
    title:'Title '+i,authors:['Example'],publishedDate:'2010-01-01',publisher:'Synthetic',
    infoLink:'https://example.org'
  }}));
  const r=await send({id:'googlebooks',q},sample({items,totalItems:6}));
  assert.equal(r.status,200);
  assert.equal(r.calls.length,1);
  const [[url,options]]=r.calls;
  assert.equal(url.origin+url.pathname,'https://www.googleapis.com/books/v1/volumes');
  assert.equal(url.searchParams.get('q'),q);
  assert.equal(url.searchParams.get('maxResults'),'5');
  assert(!url.searchParams.has('key'));
  assert.equal(new Headers(options.headers).get('x-goog-api-key'),keys.FLORIAN_GOOGLE_BOOKS_API_KEY);
  assert.equal(options.redirect,'error');
  assert(options.signal);
  assert.deepEqual(r.body.items.map(i=>i.title),items.slice(0,5).map(i=>i.volumeInfo.title));
  assert.equal(r.body.items[0].url,'https://books.google.com/books?id=book_0');
  assert.equal(String(r.body.items[0].year),'2010');
  assert.equal((await send({id:'googlebooks',q},sample({totalItems:0}))).body.items.length,0);
});

test('WoS uses the core collection topic field, stable links and bibliographic metadata',async()=>{
  const q='Example &db=MEDLINE';
  const r=await send({id:'wos',q},sample({hits:[{title:'Example',uid:'WOS:001234567890123',
    source:{sourceTitle:'Sample Journal',publishYear:2016},identifiers:{doi:'10.1234/test'},
    links:{record:'javascript:alert(1)'}
  }]}));
  assert.equal(r.status,200);
  const [[url,options]]=r.calls;
  assert.equal(url.origin+url.pathname,'https://api.clarivate.com/apis/wos-starter/v2/documents');
  assert.equal(url.searchParams.get('q'),'TS=('+q+')');
  assert.deepEqual(url.searchParams.getAll('db'),['WOS']);
  assert.equal(url.searchParams.get('limit'),'5');
  assert.equal(new Headers(options.headers).get('x-apikey'),keys.FLORIAN_WOS_API_KEY);
  assert.equal(options.redirect,'error');
  const [entry]=r.body.items;
  assert.equal(entry.url,'https://www.webofscience.com/wos/woscc/full-record/WOS:001234567890123');
  assert.equal(entry.doi,'10.1234/test');
  assert.equal(String(entry.year),'2016');
  assert(entry.detail.includes('Sample Journal'));
});

test('JCR returns journal information, never an inferred impact factor',async()=>{
  const r=await send({id:'jcr',q:'Test Journal'},sample({hits:[{id:'TEST_J',name:'Test Journal'}]}));
  assert.equal(r.status,200);
  const [[url,options]]=r.calls;
  assert.equal(url.origin+url.pathname,'https://api.clarivate.com/apis/wos-journals/v1/journals');
  assert.equal(url.searchParams.get('q'),'Test Journal');
  assert.equal(url.searchParams.get('limit'),'5');
  assert.equal(new Headers(options.headers).get('x-apikey'),keys.FLORIAN_JCR_API_KEY);
  const [entry]=r.body.items;
  assert.equal(entry.title,'Test Journal');
  assert(entry.detail.includes('TEST_J'));
  assert.equal(new URL(entry.url).origin,'https://jcr.clarivate.com');
});

test('no request leaves the machine without the selected provider’s setup',async()=>{
  for(const id of ['jcr','wos','googlebooks','nara','tna']){
    const r=await send({id,q:'example'},null,{env:{FLORIAN_TNA_IP_APPROVED:'no'}});
    assert.equal(r.status,403);
    assert.equal(r.calls.length,0);
  }
});

test('UK Discovery requires explicit IP authorization and returns references and holding institutions',async()=>{
  const opts={env:{FLORIAN_TNA_IP_APPROVED:'yes'}};
  const q='example &sps.resultsPageSize=80';
  for(const payload of [
    {records:[{id:'C0001',title:'Sample',reference:'TEST 1/2',heldBy:['Example Archives'],coveringDates:'test'}]},
    {Records:[{Id:'C0001',Description:'<b>Sample</b>',Reference:'TEST 1/2',HeldBy:['Example Archives'],CoveringDates:'test'}]}
  ]){
    const r=await send({id:'tna',q},sample(payload),opts);
    assert.equal(r.status,200);
    const [[url,options]]=r.calls;
    assert.equal(url.origin+url.pathname,'https://discovery.nationalarchives.gov.uk/API/search/v1/records');
    assert.equal(url.searchParams.get('sps.searchQuery'),q);
    assert.deepEqual(url.searchParams.getAll('sps.resultsPageSize'),['5']);
    assert(!JSON.stringify(options.headers).includes('yes'));
    assert.equal(options.redirect,'error');
    const [entry]=r.body.items;
    assert.equal(entry.title,'Sample');
    assert.equal(entry.url,'https://discovery.nationalarchives.gov.uk/details/r/C0001');
    assert.equal(entry.detail,'TEST 1/2 · test · Example Archives');
  }
});

test('NARA uses level-specific metadata and links the record NAID, never its parent or object',async()=>{
  const record={title:'Test',naId:123,ancestors:[{naId:9}],digitalObjects:[{objectId:8}]};
  const r=await send({id:'nara',q:'example'},sample({body:{hits:{hits:[
    {_id:'123',_source:{metadata:{controlGroup:{naId:100}},record}},
    {_id:'456',_source:{record:{heading:'Test heading'}}}
  ]}}}));
  assert.equal(r.status,200);
  const [[url,options]]=r.calls;
  assert.equal(url.origin+url.pathname,'https://catalog.archives.gov/api/v2/records/search');
  assert.equal(url.searchParams.get('limit'),'5');
  assert.equal(new Headers(options.headers).get('x-api-key'),keys.FLORIAN_NARA_API_KEY);
  assert.equal(options.redirect,'error');
  assert.deepEqual(r.body.items.map(r=>r.url),['https://catalog.archives.gov/id/123','https://catalog.archives.gov/id/456']);
});

test('malformed data, oversized responses, auth errors and echoed secrets are never valid results',async()=>{
  for(const response of [
    sample({error:keys.FLORIAN_WOS_API_KEY},403),sample({},429),sample({},503),
    sample({hits:[{title:keys.FLORIAN_WOS_API_KEY,uid:'WOS:000000000000001'}]}),
    sample({hits:[{uid:'bad',title:'x'}]}),sample({}),sample({hits:[],extra:'x'.repeat(1024*1024)}),
    new Response('<html>Log in</html>'),()=>{throw Error(keys.FLORIAN_WOS_API_KEY)}
  ]){
    const r=await send({id:'wos',q:'test'},response);
    assert(r.status>=400 && r.body.error);
    assert.equal(r.calls.length,1);
  }
  assert.deepEqual((await send({id:'wos',q:'test'},sample({hits:[]}))).body,{items:[]});
});

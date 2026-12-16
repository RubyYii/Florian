'use strict';
// Only called through assistant.cjs after its loopback, capability and origin checks.
// No remote URL, key, headers, tools or evidence text are accepted from the page.
const maxBody=4096, maxResponse=512*1024;
const providers=Object.freeze({
  googlebooks:{
    env:'FLORIAN_GOOGLE_BOOKS_API_KEY',header:'X-Goog-Api-Key',
    endpoint:'https://www.googleapis.com/books/v1/volumes',
    query:q=>({q,maxResults:5,printType:'books',fields:'totalItems,items(id,volumeInfo(title,authors,publishedDate,publisher))'}),
    rows:data=>data.items??(data.totalItems===0?[]:null),
    result:r=>{
      const info=r.volumeInfo;
      const id=ident(r.id,/^[A-Za-z0-9_-]{1,128}$/);
      return {
        title:required(info.title),source:'Google Books',
        detail:join([authors(info.authors),info.publisher,info.publishedDate]),
        year:year(info.publishedDate),url:'https://books.google.com/books?id='+id
      };
    }
  },
  wos:{
    env:'FLORIAN_WOS_API_KEY',header:'X-ApiKey',
    endpoint:'https://api.clarivate.com/apis/wos-starter/v2/documents',
    query:q=>({db:'WOS',q:'TS=('+q+')',limit:5}),
    rows:data=>data.hits,
    result:r=>{
      const uid=ident(r.uid,/^WOS:[a-z\d_-]{1,80}$/i);
      const doi=text(r.identifiers?.doi);
      return {
        title:required(r.title),source:'Web of Science Core Collection',
        detail:join([authors(r.names?.authors?.map(a=>a.displayName)),r.source?.sourceTitle,uid]),
        year:year(r.source?.publishYear),
        url:'https://www.webofscience.com/wos/woscc/full-record/'+uid,
        ...(/^10\.\d{4,9}\/[^\s<>]{1,250}$/i.test(doi)?{doi}:{})
      };
    }
  },
  jcr:{
    env:'FLORIAN_JCR_API_KEY',header:'X-ApiKey',
    endpoint:'https://api.clarivate.com/apis/wos-journals/v1/journals',
    query:q=>({q,limit:5}),
    rows:data=>data.hits,
    result:r=>({
      title:required(r.name),source:'Journal Citation Reports',
      detail:'期刊标识 '+required(r.id)+' · 请在 JCR 原站核对年份和指标',
      url:'https://jcr.clarivate.com/'
    })
  },
  tna:{
    env:'FLORIAN_TNA_IP_APPROVED',
    endpoint:'https://discovery.nationalarchives.gov.uk/API/search/v1/records',
    query:q=>({'sps.searchQuery':q,'sps.resultsPageSize':5}),
    rows:data=>data.records??data.Records,
    result:r=>{
      const id=ident(r.id??r.Id,/^[A-Za-z0-9_-]{1,96}$/);
      const ref=r.reference??r.Reference, title=r.title??r.Title;
      const desc=text(r.description??r.Description).replace(/<[^>]{1,300}>/g,'').trim();
      return {
        title:required(text(title)||desc||ref),source:'The National Archives · Discovery',
        detail:join([ref,r.coveringDates??r.CoveringDates,authors(r.heldBy??r.HeldBy)]),
        url:'https://discovery.nationalarchives.gov.uk/details/r/'+id
      };
    }
  },
  nara:{
    env:'FLORIAN_NARA_API_KEY',header:'x-api-key',
    endpoint:'https://catalog.archives.gov/api/v2/records/search',
    query:q=>({q,limit:5,sourceIncludes:'naId,title,heading,levelOfDescription,localIdentifier'}),
    rows:data=>data.body?.hits?.hits,
    result:hit=>{
      const r=hit._source.record;
      const id=ident(String(r.naId??hit._id),/^\d{1,16}$/);
      return {
        title:required(r.title??r.heading),source:'National Archives Catalog · NARA',
        detail:join(['NAID '+id,r.levelOfDescription,r.localIdentifier]),
        url:'https://catalog.archives.gov/id/'+id
      };
    }
  }
});

function text(s){
  return typeof s==='string'?s.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim():'';
}
function required(s){
  const t=text(s);
  if(!t||t.length>4096)throw Error();
  return t;
}
function ident(s,re){
  if(typeof s!=='string'||!re.test(s))throw Error();
  return s;
}
function year(value){return String(value??'').match(/^\d{4}(?=-|$)/)?.[0]||''}
function authors(names){return Array.isArray(names)?names.map(text).filter(Boolean).join(', '):''}
function join(parts){return parts.map(text).filter(Boolean).join(' · ')}

async function parseResponse(response){
  if(!/^application\/(?:[\w.+-]+\+)?json(?:;|$)/i.test(response.headers.get('content-type')||'')||
     Number(response.headers.get('content-length'))>maxResponse)throw Error();
  const parts=[];
  let length=0;
  // Also limit decompressed/chunked responses, irrespective of Content-Length.
  for await(const buf of response.body){
    length+=buf.byteLength;
    if(length>maxResponse)throw Error();
    parts.push(buf);
  }
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts)));
}

// Discovery asks for no more than one request per second or 3000 per day.
// This is local to this server. Other applications or restarts share the user's allowance.
let tnaDay='',tnaCount=0,lastTna=0;
function allowDiscovery(){
  const now=Date.now(),day=new Date(now).toISOString().slice(0,10);
  if(day!==tnaDay){tnaDay=day;tnaCount=0}
  if(now-lastTna<1000||tnaCount>=3000)return false;
  lastTna=now;
  tnaCount++;
  return true;
}

module.exports=async function licensed(req,res,reply){
  if(req.method!=='POST'||req.headers['x-florian']!=='preview')return reply(403,{error:'请先确认本次检索。'});
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return reply(415,{error:'请求格式无效。'});
  let id,q;
  try{
    const parts=[];
    let size=0;
    for await(const part of req.iterator({destroyOnReturn:false})){
      size+=part.byteLength;
      if(size>maxBody){req.resume();return reply(413,{error:'请只提供简短的检索词。'})}
      parts.push(part);
    }
    const args=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts)));
    ({id,q}=args);
    if(Object.keys(args).length!==2||typeof id!=='string'||!Object.hasOwn(providers,id)||
       typeof q!=='string'||!q.trim()||q.length>200||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(q))throw Error();
    q=q.trim();
  }catch{return reply(400,{error:'请选择可用来源，并输入 1 至 200 字的单行检索词。'})}
  if(id==='jcr'&&q.length<3)return reply(400,{error:'JCR 请填写至少三个字符的刊名、ISSN 或出版社。'});
  const p=providers[id];
  const key=process.env[p.env]?.trim();
  if(!p.header&&key!=='yes')return reply(403,{error:'英档 Discovery 需先申请 IP 授权，获准后在本机启用 '+p.env+'。'});
  if(p.header&&!/^[!-~]{1,512}$/.test(key||''))return reply(403,{error:'本机未配置 '+p.env+'，未联网。请用原站检索。'});
  if(res.destroyed)return;
  if(id==='tna'&&!allowDiscovery())return reply(429,{error:'本机英档检索每秒限一次，每天最多 3000 次。未联网。'});
  const controller=new AbortController();
  const abort=()=>controller.abort();
  const timer=setTimeout(abort,12000);
  res.once('close',abort);
  try{
    const url=new URL(p.endpoint);
    url.search=new URLSearchParams(p.query(q)).toString();
    const headers={Accept:'application/json'};
    if(p.header)headers[p.header]=key;
    if(id==='tna')headers['User-Agent']='Florian/1 (+https://github.com/RubyYii/Florian)';
    const response=await fetch(url,{headers,signal:controller.signal,redirect:'error',credentials:'omit'});
    if(!response.ok){
      const status=response.status;
      if(status===401||status===403)return reply(403,{error:'原站拒绝访问，请核对接口授权和额度。'});
      if(status===429)return reply(429,{error:'原站限流或配额不足，未重试。'});
      if(status===400)return reply(400,{error:'原站未接受检索词，请核对格式。'});
      throw Error();
    }
    const data=await parseResponse(response);
    const rows=p.rows(data);
    if(data.error||!Array.isArray(rows))throw Error();
    const items=rows.slice(0,5).map(p.result);
    // Never echo upstream errors, headers or credentials, even in a nominal 200 response.
    if(p.header&&items.some(item=>Object.values(item).some(value=>String(value).includes(key))))throw Error();
    return reply(200,{items});
  }catch{
    if(!res.destroyed)return controller.signal.aborted?
      reply(504,{error:'原站响应超时，未重试。'}):
      reply(502,{error:'原站连接失败、结果过大或格式异常。请到原站查证。'});
  }finally{
    clearTimeout(timer);
    res.off('close',abort);
    abort();
  }
};

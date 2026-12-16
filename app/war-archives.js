'use strict';
// 04 只查公开目录。仅由用户发起，检索词之外不传项目数据，不装载外站图像。
(() => {
 const limit=5;
 const url=(base,params)=>{
  const u=new URL(base);
  for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
  return u.href;
 };
 const query=(base,key)=>q=>q?url(base,{[key]:q}):base;
 const words=q=>{
  // 只让字词进入各站的查询表达式，禁止传入 Solr、CQL、SPARQL 或分类指令。
  const parts=typeof q==='string'&&q.length<=320&&q.normalize('NFC').match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu);
  if(!parts||parts.length>24)throw Error('请用 1 至 24 个地名、人名、年份或档号关键词检索。');
  return parts;
 };
 const clean=(value,n=250)=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
 const details=(...values)=>values.filter(Boolean).join(' · ').slice(0,460);
 const list=v=>[].concat(v||[]).map(x=>clean(x,100)).filter(Boolean).slice(0,3).join(' / ');
 function check(ok){
  if(!ok)throw Error('目录响应缺项或出处不符，请到原站复查。');
 }
 async function read(endpoint,params,{fetch,signal},asXML=false){
  signal?.throwIfAborted();
  const r=await fetch(url(endpoint,params),{signal,referrerPolicy:'no-referrer',credentials:'omit',redirect:'error'});
  if(!r.ok)throw Error('目录请求失败（HTTP '+r.status+'），请稍后再查或到原站核对。');
  if(+r.headers?.get('content-length')>4194304)throw Error('目录响应过大，请缩小检索范围。');
  const data=asXML?await r.text():await r.json();
  signal?.throwIfAborted();
  return data;
 }
 function rows(records,total,format){
  check(Array.isArray(records)&&Number.isSafeInteger(total)&&total>=records.length&&!!total===!!records.length);
  const out=records.slice(0,limit).map(format);
  check(out.every(x=>x.title));
  return out;
 }
 const bundesarchiv={
  id:'bundesarchiv',name:'德国联邦档案馆',note:'DDB 元数据 · 限 Bundesarchiv 供稿。可查档号、题名，原件另核。',
  link:query('https://www.deutsche-digitale-bibliothek.de/searchresults','query'),
  async search(q,options){
   const data=await read('https://api.deutsche-digitale-bibliothek.de/2/search/index/search/select',{
    q:words(q).map(t=>'"'+t+'"').join(' AND '),fq:'dataprovider_fct:"Bundesarchiv"',rows:limit,wt:'json',
    fl:'id,label,dataprovider_fct,objecttype,apd_reference_number,apd_abstracts'
   },options);
   check(data?.responseHeader?.status===0&&!data.responseHeader.partialResults&&!data.error);
   return rows(data.response?.docs,data.response?.numFound,d=>{
    check(typeof d?.id==='string'&&/^[A-Z2-7]{32}$/.test(d.id)&&Array.isArray(d.dataprovider_fct)&&d.dataprovider_fct.includes('Bundesarchiv'));
    const ref=list(d.apd_reference_number);
    return {title:list(d.label),source:'德国联邦档案馆 · DDB 目录',url:'https://www.deutsche-digitale-bibliothek.de/item/'+d.id,
     detail:details(ref?'档号 '+ref:'DDB '+d.id,list(d.objecttype),clean(d.apd_abstracts,215))};
   });
  }
 };
 const bnf={
  id:'bnf',name:'法国国家图书馆',note:'BnF 总目 · 含历史地图和档案出版物。日期取自目录。',
  link:q=>url('https://catalogue.bnf.fr/rechercher.do',{motRecherche:q||'',critereRecherche:0,depart:0,facetteModifiee:'ok'}),
  async search(q,options){
   const xml=await read('https://catalogue.bnf.fr/api/SRU',{version:'1.2',operation:'searchRetrieve',recordSchema:'dublincore',
    maximumRecords:limit,query:'bib.anywhere all "'+words(q).join(' ')+'"'},options,true);
   check(xml.length<=4194304&&!/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(xml));
   const doc=new DOMParser().parseFromString(xml,'application/xml');
   const srw='http://www.loc.gov/zing/srw/',dc='http://purl.org/dc/elements/1.1/';
   const elements=(x,ns,key)=>Array.from(x.getElementsByTagNameNS(ns,key));
   const count=elements(doc,srw,'numberOfRecords')[0]?.textContent.trim();
   check(doc.documentElement.localName==='searchRetrieveResponse'&&doc.documentElement.namespaceURI===srw&&
    !elements(doc,'*','diagnostic').length&&!elements(doc,'*','parsererror').length&&/^\d+$/.test(count));
   return rows(elements(doc,srw,'record'),Number(count),rec=>{
    const values=key=>elements(rec,dc,key).map(n=>clean(n.textContent)).filter(Boolean);
    const ark=values('identifier').find(v=>/^https?:\/\/catalogue\.bnf\.fr\/ark:\/12148\/cb\d{8,12}[\da-z]$/i.test(v));
    check(ark);
    const date=values('date')[0];
    return {title:values('title')[0],source:'法国国家图书馆 · 总目',url:ark.replace(/^http:/,'https:'),
     year:/^\d{4}$/.test(date)?date:'',detail:details(values('creator')[0],values('type')[0],date&&'目录日期 '+date,values('format')[0])};
   });
  }
 };
 const garance={
  id:'garance',name:'法国国家档案馆',note:'Garance 权威索引 · 人名、机构、地名和概念，不含案卷。宜用法文专名。',
  link:()=> 'https://rdf.archives-nationales.culture.gouv.fr/garance/pages/fr/search/',
  async search(q,options){
   const terms=words(q).map(t=>'REGEX(STR(?label), "(^|[^a-zA-ZÀ-ÿ0-9])'+t+'($|[^a-zA-ZÀ-ÿ0-9])", "i")');
   const query='SELECT DISTINCT ?x ?label WHERE { ?x <http://www.w3.org/2000/01/rdf-schema#label> ?label . '+
    'FILTER(REGEX(STR(?x), "/(agent|place|concept)/") && '+terms.join(' && ')+') } LIMIT '+limit;
   const data=await read('https://sparql.archives-nationales.culture.gouv.fr/garance/sparql',{query},options);
   const entries=data?.results?.bindings;
   check(Array.isArray(data?.head?.vars)&&['x','label'].every(k=>data.head.vars.includes(k))&&!data.error);
   return rows(entries,entries?.length,r=>{
    const href=r?.x?.value;
    const kind=typeof href==='string'&&href.match(/^https:\/\/rdf\.archives-nationales\.culture\.gouv\.fr\/(agent|place|concept)\/[A-Za-z0-9_\-]+$/)?.[1];
    check(kind&&r.x.type==='uri'&&r.label?.type==='literal');
    return {title:clean(r.label.value),source:'法国国家档案馆 · Garance',url:href,
     detail:details(({agent:'人物或机构',place:'地名',concept:'概念'})[kind],'权威记录，不代表存在相应案卷',href.split('/').pop())};
   });
  }
 };
 // 仅查入选来源分类下的文件。分类由维基共享资源维护，不能代替各馆的原站著录。
 const collections=new Map([
  ['Media from The National Archives (United Kingdom)','英国国家档案馆'],
  ['Photographs from the Imperial War Museum','英国帝国战争博物馆'],
  ['Photographs in the Archives Nationales (France)','法国国家档案馆'],
  ['Photographs by Agence Rol in the Bibliothèque nationale de France','法国国家图书馆 · Rol'],
  ['Images from Gallica','法国 Gallica'],
  ['Images from the German Federal Archive','德国联邦档案馆'],
  ['Images from Library and Archives Canada','加拿大图书档案馆'],
  ['Images from the Australian War Memorial','澳大利亚战争纪念馆'],
  ['Images from the National Archives and Records Administration','美国国家档案馆'],
  ['Media contributed by the National Archives and Records Administration','美国国家档案馆']
 ]);
 const categories=[...collections.keys()];
 const commons={
  id:'archiveimages',name:'多国馆藏图录',note:'Wikimedia Commons · 限英法德美加澳指定来源分类。到原页核对出处和使用许可。',
  link:q=>url('https://commons.wikimedia.org/wiki/Special:MediaSearch',{type:'image',search:q||''}),
  async search(q,options){
   const data=await read('https://commons.wikimedia.org/w/api.php',{origin:'*',action:'query',format:'json',formatversion:2,
    generator:'search',gsrsearch:words(q).join(' ')+' incategory:"'+categories.join('|')+'"',gsrnamespace:6,gsrlimit:limit,
    prop:'categories|info',clcategories:categories.map(v=>'Category:'+v).join('|'),cllimit:100},options);
   if(data?.error?.code==='cirrussearch-too-busy-error')throw Error('共享资源检索繁忙，请稍后再查。');
   check(data?.batchcomplete===true&&!data.error&&!data.warnings);
   if(!('query' in data)&&!data.continue)return [];
   const entries=data?.query?.pages;
   return rows(entries,entries?.length,p=>{
    check(p?.ns===6&&typeof p.title==='string'&&p.title.startsWith('File:')&&Number.isSafeInteger(p.lastrevid)&&p.lastrevid>0&&Array.isArray(p.categories));
    const sources=[...new Set(p.categories.map(c=>c?.ns===14&&c.title?.startsWith('Category:')&&collections.get(c.title.slice(9))).filter(Boolean))];
    check(sources.length);
    return {title:clean(p.title.slice(5)),source:'Commons · 图录分类',url:'https://commons.wikimedia.org/w/index.php?oldid='+p.lastrevid,
     detail:details(sources.join('、'),'公开文件说明页 · 须核原馆及使用许可')};
   });
  }
 };
 const web=(id,name,note,home,key)=>({id,name,note,link:key?query(home,key):()=>home});
 globalThis.WarArchives=Object.freeze([
  bundesarchiv,bnf,garance,commons,
  web('tna-web','英国国家档案馆','Discovery 目录。API 另需申请访问。','https://discovery.nationalarchives.gov.uk/results/r','_q'),
  web('wo95','英军一战日记','英国国家档案馆 WO 95 指南 · 按部队和战区查日记。','https://www.nationalarchives.gov.uk/help-with-your-research/research-guides/british-army-war-diaries-1914-1922/'),
  web('jmo','法军一战日记','法国国防部 Mémoire des hommes · 按部队查 JMO 原件。','https://www.memoiredeshommes.defense.gouv.fr/conflits-operations/premiere-guerre-mondiale/journaux-des-unites-engagees-dans-la-premiere-guerre-mondiale'),
  web('siv','法国国家档案馆阅览室','在原站检索馆藏案卷与数字化原件。','https://www.siv.archives-nationales.culture.gouv.fr/siv/'),
  web('invenio','德国联邦档案馆 Invenio','在原站查案卷及开放影像，部分访问需注册。','https://invenio.bundesarchiv.de/'),
  web('lac','加拿大图书档案馆','Collection Search · 可按部队查战时日记，可能需要验证。','https://recherche-collection-search.bac-lac.gc.ca/eng/Home/Search','q'),
  web('naa','澳大利亚国家档案馆','RecordSearch · 在原站输入关键词或档号。','https://recordsearch.naa.gov.au/SearchNRetrieve/Interface/SearchScreens/BasicSearch.aspx'),
  web('awm4','澳军一战日记','澳大利亚战争纪念馆 AWM4 · 在原站按部队查日记。','https://www.awm.gov.au/collection/AWM4'),
  web('nara-web','美国国家档案馆','NARA 目录。API 另需密钥。','https://catalog.archives.gov/search','q'),
  web('saac','全国档案查询利用服务平台','中国国家档案局 · 按原站要求办理查档。','https://cxly.saac.gov.cn/'),
  web('jacar','日本亚洲历史资料中心','日本国立公文书馆 JACAR · 在原站检索。','https://www.jacar.go.jp/english/index.html')
 ].map(Object.freeze));
})();

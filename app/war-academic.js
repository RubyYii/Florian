'use strict';
// 04 只在用户选定来源并发起查询后调用 search。返回书目或导言，不生成地图事实。
(() => {
 const limit=5;
 function term(q){
   if(typeof q!=='string'||!q.trim()||q.length>320)throw Error('请提供 1 至 320 字的检索词。');
   return q.trim();
 }
 function phrase(q){
   const words=term(q).replace(/["\\]/g,' ').trim();
   if(!words)throw Error('请提供可检索的词组。');
   return '"'+words+'"';
 }
 function address(base,params){
   const url=new URL(base);
   for(const [key,value] of Object.entries(params))for(const v of [].concat(value))url.searchParams.append(key,v);
   return url.href;
 }
 const linkTo=(base,key)=>q=>q&&key?address(base,{[key]:q}):base;
 function label(s,max=300){
   if(typeof s!=='string'&&!Number.isFinite(s))return '';
   // 不把接口返回的标记交给浏览器解析，避免引入外部资源。
   return String(s).replace(/<\/?[a-z][^>]{0,250}>/gi,'').replace(/&amp;/g,'&')
     .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,max);
 }
 const parts=(...values)=>values.filter(Boolean).join(' · ');
 const yearOf=value=>/^\d{4}$/.test(String(value))?String(value):'';
 function names(input){
   const all=[].concat(input||[]).map(a=>typeof a==='string'?label(a,75):
     label(a?.name,75)||[label(a?.given,40),label(a?.family,50)].filter(Boolean).join(' ')).filter(Boolean);
   return all.slice(0,3).join('、')+(all.length>3?' 等':'');
 }
 function checkAbort(signal){
   if(signal?.aborted)throw signal.reason||new DOMException('已取消','AbortError');
 }
 async function read(url,{fetch,signal}){
   checkAbort(signal);
   const r=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
   if(!r.ok){
     if(r.status===429)throw Object.assign(Error('服务限流（HTTP 429），请稍后再查。'),{status:429});
     throw Error('接口请求未成功（HTTP '+r.status+'）。');
   }
   if(Number(r.headers?.get('content-length'))>4*1024*1024)throw Error('接口响应过大，请缩小检索范围。');
   const data=await r.json();
   checkAbort(signal);
   if(!data||typeof data!=='object'||data.error)throw Error('接口返回错误，未取得有效记录。');
   return data;
 }
 function rows(records,total,format){
   if(!Array.isArray(records)||!Number.isSafeInteger(total)||total<records.length||(total>0&&!records.length)){
     throw Error('接口结果不完整，请到原站复查。');
   }
   const result=records.map(format).filter(Boolean).slice(0,limit);
   if(records.length&&!result.length)throw Error('返回记录的出处或编号不符合检索条件，已停用本批结果。');
   return result;
 }
 function wait(ms,signal){
   return new Promise((resolve,reject)=>{
     function cancel(){clearTimeout(timer);reject(signal.reason||new DOMException('已取消','AbortError'))}
     const timer=setTimeout(()=>{signal?.removeEventListener('abort',cancel);resolve()},ms);
     signal?.addEventListener('abort',cancel,{once:true});
   });
 }
 // Crossref 公用列表端点按同一队列限速。收到 429 后本轮后续查询不再请求该站。
 function serialRead(){
   let tail=Promise.resolve(),next=0,cooldown=0;
   return (url,options)=>{
     const job=tail.then(async()=>{
       checkAbort(options.signal);
       if(Date.now()<cooldown)throw Error('该站刚返回 HTTP 429，已暂停查询，请稍后再试。');
       if(next>Date.now())await wait(next-Date.now(),options.signal);
       next=Date.now()+1100;
       try{return await read(url,options)}catch(e){
         if(e?.status===429)cooldown=Date.now()+60000;
         throw e;
       }
     });
     tail=job.then(()=>{},()=>{});
     return job;
   };
 }
 const crossRead=serialRead(),openRead=serialRead();
 const workTypes={'journal-article':'期刊文章','book-chapter':'书籍章节',monograph:'专著',book:'图书',
   'reference-entry':'辞条','reference-book':'工具书','proceedings-article':'会议文章','posted-content':'在线发布材料'};
 function crossref(id,name,note,link,{member,prefix,type}={}){
   const filter=[member&&'member:'+member,prefix&&'prefix:'+prefix,type&&'type:'+type].filter(Boolean).join(',');
   return {id,name,group:'crossref',note:'Crossref 书目 · '+note,link,
     async search(q,options){
       const params={'query.bibliographic':term(q),rows:limit,
         select:'title,DOI,author,published,publisher,member,container-title,type'};
       if(filter)params.filter=filter;
       const data=await crossRead(address('https://api.crossref.org/works',params),options);
       if(data.status!=='ok'||data['message-type']!=='work-list')throw Error('Crossref 未返回书目列表。');
       const m=data.message;
       return rows(m?.items,m?.['total-results'],r=>{
         const doi=r?.DOI,title=label(r?.title?.[0]);
         if(!title||!Array.isArray(r.title)||typeof doi!=='string'||!/^10\.\d{4,9}\/[^\s]{1,450}$/i.test(doi))return;
         if(member&&String(r.member)!==member||prefix&&doi.split('/')[0]!==prefix||type&&r.type!==type)return;
         const segments=doi.split('/');
         if(segments.some(s=>s==='.'||s==='..'))return;
         const publisher=label(r.publisher,115),category=workTypes[r.type]||label(r.type,55);
         return {title,url:'https://doi.org/'+segments.map(encodeURIComponent).join('/'),doi,
           year:yearOf(r.published?.['date-parts']?.[0]?.[0]),
           source:parts('Crossref 书目',category),
           detail:parts(names(r.author),label(r['container-title']?.[0],130),publisher?'出版者 '+publisher:'出版者未标明','DOI '+doi)};
       });
     }
   };
 }
 function wiki(language,name){
   const host='https://'+language+'.wikipedia.org';
   return {id:'wiki-'+language,name:'维基百科 · '+name,note:'导言节选，按版本链接回查引文',link:linkTo(host+'/w/index.php','search'),
     async search(q,options){
       const data=await read(address(host+'/w/api.php',{action:'query',origin:'*',format:'json',formatversion:2,
         generator:'search',gsrnamespace:0,gsrsearch:term(q),gsrlimit:limit,prop:'info|extracts',
         exlimit:limit,exintro:1,explaintext:1,exchars:320}),options);
       const list=data.query?.pages;
       const pages=Array.isArray(list)?list.slice().sort((a,b)=>(a?.index||0)-(b?.index||0)):null;
       if(data.batchcomplete===true&&!data.query&&!data.continue&&!data.warnings)return [];
       return rows(pages,pages?.length,r=>{
         const title=label(r?.title);
         if(!title||r.ns!==0||!Number.isSafeInteger(r.lastrevid)||r.lastrevid<=0)return;
         return {title,url:address(host+'/w/index.php',{oldid:r.lastrevid}),
           source:parts('维基百科'+name+'版贡献者','CC BY-SA 4.0'),
           detail:parts('版本 '+r.lastrevid,label(r.extract,450)||'此条无导言')};
       });
     }
   };
 }
 const openLibrary={id:'openlibrary',name:'Open Library',note:'作品级书目，年份为首版年',
   link:linkTo('https://openlibrary.org/search','q'),
   async search(q,options){
     const data=await openRead(address('https://openlibrary.org/search.json',{q:term(q),limit,fields:'key,title,author_name,first_publish_year'}),options);
     return rows(data.docs,data.numFound,r=>{
       const title=label(r?.title);
       if(!title||!/^\/works\/OL\d+W$/.test(r.key))return;
       return {title,url:'https://openlibrary.org'+r.key,source:'Open Library · 作品书目',
         year:yearOf(r.first_publish_year),detail:parts(names(r.author_name),'首版年仅供查版本')};
     });
   }
 };
 const internetArchive={id:'internetarchive',name:'Internet Archive',note:'按完整词组查文本馆藏目录，原件权限各异',
   link:linkTo('https://archive.org/search','query'),
   async search(q,options){
     const data=await read(address('https://archive.org/advancedsearch.php',{
       q:'mediatype:texts AND '+phrase(q),'fl[]':['identifier','title','creator','year','mediatype'],rows:limit,output:'json'
     }),options);
     if(data.responseHeader?.status!==0)throw Error('Internet Archive 未返回有效目录。');
     const m=data.response;
     return rows(m?.docs,m?.numFound,r=>{
       const title=label(r?.title);
       if(!title||r.mediatype!=='texts'||!/^[a-z0-9_-][a-z0-9_.-]{0,159}$/i.test(r.identifier||''))return;
       return {title,url:'https://archive.org/details/'+r.identifier,source:'Internet Archive · 文本目录',
         year:yearOf(r.year),detail:parts(names(r.creator),'馆藏号 '+r.identifier)};
     });
   }
 };
 const hal={id:'hal',name:'HAL 法国开放学术库',note:'按完整词组查存档，含会议材料和未审稿件',default:false,
   link:linkTo('https://hal.science/search/index/','q'),
   async search(q,options){
     const data=await read(address('https://api.archives-ouvertes.fr/search/',{
       q:phrase(q),wt:'json',rows:limit,fl:'title_s,halId_s,version_i,authFullName_s,producedDateY_i,journalTitle_s,docType_s'
     }),options);
     const m=data.response;
     return rows(m?.docs,m?.numFound,r=>{
       const title=label(r?.title_s?.[0]),id=r?.halId_s,v=r?.version_i;
       if(!title||!Array.isArray(r.title_s)||typeof id!=='string'||!/^[a-z0-9][a-z0-9_.-]{0,45}-\d{5,14}$/i.test(id))return;
       const version=Number.isSafeInteger(v)&&v>0?'v'+v:'';
       return {title,url:'https://hal.science/'+id+version,source:parts('HAL 存档',label(r.docType_s,25)),year:yearOf(r.producedDateY_i),
         detail:parts(names(r.authFullName_s),label(r.journalTitle_s,125),id+version,!version&&'版本未标明')};
     });
   }
 };
 const doaj={id:'doaj',name:'DOAJ 开放获取期刊目录',note:'按完整词组查期刊论文书目',default:false,
   link:linkTo('https://doaj.org/search/articles','q'),
   async search(q,options){
     const data=await read(address('https://doaj.org/api/search/articles/'+encodeURIComponent(phrase(q)),{page:1,pageSize:limit}),options);
     return rows(data.results,data.total,r=>{
       const m=r?.bibjson,title=label(m?.title);
       if(!title||typeof r.id!=='string'||!/^[a-f0-9]{32}$/i.test(r.id))return;
       const doi=Array.isArray(m.identifier)&&m.identifier.find(i=>i?.type==='doi')?.id;
       const hasDoi=typeof doi==='string'&&/^10\.\d{4,9}\/[^\s]{1,450}$/i.test(doi);
       return {title,url:'https://doaj.org/article/'+r.id,source:'DOAJ · 期刊文章书目',year:yearOf(m.year),
         detail:parts(names(m.author),label(m.journal?.title,135),hasDoi&&'DOI '+doi),...(hasDoi?{doi}:{})};
     });
   }
 };
 // 会员是登记方，可能覆盖多个品牌。Brill 的部分书目已由 De Gruyter 会员登记。
 // 因此将 10.1163 和 10.1515 分开查，并始终显示具体条目的出版者。
 globalThis.WarAcademic=[
   {id:'googlebooks',name:'Google Books',note:'谷歌图书原站，接口须授权',link:q=>{
     const isbn=String(q||'').replace(/^ISBN(?:-1[03])?[:：]?\s*/i,'').replace(/[\s-]/g,'');
     if(/^(?:\d{9}[\dXx]|\d{13})$/.test(isbn))return address('https://books.google.com/books',{vid:'ISBN'+isbn.toUpperCase()});
     return linkTo('https://www.google.com/search?tbm=bks','q')(q);
   }},
   wiki('zh','中文'),wiki('en','英文'),wiki('fr','法文'),wiki('de','德文'),openLibrary,internetArchive,hal,doaj,
   crossref('elsevier','Elsevier','Elsevier 登记记录',linkTo('https://www.sciencedirect.com/search','qs'),{member:'78'}),
   crossref('wiley','Wiley','Wiley 登记记录',linkTo('https://onlinelibrary.wiley.com/action/doSearch','AllField'),{member:'311'}),
   crossref('taylor','Taylor & Francis','Informa UK 登记，含 Routledge',linkTo('https://www.tandfonline.com/action/doSearch','AllField'),{member:'301'}),
   crossref('springer','Springer','Springer 集团登记，含其他品牌',linkTo('https://link.springer.com/search','query'),{member:'297'}),
   crossref('oxford','Oxford Journals Collection','OUP 期刊文章，须另核合集收录',linkTo('https://academic.oup.com/journals/search-results','q'),{member:'286',type:'journal-article'}),
   crossref('sage','SAGE','SAGE 登记记录',linkTo('https://journals.sagepub.com/action/doSearch','AllField'),{member:'179'}),
   crossref('cambridge','Cambridge','剑桥大学出版社登记记录',linkTo('https://www.cambridge.org/core/search','q'),{member:'56'}),
   crossref('degruyter','De Gruyter','前缀 10.1515，含合作出版社',linkTo('https://www.degruyterbrill.com/search','query'),{prefix:'10.1515'}),
   crossref('brill','Brill','前缀 10.1163，含转移登记的书目',linkTo('https://brill.com/search','q1'),{prefix:'10.1163'}),
   crossref('jstor','JSTOR','仅查 10.2307 前缀，平台馆藏另核',linkTo('https://www.jstor.org/action/doBasicSearch','Query'),{prefix:'10.2307'}),
   {...crossref('crossref','Crossref','不限登记方，可能与上述书目重复',linkTo('https://search.crossref.org/','q')),default:false},
   {id:'wos',name:'Web of Science',note:'原站文献索引，接口须授权',link:()=> 'https://www.webofscience.com/wos/woscc/basic-search'},
   {id:'jcr',name:'Journal Citation Reports',note:'JCR 期刊指标，须另有权限',link:()=> 'https://jcr.clarivate.com/jcr/home'},
   {id:'proquest',name:'ProQuest',note:'原站查学位论文等，按机构权限访问',link:()=> 'https://www.proquest.com/'}
 ];
})();

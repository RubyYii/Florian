// 仅按用户选择生成单站请求。外来链接不作为 fetch 地址使用。
((g)=>{
'use strict';
const sites=[
 {id:'dta',name:'Deutsches Textarchiv',short:'DTA',detail:'德文历史语料',mode:'查原文',home:'https://www.deutschestextarchiv.de/',path:'search',param:'q',extra:{in:'text'},
  note:'查历史拼法和上下文。命中词可能与输入不同，引用前请回看影印页。',sample:'Freiheit'},
 {id:'tg',name:'TextGrid Repository',short:'TextGrid',detail:'文学与人文语料',mode:'查原文',home:'https://textgridrep.org/',path:'search/',param:'query',api:'https://textgridlab.org/1.0/tgsearch-public/search',
  note:'查 XML 文本。每条列出一段命中上下文，保留版本号。原站检索还包括其他类型。',sample:'Waldeinsamkeit'},
 {id:'ddb',name:'Deutsche Digitale Bibliothek',short:'DDB',detail:'德国数字图书馆',mode:'查馆藏',home:'https://www.deutsche-digitale-bibliothek.de/',path:'searchresults',param:'query',api:'https://api.deutsche-digitale-bibliothek.de/2/search/index/search/select',
  note:'查馆藏题名和提供机构。目录信息只能用于定位，原件与使用条件请到馆藏页查看。',sample:'Immanuel Kant'},
 {id:'mdz',name:'Digitale Sammlungen',short:'MDZ',detail:'慕尼黑数字馆',mode:'按号读页',home:'https://www.digitale-sammlungen.de/en/',path:'search',param:'query',api:'https://api.digitale-sammlungen.de/',
  note:'有书号就输入 bsb 编号或阅读页链接。只有书名时先去原站查，再把链接粘回这里。',sample:'bsb00012345 或阅读页链接'},
 {id:'sep',name:'Stanford Encyclopedia of Philosophy',short:'SEP',detail:'斯坦福哲学百科',mode:'原站检索',home:'https://plato.stanford.edu/',path:'search/searcher.py',param:'query',
  note:'用英文查哲学概念和人物。摘记时注明条目作者、修订版与章节，保留条目或存档版链接。',sample:'Kant moral philosophy'},
 {id:'mew',name:'Marx-Engels-Werke',short:'MEW',detail:'马克思恩格斯著作',mode:'检索 / 跳卷',home:'https://marxengelswerke.de/buecher/',path:'/suche/',param:'query',
  note:'输入词语查全文，或填卷号直达目录。第 26 卷请用 26-1、26-2 或 26-3。',sample:'Kapital 或 MEW 23'},
 {id:'ideal',name:'Edition Deutscher Idealismus',short:'Idealism Edition',detail:'德国观念论版本',mode:'检索 / CSV',home:'https://www.idealismedition.com/',path:'search',param:'q',
  note:'去原站跨卷检索。可将段落结果导出的 CSV 带回工坊，按卷页和行号逐条查看。',sample:'intellectuelle Anschauung'},
 {id:'kant',name:'Kant Atlas',short:'Kant Atlas',detail:'康德学院版',mode:'原站查阅',home:'https://kantatlas.com/',
  note:'在 Kant Atlas 内检索。可在此手录卷、页、行号和原页链接。工坊不向该站传词或自动提取正文。'},
 {id:'nietzsche',name:'Nietzsche Source',short:'eKGWB',detail:'尼采文献',mode:'按编号',home:'https://www.nietzschesource.org/',
  sample:'FW-125',note:'用 eKGWB 篇章、格言或遗稿编号定位。按词检索请打开校勘本，查手稿请打开 DFGA 影印本。',
  links:[['校勘本','/eKGWB/index'],['DFGA 影印本','/DFGA']]},
 {id:'arendt',name:'Hannah Arendt · Kritische Gesamtausgabe',short:'HA KG',detail:'汉娜·阿伦特',mode:'原站检索',home:'https://hannah-arendt-edition.net/home',path:'/search',param:'q',extra:{lang:'de'},
  sample:'Rahel Varnhagen',note:'查德文界面的校勘本，也可从人物或事件索引进入。保存时注明卷次和文本版本。',
  links:[['人物索引','/index/persons?lang=de'],['事件索引','/index/events?lang=de']]},
 {id:'hume',name:'Hume Texts Online',short:'Hume',detail:'休谟著作',mode:'按段取文',home:'https://davidhume.org/',
  sample:'T 2.3.9.8',note:'按通行段号读取《人性论》T、两部《研究》E / M 或《自然宗教对话录》D。核对段号后显示该段和原站页码标记。',links:[['原站全文检索','/search']]},
 {id:'witt',name:'Wittgenstein Source',short:'Wittgenstein',detail:'维特根斯坦',mode:'影印页',home:'http://www.wittgensteinsource.org/',
  sample:'Ms-101,1r',note:'按卑尔根版手稿或打字稿编号打开影印页。本站仅支持未加密的 HTTP，请只填公开文献编号。'},
 {id:'thomas',name:'Corpus Thomisticum',short:'Corpus Thomisticum',detail:'托马斯·阿奎那',mode:'按问题号',home:'https://www.corpusthomisticum.org/',
  sample:'ST I q. 2',note:'输入《神学大全》的部和问题号，打开该问题所在的原站分组。组内再找条款。查拉丁词请用 Index Thomisticus。',
  links:[['作品总目','/iopera.html'],['Index Thomisticus','/it/'],['拉丁语词典','/tl.html']]},
 {id:'perseus',name:'Perseus Digital Library · Hopper',short:'Perseus',detail:'希腊罗马典籍',mode:'检索 / 词形',home:'https://www.perseus.tufts.edu/hopper/',path:'searchresults',param:'q',
  sample:'Hom. Od. 9.1',note:'查作者、篇章和词条，或先选语言再查单词的词形。原站可能要求浏览器允许 Cookie。',links:[['高级检索','search'],['馆藏目录','collections']]}
];
const site=id=>sites.find(v=>v.id===id);
function check(ok,why='未识别原站返回的内容，请到原站核对。'){if(!ok)throw Error(why)}
function keyword(value){
 const q=value.trim();
 check(q.length<=160&&!/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(q),'请使用 160 字以内的单行检索词。');
 return q
}
function address(path,params){
 const u=new URL(path);for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);return u.href
}
const mdzId=/^bsb\d{8}(?:_\d{5}_u\d{3})?$/i;
function volume(value){
 const m=/^(?:MEW\s*|Band\s*)?([1-9]|1\d|2[0-57-9]|26-[123]|3\d|4[0-4])$/i.exec(value.trim());
 return m?.[1]
}
// 依据作品目录中各文件的首个问题号。按原站分组定位，不虚构条款锚点。
// https://www.corpusthomisticum.org/iopera.html
const summa=[
 ['I',119,[1,2,3,15,28,44,50,65,75,77,84,90,103]],
 ['I-II',114,[1,6,22,26,40,49,55,71,72,73,74,75,85,90,93,94,95,98,106,109]],
 ['II-II',189,[1,17,23,25,27,34,44,45,47,57,61,79,80,81,82,92,101,102,106,109,121,122,123,141,143,144,146,155,170,171,179,183]],
 ['III',90,[1,2,16,27,40,46,53,60,66,72,73,74,78,79,80,82,83,84]]
];
function summaURL(q){
 const m=/^(?:STh?\.?\s*)?(I-II|II-II|III|I)\s*,?\s*(?:q\.?\s*)?(\d{1,3})(?:\s*,?\s*a\.?\s*\d{1,2})?$/i.exec(q.replace(/[–—]/g,'-'));
 const i=m?summa.findIndex(x=>x[0]===m[1].toUpperCase()):-1;
 check(i>=0&&+m[2]>0&&+m[2]<=summa[i][1],'请填部与问题号，如 ST II-II q. 48。');
 return site('thomas').home+'sth'+(i+1)+String(summa[i][2].findLast(n=>n<=+m[2])).padStart(3,'0')+'.html'
}
function humeRef(q){
 const m=/^(T|E|M|D)[.\s]+([1-9]\d{0,2}(?:\.[1-9]\d{0,2})+)$/i.exec(q);
 const parts=m?m[2].split('.'):[],key=m?.[1].toUpperCase();
 check(m&&parts.length===(key==='T'?4:2),'请填完整段号，如 T 2.3.9.8 或 E 4.1。用词检索请去原站。');
 const hash=parts.pop(),url=site('hume').home+'texts/'+key.toLowerCase()+'/'+parts.join('/');
 return {key,url,hash,cite:key+' '+m[2]}
}
function original(id,value='',language=''){
 const s=site(id),q=keyword(value);
 if(!q||id==='kant')return s.home;
 if(id==='hume'){const r=humeRef(q);return r.url+'#'+r.hash}
 if(id==='nietzsche'){
  const sig=q.replace(/^eKGWB\//i,'');
  check(/^[A-Za-z][A-Za-z0-9_]{0,12}-(?:[\w-]{1,35})(?:,\d{1,4}\[\d{1,5}\])?$/.test(sig),'请使用 eKGWB 编号，如 FW-125。按词查请点「校勘本」。');
  return s.home+'eKGWB/'+sig
 }
 if(id==='witt'){
  const m=/^(Ms|Ts)[- ](\d{3}[a-z]?)(?:,\s*(\d{1,4}[rv]?))?(?:_f)?$/i.exec(q);
  check(m,'请只填公开编号，如 Ms-101,1r。');
  return s.home+'BFE/'+(m[1].toLowerCase()==='ms'?'Ms':'Ts')+'-'+m[2]+(m[3]?','+m[3].toLowerCase():'')+'_f'
 }
 if(id==='thomas')return summaURL(q);
 if(id==='perseus'&&language){
  check(['greek','la','ar','non'].includes(language),'请选择词形查询的语言。');
  return address(s.home+'morph',{l:q,la:language})
 }
 if(id==='mew'&&volume(q))return s.home+'band-'+volume(q)+'/';
 if(id==='mdz'&&/^(?:https?:|bsb\d)/i.test(q))return mdzPage(mdzBook(q));
 return address(new URL(s.path,s.home),{[s.param]:q,...s.extra})
}
// 除明确标记的维特根斯坦旧站外，只收录所选来源的公开 HTTPS 地址。
function permalink(id,value){
 const s=site(id),reason='请粘贴所选资料站的原页链接。'+(id==='witt'?'':'只接收 HTTPS。');
 check(s&&value.length<=1500&&!/[\s\\\u0000-\u001f]/.test(value)&&/^https?:\/\//i.test(value),reason);
 let u;try{u=new URL(value)}catch{throw Error(reason)}
 check(u.protocol==='https:'||id==='witt'&&u.protocol==='http:',reason);
 const hosts=[new URL(s.home).hostname];
 if(id==='witt')hosts.push('wittgensteinsource.org');
 if(id==='nietzsche')hosts.push('nietzschesource.org');
 if(id==='perseus')hosts.push('scaife.perseus.org','catalog.perseus.org');
 if(id==='ideal')for(const h of ['descartes','jacobi','fichte','schelling','hegel'])hosts.push(h+'.idealismedition.com');
 if(id==='mdz')hosts.push('api.digitale-sammlungen.de');
 if(id==='dta')hosts.push('deutschestextarchiv.de');
 if(id==='mew')hosts.push('www.marxengelswerke.de');
 check(!u.username&&!u.password&&!u.port&&hosts.includes(u.hostname)&&u.href.length<=1500,reason);
 return u.href
}
function mdzBook(value){
 let id=value.trim(),page=1;
 if(/^https?:/i.test(id)){
  const u=new URL(permalink('mdz',id));
  const m=/^\/(?:en|de)\/view\/([^/]+)\/?$/.exec(u.pathname)||/^\/iiif\/presentation\/v2\/([^/]+)\/manifest\/?$/.exec(u.pathname);
  check(m,'请使用 MDZ 阅读页、IIIF 清单链接或 bsb 编号。');
  id=m[1];page=Number(u.searchParams.get('page')||1)
 }
 check(mdzId.test(id)&&Number.isSafeInteger(page)&&page>0&&page<=99999,'请填 bsb 编号或阅读页链接，如 bsb00012345。');
 return {id:id.toLowerCase(),page}
}
const mdzPage=({id,page})=>site('mdz').home+'view/'+id+'?page='+page;
function request(id,value){
 const q=keyword(value);
 check(q,'请先填写检索词或馆藏号。');
 if(id==='dta')return original(id,q);
 if(id==='tg')return address(site(id).api,{q,filter:'format:text/xml',limit:10});
 if(id==='ddb')return address(site(id).api,{q,rows:10,fl:'id,label,provider,view,license',wt:'json'});
 if(id==='mdz')return site(id).api+'iiif/presentation/v2/'+mdzBook(q).id+'/manifest';
 if(id==='hume')return humeRef(q).url;
 throw Error('该站请在原站查阅。')
}
async function read(url,signal,max=2*1024**2){
 const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal});
 if(!r.ok)throw Error('原站返回 HTTP '+r.status+'，可改在原站查阅。');
 const large='返回内容过大，请改在原站查看。';
 if(Number(r.headers.get('content-length'))>max){await r.body?.cancel();throw Error(large)}
 check(r.body);
 const reader=r.body.getReader(),decoder=new TextDecoder();
 let n=0,s='';
 for(;;){
  const {done,value}=await reader.read();if(done)break;
  if((n+=value.byteLength)>max){await reader.cancel();throw Error(large)}
  s+=decoder.decode(value,{stream:true})
 }
 return s+decoder.decode()
}
// 远端 HTML 只在惰性 template 中读文字，绝不把节点或图片插进工坊。
function inert(html){
 const t=document.createElement('template');t.innerHTML=html;
 for(const n of t.content.querySelectorAll('script,style,noscript,template,iframe,object'))n.remove();
 return t.content
}
const text=e=>(e?.textContent||'').replace(/\s+/g,' ').trim();
const strings=v=>(Array.isArray(v)?v:[v]).filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim());
const first=v=>strings(v)[0]||'';
function result(rows,total){
 check(rows.length||total===0);
 return {rows,total}
}
function dta(html){
 const root=inert(html),m=/Treffer\s+\d+\s*[-–]\s*\d+\s+von\s+(\d+)/i.exec(text(root));
 const rows=[];
 for(const td of root.querySelectorAll('td.dtaHitContent')){
  const a=td.querySelector('.hitBibl a[href]'),excerpt=text(td.querySelector('.dtaHitContext'));
  if(!a||!text(a)||!excerpt)continue;
  const raw=a.getAttribute('href');
  let u;try{u=new URL(raw,site('dta').home)}catch{continue}
  const p=u.searchParams.get('p');
  if(u.origin!==new URL(site('dta').home).origin||!/^\/book\/view\/[-\w.]+\/?$/.test(u.pathname)||!/^[1-9]\d{0,5}$/.test(p))continue;
  rows.push({title:text(a),loc:'检索片段 · 扫描序号 '+p,text:excerpt,url:address(site('dta').home.slice(0,-1)+u.pathname,{p})})
 }
 return result(rows.slice(0,10),m?Number(m[1]):null)
}
function textgrid(xml){
 check(!/<!DOCTYPE|<!ENTITY/i.test(xml));
 const root=new DOMParser().parseFromString(xml,'application/xml').documentElement;
 check(root.localName==='response'&&/^\d+$/.test(root.getAttribute('hits')));
 const rows=[],elements=(e,k)=>e.getElementsByTagNameNS('*',k);
 for(const r of elements(root,'result')){
  const id=text(elements(r,'textgridUri')[0]),name=text(elements(r,'title')[0]);
  if(!/^textgrid:[a-z0-9]+\.\d+$/i.test(id)||!name)continue;
  const kwic=elements(r,'kwic')[0],project=text(elements(r,'project')[0]);
  const title=[r.getAttribute('author'),name].filter(Boolean).join(' · ');
  const excerpt=kwic?['left','match','right'].map(k=>elements(kwic,k)[0]?.textContent||'').join('').replace(/<\/?em>/gi,'').trim():'';
  rows.push({title,loc:[excerpt?'检索片段':'目录',id,project].filter(Boolean).join(' · '),text:excerpt||'【仅书目】'+title,url:site('tg').home+'browse/'+id.slice(9)})
 }
 return result(rows.slice(0,10),Number(root.getAttribute('hits')))
}
function ddb(raw){
 const {response:d}=JSON.parse(raw);check(Array.isArray(d?.docs)&&Number.isSafeInteger(d.numFound));
 const rows=[];
 for(const v of d.docs){
  const title=first(v.label);
  if(!title||!/^[A-Z0-9]{32}$/.test(v.id))continue;
  const info=[...new Set([...strings(v.provider),...strings(v.view),...strings(v.license)])].filter(t=>t!==title);
  rows.push({title,loc:'馆藏目录 · '+v.id,text:'【仅书目】'+[title,...info].join(' · '),url:site('ddb').home+'item/'+v.id})
 }
 return result(rows.slice(0,10),d.numFound)
}
// 清单里的地址只用于匹配本书。页号按清单顺序计算，不代作印页。
function manifest(raw,book){
 const m=JSON.parse(raw),pages=m?.sequences?.[0]?.canvases,base=site('mdz').api;
 check(m['@id']===base+'iiif/presentation/v2/'+book.id+'/manifest'&&Array.isArray(pages)&&pages.length&&pages.length<=99999&&first(m.label),'清单与馆藏号不符，或未列出扫描页。');
 const title=first(m.label),rights=first(m.license);
 const pageAt=n=>{
  check(Number.isInteger(n)&&n>0&&n<=pages.length,'本书共 '+pages.length+' 个扫描页，请调整页序。');
  const c=pages[n-1],ocr=base+'ocr/'+book.id+'/'+n;
  const image=base+'iiif/image/v2/'+book.id+'_'+String(n).padStart(5,'0');
  const canRead=[].concat(c?.seeAlso||[]).some(a=>a?.['@id']===ocr);
  const canSee=c?.images?.[0]?.resource?.service?.['@id']===image;
  const loc=[book.id,'扫描序号 '+n,first(c?.label)].filter(Boolean).join(' · ');
  return {title,loc,url:mdzPage({id:book.id,page:n}),text:'【仅书目】'+title+(rights?'\n使用条件 '+rights:''),rights,
   image:canSee?image+'/full/1200,/0/default.jpg':'',ocr:canRead?ocr:'',page:n}
 };
 return {count:pages.length,pageAt,page:book.page}
}
const humeTitles={T:'A Treatise of Human Nature',E:'An Enquiry concerning Human Understanding',M:'An Enquiry concerning the Principles of Morals',D:'Dialogues concerning Natural Religion'};
function hume(html,q){
 const ref=humeRef(q),root=inert(html);
 const blocks=[...root.querySelectorAll('.block[id]')].filter(b=>b.id===ref.hash&&text(b.querySelector('.meta')).split(',')[0].trim()===ref.cite);
 check(blocks.length===1,'原站章节内没有唯一对应的段号。请核查编号。');
 const block=blocks[0],part=block.querySelector('.content.paragraph');
 check(part&&text(part),'该位置未找到可读段落，请回原站查阅。');
 // 页界符有时落在单词内部。保留脚注号，不合并旁边的脚注正文。
 for(const br of part.querySelectorAll('.page-break'))br.remove();
 for(const br of part.querySelectorAll('br'))br.replaceWith('\n');
 const body=part.textContent.trim().replace(/[ \t]+/g,' ');
 check(body);
 return result([{title:'David Hume · '+humeTitles[ref.key],loc:text(block.querySelector('.meta'))+' · 电子版段落',text:body,url:ref.url+'#'+ref.hash}],1)
}
function ocr(html,row){
 const root=inert(html);
 const page=root.querySelector('.ocr_page');
 const [id,n]=row.ocr.split('/').slice(-2),expected=id+'_'+n.padStart(5,'0');
 const source=page?.getAttribute('title')?.match(/\bx_source\s+([^; ]+)/)?.[1];
 check((source||text(root.querySelector('title')))===expected,'OCR 页号与所选扫描页不符，请回原站核对。');
 const lines=[...root.querySelectorAll('.ocr_page .ocr_line')].map(x=>text(x)).filter(Boolean);
 check(lines.length,'本页未返回可读 OCR，仍可查看原页。');
 return {...row,text:lines.join('\n'),loc:row.loc+' · 机器 OCR，未校对'}
}
async function lookup(id,q,signal){
 const url=request(id,q),raw=await read(url,signal,id==='mdz'?12*1024**2:2*1024**2);
 if(id==='mdz')return manifest(raw,mdzBook(q));
 if(id==='hume')return hume(raw,q.trim());
 return {dta,tg:textgrid,ddb}[id](raw)
}
async function readPage(row,signal){
 check(row.ocr&&/^https:\/\/api\.digitale-sammlungen\.de\/ocr\/bsb\d{8}(?:_\d{5}_u\d{3})?\/[1-9]\d{0,4}$/.test(row.ocr));
 return ocr(await read(row.ocr,signal),row)
}
// 只接受站点的段落导出，拒绝词汇索引及不完整行。每条保留原站截略符。
function passages(csv){
 const s=csv.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 const error='请选择 Idealism Edition 的段落 CSV（非词索引）。';
 let quoted=false,closed=false,field='',fields=[],header=false;
 const rows=[];
 for(let i=0;i<=s.length;i++){
  const c=s[i]??'\n';
  if(quoted){
   if(c!=='"')field+=c;
   else if(s[i+1]==='"'){i++;field+='"'}
   else{quoted=false;closed=true}
  }else if(c===';'||c==='\n'){
   fields.push(field.trim());field='';closed=false;
   if(c===';'){check(fields.length<4,error);continue}
   if(fields.length===1&&!fields[0]){fields=[];continue}
   if(!header){
    check(['passage;volume;Abschnitt;Text','Stelle;Band;Abschnitt;Text'].includes(fields.join(';')),error);header=true
   }else{
    const [passage,title,section,body]=fields;
    check(fields.length===4&&passage&&title&&body,error);
    check(rows.length<10000,'一次可预览一万条，请在原站缩小检索范围。');
    rows.push({title,loc:[passage,section,'CSV 检索片段'].filter(Boolean).join(' · '),text:body,url:site('ideal').home+'search'})
   }
   fields=[]
  }else if(c==='"'){check(!closed&&!field,error);quoted=true}
  else{check(!closed,error);field+=c}
 }
 check(!quoted&&rows.length,error);
 return {rows,total:rows.length}
}
function reference(id,fields){
 const title=fields.title.trim(),loc=fields.loc.trim(),body=fields.text.trim(),url=permalink(id,fields.url.trim());
 check(title&&loc,'请写明题名和卷页、条目或小节。');
 check(body,'请填写摘录或书目说明。');
 check(title.length<=320&&loc.length<=2100&&body.length<=12000,'题名最多 320 字，定位最多 2100 字，摘录最多 12000 字。请先精简。');
 const row={origin:'参照',kind:'待核旁证',title,loc:site(id).short+' · '+loc,text:body,url};
 return KnowledgeAid.validate(row)
}
g.ExternalSources=Object.freeze({sites,site,original,request,lookup,permalink,readPage,passages,reference,mdzBook,volume});
})(globalThis);

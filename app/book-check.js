// 只读核对当前书。页码从 1 起，所有选择均由读者回原页决定。
(()=>{
'use strict';
const clean=v=>typeof v==='string'?v.trim():'';
const valid=(s,n=90)=>s&&s.length<=n&&!/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(s);
const seq=a=>Array.isArray(a)?a:[];
const kinds=['人名','地名','术语'];
const fold=s=>s.replace(/\s+/g,' ').trim();
const shown=(a,empty='无')=>a.length?a.join('、'):empty;
const loc=a=>shown(a.map(p=>'PDF '+p));
const words=/[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Arabic}\p{M}\p{Nd}\u200c]+/gu;
const word=/^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Arabic}\p{M}\p{Nd}\u200c]+$/u;
const letter=c=>!!c&&word.test(c);
// 跳转时优先选中完整词。单字修订和断行片段允许落在词中。
function locate(text,term){
 if(!term)return -1;
 const initial=text.indexOf(term);
 for(let at=initial;at>=0;at=text.indexOf(term,at+1)){
  if(!(letter(term[0])&&letter(text[at-1]))&&!(letter(term.at(-1))&&letter(text[at+term.length])))return at;
 }
 return initial;
}
const neg=/(?:^|[^\p{L}\p{M}])((?:nicht|nichts|nie|niemals|kein(?:e|en|em|er|es)?|ohne|not|never|neither|without|none|no(?!\s*[.°º\d])|[a-z]+n['’]t|pas|jamais|non|senza|nunca|não|sem|geen|niet|ikke|ingen|nie|bez|не|нет|никогда|без|δεν|μη|οὐ|οὐκ|οὐχ|لا|لم|لن|ليس|نه|نیست|بدون|아니|없는))(?![\p{L}\p{M}])/iu;
const cnNeg=/不|未|无|無|没|沒|非|否|勿|莫|别|別|毋|休想|从[来來]?[未不]|拒|禁|免|缺|难|難|乏|[并並]无|尚待|脱离|停止|[严嚴]禁|禁止|仅|僅/;
const hasCn=s=>/\p{Script=Han}/u.test(s);
const notes=s=>s.replace(/〔(?:上接|下接|接上|续下|上承|下转|拟补)[^〕]{0,90}〕|\[\d{1,3}\]/gu,' ')
 .replace(/^(?:\s*\d{1,3}[ \t]*\r?\n)|(?:\n[ \t]*\d{1,3}\s*)$/g,'');
function negative(s){
 const t=s.replace(/\b(?:not only|nicht nur|non solo)\b/giu,'');
 return t.match(neg)?.[1]||t.match(/ません|なかった|ない[。！？]|않았다|없다/)?.[0]||'';
}
function hanNumber(v){
 const digits='零一二三四五六七八九',scale={十:10,百:100,千:1000,万:10000,萬:10000};
 v=v.replace(/〇/g,'零').replace(/兩|两/g,'二');
 if(!/[十百千万萬]/.test(v))return [...v].map(c=>digits.indexOf(c)).join('');
 let k=0,n=0;
 for(const c of v){
  if(!scale[c])k=digits.indexOf(c);
  else{if(scale[c]===10000)n=(n+k||1)*10000;else n+=(k||1)*scale[c];k=0}
 }
 return String(n+k);
}
const monthWords=['january januar','february februar','march märz maerz','april','may mai','june juni','july juli','august','september','october oktober','november','december dezember'];
function numbers(s,chinese){
 const vals=new Map();
 const str=s.replace(/[٠-٩۰-۹]/gu,c=>String(c.charCodeAt(0)-(c<'۰'?1632:1776))).replace(/٫/gu,'.').replace(/٬/gu,',').replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248))
  .replace(/(?<!\d)(?:\d{1,2}\.\d{1,2}\.\d{4}|\d{4}\.\d{1,2}\.\d{1,2})(?!\d)/g,t=>t.replace(/\./g,' '));
 for(const m of str.matchAll(/\d+(?:[.,]\d+)*/g)){
  const raw=m[0],key=raw.replace(/[,.](?=\d{3}(?:[.,]|$))/g,'').replace(',','.');
  vals.set(key.replace(/^0+(?=\d)/,''),s.slice(m.index,m.index+raw.length));
 }
 if(chinese)for(const m of str.matchAll(/[〇零一二三四五六七八九两兩十百千万萬]{1,12}/g)){
  if(m[0].length>1||/[年月日时時分人件公里页頁章次个名封座份条卷]/.test(str[m.index+m[0].length]||''))vals.set(hanNumber(m[0]),m[0]);
 }
 // 只把英、德文的月名和相邻的日数一起比较。
 if(!chinese)for(const m of str.matchAll(/[\p{L}]+/gu)){
  if(!/(?:^|\D)\d{1,2}\.?\s+$/.test(str.slice(Math.max(0,m.index-6),m.index))&&!/^\s+\d{1,2}\b/.test(str.slice(m.index+m[0].length,m.index+m[0].length+6)))continue;
  const month=monthWords.findIndex(a=>a.split(' ').includes(m[0].toLowerCase()));
  if(month>=0)vals.set(String(month+1),m[0]);
 }
 return vals;
}
// 西文只匹配完整词。中文或含空格、标点的输入按原样查找，不用读者输入拼正则。
function hitsFor(pages,keys){
 const lookup=new Map([...keys].map(k=>[k,[]]));
 const other=[...keys].filter(k=>!word.test(k));
 pages.forEach((s,i)=>{
  for(const m of s.matchAll(words)){
   const found=lookup.get(m[0]);if(found&&found.at(-1)!==i+1)found.push(i+1);
  }
  for(const k of other){
   let j=s.indexOf(k);
   while(j>=0){
    if(!(letter(k[0])&&letter(s[j-1]))&&!(letter(k.at(-1))&&letter(s[j+k.length]))){lookup.get(k).push(i+1);break}
    j=s.indexOf(k,j+1);
   }
  }
 });
 return lookup;
}
function inspect(state){
 const {book,translations,learned,terms,stale}=state;
 const pages=seq(book?.pages).map(p=>typeof p.text==='string'?p.text:'');
 const ok=p=>Number.isInteger(p)&&p>0&&p<=pages.length;
 const old=new Set(seq(stale).filter(ok)),tr=pages.map((_,i)=>notes(clean(translations?.[i])));
 const usable=pages.map((s,i)=>!!s.trim()&&!old.has(i+1)&&hasCn(tr[i]));
 const alerts=[],history=[],termsOut=[],keys=new Set(['Meyer','Meyen']);
 const group=new Map(),choices=new Map();
 for(const row of seq(learned)){
  const a=clean(row?.from),b=clean(row?.to),p=row?.page;
  if(!valid(a)||!valid(b)||a===b||!ok(p))continue;
  const pair=JSON.stringify([a,b]);
  if(!group.has(pair)){
   const v={from:a,to:b,origins:[]};group.set(pair,v);history.push(v);
   choices.set(a,(choices.get(a)||0)+1);keys.add(a);
  }
  const origins=group.get(pair).origins;
  if(!origins.includes(p))origins.push(p);
 }
 for(const row of seq(terms)){
  const from=clean(row?.from),to=clean(row?.to),kind=clean(row?.kind)||'术语';
  if(!valid(from)||!valid(to)||!valid(kind,10))continue;
  termsOut.push({from,to,kind});keys.add(from);
 }
 const hits=hitsFor(pages,keys);
 for(const v of history){
  v.origins.sort((a,b)=>a-b);v.conflict=choices.get(v.from)>1;
  v.single=[...v.from].length===1;
  v.targets=v.single?pages.flatMap((s,i)=>s.includes(v.from)?[i+1]:[]):hits.get(v.from);
 }
 const alert=(kind,msg,links)=>alerts.push({kind,msg,links});
 for(const t of termsOut){
  t.hits=hits.get(t.from);t.missing=t.hits.filter(p=>usable[p-1]&&!tr[p-1].includes(t.to));
  for(const p of t.missing)alert('译名',t.kind+'「'+t.from+'」的约定译名「'+t.to+'」未在本页译稿找到。请核对省称和上下文。',[[p,t.from]]);
 }
 const names=termsOut.filter(t=>t.kind==='人名'&&t.hits.length);
 const pairs=new Set();
 function compare(a,b,reason){
  const k=JSON.stringify([a,b].sort());
  if(a===b||pairs.has(k)||!hits.get(a).length||!hits.get(b).length)return;
  pairs.add(k);
  alert('人名',a+' 与 '+b+' '+reason+'，请分别核实人物身份。', [a,b].flatMap(v=>hits.get(v).map(p=>[p,v])));
 }
 for(let i=0;i<names.length;i++)for(const b of names.slice(i+1)){
  const a=names[i],x=a.from,y=b.from;
  if(a.to===b.to)compare(x,y,'用了同一译名「'+a.to+'」');
  else if(x.length>=4&&x.length===y.length&&[...x].filter((c,j)=>c!==y[j]).length===1)compare(x,y,'拼写相近');
 }
 compare('Meyer','Meyen','拼写相近');
 const linkedNeg=new Set();
 pages.forEach((s,i)=>{
  const p=i+1,next=pages[i+1]?.trim(),raw=notes(s).trim();
  if(old.has(p))alert('旧稿','转写有变化。请先核对中文草稿，本页暂不比较译名、数字和否定词。',[[p,'']]);
  if(next&&raw){
   const left=raw.match(/(\p{L}{2,}[-\u00ad‐‑])$/u)?.[1],right=next.match(/^\p{Ll}[\p{L}\p{M}]+/u)?.[0];
   const n=negative(next.slice(0,90));
   if(left&&right)alert('跨页断词','页末「'+left+'」与下页「'+right+'」可能相连。请看原图，保留原有断行。',[[p,left],[p+1,right]]);
   else if(n&&next.startsWith(n)&&!/[.?!:;。！？；：][」”’»]?$/u.test(raw)){
    linkedNeg.add(p+1);
    const end=raw.match(/(?:^|\s)(\S+(?:\s+\S+)?)$/u)?.[1]||raw;
    alert('跨页否定','下页以「'+n+'」起句，请连读两页，核对否定范围。',[[p,[...end].slice(-40).join('')],[p+1,n]]);
   }
  }
  if(!usable[i]||!raw)return;
  const zh=tr[i],src=numbers(raw,false),dst=numbers(zh,true);
  for(const year of [true,false]){
   const diff=(m,n)=>[...m].filter(([k,v])=>/^[12]\d{3}$/.test(k)===year&&!n.has(k)&&(!year&&m===dst?/\d|[０-９]/.test(v):true)).map(x=>x[1]);
   const a=diff(src,dst),b=diff(dst,src);
   if(!a.length&&!b.length)continue;
   if(!year&&!a.length&&!src.size)continue;
   const preview=x=>shown(x.slice(0,8))+(x.length>8?'等 '+x.length+' 项':'');
   alert(year?'年份':'数字','未配对的'+(year?'四位数':'数字')+'　转写 '+preview(a)+'　译稿 '+preview(b)+'。请核对数值、页码或写法。',[[p,a[0]||'']]);
  }
  const n=negative(raw);
  if(n&&!cnNeg.test(zh)&&!linkedNeg.has(p))
   alert('否定词','转写有「'+n+'」，译稿未见常见否定词。请核对句意和可能的意译。',[[p,n]]);
 });
 alerts.sort((a,b)=>a.links[0][0]-b.links[0][0]);
 return {alerts,history,terms:termsOut,compared:usable.filter(Boolean).length,total:pages.length};
}
const caveat='仅作核对提示，未改动转写或译稿。译名按原文拼写和页内译文查找。只比较有效中文译稿，不查概述。';
function report(state,result){
 const b=state.book||{},r=result;
 const out=['全书校读检查　'+fold(clean(b.title)),'版本　'+fold([b.key,b.edition].filter(Boolean).join('　')),b.sha256?'PDF SHA-256　'+b.sha256:'',
 '共 '+r.total+' 页，比较中文译稿 '+r.compared+' 页。以下均为 PDF 页码。',caveat,
 '数字不核次数，四位数可能是年份。否定词只作词面检查，译文省略、意译或换页可能造成误报。','',
 '一　核对提醒（'+r.alerts.length+'）'];
 for(const a of r.alerts)out.push(a.kind+'　'+a.msg+'　'+a.links.map(([p,t])=>'PDF '+p+(t?'「'+fold(t)+'」':'')).join('、'));
 out.push('','二　本书改字记录（'+r.history.length+'）');
 for(const a of r.history)out.push(a.from+' → '+a.to+(a.conflict?'（另有改法）':'')+'　改于 '+loc(a.origins)+'　仍有原词 '+loc(a.targets));
 out.push('','三　本书译名表（'+r.terms.length+'）');
 for(const t of r.terms)out.push(t.kind+'　'+t.from+' → '+t.to+'　原词 '+loc(t.hits)+'　译名待核 '+loc(t.missing));
 return out.join('\r\n');
}

function mount(host,api){
 const node=(tag,text='',cls='')=>{
  const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;
 };
 const btn=(text,fn,cls='')=>{
  const b=node('button',text,cls);b.type='button';b.onclick=fn;return b;
 };
 const outer=host.tagName==='DETAILS'?host:node('details');
 if(outer!==host)host.replaceChildren(outer);
 outer.classList.add('bc-panel');
 const head=node('summary'),summary=node('span','','bc-meta');
 head.append(node('strong','全书检查'),summary);
 const panel=node('div','','bc-body'),bar=node('div','','bc-bar'),tabs=node('div','','bc-tabs');
 const note=node('p','','bc-note'),list=node('div','','bc-list'),pager=node('div','','bc-bar bc-pager');
 const status=node('div','','bc-status');status.setAttribute('role','status');
 const only=btn('只看本页',()=>{local=!local;draw(true)},'bc-scope');
 const exp=btn('导出报告',()=>{
  const state=api.get(),r=inspect(state),data='\ufeff'+report(state,r);
  const a=node('a');a.download=(clean(state.book?.key).replace(/[^\w-]/g,'').slice(0,32)||'Florian')+'.book-check.txt';
  const uri=URL.createObjectURL(new Blob([data],{type:'text/plain;charset=utf-8'}));a.href=uri;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(uri),30000);
  status.textContent='已生成全书报告，含本书词表和页码。';
 },'bc-export');
 exp.title='导出本书全部提醒、改字记录和译名表';
 const form=node('form','','bc-form');
 const kind=node('select'),from=node('input'),to=node('input');
 for(const k of kinds)kind.append(node('option',k));
 for(const [control,title,cls] of [[kind,'类别','kind'],[from,'原文词形','from'],[to,'约定译名','to']]){
  const label=node('label',title);label.append(control);form.append(label);control.className='bc-'+cls;
  control.setAttribute('aria-label',title);if(control!==kind){control.maxLength=90;control.autocomplete='off'}
 }
 const add=node('button','添加译名','bc-add');add.type='submit';form.append(add);
 const labels={alerts:'核对提醒',history:'改字记录',terms:'译名表'};
 const navigation={};
 let mode='alerts',local=false,current=0,identity=null,result=null,index=1,rawTerms=[];
 const size=12;
 for(const key of Object.keys(labels)){
  const b=btn(labels[key],()=>{mode=key;status.textContent='';draw(true)},'bc-'+key);
  tabs.append(b);navigation[key]=b;
 }
 const tools=node('div','','bc-actions');tools.append(only,exp);bar.append(tabs,tools);
 panel.append(bar,note,form,status,list,pager);
 outer.replaceChildren(head,panel);
 function commit(next){
  try{api.setTerms(next.map(({from,to,kind})=>({from,to,kind})));refresh();return true}
  catch(err){status.textContent='更新未完成。'+err.message;return false}
 }
 form.onsubmit=e=>{
  e.preventDefault();
  const a=clean(from.value),b=clean(to.value),k=kind.value;
  if(!valid(a)||!valid(b)){status.textContent='请填写原文和译名，各 1 至 90 个字符。';(!valid(a)?from:to).focus();return}
  if(rawTerms.length>=200){status.textContent='本书已有 200 条，请先移除不用的词。';return}
  if(rawTerms.some(v=>v.from===a&&v.kind===k)){status.textContent='这一类别已登记该词。要换译名，请先移除原条目。';return}
  if(commit([...rawTerms,{from:a,to:b,kind:k}])){
   from.value='';to.value='';status.textContent='已添加「'+a+' → '+b+'」。';
   local=false;current=Math.max(0,Math.ceil(rawTerms.length/size)-1);draw();from.focus();
  }
 };
 function jump(p,term,label=''){
  const b=btn(label||'PDF '+p,()=>api.jump(p,term),'bc-jump');
  b.dataset.page=p;
  if(p===index)b.setAttribute('aria-current','page');
  b.setAttribute('aria-label','定位到 PDF 第 '+p+' 页'+(term?'「'+term+'」':''));
  return b;
 }
 function group(parent,title,links,showTerm=false){
  const box=node('div','','bc-links');
  if(title)box.append(node('span',title));
  if(!links.length)box.append(node('span','未见'));
  for(const [p,t] of links)box.append(jump(p,t,showTerm?t+' · '+p:''));
  parent.append(box);
 }
 // 按 Unicode 字符找共同前后缀，保留原文，不做大小写或长 s 转换。
 function difference(v){
  const a=[...v.from],b=[...v.to];
  let left=0,right=0;
  while(left<a.length&&a[left]===b[left])left++;
  while(right<Math.min(a.length,b.length)-left&&a.at(-right-1)===b.at(-right-1))right++;
  const fragment=arr=>{
   const w=node('span'),end=arr.length-right;
   w.append(arr.slice(0,left).join(''),node('mark',arr.slice(left,end).join('')),arr.slice(end).join(''));
   return w;
  };
  const text=node('strong','','bc-pair');text.append(fragment(a),' → ',fragment(b));
  return text;
 }
 function row(v){
  const a=node('div','','bc-record');
  if(mode==='alerts'){
   if(v.kind==='旧稿')a.classList.add('bc-stale');
   const text=node('div','','bc-desc');text.append(node('b',v.kind),node('span',v.msg));
   a.append(text);group(a,'',v.links,v.kind==='人名');
  }else{
   a.classList.add('bc-ref');
   const line=node('div','','bc-desc');
   line.append(node('b',v.kind||'改字'),mode==='history'?difference(v):node('strong',v.from+' → '+v.to));
   a.append(line);
   if(mode==='history'){
    if(v.conflict)line.append(node('em','另有改法'));
    group(a,'曾改于',v.origins.map(p=>[p,v.to]));
    group(a,(v.single?'仍有单字「':'仍有「')+v.from+'」',v.targets.map(p=>[p,v.from]));
   }else{
    const remove=btn('移除',()=>{
     const idx=rawTerms.findIndex(t=>t.from===v.from&&t.kind===v.kind&&t.to===v.to);
     if(idx>=0&&commit(rawTerms.filter((_,i)=>i!==idx)))status.textContent='已移除「'+v.from+'」，译稿未变。';
    },'bc-remove');
    remove.setAttribute('aria-label','移除译名「'+v.from+'」');line.append(remove);
    group(a,'原词见',v.hits.map(p=>[p,v.from]));
    if(v.missing.length)group(a,'译名待核',v.missing.map(p=>[p,v.from]));
   }
  }
  return a;
 }
 function draw(reset=false){
  if(!result)return;
  const filtered={
   alerts:local?result.alerts.filter(x=>x.links.some(([p])=>p===index)):result.alerts,
   history:local?result.history.filter(x=>x.origins.includes(index)||x.targets.includes(index)):result.history,
   terms:local?result.terms.filter(x=>x.hits.includes(index)):result.terms
  };
  for(const key of Object.keys(labels)){
   navigation[key].textContent=labels[key]+' '+filtered[key].length;
   navigation[key].setAttribute('aria-pressed',String(mode===key));
  }
  only.textContent=local?'查看全书':'只看本页';only.setAttribute('aria-pressed',String(local));
  exp.textContent=local?'导出全书报告':'导出报告';
  note.textContent=(local?'仅看 PDF '+index+'。 ':'')+({
   alerts:'全书 '+result.total+' 页，已比较 '+result.compared+' 页中文译稿。只作提醒，点击页码回看。概述不参与比对。',
   history:'同一改法合并展示，标出改动部分。单字也查词内，其他西文按完整词匹配。请逐处判断。',
   terms:'按原文拼写区分大小写。译名只核对同页中文草稿，近似人名分别保留。每本限 200 条。'
  })[mode];
  form.hidden=mode!=='terms';
  const data=filtered[mode],max=Math.max(1,Math.ceil(data.length/size));
  current=reset?0:Math.min(max-1,Math.max(current,0));
  const top=reset?0:list.scrollTop;list.replaceChildren();
  for(const v of data.slice(current*size,(current+1)*size))list.append(row(v));
  if(!data.length)list.append(node('p',local?'本页暂无相关记录。':({
   alerts:result.compared?'未发现上述疑点，仍须核对原件。':'暂无跨页疑点。填写中文译稿后可比较数字和否定词。',
   terms:'在上方登记原文和约定译名，即可查看出现页。',
   history:'暂无改字记录。逐词改字后可在这里查找同书其他用例。'
  })[mode],'bc-empty'));
  list.scrollTop=top;pager.replaceChildren();pager.hidden=max===1;
  if(max>1){
   const prev=btn('上一组',()=>{current--;list.scrollTop=0;draw()});
   const next=btn('下一组',()=>{current++;list.scrollTop=0;draw()});
   prev.disabled=!current;next.disabled=current===max-1;
   pager.append(prev,node('span',(current+1)+' / '+max),next);
  }
 }
 function refresh(){
  const state=api.get(),book=state?.book;
  if(!book?.pages){outer.hidden=true;return}
  outer.hidden=false;
  const id=JSON.stringify([book.key,book.sha256,book.title]);
  if(id!==identity){
   identity=id;local=false;mode='alerts';current=0;form.reset();status.textContent='';result=null;
   list.replaceChildren();list.scrollTop=0;
  }
  const oldIndex=index;index=state.index+1;
  rawTerms=seq(state.terms);
  summary.textContent='改字 '+seq(state.learned).length+' 次　译名 '+rawTerms.length+' 条';
  if(!outer.open)return;
  result=inspect(state);draw(local&&oldIndex!==index);
 }
 outer.ontoggle=()=>{if(outer.open)refresh()};refresh();
 return {refresh};
}
window.BookCheck=Object.freeze({mount,inspect,report,locate});
})();

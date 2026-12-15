// Search runs locally. Optional model comparison goes through assist.js preview.
// Index rows are [record id, GND, heading, dates, occupations, variants].
(function(){
'use strict';
const checksum='505feb338f2ba625e5962961c876e253df33daece1876dfcaba509ced67b38f0';
// Public authority data absent from the 2024 dump. Keep additions and their provenance separate.
const additions=[['gnd136929834','136929834','Meyen, Eduard','1812 bis 1870',['Redakteur','Publizist','Schriftsteller'],['Meyen, E.']]];
const origin=row=>additions.includes(row)?'官网补录 2026-12-15':'2024-02-15';
const searchURL=q=>'https://www.deutsche-biographie.de/search?name='+encodeURIComponent(q.trim());
const clean=s=>s.replace(/〔缺〕|□|？/g,'?').replace(/[〔〕\[\]]/g,'').replace(/[’'][sſ]\b/g,'').trim();
function fold(s){
 return s.toLowerCase().normalize('NFKC').replace(/ß/g,'ss').replace(/ä/g,'ae').replace(/ö/g,'oe')
  .replace(/ü/g,'ue').normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}?]/gu,'');
}
const tokens=s=>(s.match(/[\p{L}?]+/gu)||[]).map(fold).filter(w=>!/^(prof|dr|von|zum|zu|der|van|herr|frau|freiherr|und|graf|des)$/.test(w));
function parse(q){
 const s=clean(q).replace(/\([^)]*\)/g,'').replace(/,\s*$/,'');
 const g=s.match(/^(?:GND\s*[:#]?\s*)?(\d{5,12}[-\dX]*)$/i);
 if(g)return {gnd:g[1].toUpperCase()};
 const at=s.indexOf(',');
 if(at>0)return {key:fold(s.slice(0,at)),first:tokens(s.slice(at+1))};
 const t=tokens(s);return {key:t.pop()||'',first:t};
}
function build(data){
 const families=new Map(),gnd=new Map();
 function put(map,k,v){if(!map.has(k))map.set(k,[]);map.get(k).push(v)}
 function index(row){
  if(row[1])put(gnd,row[1],row);
  for(const name of [row[2],...row[5]]){
   const key=fold(name.split(',')[0].replace(/\([^)]*\)/g,''));
   if(key.length>=2)put(families,key,[row,name]);
  }
 }
 for(const row of data)index(row);
 for(const row of additions)if(!gnd.has(row[1]))index(row);
 return {families,gnd};
}
// Bounded edit distance for OCR errors. The question mark consumes one normalized letter.
function distance(a,b,limit){
 if(a===b)return 0;
 const m=a.length,n=b.length;
 if(Math.abs(m-n)>limit)return limit+1;
 if(!limit)return m===n&&[...a].every((c,i)=>c==='?'||c===b[i])?0:1;
 let two,prev=Array.from({length:n+1},(_,j)=>j);
 for(let i=1;i<=m;i++){
  const now=[i];let best=i;
  for(let j=1;j<=n;j++){
   const same=a[i-1]==='?'||a[i-1]===b[j-1];
   let v=Math.min(prev[j]+1,now[j-1]+1,prev[j-1]+(same?0:1));
   if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])v=Math.min(v,two[j-2]+1);
   now[j]=v;best=Math.min(v,best)
  }
  if(best>limit)return limit+1;
  two=prev;prev=now;
 }
 return prev[n];
}
function given(first,name){
 if(!first.length)return 0;
 const at=name.indexOf(',');
 if(at<0)return 0;
 const names=tokens(name.slice(at+1).replace(/\([^)]*\)/g,''));
 if(!names.length)return 0;
 const matches=(a,b)=>b&&(a.length<=2?b.startsWith(a):distance(a,b,0)===0);
 if(first.every((v,i)=>matches(v,names[i])))return 2;
 if(first.length===1&&names.some(n=>matches(first[0],n)))return 1;
 return -1
}
function search(db,query,year='',context=''){
 const {key,first,gnd}=parse(query);
 if(year&&!/^[1-9]\d{2,3}$/.test(year))throw Error('年份请填 3 至 4 位数字，无法确认可留空。');
 const seen=new Map(),ctx=fold(context);
 function add(row,name,d){
  const [id,,heading,dates,jobs]=row,why=[],warn=[];
  let group=0;
  let rank=0;
  if(gnd)why.push('编号一致');
  else{
   if(name!==heading){why.push('异名 '+name);rank-=1}
   why.push(d?'近似拼写，姓氏相差 '+d+' 处':key.includes('?')?'姓氏符合缺字位置':'姓氏按检索拼写相符');
   rank-=d*18;
   const g=given(first,name);
   group=(!d&&(g>0||!first.length))?0:(!d||g>0)?1:2;
   rank+=g===2?27:g===1?16:g===-1?-31:0;
   if(g>0)why.push(g===1?'其他名字相符':'名字或缩写相符');
   if(g===-1)warn.push('名字或缩写不符');
  }
  const range=dates.match(/^(\d{3,4}) bis (\d{3,4})$/);
  if(year&&range&&Number(range[1])>Number(year)){
   rank-=36;warn.push('出生晚于 '+year+' 年，请核对年代');
  }
  const job=jobs.find(j=>fold(j).length>=5&&ctx.includes(fold(j)));
  if(job){why.push('附近有职业字样 '+job);rank+=8}
  if(!seen.has(id)||seen.get(id).rank<rank)seen.set(id,{row,name,why,warn,rank,group})
 }
 if(gnd){for(const r of db.gnd.get(gnd)||[])add(r,r[2],0)}
 else{
  const letters=key.replace(/\?/g,'').length;
  if(letters<2||(key.includes('?')&&letters<3)||key.length>55)throw Error('请输入姓氏或 GND 编号。含 ? 时请保留至少三个可读字母。');
  const max=key.includes('?')||key.length<4?0:key.length<7?1:2;
  const mask=key.includes('?'),compact=v=>v.replace(/([aou])e/g,'$1').replace(/ss/g,'s');
  const short=mask?compact(key):'';
  for(const [family,entries] of db.families){
   if(!mask&&Math.abs(family.length-key.length)>max)continue;
   let d=distance(key,family,max);
   if(mask&&d>max)d=distance(short,compact(family),0);
   if(d<=max)for(const [r,name] of entries)add(r,name,d)
  }
 }
 return Array.from(seen.values()).sort((a,b)=>a.group-b.group||b.rank-a.rank||a.row[2].localeCompare(b.row[2],'de')||a.row[0].localeCompare(b.row[0]));
}
// Names in print often start with initials. Require a known given name for bare pairs.
// These suggestions are navigation aids, not an exhaustive named-entity extraction.
function scan(db,src){
 const word=/(?:〔)?(?:\p{Lu}[\p{L}?'’□\-]*|[?□][\p{L}?□]+)(?:〕)?\.?/gu;
 const words=Array.from(src.matchAll(word)),out=[],seen=new Set();
 for(let i=0;i<words.length;i++){
  const m=words[i],key=fold(clean(m[0]));
  if(key.length<3||/^(prof|herr|frau|von|das|die|der|des|dem|den|ein|eine|und|zur|zum|uber|ueber|aus|mit|band|theil|thl|heft|nur|auch|aufl|leipzig|berlin|wien)$/.test(key))continue;
  const entries=db.families.get(key);
  let j=i;
  while(j>0&&i-j<4&&/^[ \t]*(?:\n[ \t]*)?(?:(?:v\.|von|zu)\s+)?$/u.test(src.slice(words[j-1].index+words[j-1][0].length,words[j].index))){
   const before=words[j-1][0];
   if(/^(Bd\.|Nr\.|St\.|An|Aus|Am|Zu|Der|Die|Das|Eine?)$/.test(before))break;
   if(/^(Prof|Dr)\.$/u.test(before)){if(j===i)j--;break}
   if(/^\p{Lu}\p{Ll}?\.$/u.test(before)){j--;continue}
   if(entries&&entries.some(([,name])=>given([fold(before)],name)>0))j--;
   break;
  }
  if(j===i&&!m[0].startsWith('〔'))continue;
  const a=words[j].index,b=m.index+m[0].replace(/\.$/,'').length,fragment=src.slice(a,b);
  if(fragment.length<=90&&!seen.has(fragment)){out.push({a,b,fragment});seen.add(fragment)}
 }
 return out;
}
function url(row){
 const ref=row[1]?'gnd'+row[1]:row[0];
 if(!/^(gnd[0-9X-]+|sfz[A-Za-z]?[0-9-]+)$/.test(ref))throw Error('编号无效');
 return 'https://www.deutsche-biographie.de/'+ref+'.html'
}
if(typeof module!=='undefined'&&module.exports){module.exports={build,search,scan,checksum,parse,distance,url,searchURL,origin};return}
function anchorLink(title,href){
 const a=el('a',title+' ↗');a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a
}
// Only link the authority identifiers generated by this tool. Other notes stay literal.
function references(value){
 if(!value.startsWith('〔人名旁证'))return [];
 const links=[];
 const db=value.match(/ · Deutsche Biographie (?:2024-02-15|官网补录 2026-12-15) (https:\/\/www\.deutsche-biographie\.de\/(?:gnd[0-9X-]+|sfz[A-Za-z]?[0-9-]+)\.html)(?= · |$)/);
 const record=value.match(/ · GND (https:\/\/lobid\.org\/gnd\/[0-9X-]+)(?= · |$)/);
 if(db)links.push(['德意志传记',db[1]]);
 if(record)links.push(['GND 书目与异名',record[1]]);
 return links
}
function noteHTML(value){
 let text=esc(value);
 for(const [title,href] of references(value))text=text.replace(href,()=>anchorLink(title,href).outerHTML);
 return text
}
let cached;
async function load(){
 if(cached)return cached;
 cached=(async()=>{
  if(!globalThis.DecompressionStream)throw Error('请使用新版桌面 Chrome 或 Edge。');
  const script=el('script');script.src='app/vendor/db-2024.js';
  try{
   await new Promise((ok,no)=>{script.onload=ok;script.onerror=()=>no(Error('未载入人名索引。请解压完整项目或去官网补查。'));document.head.append(script)});
   const packed=window.FlorianBioData;
   if(!packed||packed.length>5000000)throw Error('人名索引缺失或格式不符。');
   const stream=new Blob([bytes(packed)]).stream().pipeThrough(new DecompressionStream('gzip'));
   const raw=await new Response(stream).arrayBuffer();
   if(await digest(raw)!==checksum)throw Error('本机人名索引校验不符。请重新下载完整项目。');
   return build(JSON.parse(new TextDecoder().decode(raw)));
  }finally{script.remove();delete window.FlorianBioData}
 })().catch(e=>{cached=null;throw e});
 return cached
}
function bind($,page){
 const t=$('text'),panel=$('bio'),input=$('name'),year=$('year'),source=$('nameSource'),
  list=$('nameList'),results=$('nameResults'),state=$('nameState'),model=$('matchNames');
 let epoch=0,anchor=null;
 function status(msg,bad=false){state.textContent=msg;state.classList.toggle('error',bad)}
 function clear(){
  epoch++;results.replaceChildren();$('nameMore').replaceChildren();model.hidden=true;model.onclick=null;
  const q=input.value.trim(),web=$('nameWeb');
  web.hidden=!q;
  if(q){
   const gnd=parse(q).gnd;
   web.href=gnd?url(['',gnd]):searchURL(q);
   web.textContent=gnd?'按编号查官网 ↗':'去官网搜「'+q+'」↗';
  }else web.removeAttribute('href');
  status('可用 ? 或〔缺〕代替一个不清楚的字母。查找不会更改转写。');
 }
 function reset(){
  $('bioSaved').open=false;
  input.value=year.value='';clear();list.replaceChildren();panel.hidden=true;$('lookup').setAttribute('aria-expanded','false');
  source.hidden=$('nameNoteBox').hidden=true;$('nameNote').value='';source.replaceChildren();anchor=null
 }
 function select(a,b){
  const src=t.value,fragment=src.slice(a,b);
  anchor={a,b,fragment,src,p:page(),context:src.slice(Math.max(0,a-110),Math.min(b+170,src.length))};
  $('nameNoteBox').hidden=false;$('nameNote').value='';
  source.hidden=false;source.replaceChildren(document.createTextNode('本页转写　'+src.slice(Math.max(0,a-23),a)),el('mark',fragment),document.createTextNode(src.slice(b,b+67)));
  const before=src.slice(Math.max(0,a-17),a).replace(/〔$/,'');
  const prefix=/^(?:〔)?\p{Lu}[\p{L}□?]+(?:〕)?$/u.test(fragment)?before.match(/(?:\p{Lu}\p{Ll}?\.[ \t]+){1,3}$/u)?.[0]:'';
  input.value=((prefix||'')+fragment).trim().slice(0,90)
 }
 function current(id){
  return id===epoch&&!panel.hidden&&(!anchor||(anchor.p===page()&&anchor.src===t.value&&anchor.src===page().text))
 }
 async function perform(action){
  clear();const id=epoch;
  try{
   status('正在核验本机索引…');
   const db=await load();
   if(current(id))action(db,id);
  }catch(e){if(current(id))status(e.message||'索引不可用，请重新下载或去官网补查。',true)}
 }
 function showNotes(){
  const p=page(),wrap=$('bioNotes'),notes=p.corrections||[];
  wrap.replaceChildren();
  notes.forEach((value,i)=>{
   if(!value.startsWith('〔人名旁证'))return;
   const line=el('article'),bar=el('div',null,'row spread');
   let copy=value;
   for(const [title,href] of references(value)){
    copy=copy.replace(' '+href,'');bar.append(anchorLink(title,href))
   }
   line.append(el('div',copy));
   const remove=el('button','移除此旁证');
   remove.onclick=()=>{
    if(p!==page()||p.corrections[i]!==value||!confirm('从本页校勘记录移除此条旁证？转写不变。'))return;
    p.corrections.splice(i,1);$('log').textContent=p.corrections.join('\n')||'暂无校勘记录。';
    showNotes();clear();window.changed?.()
   };
   bar.append(remove);line.append(bar);wrap.append(line)
  });
  $('bioSaved').hidden=!wrap.childElementCount;
  $('bioCount').textContent='本页人名旁证 · '+wrap.childElementCount+' 条待核'
 }
 function addRecord(r,query,button,id){
  if(!current(id)||!anchor)return;
  const {p,a,fragment}=anchor,row=r.row;
  const note='〔人名旁证 · 未核〕查找时第 '+(a+1)+' 字起「'+fragment+'」 查作「'+query+'」 · '+row[2]+
   (row[3]?'（'+row[3]+'）':'')+(row[1]?' GND '+row[1]:'')+' · '+row[0]+
   (r.warn.length?' · '+r.warn.join('，'):'')+' · Deutsche Biographie '+origin(row)+' '+url(row)+
   ($('nameNote').value.trim()?' · 核对者附记「'+$('nameNote').value.trim()+'」':'');
  if(!safe(note,700))return status('旁证文本过长或包含异常字符，请缩短选区。',true);
  const notes=p.corrections||[];
  if(!notes.includes(note)){
   if(notes.length>=1500)return status('已达本页校勘记录上限，请先导出。',true);
   p.corrections=notes.concat(note);$('log').textContent=p.corrections.join('\n');showNotes();window.changed?.();
  }
  button.textContent='已记为未核旁证';button.disabled=true;
  $('nameNote').value='';
  status('旁证留在本页校勘记录。可以并列其他读法。请保存项目。')
 }
 function showHits(db,id){
  const query=input.value.trim(),y=year.value.trim();
  const hits=search(db,query,y,anchor?.context);
  if(!hits.length)return status('此版未命中。试试只查姓、用 ? 标缺字，或去官网补查。未命中不能排除这个人。');
  const take=8,limit=Math.min(hits.filter(h=>h.group===hits[0].group).length,take);
  status('找到 '+hits.length+' 条候选'+(limit<hits.length?'，先看 '+limit+' 条':'')+'。请核对原页和著作。'+(!anchor?' 选中本页人名后可留旁证。':''));
  const cards=new Map();
  function draw(from,size){
   for(const r of hits.slice(from,from+size)){
    const [key,gnd,name,dates,jobs]=r.row,card=el('article'),head=el('div',null,'row spread');
    card.dataset.record=key;cards.set(key,card);
    const a=anchorLink('官网条目',url(r.row));
    head.append(el('b',name),a);card.append(head,el('div',(dates||'年代未列')+'　·　'+(jobs.join(' / ')||'职业未列')));
    card.append(el('div',r.why.join(' · '),'bioWhy'));
    if(r.warn.length)card.append(el('div',r.warn.join(' · '),'bioConflict'));
    const foot=el('div',null,'row spread');
    if(additions.includes(r.row))card.append(el('small',origin(r.row)+' · 单列于原索引之外'));
    foot.append(gnd?anchorLink('GND '+gnd,'https://explore.gnd.network/gnd/'+gnd):el('span',key,'bioCode'));
    if(anchor){
     const button=el('button','仅记旁证');button.onclick=()=>addRecord(r,query,button,id);foot.append(button)
    }
    card.append(foot);results.append(card)
   }
   if(from+size<hits.length){
    const next=from+size;
    const more=el('button','再看 '+Math.min(take,hits.length-next)+' 条候选（余 '+(hits.length-next)+' 条）','bioExtra');
    more.setAttribute('aria-controls',results.id);
    more.onclick=()=>{
     more.remove();draw(next,take);
     const first=cards.get(hits[next].row[0]);results.scrollTop=first.offsetTop;
     first.tabIndex=-1;first.focus({preventScroll:true});
     status('已列出 '+cards.size+' / '+hits.length+' 条候选。请核对原页和著作。')
    };
    $('nameMore').append(more)
   }
  }
  draw(0,limit);
  if(!anchor)return;
  model.hidden=false;model.textContent='按语境比对'+(hits.length>limit?'前 ':' ')+limit+' 条候选…';
  model.onclick=()=>{
   if(!current(id))return;
   const candidates=hits.slice(0,limit).map(({row,name})=>({id:row[0],name:row[2],matched:name,dates:row[3],jobs:row[4]}));
   askModel('person',{fragment:anchor.fragment,context:anchor.context,query,year:y,candidates},obj=>{
    failIf(!current(id),'转写或检索已变化，请重新查找。');
    for(const old of results.querySelectorAll('.bioClue'))old.remove();
    for(const m of obj.matches)cards.get(m.id).append(el('div','模型提示 · '+m.kind+'线索「'+m.quote+'」','bioClue'));
    status(obj.matches.length?'模型标出 '+obj.matches.length+' 条待核线索。引句取自当前转写，关联仍须核实。':'语境不足，保留全部候选。');
    if(obj.matches.length){
     results.scrollTop=cards.get(obj.matches[0].id).offsetTop;
     requestAnimationFrame(()=>{if(current(id))results.scrollIntoView({block:'nearest'})})
    }
   })
  }
 }
 $('lookup').onclick=()=>{
  reset();panel.hidden=false;$('lookup').setAttribute('aria-expanded','true');
  const a=t.selectionStart,b=t.selectionEnd;
  if(b>a&&b-a<=90&&t.value.slice(a,b).trim()){select(a,b);perform(showHits)}
  else if(b-a>90)status('请在转写中选中 90 字以内的姓名，或点“找本页人名”。',true);
  input.focus({preventScroll:true});panel.scrollIntoView({block:'nearest'})
 };
 $('bioClose').onclick=()=>{reset();$('lookup').focus()};
 t.addEventListener('dblclick',()=>{
  let {selectionStart:a,selectionEnd:b}=t;
  while(b>a&&/\s/.test(t.value[b-1]))b--;
  if(!/^\p{Script=Latin}[\p{Script=Latin}\p{M}'’-]{1,64}$/u.test(t.value.slice(a,b)))return;
  t.setSelectionRange(a,b);$('lookup').click()
 });
 $('searchName').onclick=()=>perform(showHits);
 for(const field of [input,year]){
  field.oninput=clear;
  field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();perform(showHits)}}
 }
 $('bioDemo').onclick=()=>{
  anchor=null;source.hidden=$('nameNoteBox').hidden=true;list.replaceChildren();input.value='Eduard Mörike';year.value='1839';perform(showHits)
 };
 $('scanNames').onclick=()=>perform((db)=>{
  list.replaceChildren();anchor=null;source.hidden=$('nameNoteBox').hidden=true;input.value='';clear();
  const names=scan(db,t.value);
  status(names.length?'找到 '+names.length+' 个可能的人名，点选可查。会漏掉单姓，也可能误认缩写。':'没有找到明显的人名组合，请选中疑名或手动查找。');
  for(const m of names){
   const chip=el('button',m.fragment);
   chip.onclick=()=>{
    for(const b of list.children)b.setAttribute('aria-pressed',String(chip===b));
    t.setSelectionRange(m.a,m.b);select(m.a,m.b);perform(showHits)
   };list.append(chip)
  }
 });
 return {reset,showNotes};
}
window.Biography={bind,noteHTML};
})();

(()=>{
'use strict';
const $=id=>document.getElementById('m2-'+id),S=ShelfSource;
const show=(msg='',err=false)=>{$('feedback').textContent=msg;$('feedback').classList.toggle('error',err);if(err)notify(msg,true)};
function guarded(f){return async e=>{try{await f(e)}catch(err){show('已停止。'+err.message,true)}}}
function setUpload(id,fn){$(id).onchange=guarded(async e=>{const files=Array.from(e.target.files);e.target.value='';if(files.length&&await fn(files)!==false)changed()})}

let pins=[],books=[],active=null,ix=0,pack=false,viewTicket=0,lastCoverage='',revision=0;
const aliases=new Map([['白榆渡','White Elm Ferry'],['石门','Stone Gate'],['南驿','South Post'],['桥','bridge'],['北队','North Column'],['北队哪天到白榆渡？','White Elm Ferry'],['桥能走马车吗？','bridge'],['北队有多少人？','headcount']]);
const word=()=>{const q=$('q').value.trim();return pack&&aliases.has(q)?aliases.get(q):q};
const scope=()=>books.filter(b=>!$('scope').value||b.key===$('scope').value);
// 撤回核对后，即使换了底本或重开项目也不能让原稿重新生效。
let suspended=new Set();
function observe(){
 if(pack)return;
 for(const b of books){
  if(S.segments(b))continue;
  for(const p of b.pages)if(Reader.shelfStale(b,p))suspended.add(S.id(b,p));
 }
}
const blocked=(b,p)=>!pack&&(suspended.has(S.id(b,p))||Reader.shelfStale(b,p));
const ok=(b,i)=>!!b?.pages[i]&&!blocked(b,b.pages[i]);
const current=()=>scope().find(b=>b.key===active);
function entries(){
 const list=[];
 for(const b of scope())for(const [i,p] of b.pages.entries())if(ok(b,i))list.push({b,i,item:pageItem(b,p)});
 return list;
}
function coverage(){
 observe();
 const hidden=[],notes=[];
 const tooLarge=!pack&&books.reduce((n,b)=>n+(originals.get(b.sha256)?.size||0),0)>=projectByteLimit;
 if(tooLarge)notes.push('书架原件已达 320 MiB，仍可本地检索和对读。当前书架无法整包保存，请保留原件和核对稿，按项目分开保存。');
 for(const b of scope()){
  const stale=b.pages.filter(p=>blocked(b,p));
  if(stale.length){
   hidden.push(...stale.map(p=>S.id(b,p)));
   notes.push(b.key+' 在 01 已变更或撤回核对，旧稿 '+stale.length+' 页暂停检索与导出。请重新核对后入架。');
  }
  if(b.selection)notes.push(b.key+' 收录 '+S.describe(b)+'。'+(S.segments(b)?'分段来自导入时的校译项目，修订后请重新导入。':'未入架页不参与查证。'));
 }
 $('coverage').hidden=!notes.length;$('coverage').textContent=notes.join('　');$('coverage').classList.toggle('error',tooLarge||!!hidden.length);
 return hidden.join('|');
}
function choose(bs,practice,held=[]){
 const keep=new Set(held);
 const retained=!practice&&suspended.size?new Set(books):null;
 if(retained)for(const b of bs)if(retained.has(b)){
  for(const p of b.pages){const id=S.id(b,p);if(suspended.has(id))keep.add(id)}
 }
 suspended=keep;
 pins=[];books=bs;pack=practice;const v=$('scope');v.replaceChildren();opt(v,'','全部资料');
 for(const b of books)opt(v,b.key,b.key+'　'+b.title);
 const mixed=bs.some(S.segments);
 $('library').textContent=(practice?'虚构样本':'已导入核对稿')+'　'+books.length+' 份资料，'+bs.reduce((n,b)=>n+b.pages.length,0)+(mixed?' 条':' 页');
 $('reset').hidden=practice;$('q').value=practice?'北队哪天到白榆渡？':'';
 $('examples').hidden=!practice;
 show();search()
}
function hidePage(){
 viewTicket++;$('facsimile').hidden=true;$('facsimile').replaceChildren();$('view').textContent='看原页';
}
function clearResults(){
 revision++;active=null;hidePage();$('quotes').hidden=$('context').hidden=true;
 for(const name of ['hits','quotes','evi','loc','adjacent','linked','trace','answer'])$(name).replaceChildren()
}
function highlight(node,text,match,short=false){
 const pos=match?.start,hit=pos!=null,end=hit?match.end:0;
 const a=short?Math.max(0,(pos||0)-60):0,b=short?Math.max(a+230,end):text.length;
 if(hit)node.replaceChildren((a?'…':'')+text.slice(a,pos),el('mark',text.slice(pos,end)),text.slice(end,b)+(b<text.length?'…':''));
 else node.textContent=text.slice(a,b)+(b<text.length?'…':'');
}
function neighbors(b,i,fn){
 if(S.segments(b))return;
 for(const dir of [-1,1]){
  const j=i+dir;
  if(ok(b,j)&&b.pages[j].pdf===b.pages[i].pdf+dir)fn(dir<0?'上页末尾':'下页开头',b.pages[j].text,dir)
 }
}
function links(b,i){
 const row=$('linked'),region=b.pages[i].region;
 row.replaceChildren();row.hidden=true;
 if(!region)return;
 if(region.parent==='outside')row.append(el('span','关联段在卷外','small'));
 for(const [j,p] of b.pages.entries()){
  if(!ok(b,j)||!p.region)continue;
  const parent=region.parent===p.region.uid;
  if(!parent&&p.region.parent!==region.uid)continue;
  const isNote=region.kind==='续注'||p.region.kind==='续注';
  const caution=isNote&&(Math.abs(b.pages[i].pdf-p.pdf)!==1||Edition.compareMarks(region.mark,p.region.mark)==='异号');
  const btn=el('button',(parent?'回到':'查看')+p.region.kind+' · PDF '+p.pdf+' '+p.region.mark+(caution?' · 请核页序与注号':''));
  btn.onclick=()=>selectRef(b.key,j);row.append(btn);
 }
 row.hidden=!row.childElementCount
}
function bridge(b,i){
 if(!S.segments(b)||!word())return null;
 for(const [a,c] of S.joins(b)){
  if((i!==a&&i!==c)||!ok(b,a)||!ok(b,c))continue;
  const match=SourceSearch.across(word(),$('match').value,b.pages[a].text,b.pages[c].text);
  if(match)return i===a?{other:c,focus:match[0],more:match[1]}:{other:a,focus:match[1],more:match[0]}
 }
 return null
}
function selectRef(key,n){
 const b=scope().find(b=>b.key===key);
 if(!ok(b,n))return;
 hidePage();active=key;ix=n;
 const item=pageItem(b,b.pages[n]);$('context').hidden=false;$('loc').textContent=ref(item);
 const joint=bridge(b,n);
 highlight($('evi'),item.text,joint?.focus||SourceSearch.query(word(),$('match').value)(item));links(b,n);
 $('trace').textContent='PDF 指纹前 12 位　'+b.sha256.slice(0,12);
 $('before').disabled=!ok(b,n-1);$('after').disabled=!ok(b,n+1);
 for(const [name,d] of [['before',-1],['after',1]]){
  const different=S.segments(b)?'段':b.selection?'已核页':'页';
  $(name).textContent=(d<0?'上一':'下一')+different;
 }
 $('getsource').hidden=$('view').hidden=!pack&&!originals.has(b.sha256);
 $('toMap').disabled=item.pdf>80||item.text.length>30000;
 $('toMap').title=$('toMap').disabled?'当前地图标点只支持前 80 页且每条不超过 3 万字':'';
 $('adjacent').replaceChildren();
 if(joint){
  const p=b.pages[joint.other],dest=el('button',(joint.other>n?'看续页':'看上页')+' · PDF '+p.pdf+' · 印页 '+p.printed);
  dest.onclick=()=>selectRef(b.key,joint.other);
  const desc=el('div',null,'quote');highlight(desc,p.text,joint.more,true);
  $('adjacent').append(el('div','跨页命中 · 以下片段另有出处，复制或加入对读时只取当前段。','meta'),dest,desc)
 }
 neighbors(b,n,(tag,txt,d)=>$('adjacent').append(el('div',tag,'meta'),el('div',d<0?txt.slice(-140):txt.slice(0,140),'quote')));
 document.querySelectorAll('#module2 .hit').forEach(v=>v.setAttribute('aria-pressed',String(v.dataset.id===item.id)))
}
$('view').onclick=guarded(async()=>{
 if(!$('facsimile').hidden){hidePage();return}
 const b=current(),i=ix;failIf(!ok(b,i),'请重新选择已核原文。');
 const p=b.pages[i],ticket=++viewTicket,host=$('facsimile');
 host.hidden=false;host.textContent='读取原页…';$('view').textContent='收起原页';
 let doc;
 try{
  const data=originals.has(b.sha256)?await originals.get(b.sha256).arrayBuffer():bytes(D.files[b.key]).buffer;
  doc=await Reader.pdfData(data);
  if(ticket!==viewTicket)return;
  const page=await doc.getPage(p.pdf),unit=page.getViewport({scale:1});
  const vp=page.getViewport({scale:2000/Math.max(unit.width,unit.height)}),c=el('canvas');
  c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);c.style.maxWidth='100%';c.style.height='auto';
  const g=c.getContext('2d');await page.render({canvasContext:g,viewport:vp}).promise;
  if(ticket!==viewTicket||!ok(b,i))return;
  if(p.region){
   const [x,y,w,h]=p.region.box;
   g.lineWidth=4;g.strokeStyle='#b24316';g.strokeRect(x*vp.width,y*vp.height,w*vp.width,h*vp.height);
  }
  host.replaceChildren(el('p','原 PDF 第 '+p.pdf+' 页'+(p.region?' · 红框为入架选段':''),'meta'),c);
 }catch(e){if(ticket===viewTicket){hidePage();throw e}}
 finally{if(doc)await doc.destroy()}
});
function renderPins(){
 if(!pins.length){$('cards').replaceChildren();$('pair').hidden=true;return}
 const map=new Map(entries().map(row=>[row.item.id,row]));
 pins=pins.filter(id=>map.has(id));$('cards').replaceChildren();$('pair').hidden=!pins.length;
 for(const id of pins){
  const {b,i,item}=map.get(id),box=el('article',null,'sourcepaper');
  box.append(el('b',ref(item)));const body=el('p',item.text,'quote');box.append(body);
  neighbors(b,i,(tag,text,d)=>{
   const tip=el('p',tag+'　'+(d<0?text.slice(-165):text.slice(0,165)),'small');
   if(d<0)body.before(tip);else body.after(tip)
  });
  const remove=el('button','移出对读');remove.onclick=()=>{pins=pins.filter(k=>k!==id);renderPins();changed()};box.append(remove);$('cards').append(box)
 }
 if(pins.length===1)$('cards').append(el('p','再选一处原文，点“加入对读”。两处记录有冲突时请保留各自的出处。','small'));
}
$('clear').onclick=()=>{pins=[];renderPins();changed()};
$('pin').onclick=guarded(()=>{
 const b=current();failIf(!ok(b,ix),'请先选一处已核原文。');
 const id=S.id(b,b.pages[ix]);
 failIf(pins.includes(id),'这一处已加入对读。');
 failIf(pins.length>=2,'请先移出一处。');
 pins.push(id);renderPins();changed();$('pair').scrollIntoView({block:'nearest'})
});
function search(){
 clearResults();lastCoverage=coverage();renderPins();
 const q=$('q').value.trim(),w=word();
 $('examples').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===q)));
 if(!w){$('answer').textContent='请输入原文字词、印页或完整页码编号。';return}
 const find=SourceSearch.query(w,$('match').value),hits=[];
 for(const row of entries()){const match=find(row.item);if(match)hits.push({...row,match})}
 for(const b of scope())for(const [i,j] of S.joins(b)){
  if(!ok(b,i)||!ok(b,j))continue;
  const match=SourceSearch.across(w,$('match').value,b.pages[i].text,b.pages[j].text);
  if(match)hits.push({item:pageItem(b,b.pages[i]),b,i,match:match[0],tail:{p:b.pages[j],match:match[1]}})
 }
 const label=w!==q?'样本词表将问题转换为 “'+w+'”。':'';
 $('answer').textContent=label+(hits.length?'找到 '+hits.length+' 处已核记录。高亮保留原字形与换行。':'当前范围没有命中。可试原拼法、印页或缩短词组，未命中不能排除原书提及。');
 for(const {item:r,b,i,match,tail} of hits){
  const v=el('button',null,'hit');v.dataset.id=r.id;v.type='button';
  v.append(el('span',r.id+'　'+(r.region?[r.region.kind,r.region.line,r.region.mark].filter(Boolean).join(' '):r.category)+'　印页 '+r.printed+(match.why?' · '+match.why:''),'meta'));
  const desc=el('span',null,'quote');highlight(desc,r.text,match,true);v.append(desc);
  if(tail){
   const more=el('span',null,'quote');highlight(more,tail.p.text,tail.match,true);
   v.append(el('span','续至 PDF '+tail.p.pdf+'　印页 '+tail.p.printed,'meta'),more)
  }
  v.onclick=()=>selectRef(b.key,i);$('hits').append(v)
 }
 if(hits.length)selectRef(hits[0].b.key,hits[0].i)
}
$('query').onsubmit=e=>{e.preventDefault();search()};$('scope').onchange=$('match').onchange=search;
$('q').oninput=()=>{clearResults();$('answer').textContent='按回车或点“查原文”更新结果。'};
$('examples').querySelectorAll('button').forEach(b=>b.onclick=()=>{$('q').value=b.textContent;search()});
$('before').onclick=()=>selectRef(active,ix-1);$('after').onclick=()=>selectRef(active,ix+1);
$('getsource').onclick=()=>original(current());
$('refcopy').onclick=guarded(()=>{failIf(!ok(current(),ix),'请重新选择已核原文。');return copy($('loc').textContent+'\n'+$('evi').textContent,$('refcopy'))});
$('reset').onclick=()=>{if(confirm('返回虚构示例将移除当前书架，是否继续？'))choose(D.books,true)};
setUpload('load',async files=>{
 const current=books,pdfs=new Map(),list=await readBooks(files,'checked-v1',pdfs);
 const next=pack?[]:books.slice();
 const byKey=new Map(next.map(b=>[b.key,b])),byHash=new Map(next.map(b=>[b.sha256,b]));
 for(const b of list){
  const old=byKey.get(b.key)||byHash.get(b.sha256);
  if(old){failIf(old.key!==b.key||old.sha256!==b.sha256,'该版本号或 PDF 已配对另一份资料。');failIf(JSON.stringify(old.pages)!==JSON.stringify(b.pages),'同一版本已有不同转写，请先分别保存项目。')}
  else {b.reading=await S.fingerprint(b);next.push(b)}
 }
 failIf(current!==books,'书架已变动，请重新选择。');
 for(const [hash,file] of pdfs)originals.set(hash,file);
 choose(next,false);show('已加入书架。请用原文词查询，或按问题找依据。')
});
$('pack').onclick=guarded(async()=>{
 const items=entries().map(v=>v.item),token=revision;
 failIf(!items.length,'范围内没有可导出的已核原文。');
 const hash=await seal(items);
 failIf(token!==revision||coverage()!==lastCoverage,'检索范围或原文已变，请重试。');
 saveJSON({kind:'evidence-v1',items,seal:hash},'evidence.json');show('已导出所选范围内 '+items.length+' 条已核原文。仅供自用，请留意分发权限。')
});
choose(D.books,true);

window.shelfAdd=(b,file)=>{
 checkBook(b,true,true);
 const next=pack?[]:books.slice(),index=next.findIndex(x=>x.key===b.key),old=next[index];
 failIf(old&&old.sha256!==b.sha256,'同一版本编号已用于另一份 PDF，请更换编号。');
 failIf(next.some(x=>x.key!==b.key&&x.sha256===b.sha256),'同一 PDF 已在书架使用其他编号。请另存当前项目，再在空书架导入。');
 if(old){
  if((old.reading!==b.reading||old.pages.some(p=>blocked(old,p)))&&!confirm('将以本次已核范围替换同一底本的书架快照。原有 '+S.describe(old)+'，本次 '+S.describe(b)+'。未核内容不保留在书架。要保留旧稿请取消并先另存项目。继续？'))return false;
  next[index]=b;
 }else next.push(b);
 if(file)originals.set(b.sha256,file);
 choose(next,false);$('q').value=S.id(b,b.pages[0]);search();
 show('已转入书架，共 '+S.describe(b)+'。保存完整项目可保留核对稿与原件。');return true
};
setUpload('edition',async files=>{
 failIf(files.length!==1||files[0].size>271*1024**2,'请选择一个以 PDF 为原件的 .fedit 项目。');
 const before=books;
 const {b,files:pdfs}=await Edition.unpack(files[0]);
 const {book,skipped}=S.fromEdition(b);
 book.reading=await S.fingerprint(book);
 await S.verify(book,pdfs[0]);
 failIf(books!==before,'书架已变动，请重新导入。');
 if(!confirm('将加入 '+S.describe(book)+'，跳过 '+skipped+' 段。仅提取已核原文和出处。保存工坊项目时会包含整份原 PDF，勿公开分发。继续？'))return false;
 return window.shelfAdd(book,pdfs[0])
});
$('toMap').onclick=guarded(()=>{
 const b=current();failIf(!ok(b,ix),'请先选一处已核原文。');
 const row=pageItem(b,b.pages[ix]),selection=window.getSelection()?.toString().trim();
 if(selection&&row.text.includes(selection))row.chosen=selection;
 window.pickEvidence(row);go(3)
});

window.Shelf={
 observe,
 refresh(){if(lastCoverage!==coverage()){search();show()}},
 snapshot:()=>clone({books,pack,pins,...(suspended.size?{suspended:[...suspended]}:{}),scope:$('scope').value,q:$('q').value,active,ix,...($('match').value!=='wrap'?{match:$('match').value}:{})}),
 prepare(d){
  failIf(!Array.isArray(d.books)||!d.books.length||typeof d.pack!=='boolean'||!Array.isArray(d.pins)||d.pins.length>2||d.pins.some(k=>typeof k!=='string')||typeof d.q!=='string'||d.q.length>160||!['wrap','exact','german','greek'].includes(d.match??'wrap'),'书架信息有误。');
  d.books.forEach(b=>checkBook(b,true,true));failIf(new Set(d.books.map(b=>b.key)).size!==d.books.length||new Set(d.books.map(b=>b.sha256)).size!==d.books.length||d.scope&&!d.books.some(b=>b.key===d.scope)||d.pack&&JSON.stringify(d.books)!==JSON.stringify(D.books),'书架版本不符。');
  if('suspended' in d){
   const ids=new Set(d.books.filter(b=>!S.segments(b)).flatMap(b=>b.pages.map(p=>S.id(b,p))));
   failIf(d.pack||!Array.isArray(d.suspended)||d.suspended.length>ids.size||d.suspended.some(k=>!ids.has(k))||new Set(d.suspended).size!==d.suspended.length,'暂停使用的核对稿编号无效。');
  }
  return ()=>{$('match').value=d.match??'wrap';choose(d.books,d.pack,d.suspended);$('scope').value=d.scope;$('q').value=d.q;pins=d.pins;search();if(d.active&&Number.isInteger(d.ix))selectRef(d.active,d.ix)}
 }
};
$('ai').onclick=guarded(()=>{
 const question=$('q').value.trim(),token=revision;
 failIf(!question,'请在检索框中填写一个问题。');
 const available=entries(),pages=available.map(v=>v.item);
 failIf(!pages.length,'范围内没有可用的已核原文。');
 const excerpts=SourceSearch.excerpts(pages,word(),$('match').value);
 const input={question,excerpts,pagesInScope:pages.length};
 askModel('evidence',input,res=>{
  failIf(token!==revision||lastCoverage!==coverage(),'检索范围或问题已变，请重新查询。');
  const rows=verifyQuotes(res,input);$('quotes').replaceChildren(el('b',rows.length?'模型选出的原句 · 语义与上下文请复核':'在送审节选中未找到可核对的原句。'));
  for(const row of rows){
   const {item,b,i}=available.find(v=>v.item.id===row.id),btn=el('button',ref(item)+'\n'+row.quote,'hit');
   btn.onclick=()=>{selectRef(b.key,i);$('context').scrollIntoView({block:'nearest'})};$('quotes').append(btn)
  }
  $('quotes').append(el('p','本次用了 '+excerpts.length+' / '+pages.length+' 条记录，每条最多 2800 字符，优先截取命中附近的原文。未检索部分不能据此排除。','small'));$('quotes').hidden=false
 })
});
})();

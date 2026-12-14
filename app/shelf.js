(()=>{
const $=id=>document.getElementById('m2-'+id);
const show=(msg='',err=false)=>{ $('feedback').textContent=msg; $('feedback').classList.toggle('error',err);if(err)notify(msg,true); };
function guarded(f){return async e=>{try{await f(e)}catch(err){show('已停止。'+err.message,true)}}}
function setUpload(id,fn){$(id).onchange=guarded(async e=>{const files=Array.from(e.target.files);e.target.value='';if(files.length){await fn(files);window.changed?.()}})}

let pins=[],books=[],active=0,ix=0,pack=false;
const normalized=s=>s.toLowerCase().replaceAll('ſ','s');
const aliases=new Map([['白榆渡','White Elm Ferry'],['石门','Stone Gate'],['南驿','South Post'],['桥','bridge'],['北队','North Column'],['北队哪天到白榆渡？','White Elm Ferry'],['桥能走马车吗？','bridge'],['北队有多少人？','headcount']]);
function allItems(bs){return bs.flatMap(b=>b.pages.map(p=>pageItem(b,p)))}
function choose(bs,practice){
 pins=[];books=bs;pack=practice;const v=$('scope');v.replaceChildren();opt(v,'','全部资料');
 for(const b of books)opt(v,b.key,b.key+'　'+b.title);
 $('library').textContent=(practice?'虚构样本':'已导入核对稿')+'　'+books.length+' 份资料，'+allItems(bs).length+' 页';
 $('reset').hidden=practice;$('q').value=practice?'北队哪天到白榆渡？':'';
 $('examples').hidden=!practice;
 show();search()
}
function selectRef(key,n){
 const b=books.find(b=>b.key===key);if(!b||!b.pages[n]) return;
 active=key;ix=n;
 const item=pageItem(b,b.pages[n]);$('context').hidden=false;$('loc').textContent=ref(item);
 $('evi').textContent=item.text;
 const query=$('q').value.trim(),match=pack&&aliases.has(query)?aliases.get(query):query;
 const start=normalized(item.text).indexOf(normalized(match));
 if(match&&start>=0)$('evi').replaceChildren(item.text.slice(0,start),el('mark',item.text.slice(start,start+match.length)),item.text.slice(start+match.length));
 $('trace').textContent='PDF 指纹前 12 位　'+b.sha256.slice(0,12);
 $('before').disabled=!n;$('after').disabled=n===b.pages.length-1;$('getsource').hidden=!pack&&!originals.has(b.sha256);
 $('adjacent').replaceChildren();
 const neighbors=[['上页末尾',n?b.pages[n-1].text.slice(-140):''],['下页开头',n+1<b.pages.length?b.pages[n+1].text.slice(0,140):'']];
 for(const [tag,txt] of neighbors)if(txt)$('adjacent').append(el('div',tag,'meta'),el('div',txt,'quote'));
 document.querySelectorAll('#module2 .hit').forEach(v=>v.setAttribute('aria-pressed',String(v.dataset.id===item.id)))
}
function renderPins(){
 pins=pins.filter(id=>(!$('scope').value||id.split('#')[0]===$('scope').value)&&allItems(books).some(r=>r.id===id));
 $('cards').replaceChildren();$('pair').hidden=!pins.length;
 for(const id of pins){
  const [key,p]=id.split('#'),book=books.find(b=>b.key===key),i=+p-1,box=el('article',null,'sourcepaper');
  box.append(el('b',ref(pageItem(book,book.pages[i]))));
  for(const n of [i-1,i,i+1])if(book.pages[n]){
    const text=book.pages[n].text;
    box.append(el('p',n===i?text:n<i?'上页末尾　'+text.slice(-165):'下页开头　'+text.slice(0,165),n===i?'quote':'small'))
  }
  const remove=el('button','移出对读');remove.onclick=()=>{pins=pins.filter(k=>k!==id);renderPins();changed()};box.append(remove);$('cards').append(box)
 }
 if(pins.length===1)$('cards').append(el('p','在上方再选一页，点“加入对读”。两处记录有冲突时请保留各自的出处。','small'));
}
$('clear').onclick=()=>{pins=[];renderPins();changed()};
$('pin').onclick=guarded(()=>{
 failIf(!active,'请先选一页。');
 const id=active+'#'+(ix+1);
 failIf(pins.includes(id),'这一页已加入对读。');
 failIf(pins.length>=2,'请先移出一页。');
 pins.push(id);renderPins();changed();$('pair').scrollIntoView({block:'nearest'})
});
function search(){
 renderPins();$('quotes').hidden=true;
 const q=$('q').value.trim(),w=pack&&aliases.has(q)?aliases.get(q):q;
 $('examples').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===q)));$('context').hidden=true;$('hits').replaceChildren();$('answer').textContent='';
 active=null;
 if(!w){$('answer').textContent='请输入原文中的连续字词或完整页码编号。';return}
 const bs=books.filter(b=>!$('scope').value||b.key===$('scope').value);
 const hit=allItems(bs).filter(r=>r.id===w||normalized(r.text).includes(normalized(w)));
 const label= w!==q?'样本词表将问题转换为 “'+w+'”。':'';
 $('answer').textContent=label+(hit.length?'找到 '+hit.length+' 页，按资料和页序列出。以下是原文摘录。':'当前范围没有字面命中。可用原文词、页码编号，或点“按问题找依据”。');
 for(const r of hit){
  const v=el('button',null,'hit');v.dataset.id=r.id;v.type='button';v.append(el('span',r.id+'　'+r.category+'　印页 '+r.printed,'meta'));
  const start=Math.max(0,normalized(r.text).indexOf(normalized(w))-60),end=start+230;
  v.append(el('span',(start?'…':'')+r.text.slice(start,end)+(end<r.text.length?'…':''),'quote'));
  const desc=v.lastElementChild,txt=desc.textContent,ix=normalized(txt).indexOf(normalized(w));
  if(ix>=0){desc.replaceChildren(txt.slice(0,ix),el('mark',txt.slice(ix,ix+w.length)),txt.slice(ix+w.length))}
  v.onclick=()=>{selectRef(r.id.split('#')[0],r.pdf-1);$('context').scrollIntoView({block:'nearest'})};
  $('hits').append(v)
 }
 if(hit.length)selectRef(hit[0].id.split('#')[0],hit[0].pdf-1)
}
$('query').onsubmit=e=>{e.preventDefault();search()};$('scope').onchange=search;
$('q').oninput=()=>{$('quotes').hidden=true; $('hits').replaceChildren();$('context').hidden=true;active=null;$('answer').textContent='按回车或点“查原文”更新结果。'};
$('examples').querySelectorAll('button').forEach(b=>b.onclick=()=>{$('q').value=b.textContent;search()});
$('before').onclick=()=>selectRef(active,ix-1);$('after').onclick=()=>selectRef(active,ix+1);
$('getsource').onclick=()=>original(books.find(v=>v.key===active));
$('refcopy').onclick=()=>copy($('loc').textContent+'\n'+$('evi').textContent,$('refcopy'));
$('reset').onclick=()=>{if(confirm('返回虚构示例将移除当前书架，是否继续？'))choose(D.books,true)};
setUpload('load',async files=>{
 const list=await readBooks(files,'checked-v1');
 const next=pack?[]:books.slice();
 for(const b of list){
  const old=next.find(x=>x.key===b.key||x.sha256===b.sha256);
  if(old){failIf(old.key!==b.key||old.sha256!==b.sha256,'该版本号或 PDF 已配对另一份资料。');failIf(JSON.stringify(old.pages)!==JSON.stringify(b.pages),'同一版本已有不同转写，请先分别保存项目。')}
  else next.push(b)
 }
 failIf(next.length>32,'书架一次最多 32 份资料。请分项目保存。');
 choose(next,false);show('已加入书架。请用原文词查询，或按问题找依据。')
});
$('pack').onclick=guarded(async()=>{
 const items=allItems(books.filter(b=>!$('scope').value||b.key===$('scope').value));
 saveJSON({kind:'evidence-v1',items,seal:await seal(items)},'evidence.json');show('已导出所选范围的全部 '+items.length+' 页。仅供自用，请留意原文的分发权限。')
});
choose(D.books,true)

window.shelfAdd=b=>{
 const next=pack?[]:books.slice();
 const ix=next.findIndex(x=>x.key===b.key);
 failIf(ix>=0&&next[ix].sha256!==b.sha256,'同一版本编号已用于另一份 PDF，请更换编号。');
 failIf(next.some(x=>x.key!==b.key&&x.sha256===b.sha256),'这份 PDF 已用另一个编号加入。');
 if(ix>=0)next[ix]=b;else next.push(b);
 failIf(next.length>32,'本次最多使用 32 份资料。请导出并分组。');
 choose(next,false);$('q').value=b.key+'#1';search();show('已转入本次书架。刷新前请在原文页导出核对稿，方便下次使用。')
};
$('toMap').onclick=guarded(()=>{
 failIf(!active,'请先选中一张有原文的页。');
 const row=pageItem(books.find(b=>b.key===active),books.find(b=>b.key===active).pages[ix]);
 const selection=window.getSelection()?.toString().trim();
 if(selection&&row.text.includes(selection))row.chosen=selection;
 window.pickEvidence(row);go(3)
});

window.Shelf={
 snapshot:()=>clone({books,pack,pins,scope:$('scope').value,q:$('q').value,active,ix}),
 prepare(d){
  failIf(!Array.isArray(d.books)||!d.books.length||d.books.length>32||typeof d.pack!=='boolean'||!Array.isArray(d.pins)||d.pins.length>2||d.pins.some(k=>typeof k!=='string')||typeof d.q!=='string'||d.q.length>160,'书架信息有误。');
  d.books.forEach(b=>checkBook(b,true));failIf(new Set(d.books.map(b=>b.key)).size!==d.books.length||new Set(d.books.map(b=>b.sha256)).size!==d.books.length||d.scope&&!d.books.some(b=>b.key===d.scope)||d.pack&&JSON.stringify(d.books)!==JSON.stringify(D.books),'书架版本不符。');
  return ()=>{choose(d.books,d.pack);$('scope').value=d.scope;$('q').value=d.q;pins=d.pins;search();if(d.active&&Number.isInteger(d.ix)&&(!d.scope||d.scope===d.active))selectRef(d.active,d.ix)}
 }
};
$('ai').onclick=guarded(()=>{
 const question=$('q').value.trim(),scope=$('scope').value,bs=books;
 failIf(!question,'请在检索框中填写一个问题。');
 const pages=allItems(books.filter(b=>!scope||scope===b.key));
 let chars=0;
 const terms=question.toLowerCase().match(/[a-z0-9]{3,}|[\u4e00-\u9fff]{2,}/g)||[];
 const score=r=>terms.reduce((n,w)=>n+Number(r.text.toLowerCase().includes(w)),0);
 const excerpts=pages.slice().sort((a,b)=>score(b)-score(a)).map(r=>({id:r.id,text:r.text.slice(0,2800)})).filter(r=>{if(chars+r.text.length>11600)return false;chars+=r.text.length;return true});
 const input={question,excerpts,pagesInScope:pages.length};
 askModel('evidence',input,res=>{
  failIf(books!==bs||$('scope').value!==scope||$('q').value.trim()!==question,'检索范围或问题已变，请重新查询。');
  const rows=verifyQuotes(res,input);$('quotes').replaceChildren(el('b',rows.length?'模型选出的原句 · 语义与上下文请复核':'在送审节选中未找到可核对的原句。'));
  for(const row of rows){
   const item=pages.find(p=>p.id===row.id),btn=el('button',ref(item)+'\n'+row.quote,'hit');
   btn.onclick=()=>{selectRef(row.id.split('#')[0],item.pdf-1);$('context').scrollIntoView({block:'nearest'})};$('quotes').append(btn)
  }
  $('quotes').append(el('p','本次用了 '+excerpts.length+' / '+pages.length+' 页，每页最多取开头 2800 字符。未检索部分不能据此排除。','small'));$('quotes').hidden=false
 })
});
})();
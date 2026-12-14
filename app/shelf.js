(()=>{
const $=id=>document.getElementById('m2-'+id);
const show=(msg='',err=false)=>{ $('feedback').textContent=msg; $('feedback').classList.toggle('error',err); };
function guarded(f){return async e=>{try{await f(e)}catch(err){show('已停止。'+err.message,true)}}}
function setUpload(id,fn){$(id).onchange=guarded(async e=>{const files=Array.from(e.target.files);e.target.value='';if(files.length)await fn(files)})}

let books=[],active=0,ix=0,pack=false;
const aliases=new Map([['白榆渡','White Elm Ferry'],['石门','Stone Gate'],['南驿','South Post'],['桥','bridge'],['北队','North Column'],['北队哪天到白榆渡？','White Elm Ferry'],['桥能走马车吗？','bridge'],['北队有多少人？','headcount']]);
function allItems(bs){return bs.flatMap(b=>b.pages.map(p=>pageItem(b,p)))}
function choose(bs,practice){
 books=bs;pack=practice;const v=$('scope');v.replaceChildren();opt(v,'','全部资料');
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
 const start=item.text.toLowerCase().indexOf(match.toLowerCase());
 if(match&&start>=0)$('evi').replaceChildren(item.text.slice(0,start),el('mark',item.text.slice(start,start+match.length)),item.text.slice(start+match.length));
 $('trace').textContent='PDF 指纹前 12 位　'+b.sha256.slice(0,12);
 $('before').disabled=!n;$('after').disabled=n===b.pages.length-1;$('getsource').hidden=!pack;
 $('adjacent').replaceChildren();
 const neighbors=[['上页末尾',n?b.pages[n-1].text.slice(-140):''],['下页开头',n+1<b.pages.length?b.pages[n+1].text.slice(0,140):'']];
 for(const [tag,txt] of neighbors)if(txt)$('adjacent').append(el('div',tag,'meta'),el('div',txt,'quote'));
 document.querySelectorAll('#module2 .hit').forEach(v=>v.setAttribute('aria-pressed',String(v.dataset.id===item.id)))
}
function search(){
 const q=$('q').value.trim(),w=pack&&aliases.has(q)?aliases.get(q):q;
 $('examples').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===q)));$('context').hidden=true;$('hits').replaceChildren();$('answer').textContent='';
 active=null;
 if(!w){$('answer').textContent='请输入原文中的连续字词或完整页码编号。';return}
 const bs=books.filter(b=>!$('scope').value||b.key===$('scope').value);
 const hit=allItems(bs).filter(r=>r.id===w||r.text.toLowerCase().includes(w.toLowerCase()));
 const label= w!==q?'样本词表将问题转换为 “'+w+'”。':'';
 $('answer').textContent=label+(hit.length?'找到 '+hit.length+' 页，按资料和页序列出。以下是原文摘录。':'当前范围没有字面命中，无法据此作答。可试原文词或更换范围。');
 for(const r of hit){
  const v=el('button',null,'hit');v.dataset.id=r.id;v.type='button';v.append(el('span',r.id+'　'+r.category+'　印页 '+r.printed,'meta'));
  const start=Math.max(0,r.text.toLowerCase().indexOf(w.toLowerCase())-60),end=start+230;
  v.append(el('span',(start?'…':'')+r.text.slice(start,end)+(end<r.text.length?'…':''),'quote'));
  const desc=v.lastElementChild,txt=desc.textContent,ix=txt.toLowerCase().indexOf(w.toLowerCase());
  if(ix>=0){desc.replaceChildren(txt.slice(0,ix),el('mark',txt.slice(ix,ix+w.length)),txt.slice(ix+w.length))}
  v.onclick=()=>{selectRef(r.id.split('#')[0],r.pdf-1);$('context').scrollIntoView({block:'nearest'})};
  $('hits').append(v)
 }
 if(hit.length)selectRef(hit[0].id.split('#')[0],hit[0].pdf-1)
}
$('query').onsubmit=e=>{e.preventDefault();search()};$('scope').onchange=search;
$('q').oninput=()=>{ $('hits').replaceChildren();$('context').hidden=true;active=null;$('answer').textContent='按回车或点“查原文”更新结果。'};
$('examples').querySelectorAll('button').forEach(b=>b.onclick=()=>{$('q').value=b.textContent;search()});
$('before').onclick=()=>selectRef(active,ix-1);$('after').onclick=()=>selectRef(active,ix+1);
$('getsource').onclick=()=>original(books.find(v=>v.key===active));
$('refcopy').onclick=()=>copy($('loc').textContent+'\n'+$('evi').textContent,$('refcopy'));
$('reset').onclick=()=>choose(D.books,true);
setUpload('load',async files=>{const list=await readBooks(files,'checked-v1');choose(list,false);show('已替换当前资料。请用原文词查询。')});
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
 failIf(next.length>4,'本次最多使用 4 份资料。请导出并分组。');
 choose(next,false);$('q').value=b.key+'#1';search();show('已转入本次书架。刷新前请在原文页导出核对稿，方便下次使用。')
};
$('toMap').onclick=guarded(()=>{
 failIf(!active,'请先选中一张有原文的页。');
 const row=pageItem(books.find(b=>b.key===active),books.find(b=>b.key===active).pages[ix]);
 const selection=window.getSelection()?.toString().trim();
 if(selection&&row.text.includes(selection))row.chosen=selection;
 window.pickEvidence(row);go(3)
});

})();
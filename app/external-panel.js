// 本机书架与外站检索分开。切站、改词、换页或关闭都撤销在途请求。
(()=>{
'use strict';
const X=ExternalSources,dlg=rootEl('sx'),$=id=>rootEl('sx-'+id);
let s,local='',job=null,saved=false,refresh,writing=false,previous,returnTo;
const btn=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=fn;return b};
const outside=url=>window.open(url,'_blank','noopener,noreferrer');
function report(message,bad=false){
 $('guide').hidden=!!message;
 $('status').classList.toggle('sx-error',bad);$('status').textContent=message
}
const problem=e=>e.name==='QuotaExceededError'?'本机存储空间不足，未写入。请先备份并释放空间。':
 e.name==='SyntaxError'||e.name==='TypeError'?'无法读取本站结果。请检查网络或在原站查阅。':e.message||'本次读取失败。';
function stop(){
 job?.abort();job=null;$('send').disabled=false;
 $('main').setAttribute('aria-busy','false')
}
function clearRows(){
 $('results').replaceChildren();$('page').replaceChildren();$('page').hidden=$('more').hidden=true;$('more').onclick=null
}
function reset(){stop();clearRows();report('')}
async function run(fn,message='正在查阅…'){
 stop();
 const c=new AbortController();job=c;
 $('send').disabled=true;$('main').setAttribute('aria-busy','true');
 report(message);
 $('status').append(btn('停止',()=>{stop();report('已停止。')}));
 const timer=setTimeout(()=>{if(job===c){stop();report('原站响应超时。可到原站查阅。',true)}},18000);
 try{
  const render=await fn(c.signal);
  if(job===c)render()
 }catch(e){if(job===c)report(problem(e),true)}
 finally{clearTimeout(timer);if(job===c)stop()}
}
function preview(){
 const q=$('q').value.trim(),mdz=s.id==='mdz',kant=s.id==='kant';
 const onsite=['dta','tg','ddb','mdz','hume'].includes(s.id);
 $('send').hidden=!onsite;$('input').hidden=kant;$('use').hidden=!local;
 $('options').hidden=s.id!=='perseus';
 $('import').hidden=s.id!=='ideal';$('home').hidden=!q||kant;
 $('send').textContent=mdz?'取书目与页序':s.id==='ddb'?'查馆藏':s.id==='hume'?'按段取文':'在工坊查';
 $('go').className=onsite?'':'strong';
 $('go').textContent=kant?'打开 Kant Atlas ↗':!q?'打开原站 ↗':s.id==='mew'&&X.volume(q)?'打开该卷 ↗':
  s.id==='perseus'&&$('language').value?'查词形 ↗':
  ['nietzsche','hume','thomas','witt'].includes(s.id)?'按编号打开 ↗':
  mdz&&/^(?:https?:|bsb\d)/i.test(q)?'打开阅读页 ↗':'去原站查 ↗';
 const host=new URL(s.home).hostname,api=new URL(s.api||s.home).hostname;
 $('network').textContent=s.id==='witt'?'HTTP 未加密 · '+host+'。工坊不抓取本站内容。':kant?'只打开 '+host+'。':(onsite?'工坊查询 '+api+'。':'')+
  (onsite&&api===host?'':'原站 '+host+'。')+'确认后只发送检索词或编号。'
}
const samples={
 dta:['Freiheit','Bewußtseyn','Vernunft'],tg:['Waldeinsamkeit','Faust'],ddb:['Immanuel Kant','Jena'],
 mdz:['bsb00012345','Kritik der reinen Vernunft'],sep:['German idealism','Hegel'],mew:['Kapital','MEW 23','26-1'],
 ideal:['transscendental','intellectuelle Anschauung'],hume:['T 2.3.9.8','E 4.1','M 2.1','D 1.1'],arendt:['Rahel Varnhagen','Kant'],
 nietzsche:['FW-125','JGB-1'],witt:['Ms-101,1r'],thomas:['ST I q. 2','ST II-II q. 48'],perseus:['Hom. Od. 9.1','λόγος','amor']
};
const byNumber=id=>['witt','hume','nietzsche','thomas','mdz'].includes(id);
function select(id){
 if(s&&s.id!==id&&(byNumber(id)||byNumber(s.id)))$('q').value='';
 reset();s=X.site(id);$('site').value=id;
 $('links').hidden=!s.links;$('links').replaceChildren();
 for(const [label,path] of s.links||[])$('links').append(btn(label+' ↗',()=>outside(new URL(path,s.home).href)));
 $('language').value='';
 for(const b of $('sites').children)b.setAttribute('aria-pressed',String(b.dataset.site===id));
 $('name').textContent=s.name;$('note').textContent=s.note;$('q').placeholder=s.sample||'';
 $('examples').hidden=!samples[id];$('examples').replaceChildren(el('small','试填'));
 for(const w of samples[id]||[])$('examples').append(btn(w,()=>{
  if(id==='perseus')$('language').value=w==='λόγος'?'greek':w==='amor'?'la':'';
  $('q').value=w;$('q').oninput();$('q').focus()
 }));
 $('hint').textContent=({
  dta:'展开结果的原页，核对书名与旧拼法。点「预览收录」可补充印页和版本。',
  tg:'点「查看原页」回到对应版本。检索片段只显示局部，摘引前请对照上下文。',
  ddb:'点「预览收录」可保存目录和馆藏编号。要摘录正文，请打开原件，另记具体版本和页码。',
  mdz:'按扫描序号选页。若该页有 OCR，可以单独读取，核对扫描图后再摘记印页。',
  hume:'例如 T 2.3.9.8。点「按段取文」获取该节，工坊只显示段号相符的正文。保留注号，移除分页符。引用前核对原站的版本选项。',
  thomas:'「手录出处」可带入部与问题号。请在原站确认问题、条款和具体段落，再补全定位。',
  witt:'影印页可用 Ms-101,1r 这样的编号定位。打开后请核实稿号、叶码和正反面。',
  nietzsche:'录入编号后点「手录出处」可带入 eKGWB 链接。引用影印本时请换用对应的 DFGA 页址。',
  ideal:'从原站读入的 CSV 保留篇名与卷页行。点「预览收录」可为单条摘记补上原页链接。'
 })[id]||'在原站找到条目或原页后，复制它的链接。回到这里点「手录出处」，填入定位和短摘。';
 preview();dlg.scrollTop=0
}
for(const v of X.sites){
 const b=btn('',()=>select(v.id));b.dataset.site=v.id;
 const caption=({mew:'MEW · 马恩著作',perseus:'Perseus · 古典文献',kant:'康德 · Kant Atlas',nietzsche:'尼采 · eKGWB',hume:'休谟 · Hume',arendt:'阿伦特 · HA KG'})[v.id]||
  (['dta','tg','ddb','mdz','sep'].includes(v.id)?v.short+' · '+v.detail:v.detail);
 b.title=v.name;b.append(el('span',caption),el('small',v.mode));$('sites').append(b);
 $('site').append(new Option(v.detail+' · '+v.short,v.id))
}
$('site').onchange=()=>select($('site').value);
$('language').onchange=()=>{reset();preview()};
$('q').oninput=()=>{reset();preview()};
$('q').onkeydown=e=>{
 if(e.key!=='Enter'||e.isComposing||e.keyCode===229||e.repeat||!$('q').value.trim())return;
 e.preventDefault();($('send').hidden?$('go'):$('send')).click()
};
$('use').onclick=()=>{$('q').value=local;$('q').oninput();$('q').focus()};
$('home').onclick=()=>outside(s.home);
$('go').onclick=()=>{
 try{
  const q=s.id==='kant'?'':$('q').value.trim();
  if(s.id!=='mdz'&&/^https?:\/\//i.test(q))throw Error('请填写检索词。记录链接可用「手录出处」。');
  const u=X.original(s.id,q,$('language').value);
  if(q&&!confirm('将用「'+q+'」打开 '+new URL(s.home).hostname+(s.id==='witt'?'（HTTP 未加密）':'')+'，不附项目。继续吗？'))return;
  outside(u)
 }catch(e){report(e.message,true)}
};
function card(row,action){
 const box=el('article'),tools=el('div',null,'sx-line');
 box.append(el('h4',row.title),el('small',row.loc),el('p',row.text,'sx-excerpt'));
 const url=X.permalink(s.id,row.url);
 tools.append(btn('预览收录',()=>review(row)),btn(s.id==='ideal'?'原站检索页 ↗':'查看原页 ↗',()=>outside(url)));
 if(row.image)tools.append(btn('看扫描图 ↗',()=>outside(row.image)));
 if(action)tools.append(action);
 box.append(tools);return box
}
function results({rows,total},offline=false){
 clearRows();
 let i=0;
 function next(){
  const end=Math.min(i+10,rows.length);
  for(;i<end;i++)$('results').append(card(rows[i]));
  $('more').hidden=i===rows.length;
  const info=offline?'来自本机 CSV。':s.short+' · ';
  report(info+(rows.length?(total!=null&&total>i?'共 '+total+' 条，':'')+'列出 '+i+' 条。'+(!offline&&total>i?'更多结果见原站。':''):'本次未命中，可换个检索词。'))
 }
 $('more').onclick=next;next()
}
function book(m){
 const pos=el('input');pos.type='number';pos.min=1;pos.max=m.count;pos.value=m.page;
 pos.setAttribute('aria-label','扫描序号');
 const bar=$('page');bar.className='sx-line';bar.hidden=false;
 function show(){
  stop();$('results').replaceChildren();
  try{
   const row=m.pageAt(pos.valueAsNumber);
   const request=row.ocr?btn('读本页 OCR',()=>{
    run(async signal=>{
     const scanned=await X.readPage(row,signal);
     return ()=>{
      $('results').replaceChildren(card(scanned));
      report('机器 OCR 未校对，请对照扫描图。'+(row.rights?'使用条件 '+row.rights:''))
     }
    },'正在从 api.digitale-sammlungen.de 取本页 OCR…')
   }):null;
   $('results').append(card(row,request));
   report(row.ocr?'只取了清单。点「读本页 OCR」才会另取这一页的机器识别文字。':'清单未列出可直接读取的本页 OCR。可手录原页。')
  }catch(e){report(problem(e),true)}
 }
 pos.oninput=()=>{stop();$('results').replaceChildren();report('点「查看该页」切换扫描页。')};
 pos.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)show()};
 bar.replaceChildren('扫描序号',pos,'/ '+m.count,btn('查看该页',show));show()
}
$('send').onclick=()=>{
 const q=$('q').value.trim(),id=s.id;
 try{
  if(id!=='mdz'&&/^https?:\/\//i.test(q))throw Error('请填检索词。记录链接可用「手录出处」。');
  const u=new URL(X.request(id,q)),term=id==='mdz'?X.mdzBook(q).id:q;
  if(!confirm('仅将「'+term+'」发送到 '+u.hostname+' 查询。继续吗？'))return;
  clearRows();
  run(async signal=>{
   const data=await X.lookup(id,q,signal);
   return ()=>id==='mdz'?book(data):results(data)
  })
 }catch(e){report(e.message,true)}
};
$('csv').onchange=e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 reset();
 if(file.size>8*1024**2)return report('CSV 超过 8 MiB，请缩小原站检索范围。',true);
 run(async signal=>{
  const raw=await file.text();if(signal.aborted)return;
  const data=X.passages(raw);return ()=>results(data,true)
 },'正在本机检查文件…')
};
const fields=['book','loc','url','text','group'];
const snapshot=()=>JSON.stringify(fields.map(k=>$(k).value));
function reviewing(active){
 $('find').hidden=active;$('review').hidden=!active;
 for(const b of $('sites').children)b.disabled=active;
 $('site').disabled=active
}
function review(row){
 if(job){stop();report('已停止查阅。')}
 returnTo={element:document.activeElement,y:dlg.scrollTop};
 reviewing(true);
 $('from').textContent=s.name+(s.id==='ideal'&&row?' · CSV 不含逐条链接，建议补上原页链接。':' · 请保留版本与原始定位。');
 $('book').value=row?.title||'';$('loc').value=row?.loc||'';
 $('url').value=row?.url||'';$('url').placeholder=s.home;
 $('text').value=row?.text||'';$('group').value='外部资料 · '+s.short;
 $('message').textContent='';previous=snapshot();dlg.scrollTop=0;$('book').focus({preventScroll:true})
}
$('manual').onclick=()=>{
 const q=$('q').value.trim();
 if(q&&(byNumber(s.id)||s.id==='mew'&&X.volume(q))){
  try{
   const url=X.original(s.id,q);
   const loc=s.id==='mdz'?'扫描序号 '+X.mdzBook(q).page:q;
   return review({loc,url})
  }catch{} // 无效编号仍可从原站另行手录。
 }
 review()
};
function leave(){
 if(writing||snapshot()!==previous&&!confirm('放弃此次摘记的修改？'))return false;
 reviewing(false);for(const k of fields)$(k).value='';
 previous=null;returnTo?.element?.focus({preventScroll:true});dlg.scrollTop=returnTo?.y||0;returnTo=null;
 return true
}
$('back').onclick=leave;
$('save').onclick=async()=>{
 if(writing)return;
 const group=$('group').value.trim();
 writing=true;
 for(const id of [...fields,'save','back','close'])$(id).disabled=true;
 try{
  const row=X.reference(s.id,{title:$('book').value,loc:$('loc').value,url:$('url').value,text:$('text').value});
  const added=await Knowledge.appendReference(group,row);
  saved||=added;previous=snapshot();writing=false;leave();
  report((added?'已收录到「'+group+'」。':'同一项目已收录此条，未重复写入。')+'在跨项目知识库筛选「待核旁证」即可查阅。');
  if(!refresh)$('status').append(btn('去知识库',()=>{close();rootEl('kb-open').click();rootEl('kb-type').value='待核'}));
  dlg.scrollTop=0
 }catch(e){$('message').textContent=problem(e)}
 finally{writing=false;for(const id of [...fields,'save','back','close'])$(id).disabled=false}
};
function close(){
 if(writing||!$('review').hidden&&!leave())return;
 reset();dlg.close();$('q').value=local='';
 if(saved)refresh?.();
 refresh=null;saved=false
}
$('close').onclick=close;
dlg.oncancel=e=>{e.preventDefault();if(!$('review').hidden)leave();else close()};
function open(query='',callback=null){
 if(dlg.open)return;
 local=query.trim();refresh=callback;saved=false;
 window.Wargame?.pause();reviewing(false);select('dta');dlg.showModal();$('q').focus()
}
$('open').onclick=()=>open(rootEl('m2-q').value);
window.ExternalPanel=Object.freeze({open})
})();

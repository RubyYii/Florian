// 独立的本机知识库。界面显示的外来文字全部用 textContent 写入。
(()=>{
'use strict';
const K=Knowledge,$=id=>rootEl('kb-'+id),dlg=rootEl('kb');
let projects=[],hits=[],at=0,chosen=[],pending=[],previewCurrent=false,busy=false,timer,generation=0,loaded=false;
const status=(s,bad=false)=>{$('status').textContent=s;$('status').classList.toggle('error',bad)};
const error=e=>e.name==='QuotaExceededError'?'本机存储空间不足。请先备份，在本机释放空间后重试。':e.message||'无法读取本机数据。';
function button(text,fn,cls){
 const b=el('button',text,cls);b.type='button';b.onclick=fn;return b
}
function controls(){
 for(const id of ['current','files','confirm','cancel','refresh','export','close'])$(id).disabled=busy;
 $('manage').hidden=!!pending.length;
 $('external').hidden=!!pending.length;$('external').disabled=busy;
 for(const input of $('drafts').querySelectorAll('input'))input.disabled=busy;
 $('files').disabled=$('current').disabled=busy||!loaded||!!pending.length;
 $('export').disabled=busy||!projects.length;
 $('add').hidden=$('current').hidden=!!pending.length;
 $('refs').hidden=!!pending.length;$('preview').hidden=!pending.length;$('browse').hidden=!!pending.length;
}
async function task(fn){
 if(busy)return;
 busy=true;controls();status('正在本机核对…');
 try{await fn()}catch(e){status(error(e),true)}
 finally{busy=false;controls()}
}
const time=p=>new Date(p.time).toLocaleString('zh-CN',{hour12:false});
function summary(rows){
 const cards=rows.filter(r=>r.origin==='03').length;
 const refs=rows.filter(r=>r.origin==='参照').length;
 return (rows.length-cards-refs)+' 条已核原文 · '+cards+' 条 03 材料'+(refs?' · '+refs+' 条参照':'')
}
function highlight(node,t,m,short=false){
 const match=Number.isInteger(m?.start);
 const lo=short&&match?Math.max(0,m.start-74):0;
 const hi=short?Math.min(t.length,Math.max(lo+205,match?m.end+55:0)):t.length;
 if(match)node.append((lo?'…':'')+t.slice(lo,m.start),el('mark',t.slice(m.start,m.end)),t.slice(m.end,hi)+(hi<t.length?'…':''));
 else node.textContent=t.slice(lo,hi)+(hi<t.length?'…':'')
}
function cite(p,r){
 return '项目「'+p.name+'」　'+K.description(r)+'\n'+r.text+
  (r.sha?'\nPDF SHA-256　'+r.sha+'\n校读稿 SHA-256　'+r.reading:r.url?'\n'+r.url:'')
}
function showSource(host,r){
 const action=el('label','选 PDF 核图','choose'),input=el('input');input.type='file';input.accept='.pdf';
 input.setAttribute('aria-label','选择原 PDF 核对本条');action.append(input);
 input.onchange=async()=>{
  const f=input.files[0];input.value='';if(!f)return;
  const view=el('div','正在核对 PDF 指纹…','kb-page'),owner=host.closest('article'),g=generation;
  const section=host.parentNode;section.querySelector('.kb-page')?.remove();section.append(view);
  let doc;
  try{
   failIf(f.size>150*1024**2,'只支持 150 MiB 以内的原件。');
   const data=await f.arrayBuffer();failIf(await digest(data)!==r.sha,'PDF 指纹不一致，请选择当时的原件。');
   if(!view.isConnected||g!==generation)return;
   doc=await Reader.pdfData(data);
   const page=await doc.getPage(r.pdf),unit=page.getViewport({scale:1}),vp=page.getViewport({scale:1750/Math.max(unit.width,unit.height)});
   const c=el('canvas');c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);
   const ctx=c.getContext('2d');await page.render({canvasContext:ctx,viewport:vp}).promise;
   if(!owner.isConnected||g!==generation)return;
   if(r.region){
    const [x,y,w,h]=r.region.box;ctx.strokeStyle='#ae4817';ctx.lineWidth=4;ctx.strokeRect(x*vp.width,y*vp.height,w*vp.width,h*vp.height)
   }
   view.replaceChildren(button('收起第 '+r.pdf+' 页',()=>view.remove()),c)
  }catch(e){view.textContent=error(e)}finally{if(doc)await doc.destroy()}
 };
 host.append(action)
}
function excerpt(host,p,r,m,full){
 const box=el('div'),head=el('div',null,'kb-meta'),paper=el('p',null,'kb-quote');
 head.append(el('span',r.origin+' · '+r.kind+(r.series?' · '+r.series:''),'kb-tag'+(r.origin==='03'?' card':'')),el('b',r.title),'　'+r.loc);
 if(r.origin==='参照')head.append('　'+[r.author,r.sense,r.accepted&&'可保留 '+r.accepted,r.aliases&&'别名 '+r.aliases,r.cues&&'线索 '+r.cues,r.variants&&'旧译 '+r.variants].filter(Boolean).join(' · '));
 if(m?.why)head.append('　'+m.why);
 highlight(paper,r.text,m,!full);
 box.append(head,paper);
 if(r.origin==='参照'&&r.zh)box.append(el('p',r.zh,'kb-quote'));
 if(!full&&paper.textContent!==r.text){
  const expand=button('展开全文',()=>{
   full=!full;paper.replaceChildren();highlight(paper,r.text,m,!full);expand.textContent=full?'收起全文':'展开全文'
  });
  box.append(expand)
 }
 const line=el('div',null,'kb-actions'),source=el('details'),desc=el('summary','查看出处');
 source.append(desc,el('p','项目「'+p.name+'」 · '+p.format+' · 收录于 '+time(p),'small'));
 if(r.sha&&r.origin!=='参照'){
  source.append(el('p',r.id+'　PDF SHA-256　'+r.sha+'\n校读稿 SHA-256　'+r.reading,'small'));
  if(r.region?.parent)source.append(el('p','关联段　'+r.region.parent,'small'));
  showSource(line,r)
 }else if(r.url){
  source.append(el('p',r.url,'small'));
  if(r.kind==='待核旁证'&&window.ExternalSources){
   const site=ExternalSources.sites.find(s=>r.loc.startsWith(s.short+' · '));
   if(site)try{
    const a=el('a',r.url.startsWith('http:')?'回原站核对（HTTP 未加密）↗':'回原站核对 ↗');a.href=ExternalSources.permalink(site.id,r.url);
    a.target='_blank';a.rel='noopener noreferrer';line.append(a)
   }catch{} // 旧备份与手填参照表中的其他网址仍按纯文字显示。
  }
 }
 const clip=button('复制原文与出处',()=>copy(cite(p,r),clip));if(['03','参照'].includes(r.origin))clip.textContent='复制材料与出处';
 line.append(clip);source.append(line);box.append(source);host.append(box)
}
// 同一条证据即使换检索词也只选一次。重载项目时清空旧选取。
const selected=x=>chosen.findIndex(y=>x.p===y.p&&x.r===y.r&&x.end===y.end);
function markPin(x){
 const active=selected(x)>=0;
 x.pin.setAttribute('aria-pressed',String(active));
 x.pin.textContent=active?'取消选取':'选入对读'
}
function entry(x,full=false){
 const card=el('article'),head=el('div',null,'kb-line');
 head.append(el('span',x.p.name,'kb-project'));
 const pin=button('选入对读',()=>{
  const i=selected(x);
  if(i>=0)chosen.splice(i,1);
  else if(chosen.length<2)chosen.push(x);
  else{status('已选两条，请先取消一条。',true);return}
  status('');renderPair()
 });
 if(!full){pin.className='kb-pin';x.pin=pin;markPin(x);head.append(pin)}
 card.append(head);excerpt(card,x.p,x.r,x.hit,full);
 if(x.end)excerpt(card,x.p,x.end,x.tail,full);
 return card
}
const titleOf=x=>x.p.name+' / '+x.r.title+(x.r.printed?' · 印页 '+x.r.printed:'');
function renderPair(){
 const host=$('pair');host.replaceChildren();host.hidden=true;
 $('compare').textContent='对读 '+chosen.length+' / 2';$('compare').disabled=chosen.length!==2;
 for(let i=0;i<at;i++)markPin(hits[i]);
 const tray=$('chosen');tray.hidden=!chosen.length;tray.replaceChildren();
 chosen.forEach((x,i)=>{
  const name=titleOf(x);
  const remove=button('移除 '+(i+1)+' · '+name,()=>{chosen.splice(i,1);renderPair()});
  remove.title=name;tray.append(remove)
 })
}
$('compare').onclick=()=>{
 const host=$('pair');
 if(!host.hidden){host.hidden=true;$('compare').textContent='对读 2 / 2';return}
 host.replaceChildren(...chosen.map(x=>entry(x,true)));host.hidden=false;
 $('compare').textContent='收起对读';host.scrollIntoView({block:'center'})
};
function more(){
 const end=Math.min(at+30,hits.length);
 for(;at<end;at++)$('results').append(entry(hits[at]));
 $('more').hidden=end>=hits.length;
 $('summary').textContent=hits.length+' 条匹配　·　'+new Set(hits.map(x=>x.p.key)).size+' 个项目'+(at<hits.length?'　·　已显示 '+at+' 条':'')
}
function search(){
 clearTimeout(timer);
 hits=K.search(projects,$('project').value,$('type').value,$('q').value,$('mode').value);
 at=0;$('results').replaceChildren();renderPair();more();
 if(hits.length)return;
 const empty=el('div',null,'kb-empty');
 empty.append(el('h3',projects.length?'范围内没有匹配项':'把不同项目里的记载放在一起查'),
  el('p',projects.length?'试试缩短检索词、切换匹配方式，或重置项目范围。':'选择“导入项目”，或先在 01 核对一页、在 03 保存一张资料卡，再收录当前项目。示例书、译稿和未经核对的转写不自动收录。'));
 $('results').append(empty)
}
$('query').onsubmit=e=>{e.preventDefault();search()};
$('q').oninput=()=>{clearTimeout(timer);timer=setTimeout(search,220)};
for(const id of ['type','project','mode'])$(id).onchange=search;
$('more').onclick=more;
function reset(){$('q').value=$('project').value=$('type').value='';$('mode').value='wrap';search()}
$('clear').onclick=reset;
async function download(rows){
 failIf(!rows.length,'本机尚无记录。');
 const data=await K.backup(rows);
 save(data,'跨项目知识库_'+new Date().toISOString().slice(0,10)+'.json');
 status('已请求下载知识库备份。含收录文字与出处，不含原件，请妥善保管。')
}
$('export').onclick=()=>task(()=>download(projects));
function manage(){
 $('list').replaceChildren();
 for(const p of projects){
  const line=el('div',null,'kb-line'),info=el('div'),actions=el('div',null,'kb-actions');
  info.append(el('b',p.name),el('p',summary(p.rows)+'　·　'+time(p),'small'));
  const see=button('只查此项',()=>{reset();$('project').value=p.key;search();$('settings').open=false;dlg.scrollTop=0;$('q').focus()});
  const update=button('同名更新',()=>{const f=el('input');f.type='file';f.accept=$('files').accept;f.onchange=()=>importFiles([...f.files],p.name);f.click()});
  const del=button('移除',()=>task(async()=>{
   if(!confirm('只从本机知识库移除「'+p.name+'」？原项目和已下载备份会保留。')){status('未移除。');return}
   await K.remove(p);await refresh();status('已移除「'+p.name+'」。')
  }),'kb-remove');
  actions.append(see,update,button('备份',()=>task(()=>download([p]))),del);line.append(info,actions);$('list').append(line)
 }
}
async function refresh(){
 const items=await K.list();projects=items;loaded=true;
 $('count').textContent=projects.length+' 个项目　·　'+projects.reduce((n,p)=>n+p.rows.length,0)+' 条材料';
 $('project').replaceChildren(new Option('全部项目',''));for(const p of projects)opt($('project'),p.key,p.name);
 chosen=[];manage();search()
}
$('refresh').onclick=()=>task(async()=>{await refresh();status('本机书目已更新。')});
function preview(items,live=false){
 const inputs=[],host=$('drafts');
 host.replaceChildren();
 for(const item of items){
  const block=el('div'),label=el('label','项目名'),input=el('input'),message=el('p',null,'kb-meta');
  input.value=item.name;input.maxLength=96;label.append(input);inputs.push(input);
  const describe=()=>{
   item.name=input.value;
   try{
    const [next]=K.plan(projects,[item]);
    message.textContent=next.action+' · '+item.format+'　'+(next.previous?'原有 '+next.previous.rows.length+' 条 → ':'')+summary(item.rows);
    message.classList.toggle('error',next.action==='替换')
   }catch(e){message.textContent=error(e)}
  };
  input.oninput=describe;describe();
  const sample=el('details');sample.append(el('summary','预览收录内容'));
  let shown=0;const next=button('再看 20 条',render);
  function render(){
   next.remove();
   for(const row of item.rows.slice(shown,shown+20))sample.append(el('p',K.description(row),'kb-meta'),el('p',row.text,'kb-quote'));
   shown+=20;if(shown<item.rows.length)sample.append(next)
  }
  sample.ontoggle=()=>{if(sample.open&&!shown)render()};
  block.append(label,message,sample);host.append(block)
 }
 pending=items;previewCurrent=live;controls();dlg.scrollTop=0;
 status('已检查 '+items.length+' 个项目。请核对项目名和范围，确认后才写入本机。');
 if(!items[0].name)queueMicrotask(()=>{if(inputs[0].isConnected)inputs[0].focus()})
}
function importFiles(files,name){
 if(!files.length)return;
 task(async()=>{
  const items=[];
  for(const f of files)items.push(...await K.fromFile(f));
  if(name){failIf(items.length!==1,'同名更新一次只能选择一个项目。');items[0].name=name}
  preview(items)
 })
}
$('template').onclick=()=>save('\ufeff类别\t原文\t译名或译文\t书名\t篇页\t身份\t原文异拼\t上下文线索\t旧译\t网址\t参照类别\t作者身份\t大小写\t可保留译法\n# 可删注释行。例子为虚构，请换成自己的资料。\n#术语\tWegweiser\t路标\t自拟词表\t第 1 条\t\tWegweiſer\t\t指路牌\n#人物\tNord\t诺德\t自拟人物表\t第 2 条\t航海者\tNorden\tSchiff|Hafen\t诺尔德\n#人物关系\t航海者\t画师\t自拟人物志\t第 3 页\t为对方的航海图题字\n#平行文本\tAm Hafen steht ein Wegweiser.\t港边立着路标。\t自拟读本\t第 3 页\n','跨书参照表.tsv');
$('files').onchange=e=>{const files=[...e.target.files];e.target.value='';importFiles(files)};
$('current').onclick=()=>task(async()=>{
 const item=await K.current();
 preview([item],true)
});
function discard(){
 pending=[];previewCurrent=false;$('drafts').replaceChildren();controls()
}
$('cancel').onclick=()=>{discard();status('已取消，本机书目未变。')};
$('confirm').onclick=()=>task(async()=>{
 if(previewCurrent)failIf((await K.current()).stamp!==pending[0].stamp,'预览期间原文有变化，请取消后重新收录。');
 const changes=K.plan(projects,pending);
 const replaced=changes.filter(p=>p.action==='替换');
 if(replaced.length&&!confirm('将替换 '+replaced.length+' 个同名项目的全部在库内容，包括本次没有收录的旧条目。请确认已备份需要保留的版本。继续？')){
  status('没有替换。可改名另存或取消。');return
 }
 const count=await K.commit(changes);
 discard();await refresh();reset();$('settings').open=false;dlg.scrollTop=0;
 status(count?'已保存 '+count+' 个项目。其他项目和当前编辑内容不变。':'与已有项目内容相同，没有重复写入。')
});
function open(q='',mode='wrap'){
 window.Wargame?.pause();const ticket=++generation;
 $('q').value=q.slice(0,160);$('mode').value=mode;$('type').value='';$('settings').open=false;
 dlg.showModal();dlg.scrollTop=0;
 task(async()=>{
  try{await refresh();if(generation===ticket){status('');$('q').focus()}}
  catch(e){$('count').textContent='本机存储不可用';throw Error('无法打开本机知识库。请检查浏览器的本地存储权限。')}
 })
}
$('mode').replaceChildren(...[...rootEl('m2-match').options].map(o=>new Option(o.text,o.value)));
$('manage').onclick=()=>{
 $('settings').open=true;
 $('settings').scrollIntoView({block:'start'});
 $('settings').querySelector('summary').focus({preventScroll:true})
};
$('open').onclick=()=>open();
$('external').onclick=()=>ExternalPanel.open($('q').value,()=>task(async()=>{
 await refresh();status('已刷新书目。筛选「待核旁证」可查看外部资料。')
}));
$('shelf').onclick=()=>open(rootEl('m2-q').value,rootEl('m2-match').value);
$('war').onclick=()=>{rootEl('war-notes').close();open(rootEl('war-query').value)};
$('close').onclick=()=>dlg.close();
dlg.oncancel=e=>{if(busy)e.preventDefault()};
dlg.onclose=()=>{
 if(dlg.open)return;
 generation++;clearTimeout(timer);discard();loaded=false;projects=[];hits=[];chosen=[];
 for(const id of ['list','results','pair','chosen','project'])$(id).replaceChildren();
 $('q').value='';status('')
};
})();

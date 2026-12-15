// 选择存疑才会阻止核对。机器建议保留入口，但不替用户作决定。
(()=>{
'use strict';
function mount(api){
 const $=k=>rootEl('rc-'+k),get=api.get;
 const make=(s,fn)=>{const b=el('button',s);b.type='button';b.onclick=fn;return b};
 const current=()=>get().index+1;
 const bookView=()=>{const {book,index,data,translations,summaries,learned}=get();return {book,index,translations,summaries,learned,terms:data.terms,stale:Object.keys(data.stale).map(Number)}};
 const check=BookCheck.mount($('check'),{get:bookView,jump:api.jump,setTerms:t=>{get().data.terms=t.map(v=>({from:v.from,to:v.to,kind:v.kind}));api.changed()}});
 const queue=BookQueue.mount($('queue'),{
  get:()=>{const {book,index,data}=get();return {book,index,queue:data.queue}},
  set:q=>{get().data.queue=q;window.changed?.()},
  has:n=>!!get().data.scans[n],canvas:api.canvas,result:api.result,jump:api.jump
 });
 const go=r=>api.jump(r.page,'',r.id);
 const display=r=>[r.a,r.b].filter(Boolean).join(' / ');
 let shown='',page=0,delay;
 function resolve(r){
  if(!get().data.notes.includes(r)||r.decision!=='存疑')return;
  if(!confirm('确认已经对照原图处理这处存疑？此操作不改转写。'))return;
  r.decision='已回看';$('focus').hidden=true;shown='';api.changed();GermanProof.update()
 }
 function paint(){
  const {data}=get(),kind=$('type').value,host=$('list');
  host.replaceChildren();
  const rows=kind==='stale'?Object.entries(data.stale).map(([n,s])=>({page:+n,a:'译稿待复查',context:s,decision:'复查译稿'})):
    kind==='page'?ReviewLog.proofRows(data,current()):kind==='all'?data.notes.slice():ReviewLog.open(data);
  rows.sort((a,b)=>a.page-b.page);const max=Math.max(0,Math.ceil(rows.length/12)-1);page=Math.min(max,page);
  if(!rows.length){host.append(el('p','此项暂无记录。机器提示可在识别候选中查看。','small'));return}
  if(max){
   const nav=el('div',null,'rc-inline'),prev=make('上组',()=>{page--;paint()}),next=make('下组',()=>{page++;paint()});
   prev.disabled=page===0;next.disabled=page===max;
   nav.append(prev,el('span',(page+1)+' / '+(max+1)+' 组'),next);host.append(nav)
  }
  for(const r of rows.slice(page*12,page*12+12)){
   const div=el('div',null,'rc-line'),text=el('span');
   text.append(el('strong','第 '+r.page+' 页　'+display(r)),el('small',r.context));
   const b=make(kind==='stale'?'回到译稿':'看原页',()=>{if(kind==='stale'){api.jump(r.page);$('stale').scrollIntoView({block:'center'})}else go(r)});
   div.append(text,el('span',r.decision,r.decision==='存疑'?'rc-tag':''),b);host.append(div)
  }
 }
 function focus(id,canvas){
  const {data,book,index}=get(),r=data.notes.find(n=>n.id===id&&n.page===index+1),host=$('focus');
  if(!r)return;
  shown=id;host.hidden=false;host.replaceChildren();
  const h=el('div',null,'rc-controls');
  h.append(el('strong','第 '+r.page+' 页　'+display(r)),el('span',r.decision,'rc-tag'),make('收起',()=>{host.hidden=true;shown=''}));
  host.append(h);
  if(r.box){
   const [x,y,rgt,bot]=r.box,l=Math.max(0,x-100),t=Math.max(0,y-33),c=el('canvas');
   c.width=Math.max(1,Math.min(canvas.width,rgt+100)-l);c.height=Math.max(1,Math.min(canvas.height,bot+33)-t);
   const g=c.getContext('2d');g.drawImage(canvas,-l,-t);g.strokeStyle='#b24316';g.strokeRect(x-l-1,y-t-1,rgt-x+2,bot-y+2);
   c.setAttribute('aria-label','存疑位置的原页与相邻行');host.append(c)
  }
  host.append(el('p',r.context));
  const currentScan=data.scans[r.page],actions=el('div',null,'rc-inline');
  if(currentScan&&r.id.startsWith(r.page+'.'+currentScan.serial+'.'))actions.append(make('打开对应候选',()=>GermanProof.resume(id)));
  const key=[r.a,r.b].find(s=>s&&book.pages[index].text.includes(s));
  if(key)actions.append(make('在转写中查找',()=>{
   const t=rootEl('m1-text'),a=t.value.indexOf(key);
   if(a<0)return notify('原文已改，请手动查找。');
   t.focus();t.setSelectionRange(a,a+key.length);t.scrollIntoView({block:'center'});
   notify('已选择首个匹配位置，核对前后文后再改。')
  }));
  if(r.decision==='存疑')actions.append(make('已回看，解除存疑',()=>resolve(r)));
  host.append(actions);host.scrollIntoView({block:'nearest'})
 }
 function refresh(){
  const {book,index,data}=get(),p=book.pages[index],n=p.pdf,all=ReviewLog.open(data),local=all.filter(r=>r.page===n),stale=data.stale[n];
  $('count').textContent='第 '+n+' / '+book.pages.length+' 页';
  $('next').disabled=!all.length;
  $('pagehint').textContent=(local.length?'本页存疑 '+local.length+' 处':'')+(stale?'　译稿待复查':'')+(data.scans[n]?'　已存识别候选':'');
  $('summary').textContent='全书存疑 '+all.length+' 处　译稿待复查 '+Object.keys(data.stale).length+' 页';
  $('summary').classList.toggle('rc-active',!!(all.length||Object.keys(data.stale).length));
  $('stale').hidden=!stale;$('stale-msg').textContent=stale||'';
  const last=data.undo.findLast(v=>v.page===n);
  $('undo').disabled=!last||last.after!==p.text;$('undo').title=last?'上次操作 · '+last.kind:'本页尚无可撤销的修改';
  if(!shown||!data.notes.some(r=>r.id===shown&&r.page===n&&r.decision==='存疑')){$('focus').hidden=true;shown=''}
  if($('desk').open)paint();
  queue.refresh();clearTimeout(delay);delay=setTimeout(()=>check.refresh(),180)
 }
 $('confirm').onclick=()=>{delete get().data.stale[current()];api.changed();notify('已记录译文和概述的复查。')};
 $('undo').onclick=api.undo;
 $('next').onclick=()=>{
  const list=ReviewLog.open(get().data).sort((a,b)=>a.page-b.page);
  const i=list.findIndex(v=>v.id===shown);
  const r=i>=0?list[(i+1)%list.length]:list.find(v=>v.page>=current())||list[0];if(r)go(r)
 };
 $('mark').onclick=()=>{
  const {data}=get(),t=rootEl('m1-text'),a=t.selectionStart,b=t.selectionEnd,s=t.value.slice(a,b).trim().slice(0,120);
  const note=prompt(s?'需要核查什么？可直接确认所选原文。':'为本页记录疑点，例如“页脚最后一行可能漏读”。',s||'');
  if(note==null)return;
  if(!safe(note,140))return notify('请写入 1–140 字的疑点。',true);
  const n=current();
  api.saveNote({id:n+'.u.'+(++data.seq),a:note.trim(),b:'',context:s?t.value.slice(Math.max(0,a-28),Math.min(a+158,b+28)):'整页复核',decision:'存疑'});
  notify('已记录第 '+n+' 页存疑，可从全书列表回看。')
 };
 $('type').onchange=()=>{page=0;paint()};$('desk').ontoggle=()=>{if($('desk').open)paint()};
 $('export').onclick=()=>{
  const {book,data}=get();
  saveJSON({kind:'review-list-v1',sha256:book.sha256,title:book.title,records:data.notes,translationReview:data.stale,notice:'疑点及人工校读记录，不能作为原件或核对稿。'},book.key+'.review-list.json')
 };
 return {focus,refresh,cancel:()=>{shown='';page=0;queue.cancel()},busy:queue.busy}
}
window.ReviewPanel={mount};
})();

// 每次只在内存中保留当前识别的离屏画布。进度中的 P 表示尚未写入，重新打开不会自行运行。
(()=>{
 'use strict';
 const models={...Object.fromEntries(Object.keys(ScriptProof.pairs).map(k=>[k,ScriptProof.pairTitle(k)])),...ScriptProof.names};
 const state={P:'待识别',D:'候选待核',C:'已有候选',V:'已核',T:'已有转写',F:'失败'};
 const fields='v from to model layout top mid skip marks errors'.split(' ');
 function validate(q,n){
  if(!q||Array.isArray(q)||typeof q!=='object'||!Number.isInteger(n)||n<1||n>500)return false;
  const names=Object.keys(q);
  if(!names.length)return true;
  if(names.length!==fields.length||!fields.every(f=>Object.hasOwn(q,f))||q.v!==1||
    !Number.isInteger(q.from)||!Number.isInteger(q.to)||q.from<1||q.to<q.from||q.to>n||
    typeof q.model!=='string'||!Object.hasOwn(models,q.model)||!['auto','columns'].includes(q.layout)||
    !Number.isFinite(q.top)||q.top<0||q.top>60||!Number.isFinite(q.mid)||q.mid<20||q.mid>80||
    typeof q.skip!=='boolean'||typeof q.marks!=='string'||q.marks.length!==q.to-q.from+1||
    /[^PDCVTF]/.test(q.marks)||!Array.isArray(q.errors)||q.errors.length>q.marks.length)return false;
  const seen=new Set();
  for(const pair of q.errors){
   if(!Array.isArray(pair)||pair.length!==2||!Number.isInteger(pair[0])||seen.has(pair[0])||
     q.marks[pair[0]-q.from]!=='F'||typeof pair[1]!=='string'||pair[1].length>170||!pair[1].trim())return false;
   seen.add(pair[0])
  }
  return q.errors.length===(q.marks.match(/F/g)||[]).length
 }
 const el=(name,text,id)=>{
  const v=document.createElement(name);if(text)v.textContent=text;if(id)v.id='bq-'+id;return v
 };
 function mount(host,api){
  const desk=el('details',null,'desk'),summary=el('summary','分批识别'),head=el('span'),body=el('div',null,'body');
  const label=(text,child)=>{const l=el('label',text);l.append(child);return l};
  const num=(name,val,min,max,step=1)=>Object.assign(el('input',null,name),{type:'number',value:val,min,max,step});
  const btn=(name,text)=>Object.assign(el('button',text,name),{type:'button'});
  const row=(...items)=>{const r=el('div');r.className='bq-row';r.append(...items);return r};
  const from=num('from',1,1,1),to=num('to',1,1,1),whole=btn('whole','全书'),model=el('select',null,'model'),layout=el('select',null,'layout');
  for(const [key,title] of [['dual','按语种双读'],['old','旧语与现代语对照'],['black','哥特印刷双读'],['single','单一模型']]){
   const group=el('optgroup');group.label=title;
   for(const [id,name] of Object.entries(models))if((Object.hasOwn(ScriptProof.pairs,id)?id.split('-')[0]:'single')===key)group.append(new Option(name,id));
   model.append(group)
  }
  function direction(){
   const code=ScriptProof.pairs[model.value]?.[0]||model.value;
   layout.options[1].textContent='固定双栏 · '+(ScriptProof.rtl(code)||ScriptProof.vertical(code)?'先右后左':'先左后右')
  }
  model.onchange=direction;
  for(const [key,title] of [['auto','自动排版'],['columns','固定双栏']])layout.add(new Option(title,key));
  const top=num('top',0,0,60,.1),mid=num('mid',50,20,80,.1),columns=row(label('报头高度 %',top),label('左栏宽度 %',mid));
  columns.hidden=true;layout.onchange=()=>{columns.hidden=layout.value!=='columns'};
  const skip=Object.assign(el('input',null,'skip'),{type:'checkbox',checked:true}),skipLabel=el('label');
  skipLabel.className='bq-skip';skipLabel.append(skip,'跳过已有转写的页');
  const start=btn('start','开始这一批'),pause=btn('pause','暂停'),resume=btn('resume','继续上次'),status=el('div',null,'status'),meter=el('progress',null,'progress'),note=el('p',null,'note');
  const pages=el('select',null,'pages'),jump=btn('jump','查看原页'),retry=btn('retry','重试此页'),reason=el('p',null,'reason'),pick=row(pages,jump,retry);
  meter.setAttribute('aria-label','本批已处理页数');pages.setAttribute('aria-label','本批页码和状态');status.setAttribute('role','status');
  note.textContent='只加入待核候选，保留原转写。已核页和已有候选的页始终跳过。按整页原色识别，局部框选和透印处理请单页操作。';
  const hint=el('small','换设备或关闭前请暂停并保存项目。重新打开后点“继续上次”，按原批次的范围和设置续读。');
  body.append(row(label('PDF 起页',from),label('末页',to),whole,label('识别方式',model),label('版面',layout)),columns,row(skipLabel),note,row(start,pause,resume),meter,status,pick,reason,hint);
  summary.append(head);desk.append(summary,body);host.replaceChildren(desk);
  let live=null,bookId='',lastConfig='',queue={};
  const byId=id=>document.getElementById(id);
  const key=b=>b&&(b.sha256||b.key||'book')+'-'+b.pages.length;
  const signature=(id,q)=>JSON.stringify([id,q.from,q.to,q.model,q.layout,q.top,q.mid,q.skip]);
  function syncFields(q,n,index){
   lastConfig=signature(bookId,q);from.max=to.max=n;
   from.value=q.from||Math.min(n,1+(index||0));to.value=q.to||Math.min(n,+from.value+9);
   model.value=q.model||'dual';direction();layout.value=q.layout||'auto';top.value=q.top??0;mid.value=q.mid??50;
   skip.checked=q.skip!==false;layout.onchange()
  }
  const info=(s,bad=false)=>{status.textContent=s;status.classList.toggle('bq-error',bad)};
  const busy=()=>!!live;
  // 翻页会重绘单页识别按钮。捕获阶段拦截可同时覆盖鼠标、键盘及由“换用模型”触发的 click()。
  const manual='#m1-ocr,#pr-run,#ink-run,#m1-compareOcr,#m1-runCurve,#m1-readBatch';
  document.addEventListener('click',e=>{
   if(live&&e.target.closest?.(manual)){e.preventDefault();e.stopImmediatePropagation();desk.open=true;info('请先暂停分批识别，再试读单页。',true)}
  },true);
  function lock(on){
   for(const e of document.querySelectorAll(manual)){
    e.classList.toggle('bq-wait',on);
    if(on)e.setAttribute('aria-disabled','true');else e.removeAttribute('aria-disabled')
   }
   for(const e of [from,to,model,layout,top,mid,whole,skip,start,pages,jump,retry])e.disabled=on;
   pause.hidden=!on;resume.hidden=on||!queue.marks?.includes('P');
  }
  function details(){
   const p=+pages.value,err=queue.errors?.find(e=>e[0]===p);
   reason.hidden=!err;reason.textContent=err?'第 '+p+' 页未写入候选。'+err[1]:'';
   retry.hidden=!err
  }
  function draw(){
   const q=queue,m=q.marks||'',pending=(m.match(/P/g)||[]).length,done=(m.match(/D/g)||[]).length,fail=q.errors?.length||0;
   head.textContent=m?'第 '+q.from+'–'+q.to+' 页 · '+(live?'识别中':pending?'待续':'已结束')+' '+(m.length-pending)+' / '+m.length+(fail?' · 失败 '+fail:''):'本机离线';
   meter.hidden=pick.hidden=!m;meter.max=m.length||1;meter.value=m.length-pending;
   if(!live){
    const last=+pages.value;pages.replaceChildren();
    for(let i=0;i<m.length;i++)pages.add(new Option('第 '+(q.from+i)+' 页 · '+state[m[i]],q.from+i));
    if(fail)pages.value=q.errors[0][0];
    else if(last>=q.from&&last<=q.to)pages.value=last;
    else if(pending)pages.value=q.from+m.indexOf('P');
    if(m.length)info(models[q.model]+' · '+(q.layout==='columns'?'双栏 '+q.top+'% / '+q.mid+'%':'自动排版')+'。新增候选 '+done+' 页，跳过 '+(m.length-pending-done-fail)+' 页，待识别 '+pending+' 页，失败 '+fail+' 页。',!!fail);
    else info('建议先试几页，查看原图和候选后再扩大页码范围。');
    details()
   }
   lock(!!live)
  }
  function refresh(){
   const {book,index,queue:q={}}=api.get();
   if(!book?.pages?.length){desk.hidden=true;return}
   desk.hidden=false;
   const n=book.pages.length,next=key(book);
   if(live){if(next===bookId)return;cancel()}
   if(!validate(q,n)){info('批次记录异常，请核对项目文件。',true);return}
   const config=signature(next,q);
   if(bookId===next&&lastConfig===config&&queue.marks===q.marks&&JSON.stringify(queue.errors)===JSON.stringify(q.errors))return;
   bookId=next;queue=q;
   if(config!==lastConfig)syncFields(q,n,index);
   draw()
  }
  const clone=q=>({...q,errors:q.errors.map(e=>e.slice())});
  function cancel(){
   const job=live;if(!job)return;
   live=null;job.controller.abort();draw()
  }
  function skipped(row,q){
   if(row.checked)return 'V';
   if(api.has(row.pdf))return 'C';
   if(q.skip&&row.text?.trim())return 'T';
   return ''
  }
  async function run(action){
   if(live)return;
   const {book,queue:prior={}}=api.get();
   if(!book||key(book)!==bookId||!validate(prior,book.pages.length))return refresh();
   if(window.cancelPageOCR||byId('m1-ocr')?.disabled||byId('pr-run')?.disabled)return info('请等本页显示、单页识别或框选结束后再开始。',true);
   let q,only=0;
   if(action==='new'){
    if(!from.checkValidity()||!to.checkValidity()||+from.value<1||+from.value>+to.value||+to.value>book.pages.length)
     return info('请核对起止页，当前共有 '+book.pages.length+' 页。',true);
    if(layout.value==='columns'&&(!top.value||!mid.value||!top.checkValidity()||!mid.checkValidity()))
     return info('报头高度为 0–60%，左栏宽度为 20–80%。',true);
    q={v:1,from:+from.value,to:+to.value,model:model.value,layout:layout.value,
     top:layout.value==='columns'?+top.value:0,mid:layout.value==='columns'?+mid.value:50,
     skip:skip.checked,marks:'P'.repeat(+to.value-+from.value+1),errors:[]};
    if(prior.marks&&(/[PF]/.test(prior.marks))&&!confirm('本批还有待处理或失败的页。开始新批次将替换进度，已存的候选和转写保留。继续吗？'))return
   }else{
    if(!prior.marks)return;
    q=clone(prior);
    if(action==='retry'){
     only=+pages.value;if(q.marks[only-q.from]!=='F')return
    }else if(!q.marks.includes('P'))return
   }
   syncFields(q,book.pages.length,0);
   const job=live={controller:new AbortController()},signal=job.controller.signal;
   const valid=()=>live===job&&key(api.get().book)===bookId;
   const touch=()=>{queue=clone(q);api.set(clone(q));draw()};
   const options=ScriptProof.pairs[q.model]||[q.model],settings={layout:q.layout,top:q.top,mid:q.mid};
   let fatal='';
   try{
    touch();
    for(let idx=0;idx<q.marks.length;idx++){
     const page=q.from+idx;
     if(!valid())return;
     if(only?only!==page:q.marks[idx]!=='P')continue;
     let mark=skipped(api.get().book.pages[page-1],q),failure='';
     if(!mark){
      info('正在读取第 '+page+' 页…');
      try{
       const c=await api.canvas(page);
       if(!valid())return;
       const out=await window.FrakturEngine.run(c,{...settings,models:options,signal,progress:s=>{if(live===job)info('第 '+page+' 页 · '+s)}});
       if(!valid())return;
       if(!out?.length||!out.some(r=>r.text?.trim()))throw Error('未读到文字，请检查原图或空白页。');
       if(out.some(r=>r.text.length>30000))throw Error('单页超过三万字符，请分栏复核。');
       mark=skipped(api.get().book.pages[page-1],q);
       if(!mark){
        if(out.length===2){
         const [a,b]=out.map(m=>ScriptProof.units(m.text,ScriptProof.east(m.code)).length);
         if(a+b>11000||a*b>7500000)throw Error('本页字词太密，请按栏分开识别。')
        }
        const saved={...settings};
        if(settings.layout==='auto'){
         try{await NoteScan.detect(c,out,{raw:true,signal,progress:s=>{if(live===job)info('第 '+page+' 页 · '+s)}})}
         catch(e){if(signal.aborted)throw e;saved.noteScanFailed=true}
         if(!valid())return;
        }
        if(await api.result(page,out,saved,c)===false)throw Error('未保存候选，请查看原页。');
        mark='D'
       }
      }catch(e){
       mark='F';failure=(String(e?.message||'识别失败').replace(/\s+/g,' ').trim()||'识别失败').slice(0,170)
      }
     }
     if(!valid())return;
     q.errors=q.errors.filter(e=>e[0]!==page);
     if(mark==='F')q.errors.push([page,failure]);
     q.marks=q.marks.slice(0,idx)+mark+q.marks.slice(idx+1);
     touch();
     if(mark==='D'||mark==='F'||idx%12===11)await new Promise(resolve=>setTimeout(resolve,0))
    }
   }catch(e){fatal=e.message||'批次未能保存，请核对项目容量。'}
   finally{
    if(live===job){live=null;draw();if(fatal)info(fatal,true)}
   }
  }
  whole.onclick=()=>{from.value=1;to.value=from.max};
  start.onclick=()=>run('new');pause.onclick=cancel;resume.onclick=()=>run('resume');
  pages.onchange=details;retry.onclick=()=>run('retry');
  jump.onclick=()=>{if(!live&&pages.value)api.jump(+pages.value)};
  window.addEventListener('pagehide',cancel);
  refresh();
  return {refresh,cancel,busy}
 }
 window.BookQueue=Object.freeze({mount,validate})
})();

window.bindNoteReader=function bindNoteReader($,current){
 'use strict';
 const id=k=>document.getElementById('fn-'+k), t=$('text');
 let task,cache;
 // 只有相邻两页可以互引。键入和翻页时复用其余页的结果，导出时按最新全书重新计算。
 function analyze(){
   const {book}=current(),result=InlineNotes.analyze(book.pages);
   cache={book,result,keys:book.pages.map(p=>[p.text,p.noteHints])};
   return result;
 }
 function preview(){
   const {book}=current();
   if(cache?.book!==book||cache.keys.length!==book.pages.length)return analyze();
   const pages=book.pages,dirty=[];
   for(let i=0;i<pages.length;i++)if(cache.keys[i][0]!==pages[i].text||cache.keys[i][1]!==pages[i].noteHints)dirty.push(i);
   if(!dirty.length)return cache.result;
   if(pages.length<12||dirty.length>1)return analyze();
   const i=dirty[0],a=Math.max(0,i-4),b=Math.min(pages.length,i+5);
   const local=InlineNotes.analyze(pages.slice(a,b));
   for(let j=Math.max(0,i-2);j<=Math.min(i+2,pages.length-1);j++){
     const page=local[j-a];page.index=j;
     for(const pair of page.pairs)pair.origin+=a;
     cache.result[j]=page;
   }
   cache.keys[i]=[pages[i].text,pages[i].noteHints];
   return cache.result;
 }
 const status=(text,error=false)=>{id('status').textContent=text;id('status').classList.toggle('fn-warn',error)};
 function report(list){
   const count=list.filter(p=>p.text.trim()).length;
   const matched=list.reduce((n,p)=>n+p.pairs.length,0);
   const pending=list.reduce((n,p)=>n+p.pending.length,0);
   return {count,matched,pending,warning:[count<list.length?(list.length-count)+' 页没有转写':'',pending?pending+' 处待核，保留原文':''].filter(Boolean).join('，')};
 }
 function view(list){
   const {index}=current(),page=list[index],data=report(list);
   id('count').textContent=data.count+' / '+list.length+' 页有文字 · 全书配对 '+data.matched+' 处';
   const corrected=page?.years.length?'本页有 '+page.years.length+' 处年份复读结果，请核对。':'';
   status(corrected+(data.warning||(corrected?'':'复制和下载包含已转写的原文与文中注。')),!!data.warning||!!corrected);
   id('copy').disabled=id('txt').disabled=!data.count;
   id('this').disabled=!page?.plain;
   id('more').querySelector('summary').textContent='预览与核对注号 · 本页配对 '+(page?.pairs.length||0)+' 处';
   if(!page||!id('more').open)return;
   const panel=id('preview');panel.innerHTML=page?.html||(page?.text?.trim()?'本页的脚注已并入前页。':'本页没有转写文字。请先识别并采用底稿。');
   const box=id('list');box.replaceChildren();
   function jump(i,a,b){
     if(i!==current().index){$('page').value=i;$('page').dispatchEvent(new Event('change'))}
     t.focus({preventScroll:true});t.setSelectionRange(a,b);
     t.scrollIntoView({block:'center'});
     const ratio=a/Math.max(1,t.value.length);t.scrollTop=Math.max(0,t.scrollHeight*ratio-t.clientHeight*.35);
   }
   const link=(s,fn)=>{const b=el('button',s);b.type='button';b.onclick=fn;return b};
   const first=new Map();
   for(const r of page.pairs)if(r.origin===index&&!first.has(r.id))first.set(r.id,r.from);
   const order=e=>e.role==='year'||e.year?(first.get(e.note||e.id)??e.from)+.5:e.from;
   for(const entry of [...page.pairs,...page.pending,...page.years].sort((a,b)=>order(a)-order(b))){
     const row=el('div',null,'fn-item');
     if(entry.role==='year'){
       row.append(el('span','原注 '+entry.note+' · 年份复读 '+entry.old+' → '+entry.id+'（仅阅读稿）'),link('定位',()=>jump(index,entry.from,entry.to)));
     }else if(entry.text){
       const label=el('span','原注 '+entry.id+(entry.origin!==index?' · 第 '+(entry.origin+1)+' 页':''));
       label.append(el('small',entry.text,'fn-excerpt'));
       row.append(label,
        link('正文',()=>jump(index,entry.from,entry.to)),link('原注',()=>jump(entry.origin,entry.at,entry.end)));
     }else{
       row.classList.add('fn-missed');
       row.append(el('span',(entry.id?'原注 '+entry.id+' · ':'')+entry.reason),link('定位',()=>jump(index,entry.from,entry.to)));
     }
     box.append(row);
   }
   if(!page.pairs.length&&!page.pending.length&&!page.years.length)box.textContent='本页没有找到可配对的编号。';
 }
 function refresh(){clearTimeout(task);view(preview())}
 function schedule(){clearTimeout(task);task=setTimeout(refresh,160)}
 async function copy(all){
   const list=analyze(),chosen=all?list:[list[current().index]];
   const data=report(chosen),parts=chosen.filter(p=>p.plain);
   if(!parts.length)return status('请先导入有文字的 PDF，或识别并采用转写。',true);
   const text=parts.map(p=>p.plain).join('\n\n');
   const html=parts.map(p=>'<div style="white-space:pre-wrap;line-height:1.75">'+p.html+'</div>').join('<br>');
   let written=false;
   try{
     await navigator.clipboard.write([new ClipboardItem({
       'text/plain':new Blob([text],{type:'text/plain'}),
       'text/html':new Blob([html],{type:'text/html'})
     })]);written=true;
   }catch{
     const handler=e=>{if(e.clipboardData){e.preventDefault();e.clipboardData.setData('text/plain',text);e.clipboardData.setData('text/html',html)}};
     document.addEventListener('copy',handler);
     try{written=document.execCommand('copy')}catch{}finally{document.removeEventListener('copy',handler)}
     if(!written)try{await navigator.clipboard.writeText(text);written=true}catch{}
   }
   status(written?'已复制 '+parts.length+' 页'+(data.warning?'。'+data.warning:'。'):'浏览器没有允许复制，请下载 TXT 文件。',!written||!!data.warning);
 }
 function mark(role){
   const {book,index}=current(),page=book.pages[index];
   let from=t.selectionStart,to=t.selectionEnd;
   const value=id('id').value.normalize('NFKC').trim();
   if(!page.text.trim())return status('请先填写或采用转写。',true);
   if(role!=='remove'&&!/^(?:[1-9]\d{0,2}|\*{1,3}|†|‡)$/.test(value))return status('请填写 1 至 999 的原注号或星号、剑号。',true);
   if(role!=='remove'&&(to-from>12||/[\r\n]/.test(t.value.slice(from,to))))return status('只选中注号。注号缺失时把光标放在引用位置。',true);
   if(role==='def'&&t.value.slice(t.value.lastIndexOf('\n',from-1)+1,from).trim())return status('脚注需要另起一行。请选择行首的注号。',true);
   const old=InlineNotes.marks(page);
   const keep=old.filter(m=>m.role==='edge'||m.role==='break'||m.role==='join'||m.to<from||m.from>to);
   if(role==='remove'&&keep.length===old.length)return status('此处没有附加标记。直接在原文中修改普通注号即可。',true);
   if(role!=='remove'){
     if(keep.length>=400)return status('本页标记过多，请分开处理。',true);
     keep.push({from,to,id:value,role});
   }
   page.noteHints=keep;window.changed?.();refresh();
   status(role==='remove'?'已撤销这处标记，转写未改。':'已记录原注 '+value+' 的'+(role==='ref'?'正文位置。':'脚注位置。')+'请核对预览。');
 }
 id('copy').onclick=()=>copy(true);
 id('this').onclick=()=>copy(false);
 id('txt').onclick=()=>{
   const list=analyze(),text=list.map(p=>p.plain).filter(Boolean).join('\n\n');
   if(!text)return status('没有可下载的转写。',true);
   save('\ufeff'+text.replace(/\r?\n/g,'\r\n'),current().book.key+'.inline.txt','text/plain;charset=utf-8');
   const msg=report(list).warning;status('已生成 TXT。'+msg,!!msg);
 };
 for(const role of ['ref','def','remove'])id(role).onclick=()=>mark(role);
 id('more').addEventListener('toggle',refresh);
 t.addEventListener('input',schedule);
 return {refresh,analyze};
};

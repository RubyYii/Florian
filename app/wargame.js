'use strict';
(() => {
 let frame=rootEl('war-view');
 const open=rootEl('war-full'), panel=rootEl('war-notes');
 const base=open.getAttribute('href'), query=rootEl('war-query'), results=rootEl('war-results');
 // On disk Chrome requires local file access for the bundled scripts and styles.
 if(location.protocol==='file:')frame.sandbox.add('allow-same-origin');
 let cursor='', refs=[], mounted=false;
 // The bookmark channel only accepts a date and a replay token.
 const valid=value=>{
   if(typeof value!=='string'||value.length>32)return false;
   const m=/^(1916-(?:(?:07|08|10)-(?:0[1-9]|[12]\d|3[01])|09-(?:0[1-9]|[12]\d|30)|11-(?:0[1-9]|1[0-8])))(?:\/(?:notes|atlas|h(?:[0-9]|1[0-9]|2[0-3])|[A-Z][A-Z0-9]{1,11}(?:\.\d+)?))?$/.exec(value);
   return !!m;
 };
 function address(){return base+(cursor?'#'+cursor:'')}
 function tell(action){if(mounted)frame.contentWindow?.postMessage('florian.somme.'+action,'*')}
 addEventListener('message',event=>{
   if(!mounted||event.source!==frame.contentWindow||event.data?.kind!=='florian.somme.cursor'||!valid(event.data.pos))return;
   cursor=event.data.pos;open.setAttribute('href',address());
 });
 function visible(active){
   if(!active){tell('pause');if(panel.open)panel.close();window.WarDesk?.hide();return}
   if(!mounted){
    mounted=true;
    frame.onload=()=>window.WarDesk?.connect(frame);
    frame.src=address();
   }else {requestAnimationFrame(()=>tell('resize'));window.WarDesk?.refresh()}
 }
 function prepare(saved){
   failIf(saved!==undefined&&!valid(saved),'兵棋回放的日期或记录编号无效。');
   return ()=>{
    if(panel.open)panel.close();
    tell('pause');mounted=false;cursor=saved||'';
    // Replace the browsing context so a queued message from the old project cannot overwrite the bookmark.
    const fresh=frame.cloneNode(false);fresh.removeAttribute('src');
    frame.replaceWith(fresh);frame=fresh;
    open.setAttribute('href',address());
   };
 }
 window.Wargame=Object.freeze({visible,prepare,snapshot:()=>cursor,pause:()=>tell('pause'),readProject});
 function readProject(){
   const reader=Reader.snapshot();
   window.Shelf.observe?.();
   const shelf=Shelf.snapshot(),stale=new Set(shelf.suspended||[]),list=[],origin=new Map();
   const real=reader.book&&!reader.sample?reader.book:null;
   function addPages(b,desk){
     for(const page of b.pages){
       if(!page.checked||!page.text?.trim())continue;
       if(desk===2){
          if(window.ShelfSource&&stale.has(ShelfSource.id(b,page)))continue;
          if(Reader.shelfStale?.(b,page))continue;
          if(real&&b.sha256===real.sha256&&b.key===real.key&&!b.selection){
            const current=real.pages[page.pdf-1];
            if(!current?.checked||current.text!==page.text||current.printed!==page.printed)continue;
          }
       }
       const key=JSON.stringify([b.key,b.sha256,page.pdf,page.printed,page.text]);
       if(origin.has(key)){origin.get(key).label='01、02 · 已核原文';continue}
       const item={label:desk===1?'01 · 已核原文':'02 · 书架原文',name:[b.title,b.edition,'PDF '+page.pdf,page.printed&&'印页 '+page.printed].filter(Boolean).join('　'),text:page.text,hash:b.sha256,type:'quote'};
       list.push(item);origin.set(key,item);
     }
   }
   if(real)addPages(real,1);
   if(!shelf.pack)for(const book of shelf.books)addPages(book,2);
   for(const c of Sources.snapshot()){
     list.push({label:'03 · 资料卡',name:[c.source,c.stage,c.date,c.place].filter(Boolean).join('　'),text:c.text||'',context:[c.date,c.place,c.size,c.land].filter(Boolean).join(' '),place:c.place,url:c.url,type:c.kind==='手录摘文'?'quote':'lead'});
   }
   return list;
 }
 function display(){
   const word=query.value.trim().toLowerCase();
   const all=word?refs.filter(x=>(x.name+'\n'+x.text).toLowerCase().includes(word)):refs;
   rootEl('war-count').textContent=all.length+' 条'+(all.length>60?'，显示前 60 条':'');
   results.replaceChildren();
   if(!all.length){
     results.append(el('p',refs.length?'当前项目未找到相符的原文或资料卡。':'没有可对读的材料。可先在 01 核对转写、在 02 放入书架或在 03 添加资料卡。'));
   }
   for(const item of all.slice(0,60)){
     const box=el('details'),head=el('summary',item.label+'　'+item.name),p=el('p');
     const index=word?item.text.toLowerCase().indexOf(word):-1;
     if(index===-1)p.textContent=item.text;
     else p.append(item.text.slice(0,index),el('mark',item.text.slice(index,index+word.length)),item.text.slice(index+word.length));
     box.append(head,p);results.append(box);
   }
   results.scrollTop=0;
 }
 rootEl('war-library').onclick=()=>{
   tell('pause');refs=readProject();query.value='';display();panel.showModal();query.focus();
 };
 rootEl('war-close').onclick=()=>panel.close();
 panel.addEventListener('close',()=>{
   // A delayed close event may follow a second open within a single frame.
   if(panel.open)return;
   refs=[];results.replaceChildren();query.value='';
 });
 query.oninput=display;
})();

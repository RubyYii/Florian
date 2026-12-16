'use strict';
// One explicit query authorises one fan-out. No material or current map text is used as a query.
globalThis.WarSearch=(root,{link,btn,msg,collect,quote})=>{
 const $=rootEl,local=!!document.querySelector('meta[name="local-assistant"]')&&location.hostname==='127.0.0.1';
 const archives=globalThis.WarArchives||[],academic=globalThis.WarAcademic||[],all=archives.concat(academic);
 const access={googlebooks:'Google 图书',wos:'Web of Science · 文献',jcr:'JCR · 期刊目录',tna:'英国档案馆 · Discovery',nara:'美国档案馆 · NARA'};
 const notice='This product uses the National Archives Catalog API but is not endorsed or certified by the National Archives and Records Administration.';
 root.innerHTML=`
  <h3>联合检索</h3>
  <p>仅向所选来源发送下方检索词，不上传项目或原件。每项最多列出 5 条，书目、百科导言和档案目录只作线索。订阅全文需在原站查阅。</p>
  <div class="wr-flex wr-search"><input type="search" maxlength="200" id="ws-q" aria-label="公开检索词" placeholder="公开检索词，例如 Somme 1916"><button id="ws-run" class="strong">确认联网检索</button><button id="ws-stop" disabled>停止</button></div>
  <div class="wr-flex" id="ws-groups"></div>
  <details id="ws-sources"><summary id="ws-total"></summary><div class="wr-sources"></div></details>
  <details><summary>原站与授权入口</summary><p id="ws-access-info"></p><div id="ws-access"></div><div id="ws-links"></div></details>
  <label id="ws-bind" hidden><input type="checkbox" id="ws-assign"> 收录或摘文时关联到 <b id="ws-record"></b></label>
  <div role="status" id="ws-status"></div><div id="ws-results"></div>`;
 const input=$('ws-q'),out=$('ws-results'),status=$('ws-status'),pick=root.querySelector('.wr-sources');
 const choices=new Map(),searchable=all.filter(s=>s.search);
 const selected=()=>searchable.filter(s=>choices.get(s.id).checked);
 const total=()=>{
  $('ws-total').textContent='已选 '+selected().length+' / '+searchable.length+' 个公开检索项 · 逐项选择';
  $('ws-run').disabled=!!current||!selected().length;
 };
 let current=null;
 function stop(){
  if(current){
   const job=current;current=null;job.stop.abort();
   for(const s of out.querySelectorAll('[data-loading]'))s.textContent='已停止';
   status.textContent='已停止。已返回的公开结果保留至下次查询。';
  }
  out.querySelectorAll('[data-licensed]').forEach(x=>x.remove());
  $('ws-stop').disabled=true;total();
 }
 const reset=()=>{stop();out.replaceChildren();status.textContent='';input.value='';links()};
 const groups=[['常用',s=>s.default!==false],['档案与馆藏',s=>archives.includes(s)],['出版机构',s=>s.group==='crossref'],['百科',s=>s.id.startsWith('wiki-')],['全部公开',()=>true],['清空',()=>false]];
 for(const [name,filter] of groups)$('ws-groups').append(btn(name,()=>{for(const s of searchable)choices.get(s.id).checked=filter(s);total()}));
 for(const s of searchable){
  const box=el('label'),c=el('input');c.type='checkbox';c.value=s.id;c.checked=s.default!==false;c.onchange=total;
  choices.set(s.id,c);box.append(c,' '+s.name,el('small',s.note));pick.append(box);
 }
 $('ws-access-info').textContent=local?'下列接口按次确认，使用本机预先配置的授权。JCR 仅查刊名、ISSN 或出版社。Google 图书单独展示，启用时向 Google 加载标识。':'Google 图书、Web of Science、JCR、英国 Discovery、美国 NARA 的接口仅在本机服务配置授权后可用。下方可直接去原站。ProQuest 可导出 RIS，在补充文献中导入。';
 function links(){
  const block=$('ws-links');block.replaceChildren();
  for(const s of all.filter(s=>!s.search)){
   let url;try{url=s.link(input.value.trim())}catch{continue}
   const row=el('div');row.append(link(url,s.name+' ↗'),el('small',s.note));block.append(row);
  }
 }
 const bind=id=>{$('ws-bind').hidden=!id;$('ws-assign').checked=false;$('ws-record').textContent=id};
 const assigned=()=>$('ws-assign').checked?$('ws-record').textContent:'';
 function itemCard(item,s,restricted){
  const card=el('article');
  const title=el('h4');title.append(link(item.url,item.title));card.append(title);
  card.append(el('small',[item.source,item.year].filter(Boolean).join('　')),el('p',item.detail||item.doi||''));
  if(!restricted){
   const keep=btn('收为线索',()=>{
    if(collect(item,s.name,assigned())){keep.disabled=true;keep.textContent='已收录'}
   });
   card.append(keep,btn('核原件后另录',()=>quote(item,s.name,assigned())));
  }
  return card;
 }
 async function licensed(id){
  const q=input.value.trim();
  if(!q)return msg('请先填写检索词。');
  if(!confirm('仅向 '+access[id]+' 发送“'+q+'”。将使用本机已配置的权限和额度，确认此次检索？'))return;
  stop();out.replaceChildren();msg('');
  const job=current={stop:new AbortController()},block=el('div');
  block.dataset.licensed=id;out.append(block);
  status.textContent='正在通过本机授权接口检索…';$('ws-stop').disabled=false;total();
  const timer=setTimeout(()=>job.stop.abort(),19000);
  try{
   if(id==='googlebooks'){
    const logo=el('img');logo.alt='Powered by Google';logo.referrerPolicy='no-referrer';
    logo.src='https://books.google.com/googlebooks/images/poweredby.png';
    block.append(logo,el('h3','Google Books search results'),el('p',q));
    await logo.decode();
   }
   if(id==='nara')block.append(el('p',notice));
   const r=await fetch('war-query',{method:'POST',headers:{'Content-Type':'application/json','x-florian':'preview'},body:JSON.stringify({id,q}),referrerPolicy:'no-referrer',credentials:'omit',redirect:'error',signal:job.stop.signal});
   const data=await r.json();if(current!==job)return;
   if(!r.ok)throw Error(data.error||'本机接口不可用');
   status.textContent=access[id]+'　'+data.items.length+' 条。只供查阅，关闭后清空。';
   for(const item of data.items)block.append(itemCard(item,{name:access[id]},true));
  }catch(e){
   if(current===job)status.textContent=job.stop.signal.aborted?'授权查询超时。':e instanceof DOMException?'授权服务或官方标识无法连接，请到原站。':e.message;
  }finally{
   clearTimeout(timer);
   if(current===job){current=null;$('ws-stop').disabled=true;total()}
  }
 }
 if(local)for(const [id,name] of Object.entries(access)){
  const b=btn(id==='googlebooks'?'Google 图书 · Search Books':name,()=>licensed(id));b.dataset.provider=id;$('ws-access').append(b);
 }
 if(local)$('ws-access').append(el('small',notice));
 async function search(){
  if(current)return;
  const q=input.value.trim(),sources=selected();
  if(!q||!sources.length)return msg('请填写公开检索词并选择来源。');
  if(!confirm('确认只发送检索词“'+q+'”到以下来源？\n'+sources.map(x=>x.name).join('、')+'\n出版机构与 JSTOR 的书目经 Crossref 查询。'))return;
  const job=current={stop:new AbortController()};msg('');total();$('ws-stop').disabled=false;
  $('ws-sources').open=false;out.replaceChildren();
  let n=0,failed=0,found=0;
  const tick=()=>{status.textContent='“'+q+'”　已查 '+n+' / '+sources.length+' 项 · 返回 '+found+' 条 · 未连通或受限 '+failed+' 项'};
  tick();
  const waiting=sources.map(s=>{
   const block=el('details'),head=el('summary',s.name+'　'),progress=el('span','等待查询');
   block.dataset.site=s.id;progress.dataset.loading='';head.append(progress);block.append(head,el('p',s.note));
   let url;try{url=s.link(q)}catch{}
   if(url)block.append(link(url,'到原站核对 ↗'));
   out.append(block);return {s,progress,block};
  });
  const locked=new Set();
  async function worker(){
   while(current===job){
    const i=waiting.findIndex(x=>!x.s.group||!locked.has(x.s.group));
    if(i<0)return;
    const {s,progress,block}=waiting.splice(i,1)[0];if(s.group)locked.add(s.group);
    progress.textContent='查询中';
    const controller=new AbortController(),abort=()=>controller.abort();
    const timer=setTimeout(abort,16000);job.stop.signal.addEventListener('abort',abort,{once:true});
    try{
     const items=await s.search(q,{signal:controller.signal,fetch:(url,opts)=>fetch(url,{...opts,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:controller.signal})});
     if(current!==job)return;
     if(!Array.isArray(items)||items.some(x=>!x.title||!WarEvidence.http(x.url)))throw Error('目录结果缺少可核对的原站链接');
     progress.textContent=items.length?items.length+' 条':'未命中';
     if(items.length&&!found)block.open=true;
     found+=items.length;
     for(const item of items)block.append(itemCard(item,s,false));
    }catch(e){
     if(current!==job)return;
     failed++;progress.textContent='未取得结果';
     block.append(el('p',controller.signal.aborted?'请求超时，请稍后重试。':e instanceof TypeError?'网络、跨域或访问限制，无法核实。':String(e.message||e).slice(0,210),'wr-warning'));
    }finally{
     clearTimeout(timer);job.stop.signal.removeEventListener('abort',abort);locked.delete(s.group);
     if(current===job){delete progress.dataset.loading;n++;tick()}
    }
   }
  }
  await Promise.all(Array.from({length:4},worker));
  if(current===job){current=null;$('ws-stop').disabled=true;total()}
 }
 input.oninput=links;input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)search()};
 $('ws-run').onclick=search;$('ws-stop').onclick=stop;
 links();total();return {stop,reset,bind};
};

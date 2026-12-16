'use strict';
(()=>{
 const E=WarEvidence,$=rootEl,dlg=el('dialog');
 dlg.id='war-review';dlg.setAttribute('aria-labelledby','wr-title');
 dlg.innerHTML=`
 <header><div><h2 id="wr-title">史料校正</h2><span id="wr-location"></span></div>
 <button id="wr-close">返回推演</button></header>
 <nav aria-label="史料校正工作区">
 <button data-page="review">对读校正</button><button data-page="docs">补充文献</button><button data-page="online">联合检索</button><button data-page="log">校订记录</button></nav>
 <div class="wr-body">
 <div id="wr-msg" role="status" hidden></div>
 <div id="wr-review">
  <div class="wr-flex"><label>定位记录 <input type="search" id="wr-filter" maxlength="80" placeholder="编号、日期、地名等"></label>
  <button id="wr-current">当前步</button><button id="wr-all">全部候选</button>
  <label><input type="checkbox" id="wr-near"> 包括仅相关材料</label>
  <label><input type="checkbox" id="wr-conflict"> 只看待核分歧</label></div>
  <div id="wr-status"></div><div id="wr-queue"></div>
  <div id="wr-compare"></div>
 </div>
 <div id="wr-docs" hidden>
  <h3>录入摘文或线索</h3>
  <p>01 已核转写、02 书架原文和 03 资料卡会自动参与对读。扫描 PDF 先在 01 识别并核对。也可在这里导入 UTF-8 文本或 RIS 书目。</p>
  <div class="wr-flex"><label class="choose">导入 TXT / RIS<input type="file" accept=".txt,.ris" id="wr-file"></label><span id="wr-filename"></span></div>
  <div id="wr-ris" hidden></div>
  <label>出处与定位 <input id="wr-ref" maxlength="700" placeholder="作者、版本、页码或档号。个人说明请标明提供者"></label>
  <label>原页链接（可选）<input type="url" id="wr-url" maxlength="1800" placeholder="https://"></label>
  <label>原文或说明<textarea rows="5" id="wr-text" maxlength="500000" placeholder="每条记录一行，保留原载日期、时刻及统计范围。可用已有记录号定位。"></textarea></label>
  <div class="wr-flex"><label>对应编号（可选） <input id="wr-target" maxlength="24" placeholder="留空自动匹配"></label>
  <button id="wr-bind">取当前编号</button></div>
  <label><input type="checkbox" id="wr-checked"> 已对照原件，出处可复核，摘文与原件一致</label>
  <p>未勾选的说明只作待核线索。长段、跨日或多处时刻请分别摘录，不要自行补全时间。</p>
  <button class="strong" id="wr-add">确认收录并比对</button>
  <h3 id="wr-list-title"></h3>
  <div class="wr-flex"><label><input type="checkbox" id="wr-unlinked"> 仅看待定位材料</label>
  <label>查找补录 <input id="wr-find-doc" type="search" maxlength="100" placeholder="摘记编号、出处或原文"></label></div>
  <div id="wr-list"></div>
 </div>
 <div id="wr-online" hidden></div>
 <div id="wr-log" hidden>
  <div class="wr-flex"><label><input type="checkbox" id="wr-layer" checked> 显示个人校订</label>
  <button id="wr-export">导出校订记录</button></div>
  <p>只影响本项目中的记录卡、小时筛选和算子。独立窗口、影片、原图位置和逐步次序始终保留原版。校订保留采用时的摘录，原稿有改动时请复核。</p>
  <div id="wr-history"></div>
 </div>
 </div>
 <footer><span id="wr-foot"></span><span id="wr-scroll" hidden>下方还有内容 ↓</span><span>仅在本机处理文献 · 请保存项目</span></footer>`;
 document.body.append(dlg);
 const scrollArea=dlg.querySelector('.wr-body');
 const scrollHint=()=>{$('wr-scroll').hidden=scrollArea.scrollTop+scrollArea.clientHeight>=scrollArea.scrollHeight-4};
 scrollArea.addEventListener('scroll',scrollHint,{passive:true});
 const observer=new ResizeObserver(scrollHint);
 for(const view of [scrollArea,...scrollArea.children])observer.observe(view);
 let state=E.blank(),index=E.makeIndex([]),port,docs=[],result={matches:[]},focus='',page='review',revision=0,ris=[],fileTicket=0,online;
 const msg=s=>{$('wr-msg').hidden=!s;$('wr-msg').textContent=s;if(s)dlg.querySelector('.wr-body').scrollTop=0};
 const btn=(title,fn,cls='')=>{const b=el('button',title,cls);b.type='button';b.onclick=fn;return b};
 const link=(url,title='查阅原页 ↗')=>{
  if(!E.http(url))return el('span','');
  const a=el('a',title);a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';return a;
 };
 const raw=(r,k)=>k==='time'?r.t:k==='people'?r.count||'未载单项人数':'原记录保留';
 const val=(k,v)=>k==='people'?v+' 人':v;
 const active=()=>E.active(state,index);
 const idNow=()=>Wargame.snapshot().split('/')[1]||'';
 function post(){
  const items=[];
  if($('wr-layer').checked)for(const [id,p] of active())items.push({id,time:p.time?.value||'',people:p.people?.value||'',note:!!p.note});
  port?.postMessage({items});
 }
 function sync(){
  const a=active(),n=result.matches.filter(c=>!c.related).length;
  $('wr-foot').textContent='候选 '+n+' 条 · 已校订 '+a.size+' 条'+($('wr-layer').checked?'':' · 正在看原版');
  $('war-review-open').textContent='自动校正'+(n?' · '+n:'');
  $('wr-location').textContent='地图停在　'+(Wargame.snapshot()||'载入中');
 }
 function refresh(){
  if(!index.rows.length)return;
  const refs=Wargame.readProject().map(r=>({
    type:r.type,ref:(r.label+'　'+r.name+(r.hash?'　SHA-256 '+r.hash:'')).slice(0,700),text:r.text,context:r.context||'',place:r.place||'',url:E.http(r.url)?r.url:''
  }));
  docs=state.docs.concat(refs);
  result=E.scan(index,docs);sync();
 }
 function commit(patch){
  const next={...state,...patch};
  try{E.check(next)}catch(e){msg(e.message);return false}
  state=next;revision++;changed();refresh();post();return true;
 }
 function show(tab){
  if(page==='online'&&tab!=='online')online?.stop();
  page=tab;msg('');
  for(const b of dlg.querySelectorAll('nav button')){
   const on=b.dataset.page===tab;b.setAttribute('aria-pressed',String(on));$('wr-'+b.dataset.page).hidden=!on;
  }
  dlg.querySelector('.wr-body').scrollTop=0;
  if(tab==='review')compare();
  if(tab==='docs')materials();
  if(tab==='online')online.bind(index.byId.has(focus)?focus:index.byId.has(idNow())?idNow():'');
  if(tab==='log')history();
  sync();
 }
 function select(id){
  $('wr-filter').value=id;focus=id;$('wr-conflict').checked=false;
 }
 function open(id='',tab='review'){
  Wargame.pause();refresh();select(id);
  if(!dlg.open)dlg.showModal();
  show(tab);
 }
 function go(id){dlg.close();port?.postMessage({go:id})}
 function newQuote(id,ref='',url='',text=''){
  if(($('wr-text').value||$('wr-ref').value||$('wr-url').value)&&!confirm('替换尚未收录的编辑框内容？'))return;
  clearForm();$('wr-target').value=id;$('wr-ref').value=ref.slice(0,700);$('wr-url').value=url;
  $('wr-text').value=text;show('docs');$('wr-text').focus();
 }
 function citation(box,ref,url){
  const p=el('p',ref,'wr-cite');if(url)p.append('　',link(url));box.append(p);
 }
 function compare(){
  const q=$('wr-filter').value.trim().toLowerCase(),only=$('wr-conflict').checked,container=$('wr-compare'),queue=$('wr-queue');
  const groups=new Map(),near=$('wr-near').checked;
  for(const c of result.matches){
   if(c.related&&!near)continue;
   if(!groups.has(c.id))groups.set(c.id,[]);
   groups.get(c.id).push(c);
  }
  const current=active();
  const significant=items=>E.significant(items,current.get(items[0]?.id));
  const supplements=index.rows.filter(r=>r.supplement).length;
  const chosen=index.byId.get(q.toUpperCase());
  const list=index.rows.filter(r=>{
   if(only&&!significant(groups.get(r.id)||[]))return false;
   if(!q)return groups.has(r.id);
   if(chosen)return r.id===chosen.id;
   return [r.id,r.d,r.place,...r.units,r.text].join(' ').toLowerCase().includes(q);
  });
  $('wr-status').textContent=index.rows.length?docs.length+' 份材料或页　·　'+list.length+' 条记录　·　'+Array.from(groups.values()).filter(significant).length+' 组待核分歧　·　'+(index.rows.length-supplements)+' 日内 + '+supplements+' 旁证　·　仅相关 '+result.matches.filter(c=>c.related).length+' 条'+(result.capped?'　已达比对上限，请拆分材料':''):'尚未获取地图目录，请检查版本并重新载入。';
  queue.replaceChildren();container.replaceChildren();
  if(!list.length){
   focus='';
   container.append(el('h3',q||only?'没有符合筛选条件的记录':docs.length?'尚未找到同日同名记录':'等待对读材料'),
    el('p','自动检查全部 '+index.rows.length+' 条记录，含旁证。按编号，或同日地名、番号、行动、时刻和原文匹配。未核页不会参与。可打开「包括仅相关材料」，或在「补充文献」中为待定位材料指定编号。'),
    btn('补充文献',()=>show('docs'),'strong'),btn('查公开来源',()=>show('online')));
   return;
  }
  const picker=el('select');picker.setAttribute('aria-label','选择对读记录');
  for(const r of list){
   const group=groups.get(r.id)||[];
   picker.add(new Option((significant(group)?'待核　':'')+(r.supplement?'旁证　':'')+r.d+'　'+r.id+'　'+(r.place||r.units[0]||r.t).slice(0,22)+'　('+group.length+')',r.id));
  }
  if(!list.some(r=>r.id===focus))focus=list[0].id;
  picker.value=focus;picker.id='wr-picker';
  const locate=btn('在图上查看',()=>go(focus));
  picker.onchange=()=>{focus=picker.value;locate.textContent=index.byId.get(focus).supplement?'查看旁证':'在图上查看';detail(index.byId.get(focus),groups.get(focus)||[],significant(groups.get(focus)||[]))};
  queue.append(picker,locate,btn('补录此条',()=>newQuote(focus)));
  picker.onchange();
 }
 function detail(r,items,conflict){
  const root=$('wr-compare'),a=active().get(r.id)||{},left=el('div',null,'wr-original'),right=el('div');
  root.replaceChildren();
  left.append(el('h3',(r.supplement?'旁证　':'原载　')+r.id),el('b',r.d+'　'+r.t),el('p',[r.place,...r.units].filter(Boolean).join(' · ')),el('p',r.text));
  if(r.supplement)left.append(el('p','此条仅供对读和并列注记，不纳入时序，不改动图线。','wr-limit'));
  if(r.count)left.append(el('b','算子人数栏　'+r.count));
  citation(left,[r.source,r.loc].filter(Boolean).join('　'),r.url);
  for(const e of Object.values(a)){
   left.append(el('h4','个人校订 · '+E.fields[e.field]+'　'+val(e.field,e.value)),el('p',e.quote));citation(left,e.ref,e.url);
  }
  if(!items.length)right.append(el('h3','暂无匹配材料'),el('p','可指定本条编号补录。没有可靠依据的时间、人数、位置继续留空。'));
  if(conflict){
   const summary=['所记内容有差异。请核对原文、事件范围和时制。'];
   for(const [key,label] of [['times','摘录钟点'],['counts','摘录人数']]){
    const values=Array.from(new Set(items.filter(c=>c.doc.type==='quote'&&!c.blocks.length).flatMap(c=>c[key])));
    if(values.length>1)summary.push(label+'　'+values.slice(0,7).join(' ／ ')+(values.length>7?' 等':''));
   }
   right.append(el('p',summary.join('\n'),'wr-warning'));
  }
  const more=start=>{
   for(const c of items.slice(start,start+24)){
    const art=el('article'),d=c.doc;
    art.append(el('h3',c.related?'相关材料 · 未确定为同一事件':d.type==='lead'?'待核线索':'对读材料'),el('small',c.why),el('p',c.excerpt.slice(0,1800)+(c.excerpt.length>1800?'…':''),'wr-quote'));
    citation(art,d.ref,d.url);
    const variants=[];
    for(const k of ['time','people'])if(c.offers[k]&&a[k]&&a[k].value!==c.offers[k])variants.push('与已采'+E.fields[k]+'不同');
    if(c.times.length)art.append(el('small','检出原载钟点　'+c.times.join(' ／ ')+'　·　未换算时区'));
    if(!c.related&&(c.conflicts.length||variants.length))art.append(el('p',[...c.conflicts,...variants].join(' · '),'wr-warning'));
    if(c.blocks.length)art.append(el('p',c.blocks.join(' · '),'wr-limit'));
    const actions=el('div',null,'wr-flex');
    for(const [field,v] of Object.entries(c.offers)){
     const same=a[field]?.value===v&&a[field]?.ref===d.ref&&a[field]?.quote===c.excerpt;
     const b=btn(same?'已采'+E.fields[field]:field==='note'?'并列注记':'校订'+E.fields[field]+' '+val(field,v),()=>preview(art,r,c,field,v),field==='note'?'':'strong');
     b.disabled=same;actions.append(b);
    }
    if(d.type==='lead'||c.blocks.length)actions.append(btn('核原件后另录',()=>newQuote(r.id,d.ref,d.url,d.type==='lead'?'':c.excerpt.slice(0,1800))));
    art.append(actions);right.append(art);
   }
   if(start+24<items.length){const b=btn('更多异说',()=>{b.remove();more(start+24)});right.append(b)}
  };
  more(0);
  const pair=el('div',null,'wr-pair');pair.append(left,right);root.append(pair);
 }
 function preview(art,r,c,field,value){
  $('wr-confirm')?.remove();
  const box=el('div');box.id='wr-confirm';
  const previous=active().get(r.id)?.[field],version=revision;
  const summary=r.id+' · '+E.fields[field]+'　'+(previous?val(field,previous.value):raw(r,field))+' → '+val(field,value);
  box.append(el('b',summary),el('p',field==='note'?'保留摘录并在记录上标出有异说，不改时刻、人数和图形。':'采用后更新个人版，原图位置和原载步序保持不变。其他来源继续并列。'));
  const label=el('label'),check=el('input');check.type='checkbox';label.append(check,field==='note'?'已核出处，同意并列':'已核原件，确属同一事件，时制和人数口径一致');
  const ok=btn('确认采用',()=>{
   if(!check.checked||revision!==version||!box.isConnected||!dlg.open)return;
   const entry={id:r.id,field,value,ref:c.doc.ref,url:c.doc.url||'',quote:c.excerpt,at:new Date().toISOString(),base:E.fingerprint(r)};
   $('wr-layer').checked=true;
   if(commit({log:[...state.log,entry]})){select(r.id);show('review');msg('已在个人版采用 '+summary+'。请保存项目。')}
  },'strong');
  ok.disabled=true;check.onchange=()=>{ok.disabled=!check.checked};
  box.append(label,ok,btn('取消',()=>box.remove()));art.append(box);box.scrollIntoView({block:'nearest'});
 }
 function history(){
  const out=$('wr-history');out.replaceChildren();
  if(!state.log.length)out.append(el('p','尚未采用校订。'));
  const undone=new Set(state.log.map(e=>e.undo)),a=active();
  for(let i=state.log.length-1;i>=0;i--){
   const e=state.log[i],item=el('article');
   if(e.undo!=null){item.append(el('b','已撤回第 '+(e.undo+1)+' 条决定'),el('p',e.at));out.append(item);continue}
   const r=index.byId.get(e.id),applied=a.get(e.id)?.[e.field]===e;
   const title=e.id+' · '+E.fields[e.field]+'　'+val(e.field,e.value);
   item.append(el('h3',(i+1)+'　'+title),el('small',e.at+'　'+(undone.has(i)?'已撤回':applied?'当前版本':!r||E.fingerprint(r)!==e.base?'底本已变，停用':'旧版本或需复核')),el('p',e.quote));
   citation(item,e.ref,e.url);
   if(r)item.append(btn('对读原载',()=>{select(e.id);show('review')}),btn('在图上查看',()=>go(e.id)));
   if(applied)item.append(btn('撤回此项',()=>{
    if(confirm('撤回 '+title+'，恢复上一个版本并保留校订记录？')&&commit({log:[...state.log,{undo:i,at:new Date().toISOString()}]}))show('log');
   }));
   out.append(item);
  }
 }
 function clearForm(){
  fileTicket++;ris=[];$('wr-ris').hidden=true;$('wr-ris').replaceChildren();$('wr-filename').textContent='';
  for(const id of ['text','ref','url','target','file'])$('wr-'+id).value='';
  $('wr-checked').checked=false;
 }
 function add(list){
  const keys=new Set(state.docs.map(d=>JSON.stringify(d)));
  const fresh=list.filter(d=>{let k=JSON.stringify(d);if(keys.has(k))return false;keys.add(k);return true});
  if(!fresh.length){msg('没有可新增的材料，重复条目已略过。');return false}
  if(!commit({docs:[...state.docs,...fresh]}))return false;
  return true;
 }
 const lead=(item,name)=>({type:'lead',ref:([name,item.source,item.title].filter(Boolean).join(' · ')).slice(0,700),text:[item.title,item.year,item.detail].filter(Boolean).join('　').slice(0,2000),url:E.http(item.url)?item.url:'',target:''});
 function targetEditor(item,d,i){
  const current=revision;
  const editor=el('div',null,'wr-flex'),label=el('label','底本编号 '),field=el('input'),info=el('p');
  field.maxLength=24;field.value=d.target;field.placeholder='日内或旁证编号';label.append(field);
  const save=btn('确认关联',()=>{
   if(!editor.isConnected||current!==revision||state.docs[i]!==d)return;
   const target=field.value.trim().toUpperCase();
   if(!index.byId.has(target)||target===d.target)return;
   const list=state.docs.slice();list[i]={...d,target};
   if(!commit({docs:list}))return;
   select(target);show('review');msg('已关联 '+target+'。仅更新补录材料的对读编号，未修改地图或采用校订。');
  });
  field.oninput=()=>{
   const id=field.value.trim().toUpperCase(),r=index.byId.get(id);
   save.disabled=!r||id===d.target;
   info.textContent=r?[r.supplement?'旁证':'日内',r.d,r.t,r.text].join('　'):'请输入完整编号，核对原记录后再关联。';
  };
  field.oninput();editor.append(label,info,save,btn('取消',()=>editor.remove()));
  item.querySelector('.wr-flex')?.remove();item.append(editor);field.focus();
 }
 function materials(){
  const list=$('wr-list');list.replaceChildren();
  const direct=new Set(result.matches.filter(c=>!c.related).map(c=>c.doc));
  const only=$('wr-unlinked').checked,q=$('wr-find-doc').value.trim().toLowerCase();
  const order=state.docs.map((d,i)=>i).filter(i=>{
   const d=state.docs[i];
   return (!only||!direct.has(d))&&(!q||[d.ref,d.text,d.target].some(v=>v.toLowerCase().includes(q)));
  });
  $('wr-list-title').textContent='本项目补录 · 显示 '+order.length+' / '+state.docs.length+' 条';
  function more(start){
   for(let j=start;j>=Math.max(0,start-23);j--){
    const i=order[j],d=state.docs[i],item=el('article');
    item.append(el('b',(d.type==='lead'?'待核线索':'原件摘录')+(d.target?' · '+d.target:'')),el('p',d.text.slice(0,540)+(d.text.length>540?'…':'')));
    citation(item,d.ref,d.url);
    if(!direct.has(d))item.append(el('small','待定位 · 尚无明确对应，未改动原文'));
    item.append(btn(d.target?'改对读编号':'指定编号',()=>targetEditor(item,d,i)),btn('另录引文',()=>newQuote(d.target,d.ref,d.url)),btn('移除',()=>{
     if(confirm('从补录材料移除此条？历史校订保留采用时的摘录。')&&commit({docs:state.docs.filter((_,j)=>j!==i)}))materials();
    }));list.append(item);
   }
   if(start>=24){const b=btn('更早收录',()=>{b.remove();more(start-24)});list.append(b)}
  }
  more(order.length-1);
 }
 $('wr-file').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  if(($('wr-text').value||$('wr-ref').value||ris.length)&&!confirm('用所选文件替换尚未收录的内容？'))return;
  const ticket=++fileTicket;
  try{
   if(f.size>2000000||!f.size||!/[.](txt|ris)$/i.test(f.name))throw Error('请选择 2 MB 内的 TXT 或 RIS 文件。');
   const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
   if(ticket!==fileTicket)return;
   const records=/[.]ris$/i.test(f.name)?E.ris(text):null;
   if(records&&(!records.length||records.length>500))throw Error('RIS 需有 1 到 500 条含标题和结束标记的记录。');
   if(!records&&text.length>500000)throw Error('单份文本最多 50 万字，请按卷拆分。');
   clearForm();msg('');$('wr-filename').textContent=f.name;
   if(!records){$('wr-ref').value=f.name;$('wr-text').value=text;return}
   ris=records.map(r=>lead(r,'RIS · '+f.name));
   const box=$('wr-ris');box.hidden=false;
   box.append(el('h3',ris.length+' 条书目 · 只作线索'));
   const preview=el('ol');for(const d of ris)preview.append(el('li',d.ref));
   box.append(preview,btn('确认收录这些书目',()=>{
    if(add(ris)){clearForm();materials();msg('已收录书目。需查阅原件后另录引文。')}
   },'strong'),btn('取消导入',clearForm));
  }catch(err){if(ticket===fileTicket)msg(err instanceof TypeError?'无法读取文件，请使用 UTF-8 文本。':err.message)}
 };
 $('wr-add').onclick=()=>{
  const d={ref:$('wr-ref').value.trim(),url:$('wr-url').value.trim(),text:$('wr-text').value.trim(),type:$('wr-checked').checked?'quote':'lead',target:$('wr-target').value.trim().toUpperCase()};
  if(!d.ref||!d.text)return msg('请填写出处和摘文，个人说明请标明来源。');
  if(d.url&&!E.http(d.url))return msg('仅接受不带口令的 HTTP 或 HTTPS 原页网址。');
  if(d.target&&!index.byId.has(d.target))return msg('找不到这个日内或旁证编号。请在对读页查找或留空自动匹配。');
  if(!add([d]))return;
  clearForm();select(d.target);show('review');
  const n=result.matches.filter(x=>x.doc===d).length;
  msg('已收录。候选共 '+n+' 条，含仅相关材料。'+(d.type==='lead'?'仅作线索。':'')+'未修改地图。');
 };
 $('wr-bind').onclick=()=>{
  const id=index.byId.has(focus)?focus:idNow();
  if(index.byId.has(id))$('wr-target').value=id;else msg('当前为合看视图，请先选择一条日内记录或旁证。');
 };
 $('wr-current').onclick=()=>{select(index.byId.has(idNow())?idNow():Wargame.snapshot().slice(0,10));compare()};
 $('wr-all').onclick=()=>{select('');compare()};
 $('wr-filter').oninput=$('wr-conflict').onchange=$('wr-near').onchange=compare;
 $('wr-unlinked').onchange=$('wr-find-doc').oninput=materials;
 $('wr-layer').onchange=()=>{post();sync()};
 $('wr-export').onclick=()=>saveJSON({version:1,decisions:state.log},'索姆河-个人校订记录.json');
 $('war-review-open').onclick=()=>open();
 $('war-online-open').onclick=()=>open('','online');
 $('wr-close').onclick=()=>dlg.close();
 dlg.addEventListener('close',()=>{if(!dlg.open){online?.stop();$('wr-confirm')?.remove()}});
 for(const b of dlg.querySelectorAll('nav button'))b.onclick=()=>show(b.dataset.page);
 online=WarSearch($('wr-online'),{link,btn,msg,collect:(item,name,target)=>{
  if(!confirm('把这条书目或索引保存为项目待核线索'+(target?'并关联到 '+target:'')+'？不会改变地图。'))return false;
  return add([{...lead(item,name),target}]);
 },quote:(item,name,target)=>newQuote(target,name+' · '+item.title,item.url)});
 function connect(frame){
  port?.close();
  const ch=new MessageChannel();port=ch.port1;
  port.onmessage=e=>{
   if(port!==ch.port1||frame!==$('war-view'))return;
   if(e.data?.rows&&Array.isArray(e.data.rows)){
    index=E.makeIndex(e.data.rows);refresh();post();if(dlg.open)show(page);
   }else if(index.byId.has(e.data?.open))open(e.data.open);
  };
  frame.contentWindow.postMessage('florian.somme.review','*',[ch.port2]);
 }
 function prepare(saved){
  const next=saved===undefined?E.blank():E.check(saved);
  return ()=>{
   port?.close();port=null;dlg.close();revision++;
   index=E.makeIndex([]);result={matches:[]};docs=[];state=next;focus='';
   $('wr-unlinked').checked=$('wr-near').checked=false;$('wr-find-doc').value='';
   clearForm();select('');online.reset();$('wr-layer').checked=true;
   for(const id of ['wr-list','wr-compare','wr-history','wr-queue'])$(id).replaceChildren();
   sync();
  };
 }
 window.WarDesk=Object.freeze({connect,refresh,prepare,hide:()=>dlg.close(),snapshot:()=>state.docs.length||state.log.length?clone(state):undefined});
})();

(()=>{
 const $=rootEl,n=$('historyApp');
 n.innerHTML='<p>先选来源，再把记录放进时间线。日期直接保留原写法，顺序由你定。多个版本不会互相覆盖。</p>'+
 '<div class="row gap"><button id="chishui" class="strong">载入四渡赤水资料卡</button><input id="topic" aria-label="检索主题" maxlength="80" value="四渡赤水"><select id="wiki" aria-label="维基百科语言"><option value="zh">中文</option><option value="en">英语</option><option value="hu">匈牙利语</option><option value="de">德语</option></select><button id="online">搜索维基百科 ↗</button></div>'+
 '<p class="small">联网只把上方检索词发送到所选语言的维基百科。返回最多四条导言，没有结果时可手动摘录。请核对原网页及其引用。</p><p id="webStatus" role="status"></p><div id="webHits"></div>'+
 '<details id="sourceForm"><summary>手动录入材料或补充一种版本</summary><div class="paramGrid"><label>来源与版本<input id="h-source" maxlength="96" placeholder="书名页码或网站版本"></label><label>事件或阶段<input id="h-stage" maxlength="48" placeholder="如 一渡"></label><label>时间<input id="h-date" maxlength="55" placeholder="未载可留空"></label><label>地点<input id="h-place" maxlength="55" placeholder="待核"></label></div>'+
 '<label>原始链接（选填）<input type="url" id="h-url" maxlength="1200"></label><label>原文摘录<textarea id="h-text" rows="4" maxlength="4800"></textarea></label><div class="paramGrid"><label>天气记载<input id="h-weather" maxlength="150"></label><label>地形记载<input id="h-land" maxlength="150"></label><label>历史人数与统计范围<input id="h-size" maxlength="150"></label></div><button id="h-add" class="strong">保存为独立版本</button></details>'+
 '<div class="row spread"><b id="h-count"></b><select id="h-filter" aria-label="选择版本"></select><button id="h-export">导出全部资料卡</button><label class="choose">导入资料卡<input id="h-import" type="file" accept=".json"></label></div><div id="h-cards"></div>';
 let entries=[];
 const fields={source:96,stage:48,date:55,place:55,url:1200,text:4800,weather:150,land:150,size:150};
 const c='https://cpc.people.com.cn/GB/64162/64164/4415983.html',m='https://www.neac.gov.cn/seac/xwzx/202610/1196184.shtml',s='https://dangshi.people.com.cn/n1/2016/0814/c406330-28634764.html';
 const journal='中国共产党大事记 · 1935 年',museum='国家民委网站 · 四渡赤水纪念馆报道';
 const demos=[
  [journal,c,'一渡','1935-01-29','土城、猿猴场','大事记将首次渡河记在一月二十九日。'],
  [museum,m,'一渡','1935-01-28 晚至次日凌晨','','报道使用跨夜时段。与大事记的单日记法可同时成立，需进一步核对统计口径。','','川、黔、滇交界的山地，属全程概述'],
  [journal,c,'二渡','1935-02-18 至 21','太平渡、二郎滩','大事记将第二次渡河记为二月下旬的一个时段。'],
  [journal,c,'三渡','1935-03-16 至 17','茅台及附近','大事记将这一阶段记在三月中旬。'],
  [journal,c,'四渡','1935-03-21 至 22','太平渡、二郎滩等处','大事记列出多个渡口，单一标点无法代表全部位置。'],
  ['党史频道 · 第八章 四渡赤水（上）',s,'背景资料','','','人数是该文描述的阶段性概数，不能填入各日或各地。','','','中央红军3.7 万余人，时间和统计对象须回原文复核']
 ].map(([source,url,stage,date,place,text,weather='',land='',size=''])=>({source,url,stage,date,place,text,weather,land,size,kind:'整理摘要'}));
 function link(url){
  const a=el('a','查看原网页 ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a
 }
 function validate(r){
  failIf(!r||!['整理摘要','手录摘文'].includes(r.kind)||!Object.entries(fields).every(([k,n])=>typeof r[k]==='string'&&(!r[k]||safe(r[k],n)))||!r.stage||!r.source||!r.text,'请填写来源版本、阶段和摘录，检查字数。');
  if(r.url)failIf(!/^https?:\/\/[^\s]+$/i.test(r.url),'链接必须以 https:// 或 http:// 开头。')
 }
 function storyCard(i,j){
  const {refs,stages}=window.CrossingRecords,s=stages[i],v=s.versions[j],ref=refs[v.ref];
  return {source:ref[0],url:ref[2],stage:s.name,date:v.date.includes('未单列')?'':'1935 年 '+v.date,place:v.keys.length?v.sites:'',text:v.note+'　查阅位置：'+ref[1],weather:'',land:'',size:'',kind:'整理摘要'}
 }
 function matchStory(r){
  if(!window.CrossingRecords||r.kind!=='整理摘要')return null;
  const i=CrossingRecords.stages.findIndex(s=>s.name===r.stage);
  if(i<0)return null;
  const same=d=>Object.keys(d).every(k=>r[k]===d[k]);
  const j=CrossingRecords.stages[i].versions.findIndex((_,k)=>same(storyCard(i,k)));
  if(j>=0)return [i,j];
  if(demos.some(same))return [i,r.source===museum?1:0];
  return null
 }
 function draw(){
  const v=$('h-filter'),keep=v.value,cards=$('h-cards');v.replaceChildren();opt(v,'','全部版本');
  for(const src of new Set(entries.map(a=>a.source)))opt(v,src,src);
  v.value=entries.some(r=>r.source===keep)?keep:'';
  cards.replaceChildren();$('h-count').textContent=entries.length+' 条 · 按录入顺序';
  entries.forEach((r,i)=>{
   if(v.value&&r.source!==v.value)return;
   const card=el('article',null,'sourcepaper'),head=el('div',null,'row spread'),row=el('div',null,'row');
   head.append(el('b',(i+1)+'　'+r.stage+'　'+(r.date||'时间待核')+'　'+(r.place||'地点待核')));
   if(entries.some((k,j)=>i!==j&&k.stage===r.stage))head.append(el('span','同阶段有多份记录，请比较','warning'));
   card.append(head,el('div',r.source+' · '+r.kind,'meta'),el('p',r.text,'quote'),el('p','天气　'+(r.weather||'未录')+'　地形　'+(r.land||'未录')+'　人数　'+(r.size||'未录'),'small'));
   if(r.url)row.append(link(r.url));
   const act=(t,fn)=>{const b=el('button',t);b.onclick=fn;row.append(b)};
   act('另建版本',()=>{fill(r.kind==='整理摘要'?{...r,text:'',size:'',land:'',weather:''}:r);$('h-source').focus()});
   act('在自选底图标点',async()=>{
    if(!Atlas.hasMap())return notify('请先导入自己的底图。历史资料不会自动落在虚构地图上。',true);
    if(r.kind==='整理摘要')return notify('请先查看原网页，点“另建版本”，手录原句后再标点。',true);
    const hash=await seal(r);window.pickEvidence({id:'H-'+hash.slice(0,20)+'#1',pdf:1,printed:'未标',title:r.source,edition:'手录',category:'资料卡',sha256:hash,text:r.text,sourceURL:r.url});
    $('m3-date').value=r.date;$('m3-place').value=r.place;$('m3-actor').value=r.stage;$('sources').open=false;$('m3-atlas').scrollIntoView({block:'center'});changed()
   });
   const encounter=window.RiverSides?.match(r)??-1;
   if(encounter>=0)act('看双方态势',()=>window.Crossings?.situation(encounter));
   const supplement=window.RiverContext?.match(r);
   if(supplement)act('看本渡背景',()=>window.Crossings?.background(supplement.chapter,supplement.id));
   const pos=matchStory(r);
   if(pos)act('看本阶段与异文',()=>window.Crossings?.jump(...pos));
   if(i>0)act('上移',()=>{[entries[i],entries[i-1]]=[entries[i-1],entries[i]];draw();changed()});
   act('移除',()=>{if(confirm('只移除这张资料卡？已录入地图的事件保留原副本。')){entries.splice(i,1);draw();changed()}});
   card.append(row);cards.append(card)
  })
 }
 function fill(r){for(const k in fields)$('h-'+k).value=r[k]||'';$('sourceForm').open=true;$('sourceForm').scrollIntoView({block:'nearest'})}
 function add(list){
  list.forEach(validate);const key=r=>JSON.stringify([r.kind,...Object.keys(fields).map(f=>r[f])]);
  const set=new Set(entries.map(key)),more=list.filter(r=>{const s=key(r);if(set.has(s))return false;set.add(s);return true});
  failIf(entries.length+more.length>200,'一个项目最多 200 张卡。');entries.push(...more);$('h-filter').value='';draw();if(more.length)changed();notify('新增 '+more.length+' 张，原有记录保留。');return more.length
 }
 $('chishui').onclick=()=>{try{add(demos)}catch(e){notify(e.message,true)}};
 $('h-filter').onchange=draw;
 $('h-add').onclick=()=>{try{const r={};for(const k in fields)r[k]=$('h-'+k).value.trim();r.kind='手录摘文';add([r]);fill({});$('sourceForm').open=false}catch(e){notify(e.message,true)}};
 $('h-export').onclick=async()=>{const rows=clone(entries);saveJSON({kind:'sources-v1',rows,seal:await seal(rows)},'资料版本.json')};
 $('h-import').onchange=async e=>{try{const f=e.target.files[0];e.target.value='';if(!f)return;const d=await jsonFile(f);failIf(d.kind!=='sources-v1'||!Array.isArray(d.rows)||d.rows.length>200||d.seal!==await seal(d.rows),'资料卡格式或校验不符。');add(d.rows)}catch(e){notify(e.message,true)}};
 $('online').onclick=async()=>{
  const t=$('topic').value.trim(),lang=$('wiki').value;
  if(!t||!['zh','en','hu','de'].includes(lang))return notify('请先输入主题。',true);
  if(!confirm('将检索词“'+t+'”发送至 '+lang+'.wikipedia.org，不发送项目正文。继续吗？'))return;
  const hits=$('webHits'),status=$('webStatus');hits.replaceChildren();status.textContent='查询中…';$('online').disabled=true;
  try{
   const query=new URLSearchParams({action:'query',format:'json',formatversion:'2',generator:'search',gsrsearch:t,gsrlimit:'4',prop:'extracts|info',inprop:'url',explaintext:'1',exintro:'1',exchars:'1800',origin:'*'});
   const r=await fetch('https://'+lang+'.wikipedia.org/w/api.php?'+query,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(18000)});if(!r.ok)throw Error();
   const result=await r.json();if(result.error)throw Error();const pages=result.query?.pages||[];
   status.textContent=pages.length?'仅供选材，信息以原条目及其资料来源为准。摘录后请核对许可和署名。':'没有找到条目，请换关键词或手动录入。';
   for(const a of pages){
    const url='https://'+lang+'.wikipedia.org/w/index.php?oldid='+Number(a.lastrevid),box=el('details'),btn=el('button','选入编辑区');
    box.append(el('summary',a.title),el('p',a.extract||'无导言'),link(url),btn);
    btn.onclick=()=>fill({source:'Wikipedia '+lang+' · '+a.title+' · '+a.lastrevid,url,text:a.extract||''});hits.append(box)
   }
  }catch{status.textContent='本次无法连接维基百科。可以手动录入原文或打开已保存的资料卡。'}
  finally{$('online').disabled=false}
 };
 window.Sources={snapshot:()=>clone(entries),prepare(list){failIf(!Array.isArray(list)||list.length>200,'资料卡数量异常。');list.forEach(validate);return ()=>{entries=list;$('h-filter').value='';draw();for(const k in fields)$('h-'+k).value='';$('sourceForm').open=false;$('webHits').replaceChildren();$('webStatus').textContent=''}}};
 window.Sources.addSides=i=>add(RiverSides.cards(i));
 window.Sources.addContext=i=>add(RiverContext.cards(i));
 window.Sources.saveStory=(i,j)=>{
  try{
   const record=storyCard(i,j);add([record]);
   const where=entries.findIndex(r=>Object.keys(record).every(k=>r[k]===record[k]));
   $('sources').open=true;
   $('h-cards').children[where]?.scrollIntoView({block:'center'})
  }catch(e){notify(e.message,true)}
 };
 draw()
})();

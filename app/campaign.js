// All navigation lives here. Battle-specific descriptions and links stay in the reading editions.
(()=>{
 const $=rootEl,host=$('campaign'),local=$('chishuiStory'),returnBar=$('cmReturnBar');
 const {validate,sample}=CampaignFormat;
 const books=CampaignLibrary.map(validate);
 host.innerHTML=`
 <div class="cmTop">
  <div class="cmIdentity"><h1 id="cmTitle"></h1><span id="cmPeriod"></span></div>
  <div class="cmTools">
   <select id="cmLibrary" aria-label="切换战役"></select>
   <button id="cmReuse">换资料</button><button id="cmWorkshop">地图工作台 ↘</button>
  </div>
 </div>
 <div id="cmChapters" role="group" aria-label="选择阶段"></div>
 <div class="cmDisplay">
  <div class="cmLeft">
   <div class="cmStage">
    <div id="cmMap" role="group"></div>
    <div class="cmDate"><i></i><span id="cmDate"></span></div>
    <div class="cmNorth" aria-hidden="true"><svg viewBox="0 0 24 30" width="17" height="22"><path d="M12 1L22 28L12 21L2 28Z" fill="#fcf5df"/><path d="M12 1V21L22 28Z" fill="#a6c0b2"/></svg>北</div>
    <div id="cmCredit"></div>
   </div>
   <div class="cmLegend"><span id="cmKeyA"></span><span id="cmKeyB"></span><span><em></em>计划或命令</span><span class="cmPrior"><em></em>前情</span><button id="cmScope">拉远看全局</button></div>
   <div id="cmCue" hidden></div>
   <div class="cmControls">
    <button id="cmPlay" class="strong">▶ 连播</button>
    <button id="cmPrev" aria-label="上一幕" title="上一幕">‹</button>
    <div id="cmTicks" role="group" aria-label="各幕进度"></div>
    <button id="cmNext" aria-label="下一幕" title="下一幕">›</button>
    <output id="cmCount"></output>
    <select id="cmRate" aria-label="讲解速度"><option value="0.65">慢速</option><option value="1" selected>正常</option><option value="1.6">快速</option></select>
   </div>
  </div>
  <article class="cmReading" aria-live="polite" aria-atomic="true">
   <div class="cmMeta" id="cmMeta"></div>
   <h2 id="cmQuestion"></h2>
   <div id="cmSides"></div>
   <div class="cmResult"><b>局势变化</b><p id="cmTurn"></p></div>
   <div class="cmDrill" id="cmDrill"></div>
  </article>
 </div>
 <div class="cmUnder">
  <span id="cmTip"></span>
  <div><button id="cmCompare"></button><button id="cmOverview">全程目录</button><button id="cmBasis">读图说明</button><a href="03_战役空间对读.html" target="_blank" rel="noopener noreferrer">战役空间对读 ↗</a></div>
 </div>
 <dialog id="cmModal" aria-labelledby="cmHeading"><div class="cmDialogHead"><h2 id="cmHeading"></h2><button id="cmClose" aria-label="关闭，返回当前幕">✕</button></div><div id="cmBody"></div></dialog>
 <input type="file" accept=".json,application/json" hidden id="cmFile">
 <span id="cmMsg" role="status"></span>`;
 returnBar.innerHTML='<button id="cmBack">← 返回全局</button><span id="cmReturnLabel"></span>';
 const query=new URLSearchParams(location.search);
 const initial=query.get('view');
 let book=0,index=0,sub=['forces','local'].includes(initial),visible=false,wide=false,timer=null,lastFocus=null,custom=null;
 let duration=0,from=0,at=0,lastBeat=-1;
 const d=()=>book===2?custom:books[book],step=()=>d().steps[index];
 if(initial==='forces'){
  const aimed=Math.max(1,Math.min(8,Number(query.get('scene'))||1))|0;
  index=Math.max(0,books[0].steps.findIndex(s=>s.scene===aimed))
 }else if(initial==='campaign'){
  if(query.get('case')==='gaixia')book=1;
  const n=Number(query.get('step'));if(Number.isInteger(n)&&n>=1&&n<=d().steps.length)index=n-1
 }
 const map=createCampaignMap($('cmMap'),site=>openDetails(site));
 const button=(parent,text,fn,cls='')=>{
  const b=el('button',text,cls);b.type='button';b.onclick=fn;parent.append(b);return b
 };
 const txt=(id,text)=>$(id).textContent=text;
 const pad=n=>String(n).padStart(2,'0');
 const isLast=()=>index===d().steps.length-1;
 const modal=$('cmModal'),body=$('cmBody');
 const close=()=>{if(modal.open)modal.close()};
 function dialog(title){
  pause();txt('cmHeading',title);body.replaceChildren();modal.scrollTop=0;
  if(!modal.open)modal.showModal();$('cmClose').focus({preventScroll:true})
 }
 $('cmClose').onclick=close;
 modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}});
 function synchronize(){
  host.hidden=sub;local.hidden=returnBar.hidden=!sub;
  txt('cmReturnLabel',d().title+'　/　'+pad(index+1)+'　'+step().label);
  map.visible(visible&&!sub);Crossings.visible(visible&&sub)
 }
 function localView(){
  pause();close();if(!sub){lastFocus=document.activeElement;sub=true;synchronize()}
 }
 function openLocal(s,where){
  localView();
  if(where==='cross')Crossings.jump(s.cross-1);
  else Crossings.situation(s.scene-1);
  returnBar.scrollIntoView({block:'start'});$('cmBack').focus({preventScroll:true})
 }
 $('cmBack').onclick=()=>{
  sub=false;synchronize();host.scrollIntoView({block:'start'});
  (lastFocus?.isConnected&&host.contains(lastFocus)&&!lastFocus.closest('dialog')?lastFocus:$('cmPlay')).focus({preventScroll:true})
 };
 function openWork(id){
  pause();close();Crossings.stop();$(id).open=true;$(id).scrollIntoView({block:'start'})
 }
 $('cmWorkshop').onclick=()=>openWork('mapDesk');
 const sceneNames=['青杠坡与黄陂洞','叙永城景','东渡与增援','古蔺与桐梓','鲁班场','茅台渡河','镇龙山','拟合围'];
 function localLinks(box,s,all){
  if(s.scene)button(box,sceneNames[s.scene-1]+' ›',()=>openLocal(s,'scene'),'cmLocal');
  if(s.cross&&(all||!s.scene))button(box,['一','二','三','四'][s.cross-1]+'渡原文与河谷 ›',()=>openLocal(s,'cross'),'cmCross');
  if(book===1&&all)button(box,'打开战阵工作台 ›',()=>openWork('formation'))
 }
 function openDetails(name){
  const s=step(),item=d().places[name];dialog(name||s.label+' · 史料与局部');
  const subhead=el('div',s.date+'　/　'+s.question,'cmMeta');body.append(subhead);
  if(item){
   body.append(el('p',item[2],'cmSpot'));
   if(item[3])appendSource(body,'今地参照 · GeoNames '+item[3],'https://www.geonames.org/'+item[3]+'/','现代地名点')
  }
  if(item&&d().map.kind==='chishui'){
   const linked=d().steps.find(t=>t.focus===name&&t.scene);
   if(linked&&linked!==s)button(body,'进入「'+linked.label+'」的局部图 ›',()=>openLocal(linked,'scene'),'cmLocal')
  }
  if(item)body.append(el('h3','本幕 · '+s.label));
  body.append(el('p',s.detail));
  const links=el('div',null,'cmRow');body.append(links);localLinks(links,s,true);
  if(item){
   const related=d().steps.map((t,i)=>({t,i})).filter(o=>o.i!==index&&o.t.places.includes(name));
   if(related.length){
    body.append(el('h3','在其他时点看'+name));const list=el('div',null,'cmRow');body.append(list);
    for(const {t,i} of related)button(list,pad(i+1)+' '+t.label,()=>{close();goStep(i)})
   }
  }else{
   body.append(el('h3',d().map.kind==='chishui'?'图中地点':'图中关系'));
   const list=el('div',null,'cmRow');body.append(list);
   for(const site of s.places)button(list,site,()=>openDetails(site))
  }
  body.append(el('h3','本幕依据'));
  for(const [id,loc] of s.refs)appendSource(body,...d().sources[id],'查找「'+loc+'」');
  if(item)button(body,'查看整幕与全部地点',()=>openDetails())
 }
 function appendSource(row,title,url,loc){
  const q=el('div',null,'cmCitation');
  const a=el(url?'a':'b',title+(url?' ↗':''));
  if(url){a.href=url;a.target='_blank';a.rel='noopener noreferrer'}
  q.append(a,el('small',loc));row.append(q)
 }
 function populate(){
  const item=d(),geo=item.map.kind==='chishui';
  txt('cmTitle',item.title);txt('cmPeriod',item.period);
  const lib=$('cmLibrary');lib.replaceChildren();
  for(const [i,t] of [...books,custom].entries())if(t)opt(lib,String(i),(i===2?'导入 · ':'')+t.title);
  lib.value=String(book);lib.hidden=false;
  $('cmChapters').replaceChildren();$('cmTicks').replaceChildren();
  item.steps.forEach((s,i)=>{
   if(!i||s.chapter!==item.steps[i-1].chapter){
    const b=button($('cmChapters'),s.chapter,()=>goStep(i));
    b.dataset.start=i;
    if(s.chapterNote)b.append(el('small',s.chapterNote));
    b.title=s.label+' · '+s.date
   }
   const tick=button($('cmTicks'),'',()=>goStep(i));tick.title=tick.ariaLabel=pad(i+1)+'　'+s.label+'　'+s.date;
   tick.append(el('i'))
  });
  txt('cmKeyA',item.sides[0]);txt('cmKeyB',item.sides[1]);
  txt('cmTip',geo?'点地名看局部和出处。箭头概括方向，不代表实走路线。':item.map.kind==='image'?'底图由读者提供。点标注看依据，箭头为示意。':'点人物或地点看依据。图上位置只表达关系。');
  txt('cmCredit',geo?'Mapzen / USGS · © OpenStreetMap 贡献者':item.map.kind==='image'?'自备底图 · 位置由读者标注':'关系示意 · 无比例');
  $('cmCompare').hidden=!item.comparison;txt('cmCompare',item.comparison?.label+'对照');
  host.classList.toggle('cmIsDiagram',!geo);
  $('cmTicks').classList.toggle('cmDense',item.steps.length>20);
  render(false)
 }
 function tickUI(){
  const run=timer!==null;txt('cmPlay',run?'Ⅱ 暂停':isLast()&&at>=1?'↺ 重播':at>0&&at<1?'▶ 继续':'▶ 连播');
  $('cmPlay').setAttribute('aria-pressed',String(run));
  $('cmTicks').children[index].style.setProperty('--fraction',Math.min(1,at));
  cue(true)
 }
 function cue(force=false){
  const beat=timer===null?-1:at<.35?0:at<.7?1:2;
  if(!force&&beat===lastBeat)return;
  lastBeat=beat;map.highlight(beat);
  const s=step(),side=beat===0?s.first||0:1-(s.first||0);
  $('cmCue').hidden=beat<0;
  if(beat>=0)txt('cmCue',beat===2?'局势变化　'+s.label:d().sides[side]+'　'+s.accounts[side][0]);
  [...$('cmSides').children,host.querySelector('.cmResult')].forEach((n,i)=>n.classList.toggle('cmSpeaking',i===beat))
 }
 function render(animate=true){
  const s=step();
  txt('cmDate',s.date);txt('cmQuestion',s.question);txt('cmTurn',s.turn);
  txt('cmCount',pad(index+1)+' / '+pad(d().steps.length));
  txt('cmMeta',s.chapter+'　·　'+s.label);
  $('cmPrev').disabled=index===0;$('cmNext').disabled=isLast();
  const chapters=Array.from($('cmChapters').children);
  chapters.forEach((b,i)=>{
   const yes=+b.dataset.start<=index&&(!chapters[i+1]||+chapters[i+1].dataset.start>index);
   b.setAttribute('aria-pressed',String(yes));
   if(yes&&b.offsetParent!==null)$('cmChapters').scrollLeft=b.offsetLeft-$('cmChapters').offsetLeft-25
  });
  Array.from($('cmTicks').children).forEach((b,i)=>{
   b.className=i<index?'cmDone':i===index?'cmHere':'';b.setAttribute('aria-current',i===index?'step':'false')
  });
  const sides=$('cmSides');sides.replaceChildren();
  for(const i of (s.first===1?[1,0]:[0,1])){
   const group=el('div',null,'cmAccount cmTeam'+i);
   const title=el('h3');title.append(el('span',d().sides[i]),el('b',s.accounts[i][0]));
   group.append(title,el('p',s.accounts[i][1]));sides.append(group)
  }
  const links=$('cmDrill');links.replaceChildren();
  button(links,'详解与出处 '+s.refs.length,()=>openDetails(),'cmRead');
  localLinks(links,s,false);
  if(book===1)button(links,'战阵工作台 ›',()=>openWork('formation'));
  $('cmScope').hidden=d().map.kind!=='chishui'||s.view[3]>2000;
  if($('cmScope').hidden)wide=false;
  txt('cmScope',wide?'回到本幕':'拉远看全局');
  host.querySelector('.cmPrior').hidden=!s.arrows.some(a=>a.kind==='prior');
  map.show(d(),s,wide,animate);tickUI()
 }
 function pause(){
  if(timer!==null){cancelAnimationFrame(timer);timer=null;tickUI();map.finish()}
 }
 function goStep(i){
  if(!Number.isInteger(i)||!d().steps[i])return;
  pause();at=0;index=i;render()
 }
 function animate(now){
  at=Math.min(1,Math.max(0,(now-from)/duration));cue();
  $('cmTicks').children[index].style.setProperty('--fraction',at);
  if(at>=1){
   if(isLast()){timer=null;tickUI();return}
   index++;at=0;render();resetClock(now)
  }
  timer=requestAnimationFrame(animate)
 }
 function resetClock(now){
  const s=step();
  duration=Math.max(9,(s.accounts.flat().join('').length+s.turn.length+s.question.length)/7)*1000/Number($('cmRate').value);
  from=now-at*duration
 }
 function play(){
  if(timer!==null){pause();return}
  if(isLast()&&at>=1)goStep(0);
  if(!at){map.finish();map.highlight(0);map.show(d(),step(),wide,false)}
  resetClock(performance.now());timer=requestAnimationFrame(animate);tickUI();
  if(host.getBoundingClientRect().top>125)$('cmChapters').scrollIntoView({block:'start'})
 }
 $('cmPlay').onclick=play;
 $('cmRate').onchange=()=>resetClock(performance.now());
 $('cmPrev').onclick=()=>goStep(index-1);$('cmNext').onclick=()=>goStep(index+1);
 $('cmScope').onclick=()=>{pause();wide=!wide;render(false)};
 $('cmOverview').onclick=()=>{
  dialog(d().title+' · 全程目录');
  const list=el('div',null,'cmDirectory');body.append(list);
  d().steps.forEach((s,i)=>{
   const b=button(list,'',()=>{close();goStep(i)});
   b.append(el('small',pad(i+1)+'　'+s.chapter+' · '+s.date),el('b',s.question));
   b.setAttribute('aria-pressed',String(i===index))
  })
 };
 $('cmCompare').onclick=()=>{
  const c=d().comparison;dialog(c.label+'对照');
  const choices=el('div',null,'cmRow'),surface=el('div',null,'cmInset'),text=el('p');
  body.append(choices,surface,text);
  const cm=createCampaignMap(surface,null),controls=[];
  const jump=button(body,'',null,'strong');
  function show(i){
   const s=d().steps[c.steps[i]];
   cm.show(d(),{...s,view:c.view,places:c.places,arrows:[c.arrows[i]]});
   text.textContent=c.notes[i];
   controls.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
   jump.textContent='回看「'+s.label+'」';jump.onclick=()=>{close();goStep(c.steps[i])}
  }
  c.captions.forEach((t,i)=>controls.push(button(choices,t,()=>show(i))));
  show(index===c.steps[1]?1:0);
  modal.addEventListener('close',()=>cm.destroy(),{once:true})
 };
 $('cmBasis').onclick=()=>{
  dialog('读图说明');
  body.append(el('p',d().map.credit));
  if(d().map.kind==='chishui'){
   body.append(el('p','背景是现代高程和部分现代河段，朝上为北。圆点按现代地名定位，金色突出本幕要看的地方。地名和部队位置分开读。灰黄色细线提示前情，彩色实线表示已记述的动作，虚线表示设想、命令或预期方向。曲线弯折只为阅读而设。'));
   body.append(el('p','讲解根据各幕所列的后出战史整理。目标和动机按来源概括，不能代替当事人原令。四渡为一月至三月的主线，四月到五月另列后续。'));
   appendSource(body,'现代高程 · Mapzen / USGS','https://registry.opendata.aws/terrain-tiles/','Web Mercator 地形晕渲');
   appendSource(body,'地名 · GeoNames','https://www.geonames.org/export/','CC BY 4.0');
   appendSource(body,'河道 · © OpenStreetMap contributors','https://www.openstreetmap.org/copyright','ODbL 1.0 · 详见 THIRD_PARTY.md')
  }else if(d().map.kind==='image')body.append(el('p','自备图按像素标注，文字、比例、方位和路线请对照原件核查。'))
  else body.append(el('p','圆点只标叙事关系。虚线表示约定或设想，实线表示文本记录的行动或联系，箭头的朝向没有地理含义。'))
 };
 function switchTo(i){
  pause();wide=false;index=0;at=0;book=i;populate()
 }
 $('cmLibrary').onchange=e=>switchTo(Number(e.target.value));
 $('cmReuse').onclick=()=>{
  dialog('换一场战役');
  body.append(el('p','在战役列表可直接切换示例。自备材料时，下载示例 JSON，用文本编辑器修改，再选文件读入。每幕可以只讲关系，不必填写行军路线。'));
  const row=el('div',null,'cmRow');body.append(row);
  button(row,'下载练习样例',()=>saveJSON(sample,'战役讲解_云川示例.json'));
  button(row,'用自己的底图取点',()=>{dialog('配底图与取点');createCampaignSheet(body)});
  button(row,'导出当前战役',()=>saveJSON(d(),'战役讲解_'+d().title.replace(/[^\p{L}\d]/gu,'')+'.json'));
  button(row,'导入战役 JSON',()=>$('cmFile').click(),'strong');
  body.append(el('h3','改哪些内容？'),el('p','先改 title、period 和 sides。用 places 定义图上节点，sources 定义出处。按顺序填写 steps，每幕的 accounts 依次写双方的考虑与行动，turn 写局势变化。arrows 可留空数组。'),el('p','可沿用示例的关系图，也可点「用自己的底图取点」制作带图模板。坐标从左上角起算，向右、向下递增。复制一幕即可增加阶段。完整字段说明见手册《战役讲解换例》。'),el('p','只在本机读取，限 2 MiB。一次保留一份自备战役，成功导入会替换上一份自备战役。导入后可保存整个项目。'));
  const m=el('p');m.id='cmImportMsg';m.setAttribute('role','status');body.append(m)
 };
 $('cmFile').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{
   if(f.size>2*1024*1024)throw Error('文件超过 2 MiB');
   const incoming=validate(JSON.parse((await f.text()).replace(/^\ufeff/,'')));
   await CampaignFormat.decode(incoming);
   if(!modal.open||!$('cmImportMsg'))return;
   custom=incoming;close();switchTo(2);changed();notify('已打开「'+custom.title+'」')
  }catch(err){if($('cmImportMsg'))txt('cmImportMsg','原战役已保留。'+(err instanceof SyntaxError?'请检查 JSON 标点和引号。':err.message))}
 };
 function prepare(state){
  // Pre-overview projects reopen on the old reading, with a way back to the overview.
  const st=state===undefined?{book:0,index:0,sub:true,wide:false,custom:null}:state;
  failIf(!st||![0,1,2].includes(st.book)||typeof st.sub!=='boolean'||typeof st.wide!=='boolean'||!Number.isInteger(st.index),'战役阅读位置无效。');
  const extra=st.custom===null?null:validate(st.custom);
  failIf(extra&&new Blob([JSON.stringify(extra)]).size>2*1024*1024,'自备战役过大。');
  const b=st.book===2?extra:books[st.book];failIf(!b?.steps[st.index],'战役幕号无效。');
  return ()=>{pause();close();at=0;({book,index,sub,wide}=st);custom=extra;lastFocus=null;populate();synchronize()}
 }
 host.addEventListener('keydown',e=>{
  if(modal.open||e.target.tagName==='SELECT'||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();goStep(index+(e.key==='ArrowLeft'?-1:1))}
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
 for(const id of ['formation','sources','mapDesk'])$(id).addEventListener('toggle',()=>{if($(id).open)pause()});
 window.Campaign={
  visible(v){visible=v;if(!v){pause();close()}synchronize()},
  localView,prepare,snapshot:()=>({book,index,sub,wide,custom:custom&&clone(custom)})
 };
 populate();synchronize()
})();

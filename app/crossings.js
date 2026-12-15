(()=>{
 const $=rootEl,host=$('chishuiStory'),{refs,places,stages}=CrossingRecords;
 const link=(id,text)=>'<a href="'+esc(refs[id][2])+'" target="_blank" rel="noreferrer noopener" title="'+esc(refs[id][1])+'">'+esc(text||refs[id][0])+(refs[id][2].startsWith('http:')?' (HTTP)':'')+' ↗</a>';
 const external=(text,url)=>'<a target="_blank" rel="noopener noreferrer" href="'+url+'">'+text+' ↗</a>';
 host.innerHTML='<div class="csHead"><div><div class="csKicker">历史地图　 /　1935 年 1 — 3 月</div><h1>四渡赤水</h1></div>'+
 '<div class="csLinks"><button id="csWatch" class="strong">▶ 播放四渡</button><a id="csFilm" href="示例/四渡赤水_分段示意.mp4" download>下载短片</a><button data-open="formation">垓下战阵</button><button data-open="sources">我的史料</button><button data-open="mapDesk">导入或生成地图 ↘</button></div></div>'+
 '<div id="csSteps" aria-label="选择渡河阶段"></div>'+
 '<div class="csGrid"><div class="csLeft" id="csPlayer"><div class="csBar"><div class="csGroup"><button id="csForces" aria-pressed="false" disabled>双方态势</button><button id="csValley" title="拉远查看河谷与方向标记" disabled>河谷</button><button id="csFollow" disabled>跟拍</button><button id="csDirector" title="从河谷推向队伍，跟随脚步，再拉远" disabled>运镜</button><button id="csBig" aria-pressed="false" disabled>近景</button><button id="csNear">本渡</button><button id="csAll">全域</button></div>'+
 '<div class="csGroup"><button id="cs3d">三维</button><button id="csFlat">俯视</button><button id="csRiver" aria-pressed="true" title="切换现代河道线，线宽不表示真实河宽">水系</button><button id="csPlus" aria-label="放大">＋</button><button id="csMinus" aria-label="缩小">−</button><button id="csFull" title="大屏播放" aria-label="大屏播放">⛶</button></div></div>'+
 '<div id="cfDates"><div id="cfScenes" role="group" aria-label="切换本渡前后史料"><button></button><button></button></div><button id="cfTown" hidden>立体城景</button><button id="cfBanks" hidden aria-pressed="false">沿河近看</button><button id="cfModel" hidden aria-pressed="true" title="切换解释性的街道、屋舍和树木">隐去屋舍</button><button id="cfLens" aria-controls="cfStages" hidden>看详图</button><button id="cfReturn">返回渡河</button></div><div id="csEnvironment"></div><div id="csChanges" hidden></div>'+
 '<div id="csView"><canvas id="csTerrain" aria-label="现代地形参照，可拖动平移"></canvas><div id="csPins"></div><div id="cfMarks"></div><div id="cfStages" role="group" aria-label="局部图的不同记载"></div><button id="cfPeek" title="在地图上看双方态势" hidden></button><button id="cfOff" hidden>标记在画外 · 看全</button><div id="cfStamp"></div><button id="csLocator" title="返回全域" aria-label="当前视野，点击返回全域" hidden><canvas width="284" height="216" id="csInset"></canvas></button><div id="csLoading" role="status">正在读取本机地形…</div>'+
 '<div class="csMapNote" id="csMapMode">现代地形</div><div id="csEnvBadge" hidden></div><div id="csNorth"><span id="csNeedle">↑</span> 北</div><div id="csScale"><span></span><b></b></div><div id="csPhoto">图标为今地参照</div>'+
 '<div id="csSlate" hidden><small id="csArea"></small><b id="csDir"></b><span>队伍仅示方向 · 未复原路线</span></div><div id="csFade"></div></div>'+
 '<div class="csLegend"><div id="cfKey"><div><i>红</i> 中央红军</div><div><i>蓝</i> 国民党军</div><div><span>虚框</span> 计划或方向</div><div><b>城垛</b> 工事记载</div><em>〰 现代河道</em></div><div id="csRegional"><i></i>本版所涉今地　<span>●</span> 其他今地　<em>▰</em> 观测水面与现代河道</div><div id="csFollowNote" hidden></div><div class="csGroup"><button id="csPicture" disabled>导出此帧</button><button id="csLayerBtn" aria-expanded="false">图层与数据 ▾</button></div></div>'+
 '<div id="csLayers" hidden><div class="row"><label><input type="checkbox" id="csWater" checked> 地表水</label><span class="cfWaterNote">「水系」切换今河道，河宽仅供辨读。区域图另有观测水面。</span><label><input type="checkbox" id="csContour"> 200 米等高线</label><label>高度显示 <select id="csHeight"><option selected value="1">原比例</option><option value="3">夸张 3 倍</option><option value="5">夸张 5 倍</option></select></label></div>'+
 '<div class="csColor"></div><div class="csEnds"><span>低地　约 200 米</span><span>高地　约 1,900 米</span></div>'+
 '<p>灰绿至棕黄表示高程，颜色不表示植被。跟拍局部采用 1 角秒现代高程，每隔 2 格取顶点，地形原比例。区域图为 5 角秒，每隔 3 格取顶点，可调高度。等高线按格近似绘制。跟拍比例尺对应画面中心的水平宽度，不能套用到远近各处。区域图比例尺表示东西水平方向。</p><p>蓝色描线与河名来自 OpenStreetMap，河流宽度经强调，只供辨识。关闭「水系」后保留地表水观测层。观测层蓝色表示网格内至少有一处 1984 至 2021 年水体出现频率达到 50%。狭窄河段可能断开，色带不能用于测量河宽或判定 1935 年河岸。</p>'+
 '<p>地形来自 '+external('Mapzen / USGS','https://registry.opendata.aws/terrain-tiles/')+'。水面来自 '+external('EC JRC/Google','https://global-surface-water.appspot.com/download')+'。地名来自 '+external('GeoNames','https://www.geonames.org/export/')+'（CC BY 4.0），仅作现代聚落参照。</p></div>'+
 '<div class="csBottom">'+
 '<div id="cfControls"><button id="cfPlay" class="strong">▶ 连看</button><button id="cfPrev" aria-label="上一幕">‹</button><div id="cfTicks"></div><button id="cfNext" aria-label="下一幕">›</button><output id="cfPager"></output><button id="cfFit">看全图</button></div><p id="cfBrief"></p><div id="csControls"><button id="csPlay" class="strong">▶ 连播</button><button id="csRestart" aria-label="从本渡开头播放" title="从本渡开头播放">↺</button>'+
 '<div class="csScrub"><input id="csTime" aria-label="四渡总回放进度，拖动跨阶段" type="range" min="0" max="4000" step="1" value="430"><div><span>一渡</span><span>二渡</span><span>三渡</span><span>四渡</span></div></div><output id="csClock" for="csTime"></output><select aria-label="回放速度" id="csRate"><option value="0.5">0.5×</option><option selected value="1">1×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></div>'+
 '<div id="csEnvNote" hidden></div><div class="csFoot" id="csFoot">仅示方向。人数与路线不作推定。</div></div></div>'+
 '<div id="cfPanel" class="csInfo"><div class="csMeta" id="cfDate"></div><h2 id="cfTitle"></h2><div id="cfStatus"></div><p id="cfNote"></p><div class="csInfoBox"><b>地名依据　·　点图中军队切换</b><div id="cfLocation" aria-live="polite"></div></div><section id="cfEvidence" hidden></section><div id="cfTownNote" hidden></div><b id="cfSource"></b><div id="cfLinks"></div><div class="csRead"><button id="cfKeep">存本幕资料</button><button id="cfList">下载全部态势资料</button></div><small id="cfSaved" role="status"></small><p class="cfDisclaimer">各幕按史料日期分列，独立于渡河版本。切换镜头不表示军队移动。队伍图标不代表兵力或实际阵位。</p></div><div class="csInfo" id="csOriginal"><div class="csMeta" id="csMeta"></div><h2 id="csHeading"></h2><p id="csSummary"></p>'+
 '<div class="csReadingTabs" role="group" aria-label="查看本渡材料"><button id="csReadVersions" aria-controls="csAccounts">地点与版本</button><button id="csReadFacts" aria-controls="csBackground">现场与背景</button></div>'+
 '<div id="csAccounts"><div class="csInfoBox"><b>今地参照</b><div id="csTowns"></div><div id="csPlace"></div></div>'+
 '<div class="csSourceHead"><b>同一阶段的不同记载</b><small>点标题切换，点原文查阅</small></div><div id="csVersions"></div>'+
 '<p class="csCaution" id="csCompare"></p><div id="csContext"></div><div class="csRead"><button id="csOpenSources">将这版存为资料卡</button><button id="csSave">导出本渡读图记录</button></div>'+
 '</div><div id="csBackground" hidden><p id="csCtxNote"></p><div id="csCards" role="region" aria-label="按当前渡次显示的独立旁证"></div>'+
 '<div class="csRead"><button id="csCtxSave">存本渡资料</button><button id="csCtxDownload">下载全部 18 条</button></div><small id="csCtxStatus" role="status"></small><p class="csSeparate">背景材料按渡次归类，保留各自的时间和地点。不会替换本版记载。</p></div>'+
 '<details id="csExport"><summary>继续制作　分镜、地图与字幕</summary>'+
 '<p>分镜与地名采用各渡当前选中的记载。只有今地参照，未绘行军线。地名轮显不表示先后。</p>'+
 '<div><button id="csStoryFile" disabled>MapStage 分镜</button><button id="csGeoFile" disabled>地名 GeoJSON</button></div>'+
 '<p>QGIS 可加载下列 ASC 文件。坐标系选 WGS 84（EPSG:4326）。高程单位为米，水面值 1 表示达到图层阈值，0 表示未标出。</p>'+
 '<div><button id="csDemFile" disabled>高程 ASC</button><button id="csWetFile" disabled>水面 ASC</button></div>'+
 '<p>分镜每渡 10 秒。固定短片与字幕均采用年表日期，不跟随异文切换。网页连播每渡 15 秒。</p>'+
 '<a href="示例/四渡赤水_剪辑与地图素材.zip" download>下载完整剪辑包 · 4 段视频、时间线和地图</a>'+
 '<div><button id="csSrtFile">短片字幕 SRT</button><a href="使用帮助.html#river-export" target="_blank" rel="noopener">制作指南 ↗</a></div><small role="status" id="csFileNote"></small></details></div></div>'+
 '<div class="csCredit">'+external('地形 Mapzen / USGS','https://registry.opendata.aws/terrain-tiles/')+'　 ·　'+external('河流 © OpenStreetMap contributors · ODbL','https://www.openstreetmap.org/copyright')+'　 ·　'+external('水面 Source: EC JRC/Google','https://global-surface-water.appspot.com/download')+'　 ·　'+external('地名 GeoNames · CC BY 4.0','https://www.geonames.org/export/')+'　 ·　方向另见'+link('sports','各渡分节叙述')+'。点地名看定位依据。</div>';
 let ix=0,versions=[0,0,0,0],focus='',relief=null,demand=false,playing=false,t=.43,request=0,last=0,walk=0;
 let mode=matchMedia('(prefers-reduced-motion: reduce)').matches?'stage':'follow',near=false,director=false,valley=false;
 const shot=()=>CrossingRecords.shot(ix,versions[ix]);
 const tracking=()=>mode==='follow'&&relief?.canFollow&&!!shot();
 const stage=()=>stages[ix],account=()=>stage().versions[versions[ix]];
 const date=v=>v.date.replaceAll(' ','');
 const supplement=RiverContext.mount(stop);
 const weather=RiverWeather.mount({stop,paint,point:(u,v)=>relief?.point(u,v)});
 const sides=RiverSides.mount({stop,open:openBoard,leave:leaveBoard,playing:()=>playing});
 const options=new URLSearchParams(location.search);
 let pending=options.get('view')==='forces'?Math.max(0,Math.min(7,(Number(options.get('scene'))||1)-1))|0:null;
 let pendingPart=options.has('detail')?Number(options.get('detail'))-1:undefined;
 let pendingTown;
 function openBoard(i,auto=false,part,town){
  if(!Number.isInteger(i)||!RiverSides.scenes[i])return;
  if(!relief){pending=i;pendingPart=part;pendingTown=town;return}
  if(!auto)stop();
  if(ix!==(i>>1)){ix=i>>1;preview=true;t=.43}
  focus='';
  sides.select(i,part,auto,false,town);refresh('forces',true)
 }
 function leaveBoard(){
  stop();focus='';manualLens=true;near=valley=director=false;
  refresh(shot()&&relief?.canFollow?'follow':'stage',true)
 }
 $('csForces').onclick=()=>mode==='forces'?leaveBoard():openBoard((sides.index>>1)===ix?sides.index:ix*2);
 $('cfPlay').onclick=play;
 const actions=$('csSteps');
 stages.forEach((s,i)=>{
  const b=el('button');b.innerHTML='<b>'+s.name+'<span> '+(s.dir==='西'?'← 西渡':'东渡 →')+'</span></b><small></small>';
  b.onclick=()=>select(i);actions.append(b)
 });
 function showSide(){
  const s=stage(),v=account(),keys=v.keys;
  $('csMeta').textContent=s.name+'　 /　'+date(v);
  $('csHeading').textContent=v.sites;
  $('csSummary').innerHTML=esc(v.note)+' '+link(v.ref,'查看出处');
  $('csCompare').textContent=s.compare;
  $('csContext').innerHTML='<p>'+esc(s.context)+' '+link(s.more,'查阅记载')+'</p>';
  $('csVersions').replaceChildren();
  s.versions.forEach((q,k)=>{
   const b=el('button');b.innerHTML='<b>'+esc(refs[q.ref][0])+'</b><small>'+esc(date(q))+'</small>';
   b.setAttribute('aria-pressed',String(k===versions[ix]));
   b.onclick=()=>{if(versions[ix]===k)return;stop();versions[ix]=k;window.changed?.();focus='';refresh();$('csVersions').children[k].focus({preventScroll:true})};
   b.style.gridRow=String(k+1);$('csVersions').append(b)
  });
  // Separate links from selection controls, so opening a source never switches the account.
  s.versions.forEach((q,k)=>{
   const [title,where,href]=refs[q.ref],a=el('a',href.startsWith('http:')?'原文 (HTTP) ↗':'原文 ↗');
   a.target='_blank';a.rel='noopener noreferrer';a.href=href;a.title=where;
   a.setAttribute('aria-label','打开原文 · '+title);a.style.gridRow=String(k+1);a.onclick=stop;
   $('csVersions').append(a)
  });
  $('csTowns').replaceChildren();
  for(const k of keys){
   const b=el('button',k);b.setAttribute('aria-pressed',String(k===focus));b.onclick=()=>pick(k);$('csTowns').append(b)
  }
  const film=shot(),on=tracking();
  supplement.sync(ix);weather.sync(ix,versions[ix],on);
  const board=mode==='forces';
  $('csRiver').hidden=!!on;$('csRiver').disabled=!relief;
  sides.sync(ix,board,relief,on,keys.length>0);
  if(!playing)$('csWatch').textContent=board?'▶ 连看态势':ix===3&&t===1?'↺ 重播四渡':'▶ 播放四渡';
  $('csPicture').disabled=!on&&!board;
  $('csNear').disabled=!keys.length||!relief;
  $('csValley').disabled=$('csFollow').disabled=$('csDirector').disabled=$('csBig').disabled=!film||!relief?.canFollow;
  for(const [id,active] of Object.entries({csValley:on&&valley,csFollow:on&&!near&&!director&&!valley,csDirector:on&&director,csBig:on&&near,csNear:!board&&!on&&mode!=='all'&&keys.length,csAll:!board&&!on&&(mode==='all'||!keys.length)}))$(id).setAttribute('aria-pressed',String(!!active));
  $('csSlate').hidden=$('csFollowNote').hidden=!on;
  $('csRegional').hidden=$('csPhoto').hidden=!!on;
  $('csPlayer').classList.toggle('tracking',!!on);
  $('csFoot').textContent=board?'图标指向今地参照。点击标记可核对地点，连看按史料换幕，不推演路径。':on?'人物约 1.7 米，河谷箭头只示方向。山河取自现代数据，取景、人数、队形与落脚点均为示意。':
   !keys.length?'此版本没有给出可定位的地点。仅保留现代区域底图，暂停跟拍。':
   !relief?.canFollow?'跟拍数据暂不可用。可对读各版或查看区域地图。':'图标指今天的聚落，未核定当年渡口。拖动平移，选“跟拍”回到队伍。';
  $('csFollowNote').innerHTML=on?'中央红军　·　'+link(film.ref,'查渡河方向')+'　·　'+link(v.ref,'查本版日期与地名'):'';
  $('csArea').textContent=on?film.caption+'　/　'+date(v):'';
  const info=$('csPlace');
  if(!keys.length)info.textContent='没有本版可定位的地点。底图不显示任何事件标记。';
  else if(!focus||!relief)info.textContent='选地名可放大周边。标记只指现代聚落，未确定当年渡口。';
  else{
   const [id,x,y]=relief.coords[focus],[place,note,ref]=places[focus];
   info.innerHTML='<strong>'+place+' · '+esc(focus)+'</strong> '+esc(note)+' '+link(ref,'地名依据')+'<br>'+external('GeoNames '+id,'https://www.geonames.org/'+id+'/')+'　'+y.toFixed(4)+'°N　'+x.toFixed(4)+'°E'
  }
  Array.from(actions.children).forEach((b,i)=>{
   b.setAttribute('aria-pressed',String(i===ix));b.querySelector('small').textContent=board?'前后史料':date(stages[i].versions[versions[i]])
  });
  $('csPhoto').textContent=board?'今地参照 · 非精确军位':keys.length?'现代聚落 · 非渡口坐标':'仅文字 · 无地名标点';
  $('csDir').textContent=s.name+'　'+(s.dir==='西'?'← 向西渡河':'向东渡河 →');
  $('csTerrain').setAttribute('aria-label',board?'双方态势 · '+RiverSides.scenes[sides.index].title:on?film.caption+'，中央红军向'+s.dir+'渡河的方向示意，位置与路径未核定':'现代区域地形参照，可拖动平移')
 }
 function paint(){
  if(tracking())relief.follow(account().keys,{...shot(),t,near,director,valley,env:weather.frame()});
  $('csTime').value=ix*1000+Math.round(t*1000);
  const seconds=Math.floor((ix+t)*15);
  $('csClock').textContent=preview?'预览':(seconds===60?'1:00':'0:'+String(seconds).padStart(2,'0'))+' / 1:00';
  $('csTime').parentElement.style.setProperty('--csLock',ix);
  $('csFade').style.opacity=playing&&!matchMedia('(prefers-reduced-motion: reduce)').matches?String(Math.max(0,1-Math.min(t,1-t)*18)):0;
  $('csTime').setAttribute('aria-valuetext',stage().name+' · 回放进度 '+Math.round(t*100)+'%')
 }
 function refresh(view=mode,instant=false){
  if((mode==='forces')!==(view==='forces'))stop();
  mode=view==='one'?'stage':view;
  showSide();
  if(mode==='forces'){sides.paint();return}
  paint();
  if(!tracking())relief?.view(account().keys,focus,focus?'one':mode==='all'?'all':'stage',instant)
 }
 function pick(k){
  if(!account().keys.includes(k))return;
  stop();focus=focus===k?'':k;refresh('stage')
 }
 function stop(){
  playing=false;cancelAnimationFrame(request);request=0;last=0;
  $('csPlay').textContent=ix===3&&t===1?'↺ 重播':'▶ 连播';$('csFade').style.opacity='0'
  sides.setPlaying(false);
  $('csWatch').textContent=mode==='forces'?'▶ 连看态势':ix===3&&t===1?'↺ 重播四渡':'▶ 播放四渡'
 }
 function select(i){
  if(mode==='forces'){openBoard(i*2);return}
  ix=i;focus='';t=.43;preview=true;stop();refresh();
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('csFade').animate([{opacity:.88},{opacity:0}],{duration:420})
 }
 function step(now){
  if(!playing)return;
  const dt=last?Math.min(100,now-last):0;last=now;
  if(mode==='forces'){
   walk+=dt;
   const duration=sides.duration();
   if(walk>=duration){
    walk-=duration;
    if(!sides.advance()){
     if(sides.index===7)return stop();
     openBoard(sides.index+1,true)
    }
   }
   request=requestAnimationFrame(step);return
  }
  walk+=dt*Number($('csRate').value);
  if(walk<15000){t=walk/15000;paint()}
  else if(ix===3){t=1;paint();stop();return}
  else{
   ix++;walk-=15000;t=walk/15000;focus='';refresh()
  }
  request=requestAnimationFrame(step)
 }
 function play(){
  if(playing){stop();return}
  if(mode==='forces'){
   if(sides.index===7)openBoard(0);
   window.stopMap?.();window.Formation?.stop();
   sides.start();playing=true;walk=0;last=0;sides.setPlaying(true);
   $('csWatch').textContent='Ⅱ 暂停态势';request=requestAnimationFrame(step);return
  }
  if(ix===3&&t>=1){select(0);t=0}
  if(preview||t===1)t=0;
  preview=false;weather.resume();
  window.stopMap?.();window.Formation?.stop();
  $('csWatch').textContent='Ⅱ 暂停回放';
  playing=true;walk=t*15000;last=0;$('csPlay').textContent='Ⅱ 暂停';request=requestAnimationFrame(step)
 }
 let preview=true,manualLens=false;
 $('csPlay').onclick=play;
 $('csWatch').onclick=()=>{
  if(playing)return stop();
  if(preview&&tracking()&&!manualLens&&!near&&!valley&&!matchMedia('(prefers-reduced-motion: reduce)').matches){director=true;showSide()}
  host.classList.add('csWatchMode');
  $('csSteps').scrollIntoView({block:'start'});
  play()
 };
 $('csRestart').onclick=()=>{stop();t=0;paint();play()};
 $('csTime').oninput=e=>{
  preview=false;const at=e.target.value/1000,next=Math.min(3,Math.floor(at));
  t=at-next;
  stop();
  if(ix!==next){ix=next;focus='';refresh(mode,true)}else paint()
 };
 $('csValley').onclick=()=>{valley=true;near=director=false;manualLens=true;focus='';refresh('follow')};
 $('csDirector').onclick=()=>{valley=near=false;director=true;manualLens=true;focus='';refresh('follow')};
 $('csFollow').onclick=()=>{valley=near=false;director=false;manualLens=true;focus='';refresh('follow')};
 $('csBig').onclick=()=>{valley=director=false;near=mode==='follow'?!near:true;manualLens=true;focus='';refresh('follow')};
 function enlarge(yes){
  $('csPlayer').classList.toggle('largePlayer',yes);document.body.classList.toggle('inCinema',yes);
  $('csFull').textContent=yes?'×':'⛶';
  $('csFull').setAttribute('aria-label',$('csFull').title=yes?'退出大屏':'大屏播放');
  relief?.size()
 }
 $('csFull').onclick=()=>enlarge(!$('csPlayer').classList.contains('largePlayer'));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('inCinema'))enlarge(false)});
 $('csLayerBtn').onclick=()=>{
  const on=$('csLayers').hidden;
  $('csLayers').hidden=!on;$('csLayerBtn').setAttribute('aria-expanded',String(on));
  $('csLayerBtn').textContent='图层与数据 '+(on?'▴':'▾')
 };
 function report({engine,flat,km,pixels,scaleY,frame,board,city}){
  const c=$('csTerrain');
  c.dataset.engine=engine;
  c.dataset.presentation=board?'forces':frame?'follow':'region';c.dataset.area=frame?.key||'';
  $('csNeedle').style.transform='rotate('+(frame?.compass||0)+'deg)';
  if(frame){
   $('csContour').disabled=false;
   c.dataset.count=String(frame.count);
   c.dataset.spanKm=String(frame.width);
   // Centre plane, perpendicular to the lens. Perspective varies across the image.
   const px=Math.max(1,c.clientWidth),limit=frame.width*1000*Math.min(.17,108/px);
   const power=10**Math.floor(Math.log10(limit)),m=power*(limit>=power*5?5:limit>=power*2?2:1);
   const bar=$('csScale');
   bar.firstElementChild.textContent=(flat?'约 ':'中心约 ')+m+' m';
   bar.lastElementChild.style.width=(m*px/(frame.width*1000)).toFixed(2)+'px';
   $('cs3d').disabled=engine!=='three';$('csHeight').disabled=true;
   $('cs3d').setAttribute('aria-pressed',String(!flat));$('csFlat').setAttribute('aria-pressed',String(flat));
   const label='现代地形　/　'+(flat?'俯视示意':near?'三维近景':valley?'河谷远景':director?'自动运镜':'三维跟拍');
   if($('csMapMode').textContent!==label)$('csMapMode').textContent=label;
   return
  }
  delete c.dataset.count;delete c.dataset.spanKm;
  if(city){
   $('csNeedle').style.transform='rotate('+(-city.angle)+'rad)';
   $('csHeight').disabled=true;$('csContour').disabled=true;
   $('cs3d').disabled=false;
   $('cs3d').setAttribute('aria-pressed',String(!flat));$('csFlat').setAttribute('aria-pressed',String(flat));
   $('csMapMode').textContent='叙永 · 县志街道图约对今地，尺度仅示意';
   return
  }
  $('csContour').disabled=false;
  $('cs3d').disabled=engine!=='three';$('csHeight').disabled=flat;
  $('cs3d').setAttribute('aria-pressed',String(!flat));$('csFlat').setAttribute('aria-pressed',String(flat));
  $('csMapMode').textContent=engine==='cpu'?'现代地形 · 兼容俯视':flat?'现代地形 · 俯视':'现代地形 · 高度 ×'+scaleY;
  $('csScale').firstElementChild.textContent='约 '+km+' km';
  $('csScale').lastElementChild.style.width=pixels+'px'
 }
 ['csPlus','csMinus','cs3d','csFlat','csAll','csWater','csHeight','csContour'].forEach(id=>$(id).disabled=true);
 $('csAll').onclick=()=>{focus='';refresh('all')};
 $('csLocator').onclick=$('csAll').onclick;
 $('csNear').onclick=()=>{focus='';refresh('stage')};
 $('csPlus').onclick=()=>relief?.mag(.72);
 $('csMinus').onclick=()=>relief?.mag(1/.72);
 $('cs3d').onclick=()=>relief?.layer('flat',false);
 $('csFlat').onclick=()=>relief?.layer('flat',true);
 let accent=true;
 $('csWater').onchange=e=>{
  relief?.layer('blue',e.target.checked);
  $('csRiver').setAttribute('aria-pressed',String(accent&&e.target.checked))
 };
 $('csRiver').onclick=()=>{
  const input=$('csWater');
  accent=!input.checked||!accent;
  if(!input.checked){input.checked=true;relief?.layer('blue',true)}
  relief?.layer('accent',accent);$('csRiver').setAttribute('aria-pressed',String(accent))
 };
 $('csContour').onchange=e=>relief?.layer('contour',e.target.checked);
 $('csHeight').onchange=e=>relief?.layer('scale',Number(e.target.value));
 const jumpTo=id=>{
  stop();const panel=$(id);panel.open=true;panel.scrollIntoView({block:'start'})
 };
 host.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>jumpTo(b.dataset.open));
 $('csOpenSources').onclick=()=>{
  stop();Sources.saveStory(ix,versions[ix])
 };
 $('csExport').ontoggle=()=>{if($('csExport').open)stop()};
 for(const [id,make] of Object.entries({
  csStoryFile:()=>saveJSON(CrossingFiles.selected(versions).story,'story.json'),
  csGeoFile:()=>save(JSON.stringify(CrossingFiles.selected(versions).points,null,2),'chishui-sites.geojson','application/geo+json'),
  csDemFile:()=>save(relief.grid('dem'),'chishui-dem.asc','text/plain'),
  csWetFile:()=>save(relief.grid('water'),'chishui-water.asc','text/plain'),
  csSrtFile:()=>save('\ufeff'+CrossingFiles.subtitles(),'四渡赤水_分段示意.srt','application/x-subrip;charset=utf-8')
 })){
  $(id).onclick=()=>{
   $('csFileNote').textContent='';
   try{make()}catch(err){$('csFileNote').textContent='无法生成文件，请检查本地文件包。'+err.message}
  }
 }
 $('csPicture').onclick=()=>{
  stop();if(mode==='forces')return sides.picture();
  if(!tracking())return;
  const src=$('csTerrain'),out=el('canvas'),w=out.width=Math.max(950,src.width),h=Math.round(w*src.height/src.width);
  out.height=h+171;
  const g=out.getContext('2d'),condition=weather.caption()||'中性光 · 未指定天气';
  g.drawImage(src,0,0,w,h);g.fillStyle='#103a33';g.fillRect(0,h,w,171);
  const bar=$('csScale'),len=parseFloat(bar.lastElementChild.style.width)*w/src.clientWidth;
  g.save();g.translate(w/2,16);g.fillStyle='#14332cf0';g.fillRect(-len/2-22,0,len+44,44);
  g.fillStyle='#fffdf0';g.font='600 16px sans-serif';g.textAlign='center';g.fillText(bar.firstElementChild.textContent,0,21,len+36);
  g.fillRect(-len/2,32,len,2);g.fillRect(-len/2,27,2,5);g.fillRect(len/2-2,27,2,5);g.restore();
  const line=(s,y,n,c='#fffbed')=>{g.font='600 '+n+'px "Microsoft YaHei",sans-serif';g.fillStyle=c;g.fillText(s,24,h+y,w-48)};
  line('四渡赤水   /   '+stage().name+' · '+shot().caption+'   /   '+date(account())+'     '+condition,34,23,'#ffdfa1');
  line('现代地形 · 人物仅示方向，未复原路线与人数。光照、天气与假设对象均为示意。',65,18);
  line('日期与地点据 '+refs[account().ref][0]+'　'+(condition.startsWith('日记')?'阴晴记载不一，均见吴林侠转引。':'方向据四渡赤水纪念馆。'),94,16);
  line('Mapzen / USGS   ·   Source: EC JRC/Google   ·   GeoNames CC BY 4.0    /    rubyyii.github.io/Florian',125,15,'#c6dbd1');
  line('现代河道　© OpenStreetMap contributors · www.openstreetmap.org/copyright · ODbL 1.0',149,15,'#99edff');
  out.toBlob(blob=>{if(blob)save(blob,'四渡赤水-'+stage().name+'-'+condition.replaceAll('/','-')+'.png','image/png');else notify('无法导出当前画面。',true)},'image/png')
 };
 $('csSave').onclick=()=>{
  const s=stage(),v=account();
  const lines=['四渡赤水 · '+s.name+'　1935 年','整理摘要，所引日期和地点分版本保存。','本次所选　'+v.date+'　'+v.sites,'示意方向　向'+s.dir+'　'+refs.sports[2],s.context,refs[s.more].join('　'),s.compare,'','各版对读'];
  for(const q of s.versions)lines.push(q.date+'　'+q.sites,q.note,refs[q.ref].join('　'),'');
  lines.push('现代地名参照　GeoNames CC BY 4.0 · https://www.geonames.org/export/');
  if(!v.keys.length)lines.push('本版没有可定位的地名。');
  if(relief)for(const k of v.keys){const [id,x,y]=relief.coords[k];lines.push(k+'　'+places[k][1],y+'°N '+x+'°E　https://www.geonames.org/'+id+'/',refs[places[k][2]].join('　'))}
  lines.push('地形　Mapzen / USGS　https://registry.opendata.aws/terrain-tiles/','水面　EC JRC/Google　https://global-surface-water.appspot.com/download','河道　© OpenStreetMap contributors · ODbL 1.0　https://www.openstreetmap.org/copyright','地形与水面为现代参照，不能证明当年河道。队伍是方向示意，不能据此推算兵力、渡河方式、路径或时长。');
  if(shot())lines.push('跟拍取景　'+shot().caption+'　方向另据 '+refs[shot().ref].join('　'),'画面为现代地形上的方向符号。取景不指认渡口或路径。');
  lines.push('','本渡背景 · 独立整理，以下材料不代表所选版本的记载。',RiverContext.issues[ix]);
  for(const r of RiverContext.list(ix))lines.push(r.title+'　'+r.card.place+'　'+r.card.date,r.card.text,r.card.source+'　'+r.card.url,'');
  save('\ufeff'+lines.join('\r\n'),'四渡赤水-'+s.name+'-对读.txt','text/plain;charset=utf-8')
 };
 async function load(){
  if(demand)return;demand=true;
  try{
   const include=file=>new Promise((ok,bad)=>{const script=el('script');script.src='app/'+file+'.js';script.onload=ok;script.onerror=bad;document.head.append(script)});
   await Promise.all([window.ChishuiGrid||include('chishui-data'),window.RiverWindows||include('river-windows').catch(()=>null)]);
   relief=await riverRelief($('csView'),$('csTerrain'),$('csPins'),report,pick);
   $('csLoading').hidden=true;
   ['csStoryFile','csGeoFile','csDemFile','csWetFile'].forEach(id=>$(id).disabled=false);
   ['csPlus','csMinus','csFlat','csAll','csWater','csContour'].forEach(id=>$(id).disabled=false);
   if(pending!==null){const i=pending,part=pendingPart;pending=null;pendingPart=undefined;openBoard(i,false,part,pendingTown);pendingTown=undefined}else refresh(mode,true)
  }catch(err){
   $('csLoading').textContent='地形载入失败。请检查完整下载包或使用新版 Chrome / Edge。仍可对读记载。';
   $('csNear').disabled=true;console.warn('地形读取失败',err)
  }
 }
 window.Crossings={
  // Only the source selections and the reading position are portable. Never persist the simulation.
  snapshot(){return {kind:'chishui-reading-v1',sources:stages.map((s,i)=>s.versions[versions[i]].ref),stage:ix,tick:Math.round(t*1000),...(mode==='forces'?{scene:sides.index,...sides.position()}:{})}},
  prepare(view){
   const old=view===undefined;
   if(!old)failIf(!view||view.kind!=='chishui-reading-v1'||!Array.isArray(view.sources)||view.sources.length!==stages.length||
    !Number.isInteger(view.stage)||!stages[view.stage]||!Number.isInteger(view.tick)||view.tick<0||view.tick>1000||
    (view.scene!==undefined&&(!Number.isInteger(view.scene)||!RiverSides.scenes[view.scene]||view.scene>>1!==view.stage))||
    (view.part!==undefined&&(!Number.isInteger(view.part)||!RiverDetail.steps[view.scene]?.rows[view.part]))||
    (view.town!==undefined&&(view.scene!==1||!['area','model','walls'].includes(view.town)))||
    Object.keys(view).some(k=>!['kind','sources','stage','tick','scene','part','town'].includes(k)),'四渡读图记录无效。');
   const choice=stages.map((s,i)=>old?0:s.versions.findIndex(a=>a.ref===view.sources[i]));
   failIf(choice.some(v=>v<0),'四渡版本无法匹配，项目未更换。');
   return ()=>{
    stop();weather.exit();supplement.show(false);
    if($('csPlayer').classList.contains('largePlayer'))enlarge(false);
    versions=choice;ix=old?0:view.stage;t=old?.43:view.tick/1000;focus='';manualLens=valley=near=director=false;preview=old;
    host.classList.remove('csWatchMode');
    pending=null;pendingPart=undefined;sides.select(ix*2,undefined,false,true);
    if(view?.scene!==undefined)openBoard(view.scene,false,view.part,view.town||'area');
    else refresh(matchMedia('(prefers-reduced-motion: reduce)').matches?'stage':'follow',true)
   }
  },
  situation(i){window.Campaign?.localView();openBoard(i);host.scrollIntoView({block:'start'})},
  background(i,id){
   window.Campaign?.localView();
   if(mode==='forces')leaveBoard();select(i);supplement.show(true,id);
   $('csReadFacts').scrollIntoView({block:'center'})
  },
  visible(v){if(v){load();if(relief){relief.size();refresh(mode,true)}}else{
   stop();weather.exit();if(document.body.classList.contains('inCinema'))enlarge(false);relief?.cancel()
  }},
  jump(i,j=0){window.Campaign?.localView();if(mode==='forces')leaveBoard();supplement.show(false);versions[i]=j;select(i);host.scrollIntoView({block:'start'})},stop
 };
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 $('mapDesk').addEventListener('toggle',()=>{if($('mapDesk').open)stop()});
 $('formation').addEventListener('toggle',()=>{if($('formation').open)stop()});
 refresh(mode,true)
})();

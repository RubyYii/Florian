// 方位图仅表达文献中的相对关系，不推算比例、朝向和未载行动。
(()=>{
 const $=rootEl,host=$('formationApp');
 const texts={
  high:['《史记》卷八 · 高祖本纪，高祖五年','https://zh.wikisource.org/zh-hant/史記/卷008'],
  xiang:['《史记》卷七 · 项羽本纪，垓下段','https://ctext.org/text.pl?if=gb&node=4890&remap=gb&show=parallel'],
  money:['《史记》卷三十 · 平准书，汉兴段','https://zh.wikisource.org/zh-hant/史記/卷030'],
  rent:['《汉书》卷二十四上 · 食货志上','https://zh.wikisource.org/zh-hant/漢書/卷024上'],
  debate:['施丁等，垓下之战的“垓下”到底在哪里？《光明日报》学术讨论，2010','https://www.sinoss.net/c/2010-09-14/526784.shtml'],
  tax:['GU Xiao-yong、ZHANG Bo，《社会战乱对汉唐间农业税制嬗变影响的分析》，2006，摘要','https://journal.bit.edu.cn/sk/article/id/20060622']
 };
 const slots=['对方','左','当面','右','后','更后'],positions=['项羽所部','孔将军','淮阴侯','费将军','汉王','绛侯、柴将军'];
 const stage=(name,focus,action,note)=>({name,focus,action,note,slots:positions.slice(),source:texts.high[0],url:texts.high[1]});
 const demo=[
  stage('垓下 · 相对阵位',[1,2,3,4,5],'淮阴侯在当面，孔、费分居左右。汉王在后，绛侯和柴将军又居其后。','图上左右取自文字。原文以“皇帝”回称刘邦，图中标为汉王。'),
  stage('淮阴侯 · 初次接战',[2],'记载淮阴侯先接战，未占优势，随后退却。','没有给出距离、角度或确切时刻。此处保留初始阵位，只突出行动者。'),
  stage('孔、费二将 · 记载转折',[1,3],'叙事转到孔将军和费将军，随后记楚军不利。','该段没有给出命令发出者或确切口令，不能据此补出两条行进路线。'),
  stage('淮阴侯 · 再次行动',[2,0],'记载淮阴侯再次行动，楚军在垓下败退。','《项羽本纪》还记载了粮食耗尽的状况。两篇本纪的叙述重点不同。')
 ];
 const metrics=['战阵与指挥','兵力与口径','后勤与补给','医疗与救护','技术条件','天气','地形与地点','税收','经济政策','人口与民生','财产与设施损毁','人员损失','政策与舆论','战争得失','二手研究'];
 const bg=(metric,party,scope,value,k)=>({metric,party,scope,value,source:texts[k][0],url:texts[k][1]});
 const context=[
  bg('兵力与口径','汉方','高祖本纪所叙垓下','传世文本称淮阴侯所领三十万。不能直接当作汉方全部参战人数。','high'),
  bg('兵力与口径','楚方','高祖本纪所叙垓下','该篇估项羽部约十万人。与另一篇的定性叙述分开阅读。','high'),
  bg('后勤与补给','楚方','项羽本纪所叙垓下','叙事写到兵少、食物耗尽，没有逐日库存。','xiang'),
  bg('战争得失','汉方','垓下阶段','文本叙述汉方与诸侯取胜。没有可直接计算净收益的收支表。','high'),
  bg('战争得失','楚方','垓下阶段','文本叙述楚军失败，项羽离开。战果叙事不能直接换算财产损失。','xiang'),
  bg('地形与地点','研究者','遗址定位争议','学术讨论涉及地域与聚落名称的区别。此例不指定唯一现代坐标。','debate'),
  bg('人口与民生','居民','秦末汉初 · 跨地区','记失业、饥馑和储备匮乏。无法从这段叙述单独归因于垓下。','rent'),
  bg('税收','汉廷','天下既定之后','记田租按十五分之一征收。属于战后制度背景，不能套为战役当日税率。','rent'),
  bg('经济政策','商人','汉初及其后','平准书记商人曾受服用、乘车及税收限制，后又有所放宽。','money'),
  bg('政策与舆论','汉廷与商人','政策立场','史书叙述可以反映政策方向。此处未见足以代表各地民间态度的材料。','money'),
  bg('二手研究','跨朝研究','汉唐之间 · 长时段','论文讨论战乱、户籍人口减少与土地荒芜同农业税制变化的关系。仅供扩展阅读。','tax')
 ];
 let stages=[],rows=[],i=0,timer;
 host.innerHTML='<div class="row gap"><button class="strong" id="gx">载入垓下之战</button><button id="newStage">录入阵位与行动</button><button id="copyStage">复制阶段再改</button></div>'+
 '<p class="small">点人名查看相关阶段及出处，深色表示本段提及。方位取自文字，不对应实际坐标、兵力比例或真实朝向。</p>'+
 '<div id="board"><div class="row spread"><b id="phase"></b><div class="row"><button id="stagePrev">上一阶段</button><button id="stagePlay">回放</button><button id="stageNext">下一阶段</button></div></div><div id="ranks"></div><div id="people" hidden></div><p id="act"></p><p id="limit" class="small"></p><div class="small" id="stageRef"></div><div class="row gap"><select id="phaseList" aria-label="阶段"></select><button id="delStage">移除当前阶段</button></div></div>'+
 '<div id="stageForm" hidden><div class="paramGrid" id="st-fields"></div><div class="row gap"><button id="commitStage" class="strong">另存新阶段</button><button id="cancelStage">取消</button></div></div>'+
 '<details id="background"><summary>多方对照 · 后勤、政策、战损与经济背景</summary><p class="small">每方每项单独录入，第三方可填居民、商人或其他群体。时间、范围、币值和单位务必写明。空缺不能记成零，不计算跨口径净额。</p><div id="bg-fields" class="paramGrid"></div><datalist id="labels"></datalist><div class="row gap"><button id="addMetric" class="strong">添加指标记录</button><select id="filterMetric" aria-label="按指标比较"></select></div><div id="compare"></div></details>';
 const names={name:'项目与阶段',action:'指挥者与行动记载',note:'争议与未载内容',source:'出处与卷页',url:'网址（选填）',metric:'指标（可自填）',party:'一方或群体',scope:'时期、地域、单位',value:'记载或数值'};
 function input(area,k,label){const l=el('label',label),v=el('input');v.id=area+k;v.maxLength=650;l.append(v);$(area+'fields').append(l);return v}
 for(const k of ['name','action','note','source','url'])input('st-',k,names[k]);
 slots.forEach((name,j)=>{const v=input('st-',j,name+' · 未载可留空');v.maxLength=43;const f=el('input');f.type='checkbox';f.id='focus'+j;const l=el('label','本段提及');l.prepend(f);v.after(l)});
 for(const k of ['metric','party','scope','value','source','url'])input('bg-',k,names[k]);$('bg-metric').setAttribute('list','labels');
 metrics.forEach(m=>$('labels').append(new Option(m,m)));
 const ref=(r)=>{const a=el(r.url?'a':'span',r.source);if(r.url){a.href=r.url;a.rel='noreferrer';a.target='_blank'}return a};
 function valid(r,st){
  failIf(!r||!safe(r.source,650)||typeof r.url!=='string'||r.url&&(!safe(r.url,650)||!/^https?:\/\//i.test(r.url)),'请补齐出处。链接只接受 http 或 https。');
  if(st)failIf(!safe(r.name,650)||!safe(r.action,650)||typeof r.note!=='string'||r.note.length>650||!Array.isArray(r.slots)||r.slots.length!==6||!r.slots.every(t=>typeof t==='string'&&t.length<44)||!Array.isArray(r.focus)||!r.focus.every(x=>Number.isInteger(x)&&x>=0&&x<6),'请填写阶段、行动并检查阵位。');
  else failIf(![r.party,r.metric,r.scope,r.value].every(x=>safe(x,650)),'请写明指标、参与方、范围和记载。');
 }
 function stop(){clearInterval(timer);timer=null;$('stagePlay').textContent='回放'}
 function render(){
  $('board').hidden=!stages.length;$('copyStage').disabled=!stages.length;if(!stages.length)return;
  const r=stages[i];$('phase').textContent=(i+1)+' / '+stages.length+'　'+r.name;
  $('phaseList').replaceChildren();stages.forEach((s,j)=>opt($('phaseList'),j,s.name));$('phaseList').value=i;
  $('stagePrev').disabled=!i;$('stageNext').disabled=i>=stages.length-1;$('stagePlay').disabled=stages.length<2;
  $('ranks').replaceChildren();$('people').hidden=true;
  slots.forEach((name,j)=>{
   const v=el('button',null,r.focus.includes(j)?'emphasis':'');v.type='button';v.disabled=!r.slots[j];v.title='查看各阶段提到此人的记载';
   v.append(el('small',name),el('b',r.slots[j]||'未载'));
   v.onclick=()=>{stop();const target=r.slots[j],box=$('people');box.hidden=false;box.replaceChildren(el('b',target+' · 文献中标出的阶段'));
    stages.forEach((p,t)=>{if(!p.focus.some(k=>p.slots[k]===target))return;
     const go=el('button',(t+1)+'　'+p.name+'　'+p.action);go.onclick=()=>{i=t;render()};box.append(go,ref(p))
    });
    if(box.children.length===1)box.append(el('p','尚无单独标注的行动。'))
   };
   $('ranks').append(v)
  });
  $('act').textContent=r.action;$('limit').textContent=r.note;$('stageRef').replaceChildren(ref(r))
 }
 function compare(){
  const out=$('compare'),f=$('filterMetric'),all=[...new Set([...metrics,...rows.map(r=>r.metric)])],old=f.value;
  f.replaceChildren();opt(f,'','全部指标');all.forEach(k=>opt(f,k,k));if(all.includes(old))f.value=old;
  out.replaceChildren();
  for(const k of all.filter(m=>!f.value||m===f.value)){
   const group=rows.filter(r=>r.metric===k),title=el('h4',k+(group.length?'':' · 未录'));out.append(title);if(!group.length)continue;
   const grid=el('div',null,'bgGrid');out.append(grid);
   for(const r of group){
    const card=el('article',null,'sourcepaper'),copy=el('button','另录版本'),del=el('button','移除');
    copy.onclick=()=>{for(const x of ['party','scope','value','source','url','metric'])$('bg-'+x).value=r[x];$('bg-metric').focus()};
    del.onclick=()=>{if(confirm('移除这条记录？')){rows.splice(rows.indexOf(r),1);compare();changed()}};
    card.append(el('b',r.party),el('div',r.scope,'small'),el('p',r.value),ref(r),el('br'),copy,del);grid.append(card)
   }
  }
 }
 $('gx').onclick=()=>{
  stop();const existing=stages.findIndex(s=>s.name===demo[0].name&&s.source===demo[0].source);
  if(existing<0){if(stages.length>196||rows.length+context.length>500)return notify('请另存项目后分组录入。',true);i=stages.length;stages.push(...clone(demo));rows.push(...clone(context));changed()}else i=existing;
  render();compare()
 };
 $('stagePlay').onclick=()=>{if(timer)return stop();if(i===stages.length-1)i=0;render();$('stagePlay').textContent='暂停';timer=setInterval(()=>{i++;render();if(i===stages.length-1)stop()},3400)};
 $('stageNext').onclick=()=>{stop();i++;render()};$('stagePrev').onclick=()=>{stop();i--;render()};$('phaseList').onchange=e=>{stop();i=+e.target.value;render()};
 $('formation').ontoggle=()=>{if(!$('formation').open)stop()};
 $('delStage').onclick=()=>{stop();if(confirm('移除当前阶段？')){stages.splice(i,1);i=Math.max(0,i-1);render();changed()}};
 function form(r={}){
  stop();$('stageForm').hidden=false;for(const k of ['name','action','note','source','url'])$('st-'+k).value=r[k]||'';
  slots.forEach((_,j)=>{$('st-'+j).value=r.slots?.[j]||'';$('focus'+j).checked=r.focus?.includes(j)||false});$('st-name').focus()
 }
 $('newStage').onclick=()=>form();$('copyStage').onclick=()=>form(stages[i]);$('cancelStage').onclick=()=>$('stageForm').hidden=true;
 $('commitStage').onclick=()=>{try{
  const r={slots:slots.map((_,j)=>$('st-'+j).value),focus:slots.map((_,j)=>j).filter(j=>$('focus'+j).checked)};
  for(const k of ['name','action','note','source','url'])r[k]=$('st-'+k).value.trim();
  valid(r,true);failIf(stages.length>=200,'最多录入 200 个阶段。');stop();stages.push(r);i=stages.length-1;$('stageForm').hidden=true;render();changed()
 }catch(e){notify(e.message,true)}};
 $('filterMetric').onchange=compare;
 $('addMetric').onclick=()=>{try{
  const r={};for(const k of ['metric','party','scope','value','source','url'])r[k]=$('bg-'+k).value.trim();
  valid(r,false);failIf(rows.length>=500,'最多录入 500 条背景。');rows.push(r);$('filterMetric').value='';compare();$('filterMetric').value=r.metric;compare();changed();$('bg-value').value=''
 }catch(e){notify(e.message,true)}};
 window.Formation={stop,snapshot:()=>clone({stages,rows,i}),prepare(d={stages:[],rows:[],i:0}){
  failIf(!Array.isArray(d.stages)||!Array.isArray(d.rows)||d.stages.length>200||d.rows.length>500||!Number.isInteger(d.i)||d.i<0||d.i>=Math.max(1,d.stages.length),'阵位或背景数据有误。');
  d.stages.forEach(r=>valid(r,true));d.rows.forEach(r=>valid(r,false));
  return ()=>{stop();({stages,rows,i}=d);$('stageForm').hidden=true;$('filterMetric').value='';host.querySelectorAll('input').forEach(v=>{v.value='';v.checked=false});render();compare()}
 }};
 render();compare()
})();

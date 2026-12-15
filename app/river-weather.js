// Scene settings are disposable. Nothing in this module writes to an account or a project.
window.RiverWeather=(()=>{
 const $=rootEl;
 const label={neutral:'',cloud:'陈伯钧记阴',sun:'伍云甫记晴',rain:'降雨',snow:'降雪',mist:'薄雾',night:'夜色'};
 const palette={cloud:['#53677977','#54637842'],sun:['#ffdf8870','#fffcb80b'],night:['#072041bf','#14244480'],
  rain:['#3c536b86','#2940604b'],snow:['#cedde98c','#eff4ff37'],mist:['#eff4f591','#e5ece809']};
 let seed=131;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const particles=Array.from({length:580},()=>[rand(),rand(),.28+.72*rand()]);
 function tint(ctx,w,h,t,sky){
  if(!palette[sky])return;
  const time=matchMedia('(prefers-reduced-motion: reduce)').matches?0:t*15;
  ctx.save();
  const g=ctx.createLinearGradient(.19*w,0,.41*w,h);
  g.addColorStop(0,palette[sky][0]);g.addColorStop(1,palette[sky][1]);
  ctx.fillStyle=g;
  if(sky==='sun')ctx.globalCompositeOperation='soft-light';
  ctx.fillRect(0,0,w,h);
  if(sky==='mist'){
   ctx.scale(w,h);
   for(let j=0;j<12;j++){
    ctx.save();ctx.translate((j*.391+time*.025)%1.6-.32,.09+(j*.217%.8));ctx.scale(.54,.1+j%3*.04);
    const fog=ctx.createRadialGradient(0,0,0,0,0,1);
    fog.addColorStop(0,'#f3f7f450');fog.addColorStop(1,'#f3f7f400');
    ctx.fillStyle=fog;ctx.fillRect(-1,-1,2,2);ctx.restore()
   }
  }else if(sky==='rain'||sky==='snow'){
   const snow=sky==='snow',n=Math.min(particles.length,Math.floor(w*h/1000)+65);
   ctx.fillStyle='#fffeff';ctx.strokeStyle='#d7efff';
   for(let i=0;i<n;i++){
    const [x0,y0,z]=particles[i],y=((y0+time*z*(snow?.13:1.33))%1.08)-.04;
    const x=(1+x0+(snow?.023*Math.sin(i+time*1.36):-.058*y))%1*w;
    ctx.beginPath();ctx.globalAlpha=z*(snow?.95:.7);
    if(snow){ctx.arc(x,y*h,.35+z*1.94,0,Math.PI*2);ctx.fill()}
    else{ctx.lineWidth=.4+z*.9;ctx.moveTo(x,y*h);ctx.lineTo(x-z*2.8,y*h+z*17);ctx.stroke()}
   }
  }
  ctx.restore()
 }
 function mount({paint,stop,point}){
  const strip=$('csEnvironment'),stamp=$('csEnvBadge');
  strip.innerHTML=
   '<div id="csMode" role="group" aria-label="画面依据"><button id="csHistory" data-view="history">史料回放</button><button id="csDiary" data-view="diary">天气对读</button><button id="csWhat" data-view="if">IF 假设</button></div>'+
   '<div id="csEnvActions"><span id="csSkyHint"></span><div id="csReading" hidden><button data-sky="cloud">陈伯钧 · 阴</button><button data-sky="sun">伍云甫 · 晴</button></div>'+
   '<div id="csTry" hidden><button data-sky="mist">薄雾</button><button data-sky="rain">降雨</button><button data-sky="snow">降雪</button><button data-sky="night">夜色</button><button id="csGrove">山林</button><button id="csEdit" aria-expanded="false" aria-controls="csChanges">地形与建筑 ▾</button></div>'+
   '<button id="csAB" hidden>对照原景</button></div>';
  $('csChanges').innerHTML=
   '<div id="csTools" role="group" aria-label="选择假设改动"><button data-edit="up">抬高</button><button data-edit="down">压低</button><button data-edit="house">放建筑</button><button id="csCentre">用画面中心</button><button id="csUndo">撤销</button><button id="csClear">清空</button></div><div id="csActionNote" role="status"></div>';
  let binding='',chapter=0,can=false,panel='history',sky='neutral',before=false,tool='',open=false,grove=false,edits=[];
  const modeButtons=[...strip.querySelectorAll('[data-view]')],skyButtons=[...strip.querySelectorAll('[data-sky]')];
  const editButtons=[...$('csTools').querySelectorAll('[data-edit]')];
  const set=(b,on)=>b.setAttribute('aria-pressed',String(on));
  const reset=()=>{panel='history';sky='neutral';before=open=false;tool='';grove=false;edits=[]};
  const houses=()=>edits.filter(v=>v.kind==='house').length;
  const raised=()=>edits.length>houses();
  function caption(){
   if(!can||panel==='history')return '';
   if(before)return '原景对照 · 中性光';
   if(panel==='diary')return sky==='neutral'?'日记对读 · 未选天气':'日记示意 · '+label[sky];
   const active=[label[sky],grove?'山林':'',raised()?'改地形':'',houses()?'建筑 ×'+houses():''].filter(Boolean);
   return '假设 · '+(active.join(' / ')||'未作改动')
  }
  function controls(msg=''){
   const diary=panel==='diary',test=panel==='if';
   strip.dataset.active=panel;
   $('csDiary').disabled=!can||chapter!==0;
   $('csDiary').title=!can?'请先选择有地名的跟拍镜头':chapter?'本渡没有可用于对读的天气记录':'比较同日的两份日记';
   $('csWhat').disabled=!can;
   for(const b of modeButtons)set(b,b.dataset.view===panel);
   for(const b of skyButtons)set(b,sky===b.dataset.sky&&!before);
   for(const b of editButtons)set(b,tool===b.dataset.edit);
   $('csReading').hidden=!diary;$('csTry').hidden=!test;
   $('csSkyHint').hidden=diary||test;
   $('csSkyHint').textContent=can?RiverContext.hint[chapter]:'天气仅用于有地名的跟拍';
   set($('csGrove'),grove&&!before);
   $('csAB').hidden=sky==='neutral'&&!edits.length&&!grove;
   $('csAB').textContent=before?'返回试看':'对照原景';set($('csAB'),before);
   $('csChanges').hidden=!test||!open;
   $('csEdit').setAttribute('aria-expanded',String(open));$('csEdit').textContent='地形与建筑 '+(open?'▴':'▾');
   $('csUndo').disabled=!edits.length;$('csClear').disabled=!edits.length&&sky==='neutral'&&!grove;
   $('csCentre').disabled=!tool||before;
   $('csTerrain').classList.toggle('csPick',!!tool&&!before);
   $('csActionNote').textContent=msg||(before?'正在看原景。点「返回试看」继续。':
    (tool?'点地形选择位置，也可用画面中心。':'先选工具，再点地图。')+'本渡有 '+edits.length+' 处假设改动。'+(raised()?'起伏为示意，现代水面已暂时隐藏。':''));
   $('csWater').disabled=(!can&&!$('csTerrain').hasAttribute('data-engine'))||(raised()&&!before);
   stamp.hidden=!caption();stamp.textContent=caption();stamp.dataset.tone=before?'plain':panel;
   const note=$('csEnvNote');note.hidden=panel==='history';note.replaceChildren();
   if(diary){
    note.append('1 月 29 日，伍云甫记零时三十分出发，陈伯钧记约凌晨三时出发。天气观测时地未明。',RiverContext.source(RiverContext.list(0)[0],'查日记转引'))
   }else if(test){
    note.textContent='山林等布景均为假设，不随项目保存。换渡、换记载或退出跟拍会清除，留图请先点「导出此帧」。'
   }
  }
  function update(){controls();paint()}
  for(const b of modeButtons)b.onclick=()=>{
   const x=b.dataset.view;
   if(x!=='history'&&(!can||x==='diary'&&chapter))return;
   if(panel===x&&x!=='history')return;
   reset();panel=x;update()
  };
  for(const b of skyButtons)b.onclick=()=>{
   const x=b.dataset.sky;
   if(!can||panel==='history'||(panel==='diary')!==['sun','cloud'].includes(x))return;
   sky=!before&&x===sky?'neutral':x;before=false;update()
  };
  $('csAB').onclick=()=>{stop();before=!before;update()};
  $('csGrove').onclick=()=>{if(panel==='if'){grove=!grove;before=false;update()}};
  $('csEdit').onclick=()=>{open=!open;tool='';if(open)stop();update()};
  for(const b of editButtons)b.onclick=()=>{stop();before=false;tool=tool===b.dataset.edit?'':b.dataset.edit;update()};
  function apply(x,y){
   if(!can||panel!=='if'||!tool||!open||before)return;
   stop();
   if(edits.length>=24)return controls('单镜头可标 24 处。请先撤销一处。');
   const spot=point(x,y);
   if(!spot)return controls('此处没有可选地表。请点画面中部的地面。');
   edits=[...edits,{...spot,kind:tool}];update()
  }
  $('csCentre').onclick=()=>apply(.5,.5);
  $('csTerrain').addEventListener('click',e=>{
   const r=e.currentTarget.getBoundingClientRect();
   apply((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)
  });
  $('csUndo').onclick=()=>{edits=edits.slice(0,-1);before=false;update()};
  $('csClear').onclick=()=>{edits=[];grove=false;sky='neutral';tool='';before=false;update()};
  return {
   sync(i,v,on){
    const id=[i,v,!!on].join('|');
    if(id!==binding){binding=id;chapter=i;can=!!on;reset();controls()}
   },
   exit(){binding='';reset();controls()},
   resume(){if(before||tool){before=false;tool='';controls()}},
   frame(){return !can||before||panel==='history'?null:{sky,edits,grove}},
   caption
  }
 }
 return {mount,tint}
})();

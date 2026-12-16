'use strict';
// All geometry remains in the source map. The grid indexes the drawing, never the ground.
const HexBoard=(()=>{
 let active=!film,items=[],field=$('hex-field').value;
 const radius=100, height=Math.sqrt(3)*radius;
 const parity=q=>Math.abs(q%2)/2;
 const cellName=(q,r)=>(q+40)+'-'+(40-r);
 const point=(q,r)=>[q*1.5*radius,(r+parity(q))*height];
 function address([x,y]){
  let col=Math.round(x/(radius*1.5)),dist=Infinity,name='';
  for(let q=col-1;q<=col+1;q++){
   let r=Math.round(y/height-parity(q)),[a,b]=point(q,r),d=(x-a)**2+(y-b)**2;
   if(d<dist){dist=d;name=cellName(q,r)}
  }
  return name;
 }
 let lastGrid='';
 function grid(){
  const key=[W,H,scale,cx,cy].join('/');
  if(key===lastGrid)return;
  lastGrid=key;
  // Only the large numbered cells are indexed. At close zoom an unnumbered
  // light mesh keeps the board readable inside one large cell.
  const [x0,y0]=proj([0,0]);
  function mesh(a,major){
   let b=Math.sqrt(3)*a/2,path='',marks='';
   for(let q=Math.floor(-x0/(a*1.5))-2;q<=Math.ceil((W-x0)/(a*1.5))+2;q++){
    for(let r=Math.floor(-y0/(2*b))-2;r<=Math.ceil((H-y0)/(2*b))+1;r++){
     const x=x0+1.5*a*q,y=y0+2*b*(r+parity(q));
     path+='M'+xy([x-a,y])+'l'+xy([a/2,-b])+'h'+a.toFixed(3)+'l'+xy([a/2,b]);
     const top=y-b+minmax(a*.31,11,17);
     if(major&&a>=22&&x>13&&x<W-13&&top>10&&top<H-2)
       marks+='<text x="'+x+'" y="'+top+'">'+cellName(q,r)+'</text>';
    }
   }
   return '<path d="'+path+'" fill="none" stroke="#938970" stroke-opacity="'+(major ? .51 : .31)+'" stroke-width="'+(major&&a>152?1.6:.95)+'"/><g text-anchor="middle" font-size="'+minmax(a*.244,9.4,12.5)+'">'+marks+'</g>';
  }
  const a=radius*scale;
  $('hex-grid').innerHTML=(a>152?mesh(a/(a>680?25:5),false):'')+mesh(a,true);
 }
 // Each entry belongs only to the named row. The check string prevents carrying a
 // number over to a revised transcription. Never extract unit strength from free text.
 const counts={
  B043:['70人抵达','援70','19时南非旅70人到达增援。20时另有50人跟进。'],
  F051:['约20名官兵','约20','约20人进入弗洛库尔。'],
  D084:['约30人到达','援约30','第162团约30名增援人员到达。'],
  D090:['约400名可作战人员','约400','合编营约400名可作战人员。'],
  D104:['15名增援人员','援15','第一批增援15人。'],
  S0226:['120名幸存者','幸存120','记述中随队撤离的120名幸存者。'],
  S0702:['派出300人','工300','派出300人施工。'],
  S0716:['派出300人','工300','派出300人施工。'],
  S0721:['300人在','工300','300人参加挖壕。'],
  H014:['89名补充人员','补89','营收到89名补充人员。'],
  H035:['12名军官和500名其他官兵','12+500','集结的12名军官和500名其他官兵。'],
  H064:['5名军官和128名其他官兵','5+128','出动的5名军官和128名其他官兵。'],
  H082:['1名军官和30人','援1+30','从B连抽调1名军官和30人增援。'],
  H128:['61名补充人员','补61','营收到61名补充人员。'],
  H135:['A连3名军官、121名其他官兵','3+121','仅A连的3名军官、121名其他官兵。'],
  H150:['11名军官到达','官11','11名军官到达。'],
  H189:['1名军官和60名其他人员','工1+60','作业分队有1名军官和60名其他人员。'],
  H222:['2名军官及100人','工2+100','2名军官及100人分时作业。'],
  H241:['8名军官及450人','工8+450','8名军官及450人参加作业，分组人数未载。']
 };
 function quantity(f){
  const n=counts[f.id];
  return n&&R[f.id]?.text.includes(n[0])?n:null;
 }
 function shortUnit(f){
  if(!f.unit)return '番号缺';
  let s=f.unit.replace(/^英贝德福德郡团/,'贝').replace(/^加拿大|^澳军|^澳第|^加第/,'')
    .replace(/第/g,'').replaceAll('步兵','').replace('巴伐利亚','巴').replace('殖民地','殖')
    .replace('殖民','殖').replace('近卫','卫').replaceAll('预备','预').replace('（预）','预')
    .replace('集团军','集').replace('一部','部').replace('地段','').replace(/^西兰师$/,'新西兰师');
  if(s==='部')return '一部';
  // Preserve partial units and mixed formations. Avoid showing only the first unit as the whole.
  if(f.mode==='atlas')return s==='Garde Res'?'Garde R.':s.replace('11°DI / 10° Derz','11°/10°…').replace('212、214师','212/214师');
  if(f.id==='H082')return 'B连等';
  if(f.id==='D090')return '合编营';
  if(s==='皇家加拿大团')return '皇家加团';
  if(width(s)>4.5){
   const m=s.match(/(\d+营[A-D]连|\d+团\d+连|\d+[师旅团营连排]部?)$/);
   if(m&&!/[、与及]/.test(s))return '…'+m[0];
   return f.id;
  }
  return s;
 }
 const width=s=>Array.from(s).reduce((a,c)=>a+(/[\x00-\xff]/.test(c)?.56:1),0);
 const shortTime=t=>{
  if(t.includes('时刻未载'))return '时缺';
  let s=t.replaceAll(' ','');
  return width(s)<=4.7?s:'时段详';
 };
 const why={
  area:'仅有文字所指地段。空圈是地名参照，无法确定部队位置。',
  object:'原图地物参照，不能确定部队驻地。',atlas:'后世概图的番号字位，仅到日。不能据此判定当日实控范围。',
  label:'原图上的番号字位。字位只标示部队所属地段，不能确定实际驻地。',
  grid:'日记所载方格点。多点分别照录，点间不连线。',
  position:'原图所载阵位或壕段。引线只指向一个原图顶点。',
  line:'所涉原图战线。引线仅指向线上的原图顶点，未推定部队中心。',
  sign:'原图符号的图上位置。'
 };
 const evidence=f=>f.mode==='atlas'?'概图字位':codes[f.mode];
 const outline=f=>['area','object','atlas','line'].includes(f.mode);
 const word=f=>f.mode==='atlas'?'概图':f.mode==='line'?'线段':f.kind;
 const fullName=f=>f.unit?.startsWith(f.side)?f.unit:(side[f.side]||f.side)+' '+(f.unit||'番号未载');
 const lower=o=>{
  const p=personal.get(o.f.id);
  if(field==='cell')return o.cell;
  if(field==='people')return p?.people?'校'+p.people:quantity(o.f)?.[1]||'—';
  return p?.time?'校'+p.time:shortTime(o.f.t);
 };
 function entries(fs){
  let all=[],marks='',n=0;
  const add=(f,index)=>{
   const coords=flatten(f),pts=coords.filter(p=>{
    let [x,y]=proj(p);return x>=2&&y>=2&&x<=W-2&&y<=H-2
   });
   if(!pts.length)return;
   let anchor=pts[Math.floor((pts.length-1)/2)],[x,y]=proj(anchor);
   if(f.mode==='atlas'){
    n++;
    marks+='<g class="pick atlasMark" data-mapid="atlas" data-feature="'+index+'"><title>'+esc(fullName(f)+' · 概图字位')+'</title><rect x="'+(x-3)+'" y="'+(y-3)+'" width="6" height="6" fill="#fffdf6" stroke="'+ink[f.side]+'" stroke-width="1.6"/></g>';
   }
   if(enabled[5])all.push({f,x,y,cell:address(anchor),cells:unq(coords.map(address)),key:String(index)});
  };
  if(isAtlas()){
   if(enabled[1])Z.atlas[day].units.forEach(([s,u,x,y],i)=>add({side:s,unit:u,mode:'atlas',kind:'概图',id:'atlas',t:'仅日',coords:[[x,y]]},'a'+i));
  }else fs.forEach((f,i)=>{
   if(R[f.id].mapRole==='地物'||f.mode==='arrow')return;
   if(f.mode==='line'&&(!f.unit||fs.some(g=>g.id===f.id&&!['arrow','line'].includes(g.mode))))return;
   if(f.mode==='sign'&&fs.some(g=>g.id===f.id&&g.mode==='position'&&g.unit===f.unit))return;
   if(!f.unit&&f.mode!=='area'&&f.mode!=='object')return;
   add(f,i);
  });
  return {all,marks,n};
 }
 // Use free annotation space on the screen. Source points and the grid never move
 // to make room. The slight row stagger lets the six sides interlock.
 function arrange(fs,overlap){
  let narrow=W<540,top=pins?(narrow?68:94):narrow?38:48,bottom=H-(narrow?48:50);
  let span=bottom-top,r=minmax(Math.min(W/27,span/12.7),31,46);
  if(items.length<=6)r=minmax(Math.min(W/8,span/5),30,53);
  const anchors=items.map(o=>[o.x,o.y]),lines=[];
  for(const f of fs.filter(f=>shapes.includes(f.mode))){
   for(const seg of f.coords)for(let i=1;i<seg.length;i++){
    let [x,y]=proj(seg[i-1]),[a,b]=proj(seg[i]),len=Math.hypot(x-a,y-b);
    for(let j=0;j<1;j+=Math.max(.04,r*.5/(len||1)))lines.push([x+j*(a-x),y+j*(b-y)]);
   }
  }
  // Annotations may not cover the more reliable reference marks.
  const reserved=overlap.map(([x,y,w,h])=>[x+w/2,y+h/2]).concat(anchors);
  function seats(){
   let dx=r*1.5+4,dy=r*Math.sqrt(3)+4;
   const cols=Math.max(1,1+Math.floor((W-2*r-10)/dx)),rows=Math.max(0,Math.floor(span/dy));
   let slots=[];
   for(let i=0;i<cols;i++){
    const x=W/2+(i-(cols-1)/2)*dx;
    const cnt=(i%2===1)?rows-1:rows;
    for(let j=0;j<cnt;j++){
     const y=(top+bottom)/2+(j-(cnt-1)/2)*dy;
     const touches=([u,v])=>Math.abs(u-x)<r+6&&Math.abs(v-y)<.88*r+6;
     if(!reserved.some(touches)&&!lines.some(touches))slots.push({x,y});
    }
   }
   return slots;
  }
  const priority=items.slice().sort((a,b)=>Number(outline(a.f))-Number(outline(b.f))||Number(!a.f.unit)-Number(!b.f.unit)||a.y-b.y);
  let free=seats(),display=priority;
  const minR=narrow?29:30;
  while(free.length<items.length&&r>minR){r=Math.max(minR,r-2);free=seats()}
  if(free.length<items.length||items.length>Math.max(40,span*W/8100)){
   // Stacks are an index of records sharing an anchor cell and side, never a
   // sum of personnel. Keep every original point even when space runs out.
   const groups=new Map();
   for(const o of priority){
    const k=o.cell+o.f.side;
    if(!groups.has(k))groups.set(k,[]);
    groups.get(k).push(o);
   }
   display=Array.from(groups.values(),group=>{
    if(group.length===1)return group[0];
    for(let member of group)member.stacked=true;
    return {...group[0],key:'pile-'+group[0].key,group};
   });
   while(free.length<display.length&&r>25){r-=1;free=seats()}
  }
  const price=(o,s)=>{
   let dx=(s.x-o.x)*(o.f.side==='德'?1:-1),dy=s.y-o.y;
   return Math.hypot(dx,dy*1.55)+Math.max(0,-dx)*1.2+(dx<0?r*.7:0);
  };
  let shown=[];
  for(const o of display){
   if(!free.length)break;
   let best=0;
   for(let i=1;i<free.length;i++)if(price(o,free[i])<price(o,free[best]))best=i;
   o.slot=free.splice(best,1)[0];shown.push(o);
   if(o.group)for(let member of o.group)member.slot=o.slot;
  }
  for(let k=0;k<3;k++)for(const a of shown)for(const b of shown){
   if(price(a,b.slot)+price(b,a.slot)+1<price(a,a.slot)+price(b,b.slot))[a.slot,b.slot]=[b.slot,a.slot];
  }
  for(let o of shown)overlap.push([o.slot.x-r,o.slot.y-r*.87,2*r,1.74*r]);
  return {shown,r};
 }
 const faces='-40,0 -20,-34.64 20,-34.64 40,0 20,34.64 -20,34.64';
 function piece(o,r){
  const {f,key,cell,slot,group}=o, light=group?group.every(t=>outline(t.f)):outline(f),color=ink[f.side];
  const head=group?f.side+'·同格':f.side+'·'+word(f);
  const mid=group?group.length+'条':shortUnit(f);
  const base=group?cell:lower(o);
  const label=group?f.side+'方 · 格 '+cell+' · '+group.length+'条注记，点开逐条查阅':
   fullName(f)+' · '+f.kind+' · '+(personal.has(f.id)?'个人校订 · ':'')+f.t+' · '+evidence(f)+' · 格 '+cell+' · '+(personal.get(f.id)?.people?personal.get(f.id).people+'人':quantity(f)?.[2]||'人数未核');
  const text=(v,y,font,w,fill,weight)=>'<text y="'+y+'" font-size="'+Math.min(font,w/width(v))+'" fill="'+fill+'" font-weight="'+weight+'">'+esc(v)+'</text>';
  const pale='#fffcf1',fore=light?color:pale;
  const token='<g data-token="'+key+'" class="hex-token'+(group?' stack':'')+(light?' hollow':'')+'" transform="translate('+xy([slot.x,slot.y])+') scale('+r/40+')" role="button" tabindex="0" aria-label="'+esc(label)+'">'+
   '<title>'+esc(label)+'</title><polygon class="rim" points="'+faces+'" stroke="#fffdf2" stroke-width="3.5" fill="'+pale+'"/>'+
   '<polygon points="'+faces+'" stroke="'+color+'" stroke-width="2.1" '+(light?'stroke-dasharray="4 2"':'')+' fill="'+(light?pale:color)+'"/>'+
   '<polygon points="-36,0 -29,-12 29,-12 36,0 29,12 -29,12" fill="'+(light?color:pale)+'"/>'+
   text(head,-16.5,12,47,fore,600)+text(mid,6,19,59,light?pale:color,800)+text(base,26.2,13,46,fore,650)+'</g>';
  const line=(group||[o]).map((t,i)=>'<path class="hex-lead'+(i?' secondary':'')+'" data-wire="'+key+'" d="M'+xy([t.x,t.y])+' L'+xy([slot.x,slot.y])+'" stroke="'+color+'"/>').join('');
  return {line,token};
 }
 function render(fs,overlap){
  grid();
  const {all,marks,n}=entries(fs);
  items=all;
  const {shown,r}=items.length?arrange(fs,overlap):{shown:[],r:0};
  const rest=items.filter(o=>!o.slot).length;
  piles=new Map(shown.filter(o=>o.group).map(o=>[o.key,o.group]));
  let leads='',tokens='';
  for(const o of shown){
   const p=piece(o,r);
   leads+=p.line;tokens+=p.token;
  }
  const key=qbtn('hexhelp');
  key.innerHTML='<i></i>'+(field==='people'?'人数索引 · '+counted.length:'算子读法');
  const label=qbtn('roster');
  label.textContent='算子表 '+items.length;
  label.disabled=!items.length;
  let note='';
  if(items.length){
   note=rest?'另 '+rest+' 条见算子表，原点照录':items.every(o=>o.f.mode==='area'||o.f.mode==='object')?'虚框只指地段，驻地未定':
    field==='people'?'人数按记载分项，— 为未核':field==='cell'?'格号取自引线原点，非军用坐标':'点算子查出处 · 细线连原点';
   if(piles.size&&!rest)note='同格按条叠放，点开查阅';
   if(W>=620)note=shown.length+' 枚　'+note;
  }
  return {out:marks+leads+'<g id="hex-tokens" text-anchor="middle">'+tokens+'</g>',note,n,shown:isAtlas()?items.length-rest:0,drawn:shown.length,rest};
 }

 let piles=new Map();
 const counted=Object.keys(counts).filter(id=>quantity({id})&&which[id]!=null).sort((a,b)=>which[a]-which[b]);
 const indexButton='<button data-act="people">查看全程 '+counted.length+' 条人数记录</button>';
 function people(){
  const list=counted.map(id=>{
   const row=R[id],f=row.features[0],n=quantity(row);
   return '<button data-person="'+id+'"><b style="color:'+ink[f.side]+'">'+esc(fullName(f))+'</b><span>'+esc(row.d.slice(5)+'　'+row.t+' · '+id)+'</span><b>'+esc(n[1])+'</b></button>';
  }).join('');
  modal('索姆河战役 · 人数索引','<p>从已收录的文字中分项摘录，尚未逐份核对原件。点条目回到当步查看。增援、补充、作业与幸存人数口径不同，不能合计为兵力。</p><div class="hex-list">'+list+'</div>');
 }
 function jumpToCount(id){
  if(!counted.includes(id))return;
  $('modal').close();cam=null;
  $('hex-field').value=field='people';
  if(!active){active=true;controls()}
  gotoRecord(id);
  if(!enabled[5]||!enabled[layer[R[id].features[0].mode]])notify('当前图层隐藏了这条注记，可在图层菜单中恢复。');
 }

 function roster(group=items){
  const list=group.map(({f,key,cell,slot,stacked})=>'<button data-token="'+key+'"><b style="color:'+ink[f.side]+'">'+esc(fullName(f))+'</b><span>'+esc(f.kind+' · '+f.t+' · '+evidence(f))+'</span><span>'+esc(cell+(!slot?' · 未展开':stacked?' · 叠放':''))+'</span></button>').join('');
  modal(dd(day)+'　'+(group===items?'算子表':group[0].f.side+'方　格 '+group[0].cell)+' · '+group.length+' 条','<p>格号指引线所连原点。同格条数仅表示注记数，同一部队可能出现多次，不代表同时在场。</p>'+indexButton+'<div class="hex-list">'+list+'</div>');
 }
 function inspect(key){
  if(piles.has(key))return roster(piles.get(key));
  const o=items.find(t=>t.key===key);if(!o)return;
  const {f,cell,cells}=o,atlas=f.mode==='atlas',a=atlas?Z.atlas[day]:R[f.id],n=quantity(f);
  const personalData=personal.get(f.id);
  const same=items.filter(t=>t!==o&&t.cell===cell);
  const source=atlas?href(a.url,'Carto1418 · '+a.title):'<button data-source="'+f.id+'">核对出处 · '+f.id+'</button> <button data-link="'+f.id+'">单看这条</button>';
  const adjacent=same.length?'<h3>同格注记 · 不代表同时在场</h3>'+same.map(t=>'<button data-token="'+t.key+'">'+esc(fullName(t.f)+'　'+t.f.t)+'</button>').join(' '):'';
  modal(fullName(f)+'　'+f.kind,'<p><b>'+D[day].d+'　'+esc(atlas?'仅到日':f.t)+'</b>　'+esc(evidence(f))+'</p>'+
    '<dl class="hex-info"><dt>图面格号</dt><dd>'+esc(cell)+(cells.length>1?'　该条另涉 '+esc(cells.filter(c=>c!==cell).join('、')):'')+'</dd>'+
    (personalData?'<dt>个人校订</dt><dd>'+esc([personalData.time,personalData.people&&personalData.people+' 人',personalData.note&&'有异说'].filter(Boolean).join(' · '))+'　原时刻 '+esc(a.t)+'</dd>':'')+
    '<dt>原载人数</dt><dd>'+esc(n?n[2]:'—　未核定，不能按满编人数补算。')+'</dd></dl><p>'+esc(why[f.mode])+'</p>'+
    (atlas?'':'<p><b>'+esc(a.place||f.names?.join('、')||a.mark)+'</b>　'+esc(a.text)+'</p>')+
    '<p>'+source+'　<button data-act="roster">算子表</button></p>'+adjacent);
 }
 function help(){
  if(active&&field==='people')return people();
  modal('六角格与算子',indexButton+'<h3>上栏为阵营和行动，中栏为番号</h3><p>过长的番号缩写或显示记录号，点算子看全称。集指集团军，预指预备，部指一部，巴指巴伐利亚，卫指近卫。白底虚框只指文字地段、地物、战线段或后世概图。实色算子也可能只对应图上番号。细线连回史料原点，算子排版位置不代表驻地或路线。</p>'+
   '<h3>下栏可切换</h3><p>时刻沿用原载时制，保留约时、报时和时段。“时缺”表示未载确切钟点，“时段详”需点开读完整限定。格号用于索引图面，随缩放和平移保持不变，不能换算成实地军用坐标。放大后浅色小格仅作辅助，无独立格号。</p>'+
   '<p>人数按已收录文字分项摘录，援、补、工、官分指增援、补充、作业及军官人数。加号前为军官，后为其他人员。详见条目，不能据此推定总兵力。“—”表示未核，不能作零。未给部队虚设攻防、机动等数值。</p>'+
   '<h3>密集地段</h3><p>同一阵营在同一格的注记较多时，合并显示条数和格号，点开逐条看。即使同格也可能分属不同时间。标不下的条目仍在算子表中。放大查看，或切换“原图标注”核对。格号、算子是本项目自定义读图工具，未获军队规范认证。</p>');
 }
 function controls(){
  document.body.classList.toggle('hex-on',active);
  $('hex-options').inert=!active;
  qbtn('board').setAttribute('aria-pressed',String(active));
  qbtn('paper').setAttribute('aria-pressed',String(!active));
  if(!active){qbtn('hexhelp').innerHTML='<i></i>算子读法';$('hex-grid').replaceChildren();lastGrid='';items=[];piles.clear()}
 }
 function switchTo(on){active=on;controls();draw()}
 function highlight(e){
  const k=e.target.closest('[data-token]')?.dataset.token;
  $('map').querySelectorAll('.hex-lit').forEach(el=>el.classList.remove('hex-lit'));
  if(piles.has(k))for(const t of piles.get(k))$('map').querySelector('[data-feature="'+t.key+'"]')?.classList.add('hex-lit');
  if(k!=null)$('map').querySelectorAll('[data-token="'+k+'"],[data-feature="'+k+'"],[data-wire="'+k+'"]').forEach(el=>el.classList.add('hex-lit'));
 }
 $('map').addEventListener('pointerover',highlight);
 $('map').addEventListener('pointerleave',highlight);
 $('map').addEventListener('focusin',highlight);
 $('map').addEventListener('focusout',()=>highlight({target:$('map')}));
 $('hex-field').onchange=()=>{field=$('hex-field').value;draw()};
 controls();
 return {get active(){return active},render,inspect,roster,help,switchTo,people,jumpToCount,originalCount:id=>quantity({id})?.[1]||''};
})();

'use strict';
const $=id=>document.getElementById(id), $$=q=>Array.from(document.querySelectorAll(q)), R=Z.rows,D=Z.days,S=Z.steps;
const film=location.search.includes('film'), esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'), pad=x=>String(x).padStart(2,'0');
const minmax=(x,lo,hi)=>Math.max(lo,Math.min(hi,x)), unq=a=>[...new Set(a)], subset=(mode,rr)=>rr.flatMap(o=>o.features.filter(f=>f.mode===mode));
const side={英:'英',加:'加',澳:'澳',新:'新',德:'德',法:'法',联:'协约军',界:'战线'}, ink={英:'#195787',加:'#195787',澳:'#195787',新:'#195787',德:'#ab412d',法:'#00725b',联:'#544c70',界:'#443b4b'};
const codes={line:'原图战线',position:'阵位／壕段参照',area:'仅地段',grid:'日记方格点',label:'番号字位',object:'图上地物',sign:'原图符号',arrow:'原图方向'};
const shapes=['line','position','arrow'],labels=['原图战线','部队阵位与图符','日记方格点','原图方向','文字所指地段','图上注记','地名与河流'];
const layer={line:0,position:1,label:1,object:1,sign:1,grid:2,arrow:3,area:4};
let enabled=labels.map(()=>true), day=0,step=-1,hour=-1,extra=false,playing=false,timer=null,focused='',pins=null,follow=false,cam=null,scale=1,cx=552,cy=672,W,H,report={},toastTimer;
let pages=[],which={};S.forEach((s,i)=>s.ids.forEach(k=>which[k]=i));
const qbtn=act=>document.querySelector('[data-act="'+act+'"]'), hilite=(a,b)=>qbtn(a).classList.toggle('on',!!b);

const visible=()=>extra?[]:step>=0?S[step].ids:hour>=0?D[day].ids.filter(k=>hourOf(R[k])===hour):D[day].ids;
// Keep the original catalog, film and source chronology intact. Personal
// values affect the hour view, the marked counters and the comparison cards.
let personal=new Map(),reviewPort=null;
const viewTime=o=>personal.get(o.id)?.time||o.t;
const hourOf=o=>{let m=viewTime(o).match(/(\d{1,2}):(\d\d)/);return m?Number(m[1]):-1};
const stepClock=s=>s.ids.some(k=>personal.get(k)?.time)?'原载 '+s.t+' · 另有校时':s.t;
const clockSummary=()=>step>=0?stepClock(S[step]):hour>=0?pad(hour)+':00–'+pad(hour)+':59':extra?'旁证':isAtlas()?'军师日览':'全日合看';
const dd=i=>D[i].d.slice(5).replace('-','月')+'日', full=i=>'1916 年 '+Number(D[i].d.slice(5,7))+' 月 '+Number(D[i].d.slice(-2))+' 日';
const describe=o=>unq(o.features.map(f=>codes[f.mode])).join(' · ')||o.why||'无定位';
const sidestring=f=>((side[f.side]||'')+(f.unit?(f.side==='新'?'':' ')+f.unit:''))+(f.kind==='阵线'&&f.side==='界'?'':' · '+f.kind);
function notify(s){$('toast').hidden=false;$('toast').textContent=s;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3300)}
function geom(o){return o.features.filter(f=>enabled[layer[f.mode]]).map(f=>({...f,id:o.id,t:viewTime(o),mark:o.mark,place:o.place,origin:o.origin}))}
function flatten(f){return shapes.includes(f.mode)?f.coords.flat():f.coords}
function proj([x,y]){return [W/2+(x-cx)*scale,H/2+(y-cy)*scale]}
function bbox(a){if(!a.length)return;let x=a.map(p=>p[0]),y=a.map(p=>p[1]);return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)]}
function homeScale(){if(isAtlas())return Math.min((W-48)/1140,(H-(W<600?92:117))/1080);return Math.min((W-40)/810,(H-(W<600?92:117))/1130)}
function focus(){
 if(isAtlas()){cam=null;return}
 let fs=visible().flatMap(i=>geom(R[i])), a=fs.flatMap(flatten);
 if(!a.length){cam=null;return}
 let [l,t,r,b]=bbox(a);
 let k=Math.min((H-140)/Math.max(b-t+23,54),(W*(W<550?.68:.54))/Math.max(r-l+22,82));
 cam={x:(l+r)/2,y:(t+b)/2,s:minmax(k,homeScale(),homeScale()*23)};
}

const xy=([x,y])=>x.toFixed(2)+','+y.toFixed(2),path=a=>'M'+a.map(p=>xy(proj(p))).join(' L');
function draw(){
 W=$('canvas').clientWidth;H=$('canvas').clientHeight;
 if(!W||!H)return;
 if(follow){if(film&&visible().every(k=>R[k].features.every(f=>f.mode==='area')))cam=null;else focus()}
 scale=cam?.s||homeScale();cx=cam?.x??(isAtlas()?610:552);cy=cam?.y??(isAtlas()?635:672);
 if(typeof SommeRelief!=='undefined')SommeRelief.paint();
 const mobile=W<540,font=mobile?10.5:minmax(W/73,12,17);
 const fs=visible().flatMap(k=>geom(R[k])).filter(f=>!isAtlas()||!['object','area'].includes(f.mode)), refs=pins?pins.ids.flatMap(k=>R[k].features.filter(f=>f.mode==='line')):[];
 let ground='',prev='',front='',places='',notes='',leaders='',symbols='',overlap=[],declared=[],leadersOut=[],outside=0;
 const valid=([x,y])=>x>=2&&y>=2&&x<=W-2&&y<=H-2;
 const near=([x,y])=>x>=8&&y>=46&&x<=W-8&&y<=H-45;
 if(enabled[6]){
  for(const arr of Z.water)ground+=`<path d="${path(arr)}" fill="none" stroke="#a1bfc4" stroke-width="${minmax(3.4*scale,1.8,7)}" stroke-linejoin="round"/>`;
  for(const [name,x0,y0,deg] of Z.rivers){let [x,y]=proj([x0,y0]);if(near([x,y]))ground+=`<text x="${x}" y="${y}" fill="#537e88" font-size="${font}" letter-spacing="3" transform="rotate(${deg},${x},${y})" stroke="#faf9f1" stroke-width="3" paint-order="stroke">${name}</text>`}
 }
 for(const f of refs)for(const seg of f.coords)prev+=`<path d="${path(seg)}" fill="none" stroke="#a06a24" stroke-width="${mobile?2:3.1}" stroke-dasharray="7 5" stroke-linejoin="round" opacity=".85"/>`;
 const bycount=fs.reduce((a,f)=>(a[f.mode]=(a[f.mode]||0)+f.coords.length,a),{}), linecount=bycount.line||0;
 const groups=new Map(),onmap=[...fs].sort((a,b)=>(layer[a.mode]-layer[b.mode]));
 const board=typeof HexBoard!=='undefined'&&HexBoard.active;
 let nativeArrows=false;
 for(let f of onmap){
  let c=ink[f.side],s=f.mode,vec=shapes.includes(s),pos=flatten(f).map(proj),hidden=!pos.some(valid);
  if(hidden)outside++;
  let shape='';
  if(vec) {
   for(const seg of f.coords){
    let d=path(seg),width=(mobile?2.1:W>=1250?3.6:2.9),tip='';
    if(s==='position')width*=R[f.id].mapRole==='地物'?.75:1.38;
    if(s==='arrow'){
      nativeArrows=true;width=mobile?1.4:2.15;
      let [a,b]=seg.slice(-2).map(proj),ang=Math.atan2(b[1]-a[1],b[0]-a[0]),len=Math.hypot(b[0]-a[0],b[1]-a[1]),k=minmax(len*.46,2.2,10),ends=[-.49,.49].map(z=>[b[0]-k*Math.cos(ang+z),b[1]-k*Math.sin(ang+z)]);
      tip=`<path d="M${xy(ends[0])} L${xy(b)} L${xy(ends[1])} Z" fill="${c}" stroke="${c}" stroke-width=".85"/>`;
    }
    let dash=s==='position'?R[f.id].mapRole==='地物'?'1 6':'7 5':f.style==='early'?'7 4':f.style==='dots'?'1 4':'';
    shape+=`<path d="${d}" fill="none" stroke="${c}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${dash}" stroke-width="${width}"/>${tip}`;
   }
  }else{
   for(const [x,y] of pos){
    const rr=mobile?3.3:4.3;
    overlap.push([x-5,y-5,10,10]);
    if(s==='area'||s==='object')shape+=`<circle cx="${x}" cy="${y}" r="${rr+1}" fill="none" stroke="${c}" stroke-width="2.15"/>`;
    else if(s==='label')shape+=`<rect x="${x-rr*1.5}" y="${y-rr}" width="${rr*3}" height="${rr*2}" fill="#fff" stroke="${c}" stroke-width="1.8"/>`;
    else shape+=`<rect x="${x-rr}" y="${y-rr}" width="${rr*2}" height="${rr*2}" fill="${c}" stroke="white" stroke-width="1.1"/>`;
   }
  }
  let tip=f.id+' '+f.t+' '+sidestring(f)+' · '+codes[s];
  let group=`<g class="pick m-${s}" data-mapid="${f.id}" data-feature="${fs.indexOf(f)}"><title>${esc(tip)}</title>${shape}</g>`;
  if(vec)front+=group;else symbols+=group;
  if(board)continue;
  if(!enabled[5]||hidden||isAtlas()&&f.mode!=='line'||s==='sign'&&R[f.id].features.some(o=>o.mode==='position')&&enabled[1])continue;
  let targets=pos.filter(near);if(!targets.length)targets=pos.filter(valid);if(!targets.length)continue;
  let at=targets[Math.floor((targets.length-1)/2)];
  let tag=sidestring(f), where=f.place||f.names?.[0]||'';
  if(s==='label'&&f.id==='G95')tag=f.side+' '+f.unit;
  if(R[f.id].mapRole==='地物')tag=side[f.side]+'方壕段 · 实持未核';
  if(s==='line')tag=(side[f.side]||'')+(f.unit?(f.side==='新'?'':' ')+f.unit:'')+(f.side==='界'?'':' · 战线');
  else if(s==='arrow')tag=side[f.side]+' · '+f.kind+'方向';
  else if(s==='grid'&&f.kind==='阵线')tag=(side[f.side]||'')+' · 阵线点';
  else if(s==='area'&&f.kind==='阵线')tag=side[f.side]+(f.unit?(f.side==='新'?'':' ')+f.unit:'')+' · 阵线记述';
  if(s==='line'&&/合图/.test(f.mark))tag+='（合图）';
  const key=[f.side,s,f.kind,f.unit,xy(at),step<0?f.t:''].join('/');
  let g=groups.get(key);
  if(g){g.count++;continue}
  const sub=(step<0&&f.t!=='时刻未载'?f.t+'  ':'')+(['line','position','arrow'].includes(s)?(s==='line'?'图线':'原图')+' '+f.id:['area','object'].includes(s)?(where||'地段'):(s==='label'?'图中番号':s==='sign'?'原图符号':'方格点')+' '+f.id);
  groups.set(key,{...f,c,tag,at,sub,tip,count:1,prio:({position:0,line:1,grid:2,sign:3,label:4,object:5,arrow:6,area:7})[s]});
 }
 const calls=Array.from(groups.values()).sort((a,b)=>a.prio-b.prio||(a.side==='法'?-1:a.rank??1)-(b.side==='法'?-1:b.rank??1)||Number(!a.unit)-Number(!b.unit)||a.at[1]-b.at[1]);
 const occupied=(b,m=2)=>overlap.some(([x,y,w,h])=>b[0]<x+w+m&&b[0]+b[2]>x-m&&b[1]<y+h+m&&b[1]+b[3]>y-m);
 const cost=t=>[...t].reduce((s,c)=>s+(/[\x00-\xff]/.test(c)?.55:1),0), trim=(t,n)=>{if(cost(t)<=n)return t;let a=t;while(cost(a)>n-1&&a.length)a=a.slice(0,-1);return a+'…'};
 const low=pins?90:mobile?44:58,high=H-(mobile?38:54),capW=mobile?Math.floor(W*.282):Math.min(W*.265,font*17.5);
 const opening=step===0&&!mobile, compact=calls.length>2*Math.floor((high-low)/(font*3.5)),cardH=font*(compact?opening?1.59:1.89:3.06),gap=opening?3:mobile?3:6,margin=mobile?7:16;
 let max=Math.max(1,Math.min(step<0&&hour<0?11:25,Math.floor((high-low+gap)/(cardH+gap)))),list=[[],[]];
 for(let n of calls){
   let [x,y]=n.at;let ix=n.side==='德'?1:n.side==='英'||n.side==='加'||n.side==='法'?0: x>W*.5?1:0;
   if(x<capW+margin*1.05)ix=1;else if(x>W-capW-margin*1.05)ix=0;
   if(list[ix].length>=max&&n.id==='G95')continue;if(list[ix].length>=max)ix=1-ix;
   if(list[ix].length>=max)continue;
   list[ix].push(n);
 }
 list.forEach((arr,ix)=>{
  arr.sort((a,b)=>a.at[1]-b.at[1]);
  let last=low;
  arr.forEach((item,j)=>{
   let {c,at,tag,sub,id,count,tip}=item, [x,y]=at,cy=minmax(y-cardH/2,last,high-(arr.length-j)*(cardH+gap)+gap);
   last=cy+cardH+gap;
   const extra=count>1?' ×'+count:'',title=trim(tag,(capW-15)/font-cost(extra))+extra;
   let subhead=trim(sub,(capW-16)/(font*.85));
   let wid=Math.min(capW,Math.max(font*6.3,font*Math.max(cost(title),compact?0:cost(subhead)*.86)+20)),left=ix?W-margin-wid:margin,end=ix?left:left+wid,mid=cy+cardH/2;
   let joint=end+(ix?-1:1)*Math.min(Math.abs(x-end)*.24,27);
   leaders+=`<path data-leader="${id}" d="M${x.toFixed(2)} ${y.toFixed(2)} L${joint} ${mid} H${end}" stroke="${c}" opacity=".53" stroke-width="1" fill="none" pointer-events="none"/>`;
   overlap.push([left,cy,wid,cardH]);declared.push(id);
   notes+=`<g class="pick callout" data-mapid="${id}"><title>${esc(tip+' '+sub)}</title><rect x="${left}" y="${cy}" width="${wid}" height="${cardH}" rx="3" stroke="${c}" fill="#fffef9" stroke-width="1.15"/><rect x="${left}" y="${cy+.5}" width="3.4" height="${cardH-1}" fill="${c}"/><text x="${left+9}" y="${cy+font*(compact?opening?1.135:1.26:1.23)}" font-size="${font}" font-weight="bold" fill="${c}">${esc(title)}</text>${compact?'':`<text x="${left+9}" y="${cy+font*2.47}" font-size="${font*.85}" fill="#506159">${esc(subhead)}</text>`}</g>`;
  });
 });
 const secondary=board?HexBoard.render(fs,overlap):atlasLayer({mobile,font,overlap,occupied,low,high});
 if(enabled[6]){
   const keys=unq([...fs.flatMap(f=>f.names||[]),'阿尔贝','巴波姆','佩龙','蒂耶普瓦勒','波济耶尔','孔布勒','马里库尔','弗洛库尔','绍讷','库尔斯莱特','格德库尔','博蒙阿梅尔','莫尔帕','屈尔吕','弗莱尔','贝尔尼','穆凯农场','塞尔','格朗库尔',...Object.keys(Z.pts)]);
   const forced=new Set(fs.flatMap(f=>f.names||[]));
   let count=0;
   for(let name of keys){
     if(!Z.pts[name])continue;
     const [x,y]=proj(Z.pts[name]),on=forced.has(name);
     if(!near([x,y]))continue;
     let size=on?font*1.07:font*.94,tw=size*name.length,th=size*1.22;
     if(!on&&count>(isAtlas()?mobile?7:16:mobile?14:32))continue;
     let b=[[x+8,y-th*.5,tw,th],[x-8-tw,y-th*.5,tw,th],[x-tw/2,y-8-th,tw,th],[x-tw/2,y+8,tw,th]].find(q=>q[0]>5&&q[1]>low-6&&q[0]+q[2]<W-5&&q[1]+q[3]<high+6&&!occupied(q,4));
     if(!b)continue;
     overlap.push(b);count++;
     places+=`<g><circle cx="${x}" cy="${y}" r="${on?1.8:2.2}" fill="#8d8c7e"/><text x="${b[0]}" y="${b[1]+size}" fill="${on?'#263b34':'#777b70'}" font-size="${size}" stroke="#faf9f1" stroke-width="2.4" paint-order="stroke" font-weight="${on?700:400}">${esc(name)}</text></g>`;
   }
 }
 if(typeof SommeRelief!=='undefined')SommeRelief.annotate(fs.concat(refs),overlap);
 $('map').setAttribute('viewBox',`0 0 ${W} ${H}`);
 $('ground').innerHTML=ground;$('compare').innerHTML=prev;$('features').innerHTML=front;$('places').innerHTML=places;$('callouts').innerHTML=leaders+symbols+notes+secondary.out;
 let mark=fs.some(f=>f.mark==='日记阵线点'),isDay=step<0&&hour<0, noLine=!D[day].lines.length;
 let rest=calls.length-declared.length;
 const jointOnly=Z.stats.jointOnly.includes(D[day].d);
 let gapText=extra?'旁证不作定位':!enabled[0]?'战线层已关':linecount?(jointOnly?'仅跨日图 ':'局部战线 ')+linecount+' 段':mark?'仅阵线点 · 未连线':noLine?'当日图线缺证':isDay?'图线未显示':'本步无图线';
 $('status').className=linecount?'':'gap';
 $('status').innerHTML=`<strong>${dd(day)}　${esc(clockSummary())}</strong><em>${gapText}</em>`;
 $('pininfo').hidden=!pins;
 if(pins)$('pininfo').textContent='赭色虚线　'+pins.caption+'　仅对照 ×';
 let nar=outside?'视野外有 '+outside+' 组，点全图查看':!fs.length?(extra?'跨日、待核或刊发材料不入图':enabled.every(Boolean)?'本步缺少可定位记录，保留底图':'当前图层无可绘记录'):rest?'另 '+rest+' 组注记未展开，图形照录':fs.every(f=>f.mode==='area')?'空圈只表文字所指地段，部队位置未定':mark?'方格点来自日记，点间走向未载':nativeArrows?'箭头摘自原图，不推定实际抵达':fs.some(f=>f.style==='early')?'分辨原图虚实线，时序见右栏':'细线只连注记，未推补行军路线';
 if(isAtlas())nar=!Z.atlas[day].units.length?'图签重日 · 概图层留空':!enabled[1]?'番号层已关':'虚框为概图字位 · 已标 '+secondary.shown+' / '+Z.atlas[day].units.length+' 处';
 else if(fs.some(f=>/合图/.test(f.mark)))nar='跨日合图 · 不可拆分为独立单日态势';
 else if(fs.some(f=>R[f.id].mapRole==='地物'))nar='订正版壕段只作地物参照，实控未核';
 if(board&&secondary.note&&!outside&&!isAtlas()&&!fs.some(f=>/合图/.test(f.mark)||R[f.id].mapRole==='地物'))nar=secondary.note;
 $('mapnote').textContent=(!isAtlas()&&visible().some(k=>personal.has(k))?'个人校订 · 图形及原载步序未变　':'')+nar;
 report={atlas:secondary.n,atlasText:secondary.shown,count:bycount,declared:board?secondary.drawn:declared.length,rest:board?secondary.rest:rest,outside,scale,fs:fs.length,shown:unq(fs.map(f=>f.id)),compare:refs.length};
}
function showCard(o,active=false){
 let tags=unq(o.features.map(sidestring)),place=o.place||o.features.flatMap(f=>f.names||[]).join('、');
 let summary=(o.features.some(f=>f.mode==='label')?tags.length>5?tags.slice(0,4).join('　')+' 等 '+subset('label',[o]).length+' 个番号':tags.join('　'):tags.join('　'))||o.mark+'　'+place;
 let detail=(place&&tags.length?place+' · ':'')+describe(o);if(o.id==='G95')summary='英法德三方 · 开战部署与前沿';
 const p=personal.get(o.id);
 let title=o.t+(o.seq?'　'+o.seq.join('/'):'');
 if(p)title='原载 '+title+' ／ 个人校订 '+[p.time,p.people&&p.people+'人',p.note&&'有异说'].filter(Boolean).join(' · ');
 let units=o.features.filter(f=>f.mode==='label');let names=units.length?`<details ${o.id==='G95'&&step>=0&&!film?'open':''}><summary>原图 ${units.length} 个番号</summary><p>${unq(units.map(f=>f.side)).map(s=>esc(units.filter(f=>f.side===s).map(f=>sidestring(f).replace(' · 部署','')).join('、'))).join('<br>')}</p></details>`:'';return `<article data-card="${o.id}"><div class="line1"><b class="tm">${esc(title)}</b><span>${esc(o.mark)}</span><span class="ref">${esc(o.origin==='线'?'线索':o.origin+'源')} · ${o.id}</span></div><div class="who"><button class="rowlink" data-go="${o.id}" title="${o.extra?'查看出处':'单看这条记录'}">${esc(summary)}</button></div><p>${esc(o.text)}</p>${names}<div class="foot"><span>${esc(detail)}</span><button data-source="${o.id}">出处 ↗</button></div></article>`;
}
function clockTabs(){
 let hours=new Set(D[day].ids.map(k=>hourOf(R[k])));
 $('hourbar').hidden=hour<0;
 if(hour>=0)$('hourbar').innerHTML=Array.from({length:24},(_,i)=>`<button data-hour="${i}" class="${hours.has(i)?'available':''} ${i===hour?'on':''}" title="${hours.has(i)?'有原载钟点或区间起点':'本小时无可归入条目'}">${pad(i)}</button>`).join('');
}
function update(){
 const d=D[day], ids=visible(), today=step<0&&hour<0&&!extra, n=d.steps.indexOf(step)+1, gap=Z.stats.jointOnly.includes(d.d)?'仅跨日合图':d.lines.length?'有局部战线':d.grids.length?'只见阵线点':'战线缺证';
 $('date').textContent=full(day);$('picker').value=d.d;$('dayno').textContent=`第 ${day+1} / 141 天`;
 $('steptext').innerHTML=`<b>${gap}</b>　${d.ids.length} 条记录　${personal.size?'原载 ':''}${d.nclock} 条含钟点　<button data-act="checks" id="checks">三方补查 ↗</button>`;
 hilite('overview',today&&!isAtlas());hilite('atlas',isAtlas());hilite('list',step>=0);hilite('hour',hour>=0);hilite('extra',extra);hilite('auto',follow);hilite('pin',pins);hilite('prevline',pins?.prev);
 qbtn('prev').disabled=day===0;qbtn('next').disabled=day===140;
 qbtn('pin').textContent=pins?'撤下对照':'固定图线';
 $('days').querySelector('.on')?.classList.remove('on');$('days').children[day].classList.add('on');
 $('tracklabel').textContent=step>=0?`本日 ${n} / ${d.steps.length} 步　·　${S[step].tag}`:hour>=0?(personal.size?'按个人版小时检索':'按原载小时检索'):extra?'不计入回放':'日内合看 · 非同时态势';
 clockTabs();
 let context='',list=ids;
 if(extra){list=d.extra;context='跨日、日期待核和刊发记录只供对读，均未据此落点或补线。'}
 else if(step>=0)context=`第 ${n} / ${d.steps.length} 步　·　${S[step].tag}　·　原载时制`+(ids.some(k=>personal.has(k))?'。校订已标在卡片和算子上，分步仍按原载顺序。':'');
 else if(hour>=0)context=(personal.size?'个人版按校订时刻归档，未改条目仍取原载首个钟点。':'按时间栏首个钟点归档，包含报告与约时。')+'未换算各国时钟，时段不摊入每一小时。';
 else context='汇集这一天的不同时间和出处。点记录标题逐步看，未记钟点的条目另列。';
 const warning=!list.length?(extra?'本日未另收旁证。':'本小时没有可归入的钟点记录。未据此判定没有行动。'):!extra&&!ids.some(k=>R[k].features.length)?'本步没有足够的空间依据。地图只显示地理底图。':'';
 let seen=false, group='';
 const cards=list.map(k=>{
  let o=R[k],cat=o.seq?'原文分步':o.t==='开战时'?'开战部署':hourOf(o)>=0?'钟点、约时及报告':'只载时段或日期';
  let top=today&&!seen&&cat==='只载时段或日期'?'<div class="warn">以下材料未给出确切钟点，与上面的记录无法严格排序。</div>':'';
  if(top)seen=true;
  return top+showCard(o);
 }).join('');
 $('records').innerHTML=`<div class="desc">${esc(context)}</div>${warning?`<div class="warn">${esc(warning)}</div>`:''}${cards}`;
 $('records').scrollTop=0;
 if(reviewPort&&!film&&!isAtlas())for(const card of $('records').querySelectorAll('[data-card]')){
   const id=card.dataset.card,button=document.createElement('button');
   button.textContent=personal.has(id)?'查看校订':'对读校正';
   button.onclick=()=>{stop();reviewPort.postMessage({open:id})};
   card.querySelector('.foot')?.append(button);
 }
 const q=$('clips');q.hidden=film||extra||hour>=0||isAtlas();
 if(!q.hidden){
  q.innerHTML=d.steps.map((ix,n)=>{
   let pg=S[ix], lines=pg.ids.some(id=>R[id].features.some(f=>f.mode==='line')),shape=pg.ids.some(id=>R[id].features.some(f=>f.mode!=='area')),clock=pg.t==='时刻未载'?pg.ids[0]:pg.t;
   let label=lines?'线':shape?'图':'',text=pg.ids.map(k=>R[k].text).join(' ');
   return `<button title="${esc(pg.t+'  '+text)}" data-ix="${ix}" class="${ix===step?'on':''} ${lines?'withline':''}">${label?label+' · ':''}${esc(clock==='仅日'?'仅日':clock)}</button>`
  }).join('');
  let current=q.querySelector('.on');q.scrollLeft=current?current.offsetLeft-q.clientWidth*.32:0
 }
 if(!film){
   seriesBar();
   if(!d.lines.length){
     let all=d.ids.flatMap(k=>R[k].features),scope=d.grids.length?'有阵线点，未连线':all.some(f=>!['area','object'].includes(f.mode))?'有阵位或行动，缺战线':'仅地名或地物参照';
     $('steptext').querySelector('b').textContent=scope
   }
   if(step>=0&&Z.at?.length===S.length){
     let v=Z.at[step],time=[Math.floor(v/3600),Math.floor(v/60)%60,v%60].map(pad).join(':');
     $('records').insertAdjacentHTML('beforeend',`<div class="cue">对应影片　<a target="_blank" rel="noopener" href="索姆河_141天同图回放.mp4#t=${v}">${time} ↗</a></div>`)
   }
 }
 if(isAtlas()){
    $('records').innerHTML=atlasUnits();
    $('steptext').querySelector('b').textContent=gap;
    $('tracklabel').textContent='军师日览 · 概图只载日期';
 }
 if(film){
  let r=$('records');r.style.fontSize='1.1rem';let k=1.1;
  while(r.scrollHeight>r.clientHeight+1&&k>.75){k-=.03;r.style.fontSize=k+'rem'}
 }
 draw();
 if(!film){
  const pos=d.d+(step>=0?'/'+S[step].ids[0]:hour>=0?'/h'+hour:extra?'/notes':isAtlas()?'/atlas':'');
  history.replaceState(null,'','#'+pos);
  if(parent!==window)parent.postMessage({kind:'florian.somme.cursor',pos},'*');
 }
}
function jump(d,s=-1,h=-1,e=false){
 if((s>=0||h>=0||e)&&$('run').value==='atlas'){$('run').value=h>=0?'hour':'event';cam=null}
 if(series&&!series.steps.includes(s))leaveSeries(false);
 day=minmax(d,0,140);step=s;hour=h;extra=e;focused='';
 if(pins?.prev)previous();
 update();
}
function seek(n){if(!S[n])return;jump(S[n].day,n)}
function gotoRecord(id,zoom=false){
 if(!R[id])return;
 stop();
 if(['line','hour','atlas'].includes($('run').value))$('run').value='event';if(which[id]==null){detail(id);return}
 seek(which[id]);if(zoom&&!follow){focus();draw()}
}
function choice(id){
 if(!R[id])return;
 if(step>=0&&visible().includes(id)){stop();detail(id)}else gotoRecord(id)
}
function previous(){
 let d=Z.lineidx.filter(i=>i<day).at(-1);
 pins=d==null?null:{ids:D[d].lines,caption:dd(d)+' 全日所载',prev:true};
}
function forward(delta,auto=false){
 if(series){let n=series.steps.indexOf(step)+delta;if(series.steps[n]==null)return stop();seek(series.steps[n]);return}
 if(isAtlas()){if(!D[day+delta])return stop();jump(day+delta);return}
 let strategy=auto?$('run').value:hour>=0?'hour':$('run').value==='line'?'line':'event';
 if(strategy==='day'||strategy==='atlas'){if(!D[day+delta])return stop();jump(day+delta);return}
 if(strategy==='line'){
   let log=S.map((s,i)=>i).filter(i=>S[i].ids.some(k=>R[k].features.some(f=>f.mode==='line')));
   let next=delta===1?log.find(i=>i>(step>=0?step:D[day].steps[0]-1)):log.reverse().find(i=>i<(step>=0?step:D[day].steps.at(-1)+1));if(next==null)return stop();seek(next);return
 }
 if(strategy==='hour'){
   let idx=day*24+(hour<0?(delta<0?24:-1):hour)+delta;
   if(idx<0||idx>=141*24)return stop();jump(Math.floor(idx/24),-1,idx%24);return;
 }
 let n=step<0?(delta>0?D[day].steps[0]:D[day].steps.at(-1)):step+delta;
 if(S[n])seek(n);else stop()
}
function stop(){playing=false;clearTimeout(timer);$('play').textContent='▶　播放'}
function play(){
 if(playing)return stop();
 playing=true;$('play').textContent='Ⅱ　暂停';
 let kind=$('run').value;
 if(kind==='event'&&step<0||kind==='hour'&&hour<0||kind==='line'&&step<0)forward(1,true);
 else if(['day','atlas'].includes(kind)&&(step>=0||hour>=0||extra))jump(day);
 const tick=()=>{if(!playing)return;forward(1,true);if(playing)timer=setTimeout(tick,Number($('speed').value))};
 if(playing)timer=setTimeout(tick,Number($('speed').value))
}
function modal(title,html){
 $('mtitle').textContent=title;$('mbody').innerHTML=html;if(!$('modal').open)$('modal').showModal();$('modal').scrollTop=0;
}
const href=(url,title)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)} ↗</a>`;
function detail(id){
 let a=R[id],m=Z.geo[a.mapid],origin=unq(a.features.flatMap(f=>f.names||[]).map(s=>Z.orig[s]).filter(k=>Z.link[k])),
 who=unq(a.features.map(f=>sidestring(f)+(f.what?'　'+f.what:'')+(f.precision?'（'+f.precision+'）':'')));
 let geo=m?`<h3>同图位置</h3><p>${esc(a.mapid)}　${esc(m.baseInfo||m.base||'')} ${m.rms==null?'':`控制点均方根差 ${m.rms}，最大 ${m.max} ${m.unit||'像素'}。`}${m.parent==='P23'||a.mapid==='P23'?'里贾纳壕一带以地名、图尺和路口近似配准，跨图绝对位置未独立检核。':''}</p><p class="tn">这些数值只衡量配准中的点位差，不代表实地测量精度。完整控制点和各级变换见随附配准文件。</p>`:'';
 let refs=origin.map(k=>href(Z.link[k][1],Z.link[k][0])).join('<br>');
 if(a.originalURL)refs=href(a.originalURL,'原图')+'<br>'+refs;
 if(a.catalog)refs=href(a.catalog,'原始目录')+'<br>'+refs;
 modal(a.d+'　'+a.t+'　'+id,`<p><b>${esc(a.mark)}　${esc(a.place||'')}</b></p><p>${esc(a.full||a.text)}</p><p>${esc(describe(a))}</p><p>${who.map(esc).join('<br>')}</p><h3>文献及原页</h3><p>${href(a.url,a.source)}</p><p>${esc(a.loc)}</p>${a.raw?`<p class="tn">原始格号或转录坐标　${esc(a.raw)}</p>`:''}${geo}${refs?`<h3>图件及地名参考</h3><p>${refs}</p>`:''}<p class="tn">编目资料组按来源保留。图中行动方单列。有关对方部队位置的描述可能来自观察或情报，后出的战史和转载件均应核看版本。</p>${a.extra?'':`<button class="primary" data-link="${a.id}">转到这一步</button>`}`);
}
function search(){
 modal('跨日检索',`<input id="search" placeholder="输入番号、地名、动作、编号、日期或文献名" autocomplete="off"><p class="tn">空格分开多个词，以同时符合为准。可检索原书出处、披露的时刻及缺证材料。</p><div id="hits"></div><div id="results"></div>`);
 const index=D.flatMap(d=>[...d.ids,...d.extra]).map(k=>[k,JSON.stringify(R[k]).toLowerCase()]);
 const find=()=>{
   let terms=$('search').value.toLowerCase().trim().split(/\s+/),hits=index.filter(([k,v])=>terms.every(q=>v.includes(q)));
   $('hits').textContent=hits.length+' 条'+(hits.length>90?'，先列前 90 条，请加词缩小范围':'');
   $('results').innerHTML=hits.slice(0,90).map(([k])=>{let o=R[k];return `<article><button data-link="${k}" class="rowlink">${o.d}　${esc(o.t)}　${k}　${esc(o.place||'')}</button><p>${esc(o.text)}</p></article>`}).join('');
 };
 $('search').oninput=find;find();$('search').focus()
}
function help(){
 let a=Z.stats, count=a.coords;
 modal('读图、来源与缺口',`<p><b>1916 年 7 月 1 日至 11 月 18 日，逐日共 141 天。</b> 有 ${a.lineDays} 天登记局部图线（其中 ${a.jointOnly.length} 天只有跨日合图），其中 ${a.direct.length} 天有局部图线对应钟点，另有 ${a.limits.length} 天只可限定接防上限。还剩 ${a.empty} 天无图线，其中 ${a.gridDays.length} 天只有文字列出的阵线点。图时及交接上限分开标注。7 月 26 日的 02 时和 8 月 7 日的 09 时是两次换防完成的上限，不能当作测图时刻。跨日合图仅计一次。空白不能用来判定战线未动。</p>
 <h3>本轮补查</h3><p>原 84 个缺线日中，${a.prior84add} 天补入了其他材料或图线。原有图线的 57 天中，${a.prior57time} 天增加了包含数字时间的记录，含行动、报时和发令。全程 ${a.timedHours} 个小时栏有记录。可按日期点“三方补查”查看各来源和缺件。</p>
 <p>“军师日览”在相同底图上叠加后世研究概图的军师番号。标在原图字位，保留作者的示意偏移，不能用来推定驻地、人数和具体进退。虚框只显示在该模式，未计入局部图线。8 月 15 日页面误载前一天的图，已留空。图例中“预”指预备，“殖”指殖民。</p>
 <h3>怎样播放</h3><p>“地段连看”固定范围，只切换有据可查的记录。退出后可恢复全程。底部每格一天，也可点日期打开大格日历，选择有图线、跨日合图或缺线日期。逐条播放按原书钟点排列，接着读无法插入时钟的材料。没有钟点的原文接续步骤可随前项列出。两国时钟没有统一换算。逐小时模式每次前进一小时，无记录也保留空步。选择日总览可恢复全天各条。</p>
 <p>点击图上的注记或右侧标题单看记录，点“出处”核对原页和资料层次。地图可拖动、滚轮缩放，“聚焦”只调整这一步的视野，“跟随”会随步移动视野。按键 ← → 分步，↑ ↓ 换日，空格播放。</p>
 <h3>看两次记录之间的变化</h3><p>点“固定图线”保留当前图线，再跳至另一日期。点“叠前次图线”可看前一有图线日期的原图线。赭色虚线只供对读，缺图日依旧缺证。不对不同地段、出处、时刻的线做插值。晨晚图的晨线以短划显示，11 月 13 日按原虚线和点线区分。未标时刻的阵线只记日。</p>
 <h3>证据层次</h3><p>共 ${count.line} 个原图战线片段，另有 ${count.position} 个阵位或壕段参照、${count.label} 个原图番号字位、${count.arrow} 个图示方向。箭头仅摘自原图，不能证明到达。空圈标文字提到的地段或地物，细注线不代表路线。报告和命令按原文标出，报时不能直接当作行动时间。只有地名时不推定具体营连位置。</p>
 <p>军团日记、营日记转录、战后团史和研究汇图并列显示，同一战斗可能有多条。英源组含英国及自治领，法源组也含法文转载的英方战报，德方包括丹麦文版团史。英方所绘德军线保留英方出处。${a.extra} 条跨日、待核或刊发材料单列。</p>
 <h3>底图和限度</h3><p>共用${href(Z.link.R44[1],Z.link.R44[0])}的图面坐标，水系和地名作识读参考，未作现代实测定位。各图按控制点旋转、统一缩放、平移，图区边缘和局部图有误差。不同史料线的细小间距不足以证明实际位移。采用研究用自定义图例，未通过解放军公开规范的逐项核验。</p><h3>直接进入有图线的日期</h3>${Z.lineidx.map(i=>`<button data-day="${i}">${D[i].d.slice(5)}</button>`).join(' ')}`);
}
function zoom(factor,x=W/2,y=H/2){
 let k=minmax(scale*factor,homeScale()*.7,homeScale()*24);
 cam={x:cx+(x-W/2)*(1/scale-1/k),y:cy+(y-H/2)*(1/scale-1/k),s:k};follow=false;hilite('auto',false);draw()
}
function action(a){
 if(a==='play'){play();return}
 if(!['zin','zout','all','focus','auto','prevline','pin','layers'].includes(a))stop();
 if(a!=='layers')$('layers').hidden=true;
 switch(a){
  case 'board':case 'paper':HexBoard.switchTo(a==='board');break;
  case 'roster':HexBoard.roster();break;
  case 'hexhelp':HexBoard.help();break;
  case 'relief-info':SommeRelief.info();break;
  case 'people':HexBoard.people();break;
  case 'checks':checks();break;
  case 'atlas':leaveSeries(false);$('run').value='atlas';follow=false;cam=null;jump(day);break;
  case 'series':catalogue();break;
  case 'leave':leaveSeries();break;
  case 'prev':jump(day-1,-1,hour);break;
  case 'next':jump(day+1,-1,hour);break;
  case 'back':forward(-1);break;
  case 'forward':forward(1);break;
  case 'overview':if(['hour','line','atlas'].includes($('run').value))$('run').value='event';jump(day);break;
  case 'extra':$('run').value='event';jump(day,-1,-1,true);break;
  case 'list':$('run').value='event';seek(step>=0?step:D[day].steps[0]);break;
  case 'hour':$('run').value='hour';jump(day,-1,hour>=0?hour:step>=0&&hourOf(R[S[step].ids[0]])>=0?hourOf(R[S[step].ids[0]]):D[day].ids.map(k=>hourOf(R[k])).find(h=>h>=0)??0);break;
  case 'date':calendar();break;
  case 'zin':zoom(1.55);break;
  case 'zout':zoom(1/1.55);break;
  case 'all':follow=false;cam=null;hilite('auto',false);draw();break;
  case 'focus':focus();draw();break;
  case 'auto':follow=!follow;hilite('auto',follow);draw();break;
  case 'prevline':if(pins?.prev)pins=null;else {previous();if(!pins)notify('此前没有已收的图线。')}update();break;
  case 'pin':{
   if(pins)pins=null;
   else {let ids=visible().filter(k=>R[k].features.some(f=>f.mode==='line'));if(!ids.length)return notify('本步没有能固定的战线。请在有线时固定，或用“叠前次图线”。');pins={ids,caption:dd(day)+' '+clockSummary()}}
   update();break
  }
  case 'layers':$('layers').hidden=!$('layers').hidden;break;
  case 'help':help();break;
  case 'find':search();break;
  case 'close':$('modal').close();break;
 }
}
$('layers').innerHTML=labels.map((l,i)=>`<label><input type="checkbox" checked data-layer="${i}">${l}</label>`).join('')+'<button data-act="layers">收起</button>';
$('layers').onchange=e=>{if(e.target.dataset.layer==null)return;enabled[+e.target.dataset.layer]=e.target.checked;draw()};
$('days').innerHTML=D.map((d,i)=>`<button data-day="${i}" class="${d.lines.length?'l':d.grids.length?'g':''}" title="${d.d} · ${d.lines.length?'有局部图线':d.grids.length?'仅阵线点':'缺图线'} · ${d.ids.length} 条" aria-label="${d.d}"></button>`).join('');
$('months').innerHTML=D.map((d,i)=>d.d.endsWith('-01')?`<span style="left:${100*i/141}%">${Number(d.d.slice(5,7))} 月</span>`:d.d.endsWith('-15')&&i<129?`<span class="minor" style="left:${100*i/141}%">15</span>`:'').join('')+'<span>11 月 18 日</span>';
$('headline').textContent='141 天　·　'+Z.stats.lineDays+' 天登记图线 · '+Z.stats.jointOnly.length+' 天仅合图';
$('picker').onchange=e=>{let i=D.findIndex(d=>d.d===e.target.value);if(i>=0)jump(i,-1,hour)};
$('run').onchange=()=>{stop();leaveSeries(false);let kind=$('run').value;if(kind==='hour')action('hour');else if(kind==='atlas')action('atlas');else if(kind==='day')jump(day);else if(kind==='event')action('list');else if(kind==='line'){let n=S.findIndex(s=>s.day>=day&&s.ids.some(k=>R[k].features.some(f=>f.mode==='line')));if(n>=0)seek(n)}};
$('pininfo').onclick=()=>action('pin');
let drag,skip=false;
$('map').onpointerdown=e=>{if(e.button!==0)return;drag={x:e.clientX,y:e.clientY,cx,cy,s:scale,id:e.pointerId};skip=false};
$('map').onpointermove=e=>{
 if(!drag||e.pointerId!==drag.id)return;let dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(!skip&&Math.abs(dx)+Math.abs(dy)<5)return;
 if(!skip){$('map').setPointerCapture(e.pointerId);$('map').classList.add('grab')}
 skip=true;follow=false;hilite('auto',false);cam={x:drag.cx-dx/drag.s,y:drag.cy-dy/drag.s,s:drag.s};draw()
};
$('map').onpointerup=$('map').onpointercancel=()=>{drag=null;$('map').classList.remove('grab')};
$('map').addEventListener('wheel',e=>{e.preventDefault();let b=$('map').getBoundingClientRect();zoom(e.deltaY>0?.83:1.205,e.clientX-b.left,e.clientY-b.top)},{passive:false});
document.addEventListener('click',e=>{
 let q=e.target.closest('[data-ix],[data-act],[data-day],[data-hour],[data-mapid],[data-go],[data-source],[data-link],[data-token],[data-person]');
 if(!e.target.closest('#layers,[data-act="layers"]'))$('layers').hidden=true;
 if(!q)return;let a=q.dataset;
 if(a.act)return action(a.act);
 stop();
 if(a.person){HexBoard.jumpToCount(a.person);return}
 if(a.token!=null){if(!skip||!q.closest('#map'))HexBoard.inspect(a.token);return}
 if(a.ix!=null){$('run').value='event';seek(+a.ix);return}if(a.day!=null){$('modal').close();if(!series&&!follow)cam=null;jump(+a.day,-1,hour);return}
 if(a.hour!=null){jump(day,-1,+a.hour);return}
 if(a.mapid==='atlas'&&!skip)return checks();
 if(a.mapid){if(!skip)choice(a.mapid);return}
 if(a.source){detail(a.source);return}
 if(a.go){gotoRecord(a.go);return}
 if(a.link){$('modal').close();gotoRecord(a.link);return}
});
window.onkeydown=e=>{
 if($('modal').open||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)||e.ctrlKey||e.altKey||e.metaKey)return;
 if(e.target.closest('[data-token]')&&[' ','Enter'].includes(e.key)){e.preventDefault();stop();HexBoard.inspect(e.target.dataset.token);return}
 if(e.target.tagName==='BUTTON'&&e.key===' ')return;
 let a={ArrowRight:'forward',ArrowLeft:'back',ArrowUp:'prev',ArrowDown:'next',' ':'play'}[e.key];if(a){e.preventDefault();action(a)}
};
function loadPage(){
 let [date,token]=(location.hash||'').slice(1).split('/'),i=D.findIndex(d=>d.d===date);
 if(i<0)return seek(0);
 if(token&&/^series\d+$/.test(token)){
   const ix=Number(token.slice(6))-1,group=sequences[ix];
   if(group){let offset=group.steps.findIndex(n=>S[n].day===i);if(offset>=0)return beginSeries(ix,offset)}
 }
 if(token==='atlas'){$('run').value='atlas';follow=false;cam=null;return jump(i)}
 if($('run').value==='atlas')$('run').value='event';
 if(token&&R[token]&&R[token].d===date&&which[token]!=null){seek(which[token]);if(!film&&step>0&&visible().some(k=>R[k].features.some(f=>f.mode!=='area'))){focus();draw()}return}
 if(token&&/^h\d+$/.test(token)){$('run').value='hour';jump(i,-1,minmax(Number(token.slice(1)),0,23));if(visible().some(k=>R[k].features.some(f=>f.mode!=='area'))){focus();draw()}return}
 jump(i,-1,-1,token==='notes');
}
if(film){document.body.classList.add('film');follow=true}

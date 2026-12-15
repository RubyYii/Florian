// Project the current illustration into screen pixels so type, touch targets and line widths stay legible.
window.createCampaignMap=(host,pick)=>{
 const ns='http://www.w3.org/2000/svg';
 function svg(name,attrs,parent){
  const n=document.createElementNS(ns,name);
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
  parent.append(n);return n
 }
 const back=el('div',null,'cmTerrain'),layer=document.createElementNS(ns,'svg'),labels=el('div',null,'cmLabels');
 layer.setAttribute('aria-hidden','true');host.append(back,layer,labels);
 const terrain=new Image();terrain.alt='';terrain.draggable=false;
 const custom=new Image();custom.alt='';custom.draggable=false;
 let currentLayer=null;
 terrain.onerror=()=>{host.classList.add('cmNoImage')};
 const paths=[];
 const weight={'长江':3,'乌江':2.5,'赤水河':3.4,'金沙江':2.9,'岷江':1.5,'六冲河':1.25,'鸭池河':1.25,'习水河':1.25,'南广河':1.2,'北盘江':1.4,'大渡河':1.3,'横江':1.1};
 for(const [key,set] of Object.entries(window.CampaignRivers||{})){
  if(!weight[key])continue;
  for(const [,p] of set){
   const x=p.filter((_,i)=>!(i%2)),y=p.filter((_,i)=>i%2);
   paths.push({d:'M'+p.join(' '),key,minX:Math.min(...x),maxX:Math.max(...x),minY:Math.min(...y),maxY:Math.max(...y)})
  }
 }
 let data,step,wide=false,active=true,beat=-1,targets=[];
 function highlight(n){
  beat=n;
  const first=String(step?.first||0);
  for(const node of host.querySelectorAll('[data-party]')){
   node.classList.toggle('cmLater',n===0&&node.dataset.party!==first);
   node.classList.toggle('cmEarlier',n===1&&node.dataset.party===first)
  }
 }
 if(pick)layer.addEventListener('click',event=>{
  const rect=layer.getBoundingClientRect();
  const distance=p=>Math.hypot(event.clientX-rect.left-p.x,event.clientY-rect.top-p.y);
  const nearest=targets.slice().sort((a,b)=>distance(a)-distance(b))[0];
  if(nearest&&distance(nearest)<17)pick(nearest.name)
 });
 const riverNames=['长江','赤水河','乌江','金沙江'];
 function paint(animate=false){
  if(!data||!active||!host.clientWidth)return;
  const w=host.clientWidth,h=host.clientHeight,tiny=w<540;
  const scene=data.map.kind==='chishui',m=data.map;
  const v=wide&&scene?[1502,642,3070,1930]:step.view;
  const [l,t,r,b]=v;
  const k=Math.min((w-(tiny?28:68))/(r-l),(h-(tiny?38:46))/(b-t));
  const x0=(w-(l+r)*k)/2,y0=(h-(t+b)*k)/2;
  const X=n=>x0+n*k,Y=n=>y0+n*k;
  host.classList.toggle('cmDiagram',m.kind==='diagram');
  host.classList.toggle('cmPicture',m.kind==='image');
  if(scene){
   if(!terrain.src&&window.CampaignTerrain)terrain.src=window.CampaignTerrain;
   if(!terrain.src)host.classList.add('cmNoImage');
   else if(!back.contains(terrain))back.replaceChildren(terrain);
   Object.assign(terrain.style,{left:x0+'px',top:y0+'px',width:m.width*k+'px',height:m.height*k+'px'})
  }else if(m.kind==='image'){
   if(currentLayer!==m){custom.src=m.picture;currentLayer=m}
   if(!back.contains(custom))back.replaceChildren(custom);
   host.classList.remove('cmNoImage');
   Object.assign(custom.style,{left:x0+'px',top:y0+'px',width:m.width*k+'px',height:m.height*k+'px'})
  }else{back.replaceChildren();host.classList.remove('cmNoImage')}
  if(m.kind!=='image'&&currentLayer){custom.removeAttribute('src');currentLayer=null}
  const hadFocus=labels.contains(document.activeElement)?document.activeElement.dataset.site:null;
  labels.replaceChildren();layer.replaceChildren();layer.setAttribute('viewBox','0 0 '+w+' '+h);
  if(scene){
   const group=svg('g',{transform:'translate('+x0+' '+y0+') scale('+k+')',fill:'none','stroke-linecap':'round','stroke-linejoin':'round'},layer);
   const rivers={};
   for(const p of paths){
    if(X(p.minX)>w||X(p.maxX)<0||Y(p.minY)>h||Y(p.maxY)<0)continue;
    rivers[p.key]=(rivers[p.key]||'')+p.d
   }
   for(const [key,d] of Object.entries(rivers)){
    const main=riverNames.includes(key),width=weight[key]*Math.min(1.4,Math.max(.56,.46+k*.67));
    if(main)svg('path',{d,stroke:'#072e3c88','stroke-width':(width+2)/k},group);
    svg('path',{d,stroke:main?'#7fddf9':'#83c5cf88','stroke-width':width/k},group)
   }
  }
  const collision=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
  const stamp=host.parentElement.querySelector('.cmDate');
  const avoid=[{x:0,y:0,w:stamp?stamp.offsetWidth+18:0,h:stamp?(tiny?37:50):0},{x:w-54,y:0,w:54,h:56},{x:0,y:h-26,w,h:26}];
  const tags=[],trace=[];
  const scale=tiny?.75:1;
  const sequence=step.first===1?[1,0]:[0,1];
  for(const a of step.arrows){
   const p=[];
   for(let i=0;i<a.points.length;i+=2)p.push([X(a.points[i]),Y(a.points[i+1])]);
   const prior=a.kind==='prior',planned=a.kind==='plan',side=a.side;
   const color=prior?'#ffe7aa':side?'#57bdff':'#ff6950',edge=side?'#0b416e':'#671e17';
   let d='M'+p[0].join(' ');
   for(let j=1;j<p.length-1;j++){
    const [x,y]=p[j],[u,v]=p[j+1];
    d+=' Q'+[x,y,(x+u)/2,(y+v)/2].join(' ')
   }
   const [x,y]=p.at(-1),[sx,sy]=p.at(-2),rot=Math.atan2(y-sy,x-sx);
   const size=scale*(planned?13:15);
   d+=' L'+[x-(prior?0:size*.68)*Math.cos(rot),y-(prior?0:size*.68)*Math.sin(rot)].join(' ');
   const g=svg('g',{fill:'none','stroke-linecap':'round','stroke-linejoin':'round'},layer);
   if(prior){svg('path',{d,stroke:color,'stroke-width':2.7*scale,opacity:.58},g);continue}
   g.dataset.party=String(side);
   avoid.push({x:x-size*.58,y:y-size*.58,w:size*1.16,h:size*1.16});
   const line=scale*(planned?4:5.9);
   const dash=planned?{'stroke-dasharray':(9*scale)+' '+(7*scale)}:{};
   svg('path',{d,stroke:edge,'stroke-width':line+3,opacity:.76,...dash},g);
   const path=svg('path',{d,stroke:color,'stroke-width':line,...dash},g);
   const n=path.getTotalLength();
   const head=svg('path',{d:'M0 0 L-18 -9 L-15 0 L-18 9 Z',transform:'translate('+x+' '+y+') rotate('+(rot*180/Math.PI)+') scale('+size/15+')',fill:color,stroke:edge,'stroke-width':1.4},g);
   for(let j=0;j<=n;j+=10){const dot=path.getPointAtLength(j);trace.push({x:dot.x-4,y:dot.y-4,w:8,h:8})}
   if(a.label){
    const at=path.getPointAtLength(n*.46);
    tags.push({label:a.label,x:at.x,y:at.y,type:side?'cmBlue':'cmRed',side})
   }
   if(animate&&beat<0&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const delay=sequence.indexOf(side)*470;
    g.animate([{opacity:0},{opacity:1}],{delay,duration:550,fill:'backwards'});
    // Only the illustrative line is drawn. No actor, distance or speed is interpolated.
    if(!planned)for(const v of [path,g.firstElementChild])
      v.animate([{strokeDasharray:'0 '+(n+1)},{strokeDasharray:(n+1)+' '+(n+1)}],{duration:850,delay,easing:'ease-out',fill:'backwards'});
    head.animate([{opacity:0},{opacity:1}],{delay:delay+(planned?30:660),duration:220,fill:'backwards'})
   }
  }
  const pins=step.places.map(name=>{
    const [u,v]=data.places[name];return {name,x:X(u),y:Y(v),focus:name===step.focus}
  }).filter(p=>p.x>=3&&p.x<=w-3&&p.y>=5&&p.y<=h-5);
  targets=pins;
  pins.sort((a,b)=>Number(b.focus)-Number(a.focus));
  for(const p of pins){
   const radius=p.focus?6:3.8;
   if(p.focus)svg('circle',{cx:p.x,cy:p.y,r:14,class:'cmHalo'},layer);
   svg('circle',{cx:p.x,cy:p.y,r:radius,fill:p.focus?'#ffcf71':'#fff9ed',stroke:'#233d3a','stroke-width':1.7,cursor:pick?'pointer':'default'},layer);
   avoid.push({x:p.x-radius,y:p.y-radius,w:2*radius,h:2*radius})
  }
  function position(item,n,isPoint,priority){
   labels.append(n);
   const bw=n.offsetWidth,bh=n.offsetHeight;
   const pad=isPoint?(item.focus?10:6):4;
   let best=Infinity,chosen;
   for(const ring of [0,14,33,57,83,114]){
    for(const [a,b] of [[0,-1],[1,0],[-1,0],[0,1],[1,-1],[-1,-1],[1,1],[-1,1]]){
     const xx=item.x+a*(pad+ring+bw/2)-bw/2,yy=item.y+b*(pad+ring+bh/2)-bh/2;
     const x=Math.round(Math.max(3,Math.min(w-bw-3,xx))),y=Math.round(Math.max(4,Math.min(h-bh-4,yy)));
     const box={x:x-1,y:y-1,w:bw+2,h:bh+2};
     if(avoid.some(o=>collision(box,o)))continue;
     const dist=Math.hypot(x+bw/2-item.x,y+bh/2-item.y);
     const score=ring+Math.hypot(x-xx,y-yy)*2+trace.filter(o=>collision(box,o)).length*12+dist*.09+(a&&b?4:0);
     if(score<best){chosen={x,y,box};best=score}
    }
    if(chosen&&best<ring+15)break
   }
   if(!chosen||(!priority&&best>(tiny?62:105))){n.remove();return}
   const {x,y,box}=chosen;avoid.push(box);
   n.style.left=x+'px';n.style.top=y+'px';
   if(isPoint){
    const nx=Math.max(x,Math.min(item.x,x+bw)),ny=Math.max(y,Math.min(item.y,y+bh));
    if(Math.hypot(nx-item.x,ny-item.y)>11)svg('line',{x1:item.x,y1:item.y,x2:nx,y2:ny,stroke:'#f7e7c9','stroke-width':1.2,opacity:.85},layer)
   }
  }
  function pin(p){
   const btn=el(pick?'button':'span',p.name,'cmPlace'+(p.focus?' cmFocus':'')+(scene&&riverNames.includes(p.name)?' cmStream':''));
   btn.dataset.site=p.name;
   if(pick){btn.type='button';btn.title='查看'+p.name+'与这一幕的关系';btn.onclick=()=>pick(p.name)}
   position(p,btn,true,true);
   if(hadFocus===p.name&&btn.isConnected)btn.focus({preventScroll:true})
  }
  pins.slice(0,2).forEach(pin);
  for(const a of tags){
   const tag=el('span',a.label,'cmBadge '+a.type);tag.dataset.party=a.side;position(a,tag,false,false)
  }
  pins.slice(2).forEach(pin);
  if(scene){
   for(const [name,x,y] of [['赤水河',2313,1093],['长江',1885,828],['乌江',2654,1458],['金沙江',956,1839]]){
    if(X(x)<28||X(x)>w-28||Y(y)<40||Y(y)>h-40||step.places.includes(name))continue;
    position({x:X(x),y:Y(y)},el('span',name,'cmRiver'),false,false)
   }
  }
  highlight(beat);
  host.setAttribute('aria-label',step.label+'。'+step.arrows.filter(a=>a.label).map(a=>data.sides[a.side]+(a.kind==='plan'?'计划或命令，':'，')+a.label).join('。'))
 }
 const observer=new ResizeObserver(()=>paint());observer.observe(host);
 return {
  highlight,destroy(){observer.disconnect();host.replaceChildren()},
  show(d,s,overview=false,animate=true){data=d;step=s;wide=overview;paint(animate)},
  visible(value){active=value;if(active)paint()},
  finish(){layer.getAnimations({subtree:true}).forEach(a=>a.finish())}
 }
};

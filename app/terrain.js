// 三维地表，正交相机 + 三角形深度缓冲。界面使用 800 × 380 的坐标。
function reliefViewer(canvas){
 const ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height;
 let az=-.26,tilt=.78,zoom=1.04,drag=null,request=0,s;
 const N=120,M=57;
 let webgl,attempted=false;
 function paintGL(grid,A,B,C,D,scale){
  try{
   if(!attempted){attempted=true;webgl=createSurface(W,H,N,M)}
   if(webgl){
    webgl({ctx,s,grid,texture:tex,river,A,B,C,D,scale});
    rootEl('engine').textContent='Three.js r'+THREE.REVISION+' · WebGL 2';canvas.dataset.engine='three';return true
   }
  }catch{webgl=null}
  rootEl('engine').textContent='兼容绘制 · 无 WebGL 2';canvas.dataset.engine='cpu';return false
 }
 const tex=document.createElement('canvas');tex.width=1200;tex.height=570;
 const bitmap=tex.getContext('2d',{willReadFrequently:true}),zbuf=new Float32Array(W*H);
 let cacheMap=null,colors,hmCache=null,heights=null;
 function fit(im,t){
  const a=Math.min(t.canvas.width/im.naturalWidth,t.canvas.height/im.naturalHeight);
  const w=im.naturalWidth*a,h=im.naturalHeight*a;t.drawImage(im,(t.canvas.width-w)/2,(t.canvas.height-h)/2,w,h)
 }
 const peak=(x,y,c,d,w,h)=>Math.exp(-(((x-c)/w)**2+((y-d)/h)**2));
 const river=y=>398+44*Math.sin(y/39-.86)+Math.max(0,y-200)*.59;
 function raw(x,y){
  if(s.hm){
   const i=Math.max(0,Math.min(799,Math.floor(x)))+800*Math.max(0,Math.min(379,Math.floor(y)));
   return heights[i*4]*.54
  }
  if(!s.demo)return 0;
  const dist=Math.abs(x-river(y));
  const mount=90*peak(x,y,98,54,86,81)+65*peak(x,y,193,24,84,68)+123*peak(x,y,558,46,106,81)+70*peak(x,y,679,83,96,67)+62*peak(x,y,229,357,128,52)+25*peak(x,y,733,342,112,80);
  const v=13+mount+(2+mount*.066)*(Math.sin(x/26+y/19)+.45*Math.cos(x/10-y/13)+.25*Math.sin(x/4+y/6));
  return Math.max(1,v*Math.min(1,dist/38))
 }
 function terrain(x,y){return raw(x,y)+(s.alt?s.rise*peak(x,y,s.pos[0],s.pos[1],88,67):0)}
 function draw(){
  request=0;if(!s)return;
  if(s.hm!==hmCache){
   if(s.hm){const c=document.createElement('canvas');c.width=800;c.height=380;const g=c.getContext('2d');fit(s.hm,g);heights=g.getImageData(0,0,800,380).data}
   hmCache=s.hm
  }
  if(s.img!==cacheMap){
   if(s.img){bitmap.fillStyle='#e1e2dd';bitmap.fillRect(0,0,1200,570);fit(s.img,bitmap);colors=bitmap.getImageData(0,0,1200,570).data}
   cacheMap=s.img
  }
  const A=Math.cos(az),B=Math.sin(az),C=Math.cos(tilt),D=Math.sin(tilt);
  const scale=Math.min(W*.89/(Math.abs(A)*800+Math.abs(B)*380),H*.83/((Math.abs(B)*800+Math.abs(A)*380)*D+142*C))*zoom;
  function coord(x,y,h){
   const x0=x-400,y0=y-190,u=x0*A-y0*B,v=x0*B+y0*A;
   return [W/2+scale*u,H*.544+scale*(v*D-h*C),v*C+h*D,x,y,h]
  }
  function poly(ps,c,outline){
   ctx.beginPath();ps.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=c;ctx.fill();
   if(outline){ctx.strokeStyle=outline;ctx.lineWidth=1;ctx.stroke()}
  }
  const grad=ctx.createLinearGradient(0,0,0,H);grad.addColorStop(0,'#e4eeec');grad.addColorStop(1,'#f5f0df');ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
  const land=[];let submerged=0,measured=0;
  for(let j=0;j<=M;j++){
   const row=[];
   for(let i=0;i<=N;i++){
    const x=i*800/N,y=j*380/M,h=terrain(x,y);
    if(s.img||s.hm){
     const im=s.img||s.hm,cf=Math.min(800/im.width,380/im.height);
     if(Math.abs(x-400)<=im.width*cf/2&&Math.abs(y-190)<=im.height*cf/2){measured++;if(h<=s.water)submerged++}
    }else{measured++;if(h<=s.water)submerged++}
    row.push(coord(x,y,h))
   }land.push(row)
  }
  s.report(s.water>0&&measured?Math.round(100*submerged/measured):null);
  if(!paintGL(land,A,B,C,D,scale)){
  const corners=[[0,0],[800,0],[800,380],[0,380]].map(([x,y])=>coord(x,y,-43));
  ctx.shadowColor='#243e393f';ctx.shadowBlur=35;ctx.shadowOffsetY=22;poly(corners,'#566b5b');ctx.shadowColor='transparent';
  function wall(a,b){const c=coord(a[3],a[4],-43),d=coord(b[3],b[4],-43);poly([a,b,d,c],'#a59a7e','#a59a7e');poly([coord(a[3],a[4],-26),coord(b[3],b[4],-26),d,c],'#756f61','#756f61')}
  for(let j=0;j<M;j++){const i=B>0?N:0;wall(land[j][i],land[j+1][i])}
  for(let i=0;i<N;i++){const j=A>0?M:0;wall(land[j][i],land[j][i+1])}
  const image=ctx.getImageData(0,0,W,H),pixels=image.data;zbuf.fill(-Infinity);
  function triangle(a,b,c){
   const dx=b[0]-a[0],dy=b[1]-a[1],ex=c[0]-a[0],ey=c[1]-a[1],det=dx*ey-dy*ex;
   if(Math.abs(det)<.000001)return;
   const x0=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0]))),x1=Math.min(W-1,Math.floor(Math.max(a[0],b[0],c[0]))),y0=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1]))),y1=Math.min(H-1,Math.floor(Math.max(a[1],b[1],c[1])));
   const nx=(b[4]-a[4])*(c[5]-a[5])-(b[5]-a[5])*(c[4]-a[4]),ny=(b[5]-a[5])*(c[3]-a[3])-(b[3]-a[3])*(c[5]-a[5]),nz=(b[3]-a[3])*(c[4]-a[4])-(b[4]-a[4])*(c[3]-a[3]);
   const light=.61+.53*(-.49*nx-.39*ny+.78*nz)/Math.hypot(nx,ny,nz);
   for(let py=y0;py<=y1;py++)for(let px=x0;px<=x1;px++){
    const u=((px-a[0])*ey-(py-a[1])*ex)/det,v=((py-a[1])*dx-(px-a[0])*dy)/det,w=1-u-v;
    if(u<-.000001||v<-.000001||w<-.000001)continue;
    const z=w*a[2]+u*b[2]+v*c[2],i=px+py*W;if(z<zbuf[i])continue;zbuf[i]=z;
    const x=w*a[3]+u*b[3]+v*c[3],y=w*a[4]+u*b[4]+v*c[4],h=w*a[5]+u*b[5]+v*c[5];
    let r,g,l;
    if(s.img){
     const o=(Math.min(1199,Math.max(0,Math.floor(x*1.5)))+1200*Math.min(569,Math.max(0,Math.floor(y*1.5))))*4;r=colors[o];g=colors[o+1];l=colors[o+2]
    }else{
     const m=Math.min(1,Math.max(0,h/80)),snow=Math.max(0,h-90);
     r=208-105*m+snow*2.7;g=211-68*m+snow*2;l=156-44*m+snow*2.35;
     if(s.demo&&Math.abs(x-river(y))<8){r=78;g=162;l=185}
     if(!s.demo&&!s.hm&&(x%40<.9||y%40<.9)){r=145;g=165;l=148}
    }
    if(s.alt&&s.water>0&&h<=s.water){r=.28*r+36;g=.28*g+105;l=.28*l+149}
    pixels[i*4]=r*light;pixels[i*4+1]=g*light;pixels[i*4+2]=l*light
   }
  }
  for(let j=0;j<M;j++)for(let i=0;i<N;i++){
   const a=land[j][i],b=land[j][i+1],c=land[j+1][i+1],d=land[j+1][i];triangle(a,b,c);triangle(a,c,d)
  }
  ctx.putImageData(image,0,0);
  }
  const project=(x,y,up=0)=>coord(x,y,terrain(x,y)+up);
  function house(x,y){
   const h=terrain(x,y),co=(u,v,z)=>coord(x+u,y+v,h+z);
   const base=[[-13,-8],[13,-8],[13,8],[-13,8]],b=base.map(p=>co(...p,-3)),e=base.map(p=>co(...p,15));
   for(const i of [B>0?1:3,A>0?2:0]){
    const j=(i+1)%4;poly([b[i],b[j],e[j],e[i]],i%2?'#bea477':'#fff2d0','#6d5337')
   }
   const r1=co(-13,0,24),r2=co(13,0,24);poly([e[0],e[1],r2,r1],'#ae6449','#623e2c');poly([r1,r2,e[2],e[3]],'#88432d','#573725');
   const k=B>0?1:3;poly([e[k],e[(k+1)%4],B>0?r2:r1],'#e5c494','#654732')
  }
  if(s.demo){house(647,277);house(677,264);house(152,238)}
  if(s.alt)s.houses.forEach(([x,y])=>house(x,y));
  if(s.alt&&s.sky!=='无覆盖'){
   ctx.fillStyle=s.sky==='薄雾'?'#f1f6f1a8':s.sky==='降雪'?'#edf5fb56':'#3a576035';ctx.fillRect(0,0,W,H);
   for(let i=0;i<450&&s.sky!=='薄雾';i++){
    const x=i*41.353%W,y=(i*37.22+i*i*1.09)%H;
    if(s.sky==='降雨'){ctx.strokeStyle='#effaff99';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-3,y+12);ctx.stroke()}
    else{ctx.fillStyle='white';ctx.beginPath();ctx.arc(x,y,i%3+1,0,7);ctx.fill()}
   }
  }
  function tag(x,y,text,fill){
   ctx.font='bold 23px "Microsoft YaHei",sans-serif';const tw=ctx.measureText(text).width+22;
   x=Math.min(W-tw/2-6,Math.max(tw/2+6,x));y=Math.max(23,Math.min(H-22,y));
   ctx.fillStyle=fill;ctx.fillRect(x-tw/2,y-18,tw,36);ctx.fillStyle='white';ctx.textAlign='center';ctx.fillText(text,x,y+8)
  }
  const last=new Map();
 if(s.demo&&s.trail?.length){
  for(const [px,py,bob] of s.trail){
   const [x,y]=project(px,py,bob+1);
   ctx.fillStyle='#0f332874';ctx.beginPath();ctx.ellipse(x,y,4,1.8,0,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#2a4544';ctx.strokeStyle='#e9eacf';ctx.lineWidth=.8;ctx.fillRect(x-2.4,y-8,4.8,7);ctx.strokeRect(x-2.4,y-8,4.8,7);
   ctx.fillStyle='#893720';ctx.beginPath();ctx.arc(x,y-9,2.3,0,Math.PI*2);ctx.fill()
  }
 }
  for(const e of s.events){
   const old=last.get(e.actor);
   if(s.lines&&old){
    ctx.setLineDash([7,7]);ctx.strokeStyle='#873b27';ctx.lineWidth=3;ctx.beginPath();
    for(let k=0;k<=48;k++){const t=k/48,p=project(old.x*(1-t)+e.x*t,old.y*(1-t)+e.y*t,3);if(!k)ctx.moveTo(p[0],p[1]);else ctx.lineTo(p[0],p[1])}
    ctx.stroke();ctx.setLineDash([])
   }last.set(e.actor,e)
  }
  for(const e of last.values()){
   const [x,y]=project(e.x,e.y,3);ctx.strokeStyle='#6c3021';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-46);ctx.stroke();
   ctx.fillStyle='#a33e25';ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.fill();ctx.strokeStyle='white';ctx.stroke();
   tag(x,y-60,e.place.slice(0,10)+(e.uncertain?' ？':''),'#883f2b')
  }
  tag(0,30,s.alt?(s.generated?'虚构 · 假设　':'假设对比　')+s.sky:s.generated?'虚构生成地形':s.demo?'虚构地形':s.hm?'相对高度　未校准':'平面底图','#1a4e44');
  tag(W,H-29,'示意图　非实测比例'+(s.lines?'　虚线为示意':''),'#354847')
 }
 function update(data){if(data)s=data;if(!request)request=requestAnimationFrame(draw)}
 function reset(){az=-.26;tilt=.78;zoom=1.04;update()}
 function mag(x){zoom=Math.max(.52,Math.min(2.8,zoom*x));update()}
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,az,tilt]};
 canvas.onpointermove=e=>{if(drag){az=drag[2]+(e.clientX-drag[0])*.008;tilt=Math.min(1.52,Math.max(.23,drag[3]+(e.clientY-drag[1])*.007));update()}};
 canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
 canvas.onwheel=e=>{e.preventDefault();mag(e.deltaY>0?.91:1.1)};
 return {update,mag,reset,render(data){s=data;draw()}}
}

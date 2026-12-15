// Orthographic, north-up view. Metadata and grids use longitude, latitude and metres.
// Camera targets change with accounts. The terrain contains no reconstructed routes.
async function riverRelief(host,canvas,pins,report,choose){
 async function unpack(d){
  const {w,h}=d,L=w*h;
  const bin=new Uint8Array(await new Response(new Blob([bytes(d.data)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  if(bin.length!==L*2+Math.ceil(L/8)||await digest(bin)!==d.sha)throw Error('地形文件校验失败');
  const z=new Int16Array(bin.buffer,0,L),water=bin.subarray(2*L);
  const wet=i=>(water[i>>3]>>(i&7))&1;
  for(let j=0;j<h;j++)for(let i=1,k=j*w+1;i<w;i++,k++)z[k]+=z[k-1];
  return {z,wet}
 }
 // Extend the display only. Archive exports keep the original sampling window.
 const base=window.ChishuiGrid,left=window.ChishuiWest;
 if(left.h!==base.h||left.step!==base.step||left.north!==base.north||
    Math.abs(left.west+left.w*left.step-base.west)>1e-8)throw Error('地形接边不一致');
 const [original,extra]=await Promise.all([unpack(base),unpack(left)]);
 const d={...base,w:base.w+left.w,west:left.west},{w,h,loc}=d,z=new Int16Array(w*h);
 for(let j=0;j<h;j++){
  z.set(extra.z.subarray(j*left.w,(j+1)*left.w),j*w);
  z.set(original.z.subarray(j*base.w,(j+1)*base.w),j*w+left.w)
 }
 const wet=k=>{
  const i=k%w,j=Math.floor(k/w);
  return i<left.w?extra.wet(j*left.w+i):original.wet(j*base.w+i-left.w)
 };
 const dy=111.2*d.step,dx=dy*Math.cos((d.north-(h-1)*d.step/2)*Math.PI/180),W=(w-1)*dx,H=(h-1)*dy;
 const tex=document.createElement('canvas');tex.width=w;tex.height=h;
 const tc=tex.getContext('2d'),data=tc.createImageData(w,h),px=data.data;
 let contour=false,blue=true,accent=true,scaleY=1,flat=false,camera={x:-2,y:0,width:117},target=null,selected=[],chosen='',drag=null;
 const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
 const colors=[[150,112,153,130],[450,154,179,146],[780,192,201,161],[1100,214,200,158],[1480,204,177,144],[1900,244,230,205]];
 function paint(){
  for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k++){
   const alt=z[k],u=z[k-(i>0?1:0)],v=z[k-(j>0?w:0)];
   const a=(z[k+(i<w-1?1:0)]-u)/(dx*2000),b=(z[k+(j<h-1?w:0)]-v)/(dy*2000);
   const light=(.69+1.03*a+1.17*b)/Math.hypot(1,a*2.3,b*2.3);
   const c=contour&&(Math.floor(alt/200)!==Math.floor(u/200)||Math.floor(alt/200)!==Math.floor(v/200));
   const lum=(.61+clamp(light,-.42,1)*.58)*(c?.78:1);
   let n=1;while(n<colors.length-1&&alt>colors[n][0])n++;
   const low=colors[n-1],hi=colors[n],t=(alt-low[0])/(hi[0]-low[0]);
   const aqua=blue&&wet(k);
   for(let q=0;q<3;q++)px[k*4+q]=aqua?[20,153,194][q]:(low[q+1]*(1-t)+hi[q+1]*t)*lum;
   px[k*4+3]=255;
  }
  tc.putImageData(data,0,0);if(texture)texture.needsUpdate=true
 }
 const coord=key=>{
  const [,lon,lat]=loc[key],i=(lon-d.west)/d.step,j=(d.north-lat)/d.step;
  return {x:i*dx-W/2,y:j*dy-H/2,z:z[Math.round(i)+Math.round(j)*w]/1000}
 };
 const knots=Object.fromEntries(Object.keys(loc).map(k=>[k,coord(k)]));
 let X=930,Y=515,theta=.76,gl,scene,cam,mesh,texture,cinema,shot=null,zoom=1;
 const inset=rootEl('csInset'),locator=rootEl('csLocator'),map=inset.getContext('2d');
 let insetKey='',board=null;
 // Place each reference on the very same triangulated DEM that Three.js projects.
 function groundPin(lon,lat){
  const u=(lon-d.west)/d.step/3,v=(d.north-lat)/d.step/3,i=Math.floor(u),j=Math.floor(v);
  if(i<0||j<0||i*3+3>=w||j*3+3>=h)throw Error('地名超出底图');
  const k=(j*w+i)*3,a=u-i,b=v-j,p=z[k],q=z[k+3],r=z[k+3*w],s=z[k+3*w+3];
  return {x:u*3*dx-W/2,y:v*3*dy-H/2,z:(a+b<=1?p+(q-p)*a+(r-p)*b:s+(r-s)*(1-a)+(q-s)*(1-b))/1000}
 }
 const rivers=RiverDetail.network(groundPin);
 function frameBoard(){
  const pts=board.pins.map(([,lon,lat])=>groundPin(lon,lat));
  const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);
  const a=Math.min(...xs),b=Math.max(...xs),l=Math.min(...ys),r=Math.max(...ys);
  const pane=board.frame?.(X,Y),reserve=pane?.roomy?X-pane.l+6:0;
  const pad=pts.length>3?1.42:1.58;
  const width=clamp(Math.max(board.min,(b-a)*pad*X/(X-reserve),((r-l)*(flat||!gl?1:.7)+3)*X/Y*pad),12,143);
  // Edge towns (especially Xuyong) lie very close to the modern DEM margin.
  const aim=(mid,span,full)=>clamp(mid,-full*.5+span*.499,full*.5-span*.499);
  const hSpan=width*Y/X/(flat||!gl?1:.69);
  function midpoint(lo,hi,span,full){
   const mid=aim((lo+hi)/2,Math.min(span,full),full);
   return clamp(mid,hi-.463*span,lo+.463*span)
  }
  const cx=reserve?aim((a+b)*.5+reserve*.5*width/X,Math.min(width,W),W):midpoint(a,b,width,W);
  camera={width,x:cx,y:midpoint(l,r,hSpan,H)}
 }
 function situation(spec){
  if(!spec.town)closeTown();
  if(spec.town&&!board?.town)town?.reset();
  cancel();drag=null;shot=null;board=spec;chosen='';selected=[];insetKey='';
  canvas.style.cursor='grab';locator.hidden=true;
  for(const b of labels)b.hidden=true;
  frameBoard();draw()
 }
 function overview(){
  locator.hidden=(!shot&&camera.width>=83)||!selected.length||X<590;
  if(locator.hidden)return;
  if(shot&&insetKey===shot.anchor)return;
  insetKey=shot?.anchor||'';
  const sw=inset.width,sh=inset.height;
  map.drawImage(tex,0,0,sw,sh);map.fillStyle='#16332744';map.fillRect(0,0,sw,sh);
  const mx=x=>sw*(.5+x/W),my=y=>sh*(.5+y/H);
  if(blue&&accent)rivers(map,sw,sh,{x:0,y:0,width:W},p=>[mx(p.x),my(p.y)],true);
  const rx=sw/W*camera.width,ry=sh/H*camera.width*Y/(X*Math.sin(theta));
  const x=mx(camera.x)-rx/2,y=my(camera.y)-ry/2;
  if(!shot){
   map.strokeStyle='#fff8df';map.lineWidth=4;map.strokeRect(x,y,rx,ry);map.fillStyle='#fffcdd32';map.fillRect(x,y,rx,ry);
  }
  for(const name of selected){
   const p=knots[name];
   if(shot?.anchor===name){
    map.beginPath();map.arc(mx(p.x),my(p.y),16,0,Math.PI*2);map.strokeStyle='#fff3cd';map.lineWidth=3;map.stroke()
   }
   map.beginPath();map.arc(mx(p.x),my(p.y),6.5,0,Math.PI*2);map.fillStyle='#9d3620';map.fill();map.lineWidth=2;map.stroke()
  }
 }
 const T=window.THREE;
 let town=null,townFrame=0,townError=false;
 function scheduleTown(){
  if(townFrame||document.hidden)return;
  townFrame=requestAnimationFrame(()=>{
   townFrame=0;
   if(board?.town&&host.clientWidth)draw()
  })
 }
 function closeTown(){
  if(townFrame)cancelAnimationFrame(townFrame);
  townFrame=0;delete canvas.dataset.town;
  rootEl('chishuiStory').classList.remove('townOn')
 }
 function webgl(){
  const c=document.createElement('canvas'),context=T&&c.getContext('webgl2',{preserveDrawingBuffer:true,alpha:true,antialias:true});
  if(!context)return;
  const r=new T.WebGLRenderer({canvas:c,context,antialias:true,alpha:true,preserveDrawingBuffer:true});
  r.setClearColor(0xe8ebe3,0);
  scene=new T.Scene();cam=new T.OrthographicCamera(-1,1,1,-1,1,750);
  texture=new T.CanvasTexture(tex);texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=Math.min(r.capabilities.getMaxAnisotropy(),4);
  // Integer grid steps keep the topographic map and the relief aligned.
  const nx=(w-1)/3,ny=(h-1)/3,geo=new T.PlaneGeometry(W,H,nx,ny);geo.rotateX(-Math.PI/2);
  const pts=geo.getAttribute('position');
  for(let j=0,k=0;j<=ny;j++)for(let i=0;i<=nx;i++,k++)pts.setY(k,z[j*3*w+i*3]/1000);
  mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}));
  mesh.frustumCulled=false;scene.add(mesh);
  c.addEventListener('webglcontextlost',e=>{e.preventDefault();gl=null;draw()});
  gl=r
 }
 try{webgl()}catch{gl=null}
 try{cinema=await riverFocus(T,gl)}catch(e){console.warn('无法开启跟拍，保留区域图。',e)}
 const context=canvas.getContext('2d',{alpha:false});
 const labels=Object.keys(loc).map(key=>{
  const b=el('button',key);b.title='查看今地参照 · '+key;b.type='button';b.onclick=()=>choose(key);
  b.dataset.loc=key;pins.append(b);return b
 });
 paint();
 function size(){
  if(host.clientWidth<10||!host.clientHeight)return;
  X=Math.round(host.clientWidth);Y=Math.round(host.clientHeight);
  const ratio=Math.min(2,Math.max(1.35,devicePixelRatio||1),1560/X);
  canvas.width=Math.round(X*ratio);canvas.height=Math.round(Y*ratio);
  if(gl)gl.setSize(canvas.width,canvas.height,false);
  if(board)frameBoard();draw()
 }
 function project(p){
  const scale=X/camera.width;
  return [X/2+(p.x-camera.x)*scale,Y/2+((p.y-camera.y)*Math.sin(theta)-(p.z-.79)*scaleY*Math.cos(theta))*scale]
 }
 function render(){
  const a=camera.width/2,b=a*Y/X;
  const {x,y}=camera;
  cam.left=-a;cam.right=a;cam.top=b;cam.bottom=-b;cam.updateProjectionMatrix();
  mesh.scale.y=scaleY;
  cam.position.set(x,Math.sin(theta)*320+.79*scaleY,y+Math.cos(theta)*320);
  cam.up.set(0,Math.cos(theta),-Math.sin(theta));cam.lookAt(x,.79*scaleY,y);
  gl.render(scene,cam);context.drawImage(gl.domElement,0,0,X,Y)
 }
 function draw(){
  if(!canvas.width)return;
  camera.width=clamp(camera.width,12,150);
  const bound=board?.49:.43;
  camera.x=clamp(camera.x,-W*bound,W*bound);
  camera.y=clamp(camera.y,-H*.43,H*.43);
  context.setTransform(canvas.width/X,0,0,canvas.height/Y,0,0);
  context.fillStyle='#edece3';context.fillRect(0,0,X,Y);
  canvas.dataset.rivers='';
  if(board?.town){
   if(gl&&!townError)try{
    if(!town)town=XuyongTown.make(T);
    const state=board.town(),f=town.render(context,gl,X,Y,{...state,flat,waterOn:blue&&accent});
    canvas.dataset.town=String(state.index+1);canvas.dataset.rivers=blue&&accent?'永宁河、南门河、东门河':'';
    if(f.moving)scheduleTown();
    report({engine:'three',flat,board:true,city:f});return
   }catch(e){console.warn('叙永城景不可用，保留区域地图和文献。',e);townError=true}
   closeTown();board.town=null;board.fallback();frameBoard()
  }
  if(shot&&cinema){
   for(const b of labels)b.hidden=true;
   const options={...shot,zoom,flat,blue,contour};
   let frame;
   try{frame=cinema.draw(context,gl,X,Y,options)}
   catch(e){console.warn('三维跟拍不可用，切换俯视。',e);gl=null;frame=cinema.draw(context,null,X,Y,options)}
   if(frame){
    overview();report({engine:gl?'three':'cpu',flat:frame.top,frame});return
   }
   shot=null
  }
  theta=flat||!gl?Math.PI/2:.76;
  if(gl)try{render()}catch{gl=null;theta=Math.PI/2}
  if(!gl){
   const u=X/camera.width;
   context.drawImage(tex,X/2-(W/2+camera.x)*u,Y/2-(H/2+camera.y)*u,W*u,H*u)
  }
  const scale=X/camera.width;
  const placeWater=blue&&accent?rivers(context,X,Y,camera,project):null;
  function waterLabels(obstacles){
   if(placeWater)canvas.dataset.rivers=placeWater(obstacles).join('、')
  }
  if(board){
   const blocks=board.draw(context,X,Y,(lon,lat)=>project(groundPin(lon,lat)));
   waterLabels(blocks);
   const km=[20,10,5,2,1].find(v=>v*scale<=Math.min(108,X*.2))||1;
   report({engine:gl?'three':'cpu',flat:!gl||flat,km,pixels:km*scale,width:camera.width,scaleY,board:true});return
  }
  const visible=labels.map(b=>{const k=b.dataset.loc,[x,y]=project(knots[k]);b.hidden=true;return {b,k,x,y,on:selected.includes(k)}})
   .filter(v=>v.x>2&&v.x<X-2&&v.y>3&&v.y<Y-3&&selected.length)
   .sort((u,v)=>Number(v.k===chosen)-Number(u.k===chosen)||Number(v.on)-Number(u.on)||u.y-v.y);
  const placed=[];
  for(const {b,k,x,y,on} of visible){
   if(!on&&X<490&&Math.abs(y-Y/2)>Y*.34)continue;
   const width=k.length===3?68:54;
   const dx=x>X/2?-1:1;
   const modes=[[dx,0],[-dx,0],[dx,-33],[-dx,33],[-dx,-35],[dx,36],[dx,-67],[-dx,67],[0,-58],[0,57]];
   let spot;
   for(const [side,up] of modes){
    const cx=x+side*(width/2+13),cy=y+up;
    if(cx-width/2<4||cx+width/2>X-4||cy<18||cy>Y-18)continue;
    if(placed.some(t=>Math.abs(t.cx-cx)<(width+t.width)*.5+4&&Math.abs(t.cy-cy)<32))continue;
    if(visible.some(p=>p!==null&&Math.abs(p.x-cx)<width/2+6&&Math.abs(p.y-cy)<19))continue;
    spot={cx,cy,width};break
   }
   if(!spot&&on)spot={cx:clamp(x,40,X-40),cy:clamp(y-26,18,Y-18),width};
   if(!spot)continue;
   placed.push(spot);b.hidden=false;b.dataset.on=String(on);b.disabled=!on;b.setAttribute('aria-pressed',String(k===chosen));b.style.left=spot.cx+'px';b.style.top=spot.cy+'px';
   context.beginPath();context.moveTo(x,y);context.lineTo(spot.cx,spot.cy);context.strokeStyle=on?'#85351e':'#525b51';context.lineWidth=1.5;context.stroke();
   if(on){context.beginPath();context.arc(x,y,10,0,Math.PI*2);context.fillStyle='#fff6dd80';context.fill()}
   context.beginPath();context.arc(x,y,on?5.5:3.6,0,Math.PI*2);context.fillStyle=on?'#a1371e':'#3d554e';context.fill();context.lineWidth=2;context.strokeStyle='#fffcf0';context.stroke()
  }
  overview();
  waterLabels(placed.map(p=>({l:p.cx-p.width/2,t:p.cy-18,w:p.width,h:36})));
  const km=camera.width<32?2:camera.width<70?5:10;
  report({engine:gl?'three':'cpu',flat:!gl||flat,km,pixels:km*scale,width:camera.width,scaleY});
 }
 function fit(all=false,one=false){
  const keys=one&&chosen?[chosen]:selected;
  if(all||!keys.length)return {x:-1.5,y:-.8,width:Math.max(64,65*X/Y*(flat||!gl?1:.74))};
  const points=keys.map(k=>knots[k]);
  const xs=points.map(v=>v.x),ys=points.map(v=>v.y);
  const span=Math.max(...xs)-Math.min(...xs);
  return {x:(Math.max(...xs)+Math.min(...xs))*.5,y:(Math.max(...ys)+Math.min(...ys))*.5+1.2,
   width:one?24:Math.max(keys.length>1?48:36,(span+10)*1.56,((Math.max(...ys)-Math.min(...ys))+18)*X/Y*(flat||!gl?1:.78))}
 }
 let raf=0;
 function cancel(){cancelAnimationFrame(raf);raf=0;target=null}
 function shift(to,instant=false){
  cancel();target=to;
  if(instant||matchMedia('(prefers-reduced-motion: reduce)').matches){camera=to;draw();return}
  const start={...camera},time=performance.now(),distance=Math.hypot(to.x-start.x,to.y-start.y);
  const ms=750+Math.min(1500,distance*27);
  // MapStage's numeric camera channels carry local kilometres and a 0..1 eased phase.
  const shots=[{t:0,center:[start.x,start.y],zoom:start.width,pitch:0},
               {t:1,move:1,center:[to.x,to.y],zoom:to.width,pitch:1}];
  function glide(now){
   const t=clamp((now-time)/ms,0,1),frame=MapStageCore.cameraAt(shots,t);
   camera={x:frame.center[0],y:frame.center[1],width:frame.zoom+Math.sin(Math.PI*frame.pitch)*Math.min(55,distance*.9)};
   draw();
   if(t<1)raf=requestAnimationFrame(glide);else cancel()
  }
  raf=requestAnimationFrame(glide)
 }
 function view(list,key,mode='stage',instant=false){
  if(shot||board)instant=true;
  closeTown();board=null;shot=null;insetKey='';zoom=1;canvas.style.cursor='grab';
  selected=list.slice();chosen=key||'';
  if(mode==='hold'){draw();return}shift(fit(mode==='all',mode==='one'),instant)
 }
 function follow(list,pose){
  if(!cinema||!pose||!list.includes(pose.anchor))return false;
  closeTown();board=null;
  if(!shot||shot.anchor!==pose.anchor||selected.join()!==list.join()||shot.near!==pose.near||shot.valley!==pose.valley||shot.director!==pose.director){
   cancel();drag=null;selected=list.slice();chosen='';canvas.style.cursor='default';insetKey='';zoom=1
  }
  shot=pose;draw();return !!shot
 }
 function mag(n){cancel();if(board?.town)town.mag(n);else if(shot)zoom=clamp(zoom*n,.48,1.3);else camera.width*=n;draw()}
 canvas.onpointerdown=e=>{if(shot||e.button!==0)return;cancel();canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,c:{...camera}}};
 canvas.onpointermove=e=>{
  if(!drag)return;
  if(board?.town){town.turn((drag.x-e.clientX)*.007,(e.clientY-drag.y)*.006);drag.x=e.clientX;drag.y=e.clientY;scheduleTown();return}
  camera.x=drag.c.x-(e.clientX-drag.x)*camera.width/X;
  camera.y=drag.c.y-(e.clientY-drag.y)*camera.width/X/Math.sin(theta);draw()
 };
 canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=()=>drag=null;
 canvas.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey)return;e.preventDefault();mag(e.deltaY>0?1.12:.89)},{passive:false});
 function layer(k,v){
  if(k==='contour'||k==='blue'){if(k==='blue')blue=v;else contour=v;insetKey='';paint()}
  if(k==='accent'){accent=v;insetKey=''}
  if(k==='flat'){flat=v;if(board)frameBoard()}
  if(k==='scale')scaleY=v;
  draw()
 }
 const observer=new ResizeObserver(()=>{if(host.clientWidth!==X||host.clientHeight!==Y)size()});
 observer.observe(host);size();return {view,situation,get canTown(){return !!(gl&&!townError&&window.XuyongTown&&window.TownDEM)},resetTown(){town?.reset();draw()},mag,layer,size,cancel,coords:loc,draw,follow,point:(u,v)=>shot&&cinema?.point(u,v),canFollow:!!cinema,grid:key=>CrossingFiles.grid(key,original.z,original.wet)}
}

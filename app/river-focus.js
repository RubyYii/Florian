// These are editorial framing offsets (km in a modern DEM), deliberately not historical points.
// They frame the surrounding valleys in four very different modern relief windows.
// Only the direction of the illustrative group is documentary. Never trace or export its movement.
async function riverFocus(T,renderer){
 const composition={
  '土城':[-1.2783,.4324,-1,.14], '太平':[.6809,-.2162,1,-.08],
  '茅台':[-.5735,-.7104,-1,-.19], '二郎':[1.5255,-2.8418,1,.20]
 };
 const windows={};
 await Promise.all(Object.entries(composition).map(async([key,frame])=>{
  const d=window.RiverWindows?.[key],loc=ChishuiGrid.loc[key],n=601,h=n>>1;
  if(d?.n!==n||d.step!==1/3600||Math.abs(d.west+h*d.step-loc[1])>d.step||Math.abs(d.north-h*d.step-loc[2])>d.step)throw Error('局部地形与地名不符');
  const raw=new Uint8Array(await new Response(new Blob([bytes(d.data)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  if(raw.length!==n*n*2+Math.ceil(n*n/8)||await digest(raw)!==d.sha)throw Error('局部地形文件校验失败');
  const z=new Int16Array(raw.buffer,0,n*n),mask=raw.subarray(2*n*n);
  for(let j=0;j<n;j++)for(let i=1,k=j*n+1;i<n;i++,k++)z[k]+=z[k-1];
  const dy=d.step*111.2,dx=dy*Math.cos(loc[2]*Math.PI/180);
  windows[key]={z,mask,n,dx,dy,w:dx*600,h:dy*600,frame}
 }));
 let current=null,scene,camera,company,terrain,texture,positions,light,finish,mode='',focusKey='';
 const swatch=document.createElement('canvas'),n=601;
 swatch.width=swatch.height=n;
 const brush=swatch.getContext('2d'),raster=brush.createImageData(n,n),pixels=raster.data;
 const wetMap=document.createElement('canvas');wetMap.width=wetMap.height=n;
 const wb=wetMap.getContext('2d'),water=wb.createImageData(n,n);
 let maskDirty=true;
 const flatMap=document.createElement("canvas");flatMap.width=flatMap.height=n;
 if(renderer){
  scene=new T.Scene();camera=new T.PerspectiveCamera(24,1,.0001,30);
  const geo=new T.PlaneGeometry(1,1,300,300);
  geo.rotateX(-Math.PI/2);positions=geo.getAttribute('position');
  texture=new T.CanvasTexture(swatch);texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4);

  terrain=new T.Mesh(geo,new T.MeshLambertMaterial({map:texture,side:T.DoubleSide}));
  finish=riverSurface(T,terrain.material,wetMap);
  terrain.receiveShadow=true;
  terrain.frustumCulled=false;scene.add(terrain);
  light=new T.DirectionalLight(0xffebce,2.75);
  renderer.shadowMap.enabled=true;light.castShadow=true;
  light.shadow.mapSize.set(1536,1536);
  Object.assign(light.shadow.camera,{left:-.081,right:.081,top:.081,bottom:-.081,near:.03,far:1});
  light.shadow.camera.updateProjectionMatrix();light.shadow.bias=-.000075;light.shadow.normalBias=.00004;
  const rim=new T.DirectionalLight(0xffedce,.65);rim.position.set(1,.5,-3);
  scene.add(new T.HemisphereLight(0xf0faff,0xb3a388,1.48),light,light.target,rim);
  company=crossingCompany(T,scene)
 }
 const forest=riverGrove(T,scene,ground);
 // The mesh and all feet use the same triangular surface. Units here are kilometres.
 function ground(x,y,source=current){
  const {z,dx,dy}=source;
  const u=150+x/(2*dx),v=150+y/(2*dy),i=Math.floor(u),j=Math.floor(v),k=2*(j*n+i);
  const a=u-i,b=v-j,p=z[k],q=z[k+2],r=z[k+n*2],s=z[k+n*2+2];
  return (a+b<=1?p+(q-p)*a+(r-p)*b:s+(r-s)*(1-a)+(q-s)*(1-b))*.001
 }
 // IF edits apply to a disposable copy. The view, original samples and export grids remain unchanged.
 const none=[];
 let applied=none,buildings=[],projectBack=null;
 function modify(data,edits){
  const lifts=edits.filter(a=>a.kind!=='house');
  if(!lifts.length)return data;
  const {dx,dy}=data,z=Float32Array.from(data.z);
  for(const v of lifts){
   const col=n/2-.5+v.x/dx,row=n/2-.5+v.z/dy;
   // Diagram scale, not a historical elevation or a hydrological model.
   const radius=.18;
   const x0=Math.max(0,Math.floor(col-radius/dx)),x1=Math.min(n-1,Math.ceil(col+radius/dx));
   const y0=Math.max(0,Math.floor(row-radius/dy)),y1=Math.min(n-1,Math.ceil(row+radius/dy));
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const d=((x-col)*dx)**2+((y-row)*dy)**2;
    if(d>=radius*radius)continue;
    const k=y*n+x,delta=(v.kind==='up'?1:-1)*3.5*(1-d/(radius*radius))**2;
    z[k]=Math.max(0,clamp(z[k]+delta,data.z[k]-7,data.z[k]+7))
   }
  }
  return {...data,z}
 }
 function houses(ops){
  if(!renderer)return;
  const places=ops.filter(a=>a.kind==='house');
  while(buildings.length<places.length){
   const pieces=[];
   function part(geometry,color,y,x=0,z=0){
    const shape=new T.Mesh(geometry,new T.MeshLambertMaterial({color}));
    shape.castShadow=true;shape.receiveShadow=true;
    shape.scale.setScalar(.052);scene.add(shape);pieces.push({shape,x:x*.052,y:y*.052,z:z*.052});return shape
   }
   part(new T.BoxGeometry(.106,.156,.106),0xffe7b2,.009);
   part(new T.ConeGeometry(.10,.072,4),0xb34629,.118).rotation.y=Math.PI/4;
   part(new T.BoxGeometry(.029,.048,.006),0x4c3831,.028,0,.054);
   for(const x of [-.064,.064])part(new T.BoxGeometry(.005,.022,.034),0x396064,.059,x);
   buildings.push(pieces)
  }
  buildings.forEach((pieces,k)=>{
   const spot=places[k],base=spot?ground(spot.x,spot.z):0;
   for(const p of pieces){
    p.shape.visible=!!spot;
    if(spot)p.shape.position.set(spot.x+p.x,base+p.y,spot.z+p.z)
   }
  })
 }
 // Project a chosen screen point onto the visible relief, never onto geographic coordinates.
 function point(u,v){
  if(!current||u<0||u>1||v<0||v>1||!Number.isFinite(u+v))return null;
  const inside=(x,z)=>Math.abs(x)<current.w*.5-.12&&Math.abs(z)<current.h*.5-.12;
  if(projectBack){
   const {cx,cz,width,aspect}=projectBack;
   const x=cx+(u-.5)*width,z=cz+(v-.5)*width/aspect;
   return inside(x,z)?{x,z}:null
  }
  if(!camera)return null;
  const a=camera.position,r=new T.Vector3(u*2-1,1-v*2,.5).unproject(camera).sub(a).normalize();
  let prev=null;
  for(let d=camera.near;d<16;d+=Math.min(.02,.00014+d*.003)) {
   const x=a.x+r.x*d,z=a.z+r.z*d;
   if(!inside(x,z))break
   if(a.y+r.y*d>ground(x,z)){prev=d;continue}
   if(prev===null)return null;
   let low=prev,high=d;
   for(let j=0;j<15;j++){
    const m=(low+high)/2;
    if(a.y+r.y*m>ground(a.x+r.x*m,a.z+r.z*m))low=m;else high=m
   }
   return {x:a.x+high*r.x,z:a.z+high*r.z}
  }
  return null
 }
 function orient(key,blue,lines,edits){
  const dirty=focusKey!==key||applied!==edits;
  if(dirty){
   focusKey=key;applied=edits;current=modify(windows[key],edits);
   houses(edits);mode=''
  }
  if(current!==windows[key])blue=false;
  const {z,dx,dy,w,h,mask}=current;
  if(dirty&&positions){
   for(let j=0,k=0;j<=300;j++)for(let i=0;i<=300;i++,k++)positions.setXYZ(k,(i/300-.5)*w,z[j*2*n+i*2]*.001,(j/300-.5)*h);
   positions.needsUpdate=true;terrain.geometry.computeVertexNormals()
  }
  const next=key+':'+blue+':'+lines;
  if(mode===next)return;mode=next;
  const colors=[[0,159,164,115],[305,157,163,118],[425,132,153,111],[545,124,152,116],[705,120,147,124],[870,159,161,133],[1140,200,183,146],[1500,227,207,168],[2300,242,219,193]];
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++){
   const a=z[k],west=z[i?k-1:k],north=z[j?k-n:k];
   const ax=(z[i<n-1?k+1:k]-west)/(dx*2000),az=(z[j<n-1?k+n:k]-north)/(dy*2000);
   const shade=(.75+ax*.78-az*.45)/Math.sqrt(1+2.65*(ax*ax+az*az));
   let occlusion=0;
   if(i>=24&&j<n-24){
    for(let d=2;d<=24;d*=2)occlusion=Math.max(occlusion,(z[k-d+n*d]-a)/(d*37)-.36)
   }
   // Short-range curvature in the measured DEM gives definition to ridges in close shots.
   const ridge=i>2&&i<n-3&&j>2&&j<n-3?Math.max(-.144,Math.min(.135,
    (4*a-z[k-3]-z[k+3]-z[k-3*n]-z[k+3*n])*.0022)):0;
   const contour=lines&&(Math.floor(a/200)!==Math.floor(west/200)||Math.floor(a/200)!==Math.floor(north/200));
   let q=1;while(q<colors.length-1&&a>colors[q][0])q++;
   const lo=colors[q-1],hi=colors[q],f=clamp((a-lo[0])/(hi[0]-lo[0]),0,1);
   const s=(.81+ridge+.32*clamp(shade,-.52,1.17)-Math.min(.15,occlusion*.24))*(contour?.63:1);
   const wet=blue&&((mask[k>>3]>>(k&7))&1);
   for(let l=0;l<3;l++)pixels[k*4+l]=(lo[l+1]+(hi[l+1]-lo[l+1])*f)*s;
   pixels[k*4+3]=255;water.data[k*4]=wet?255:0;water.data[k*4+3]=255
  }
  wb.putImageData(water,0,0);maskDirty=true;
  brush.putImageData(raster,0,0);if(texture){texture.needsUpdate=true;texture.offset.set(.5/n,.5/n);texture.repeat.set(600/n,600/n)}
  if(blue){
   const flat=brush.createImageData(n,n);
   for(let k=0;k<n*n;k++)if(water.data[k*4])flat.data.set([40,131,153,255],k*4);
   flatMap.getContext('2d').putImageData(flat,0,0)
  }
 }
 const clamp=(a,b,c)=>Math.min(c,Math.max(b,a));
 function draw(ctx,gl,X,Y,{anchor:key,t,dir,near,zoom,flat,blue,contour,env,director,valley}){
  if(!windows[key]||composition[key][2]!==dir)return null;
  const edits=env?.edits||none;
  orient(key,blue,contour,edits);
  if(env?.grove)forest.pick(current,key);
  const [ox,oz,,turn]=current.frame;
  // A short, straight animation inside the local symbol. No line between places or chapters.
  const at={x:ox+dir*(t-.5)*riverWalkKm,z:oz};
  const aspect=X/Y,ratio=Math.min(1,aspect*1.11);
  const lens=MapStageCore.cameraAt([
   {t:0,center:[0,0],zoom:5.78,pitch:.67,bearing:dir*.54+turn},
   {t:.48,move:.48,center:[0,0],zoom:4.46,pitch:.39,bearing:dir*.38+turn},
   {t:1,move:.52,center:[0,0],zoom:5.70,pitch:.61,bearing:-dir*.36+turn}
  ],t);
  const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
  // The dolly changes field width logarithmically. Body size never depends on the lens.
  const blend=near?1:director?smooth((t-.13)/.33)*smooth((.89-t)/.29):0;
  const establish=valley?1:director?1-smooth(t/.245)*smooth((1-t)/.225):0;
  let width=clamp(.161*lens.zoom/4.46*zoom*Math.exp(-1.47*blend+2.78*establish),.024,6.7)*Math.max(.83,ratio);
  const yaw=lens.bearing*(1-blend)+(dir*(.63+.19*Math.cos(3.14*t))+turn)*blend;
  const theta=(.252+.19*lens.pitch)*(1-blend)+(.095+.031*Math.cos(6.283*t))*blend+.16*establish;
  const cx=at.x+dir*Math.min(.009,width*.033),cz=at.z;
  const cy=ground(cx,cz)+.00105+.020*establish;
  const top=flat||!gl;
  let compass=0,heading=0;projectBack=top?{cx,cz,width,aspect}:null;
  if(!top){
   const dist=width/((.76+blend*.13)*Math.min(1,aspect));
   camera.fov=Math.atan(width/(2*aspect*dist))*360/Math.PI;
   camera.aspect=aspect;camera.near=clamp(dist*.005,.00008,.035);camera.updateProjectionMatrix();
   camera.position.set(cx+dist*Math.cos(theta)*Math.sin(yaw),cy+dist*Math.sin(theta),cz+dist*Math.cos(theta)*Math.cos(yaw));
   // Keep the lens outside the surface during an edit or a low-angle pass.
   let lift=0;
   for(let j=1;j<=36;j++){
    const q=j/36,x=cx+(camera.position.x-cx)*q,z=cz+(camera.position.z-cz)*q;
    if(Math.abs(x)>=current.w*.49||Math.abs(z)>=current.h*.49)break;
    lift=Math.max(lift,(ground(x,z)+.00032+.00096*q-cy)/q-(camera.position.y-cy))
   }
   camera.position.y+=lift;
   width*=camera.position.distanceTo(new T.Vector3(cx,cy,cz))/dist;
   camera.lookAt(cx,cy,cz);
   forest.update(current,!!env?.grove,dist);
   finish(current,cx,cz,t,maskDirty);maskDirty=false;
   const sky=ctx.createLinearGradient(0,0,0,Y*.37);
   sky.addColorStop(0,'#9abdc9');sky.addColorStop(.63,'#f7e8cf');sky.addColorStop(1,'#ffe1b9');
   ctx.fillStyle=sky;ctx.fillRect(0,0,X,Y);
   light.position.set(at.x-.18,cy+.21,at.z+.14);light.target.position.set(at.x,cy,at.z);
   company.update(t,dir,at,ground);
   gl.render(scene,camera);ctx.drawImage(gl.domElement,0,0,X,Y);
   // Use the final elevation, including any lift needed to clear a foreground ridge.
   const rise=(camera.position.y-cy)/camera.position.distanceTo(new T.Vector3(cx,cy,cz));
   compass=Math.atan2(Math.sin(yaw),Math.cos(yaw)*rise)*180/Math.PI;
   heading=Math.atan2(Math.sin(yaw)*rise,Math.cos(yaw))
  }else{
   const scale=X/width,dx=X/2-cx*scale,dy=Y/2-cz*scale;
   ctx.drawImage(swatch,dx-current.w*scale*.5,dy-current.h*scale*.5,current.w*scale,current.h*scale);
   if(blue&&current===windows[key])ctx.drawImage(flatMap,dx-current.w*scale*.5,dy-current.h*scale*.5,current.w*scale,current.h*scale);
   if(env?.grove)forest.plan(ctx,scale,dx,dy);
   crossingPlan(ctx,dx+at.x*scale,dy+at.z*scale,scale,dir,t);
   for(const item of edits)if(item.kind==='house'){
    const x=dx+item.x*scale,y=dy+item.z*scale,r=Math.max(1,.003*scale);
    ctx.save();ctx.fillStyle='#fff0bc';ctx.fillRect(x-r,y-r,r*2,2*r);
    ctx.strokeStyle='#77391e';ctx.strokeRect(x-r,y-r,2*r,2*r);
    ctx.fillStyle='#a5442b';ctx.beginPath();ctx.moveTo(x-1.25*r,y);ctx.lineTo(x,y-1.28*r);ctx.lineTo(x+1.25*r,y);ctx.fill();ctx.restore()
   }
  }
  if(env?.sky)RiverWeather.tint(ctx,X,Y,t,env.sky);
  if(width>.26){
   // Graphic leader in screen space, deliberately separate from the physical figures.
   ctx.save();ctx.globalAlpha=smooth((width-.26)/.23);
   ctx.translate(X*.5,Y*.47);ctx.scale(Math.min(X/785,Y/455),Math.min(X/785,Y/455));
   ctx.strokeStyle='#fff9e0';ctx.lineWidth=4;ctx.lineJoin='round';ctx.fillStyle='#9f4026';
   ctx.save();ctx.translate(0,-24);ctx.rotate(heading);ctx.translate(0,24);
   ctx.beginPath();ctx.moveTo(-40*dir,-27);ctx.lineTo(19*dir,-27);ctx.lineTo(14*dir,-36);ctx.lineTo(42*dir,-24);ctx.lineTo(14*dir,-12);ctx.lineTo(19*dir,-21);ctx.lineTo(-40*dir,-21);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore();
   ctx.font='bold 14px "Microsoft YaHei",sans-serif';ctx.textAlign='center';
   ctx.strokeText('队伍方向示意',0,-57);ctx.fillText('队伍方向示意',0,-57);ctx.restore()
  }
  return {key,compass,width,top,count:company?.count||230}
 }
 return {draw,point}
}

// Relief shading uses measurements only for shape, slope and the modern surface-water mask.
// Paper grain, light falloff and water highlights are graphic treatments, not land cover.
function riverSurface(T,material,mask){
 const size=256,c=document.createElement('canvas');
 c.width=c.height=size;
 const brush=c.getContext('2d'),image=brush.createImageData(size,size);
 let seed=17;
 function random(){seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
 const field=new Float32Array(size*size);
 for(let n=4;n<=256;n*=2){
  const cells=Float32Array.from({length:n*n},()=>random()-.5),amp=150*(4/n)**.39;
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
   const x=i*n/size,y=j*n/size,a=x|0,b=y|0;
   const dx=x-a,dy=y-b,u=dx*dx*(3-2*dx),v=dy*dy*(3-2*dy);
   const k=b*n,l=(b+1)%n*n,r=(a+1)%n;
   field[j*size+i]+=amp*((1-v)*((1-u)*cells[k+a]+u*cells[k+r])+v*((1-u)*cells[l+a]+u*cells[l+r]))
  }
 }
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const k=j*size+i;
  image.data.set([clamp(128+field[k]),clamp(128+3*(field[k]-field[((j+1)%size)*size+(i+1)%size])),Math.floor(random()*256),255],4*k)
 }
 function clamp(v){return Math.max(0,Math.min(255,v))}
 brush.putImageData(image,0,0);
 const grain=new T.CanvasTexture(c),wet=new T.CanvasTexture(mask);
 const dx={value:16},dz={value:18},clock={value:0},cx={value:0},cz={value:0};
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{grain:{value:grain},wet:{value:wet},xd:dx,zd:dz,clock,cx,cz});
  shader.vertexShader='varying vec3 relief;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrelief=position;');
  shader.fragmentShader=`
   uniform sampler2D grain;
   uniform sampler2D wet;
   uniform float xd,zd,clock,cx,cz;
   varying vec3 relief;
   vec3 sampleGrain(vec2 p){
    return textureGrad(grain,fract(p),dFdx(p),dFdy(p)).rgb;
   }
  `+shader.fragmentShader.replace('#include <dithering_fragment>',`
   #include <dithering_fragment>
   vec2 uvWorld=relief.xz;
   vec2 sheet=vec2(relief.x/xd,-relief.z/zd);
   vec2 loc=sheet*(600./601.)+.5;
   vec3 nm=normalize(cross(dFdx(relief),dFdy(relief)));
   float rugged=1.-abs(nm.y);
   vec3 fibres=sampleGrain(uvWorld*vec2(.64,.85));
   vec3 detail=sampleGrain(uvWorld*vec2(2.25,3.25)+fibres.rr*.044);
   vec3 hand=sampleGrain(vec2(relief.x+relief.z*.47,relief.y*3.8+relief.z*.39)*1.28);
   float rough=(fibres.r-.5)*.125+(detail.r-.5)*.165+(hand.g-.5)*(.12+rugged*.62);
   vec3 ink=sampleGrain(uvWorld*vec2(18.1,29.2)+detail.rr*.16);
   vec3 tooth=sampleGrain(uvWorld*vec2(89.,121.)+ink.rr*.056);
   rough+=(ink.r-.5)*.139+(ink.g-.5)*.118+(tooth.r-.5)*.101+(tooth.b-.5)*.076;
   float elev=relief.y*34.+.23*fibres.r;
   float brush=sin(elev*6.28318)*.022*(1.-smoothstep(.1,.6,fwidth(elev)));
   vec3 rgb=gl_FragColor.rgb;
   rgb+=vec3(.9,1.,.86)*(rough+brush*rugged);
   rgb=mix(rgb,vec3(.72,.67,.53)*(dot(rgb,vec3(.33))+.37),smoothstep(.11,.48,rugged)*.45);
   // World-locked, multiscale pigment and stippling. This is a hillshade, not vegetation data.
   vec3 wash=sampleGrain(uvWorld*vec2(4.2,7.1)+ink.rr*.045);
   vec3 fleck=sampleGrain(uvWorld*vec2(46.,83.)+tooth.rg*.008);
   float tone=smoothstep(.30,.73,.46*wash.r+.22*detail.r+.22*ink.r+.10*fleck.r);
   rgb*=mix(vec3(.60,.78,.74),vec3(1.13,1.025,.94),tone);
   rgb-=vec3(.22,.23,.16)*smoothstep(.55,.92,fleck.b)*smoothstep(.24,.64,tooth.r);
   rgb+=vec3(.15,.11,.07)*smoothstep(.4,.86,fleck.g);
   float w=texture2D(wet,loc).r;
   float coast=1.-smoothstep(.04,.45,abs(w-.5));
   rgb=mix(rgb,vec3(.94,.83,.61),.65*coast);
   float parallax=clock*.045;
   vec3 waterRipple=sampleGrain(uvWorld*vec2(5.5,23.4)+vec2(parallax,0.));
   float shine=smoothstep(.56,.85,waterRipple.g+detail.r*.14+(sampleGrain(uvWorld*vec2(37.,96.)-vec2(parallax,.0)).g-.5)*.41);
   vec3 waterColor=mix(vec3(.059,.27,.32),vec3(.35,.62,.63),.12+.45*wash.r+coast*.48);
   waterColor+=vec3(.085,.117,.103)*shine+.068*(waterRipple.r-.55)+coast*.24*(ink.r-.5);
   rgb=mix(rgb,waterColor,smoothstep(.47,.54,w));
   float rim=smoothstep(.39,.495,max(abs(sheet.x),abs(sheet.y)));
   float distance2d=length(uvWorld-vec2(cx,cz));
   float farSide=.68*smoothstep(.41,4.9,distance2d)+.32*smoothstep(.065,.51,distance2d);
   float high=smoothstep(.24,1.4,relief.y);
   rgb=mix(rgb,vec3(.54,.695,.74),farSide*(.4+.19*high));
   rgb=mix(rgb,vec3(.98,.934,.847),rim);
   gl_FragColor.rgb=rgb;
  `)
 };
 return function update(windowData,x,z,phase,dirty){
  dx.value=windowData.w;dz.value=windowData.h;cx.value=x;cz.value=z;
  clock.value=phase;if(dirty)wet.needsUpdate=true
 }
}

// Optional scenic sketch only, explicitly enabled by the user under IF.
// Instanced shapes are deterministic and have no historical or spatial export.
function riverGrove(T,scene,ground){
 let members=[],key=null,items=[],seed=0;
 const fog={value:5};
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function trees(){
  const g=new T.ConeGeometry(.5,1,10);
  const broad=new T.IcosahedronGeometry(.51,1);
  const wood=new T.CylinderGeometry(.29,.49,1,5);
  const m=new T.Matrix4();
  function batch(geometry,max,shadow){
   const mat=new T.MeshLambertMaterial({flatShading:true});
   mat.onBeforeCompile=shader=>{
    shader.uniforms.groveFocus=fog;
    shader.vertexShader='varying float grovez;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\ngrovez=-mvPosition.z;');
    shader.fragmentShader='uniform float groveFocus;varying float grovez;\n'+shader.fragmentShader.replace('#include <dithering_fragment>','gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.662,.754,.73),smoothstep(.028,.24,grovez-groveFocus)*.76);')
   };
   const p=new T.InstancedMesh(geometry,mat,max);p.frustumCulled=false;p.castShadow=shadow;p.receiveShadow=true;scene.add(p);members.push(p);
   return (x,y,z,w,h,angle,c)=>{
    if(p.count>=max)return;
    const a=w*Math.cos(angle),b=w*Math.sin(angle);
    m.set(a,0,b,x,0,h,0,y,-b,0,a,z,0,0,0,1);
    p.setMatrixAt(p.count,m);p.setColorAt(p.count++,c)
   }
  }
  return [batch(wood,4500,false),batch(g,10500,true),batch(broad,8000,true),batch(broad,2000,false)]
 }
 let batches;
 function update(data,on,distance){
  if(!on){for(const p of members)p.visible=false;return}
  fog.value=distance;
  if(!batches)batches=trees();
  for(const p of members)p.visible=true;
  if(key===data)return;
  key=data;
  for(const p of members)p.count=0;
  const [trunk,pine,crown,stone]=batches;
  for(const {x,z,s,type,q} of items){
   const y=ground(x,z),a=q*6.28;
   if(type===0){
    stone(x,y,z,s,s*.56,a,new T.Color(q>.55?'#a79876':'#8e8e72'));continue
   }
   trunk(x,y+s*.24,z,s*.065,s*.84,a,new T.Color('#513728'));
   if(type===1){
    const c=new T.Color(q<.29?'#1c4e3c':q<.68?'#2d5946':'#385f3e');
    pine(x,y+s*.47,z,s*.52,s*.66,a,c);
    pine(x,y+s*.66,z,s*.43,s*.55,a+.35,c.multiplyScalar(1.23));
    pine(x,y+s*.83,z,s*.31,s*.465,a,c.multiplyScalar(1.26))
   }else{
    const c=new T.Color(q<.36?'#5f753b':q<.75?'#3e633a':q<.92?'#92a050':'#bf7d39');
    crown(x,y+s*.53,z,s*.77,s*.66,a,c);
    crown(x+.2*s,y+.67*s,z-.13*s,s*.61,s*.63,a+.9,c.multiplyScalar(1.23));
    crown(x-.17*s,y+.81*s,z+.065*s,s*.61,s*.6,a+.3,c.multiplyScalar(1.14))
   }
  }
  for(const p of members){
   p.instanceMatrix.needsUpdate=true;if(p.instanceColor)p.instanceColor.needsUpdate=true
  }
 }
 let anchor='';
 function pick(data,name){
  if(name===anchor)return;
  anchor=name;key=null;seed=8227+name.charCodeAt(0);items=[];
  const {dx,dy,n,mask,frame:[ox,oz]}=data;
  for(let cluster=0;cluster<245;cluster++){
   const x0=ox+(rand()-.5)*.48,z0=oz+.095-rand()*.405;
   const type=rand()<.48?1:2,count=7+rand()*19;
   for(let k=0;k<count;k++){
    const a=rand()*6.283,d=Math.sqrt(rand())*.025,x=x0+d*Math.cos(a),z=z0+d*Math.sin(a);
    if(Math.abs(z-oz)<.010||Math.abs(z)>data.h*.44)continue;
    const j=Math.round(z/dy+300)*n+Math.round(x/dx+300);
    if((mask[j>>3]>>(j&7))&1)continue;
    const q=rand(),boulder=rand()<.16;
    // Preserve a clear view between the lens and the group at all three distances.
    const h=.006+rand()*.011;
    if(z>oz){
     if(boulder&&z-oz<.024)items.push({x,z,s:h*.043,q,type:0});
     continue
    }
    const height=h*(type===1?1:.76)*(boulder?.11:1)*Math.min(1,(oz-z-.004)*86);
    items.push({x,z,s:height,q,type:boulder?0:type})
   }
  }
 }
 function plan(ctx,k,x0,y0){
  ctx.save();
  for(const b of items){
   if(!b.type)continue;
   const x=x0+b.x*k,y=y0+b.z*k;
   ctx.beginPath();ctx.arc(x,y,Math.max(1,k*b.s*.37),0,Math.PI*2);ctx.fillStyle=b.type===1?'#204937ad':'#687943ba';ctx.fill()
  }
  ctx.restore()
 }
 return {pick,update,plan}
}

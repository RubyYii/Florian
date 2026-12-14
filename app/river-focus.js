// These are editorial framing offsets (km in a modern DEM), deliberately not historical points.
// They frame the surrounding valleys in four very different modern relief windows.
// Only the direction of the unscaled symbol is documentary. Never trace or export its movement.
async function riverFocus(T,renderer){
 const composition={
  '土城':[-.7,1.06,-1,.14], '太平':[0,0,1,-.08],
  '茅台':[-.3,-.83,-1,-.19], '二郎':[1,-3.05,1,.20]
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
 let current=null,scene,camera,company,terrain,texture,positions,light,mode='',focusKey='';
 const swatch=document.createElement('canvas'),n=601;
 swatch.width=swatch.height=n;
 const brush=swatch.getContext('2d'),raster=brush.createImageData(n,n),pixels=raster.data;
 if(renderer){
  scene=new T.Scene();camera=new T.PerspectiveCamera(24,1,.08,55);
  const geo=new T.PlaneGeometry(1,1,300,300);
  geo.rotateX(-Math.PI/2);positions=geo.getAttribute('position');
  texture=new T.CanvasTexture(swatch);texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4);
  terrain=new T.Mesh(geo,new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}));
  terrain.frustumCulled=false;scene.add(terrain);
  light=new T.DirectionalLight(0xffedca,2.58);light.position.set(-4,7,3);
  scene.add(new T.HemisphereLight(0xfffcf6,0xc5b69d,1.7),light);
  company=crossingCompany(T,scene)
 }
 // The mesh and all feet use the same triangular surface. Units here are kilometres.
 function ground(x,y){
  const {z,dx,dy}=current;
  const u=150+x/(2*dx),v=150+y/(2*dy),i=Math.floor(u),j=Math.floor(v),k=2*(j*n+i);
  const a=u-i,b=v-j,p=z[k],q=z[k+2],r=z[k+n*2],s=z[k+n*2+2];
  return (a+b<=1?p+(q-p)*a+(r-p)*b:s+(r-s)*(1-a)+(q-s)*(1-b))*.001
 }
 function orient(key,blue,lines){
  const dirty=focusKey!==key;focusKey=key;
  current=windows[key];
  const {z,dx,dy,w,h,mask}=current;
  if(dirty&&positions){
   for(let j=0,k=0;j<=300;j++)for(let i=0;i<=300;i++,k++)positions.setXYZ(k,(i/300-.5)*w,z[j*2*n+i*2]*.001,(j/300-.5)*h);
   positions.needsUpdate=true
  }
  const next=key+':'+blue+':'+lines;
  if(mode===next)return;mode=next;
  const colors=[[180,122,160,140],[370,161,186,148],[480,176,193,149],[630,204,204,158],[795,221,204,158],[1000,217,190,151],[1500,237,222,197]];
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++){
   const a=z[k],west=z[i?k-1:k],north=z[j?k-n:k];
   const ax=(z[i<n-1?k+1:k]-west)/(dx*2000),az=(z[j<n-1?k+n:k]-north)/(dy*2000);
   const shade=(.85+ax*1.04+az*.95)/Math.sqrt(1+3*(ax*ax+az*az));
   // Short-range curvature in the measured DEM gives definition to ridges in close shots.
   const ridge=i>2&&i<n-3&&j>2&&j<n-3?Math.max(-.105,Math.min(.105,
    (4*a-z[k-3]-z[k+3]-z[k-3*n]-z[k+3*n])*.0018)):0;
   const contour=lines&&(Math.floor(a/200)!==Math.floor(west/200)||Math.floor(a/200)!==Math.floor(north/200));
   let q=1;while(q<colors.length-1&&a>colors[q][0])q++;
   const lo=colors[q-1],hi=colors[q],f=(a-lo[0])/(hi[0]-lo[0]);
   const s=(.59+ridge+.49*Math.max(-.39,Math.min(1.12,shade)))*(contour?.68:1);
   const wet=blue&&((mask[k>>3]>>(k&7))&1);
   for(let l=0;l<3;l++)pixels[k*4+l]=wet?[40,131,153][l]:(lo[l+1]+(hi[l+1]-lo[l+1])*f)*s;
   pixels[k*4+3]=255
  }
  brush.putImageData(raster,0,0);if(texture)texture.needsUpdate=true
 }
 const clamp=(a,b,c)=>Math.min(c,Math.max(b,a));
 function draw(ctx,gl,X,Y,{anchor:key,t,dir,near,zoom,flat,blue,contour}){
  if(!windows[key]||composition[key][2]!==dir)return null;
  orient(key,blue,contour);
  const [ox,oz,,turn]=current.frame;
  // A short, straight animation inside the local symbol. No line between places or chapters.
  const at={x:ox+dir*(t-.5)*2.22,z:oz};
  const aspect=X/Y,ratio=Math.min(1,aspect*1.11);
  const lens=MapStageCore.cameraAt([
   {t:0,center:[0,0],zoom:6.12,pitch:.75,bearing:dir*.44+turn},
   {t:.48,move:.48,center:[0,0],zoom:4.60,pitch:.54,bearing:dir*.14+turn},
   {t:1,move:.52,center:[0,0],zoom:5.70,pitch:.71,bearing:-dir*.42+turn}
  ],t);
  const width=clamp(lens.zoom*zoom*(near?.49:1),1.76,6.7)*ratio;
  const yaw=lens.bearing,theta=lens.pitch-(near?.042:0);
  const cx=at.x+dir*width*.037,cz=at.z;
  let base=0;
  for(let j=-2;j<=2;j++)for(let i=-9;i<=9;i++)base+=ground(cx+i*width*.028,cz+j*.066);
  const cy=base/95+.06;
  const top=flat||!gl;
  let compass=0;
  if(!top){
   const dist=width/(.47*Math.min(1,aspect));
   camera.fov=Math.atan(width/(2*aspect*dist))*360/Math.PI;
   camera.aspect=aspect;camera.updateProjectionMatrix();
   camera.position.set(cx+dist*Math.cos(theta)*Math.sin(yaw),cy+dist*Math.sin(theta),cz+dist*Math.cos(theta)*Math.cos(yaw));
   camera.lookAt(cx,cy,cz);
   company.update(t,dir,at,ground);
   gl.render(scene,camera);ctx.drawImage(gl.domElement,0,0,X,Y);
   compass=Math.atan2(Math.sin(yaw),Math.cos(yaw)*Math.sin(theta))*180/Math.PI
  }else{
   const scale=X/width,dx=X/2-cx*scale,dy=Y/2-cz*scale;
   ctx.drawImage(swatch,dx-current.w*scale*.5,dy-current.h*scale*.5,current.w*scale,current.h*scale);
   crossingPlan(ctx,dx+at.x*scale,dy+at.z*scale,scale,dir,t)
  }
  return {key,compass,width,top,count:company?.count||230}
 }
 return {draw}
}

'use strict';
// Background only. The replay's points, projection, chronology and evidence stay in map.js.
const SommeRelief=(()=>{
 const surface=$('relief-surface'),ui=$('relief-tools'),key=$('relief-key');
 const empty={paint(){},annotate(){},info(){}};
 if(film)return empty;
 const data=typeof SommeElevation==='undefined'?null:SommeElevation;
 const ramp=[[0,'#75ac84'],[35,'#90bd8a'],[60,'#b0cc92'],[82,'#d3d7a2'],
             [99,'#ece1b9'],[120,'#e8c99c'],[146,'#d4a37a'],[175,'#bd8e66'],[245,'#986c50']];
 const gradient=(lo,hi)=>'linear-gradient(to right,'+ramp.filter(([h])=>h>=lo&&h<=hi)
    .map(([h,c])=>c+' '+100*(h-lo)/(hi-lo)+'%').join(',')+')';
 const state={color:true,lines:false};
 const raw=decode(data);
 ui.hidden=false;
 if(!raw){
  ui.textContent='高程数据缺失或不完整 · 地形留空';
  return empty;
 }
 const {width:w,height:h,left,top,step:stride,nodata}=data;
 let raster,contours,last='';
 key.querySelector('i').style.background=gradient(0,245);
 $('layers').querySelector('button').insertAdjacentHTML('beforebegin',
   '<label><input type="checkbox" data-relief="color" checked>现代地形设色</label>'+
   '<label><input type="checkbox" data-relief="lines">等高线 · 20 米</label>');
 for(const el of $$('[data-relief]'))el.addEventListener('change',()=>{
  state[el.dataset.relief]=el.checked;
  for(const other of $$('[data-relief]'))other.checked=state[other.dataset.relief];
  draw();
 });
 function decode(d){
  if(!d||!d.width||!d.height||!d.step)return null;
  try{
   const s=atob(d.samples);
   if(s.length!==d.width*d.height)return null;
   const values=new Uint8Array(s.length);
   for(let i=0;i<s.length;i++)values[i]=s.charCodeAt(i);
   return values;
  }catch{return null}
 }
 function makeRaster(){
  const tile=document.createElement('canvas');
  tile.width=w;tile.height=h;
  const ctx=tile.getContext('2d'),image=ctx.createImageData(w,h);
  const colors=ramp.map(([level,hex])=>[level,hex.slice(1).match(/../g).map(s=>parseInt(s,16))]);
  const palette=Array.from({length:256},(_,n)=>{
   if(n===nodata)return [0,0,0,0];
   const hi=colors.findIndex(([e])=>e>=n);
   if(hi<1)return [...colors[hi<0?colors.length-1:0][1],255];
   const [a,p]=colors[hi-1],[b,q]=colors[hi];
   return [...p.map((v,k)=>v+(q[k]-v)*(n-a)/(b-a)),255];
  });
  for(let i=0;i<raw.length;i++)image.data.set(palette[raw[i]],i*4);
  ctx.putImageData(image,0,0);
  return tile;
 }
 // Marching squares in sample coordinates. Keep a gap around every no-data cell.
 // Intersections use the same interpolated grid as the color layer. Resolve saddles
 // with the bilinear determinant instead of joining unrelated ridges.
 function isolines(){
  const chunks=new Map();
  function chunk(x,y){
   const col=x>>6,row=y>>6,key=col+row*1024;
   if(!chunks.has(key))chunks.set(key,{x:col*64,y:row*64,regular:new Path2D(),index:new Path2D(),labels:[]});
   return chunks.get(key);
  }
  for(let y=0;y<h-1;y++)for(let x=0,i=y*w;x<w-1;x++,i++){
   const a=raw[i],b=raw[i+1],c=raw[i+w+1],d=raw[i+w];
   const high=Math.max(a,b,c,d);
   if(high===nodata)continue;
   for(let m=20*Math.ceil(Math.min(a,b,c,d)/20);m<high;m+=20){
    const pts=[];
    if((a>m)!==(b>m))pts.push([x+(m-a)/(b-a),y]);
    if((b>m)!==(c>m))pts.push([x+1,y+(m-b)/(c-b)]);
    if((c>m)!==(d>m))pts.push([x+(m-d)/(c-d),y+1]);
    if((d>m)!==(a>m))pts.push([x,y+(m-a)/(d-a)]);
    if(pts.length===4&&(a-m)*(c-m)<(b-m)*(d-m))pts.push(pts.shift());
    const {regular,index,labels}=chunk(x,y),path=m%100?regular:index;
    for(let j=0;j<pts.length;j+=2){
     const [u,v]=pts[j],[r,s]=pts[j+1];
     if(u===r&&v===s)continue;
     path.moveTo(u,v);path.lineTo(r,s);
     if((x+y*7)%9===0)labels.push([u,v,m]);
    }
   }
  }
  return Array.from(chunks.values());
 }
 let inView=[];
 function paint(){
  if(!W||!H)return;
  const ratio=Math.min(2,devicePixelRatio||1);
  const stamp=[W,H,cx,cy,scale,ratio,state.color,state.lines].join('/');
  if(stamp===last)return;
  last=stamp;
  surface.hidden=!state.color&&!state.lines;
  document.body.classList.toggle('show-height',state.color);
  key.classList.toggle('muted',!state.color);
  if(surface.hidden)return;
  if(surface.width!==Math.round(W*ratio))surface.width=Math.round(W*ratio);
  if(surface.height!==Math.round(H*ratio))surface.height=Math.round(H*ratio);
  const ctx=surface.getContext('2d'),[x,y]=proj([left,top]),pitch=scale*stride;
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,W,H);
  if(state.color){
   raster??=makeRaster();
   // The centre, not the corner, of pixel (0,0) maps to the first sample.
   ctx.drawImage(raster,x-pitch*.5,y-pitch*.5,w*pitch,h*pitch);
  }
  if(!state.lines)return;
  contours??=isolines();
  inView=contours.filter(c=>x+c.x*pitch<W+2&&x+(c.x+64)*pitch>-2&&y+c.y*pitch<H+2&&y+(c.y+64)*pitch>-2);
  ctx.save();
  ctx.translate(x,y);ctx.scale(pitch,pitch);
  ctx.lineCap='round';
  ctx.strokeStyle=state.color?'rgba(87,64,38,.42)':'rgba(118,81,41,.62)';
  ctx.lineWidth=(scale<.5 ? .65 : .95)/pitch;
  for(const c of inView)ctx.stroke(c.regular);
  ctx.strokeStyle=scale<.5?'rgba(91,61,32,.62)':'rgba(92,62,33,.76)';
  ctx.lineWidth=(scale<.5 ? .9 : 1.35)/pitch;
  for(const c of inView)ctx.stroke(c.index);
  ctx.restore();
 }
 // Only labels need reconsideration when a new record is shown on a fixed map.
 function annotate(fs,overlap){
  const target=$('height-labels');
  if(!state.lines||scale<.62){target.replaceChildren();return}
  const [x,y]=proj([left,top]),pitch=scale*stride;
  const reserved=overlap.concat($$('#hex-grid text').map(t=>[+t.getAttribute('x')-16,+t.getAttribute('y')-11,32,14]));
  const segments=[];
  for(const f of fs){
   if(!shapes.includes(f.mode))continue;
   for(const seg of f.coords)for(let i=1;i<seg.length;i++){
    const [a,b]=proj(seg[i-1]),[c,d]=proj(seg[i]);
    segments.push([a,b,c-a,d-b]);
   }
  }
  let html='';
  for(const chunk of inView)for(const [u,v,m] of chunk.labels){
   const px=x+u*pitch,py=y+v*pitch;
   if(px<22||py<(pins?92:52)||px>W-22||py>H-50)continue;
   if(reserved.some(([l,t,w,h])=>l<px+16&&l+w>px-16&&t<py+10&&t+h>py-10))continue;
   if(segments.some(([a,b,dx,dy])=>{
    const t=minmax(((px-a)*dx+(py-b)*dy)/(dx*dx+dy*dy||1),0,1);
    return (px-a-t*dx)**2+(py-b-t*dy)**2<20**2;
   }))continue;
   html+='<text x="'+px+'" y="'+py+'">'+m+'</text>';
   reserved.push([px-144,py-94,288,188]);
  }
  target.innerHTML=html;
 }
 function info(){
  const alti=href('https://www.data.gouv.fr/datasets/bd-alti-r-1','IGN · BD ALTI®'),
        towns=href('https://geo.api.gouv.fr/decoupage-administratif/communes','法国市镇坐标');
  modal('现代地形与等高线',
   '<div class="height-scale" style="background:'+gradient(0,245)+'"></div>'+
   '<div class="height-ticks"><span>0 m</span><span>60</span><span>120</span><span>180</span><span>245 m</span></div>'+
   '<p>绿色为低地，浅黄过渡到棕色高地。等高距 20 米，每 100 米加粗。放大后显示部分高程标数，单位为米。底色、等高线均可单独关闭。范围外或缺值处显示纸色。</p>'+
   '<h3>地面高程仅供对照</h3><p>'+alti+'，法国国家地理与森林信息研究所，2020、2021 年版。原网格 25 米，采用 IGN69 高程基准，分块平均并平滑，图上采样间距约 148 米。色带和等高线来自同一份离线网格。'+
   '现代地貌不代表 1916 年的逐处地形，不能据此判读当年壕沟、工事或单个部队的海拔。</p>'+
   '<h3>与历史底图对齐</h3><p>以原图地名和'+towns+'中的市政厅位置做近似配准。'+data.used+' 个参照点逐一留出复核，平面位置差的均方根约 '+data.rms+' 米，最大约 '+data.maximum+' 米。初配偏差超过一公里的'+esc(data.excluded.join('、'))+'未参与最终拟合。图外缘误差可能更大，河线与谷底可能错开。</p>'+
   '<p class="tn">地形不参与兵力或战线推算。数据依据法国开放许可 2.0 使用，来源和处理见项目 THIRD_PARTY.md。</p>');
 }
 return {paint,annotate,info};
})();

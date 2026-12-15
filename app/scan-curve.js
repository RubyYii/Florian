// Offline, two horizontal text columns with a printed divider.
// All measurements use the reader's bounded canvas. No writes to the source image.
window.ScanCurve=(()=>{
 'use strict';
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const median=a=>a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)]||0;
 const curve=(c,t)=>c[0]+t*(c[1]+t*c[2]);
 function quadratic(points){
  // Least squares, with y normalized to [0,1] before fitting.
  const m=[[0,0,0,0],[0,0,0,0],[0,0,0,0]];
  for(const [t,x] of points){
   const v=[1,t,t*t,x];
   for(let i=0;i<3;i++)for(let j=0;j<4;j++)m[i][j]+=v[i]*v[j]
  }
  for(let i=0;i<3;i++){
   if(Math.abs(m[i][i])<1e-7)return null;
   const f=m[i][i];
   for(let k=i;k<=3;k++)m[i][k]/=f;
   for(let j=0;j<3;j++)if(i!==j){
    const d=m[j][i];for(let k=i;k<=3;k++)m[j][k]-=m[i][k]*d
   }
  }
  return m.map(row=>row[3])
 }
 function gray(canvas){
  const {width:w,height:h}=canvas;
  const data=canvas.getContext('2d').getImageData(0,0,w,h).data,a=new Uint8Array(w*h);
  for(let i=0,j=0;i<a.length;i++,j+=4){
   const value=(data[j]+2*data[j+1]+data[j+2])>>2;
   a[i]=255-Math.round((255-value)*data[j+3]/255)
  }
  return a
 }
 function findRule(a,w,h){
  // Trace isolated thin runs. A row of text can be dense but rarely repeats
  // the same isolated stroke for even 4% of the page height.
  const min=Math.floor(.27*w),max=Math.ceil(.73*w),thin=Math.max(3,Math.round(.007*w));
  const space=Math.max(2,Math.round(.004*w)),live=[],long=[];
  for(let y=0;y<h;y++){
   const p=y*w;
   for(let j=live.length-1;j>=0;j--){
    const q=live[j];
    if(y-q.y>4){if(q.rows.length>=.036*h)long.push(q);live.splice(j,1)}
   }
   for(let x=min;x<max;){
    if(a[p+x]>170){x++;continue}
    const l=x;while(x<max&&a[p+x]<=170)x++;
    if(x-l>thin)continue;
    let clean=true;
    for(let i=1;i<=space;i++)if(a[p+l-i]<165||a[p+x+i-1]<165){clean=false;break}
    if(!clean)continue;
    const cx=(l+x-1)*.5;
    let q,dist=Infinity;
    for(const prev of live){
     const d=Math.abs(prev.x-cx);
     if(prev.y!==y&&d<=1.35+(y-prev.y)*.25&&d<dist){q=prev;dist=d}
    }
    if(!q){q={rows:[]};live.push(q)}
    q.x=cx;q.y=y;q.rows.push([y/h,cx,x-l])
   }
  }
  long.push(...live.filter(q=>q.rows.length>=.036*h));
  const tracks=[];
  for(const q of long.sort((a,b)=>a.rows[0][0]-b.rows[0][0])){
   const [start,x]=q.rows[0];
   const target=tracks.find(t=>{const [end,last]=t.at(-1);return start>end&&start-end<.10&&Math.abs(x-last)<3+(start-end)*h*.19});
   if(target)target.push(...q.rows);else tracks.push(q.rows)
  }
  const viable=tracks.filter(q=>q.length>=h*.5);
  if(viable.length!==1)return null;
  const points=viable[0],c=quadratic(points);
  if(!c||Math.max(Math.abs(c[1]),Math.abs(c[1]+2*c[2]))>.23*h)return null;
  const err=points.map(([t,x])=>Math.abs(curve(c,t)-x)).sort((a,b)=>a-b);
  if(err[Math.floor(.98*err.length)]>Math.max(1.8,.002*w))return null;
  const start=Math.round(points[0][0]*h),end=Math.round(points.at(-1)[0]*h);
  if(start>h*.32||end<h*.72||points.length<.84*(end-start))return null;
  const gap=Math.ceil(median(points.map(p=>p[2]))*.5+err[Math.floor(.98*err.length)]+.8);
  let crowded=0,L=0,R=0;
  const pos=new Float64Array(h);
  for(let y=0;y<h;y++){
   const u=pos[y]=curve(c,clamp(y,start,end)/h);
   if(y<start||y>end)continue;
   const x=Math.round(u),p=y*w;
   if(a[p+x-gap-1]<145||a[p+x+gap+1]<145)crowded++;
   for(let i=gap+1;i<w*.24;i++){
    if(a[p+x-i]<160)L++;if(a[p+x+i]<160)R++
   }
  }
  if(crowded>.05*(end-start)||Math.min(L,R)<.005*w*(end-start))return null;
  // End the header just before the first ink of the body. Keep a spanning
  // footer separate when there is enough whitespace to locate it safely.
  const seam=(y,dir)=>{
   let fallback=y,least=Infinity;
   for(let i=0;i<h*.027;i++){
    const row=y+i*dir;if(row<1||row>=h-1)return dir<0?0:h;
    let n=0;
    for(let x=0;x<w;x++)if(a[row*w+x]<175)n++;
    if(n<=w*.007)return clamp(row+dir,0,h);
    if(n<least){fallback=row;least=n}
   }
   return fallback
  };
  const top=seam(Math.max(0,start-Math.ceil(.003*h)),-1);
  const bottom=seam(Math.min(h-1,end+Math.ceil(.003*h)),1);
  return {pos,start,end,top,bottom,gap,drift:Math.round(pos[end]-pos[start]),error:err.at(-1)}
 }
 // Determine the width of the printed area in overlapping bands. Only use
 // this to estimate line and stroke statistics, never as an outer crop.
 function extent(a,w,rule,side,start,end){
  const len=Math.floor(w*.68),hist=new Int32Array(len);
  for(let y=start;y<end;y++){
   const x=Math.round(rule.pos[y]),n=Math.min(len,side<0?x:w-x);
   for(let u=0,k=y*w+x;u<n;u++,k+=side)if(a[k]<160)hist[u]++
  }
  const k=Math.max(3,Math.round(w*.006));
  let last=0,empty=0,total=0;
  for(let u=0;u<len;u++){
   total+=hist[u]-(u>=k?hist[u-k]:0);
   if(total>.075*(end-start)*k){last=u;empty=0}
   else if(++empty>.017*w&&last>.30*w)break
  }
  return last
 }
 function correlation(A,B,lo,hi,d){
  let aa=0,bb=0,ab=0;
  for(let i=lo;i<hi;i++){
   const x=A[i],y=B[i+d];aa+=x*x;bb+=y*y;ab+=x*y
  }
  return ab/(Math.sqrt(aa*bb)||1)
 }
 function highPass(a,radius){
  const sum=new Float64Array(a.length+1),b=new Float64Array(a.length);
  for(let i=0;i<a.length;i++)sum[i+1]=sum[i]+a[i];
  const avg=(i,r)=>{const l=Math.max(0,i-r),u=Math.min(a.length,i+r+1);return (sum[u]-sum[l])/(u-l)};
  for(let i=0;i<a.length;i++)b[i]=avg(i,1)-avg(i,radius);
  return b
 }
 function measureLines(profiles,lo,hi){
  const depth=hi-lo,n=profiles.length,limit=Math.min(70,Math.floor(depth/9));
  const empty={delta:Array.from({length:7},()=>Array(n).fill(0)),amp:0,pitch:0};
  if(limit<10)return empty;
  // Require recurring line spacing in several strips. This avoids locking
  // onto the next line of text, or interpreting a picture as a paragraph.
  const waves=profiles.map(a=>highPass(a,Math.max(5,Math.round(depth/110))));
  const scores=[];
  for(let d=2;d<limit;d++)scores[d]=median(waves.map(a=>correlation(a,a,lo,hi-limit,d)));
  let pitch=0,peak=.21;
  for(let d=7;d<limit-1;d++)if(scores[d]>peak&&scores[d]>=scores[d-1]&&scores[d]>=scores[d+1]){
   pitch=d;peak=scores[d];break
  }
  if(!pitch)return empty;
  const maxShift=Math.max(2,Math.floor(pitch*.32)),bands=[];
  const signals=profiles.map(a=>highPass(a,Math.round(pitch*.48)));
  let good=0;
  for(let k=0;k<7;k++){
   const mid=lo+depth*(.12+.76*k/6),l=Math.max(lo+maxShift,Math.round(mid-.135*depth)),r=Math.min(hi-maxShift,Math.round(mid+.135*depth));
   const row=[0];
   for(let j=1;j<n;j++){
    const v=[];
    for(let d=-maxShift;d<=maxShift;d++)v.push(correlation(signals[j-1],signals[j],l,r,d));
    const best=Math.max(...v),i=v.indexOf(best);
    if(i===0||i===v.length-1||best<.42||best-Math.min(...v)<.20)row.push(null);
    else{
     const frac=.5*(v[i-1]-v[i+1])/(v[i-1]-2*best+v[i+1]||1);
     row.push(i-maxShift+clamp(frac,-.5,.5));good++
    }
   }
   bands.push(row)
  }
  if(good<.60*(n-1)*bands.length)return empty;
  const raw=bands.map((row,k)=>{
   const v=[0];
   for(let j=1;j<n;j++){
    const local=bands.slice(Math.max(0,k-1),k+2).map(t=>t[j]).filter(t=>t!=null);
    const sorted=local.sort((a,b)=>a-b),med=sorted.length===2?(sorted[0]+sorted[1])/2:median(sorted);
    const step=row[j]==null?med:clamp(row[j],med-1,med+1);
    v.push(v.at(-1)+step)
   }
   const anchor=v[Math.floor(n/2)];
   return v.map(x=>clamp(x-anchor,-pitch*1.1,pitch*1.1))
  });
  const delta=raw.map((row,k)=>row.map((v,j)=>{
   const ext=(r,m)=>r[m]??(m<0?2*r[0]-r[1]:2*r[n-1]-r[n-2]);
   const smooth=r=>(ext(r,j-1)+r[j]*2+ext(r,j+1))*.25;
   return (smooth(raw[k-1]||row)+smooth(row)*2+smooth(raw[k+1]||row))*.25
  }));
  const amp=Math.max(...delta.map(row=>Math.max(...row)-Math.min(...row)));
  return amp<1.25?empty:{delta,amp,pitch}
 }
 function analyseSide(a,w,h,rule,side){
  const {pos,start,end}=rule,depth=end-start;
  const widths=[];
  for(let i=0;i<7;i++){
   const mid=start+depth*(.12+.76*i/6);
   widths.push(extent(a,w,rule,side,Math.max(start,Math.floor(mid-.12*depth)),Math.min(end,Math.ceil(mid+.12*depth))))
  }
  const span=median(widths),n=12;
  const profiles=Array.from({length:n},()=>new Float64Array(h));
  let max=0;
  const stats=Array.from({length:4},()=>[[0,0,0],[0,0,0]]);
  for(let y=0;y<h;y++){
   const edge=Math.round(pos[y]),length=side<0?edge+1:w-edge;
   max=Math.max(max,length);
   if(y<start||y>=end)continue;
   const band=stats[Math.floor(4*(y-start)/depth)];
   let prev=false;
   for(let u=rule.gap+1;u<Math.min(span,length);u++){
    const value=a[y*w+edge+side*u],f=u/span,dark=value<150;
    profiles[Math.floor(f*n)][y]+=255-value;
    const part=f>.13&&f<.48?band[0]:f>.76&&f<.95?band[1]:null;
    if(part){part[0]++;if(dark){part[1]++;if(!prev)part[2]++}}
    prev=dark
   }
  }
  const lines=measureLines(profiles,start,end);
  // A narrow typeface by itself is not proof of compression. Require both
  // more transitions per pixel and thinner strokes in repeated body bands.
  const votes=stats.map(([m,e])=>{
   if(m[2]<80||e[2]<80||e[1]/e[0]<.07)return 0;
   const freq=e[2]*m[0]/(e[0]*m[2]),thin=m[1]*e[2]/(m[2]*e[1]);
   return freq>1.055&&thin>1.025?Math.sqrt(freq*thin)-1:0
  });
  const gain=lines.pitch&&votes.filter(v=>v>0).length>=3?clamp(median(votes)*1.32,0,.32):0;
  return {side,span,lines,max,gain,automatic:gain>0}
 }
 function detect(canvas){
  const {width:w,height:h}=canvas;
  if(w<220||h<260||w*h>3600000)return null;
  const a=gray(canvas),rule=findRule(a,w,h);
  if(!rule)return null;
  const sides=[-1,1].map(side=>analyseSide(a,w,h,rule,side));
  if(sides.some(s=>s.span<w*.24))return null;
  // Blurred type can have thick strokes even on a compressed margin.
  // Use the opposite column as a weak reference only for matching leading
  // and a systematic increase in slope near the narrower outer edge.
  for(const s of sides){
   const ref=s===sides[0]?sides[1]:sides[0];
   const ratio=ref.span/s.span,pitch=s.lines.pitch;
   if(!pitch||Math.abs(ref.lines.pitch-pitch)>.12*pitch||ratio<1.08||ratio>1.30)continue;
   const bends=s.lines.delta.map(row=>row.at(-1)-row.at(-4)-(row[7]-row[4]));
   if(Math.abs(median(bends))>pitch*.085)s.gain=Math.max(s.gain,Math.min(.23,ratio-1))
  }
  return {source:canvas,w,h,rule,sides}
 }
 function newCanvas(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,w,h);
  return c
 }
 function renderSide(model,side,top,flatten,adjust){
  const {source,rule,w,h}=model,{span,max,lines}=side;
  const {delta}=lines,n=delta[0].length;
  const gain=adjust?side.gain:0;
  const pad=flatten?Math.ceil(lines.amp+2):0;
  const length=rule.bottom-top;
  // Integrate a bounded, smoothly increasing horizontal stretch. Use an
  // inverse lookup so every output sample comes from the original raster.
  const offsets=[];
  for(let i=rule.gap+1;i<=max;i++){
   const du=1+gain*clamp((i/span-.33)/.58,0,1);
   const a=offsets.length?offsets.at(-1):i;
   if(i===rule.gap+1)offsets.push(a);
   else for(let x=a+1/du;x<=i+1e-6;x+=1/du)offsets.push(x)
  }
  const width=offsets.length,height=length+2*pad;
  const c=newCanvas(width,height),g=c.getContext('2d');
  const bytes=source.getContext('2d').getImageData(0,0,w,h).data;
  const out=g.createImageData(width,height),pixels=out.data;
  pixels.fill(255);
  const shifts=delta.map(row=>Float32Array.from(offsets,u=>{
   if(!flatten)return 0;
   const f=clamp(u*n/span-.5,-.45,n-.55),j=clamp(Math.floor(f),0,n-2);
   return row[j]+(f-j)*(row[j+1]-row[j])
  }));
  const {start,end,pos}=rule;
  for(let y=0;y<height;y++){
   const base=y+top-pad,t=clamp(((base-start)/(end-start)-.12)*6/.76,0,6);
   const k=Math.min(5,Math.floor(t)),fraction=t-k,a=shifts[k],b=shifts[k+1];
   for(let u=0;u<width;u++){
    const sy=base+a[u]+(b[u]-a[u])*fraction;
    if(sy<top||sy>=rule.bottom)continue;
    const iy=Math.floor(sy),ny=Math.min(iy+1,rule.bottom-1),fy=sy-iy;
    const sx=pos[iy]+(pos[ny]-pos[iy])*fy+side.side*offsets[u];
    if(sx<0||sx>w-1)continue;
    const ix=Math.floor(sx),fx=sx-ix;
    const i=(iy*w+ix)*4,j=(ny*w+ix)*4,step=ix+1<w?4:0;
    const dest=4*(y*width+(side.side<0?width-1-u:u));
    for(let m=0;m<3;m++){
     const p=bytes[i+m]*(1-fx)+bytes[i+step+m]*fx,q=bytes[j+m]*(1-fx)+bytes[j+step+m]*fx;
     pixels[dest+m]=p+(q-p)*fy
    }
   }
  }
  g.putImageData(out,0,0);return c
 }
 function render(model,{top=model.rule.top,flatten=true,widthFix='auto'}={}){
  const {w,h,sides,rule,source}=model;
  top=clamp(Math.round(top),0,rule.bottom-1);
  const compensate=s=>widthFix==='auto'?s.automatic:widthFix;
  const [left,right]=sides.map(s=>renderSide(model,s,top,flatten,compensate(s)));
  const strip=(y,rows)=>{
   if(!rows)return null;
   const canvas=newCanvas(w,rows);
   canvas.getContext('2d').drawImage(source,0,y,w,rows,0,0,w,rows);
   return canvas
  };
  const head=strip(0,top),foot=strip(rule.bottom,h-rule.bottom);
  const midGap=Math.max(10,rule.gap*2),width=Math.max(w,left.width+right.width+midGap);
  const height=Math.max(left.height,right.height),preview=newCanvas(width,top+height+h-rule.bottom);
  const g=preview.getContext('2d');
  if(head)g.drawImage(head,Math.round((width-w)/2),0);
  g.drawImage(left,0,top);g.drawImage(right,width-right.width,top);
  if(foot)g.drawImage(foot,Math.round((width-w)/2),top+height);
  const report={start:rule.start,end:rule.end,drift:rule.drift,error:+rule.error.toFixed(2),top,bottom:rule.bottom,
   columns:sides.map(s=>({span:s.span,pitch:s.lines.pitch,bend:flatten?+s.lines.amp.toFixed(1):0,stretch:compensate(s)?Math.round(s.gain*100):0}))};
  // A pale watermark or a narrow shadow alone often produces bogus words.
  // Keep the entire strip visible and disclose whenever it is skipped.
  if(foot){
   const raster=gray(foot),marked=new Set();
   for(let x=Math.round(w*.06);x<w*.94;x++)for(let y=0;y<foot.height;y++){
    if(raster[y*w+x]<150){marked.add(x);break}
   }
   report.skipFoot=marked.size<w*.05;
   report.blankFoot=report.skipFoot&&!raster.some(v=>v<205)
  }
  return {left,right,head,foot,preview,report}
 }
 return {detect,render}
})();

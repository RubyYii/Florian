/* 浅底竖排题跋。检测只接收图像。所有范围为当前扫描或段图的原像素半开区间。 */
((g)=>{
'use strict';
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x)),width=b=>b[2]-b[0],height=b=>b[3]-b[1],mid=b=>(b[0]+b[2])/2;
const rightFirst=(a,b)=>mid(b)-mid(a)||a[1]-b[1];
function percentile(hist,n,q){
 const cut=Math.floor(q*(n-1));let acc=0;
 for(let k=0;k<hist.length;k++){acc+=hist[k];if(acc>cut)return k}
 return hist.length-1
}
// 普通分栏可靠时不加载检测模型。只接管亮纸上少数巨框，或有边缘色标且分栏稀疏的扫描。
function suspect(src,base){
 const {width:w,height:h}=src;
 if(Math.min(w,h)<500||Math.max(w,h)/Math.min(w,h)>4||base.ends.length>7||base.rows>48)return false;
 const giant=base.rows<16&&base.cells.some(({b})=>height(b)>h*.27||width(b)>w*.22);
 const cv=document.createElement('canvas');cv.width=220;cv.height=Math.round(h*220/w);
 const ctx=cv.getContext('2d');ctx.drawImage(src,0,0,cv.width,cv.height);
 const a=ctx.getImageData(0,0,cv.width,cv.height).data,n=a.length/4;
 let light=0,red=0,blue=0;
 for(let k=0;k<n;k++){
  const x=(k%cv.width)/cv.width,y=Math.floor(k/cv.width)/cv.height,r=a[k*4],v=a[k*4+1],b=a[k*4+2];
  if(v>=155&&a[k*4+3]>128)light++;
  if(x>.16&&x<.84&&y>.16&&y<.84)continue;
  if(r-b>90)red++;if(b-r>60||v-r>70)blue++
 }
 return light>n*.46&&(giant&&base.tone!=='white'||red>n*.0004&&blue>n*.00035)
}
// 两个尺度均从同一份原件按像素中心双线性取样，不从显示缩略图重复插值。
function tensor({data,w,h},size){
 const W=Math.max(32,Math.round(w*size/Math.max(w,h)/32)*32),H=Math.max(32,Math.round(h*size/Math.max(w,h)/32)*32);
 const n=W*H,values=new Float32Array(3*n),mu=[.485,.456,.406],sd=[.229,.224,.225];
 for(let j=0;j<H;j++){
  const y=clamp((j+.5)*h/H-.5,0,h-1),t=Math.floor(y),fy=y-t;
  for(let i=0;i<W;i++){
   const x=clamp((i+.5)*w/W-.5,0,w-1),l=Math.floor(x),fx=x-l;
   const a=(t*w+l)*4,b=a+(l+1<w?4:0),dy=t+1<h?w*4:0;
   for(let d=0;d<3;d++){
    const k=2-d,u=data[a+k]*(1-fx)+data[b+k]*fx,v=data[a+dy+k]*(1-fx)+data[b+dy+k]*fx;
    const val=(u*(1-fy)+v*fy)/255;
    values[d*n+j*W+i]=(val-mu[d])/sd[d]
   }
  }
 }
 return {W,H,values}
}
// 在概率图中查八连通区域。用面积/周长补回检测训练时收缩的字列边缘。
function regions(prob,W,H,w,h){
 const mask=new Uint8Array(prob.length),q=new Int32Array(prob.length),boxes=[];
 for(let k=0;k<prob.length;k++)mask[k]=+(prob[k]>.30);
 for(let seed=0;seed<mask.length;seed++){
  if(mask[seed]!==1)continue;
  let l=W,r=0,t=H,b=0,count=1,score=0,perimeter=0;
  mask[seed]=2;q[0]=seed;
  for(let j=0;j<count;j++){
   const k=q[j],x=k%W,y=Math.floor(k/W);score+=prob[k];
   if(x<l)l=x;if(x>=r)r=x+1;if(y<t)t=y;if(y>=b)b=y+1;
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    if(!dx&&!dy)continue;
    const p=k+dy*W+dx;
    if(x+dx<0||x+dx>=W||p<0||p>=mask.length||!mask[p]){if(!dx||!dy)perimeter++;continue}
    if(mask[p]===1){mask[p]=2;q[count++]=p}
   }
  }
  if(r-l<3||b-t<3||score<count*.60)continue;
  const length=Math.max(1,perimeter-4),pad=1.5*Math.max(0,count-1-length/2)/length;
  boxes.push([Math.max(0,Math.round((l-pad)*w/W)),Math.max(0,Math.round((t-pad)*h/H)),Math.min(w,Math.round((r+pad)*w/W)),Math.min(h,Math.round((b+pad)*h/H))]);
  if(boxes.length>2400)throw Error('候选区过多，请缩小到一块题跋再试。')
 }
 return boxes
}
function plausible({w,data,neutral},box,short=false){
 const [l,t,r,b]=box,a=r-l,z=b-t;
 if(a<Math.max(7,w*.008)||a>w*.064||z<.45*a||!short&&(z<w*.026||z<=1.43*a))return false;
 const hist=new Uint32Array(256),n=a*z;
 let seal=0,warm=0;
 for(let y=t;y<b;y++)for(let x=l;x<r;x++){
  const i=(y*w+x)*4,R=data[i],G=data[i+1];
  hist[G]++;warm+=R-data[i+2];if(R-G>39&&G<189)seal++
 }
 return percentile(hist,n,.50)>=151&&(neutral||warm>=7*n)&&seal<=.064*n&&percentile(hist,n,.8)-percentile(hist,n,.03)>=36
}
function overlap(a,b){return Math.min(a[3],b[3])-Math.max(a[1],b[1])}
function neighbor(a,b){
 const d=Math.abs(mid(a)-mid(b)),u=width(a),v=width(b);
 return d>.53*u&&d<2.38*u&&v>.48*u&&v<1.95*u&&overlap(a,b)>.62*u
}
function merge(boxes){
 const merged=[];
 for(const b of boxes.sort((a,b)=>height(b)-height(a))){
  const old=merged.find(t=>Math.abs(mid(b)-mid(t))<.39*Math.min(width(b),width(t))&&overlap(b,t)>-.07*Math.min(width(b),width(t)));
  if(!old){merged.push(b.slice());continue}
  if(width(b)<width(old)){old[0]=b[0];old[2]=b[2]}
  old[1]=Math.min(old[1],b[1]);old[3]=Math.max(old[3],b[3])
 }
 return merged.filter(b=>merged.some(q=>neighbor(b,q))).sort(rightFirst)
}
// 识别器有时会把首尾单字从中间几字拆开。只接回同轴、紧邻、且与旁列齐头或齐尾的实测小框。
function attach(boxes,parts){
 return boxes.map(b=>{
  const out=b.slice(),a=width(b);
  for(const p of parts){
   if(Math.abs(mid(p)-mid(b))>a*.24||width(p)<a*.67||width(p)>a*1.3||overlap(b,p)<-a*.16)continue;
   for(const k of [1,3]){
    const reach=(p[k]-b[k])*(k===1?-1:1);
    if(reach<a*.35||reach>a*1.25||Math.abs(p[k]-b[k])<=Math.abs(out[k]-b[k]))continue;
    if(boxes.some(other=>neighbor(b,other)&&Math.abs(other[k]-p[k])<.25*a))out[k]=p[k]
   }
  }
  return out
 })
}
// 在本列内部找字距与落笔空隙。用可变列长，跳过没有墨迹的格。
function cut({data,w},box){
 const [l,t,r,b]=box,a=r-l,z=b-t,margin=Math.max(1,Math.round(a*.08));
 const hist=new Uint32Array(256),gray=new Uint8Array(a*z);
 for(let y=t;y<b;y++)for(let x=l;x<r;x++){
  const k=(y*w+x)*4,R=data[k],G=data[k+1],v=(R+2*G+data[k+2])>>2;
  hist[v]++;gray[(y-t)*a+x-l]=R-G>39&&G<192?255:v
 }
 const bg=percentile(hist,a*z,.78),p=new Float64Array(z);
 for(let y=0;y<z;y++)for(let x=margin;x<a-margin;x++)p[y]+=clamp((bg-gray[y*a+x]-16)/54,0,1)/(a-2*margin);
 const q=p.slice().sort()[Math.floor(z*.90)];
 if(q<.027)return [];
 let lo=z,hi=0;
 for(let y=0;y<z;y++){p[y]/=q;if(p[y]>.125){lo=Math.min(lo,y);hi=y+1}}
 const pad=Math.round(a*.069);lo=Math.max(0,lo-pad);hi=Math.min(z,hi+pad);
 const L=hi-lo;if(L<a)return [];
 let best=-Infinity,division=[];
 for(let n=Math.max(1,Math.round(L/(1.25*a)));n<=Math.min(130,Math.round(L/(.46*a)));n++){
  const step=L/n,cuts=[lo];let cost=0;
  for(let i=1;i<n;i++){
   const center=lo+i*step;let low=Infinity,at=0;
   for(let j=Math.max(cuts.at(-1)+1,Math.round(center-.30*step));j<=Math.min(hi-1,Math.round(center+.30*step));j++){
    const loss=p[j]+2.85*((j-center)/step)**2;
    if(loss<low){low=loss;at=j}
   }
   if(!at)break;
   cost+=low;cuts.push(at)
  }
  if(cuts.length!==n)continue;
  let co=0,si=0,mass=0;
  for(let j=lo;j<hi;j++){
   const phase=2*Math.PI*(j-lo)/step;
   co+=p[j]*Math.cos(phase);si+=p[j]*Math.sin(phase);mass+=p[j]
  }
  const score=Math.hypot(co,si)/Math.max(.001,mass)-.49*cost/Math.max(1,n-1)-.6*Math.log(step/(.775*a))**2;
  if(score>best){best=score;division=[...cuts,hi]}
 }
 const cells=[];
 for(let i=1;i<division.length;i++){
  const y=division[i-1],end=division[i];
  if(p.subarray(y,end).some(v=>v>.135))cells.push([l,t+y,r,t+end])
 }
 return cells
}
// 两档检测都指向同一片短题、却没有独立竖列时，按原图深色墨迹投影找间隙。
// 只接受至少三列、列距相近、相邻列对齐的块。红印、横向水印与低反差背景不入格。
function runs(values,min,gap){
 const a=[];
 for(let j=0;j<values.length;j++){
  if(values[j]<min)continue;
  const prev=a.at(-1);
  if(prev&&j-prev[1]<=gap)prev[1]=j+1;
  else a.push([j,j+1])
 }
 return a
}
function compact(input,passes){
 const {w,h,data}=input,parts=[];
 for(const a of passes[0]){
  if(width(a)<w*.07||width(a)>w*.34||height(a)<w*.055||height(a)>w*.34)continue;
  const shared=passes[1].filter(b=>width(b)>=width(a)*.52&&width(b)<width(a)*1.8&&height(b)>.18*height(a)&&
   height(b)<1.6*height(a)&&overlap(a,b)>.42*height(b)&&Math.min(a[2],b[2])-Math.max(a[0],b[0])>.60*width(a));
  if(!shared.length)continue;
  const box=a.slice();for(const b of shared)for(let k=0;k<4;k++)box[k]=(k<2?Math.min:Math.max)(box[k],b[k]);
  const [l,t,r,b]=box,W=r-l,H=b-t;
  if(W>2.5*H||H>1.4*W||parts.some(p=>overlap(p.b,box)>0&&mid(p.b)>l&&mid(p.b)<r))continue;
  const hist=new Uint32Array(256);
  for(let y=t;y<b;y++)for(let x=l;x<r;x++)hist[data[(y*w+x)*4+1]]++;
  const bg=percentile(hist,W*H,.78);
  if(bg<160||bg-percentile(hist,W*H,.04)<47)continue;
  const ink=new Uint8Array(W*H),px=new Uint32Array(W);
  let total=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const k=((y+t)*w+l+x)*4,v=data[k+1];
   if(v<bg-50&&data[k]-v<30){ink[y*W+x]=1;px[x]++;total++}
  }
  if(total<.024*W*H||total>.24*W*H)continue;
  const spans=runs(px,Math.max(3,H*.019),Math.max(2,Math.round(W*.022))).filter(([x,z])=>z-x>=.07*W);
  if(spans.length<3||spans.length>9)continue;
  const pitch=W/spans.length,group=[];
  if(spans.some(([x,z],i)=>z-x<.40*pitch||z-x>1.18*pitch||i&&Math.abs((x+z-spans[i-1][0]-spans[i-1][1])/2-pitch)>.25*pitch))continue;
  for(const [j,[x,z]] of spans.entries()){
   const py=new Uint32Array(H);
   for(let y=0;y<H;y++)for(let i=x;i<z;i++)py[y]+=ink[y*W+i];
   const spansY=runs(py,Math.max(2,.022*pitch),Math.round(.07*pitch)).filter(([u,v])=>v-u>=.28*pitch);
   if(!spansY.length||spansY.some(([u,v])=>v-u>1.6*pitch))break;
   const pad=Math.round(.065*pitch),L=Math.max(0,l+x-pad),R=Math.min(w,l+z+pad);
   const cells=spansY.map(([u,v],i)=>[L,Math.max(0,t+(i?Math.floor((spansY[i-1][1]+u)/2):u-pad)),R,
    Math.min(h,t+(i+1<spansY.length?Math.floor((spansY[i+1][0]+v)/2):v+pad))]);
   if(j>0&&cells.length<2)break;
   group.push({b:[L,cells[0][1],R,cells.at(-1)[3]],cells,compact:true})
  }
  if(group.length!==spans.length)continue;
  const ref=group.at(-1).cells;
  if(group.slice(1).some(q=>Math.abs(q.cells.length-ref.length)>1||Math.abs(q.b[1]-ref[0][1])>.45*pitch))continue;
  if(Math.abs(group[0].b[1]-ref[0][1])>.73*pitch)continue;
  parts.push(...group)
 }
 return parts.sort((a,b)=>rightFirst(a.b,b.b))
}
// 一列尾部的两行小字。必须至少连续两格都在同一纵缝左右有独立墨迹，且与上方大字留有空隙。
// 只拆出可回看的小框，右侧先读。侧别是版面线索，不能自动认定原注或正文。
function parallel(input,q){
 const {data,w}=input,{cells}=q,[l,t,r,b]=q.b,W=r-l;
 if(W<18||cells.length<3||q.compact)return;
 const hist=new Uint32Array(256);
 for(let y=t;y<b;y++)for(let x=l;x<r;x++)hist[data[(y*w+x)*4+1]]++;
 const bg=percentile(hist,W*(b-t),.78);
 function extent(c,x0,x1){
  let count=0,top=b,bottom=t,left=r,right=l;
  for(let y=c[1];y<c[3];y++)for(let x=x0;x<x1;x++){
   const k=(y*w+x)*4,v=data[k+1];
   if(v>=bg-46||data[k]-v>35)continue;
   count++;top=Math.min(top,y);bottom=y+1;left=Math.min(x,left);right=Math.max(x+1,right)
  }
  return {count,top,bottom,left,right}
 }
 const gap=Math.max(2,Math.floor(W*.14)),sides=[];
 let at=cells.length;
 for(;at>0;at--){
  const c=cells[at-1];
  if(height(c)<.38*W||height(c)>1.06*W)break;
  const m=Math.round(mid(c)),a=extent(c,l,m),d=extent(c,m,r);
  if([a,d].some(s=>s.count<Math.max(3,.006*W*W)||s.right-s.left<W*.12||s.bottom-s.top>W*.64))break;
  if(d.left-a.right<gap||a.right>m||d.left<m)break;
  sides.unshift({a,d})
 }
 if(at<1||sides.length<2)return;
 const before=extent(cells[at-1],l,r),first=sides[0],top=Math.min(first.a.top,first.d.top);
 if(!before.count||before.right-before.left<W*.48||top-before.bottom<.15*W)return;
 const lo=Math.max(...sides.map(p=>p.a.right)),hi=Math.min(...sides.map(p=>p.d.left));
 if(hi-lo<.75*gap)return;
 const split=Math.round((lo+hi)/2);
 const sub=cells.slice(at);
 return {at,split,cells:[...cells.slice(0,at),...sub.map(c=>[split,c[1],r,c[3]]),...sub.map(c=>[l,c[1],split,c[3]])]}
}
// 连笔把前后两字接在一起时，寻找比原切线窄得多的笔画。首尾只接受有墨迹的格。
// 如果没有明确的窄处，保留原切。原有规则和新候选都不使用字典或预设字数。
function flowing(input,q){
 const {data,w}=input,[l,t,r,b]=q.b,W=r-l,H=b-t;
 if(q.compact||W<w*.027||W<25||q.cells.length<3||q.cells.length>16)return;
 const hist=new Uint32Array(256);
 for(let y=t;y<b;y++)for(let x=l;x<r;x++)hist[data[(y*w+x)*4+1]]++;
 const bg=percentile(hist,H*W,.78),ink=new Float32Array(H);
 for(let y=t;y<b;y++)for(let x=l;x<r;x++){
  const k=(y*w+x)*4,v=data[k+1];
  if(data[k]-v<38)ink[y-t]+=clamp((bg-v-35)/50,0,1)
 }
 const cap=ink.slice().sort()[Math.floor(.9*H)];
 if(cap<.10*W)return;
 const first=q.cells[0][1]-t,last=q.cells.at(-1)[3]-t;
 const limit=cap*.14,spans=runs(ink,limit,Math.round(W*.065)).filter(([s,e])=>e>first&&s<last&&e-s>=.19*W);
 if(spans.length<2)return;
 let cuts=[first];
 for(let j=0;j<spans.length;j++){
  const [s,e]=spans[j];
  // 相邻字之间只余一根细线时，局部极小值可能只有一行宽。
  for(let y=s+1;y<e-1;y++){
   if(ink[y]>.078*cap||ink[y]>=ink[y-1]||ink[y]>=ink[y+1]||y-cuts.at(-1)<.4*W||e-y<.48*W)continue;
   const a=ink.subarray(Math.max(s,y-Math.round(.24*W)),y),d=ink.subarray(y+1,Math.min(e,y+1+Math.round(.24*W)));
   if(Math.max(...a)>.52*cap&&Math.max(...d)>.52*cap)cuts.push(y)
  }
  if(j+1<spans.length)cuts.push(Math.round((e+spans[j+1][0])/2))
 }
 cuts.push(last);
 if(cuts.length<4||Math.abs(cuts.length-1-q.cells.length)>1)return;
 const cells=cuts.slice(1).map((v,i)=>[l,cuts[i]+t,r,v+t]);
 if(cells.some(b=>height(b)<.4*W||height(b)>1.59*W))return;
 const through=(c)=>ink[clamp(c[3]-t,0,H-1)]/cap;
 const old=q.cells.slice(0,-1),fresh=cells.slice(0,-1);
 if(!old.some(c=>through(c)>.4)&&!(cells.length>q.cells.length&&height(q.cells[0])>1.1*W))return;
 if(fresh.some(c=>through(c)>.17))return;
 return cells
}
// 相邻且有纵向交集的列组成一组，组内靠右的先读。组号仅用于勾选，不能证明段意或归属。
function grouped(columns){
 const groups=[],remaining=new Set(columns);
 for(const start of columns){
  if(!remaining.delete(start))continue;
  const items=[start];
  for(const c of items)for(const next of remaining){
   if(neighbor(c.b,next.b)||neighbor(next.b,c.b)){remaining.delete(next);items.push(next)}
  }
  items.sort((a,b)=>rightFirst(a.b,b.b));groups.push(items)
 }
 return groups
}
function selected(groups,keep=()=>true){
 const cells=[],ends=[];
 for(const q of groups.flat())if(keep(q)){
  for(const [j,b] of q.cells.entries()){
   const cell={b:b.slice()};
   if(q.pair&&q.cells!==q.original&&j>=q.pair.at)cell.mini=j<(q.pair.at+q.cells.length)/2?'R':'L';
   cells.push(cell)
  }
  if(cells.length>4601)throw Error('超过 4601 格，请少选几列或先框一个段。');
  if(q.cells.length)ends.push(cells.length)
 }
 return {cells,ends,rows:cells.length,tone:'ink'}
}
async function find(src,signal,progress=()=>{}){
 const {width:w,height:h}=src;
 if(Math.min(w,h)<48)return [];
 signal.throwIfAborted();progress('正在本机载入图谱分栏模型…');
 const raw=src.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h);
 const data=raw.data;let warm=0,n=0;
 for(let i=0;i<data.length;i+=4){
  if(data[i+3]<128)data[i]=data[i+1]=data[i+2]=255;
  if(!(i%64)&&data[i+1]>150){warm+=Math.abs(data[i]-data[i+2]);n++}
 }
 const input={data,w,h,neutral:n>0&&warm/n<7},boxes=[],short=[],passes=[];
 await HanEnhance.detect(signal,async infer=>{
  for(const size of [1600,960]){
   signal.throwIfAborted();progress('图谱分栏 · '+(size===1600?'查找细字':'复查短列')+' · 可停止');
   const {W,H,values}=tensor(input,size);
   const prob=await infer(values,W,H);signal.throwIfAborted();
   const raw=regions(prob,W,H,w,h);passes.push(raw);
   for(const b of raw){
    if(plausible(input,b))boxes.push(b);
    else if(height(b)<=1.43*width(b)&&plausible(input,b,true))short.push(b)
   }
  }
 });
 signal.throwIfAborted();
 const columns=attach(merge(boxes),short).map(b=>({b,cells:cut(input,b)})).filter(q=>q.cells.length);
 if(!columns.length)columns.push(...compact(input,passes));
 for(const q of columns){
  const note=parallel(input,q);
  if(note){q.original=q.cells;q.cells=note.cells;q.pair={at:note.at,split:note.split}}
  else{
   const adjusted=flowing(input,q);
   if(adjusted){q.original=q.cells;q.cells=adjusted;q.flow=true}
  }
  if(q.original)q.suggested=q.cells
 }
 return grouped(columns)
}
async function resolve(src,base,signal,progress){
 if(!suspect(src,base))return {page:base,detected:false};
 const groups=await find(src,signal,progress);
 return {page:selected(groups),detected:true,groups}
}

// 选列时不触碰主编辑器，只有按“识读所选”才返回一份新字格。
function pick(host,src,initial,grade,spread=null){
 const {width:w,height:h}=src,chosen=new Set(initial.flat());let groups=initial,draw=false,drag,zoom=1;
 const modal=document.createElement('dialog');modal.id='hp-pick';modal.setAttribute('aria-labelledby','hp-pickTitle');
 modal.innerHTML=`<div class="pc-top"><div><h2 id="hp-pickTitle">图谱分栏</h2><small>从右向左分组。点图上的列可选取或排除，未框处仍可能有题字。</small></div>
 <button id="hp-pickCancel">取消</button><button class="solid" id="hp-pickRead">识读所选</button></div>
 <div class="pc-view"><div class="pc-main">
 <div class="pc-tools"><button id="hp-pickAll">全选</button><button id="hp-pickNone">清空选择</button>
 <span class="pc-flex"></span><button id="hp-pickMinus" aria-label="缩小预览">−</button><button id="hp-pickFit">全图</button><button id="hp-pickPlus" aria-label="放大预览">＋</button></div>
 <div class="pc-scroll"><div class="pc-sheet"><canvas aria-label="题跋列框预览"></canvas><div id="hp-pickMarks"></div><div class="pc-frame" hidden></div></div></div>
 <div class="pc-tools"><label>每列字数 <input id="hp-pickCount" type="number" min="1" max="200" step="1" value="4"></label>
 <button id="hp-pickAdd" aria-pressed="false">补一列</button><small id="hp-pickHint">漏掉的列可填字数，再拖框等分。</small></div></div>
 <div class="pc-side"><div class="pc-summary"><strong id="hp-pickSummary" role="status"></strong>
 <small>绿色为已选。下方数字为各列格数，带 ＋ 的列由你补框。</small></div><div id="hp-pickGroups"></div></div></div>`;
 host.append(modal);
 const get=s=>modal.querySelector('#hp-pick'+s),scroll=modal.querySelector('.pc-scroll'),paper=modal.querySelector('.pc-sheet'),cv=paper.querySelector('canvas'),frame=paper.querySelector('.pc-frame');
 const hint=get('Hint'),read=get('Read'),marks=get('Marks'),panel=get('Groups'),pairs=new Map();
 if(spread){
  get('Title').textContent='跨页试读';
  modal.querySelector('.pc-top small').textContent='虚线标出页界。检查断字和缺口，临时读数不会写回各页。';
  for(const q of spread.boxes.slice(1)){
   const guide=document.createElement('div');guide.className='sp-seam '+(spread.tall?'horizontal':'vertical');
   Object.assign(guide.style,spread.tall?{top:q.y/h*100+'%',width:'100%'}:{left:q.x/w*100+'%',height:'100%'});
   guide.style.pointerEvents='none';paper.append(guide)
  }
 }
 cv.width=w;cv.height=h;cv.getContext('2d').drawImage(src,0,0);
 function size(){
  const fit=Math.min((scroll.clientWidth-6)/w,(scroll.clientHeight-6)/h);
  paper.style.width=Math.max(1,Math.round(w*fit*zoom))+'px'
 }
 function rescale(n){
  const cx=(scroll.scrollLeft+scroll.clientWidth/2)/Math.max(1,scroll.scrollWidth),cy=(scroll.scrollTop+scroll.clientHeight/2)/Math.max(1,scroll.scrollHeight);
  zoom=clamp(n,1,6);size();
  scroll.scrollLeft=cx*scroll.scrollWidth-scroll.clientWidth/2;scroll.scrollTop=cy*scroll.scrollHeight-scroll.clientHeight/2;
 }
 function summary(){
  let rows=0;
  for(const [q,buttons] of pairs){
   const on=chosen.has(q);if(on)rows+=q.cells.length;
   for(const b of buttons)b.setAttribute('aria-pressed',String(on))
  }
  const fine=grade==='fine'||grade==='auto'&&rows<=120;
  get('Summary').textContent=rows>4601?'超过 4601 格，请减少选列':'已选 '+chosen.size+' / '+pairs.size+' 列 · '+rows+' 格'+(rows?' · '+(fine?'精读':'快速'):'');
  read.disabled=!rows||rows>4601||draw
 }
 function place(el,[l,t,r,b]){
  Object.assign(el.style,{left:l/w*100+'%',top:t/h*100+'%',width:(r-l)/w*100+'%',height:(b-t)/h*100+'%'})
 }
 function button(el,label,action){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;el.append(b);return b
 }
 // 左右两张预览始终使用同一个原图范围。只改本列的切法，保留已选列和侧栏位置。
 function review(section,q,j,refresh,highlight){
  const box=document.createElement('div'),label=document.createElement('strong'),choices=document.createElement('div');
  box.className='pc-review';box.append(label,choices);section.append(box);
  const name=q.pair?'小字分排':'连笔重切';
  label.textContent='第 '+(j+1)+' 列 · '+(q.pair?'疑有双行小字，先右后左':'连笔处请核对分界');
  const [x,y]=q.b,W=width(q.b),H=height(q.b),ratio=Math.min(156/W,416/H);
  const buttons=[q.original,q.suggested].map((cells,k)=>{
   const b=button(choices,(k?name:'原切')+' '+cells.length+' 格',()=>{
    q.cells=cells;update();refresh();summary()
   });
   const sample=document.createElement('canvas');
   sample.width=Math.ceil(W*ratio);sample.height=Math.ceil(H*ratio);
   sample.style.width=sample.width/2+'px';sample.setAttribute('aria-hidden','true');
   const ctx=sample.getContext('2d');
   ctx.scale(sample.width/W,sample.height/H);ctx.drawImage(src,x,y,W,H,0,0,W,H);
   ctx.lineWidth=1.8/ratio;
   cells.forEach(([l,t,r,d],index)=>{
    ctx.strokeStyle=k&&q.pair&&index>=q.pair.at?'#784192':'#126558';
    ctx.strokeRect(l-x,t-y,r-l,d-t)
   });
   b.append(sample);b.onmouseenter=b.onfocus=()=>highlight(true);b.onmouseleave=b.onblur=()=>highlight(false);
   return b
  });
  function update(){buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String((q.cells===q.original?0:1)===i)))}
  update()
 }
 function render(){
  marks.replaceChildren();panel.replaceChildren();pairs.clear();
  groups.forEach((items,i)=>{
   const section=document.createElement('section'),row=document.createElement('div'),title=document.createElement('strong'),cols=document.createElement('div');
   row.className='pc-row';cols.className='pc-cols';
   title.textContent='第 '+(i+1)+' 区 · '+items.length+' 列';row.append(title);
   button(row,'只选此区',()=>{chosen.clear();for(const q of items)chosen.add(q);summary()});
   section.append(row,cols);panel.append(section);
   if(items.some(q=>q.compact)){
    const note=document.createElement('small');note.textContent='按墨迹推测的短题，请核对末列和印章。';section.append(note)
   }
   items.forEach((q,j)=>{
    const flip=()=>{if(chosen.has(q))chosen.delete(q);else chosen.add(q);summary()};
    const col=button(cols,(q.manual?'＋':'')+q.cells.length,flip),m=button(marks,'',flip);
    place(m,q.b);pairs.set(q,[col,m]);m.tabIndex=-1;
    const highlight=on=>{for(const b of [col,m])b.classList.toggle('pc-active',on)};
    const refresh=()=>{
     col.textContent=(q.manual?'＋':'')+q.cells.length;
     for(const b of [col,m]){
      b.title='第 '+(i+1)+' 区 · 第 '+(j+1)+' 列 · '+q.cells.length+' 格'+(q.manual?' · 手动补列':'');
      b.setAttribute('aria-label',b.title)
     }
    };
    refresh();
    for(const b of [col,m]){
     b.onmouseenter=b.onfocus=()=>highlight(true);
     b.onmouseleave=b.onblur=()=>highlight(false)
    }
    if(q.original){col.classList.add('pc-adjusted');review(section,q,j,refresh,highlight)}
    if(!j){const badge=document.createElement('span');badge.textContent=i+1;m.append(badge)}
   })
  });
  if(!groups.length)panel.textContent='未检出成组的竖排题字。可放大原图，填写字数并补列，或取消返回。';
  summary()
 }
 function mode(on){
  draw=on;drag=null;frame.hidden=true;marks.classList.toggle('pc-draw',on);
  get('Add').setAttribute('aria-pressed',String(on));get('Add').textContent=on?'取消补框':'补一列';
  hint.textContent=on?'从首字拖到末字，框住一整列。':'漏掉的列可填字数，再拖框等分。';
  summary()
 }
 const point=e=>{
  const r=marks.getBoundingClientRect();
  return [clamp(Math.round((e.clientX-r.left)*w/r.width),0,w),clamp(Math.round((e.clientY-r.top)*h/r.height),0,h)]
 };
 function rectangle(e){
  const [x,y]=point(e);return [Math.min(x,drag[0]),Math.min(y,drag[1]),Math.max(x,drag[0]),Math.max(y,drag[1])]
 }
 marks.onpointerdown=e=>{
  if(!draw||e.button!==0||drag)return;
  e.preventDefault();marks.setPointerCapture(e.pointerId);drag=point(e)
 };
 marks.onpointermove=e=>{if(drag){frame.hidden=false;place(frame,rectangle(e))}};
 marks.onpointercancel=()=>{drag=null;frame.hidden=true};
 marks.onpointerup=e=>{
  if(!drag)return;
  const b=rectangle(e),n=get('Count').valueAsNumber;
  marks.onpointercancel();
  if(!get('Count').checkValidity()||!Number.isInteger(n)||width(b)<3||height(b)<n*2){hint.textContent='请核对字数和框的高度，再拖一次。';return}
  if(pairs.size>=1000){hint.textContent='列数过多，请先缩小范围。';return}
  const y=j=>b[1]+Math.round(height(b)*j/n);
  const q={b,manual:true,cells:Array.from({length:n},(_,j)=>[b[0],y(j),b[2],y(j+1)])};
  // 只把新框覆盖的旧列从本次选择中移出，旧框仍可重新勾选。
  let removed=0;
  for(const prev of chosen)if(Math.abs(mid(prev.b)-mid(b))<.45*width(b)&&overlap(prev.b,b)>.6*height(prev.b)){
   chosen.delete(prev);removed++
  }
  chosen.add(q);groups=grouped([...groups.flat(),q].sort((a,b)=>rightFirst(a.b,b.b)));
  mode(false);render();hint.textContent='已补 '+n+' 格。'+(removed?'已取消选择重叠的 '+removed+' 列。':'')+'请核对列序。'
 };
 get('Add').onclick=()=>{if(!draw&&!get('Count').reportValidity())return;mode(!draw)};
 get('All').onclick=()=>{for(const q of pairs.keys())chosen.add(q);summary()};
 get('None').onclick=()=>{chosen.clear();summary()};
 get('Minus').onclick=()=>rescale(zoom/1.5);get('Plus').onclick=()=>rescale(zoom*1.5);get('Fit').onclick=()=>rescale(1);
 const observer=new ResizeObserver(size);
 return new Promise(resolve=>{
  const finish=result=>{observer.disconnect();modal.close();modal.remove();cv.width=0;resolve(result)};
  get('Cancel').onclick=()=>finish(null);
  modal.oncancel=e=>{e.preventDefault();e.stopPropagation();if(draw)mode(false);else finish(null)};
  read.onclick=()=>{if(!read.disabled)finish(selected(groups,q=>chosen.has(q)))};
  render();modal.showModal();size();observer.observe(scroll)
 })
}
g.HanPicture={suspect,find,selected,resolve,pick};
})(globalThis);

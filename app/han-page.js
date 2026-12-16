/* 竖排整页。由画面提取版心、各列和各自字距；不查文件名或书名。 */
((root)=>{
'use strict';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),sum=a=>a.reduce((s,x)=>s+x,0);
function quant(a,q){const z=a.slice().sort((a,b)=>a-b);return z[Math.min(z.length-1,Math.floor(z.length*q))]||0}
function mean(a,r){
 const out=new Float64Array(a.length);let v=0;
 for(let i=-r;i<a.length;i++){
  if(i+r<a.length)v+=a[i+r];if(i>r)v-=a[i-r-1];
  if(i>=0)out[i]=v/(Math.min(a.length,i+r+1)-Math.max(0,i-r))
 }
 return out
}
function scan(cv){
 const {width:w,height:h}=cv,rgba=cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
 const gray=new Uint8Array(w*h);
 for(let i=0;i<gray.length;i++){
  const j=i*4,r=rgba[j],g=rgba[j+1],b=rgba[j+2];
  gray[i]=rgba[j+3]<128?255:(r+2*g+b)/4
 }
 return {gray,w,h}
}
// 缩略图上按不同灰阶找连续的纸面或拓片。成对、等高、有清晰矩形边缘的装裱优先。
function locate({gray,w,h}){
 const d=Math.max(1,Math.round(Math.max(w,h)/350)),W=Math.floor(w/d),H=Math.floor(h/d),n=W*H;
 const small=new Uint8Array(n),mark=new Uint8Array(n),queue=new Int32Array(n),candidates=[];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  let v=0;for(let j=0;j<d;j++)for(let i=0;i<d;i++)v+=gray[(y*d+j)*w+x*d+i];
  small[y*W+x]=v/(d*d)
 }
 for(const neg of [true,false])for(let cut=40;cut<=220;cut+=20){
  for(let i=0;i<n;i++)mark[i]=neg?+(small[i]>=cut):+(small[i]<cut);
  for(let seed=0;seed<n;seed++){
   if(mark[seed])continue;
   let l=W,r=0,t=H,b=0,tail=1;mark[seed]=1;queue[0]=seed;
   function push(i){if(!mark[i]){mark[i]=1;queue[tail++]=i}}
   for(let j=0;j<tail;j++){
    const k=queue[j],x=k%W,y=Math.floor(k/W);
    if(x<l)l=x;if(x>=r)r=x+1;if(y<t)t=y;if(y>=b)b=y+1;
    if(x)push(k-1);if(x+1<W)push(k+1);if(y)push(k-W);if(y+1<H)push(k+W)
   }
   const a=r-l,z=b-t,area=a*z,fill=tail/area;
   if(a<W*.098||z<H*.29||area<.058*n||area>n*.975||fill<.45||z/a>9)continue;
   let high=0,low=0,energy=0;
   for(let y=t+1;y<b-1;y+=2)for(let x=l+1;x<r-1;x+=2){
    const i=y*W+x,v=small[i];high+=+(v>cut+8);low+=+(v<cut-8);
    energy+=Math.min(50,Math.abs(v-small[i-1])+Math.abs(v-small[i-W]))
   }
   const texture=4*energy/area;
   if(texture<1.5||Math.min(high,low)<area*.001)continue;
   const edges=[];
   for(const side of [0,1,2,3]){
    let v=0;const length=side<2?z:a;
    for(let j=0;j<length;j++){
     const k=side<2?(t+j)*W+(side?r-1:l):(side===2?t:b-1)*W+l+j;
     const step=[1,-1,W,-W][side],outer=k-2*step;
     if(outer<0||outer>=n||side===0&&l<2||side===1&&r+2>W)continue;
     v+=clamp((small[k+step]-small[outer])*(neg?-1:1),0,100)
    }
    edges.push(v/length)
   }
   const score=Math.sqrt(area/n)*(.35+.65*fill)*(.28+.72*Math.min(texture/8,1))*(.62+sum(edges)/320);
   candidates.push({l,t,r,b,a,z,fill,cut,neg,texture,score})
  }
 }
 const toBox=o=>[o.l*d,o.t*d,o.r*d,o.b*d];
 let best=0,selected=[];
 for(const p of candidates){
  if(p.score>best){best=p.score;selected=[p]}
  for(const q of candidates){
   if(p.r>q.l||p.neg!==q.neg||Math.abs(p.cut-q.cut)>40||Math.abs(p.a-q.a)>.35*p.a||Math.abs(p.t-q.t)>.12*p.z||Math.abs(p.b-q.b)>.12*p.z)continue;
   const score=(p.score+q.score)*1.25*(1-Math.abs(p.a-q.a)/(p.a+q.a));
   if(score>best){best=score;selected=[q,p]}
  }
 }
 return selected.length?selected.map(o=>({b:toBox(o),white:o.neg})): [{b:[0,0,w,h],white:null}]
}

function mask(input,part){
 const {gray,w}=input,[x,y,r,b]=part.b,W=r-x,H=b-y;
 const arr=new Uint8Array(W*H),hist=new Int32Array(256),mx=Math.round(.025*W),my=Math.round(.025*H);
 const n=(W-2*mx)*(H-2*my);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const v=gray[(j+y)*w+i+x];arr[j*W+i]=v;if(i>=mx&&i<W-mx&&j>=my&&j<H-my)hist[v]++
 }
 function q(t){let i=0;for(let v=n*t;v>0;)v-=hist[i++];return i-1}
 const mid=q(.50),low=q(.035),hi=q(.965);
 let white=part.white;
 if(white===null||Math.abs(hi+low-mid*2)>Math.max(9,(hi-low)*.24))white=hi+low>mid*2;
 // 黑纸拓片的大片剥失会使中位数偏亮，结合装裱边缘和两端反差判别。
 if(part.white===true&&hi-low>145&&low<80&&mid<195)white=true;
 const span=Math.max(15,white?hi-mid:mid-low);
 const dist=new Uint8Array(W*H),px=new Float64Array(W),py=new Float64Array(H);
 for(let j=my;j<H-my;j++)for(let i=mx;i<W-mx;i++){
  const k=j*W+i,v=clamp(((arr[k]-mid)*(white?1:-1)/span-.38)*1.7,0,1);
  dist[k]=Math.round(v*255);px[i]+=v;py[j]+=v
 }
 return {W,H,x,y,px,py,dist,span,white,low,hi,density:sum(px)/n}
}

function extent(a,limit){
 let l=0,r=a.length;
 while(l<r&&a[l]<=limit)l++;while(r>l&&a[r-1]<=limit)r--;
 return [l,r]
}
// 对各列墨迹投影做周期分析。要求周期内亮暗交替，防止把栏线当成正文。
function rhythm(a,min,max){
 let step=0,best=0;const base=sum(a)/a.length;
 for(let n=min;n<=max;n++){
  let u=0,v=0;const w=2*Math.PI*n/a.length;
  for(let i=0;i<a.length;i++){u+=(a[i]-base)*Math.sin(i*w);v+=(a[i]-base)*Math.cos(i*w)}
  const score=Math.hypot(u,v)/(sum(a)||1);
  if(score>best){step=n;best=score}
 }
 return {step,score:best}
}
// 密排写本有时两侧留白不对称。细化周期和相位，截掉缺少墨迹的边缘列。
function regularColumns(p,guess){
 const W=p.length,base=sum(p)/W;let best=0,phase=0,pitch=0;
 for(let k=-8;k<=8;k++){
  let u=0,v=0;const w=2*Math.PI*(guess+k*.1)/W;
  for(let x=0;x<W;x++){u+=(p[x]-base)*Math.sin(w*x);v+=(p[x]-base)*Math.cos(w*x)}
  const s=Math.hypot(u,v);
  if(s>best){best=s;phase=Math.atan2(u,v)/w;pitch=2*Math.PI/w}
 }
 const list=[];
 for(let x=phase;x<W;x+=pitch){
  if(x<pitch*.26||W-x<pitch*.26)continue;
  const l=Math.max(0,Math.round(x-pitch/2)),r=Math.min(W,Math.round(x+pitch/2));
  if(sum(p.subarray(l,r))>.28*base*pitch)list.push([l,r])
 }
 return list.reverse()
}
function columns(s){
 const {W,H,px}=s;
 const p=mean(px,Math.max(1,Math.round(W*.012))),top=quant(p,.95);
 if(W<9||H<9||top<1||s.span<18)return [];
 if(H>W*2.9){
  let best=0,range=null;
  for(let i=0;i<W;i++){
   if(p[i]<top*.23)continue;
   const start=i;let score=0;
   while(i<W&&p[i]>=top*.23)score+=p[i++];
   if(i-start>W*.10&&score>best){best=score;range=[start,i]}
  }
  if(range){
   const pad=Math.round((range[1]-range[0])*.095);
   return [[Math.max(0,range[0]-pad),Math.min(W,range[1]+pad)]]
  }
 }
 const noisy=s.density>.145&&s.hi-s.low>90;
 const thin=mean(px,Math.max(1,Math.floor(W*.005)));
 const [left,right]=extent(thin,top*.17),width=right-left;
 if(width<8)return [];
 const cap=Math.min(46,Math.floor(width/16));if(cap<2)return [[left,right]];
 const hz=rhythm(thin.slice(left,right),2,cap);
 // 跨叶对齐前先看完整纸面的周期。短列、边款和空行会误导只按墨迹外沿取出的宽度。
 const full=rhythm(p,2,Math.min(48,Math.floor(W/16)));
 if(full.step>=7&&full.score>.28&&!noisy){
  const cols=regularColumns(p,full.step);if(cols.length>=5)return cols
 }
 const fixed=full.score>(noisy ? .215 : .34)&&(noisy||full.step!==hz.step&&full.score>=hz.score*.86);
 let n=fixed?full.step:hz.step;
 if(!fixed&&(noisy||hz.score<.09))n=clamp(Math.round(W/H*3.4),1,Math.max(1,cap));
 // 石面纹理没有稳定列距和字距时留给人工，避免把整块残石当成几枚巨字。
 if(noisy&&!s.white&&full.score<.12&&rhythm(s.py,2,Math.min(60,H/20)).score<.14)return [];
 const pitch=width/Math.max(1,n);
 const pad=Math.round(pitch*.13),a=fixed?0:Math.max(0,left-pad),b=fixed?W:Math.min(W,right+pad);
 const cuts=[a];
 for(let i=1;i<n;i++){
  const center=a+(b-a)*i/n;
  let best=Infinity,at=Math.round(center);
  if(!noisy)for(let j=Math.ceil(center-.26*pitch);j<center+.26*pitch;j++){
   const v=thin[j]/top+2*((j-center)/pitch)**2;if(v<best){best=v;at=j}
  }
  cuts.push(at)
 }
 cuts.push(b);return cuts.slice(1).map((r,i)=>[cuts[i],r]).reverse()
}
function split(s,[l,r]){
 const {H,W,dist}=s,px=new Float64Array(H),w=r-l;
 for(let j=0;j<H;j++)for(let i=l;i<r;i++)px[j]+=dist[j*W+i]/255;
 const p=mean(px,Math.max(1,Math.round(w*.027))),top=quant(p,.94);
 if(top<w*.018)return [];
 const [lo,hi]=extent(p,top*.10);
 const a=Math.max(0,lo-Math.round(w*.10)),b=Math.min(H,hi+Math.round(w*.10));
 if(b-a<.35*w)return [];
 const pitch=(b-a)/w,roll=H>W*2.9,dense=s.density>.145&&s.hi-s.low>90;
 const rr=rhythm(p.slice(a,b),Math.max(1,Math.floor(pitch*(pitch>12 ? .97 : .66))),Math.min(512,Math.ceil(pitch*(pitch>12?1.8:1.5))));
 // 对联以整幅的字距为先，避免笔画内部的横向空白把一字拆为两格。
 if(roll){
  const hz=rhythm(p,Math.max(2,Math.floor(H/w*.46)),Math.ceil(H/w*1.2));
  if(hz.score>.31){
   const step=H/hz.step,count=Math.max(1,Math.round((b-a)/step));
   const start=Math.max(0,Math.round((a+b-step*count)/2)),end=Math.min(H,Math.round((a+b+step*count)/2));
   return Array.from({length:count},(_,i)=>[l,Math.round(start+(end-start)*i/count),r,Math.round(start+(end-start)*(i+1)/count)])
  }
 }
 // 淡拓的细笔更容易在阈值化后消失，以列宽给连笔字距一个下限。
 const joined=s.white&&w<H*.24&&s.hi-s.low<140;
 const regular=dense||rr.score>(joined ? .29 : .18);
 const stride=dense?w*.86:regular?(b-a)/rr.step:w*(roll?1.13:pitch>12 ? .69 : joined ? .82 : .93);
 if(dense){
  const v=rhythm(s.py,Math.max(2,Math.ceil(H/w*.74)),Math.max(3,Math.ceil(H/w*1.55)));
  const strong=v.score>.22||v.score>.11&&v.step>=.75*H/w;
  const count=strong?v.step:Math.max(1,Math.round((b-a)/(s.white?w:stride)));
  return Array.from({length:count},(_,k)=>[l,Math.round(a+(b-a)*k/count),r,Math.round(a+(b-a)*(k+1)/count)])
 }
 const cost=new Float64Array(H+1).fill(Infinity),prev=new Int32Array(H+1);
 cost[a]=0;const min=Math.max(3,Math.floor(stride*.45)),max=Math.ceil(stride*1.65);
 for(let i=a+min;i<=b;i++){
  const boundary=i===b?0:p[i]/top;
  for(let j=Math.max(a,i-max);j<=i-min;j++){
   const score=cost[j]+boundary-.13+(regular?2.35:1.3)*((i-j)/stride-1)**2;
   if(score<cost[i]){cost[i]=score;prev[i]=j}
  }
 }
 const boxes=[];
 if(Number.isFinite(cost[b]))for(let i=b;i>a;i=prev[i]){
  if(sum(px.subarray(prev[i],i))>top*(i-prev[i])*.045)boxes.push([l,prev[i],r,i])
 }
 return boxes.reverse()
}
// 只有外侧明显偏短、墨迹又远少于其余各列时才排除边款，保留短行。
function shortMargin(s,cols,i,boxes){
 if(!boxes.length||cols.length<4||i!==0&&i!==cols.length-1||!s.white)return false;
 const density=([l,r])=>sum(s.px.subarray(l,r))/(r-l);
 const extent=boxes.at(-1)[3]-boxes[0][1];
 return extent<s.H*.78&&boxes[0][1]>s.H*.20&&density(cols[i])<quant(cols.map(density),.50)*.40
}
// 装订画谱可能只有一叶有版框。用上下两条长线及装订线定位，允许少量倾斜。
function leaves({gray,w,h}){
 if(w<360||h<360||w/h<.82||w/h>1.65)return [];
 const rows=new Uint32Array(h),d=Math.max(1,Math.round(h/650));
 for(let y=0;y<h;y++)for(let x=0;x<w;x+=3)if(gray[y*w+x]<132)rows[y]+=3;
 const peak=(arr,a,b)=>{let at=Math.floor(a);for(let j=at+1;j<b;j++)if(arr[j]>arr[at])at=j;return at};
 const top=peak(rows,h*.035,h*.24),bot=peak(rows,h*.74,h*.975);
 if(Math.min(rows[top],rows[bot])<w*.20)return [];
 const t=top+4*d,b=bot-4*d,H=b-t,cols=new Uint32Array(w);
 for(let y=t;y<b;y+=3)for(let x=0;x<w;x++)if(gray[y*w+x]<142)cols[x]+=3;
 const mid=peak(cols,w*.415,w*.585);if(cols[mid]<H*.44)return [];
 const result=[];
 for(const right of [true,false]){
  const edge=right?peak(cols,w*.937,w*.979):peak(cols,w*.021,w*.059);
  const x=right?mid+3*d:Math.max(edge+2*d,Math.round(w*.036)),r=right?Math.min(edge-2*d,Math.round(w*.964)):mid-3*d;
  let n=0;
  for(let j=x;j<r;j++){let ok=0;for(let y=top-9*d;y<top+9*d;y++)if(gray[y*w+j]<145){ok=1;break}n+=ok}
  if(n<(r-x)*.48)continue;
  result.push({x,r,t,b,H,w:r-x,d,edge,mid})
 }
 return result
}
function caption(data,p){
 const {x,r,t,b,w,H,d}=p,{gray,w:W}=data;
 const xs=new Int32Array(w),step=Math.round(H*.042);
 const ink=(i,j)=>gray[(t+j)*W+x+i]<159;
 for(let j=d;j<.153*H;j++)for(let i=d;i<w-d;i++)if(ink(i,j))xs[i]++;
 const bands=[];
 for(let i=0;i<w;i++)if(xs[i]>=Math.max(3,d*1.5)){
  if(!bands.length||i-bands.at(-1)[1]>d*2.5)bands.push([i,i+1]);else bands.at(-1)[1]=i+1
 }
 const main=bands.filter(([i,k])=>k-i>d*3),fromRight=main.at(-1)?.[0]>.82*w,head=fromRight?main.at(-1):main[0];
 if(!head||!fromRight&&head[1]>.18*w||head[1]-head[0]>step*1.45||main.filter(a=>a[0]>.08*w&&a[0]<.81*w).length>5)return [];
 const mid=Math.round((head[0]+head[1])/2),l=Math.max(0,mid-Math.round(step*.76)),z=Math.min(w,mid+Math.round(step*.76));
 if(head[0]-l<0)return [];
 const yp=new Uint32Array(H);for(let j=0;j<H;j++)for(let i=l;i<z;i++)yp[j]+=ink(i,j);
 const ranges=[];for(let j=2;j<H;j++)if(yp[j]>1){
  if(!ranges.length||j-ranges.at(-1)[1]>step*.065)ranges.push([j,j+1]);else ranges.at(-1)[1]=j+1
 }
 const rows=ranges.filter(a=>a[1]-a[0]>step*.12);if(!rows.length||rows[0][0]>.085*H)return [];
 let end=rows[0][1];for(const [u,v] of rows.slice(1)){if(u-end>step*.82)break;end=v}
 const start=rows[0][0],height=end-start;if(height<.21*H)return [];
 const hz=rhythm(yp.subarray(start,end),Math.round(height/(1.35*step)),Math.ceil(height/(.92*step)));
 if(!hz.step||hz.score<.19||main.some(q=>q[0]>.70*w&&q[1]<head[0]&&head[0]-q[1]<2*step))return [];
 const separate=rows.filter(a=>a[1]<=end&&a[1]-a[0]>step*.3);
 if(Math.abs(separate.length-hz.step)===1&&separate.every(([u,v],i)=>v-u<step*1.22&&(!i||u-separate[i-1][0]>=step*.62&&u-separate[i-1][0]<=step*1.45)))hz.step=separate.length;
 const pitch=height/hz.step,top=Math.max(0,start-Math.round(.08*pitch)),bottom=Math.min(H,end+Math.round(.09*pitch));
 const div=Array.from({length:hz.step+1},(_,j)=>Math.round(top+(bottom-top)*j/hz.step));
 if(separate.length===hz.step&&separate.every(([a,b])=>b-a<step*1.24)){
  for(let i=1;i<separate.length;i++)div[i]=Math.round((separate[i-1][1]+separate[i][0])/2)
 }
 const hist=new Uint32Array(w);
 for(let j=div[2];j<bottom;j++)for(let i=l;i<z;i++)hist[i]+=ink(i,j);
 let seam=mid,sc=Infinity;
 for(let i=mid-Math.floor(step*.17);i<=mid+step*.17;i++){
  let v=hist[i]+.5*(hist[i-1]+hist[i+1])+.28*(i-mid)**2;
  if(v<sc){sc=v;seam=i}
 }
 const boxes=div.slice(1).map((v,k)=>{
  const u=div[k];let a=0,b=0,c=0,min=z,max=l;
  for(let j=u;j<v;j++)for(let i=l;i<z;i++)if(ink(i,j)){
   if(i<seam)a++;else b++;if(Math.abs(i-seam)<step*.05)c++;
   min=Math.min(min,i);max=Math.max(max,i);
  }
  return {u,v,a,b,c,min,max}
 });
 const split=boxes.findIndex((q,k)=>k>0&&q.max-q.min>step*1.20&&q.c<(q.a+q.b)*.043);
 if(split<1||split+2>boxes.length)return [];
 const tail=boxes.slice(split);
 if(tail.filter(q=>q.a+q.b>0&&q.c/(q.a+q.b)<.05).length<tail.length*.72)return [];
 const header=boxes.slice(0,split),pad=Math.round(step*.055);
 const group=(rows,from,to)=>rows.map(q=>[x+from,t+q.u,x+to,t+q.v]);
 // 一、二等薄笔字可落在阈值以下，只在同一小注的两个实字之间保留。
 const occupied=(q,i,key)=>q[key]>step*1.02||q[key]>step*.35&&tail[i-1]?.[key]>step&&tail[i+1]?.[key]>step;
 const right=group(tail.filter((q,i)=>occupied(q,i,'b')),seam,Math.min(w,z+pad));
 const left=group(tail.filter((q,i)=>occupied(q,i,'a')),Math.max(0,l-pad),seam);
 if(right.length<2||!left.length)return [];
 return [group(header,Math.max(l,mid-Math.round(step*.58)),Math.min(z,mid+Math.round(step*.58))),right,left]
}
// 人物题注常有一行大字题名，随后分两列小注。标题、右注和左注各自分组。
function printedSpread(input){
 const parts=leaves(input);if(!parts.length)return;
 const cols=parts.map(p=>caption(input,p));if(!cols.some(t=>t.length))return;
 const cells=[],ends=[];
 for(const [i,p] of parts.entries()){
  let groups=cols[i];
  if(!groups.length){
   const s=mask(input,{b:[p.x,p.t,p.r,p.b],white:false});
   if(s.white||s.density<.035)continue;
   groups=columns(s).map(col=>split(s,col).map(([l,u,r,v])=>[l+s.x,u+s.y,r+s.x,v+s.y]))
  }
  for(const group of groups)if(group.length){
   for(const b of group)cells.push({b});
   ends.push(cells.length)
  }
 }
 if(cells.length&&cells.length<=4601)return {cells,ends,rows:cells.length,tone:'ink'}
}
// 碎拓常被纸白割断，单一连通域会选中装裱。用暗点分布找左右等高的两块拓面。
function fragments({gray,w,h}){
 if(Math.min(w,h)<320)return;
 const pitch=Math.max(1,Math.floor(Math.max(w,h)/640)),counts=new Float64Array(w);
 for(let y=Math.floor(.17*h);y<h*.83;y+=pitch)for(let x=0;x<w;x++)if(gray[y*w+x]<105)counts[x]++;
 const bands=(a,min,gap)=>{
  const spans=[];
  for(let k=0;k<a.length;k++)if(a[k]>min){
   if(!spans.length||k-spans.at(-1)[1]>gap)spans.push([k,k+1]);else spans.at(-1)[1]=k+1
  }
  return spans
 };
 const xs=bands(mean(counts,Math.ceil(w*.003)),h*.11/pitch,w*.02).filter(([l,r])=>r-l>w*.21&&r-l<w*.48&&l>.016*w&&r<.984*w);
 if(xs.length!==2||xs[0][1]<w*.37||xs[1][0]>w*.64)return;
 const found=[];
 for(const [l,r] of xs){
  const col=new Float64Array(h);let ink=0,paper=0;
  for(let j=0;j<h;j++)for(let i=l;i<r;i+=pitch)if(gray[j*w+i]<105)col[j]++;
  const spans=bands(col,(r-l)*.115/pitch,h*.018).filter(([a,b])=>b-a>h*.40&&a>h*.06&&b<h*.94);
  if(spans.length!==1)return;
  const [[a,b]]=spans;
  for(let y=a;y<b;y+=pitch)for(let x=l;x<r;x+=pitch){
   const v=gray[y*w+x];ink+=+(v<105);paper+=+(v>185)
  }
  const n=(r-l)*(b-a)/pitch**2;
  if(ink/n<.22||paper/n<.225||ink/n>.77)return;
  found.push({b:[l,a,r,b],white:true})
 }
 const [p,q]=found.map(o=>o.b);
 if(Math.abs(p[1]-q[1])+Math.abs(p[3]-q[3])>.08*h||Math.abs(p[2]-p[0]-q[2]+q[0])>.07*w)return;
 return found.reverse()
}
function layout(input){
 const spread=printedSpread(input);if(spread)return spread;
 if(input.w<12||input.h<12)return {cells:[],ends:[],rows:0,tone:'ink'};
 let boxes=locate(input);
 if(boxes.length===1&&!boxes[0].white)boxes=fragments(input)||boxes;
 const parts=boxes.map(p=>mask(input,p)),cells=[],ends=[];
 for(const s of parts){
  const cols=columns(s);
  for(const [i,col] of cols.entries()){
   const list=split(s,col);
   if(!list.length||shortMargin(s,cols,i,list))continue;
   for(const [x,y,r,b] of list)cells.push({b:[x+s.x,y+s.y,r+s.x,b+s.y]});
   if(cells.length>4601)throw Error("整页估计超过 4601 格，请缩小阅读范围。");
   ends.push(cells.length)
  }
 }
 return {cells,ends,rows:cells.length,tone:parts.filter(s=>s.white).length>=parts.length/2?'white':'ink'}
}

root.HanPage={scan,layout};})(globalThis);

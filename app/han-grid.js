/* 原图取样和候选排序均在本机进行。参考、识别、试读、人工收字各有独立字段。 */
((g)=>{
'use strict';
const {need}=g.Edition;
const safe=c=>typeof c==='string'&&[...c].length===1&&!/[\s\p{C}□_〔〕⟦⟧]/u.test(c);
const lead=c=>c.pp?[...c.pp.chars][0]:'';
const readings=c=>[c.s,c.s2,c.a,!c.pp?.weak&&lead(c)].filter(Boolean);
function invalidate(h,first,count){
 delete h.lines;
 for(const c of h.cells.slice(first,first+count))delete c.near;
 for(const c of h.cells)if(c.pp&&c.pp.first<first+count&&c.pp.last>first)delete c.pp
}
// 双读或整段识别有分歧时，缺字仍然留缺。
const read=c=>c.ok||(c.r==='_'?'':c.r||(new Set(readings(c)).size===1?readings(c)[0]:'□'));
const preview=c=>c.ok||c.t||read(c);
function clip(u,pw,ph){
 const [x,y,w,h]=u.box,l=Math.floor(x*pw),t=Math.floor(y*ph);
 return [l,t,Math.min(pw,Math.ceil((x+w)*pw))-l,Math.min(ph,Math.ceil((y+h)*ph))-t]
}
function scan(cv,forced){
 const {width:w,height:h}=cv,rgba=cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
 // 纸色很暗时仍可能是深墨。先比较中间色两侧的反差，缺乏明显偏向时才用绝对亮度。
 const hist=new Uint32Array(256);
 let n=0;
 const stride=4*Math.max(1,Math.floor(w*h/20000));
 for(let i=0;i<rgba.length;i+=stride){hist[rgba[i+3]<120?255:rgba[i+1]]++;n++}
 const quantile=q=>{let p=0;for(let k=n*q;k>0;)k-=hist[p++];return p-1};
 const mid=quantile(.5),deep=mid-quantile(.05),pale=quantile(.95)-mid;
 const negative=Math.abs(deep-pale)>=18?pale>deep:mid<=127;
 const tone=forced||(negative?'white':'ink'),white=tone==='white';
 const ink=new Uint8Array(w*h),x=new Float64Array(w),y=new Float64Array(h);
 for(let k=0,i=0;i<h;i++)for(let j=0;j<w;j++,k++){
  const a=k*4,l=(rgba[a]+2*rgba[a+1]+rgba[a+2])/4,v=Math.max(0,(white?l:255-l)*rgba[a+3]/255-12);
  ink[k]=v;x[j]+=v;y[i]+=v
 }
 return {w,h,ink,x,y,tone}
}
// 求墨迹周期。用投影谷微调字界，保留手动等分模式供留白、缩进或破损的版面使用。
function period(a){
 const n=a.length,mean=a.reduce((s,v)=>s+v,0)/n;
 if(!mean||n<11)return n;
 const f=a.map((v,i)=>(v*2+(a[i-1]??v)+(a[i+1]??v))/4-mean);
 let best=0,step=n,prev=1,before=1;
 // 大字碑额在 2400 像素书影上可能每字数百像素，按实际轴长确定上限。
 for(let p=1;p<=Math.floor(n*.56);p++){
  let xx=0,yy=0,xy=0;
  for(let i=p;i<n;i++){const u=f[i],v=f[i-p];xy+=u*v;xx+=u*u;yy+=v*v}
  const r=xy/Math.sqrt(xx*yy||1);
  if(p>6&&prev>before&&prev>=r&&prev>.13){
   const score=prev/Math.pow(p-1,.28);
   if(score>best){best=score;step=p-1}
  }
  before=prev;prev=r
 }
 return step
}
function edges(a,count,fit=true,step=period(a)){
 const n=a.length;
 let lo=0,hi=n;
 if(fit){
  const threshold=a.reduce((s,v)=>s+v,0)/n*.25;
  while(lo<n&&a[lo]<=threshold)lo++;
  while(hi>lo&&a[hi-1]<=threshold)hi--;
  if(hi-lo<Math.max(4,count||1)){lo=0;hi=n}
  const margin=Math.round(Math.min(hi-lo,step)*.12);
  lo=Math.max(0,lo-margin);hi=Math.min(n,hi+margin)
 }
 const num=count||Math.max(1,Math.round((hi-lo)/step)),stride=(hi-lo)/num,marks=[lo];
 need(Number.isInteger(num)&&num>=1&&stride>=1,'行列数过大，字框不足一个像素。');
 for(let i=1;i<num;i++){
  const at=lo+stride*i;
  let pos=Math.round(at),best=Infinity;
  if(fit)for(let j=Math.ceil(at-.24*stride);j<=at+.24*stride;j++){
   const cost=(a[j]+a[j-1]+1)*(1+5*((j-at)/stride)**2);
   if(cost<best){best=cost;pos=j}
  }
  marks.push(Math.max(marks[i-1]+1,Math.min(hi-(num-i),pos)))
 }
 marks.push(hi);return marks
}
// 狭长的单行/单列。排除中间有明显分栏的情况，用字缝墨量和相邻间距共同决定分界。
function strip(data,vert){
 const {w,h,ink}=data,s=vert?w:h,n=vert?h:w;
 if(!ink||s<14||n<3*s)return null;
 const hist=new Uint32Array(256);
 for(const v of ink)hist[v]++;
 let bg=0,dark=255;
 for(let t=ink.length*.5;t>0;)t-=hist[bg++];
 for(let t=ink.length*.04;t>0;)t-=hist[dark--];
 if(dark-bg<14)return null;
 const cross=new Float64Array(s),along=new Float64Array(n),cutoff=bg+.12*(dark-bg);
 const edge=Math.floor(s*.06);
 let mass=0;
 for(let i=0;i<n;i++)for(let j=edge;j<s-edge;j++){
  const v=Math.max(0,ink[vert?i*w+j:j*w+i]-cutoff);
  along[i]+=v;cross[j]+=v;mass+=v
 }
 if(!mass)return null;
 // 行草字幅窄而边白多时，不能把整幅宽度当成字距。
 let left=0,right=s;
 for(let m=.025*mass;m>0;)m-=cross[left++];
 for(let m=.025*mass;m>0;)m-=cross[--right];
 const pitch=Math.max(.6*s,Math.min(.92*s,1.32*(right-left+2)));
 const gap=Math.max(1,Math.round(.05*s));
 for(let j=Math.floor(s*.23);j+gap<s*.77;j++){
  let band=0;for(let t=j;t<j+gap;t++)band+=cross[t];
  if(band/gap<.13*mass/s){
   let left=0;for(let t=0;t<j;t++)left+=cross[t];
   if(left>.18*mass&&left<.82*mass)return null
  }
 }
 const sum=new Float64Array(n+1),cost=new Float64Array(n+1).fill(Infinity),prev=new Int32Array(n+1);
 for(let i=0;i<n;i++)sum[i+1]=sum[i]+along[i];
 cost[0]=0;
 const radius=Math.max(1,Math.round(.032*s)),a=Math.max(radius*3,Math.floor(pitch*.49)),b=Math.ceil(s*1.7);
 for(let i=a;i<=n;i++){
  if(i<n&&n-i<a)continue;
  const near=r=>(sum[i+r]-sum[i-r])/(2*r)*n/mass;
  const boundary=i===n?0:(near(radius)+.25*near(3*radius));
  for(let j=Math.max(0,i-b);j<=i-a;j++){
   const trial=cost[j]+boundary-.28+2.4*((i-j)/pitch-1)**2;
   if(trial<cost[i]){cost[i]=trial;prev[i]=j}
  }
 }
 if(!Number.isFinite(cost[n]))return null;
 const marks=[n];for(let i=n;i;i=prev[i])marks.push(prev[i]);
 return marks.reverse()
}
function grid(data,dir,cols,rows,fit=true){
 const vert=dir==='v',x=vert?data.x:data.y,y=vert?data.y:data.x;
 const marks=fit&&!cols&&!rows&&strip(data,vert);
 const a=marks?[0,x.length]:edges(x,cols,fit),b=marks||edges(y,rows,fit);
 cols=a.length-1;rows=b.length-1;
 need(cols*rows<=5000,'超过 5000 格。请先框选一块正文，或减少行列数。');
 const cells=[];
 for(let i=0;i<cols;i++){
  const c=vert?cols-i-1:i;
  for(let j=0;j<rows;j++)cells.push({b:vert?[a[c],b[j],a[c+1],b[j+1]]:[b[j],a[c],b[j+1],a[c+1]]})
 }
 return {dir,cols,rows,cells}
}
function reference(s,cols,rows,ends){
 if(ends)cols=ends.length;
 const lines=s.replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n');
 need(lines.length===cols,'应有 '+cols+' 行，实际 '+lines.length+' 行。请按阅读顺序每列或每行单独换行。');
 return lines.flatMap((line,i)=>{
  const row=[...line.replace(/[ 　]/gu,'_')];
  const count=ends?ends[i]-(ends[i-1]||0):rows;
  need(row.length===count,'第 '+(i+1)+' 行有 '+row.length+' 格，应有 '+count+' 格。缺字填 □，空位填 _。');
  need(row.every(c=>!/\p{C}/u.test(c)),'请去掉制表符或不可见字符。');return row
 })
}
// 在网格内按字框几何对位，遇到一格多字或跨格证据不足就留空。
function align(h,out){
 const placed=new Map(),buckets=new Map();
 const bucket=([x,y,r,b],fn)=>{for(let j=y>>6;j<=(b-1)>>6;j++)for(let i=x>>6;i<=(r-1)>>6;i++)fn(j*100+i)};
 h.cells.forEach((c,i)=>bucket(c.b,k=>{if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(i)}));
 for(const word of out.words||[]){
  const boxes=word.glyphs?.length?word.glyphs:[[word.start,word.end,...word.box]];
  for(const [s,e,x,y,r,b] of boxes){
   const char=out.text.slice(s,e);
   if(!safe(char)||x<0||y<0||r>h.w||b>h.h||b<=y||r<=x)continue;
   const list=buckets.get(((y+b)>>7)*100+((x+r)>>7))||[],hits=[];
   for(const i of list){
    const [l,t,right,bot]=h.cells[i].b;
    if(x+r<l*2||x+r>=2*right||y+b<2*t||y+b>=2*bot)continue;
    const area=(Math.min(right,r)-Math.max(l,x))*(Math.min(bot,b)-Math.max(t,y));
    if(area>=.6*(r-x)*(b-y))hits.push(i)
   }
   if(hits.length===1)placed.set(hits[0],placed.has(hits[0])?'':char)
  }
 }
 return new Map([...placed].filter(([,c])=>c))
}
// 归一化墨量分布，少量平移取最相近者。此分数不是正确率。
const N=14;
function feature({w,ink},[x,y,r,b]){
 const f=new Float32Array(N*N);
 let sum=0,ss=0,max=0;
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  let v=0;
  for(const dj of [.25,.75])for(const di of [.25,.75])
   v+=ink[Math.floor(y+(j+dj)*(b-y)/N)*w+Math.floor(x+(i+di)*(r-x)/N)];
  f[j*N+i]=v/4;sum+=v/4;max=Math.max(max,v/4)
 }
 const mean=sum/f.length;
 for(let i=0;i<f.length;i++){f[i]-=mean;ss+=f[i]*f[i]}
 if(max<18||Math.sqrt(ss/f.length)<6)return null;
 for(let i=0;i<f.length;i++)f[i]/=Math.sqrt(ss);
 return f
}
// 大幅碑帖的细线在稀疏采样时容易被跳过。另取墨量中间 97% 的范围，累加所有像素。
function aligned({w,ink},[x,y,r,b]){
 const f=new Float32Array(N*N),dx=r-x,dy=b-y;
 const cols=new Float32Array(dx),rows=new Float32Array(dy);
 let mass=0,lo=255,hi=0;
 for(let j=y;j<b;j++)for(let i=x;i<r;i++){
  const v=ink[j*w+i];lo=Math.min(lo,v);hi=Math.max(hi,v)
 }
 if(hi<18||hi-lo<12)return null;
 const bg=lo+.22*(hi-lo);
 for(let j=y;j<b;j++)for(let i=x;i<r;i++){
  const v=Math.max(0,ink[j*w+i]-bg);
  cols[i-x]+=v;rows[j-y]+=v;mass+=v
 }
 function range(a){
  let start=0,end=a.length;
  for(let v=mass*.015;v>0;)v-=a[start++];
  for(let v=mass*.015;v>0;)v-=a[--end];
  return [start-1,Math.max(1,end-start+2)]
 }
 const [l,ww]=range(cols),[t,hh]=range(rows);
 const sx=(N-2)/ww,sy=(N-2)/hh;
 let sum=0,ss=0;
 for(let j=y+t;j<y+t+hh;j++)for(let i=x+l;i<x+l+ww;i++){
  const v=ink[j*w+i]-bg;if(v<=0)continue;
  const u=(i-x-l+.5)*sx+.5,z=(j-y-t+.5)*sy+.5,a=Math.floor(u),iy=Math.floor(z),k=iy*N+a;
  const fx=u-a,fy=z-iy;
  f[k]+=v*(1-fx)*(1-fy);f[k+1]+=v*fx*(1-fy);
  f[k+N]+=v*(1-fx)*fy;f[k+N+1]+=v*fx*fy;sum+=v
 }
 const mean=sum/f.length;
 for(let i=0;i<f.length;i++){f[i]-=mean;ss+=f[i]*f[i]}
 if(!ss||Math.sqrt(ss/f.length)*sx*sy<6)return null;
 for(let i=0;i<f.length;i++)f[i]/=Math.sqrt(ss);
 return f
}
function sample(data,b,budget){
 const f=feature(data,b);
 // 某些旧项目有大量互相覆盖的手框，限制重复遍历像素的开销。
 if(budget&&(budget.left-=(b[2]-b[0])*(b[3]-b[1]))<0)return f;
 if(Math.min(b[2]-b[0],b[3]-b[1])<28)return f;
 const ink=aligned(data,b);
 if(f&&ink)f.aligned=ink;
 return f||ink
}
function similarity(a,b){
 let best=-1;
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  let s=0;
  for(let j=Math.max(0,-dy);j<N-Math.max(0,dy);j++){
   const end=j*N+N-Math.max(0,dx);
   for(let k=j*N+Math.max(0,-dx);k<end;k++)s+=a[k]*b[k+dy*N+dx]
  }
  best=Math.max(best,s)
 }
 return best
}
function shape(f,pool,limit=5){
 if(!f)return [];
 const best=new Map();
 for(const item of pool){
  if(!item.f||!safe(item.ch))continue;
  let score=similarity(f,item.f);
  if(f.aligned&&item.f.aligned)score=.25*score+.75*similarity(f.aligned,item.f.aligned);
  if(score>0&&score>(best.get(item.ch)?.score??-1))best.set(item.ch,{...item,score})
 }
 return [...best.values()].sort((a,b)=>b.score-a.score).slice(0,limit)
}
// 以当前试读为检索条件。例证始终只读其他位置的字样、对照稿、OCR，不能用试读自证。
function context(h,at,useTrials=true){
 const q=h.cells,query=useTrials?preview:read,rank=new Map(),doc=q.map(read);
 for(let k=0;k<q.length;k++){
  const ch=doc[k];if(k===at||!safe(ch)||!/[\p{L}\p{N}]/u.test(ch))continue;
  function match(d){
   let i=0;
   while(i<5){
    const t=at+(i+1)*d,r=k+(i+1)*d;
    if(!q[t]||!q[r]||r===at||t===k||q[t].mini!==q[at].mini||q[r].mini!==q[k].mini||
       (q[at].mini&&position(h,t)[0]!==position(h,at)[0])||(q[k].mini&&position(h,r)[0]!==position(h,k)[0])||
       !safe(doc[r])||doc[r]!==query(q[t]))break;
    i++
   }
   return i
  }
  const l=match(-1),r=match(1);
  if(!l&&!r)continue;
  const score=l+r+(l&&r?2:0),old=rank.get(ch);
  if(!old||old.score<score)rank.set(ch,{ch,k,score,n:1,phrase:doc.slice(k-l,k).join('')+'【'+ch+'】'+doc.slice(k+1,k+1+r).join('')});
  else if(old.score===score)old.n++
 }
 return [...rank.values()].sort((a,b)=>b.score-a.score||b.n-a.n).slice(0,6)
}
// 位置从 1 开始。整页可每列不同字数，末格下标用半开区间存储。
function position(h,k){
 if(!h.ends)return [1+Math.floor(k/h.rows),1+k%h.rows];
 let lo=0,hi=h.ends.length;
 while(lo<hi){const mid=(lo+hi)>>1;if(h.ends[mid]<=k)lo=mid+1;else hi=mid}
 return [lo+1,1+k-(h.ends[lo-1]||0)]
}
function side(c){return c?.mini==='R'?'小字右行':c?.mini==='L'?'小字左行':''}
function csv(h){
 const [x,y]=clip(h,h.pw,h.ph);
 const mini=h.cells.some(c=>c.mini);
 const field=s=>{let t=String(s??'');if(/^\s*[=+@-]/.test(t))t="'"+t;return '"'+t.replaceAll('"','""')+'"'};
 const header='原件SHA256,物理页,段号,页宽,页高,底色,方向,行或列,格,左,上,右,下,对照稿,整段OCR,模型,逐格模型,逐格甲,逐格乙,比对字体,字模候选,人工字样,试读,其他候选,标疑,校记,增强模型,增强首选,增强备选,增强弱读,同读起格,同读止格';
 return [header+(mini?',版面位置':''),...h.cells.map((c,i)=>[h.sha,h.page,h.id,h.pw,h.ph,h.tone==='white'?'黑底':'浅底',h.ends?'竖排分列':h.free?'手框':h.dir==='v'?'竖排':'横排',...position(h,i),...c.b.map((v,j)=>v+(j%2?y:x)),c.r,c.a,c.model,c.lang,c.s,c.s2,c.face,c.forms,c.ok,c.t,c.alt,c.flag?'是':'',c.note,c.pp?(c.pp.engine==='server'?'PP-OCRv5_server_rec':'PP-OCRv5_mobile_rec'):'',lead(c),c.pp?[...c.pp.chars].slice(1).join('／'):'',c.pp?.weak?'是':'',c.pp?c.pp.first+1:'',c.pp?.last,...(mini?[side(c)]:[])].map(field).join(','))].join('\r\n')
}
g.HanGrid={position,side,lead,invalidate,clip,scan,grid,reference,align,feature,sample,shape,context,readings,read,preview,safe,csv};
})(globalThis);

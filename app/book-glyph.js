// 仅在本机比较同一原件不同物理页的字样。只缓存图形特征与出处，绝不吸收校译稿、建议或语言模型生成的词。
((g)=>{
'use strict';
const N=1000000,W=16,H=18;
const strictLatin=t=>/^[a-zäöüßſA-ZÄÖÜ]{1,32}$/u.test(t);
const fold=s=>s.replaceAll('ſ','s');
const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
const union=(a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];
const rect=(w,i,j)=>w.glyphs.slice(i,j).map(r=>r.slice(2)).reduce(union);
const cleanPage=s=>Number.isSafeInteger(s?.page)&&s.page>0&&/^[a-f0-9]{64}$/.test(s.sha);
const check=(ok)=>{if(!ok)throw Error('同书字样与原件或取图范围不符。')};
const fraction=b=>Array.isArray(b)&&b.length===4&&b.every(t=>Number.isFinite(t)&&t>=0&&t<=1)&&b[2]>0&&b[3]>0&&b[0]+b[2]<=1.00001&&b[1]+b[3]<=1.00001;
function pixels(c){
 const {width:w,height:h}=c;
 check(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w<=4901&&h<=4901);
 const data=c.data||c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
 check(data.length===4*w*h);
 return {w,h,data}
}
// 只在 OCR 的真实框内去掉近乎全白的边缘。记录长宽与墨迹密度，每格计算前景覆盖率。
// 两边用完全相同的原图区域；位置偏一格时比较小幅平移后的距离，保留比例差。
function feature(im,b){
 const {w,h,data}=im;
 let [l,t,r,u]=b.map((n,i)=>Math.round(n*(i%2?h:w)/N));
 if(l<0||t<0||r>w||u>h||r-l<3||u-t<5||(r-l)*(u-t)>580000)return null;
 let left=r,top=u,right=l,bot=t,n=0;
 for(let y=t;y<u;y++)for(let x=l;x<r;x++){
  const p=4*(w*y+x);
  if(data[p+1]<152&&data[p+3]>120){
   left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x+1);bot=Math.max(bot,y+1);n++
  }
 }
 const dx=right-left,dy=bot-top;
 if(dx<3||dy<6||n<10||n>dx*dy*.985||n<dx*dy*.055)return null;
 const grid=new Uint8Array(W*H);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const x0=left+Math.floor(i*dx/W),x1=left+Math.ceil((i+1)*dx/W);
  const y0=top+Math.floor(j*dy/H),y1=top+Math.ceil((j+1)*dy/H);
  let ink=0;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   const p=(w*y+x)*4;ink+=Math.min(1,Math.max(0,(216-data[p+1])/158))*data[p+3]/255
  }
  grid[j*W+i]=Math.round(ink*255/((x1-x0)*(y1-y0)))
 }
 return {grid,ratio:dx/dy,density:n/(dx*dy),dy}
}
function distance(a,b){
 const fixed=.22*Math.abs(Math.log(a.ratio/b.ratio))+.07*Math.abs(a.density-b.density);
 let best=Infinity;
 for(const [sx,sy]of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){
  let d=0;
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
   const z=a.grid[y*W+x]-b.grid[(y+sy)*W+x+sx];d+=z*z
  }
  best=Math.min(best,Math.sqrt(d/((H-2)*(W-2)))/255+((sx||sy) ? .018 : 0))
 }
 return fixed+best
}
function create(sha){
 check(typeof sha==='string'&&/^[a-f0-9]{64}$/.test(sha));
 return {sha,entries:new Map(),words:new Map(),seen:new Set(),pages:new Set(),count:0}
}
function add(bank,choice,canvas){
 const {source,box,items}=choice;
 check(cleanPage(source)&&source.sha===bank.sha&&fraction(box));
 const id=source.page+'|'+box.join(',');
 if(bank.seen.has(id))return;
 const im=pixels(canvas);
 if(choice.review)check(im.w===choice.review.width&&im.h===choice.review.height);
 const next=[],whole=[];
 for(const row of g.WordChoice.groups(items).rows){
  const a=row[0];
  if(!strictLatin(a.text)||a.text.length!==a.glyphs.length||a.text.length<2)continue;
  const same=row.filter(t=>t.key===a.key&&t.glyphs.length===a.text.length);
  const strong=same.filter(t=>t.conf>=70);
  if(same.length<Math.max(5,Math.ceil(.8*items.length))||new Set(strong.map(t=>t.route%2)).size<2||
     new Set(same.map(t=>t.route>>2)).size<2||!g.GermanLM.attested(a.key))continue;
  // 多路同读仍只取一个实际字框，尽量避开单路异常分割。
  const centers=a.glyphs.map((_,i)=>[2,3,4,5].map(j=>median(same.map(t=>t.glyphs[i][j]))));
  const cost=v=>v.glyphs.reduce((s,b,i)=>s+centers[i].reduce((d,q,j)=>d+Math.abs(b[j+2]-q),0),0);
  const pick=strong.sort((u,v)=>cost(u)-cost(v)||v.conf-u.conf||u.route-v.route)[0];
  const word=pick.text;
  if(word.length<=24){
   const area=rect(pick,0,word.length),p=patch(im,area);
   if(p)whole.push({key:fold(word),f:descriptor(p),ref:{page:source.page,box,rect:area,word,route:pick.route,votes:same.length}})
  }
  for(let i=0;i<word.length;i++)for(let len=1;len<=Math.min(3,word.length-i);len++){
   const b=rect(pick,i,i+len),f=feature(im,b);
   if(f)next.push({key:fold(word.slice(i,i+len)),f,ref:{page:source.page,box,rect:b,word,index:i,route:pick.route,votes:same.length}})
  }
 }
 for(const entry of next){
  const {key}=entry;
  if(!bank.entries.has(key))bank.entries.set(key,[]);
  bank.entries.get(key).push(entry);bank.count++
 }
 for(const w of whole){
  if(!bank.words.has(w.key))bank.words.set(w.key,[]);
  bank.words.get(w.key).push(w)
 }
 bank.pages.add(source.page);bank.seen.add(id)
}
function target(bank,source,canvas){
 check(cleanPage(source)&&source.sha===bank.sha);
 const im=pixels(canvas);
 return {source,bank,im,widths:new Map(),cache:new Map(),pages:bank.pages.size-Number(bank.pages.has(source.page))}
}
// 同一套印刷中正文和小注通常有不同字号；同一物理页的多个相似字不重复投票。
function nearest(view,key,f){
 const candidates=view.bank.entries.get(key)||[],pages=new Map();
 // 原生框也可能吞进一个邻字。以其他页同形字的典型比例约束参照，
 // 并排除有完整内白缝的单字框，不能把并排两字当作一个样本。
 if(!view.widths.has(key)){
  const list=candidates.filter(w=>w.ref.page!==view.source.page);
  view.widths.set(key,list.length>=24?median(list.map(w=>w.f.ratio)):0)
 }
 const typical=view.widths.get(key);
 for(const t of candidates){
  if(typical&&Math.abs(Math.log(t.f.ratio/typical))>(key.length===1 ? .26 : .36))continue;
  if(key.length===1){
   let split=false;
   for(let i=3;i<W-3;i++){
    let ink=0;for(let j=0;j<H;j++)ink+=t.f.grid[j*W+i];
    if(ink<.05*255*H){split=true;break}
   }
   if(split)continue
  }
  if(t.ref.page===view.source.page||Math.abs(Math.log(f.dy/t.f.dy))>.60)continue;
  const loss=distance(f,t.f);
  if(!pages.has(t.ref.page)||loss<pages.get(t.ref.page).loss)pages.set(t.ref.page,{loss,ref:t.ref})
 }
 const v=[...pages.values()].sort((l,r)=>l.loss-r.loss||l.ref.page-r.ref.page).slice(0,3);
 if(v.length<2)return null;
 const matches=v.map(t=>({...t.ref,error:Math.round(t.loss*1000)}));
 return {key,matches,cost:Math.round(matches.reduce((s,t)=>s+t.error,0)/matches.length)}
}
function region(a,b){
 const x=a.key,y=b.key;
 if(!strictLatin(x)||!strictLatin(y)||x===y)return;
 let l=0,r=0;
 while(x[l]&&x[l]===y[l])l++;
 while(x.length-l>r&&y.length-l>r&&x.at(-r-1)===y.at(-r-1))r++;
 // 增、删字必须让双方解释相同的墨迹，故带上毗邻的一个实字，不为缺位虚拟字框。
 if(Math.min(x.length,y.length)===l+r){if(l>0)l--;else if(r>0)r--}
 const part=o=>{
  const end=o.key.length-r,letters=o.key.slice(l,end);
  if(!letters.length||letters.length>3)return;
  const boxes=o.members.filter(v=>v.glyphs.length===o.key.length).map(v=>rect(v,l,end));
  if(!boxes.length)return;
  const mid=[0,1,2,3].map(i=>median(boxes.map(z=>z[i])));
  const dist=b=>b.reduce((s,x,j)=>s+Math.abs(x-mid[j]),0);
  return {key:letters,box:boxes.sort((p,q)=>dist(p)-dist(q))[0]}
 };
 const old=part(a),alt=part(b);if(!old||!alt)return;
 const box=union(old.box,alt.box);
 return {index:l,box,old:old.key,alt:alt.key}
}
function compare(view,a,b){
 if(!view||view.pages<2)return;
 const roi=region(a,b);if(!roi)return;
 const cacheKey=[a.key,b.key,...roi.box].join('|');
 if(view.cache.has(cacheKey))return view.cache.get(cacheKey);
 const f=feature(view.im,roi.box);if(!f)return;
 const before=nearest(view,roi.old,f),after=nearest(view,roi.alt,f);
 let out;
 if(before&&after){
  const margin=before.cost-after.cost;
  const best=margin>0?after:before,other=margin>0?before:after;
  const decisive=best.cost<=455&&Math.abs(margin)>=52&&best.matches[1].error+16<other.matches[0].error;
  out={index:roi.index,rect:roi.box,before,after,margin,side:decisive?Math.sign(margin):0}
 }
 view.cache.set(cacheKey,out);return out
}
// 两种拼法都必须回到同一原生词框。取中的字框只用于比较原页墨迹，不按 OCR 票数推断字形。
function comparable(t){
 const a=t.before,b=t.after;
 if(typeof a!=='string'||typeof b!=='string'||!strictLatin(a)||!strictLatin(b)||a.length!==b.length||a.length<2||a.length>24)return false;
 const z=[...fold(a)].filter((c,i)=>c!==fold(b)[i]).length;
 return z>0&&z<=2&&z*2<=a.length
}
const chars=s=>fold(s.replace(/〔[^〕]*〕|⟦[^⟧]*⟧/gu,' ')).toLowerCase().match(/[\p{L}\p{N}]/gu)||[];
function locate(rows,base,s,x){
 const left=chars(s.text.slice(0,x.start)),right=chars(s.text.slice(x.end)),n=left.length,k=n+x.before.length;
 if(k+right.length>1600||base.length>1600)return;
 function find(w){
  const txt=left.concat(chars(w),right),matches=g.ReadingChoice.distance(txt,base,true),targets=[];
  let l=0,r=0;
  for(const [i,j]of matches){
   if(i===null||j===null)continue;
   if(i>=n&&i<k)targets.push(j);
   else if(txt[i]===base[j]){
    if(i>=n-22&&i<n)l++;
    if(i>=k&&i<k+22)r++
   }
  }
  if(l+r<6||n>=8&&l<3||right.length>=8&&r<3)return;
  const hits=rows.filter(([q])=>targets.filter(j=>j>=q.lo&&j<q.hi).length>=.74*Math.max(q.hi-q.lo,w.length));
  return hits.length===1?hits[0]:null
 }
 const a=find(x.before);
 return a&&a===find(x.after)?a:null
}
function letterTest(view,row,i,a,b){
 const issue={index:i,from:a,to:b,side:0};
 const candidates=[];
 for(const w of row){
  const box=w.glyphs[i].slice(2),[l,t,r,d]=box;
  // 过宽、完全重叠、白纸、墨块及极小碎片跳过。不虚构切字坐标。
  if((r-l)*w.key.length>2*(w.box[2]-w.box[0])||l>=r||d<=t)continue;
  const f=feature(view.im,box);
  if(!f||f.density>.94||f.density<.10||f.ratio<.16||f.ratio>1.35)continue;
  candidates.push({box,f,route:w.route})
 }
 const near=(x,y)=>[0,1].every(j=>(Math.min(x[j+2],y[j+2])-Math.max(x[j],y[j]))>=.63*Math.max(x[j+2]-x[j],y[j+2]-y[j]));
 const cluster=candidates.map(v=>candidates.filter(u=>near(u.box,v.box))).sort((x,y)=>y.length-x.length)[0];
 if(!cluster||cluster.length<Math.max(2,Math.ceil(row.length*.5))||new Set(cluster.map(x=>x.route%2)).size<2)
  return {...issue,status:'原生字框粘连或不稳'};
 const center=[0,1,2,3].map(j=>median(cluster.map(v=>v.box[j]))),cost=v=>v.box.reduce((s,t,j)=>s+Math.abs(t-center[j]),0);
 const best=cluster.sort((x,y)=>cost(x)-cost(y)||x.route-y.route)[0];
 const evidence={...issue,rect:best.box,route:best.route,routes:cluster.map(v=>v.route)};
 const before=nearest(view,a,best.f),after=nearest(view,b,best.f);
 if(!before||!after)return {...evidence,status:'其他页字样不足'};
 const margin=before.cost-after.cost,winner=margin>0?after:before,other=margin>0?before:after;
 const strong=winner.cost<=420&&Math.abs(margin)>=52&&winner.matches[1].error+16<other.matches[0].error;
 return {...evidence,before,after,margin,side:strong?Math.sign(margin):0,status:strong?'可区分':'字形接近'}
}
// 原框整词的横向灰度分布。只比较同字号附近的真实用例，绝不拼接字母造词。
const GW=48,GH=16;
function patch(im,rect){
 const {w,h,data}=im;
 const [l,t,r,b]=rect.map((n,i)=>Math.round(n*(i%2?h:w)/N));
 if(l<0||t<0||r>w||b>h||r-l<10||b-t<8||r-l>1500||b-t>360||(r-l)*(b-t)>220000)return;
 const grey=(x,y)=>{const i=4*(y*w+x);return Math.max(0,Math.min(1,(221-data[i+1])/171))*data[i+3]/255};
 const cols=new Uint16Array(r-l),rows=new Uint16Array(b-t);
 for(let y=t;y<b;y++)for(let x=l;x<r;x++)if(grey(x,y)>.43){cols[x-l]++;rows[y-t]++}
 const edges=(a,n)=>{
  let i=0,j=a.length;
  while(i<j&&a[i]<n)i++;while(j>i&&a[j-1]<n)j--;
  return [i,j]
 };
 const [x0,x1]=edges(cols,Math.max(2,Math.round((b-t)*.04))),[y0,y1]=edges(rows,Math.max(3,Math.round((r-l)*.026)));
 const dx=x1-x0,dy=y1-y0;
 if(dx<10||dy<8||dx/dy<.55||dx/dy>15)return;
 const pix=new Uint8Array(dx*dy);let mass=0;
 for(let y=0;y<dy;y++)for(let x=0;x<dx;x++){
  const i=y*dx+x;pix[i]=Math.round(grey(l+x0+x,t+y0+y)*255);mass+=pix[i]
 }
 const density=mass/(255*pix.length);
 if(density>.87||density<.08)return;
 return {x:l+x0,y:t+y0,dx,dy,pix,density}
}
function descriptor(p){
 const {dx,dy,pix,density}=p,grid=new Uint8Array(GW*GH);
 for(let j=0;j<GH;j++)for(let i=0;i<GW;i++){
  const x0=Math.floor(i*dx/GW),x1=Math.ceil((i+1)*dx/GW),y0=Math.floor(j*dy/GH),y1=Math.ceil((j+1)*dy/GH);
  let sum=0;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)sum+=pix[y*dx+x];
  grid[j*GW+i]=Math.round(sum/((x1-x0)*(y1-y0)))
 }
 return {grid,ratio:dx/dy,dy,density}
}
function wordLoss(a,b){
 // 限制列错位在两个网格内，少量让位给磨损与铅字间距。匹配必须覆盖两端。
 let best=Infinity;
 for(let off=-1;off<=1;off++){
  let last=new Float32Array(GW+1).fill(Infinity),row=new Float32Array(GW+1);
  last[0]=0;
  for(let i=1;i<=GW;i++){
   row.fill(Infinity);
   for(let j=Math.max(1,i-2);j<=Math.min(GW,i+2);j++){
    let d=0;
    for(let y=1;y<GH-1;y++){
     const delta=a.grid[y*GW+i-1]-b.grid[(y+off)*GW+j-1];
     d+=delta*delta
    }
    row[j]=Math.min(last[j-1],row[j-1]+.08,last[j]+.08)+Math.sqrt(d/(GH-2))/255
   }
   const z=last;last=row;row=z
  }
  best=Math.min(best,last[GW]/GW+Math.abs(off)*.013)
 }
 return best+.08*Math.abs(Math.log(a.ratio/b.ratio))+.055*Math.abs(a.density-b.density)
}
// 只向复读提供同原件、目标页之外的近例。单侧样本只提供距离，不直接定字。
function wordSample(view,box,word){
 if(!view?.bank?.words?.has(word)||!strictLatin(word))return;
 return inspectWhole(view,patch(view.im,box),word,'')?.before
}
function inspectWhole(view,p,a,b){
 if(!p||!view.bank.words)return;
 const f=descriptor(p);
 const near=key=>{
  const votes=new Map();
  for(const q of view.bank.words.get(key)||[]){
   if(q.ref.page===view.source.page||Math.abs(Math.log(q.f.dy/f.dy))>.5||Math.abs(Math.log(q.f.ratio/f.ratio))>.52)continue;
   const error=Math.round(1000*wordLoss(f,q.f));
   if(!votes.has(q.ref.page)||votes.get(q.ref.page).error>error)votes.set(q.ref.page,{...q.ref,error})
  }
  const matches=[...votes.values()].sort((x,y)=>x.error-y.error||x.page-y.page).slice(0,3);
  return {key,matches,cost:matches.length>=2?Math.round((matches[0].error+matches[1].error)/2):null}
 };
 const before=near(a),after=near(b);
 if(before.cost==null||after.cost==null)return {before,after,side:0,status:'整词两侧样本不足'};
 const margin=before.cost-after.cost,w=margin>0?after:before,other=margin>0?before:after;
 const side=w.cost<=348&&Math.abs(margin)>=28&&w.matches[1].error+6<other.matches[0].error?Math.sign(margin):0;
 return {before,after,margin,side,status:side?'整词较近':'整词差异不足'}
}
// 沿着墨迹最稀的路径分开相邻字母。界线是估计值，不当作原识别器的实测字框。
function seam(p,mid,span){
 const {dx,dy,pix}=p,L=Math.max(1,Math.floor(mid-span)),R=Math.min(dx-1,Math.ceil(mid+span)),w=R-L+1;
 if(w<2)return;
 let prev=new Float32Array(w),next=new Float32Array(w);
 const back=new Int8Array(w*dy);
 const ink=(i,y)=>Math.min(pix[y*dx+i],pix[y*dx+i-1])/255;
 for(let y=0;y<dy;y++){
  for(let x=0;x<w;x++){
   let v=prev[x],dir=0;
   if(x&&prev[x-1]+.12<v){v=prev[x-1]+.12;dir=-1}
   if(x+1<w&&prev[x+1]+.12<v){v=prev[x+1]+.12;dir=1}
   back[y*w+x]=dir;next[x]=v+ink(L+x,y)+.23*((L+x-mid)/span)**2
  }
  const z=prev;prev=next;next=z
 }
 const path=new Array(dy);let x=prev.indexOf(Math.min(...prev)),sum=0,through=0,max=0;
 for(let y=dy-1;y>=0;y--){
  path[y]=L+x;const v=ink(path[y],y);sum+=v;
  through=v>.5?through+1:0;max=Math.max(max,through);
  x+=back[y*w+x]
 }
 return {path,cross:Math.round(1000*sum/dy),longest:max}
}
function findSeams(view,p,a,b){
 if(!p||p.dx<6*a.length||p.dy<14||p.dy>260||p.density>.8)return;
 const width=c=>{
  const id='advance:'+c+':'+p.dy;
  if(!view.widths.has(id)){
   const samples=(view.bank.entries.get(c)||[]).filter(x=>x.ref.page!==view.source.page&&Math.abs(Math.log(x.f.dy/p.dy))<.66);
   view.widths.set(id,samples.length>=4?median(samples.map(t=>t.f.ratio*t.f.dy)) : 0)
  }
  return view.widths.get(id)||p.dy*(/[WM]/.test(c)?1.1:/[ilft]/.test(c)? .34 : .5)
 };
 const weights=[...a].map((c,i)=>(width(c)+width(b[i]))*.5),scale=p.dx/weights.reduce((s,t)=>s+t,0);
 const cuts=[];let x=0;
 for(let i=0;i<a.length-1;i++){
  x+=weights[i]*scale;
  const cut=seam(p,x,Math.min(weights[i],weights[i+1])*scale*.39);if(!cut)return;
  cuts.push(cut)
 }
 return cuts
}
function splitLetter(p,cuts,i){
 const {dx,dy,pix}=p;
 const left=cuts[i-1]?.path,right=cuts[i]?.path;
 const x0=left?Math.min(...left):0,x1=right?Math.max(...right):dx,w=x1-x0;
 if(w<5||w>dy*1.9)return;
 const data=new Uint8Array(w*dy*4).fill(255);
 for(let y=0;y<dy;y++){
  const lo=left?.[y]??0,hi=right?.[y]??dx;
  if(hi-lo<3)return;
  for(let x=lo;x<hi;x++)data[4*((x-x0)+y*w)+1]=255-pix[y*dx+x]
 }
 return feature({data,w,h:dy},[0,0,N,N])
}
function inspectSplit(view,p,a,b,letters){
 const cuts=findSeams(view,p,a,b);if(!cuts)return;
 const parts=[],sides=new Set();let touching=false;
 for(const {index:i,from,to}of letters){
  const boundaries=[cuts[i-1],cuts[i]].filter(Boolean),risk=Math.max(...boundaries.map(q=>q.cross));
  const joined=risk>=32;touching||=joined;
  const piece={index:i,from,to,cross:risk,joined,side:0};parts.push(piece);
  if(risk>390||boundaries.some(c=>c.longest>p.dy*.32)){piece.status='界线穿墨过多';continue}
  const f=splitLetter(p,cuts,i);
  if(!f||f.density>.92||f.density<.1){piece.status='分离后残墨不足';continue}
  const before=nearest(view,from,f),after=nearest(view,to,f);
  if(!before||!after){piece.status='分离后缺少异页字样';continue}
  const margin=before.cost-after.cost,w=margin>0?after:before,other=margin>0?before:after;
  const side=w.cost<=410&&Math.abs(margin)>=56&&w.matches[1].error+14<other.matches[0].error?Math.sign(margin):0;
  if(side)sides.add(side);
  Object.assign(piece,{before,after,margin,side,status:side?'分离后可辨':'分离后仍接近'})
 }
 return {bounds:[p.x,p.y,p.dx,p.dy],cuts,parts,touching,side:sides.size===1?[...sides][0]:0,conflict:sides.size>1}
}
function inspectVariant(view,s,choice,x){
 const abstain=decision=>({decision,recommend:'',side:0});
 if(!comparable(x))return abstain('不适合逐字比较');
 if(!view||view.pages<2||!choice?.items?.length)return abstain('缺少本书异页字样或原框');
 check(s.sha===view.source.sha&&s.page===view.source.page&&s.sha===choice.source.sha&&choice.source.page===s.page&&
  fraction(choice.box)&&Number.isSafeInteger(x.start)&&x.start>=0&&x.end===x.start+x.before.length&&s.text.slice(x.start,x.end)===x.before);
 if(choice.review)check(view.im.w===choice.review.width&&view.im.h===choice.review.height);
 if(view.items!==choice.items){
  const {rows,base}=g.WordChoice.groups(choice.items);
  view.items=choice.items;view.words=rows;view.base=chars(choice.items[base].text)
 }
 const row=locate(view.words,view.base,s,x);
 if(!row)return abstain('无法唯一定位原词');
 const a=fold(x.before),b=fold(x.after),votes=new Map(),letters=[];
 for(const w of row){
  if(!votes.has(w.key))votes.set(w.key,[]);
  votes.get(w.key).push(w.route)
 }
 const ocr=[...votes].map(([word,routes])=>({word,n:routes.length,routes})).sort((x,y)=>y.n-x.n);
 const usable=row.filter(w=>w.glyphs.length===a.length&&w.key.length===a.length);
 if(!usable.length)return abstain('原生字框长度不符');
 const wordRect=usable.map(w=>w.box).reduce(union);
 for(let i=0;i<a.length;i++)if(a[i]!==b[i])letters.push(letterTest(view,usable,i,a[i],b[i]));
 const sides=new Set(letters.map(v=>v.side).filter(Boolean)),native=sides.size===1?[...sides][0]:0;
 const mid=[0,1,2,3].map(j=>median(usable.map(w=>w.box[j])));
 const delta=w=>w.box.reduce((s,x,j)=>s+Math.abs(x-mid[j]),0);
 const sample=usable.slice().sort((x,y)=>delta(x)-delta(y)||x.route-y.route)[0];
 const p=patch(view.im,sample.box),whole=inspectWhole(view,p,a,b),split=inspectSplit(view,p,a,b,letters);
 // 分离与原字框共用像素。两者一致也不当作两票。遇相反强证据保持待辨。
 const votesInk=new Set([native,split?.side,whole?.side].filter(Boolean));
 const contested=votesInk.size>1||sides.size>1||split?.conflict;
 const side=!contested&&votesInk.size===1?[...votesInk][0]:0;
 const ocrSide=[a,b].map(k=>new Set((votes.get(k)||[]).map(q=>q%2)).size===2);
 const parallel=!!(Number.isSafeInteger(x.refStart)&&Number.isSafeInteger(x.refEnd)&&x.refStart>=x.ref?.start&&x.refEnd===x.refStart+x.after.length&&x.refEnd-x.ref.start<=x.ref.quote?.length&&x.left>=3&&x.right>=3&&x.left+x.right>=7&&x.ref?.quote&&x.ref.quote.slice(x.refStart-x.ref.start,x.refEnd-x.ref.start)===x.after);
 let decision=contested?'残字互相冲突':!side?'残字不足':side>0?'字形偏向异读':'字形偏向本书',recommend='';
 if(side){
  const against=ocrSide[side>0?0:1],support=ocrSide[side>0?1:0];
  if(against)decision='字形与识别有分歧';
  else if(parallel&&side<0)decision='字形与参照有分歧';
  else if(parallel&&support&&side>0){decision='原图与参照同向 · 待核';recommend=x.after}
  else if(!parallel&&support&&side<0)decision='字形与识别支持本书'
 }
 return {decision,recommend,side,native,whole,split,sampleRect:sample.box,dimensions:[view.im.w,view.im.h],parallel,ocr,letters,source:choice.source,area:choice.box,wordRect,pages:view.pages}
}
// 同段复现逐处独立看图，平行引文不能从一处挪给另一处。
function repeats(text,x){
 if(!comparable(x))return [];
 const out=[];
 for(const m of text.matchAll(/\p{L}+/gu))if(m[0]===x.before&&m.index!==x.start&&Math.abs(m.index-x.start)<=240){
  out.push({before:x.before,after:x.after,start:m.index,end:m.index+m[0].length});if(out.length===4)break
 }
 return out
}
const names=Object.freeze({restore:'找回搁置的读法',discover:'补查了原先漏掉的候选',veto:'原图更支持底稿',keep:'暂留底稿',pass:'保留原建议'});
const variant=t=>fold(t).toLowerCase().replaceAll('th','t').replaceAll('ß','ss').replaceAll('ey','ei').replaceAll('ue','ü').replaceAll('ae','ä').replaceAll('oe','ö').replace(/ni(ss|s)$/u,'nis');
// 从最初的词框与已筛好的上下文取证。正反两个假设都计算同一组指标，不把本轮其他建议当成支持。
// 只复查先前因两边均有历史用例而搁置的真实异读，不能用新建议给自己投票。
function secondLook(frame,slot,p,alt,nearForm,rival){
 const {shape:s,before:a,after:b}=p;
 if(!s||s.side<0||p.held!=='alternative'||rival||!a.listed||!b.listed||b.freq<=0)return;
 const local=b.local>0,multi=b.models===2||b.inks>=2;
 const clear=s.side===1&&s.margin>=95;
 // 损坏的行末连字符有时只剩两个点。只比较词根加两种词尾的用例，不改行末或拼接两行。
 if(clear&&b.votes>=3&&b.models===2&&b.conf>=65&&/^[A-ZÄÖÜ]/.test(a.key)&&/^[a-zäöüß]/.test(b.key)){
  const prev=frame.doc.text.slice(0,slot.a.start).match(/([A-Za-zÄÖÜäöüßſ]{3,32})[-‐=:\u00ad][ \t]*\r?\n[ \t]*$/u);
  if(prev){
   const stem=fold(prev[1]),good=g.GermanLM.freq(stem+b.key);
   if(good>=100&&!g.GermanLM.attested(stem+a.key))return {rule:'line',stem}
  }
 }
 if(nearForm||b.score-a.score<3600||b.freq<a.freq||a.key.length<3||b.key.length<3)return;
 const phrase=b.pairs>=32&&b.pairs>6*a.pairs||b.triples>=5&&b.triples>4*a.triples;
 if(phrase&&p.context.some(Boolean)){
  if(clear&&b.votes>=2&&((multi&&b.conf>=45)||b.conf>=85))return {rule:'phrase'};
  if(clear&&b.votes===1&&local&&b.conf>=80&&b.triples>=5&&b.triples>4*a.triples&&alt.form)return {rule:'local'};
  // 字形无法定夺时，需要两侧可靠邻词、两档以上的初读和复读指向同一词。
  if(!s.side&&p.context.every(Boolean)&&local&&b.votes>=4&&multi&&b.conf>=85&&
     b.pairs>=100&&b.score-a.score>=6000&&alt.context&&b.local>=a.local)return {rule:'neighbors'}
 }
 // 同段同一混淆至少两次，各自的字形都须明显支持异读。用原始词框，不用已改文本。
 if(clear&&b.freq>=20*a.freq&&b.votes>=2&&b.conf>=70&&alt.form&&a.key.length===b.key.length){
  for(const peer of frame.slots.values()){
   if(peer===slot||peer.a.key!==a.key||Math.abs(peer.a.start-slot.a.start)<=a.key.length)continue;
   const l=peer.opts.find(o=>o.key===a.key),r=peer.opts.find(o=>o.key===b.key);
   if(!l||!r||r.count<2||r.conf<70)continue;
   const pair=compare(frame.view,l,r);
   if(pair?.side===1&&pair.margin>=95&&pair.rect.some((n,i)=>n!==s.rect[i]))
    return {rule:'repeat',other:peer.a.start}
  }
 }
}
const recoveryLabels=Object.freeze({
 line:'上行词根与异读组成有用例的词，保留原断行',phrase:'同书字形与可靠邻词的搭配同向',
 local:'少数读法另有局部复读、同书字形及三词搭配支持',neighbors:'字形未定，两侧邻词、跨档初读和局部复读支持异读',
 repeat:'同段另一处相同分歧的字形也支持该读法'
});
function reconsider(frame,row,initial,reason,propose){
 const {view,shapes,bidirectional}=frame,a=row[0],L=g.GermanLM;
 if(!view||!L||!strictLatin(a.key)||a.key.length<2||!frame.slots)return;
 const idx=frame.doc.index.get(a.start),slot=frame.slots.get(idx),near=g.GermanForms.neighbors(frame.doc.text,a);
 if(!slot||near.cut||reason==='name'||reason==='broken'||g.GermanForms.isName(a.key))return;
 const status=frame.contests.at(-1);
 if(status?.start===a.start&&['variant','fragment'].includes(status.rule))return;
 const opts=slot.opts,original=opts.find(z=>z.key===a.key);
 if(!original)return;
 const neighbor=(j,t)=>{
  const cell=frame.slots.get(j);
  return t&&cell?.a.key===t&&cell.safe?.key===t?[t]:[]
 };
 const left=neighbor(idx-1,near.left),right=neighbor(idx+1,near.right);
 function evidence(o){
  const q=L.score(left,o.key,right);
  return {key:o.key,votes:o.count,models:o.dual?2:1,inks:o.sources,conf:Math.round(o.conf),
   local:slot.local.filter(r=>r.key===o.key&&r.conf>=45).length,listed:!!(o.form||o.known||L.attested(o.key)),
   freq:L.freq(o.key),pairs:q.bigrams,triples:q.trigrams,score:Math.round(q.log*1000)}
 }
 const base=evidence(original);
 const described=o=>o.known||o.form||L.attested(o.key);
 const alts=opts.filter(t=>t!==original&&strictLatin(t.key)&&t.key.length>=2);
 const tests=[];
 for(const t of alts){
  const prior=initial?.top.key===t.key;
  if(!prior&&(!bidirectional||initial&&!reason||!described(t)))continue;
  const diff=g.ReadingChoice.distance([...a.key],[...t.key]);
  if(!prior&&(diff>2||diff>Math.ceil(t.key.length*.4)))continue;
  const alt=evidence(t),shape=shapes?compare(view,original,t):null;
  const result={sha:view.source.sha,page:view.source.page,before:base,after:alt,shape:shape||null,context:[left[0]||'',right[0]||''],held:reason||'',decision:reason?'keep':'pass'};
  const strong=shape?.side===1,against=shape?.side===-1;
  const nearForm=variant(t.key)===variant(a.key)||g.GermanForms.isName(t.key)||
   /[a-zäöüß][A-ZÄÖÜ]/u.test(t.key)||/^[A-ZÄÖÜ]/u.test(t.key)!==/^[A-ZÄÖÜ]/u.test(a.key);
  const rare=base.freq===0||alt.freq>=20*base.freq;
  const supported=t.count>=2&&(t.dual||t.sources>=2||alt.local>=1)&&t.conf>=43;
  const reliable=supported&&(t.count>=3||t.conf>=75||alt.local===2);
  const single=t.count===1&&t.form&&a.key.length>=3&&alt.freq>=5000&&!base.listed&&t.conf>=48&&
   !/^[A-ZÄÖÜ]/u.test(t.key)&&strong&&shape.margin>=105;
  const link=alt.score-base.score>=3600&&(alt.triples>=5&&alt.triples>base.triples*4||alt.pairs>=32&&alt.pairs>base.pairs*6);
  const repeated=alt.local===2&&!base.local&&t.conf>=62;
  // 不仅查异读有没有用例，也问底稿的读法有多少独立支持。频数只在已经见到的候选中作辅证。
  const weakBase=!base.listed||base.votes===1&&base.local===0&&base.conf<56||rare&&base.freq<500&&alt.freq>=2000;
  const betterForm=alt.listed&&(alt.freq>=100||t.form||t.known);
  const legalRival=alts.some(z=>z!==t&&described(z)&&z.count>=t.count&&z.conf>=t.conf-6);
  const strongPixels=strong&&shape.margin>=95;
  const rescue=prior&&bidirectional&&shapes&&reason?secondLook(frame,slot,result,t,nearForm,legalRival):null;
  const canReopen=!!rescue||!nearForm&&!legalRival&&!against&&betterForm&&(
   bidirectional&&(
    strong&&((supported||single)&&!base.listed||reliable&&weakBase&&(rare||link||repeated)||
     reliable&&strongPixels&&alt.local>0&&!base.local&&link)||
    !base.listed&&reliable&&!base.local&&t.dual&&t.sources>=2&&diff===1&&
      (repeated&&alt.freq>=500&&t.count>=3||link&&alt.local>=1&&alt.freq>5000)&&(!shape||shape.margin>=0)
   )||
   !bidirectional&&prior&&strongPixels&&reliable);
  if(!prior&&!canReopen)continue;
  if(initial&&!reason){
   if(against&&base.listed&&!alt.listed&&!initial.basis.review&&!initial.basis.sentence&&
      base.votes>=2&&shape.margin<=-110)result.decision='veto'
  }else if(canReopen)result.decision=prior?'restore':'discover';
  if(result.decision==='restore'&&rescue)result.rescue=rescue;
  // 变音点可能被减墨擦除。同形去点的孤证不能推翻两模型及复读均支持的原词。
  if(bidirectional&&shapes&&result.decision==='pass'&&base.listed&&base.models===2&&base.votes>=4&&
    base.local>0&&alt.votes===1&&!alt.local&&/[\u00e4\u00f6\u00fc\u00c4\u00d6\u00dc]/u.test(a.key)&&
    a.key.normalize('NFD').replaceAll('\u0308','')===t.key&&!strong){
   result.decision='veto';result.caution='dots'
  }
  tests.push({result,t,prior})
 }
 const moves=tests.filter(c=>['restore','discover'].includes(c.result.decision));
 const first=tests.find(c=>c.prior);
 if(moves.length>1&&first){first.result.decision='keep';delete first.result.rescue}
 const win=moves.length===1?moves[0]:first;
 if(!win)return;
 const decision=win.result.decision;
 const proposal=win.prior?initial:propose(win.t,original,opts);
 proposal.basis.print=win.result;
 return {proposal,reason:decision==='veto'?'pixels':decision==='keep'?reason:'',decision}
}
g.BookGlyph=Object.freeze({create,add,target,compare,reconsider,names,recoveryLabels,comparable,findSeams,wordSample,inspectWhole,inspectVariant,repeats});
})(globalThis);

/* 逐格字形检索。同一字格先检三库，再按本列邻字查例。与正文、对照稿、人工试读隔离。 */
((root)=>{
'use strict';
const labels=['篆','隶','草'],origins=['字形演变资料','青柳衡山草書','劉建毛草'];
const source=typeof document!=='undefined'&&new URL('vendor/han-evidence.js',document.currentScript.src).href;
const unpack=s=>Uint8Array.from(atob(s),a=>a.charCodeAt(0));
const isHan=s=>typeof s==='string'&&/^\p{Script=Han}$/u.test(s);
let loading,banks,corpus;
function ensure(){
 if(root.HanEvidenceData&&root.HanMetricData)return Promise.resolve();
 if(!loading)loading=new Promise((resolve,reject)=>{
  const tag=document.createElement('script');tag.src=source;
  const failed=()=>{tag.remove();loading=null;reject(Error('未能载入本机字样库，检查 han-evidence.js 和 han-metric.js。'))};
  tag.onload=()=>{
   if(root.HanEvidenceData?.v!==1)return failed();
   const net=document.createElement('script');net.src=new URL('han-metric.js',source).href;
   net.onload=()=>root.HanMetricData?.v===1?resolve():failed();net.onerror=failed;document.head.append(net)
  };tag.onerror=failed;
  document.head.append(tag)
 });
 return loading
}
// 取格内真实墨迹，避开两边的栏线。无反差、近乎全黑或只剩散点时不配字。
// 在采样副本上去除散斑和邻格残笔。只在主体明确时滤去小块，保留相互断开的笔画。
function isolate(a,t,xx,yy){
 const marked=new Uint8Array(4096),q=new Uint16Array(4096),clusters=[];
 let major=0;
 for(let p=0;p<4096;p++){
  if(marked[p]||a[p]<t)continue;
  marked[p]=1;q[0]=p;let n=1,inside=0;
  for(let i=0;i<n;i++){
   const u=q[i],x=u%64,y=u>>6;
   if(x>=6&&x<58&&y>=6&&y<58)inside++;
   for(let j=Math.max(0,y-1);j<=Math.min(63,y+1);j++)for(let k=Math.max(0,x-1);k<=Math.min(63,x+1);k++){
    const v=64*j+k;
    if(!marked[v]&&a[v]>=t){marked[v]=1;q[n++]=v}
   }
  }
  clusters.push({n,inside,list:q.slice(0,n)});major=Math.max(major,inside)
 }
 if(major<28)return;
 for(const {n,inside,list} of clusters){
  if(inside>n*.22&&n>Math.max(5,Math.min(36,major*.064)))continue;
  for(const v of list){a[v]=0;xx[v%64]--;yy[v>>6]--}
 }
}
function sample({w,ink},[x,y,r,b]){
 const d=r-x,h=b-y;if(d<3||h<3)return;
 const a=new Uint8Array(4096),hist=new Uint16Array(256);
 for(let j=0,k=0;j<64;j++)for(let i=0;i<64;i++){
  const v=ink[(y+Math.floor((j+.5)*h/64))*w+x+Math.floor((i+.5)*d/64)];a[k++]=v;hist[v]++
 }
 function q(m){let s=0;while(m>hist[s])m-=hist[s++];return s}
 const low=q(990),high=q(4010);if(high-low<21)return;
 const t=low+.47*(high-low),xx=new Uint16Array(64),yy=new Uint16Array(64);
 let n=0;
 for(let k=0;k<a.length;k++)if(a[k]>=t){xx[k%64]++;yy[k>>6]++;n++}
 if(n<90||n>2850)return;
 isolate(a,t,xx,yy);
 n=xx.reduce((m,v)=>m+v,0);if(n<65)return;
 function edge(z,at,step){
  let m=0;
  for(let i=at;i>=0&&i<64;i+=step){
   if(Math.abs(i-at)<5&&z[i]>=54){m=0;continue}
   if((m+=z[i])>=n*.012)return i
  }
  return at
 }
 const l=edge(xx,0,1),u=edge(yy,0,1),dx=edge(xx,63,-1)-l+1,dy=edge(yy,63,-1)-u+1;
 if(dx<3||dy<3)return;
 const out=new Uint8Array(1024);
 for(let j=0;j<32;j++)for(let i=0;i<32;i++){
  let total=0;
  for(let v=0;v<2;v++)for(let z=0;z<2;z++)total+=a[(u+Math.floor((j*2+v+.5)*dy/64))*64+l+Math.floor((i*2+z+.5)*dx/64)]>=t;
  out[32*j+i]=+(total>=2)
 }
 return out
}
// 全库粗排用去均值的 8×8 墨量。复排比对双向笔画覆盖，容许一像素的偏移。
function vector(p,v,offset){
 let n=0,t=0;
 for(let j=0;j<8;j++)for(let i=0;i<8;i++){
  let s=0;
  for(let k=j*128+i*4;k<j*128+i*4+128;k+=32)s+=p[k]+p[k+1]+p[k+2]+p[k+3];
  v[offset+j*8+i]=s;n+=s;t+=s*s
 }
 const a=n/64,f=1/Math.sqrt(Math.max(1,t-n*a));
 for(let i=offset;i<offset+64;i++)v[i]=(v[i]-a)*f;
 return n
}
function dilation(p,d){
 d.fill(0);
 for(let i=0;i<1024;i++)if(p[i]){
  for(let v=i<32?i:i-32;v<=i+32&&v<1024;v+=32){
   d[v]=1;if(v%32)d[v-1]=1;if(v%32!==31)d[v+1]=1
  }
 }
}
function bank(k){
 if(!banks)banks=[];
 if(!banks[k]){
  const raw=root.HanEvidenceData.fonts[k],chars=[...raw.chars],n=chars.length;
  const bits=unpack(raw.rows),pixels=new Uint8Array(n*1024),features=new Float32Array(n*64);
  for(let i=0;i<pixels.length;i++)pixels[i]=(bits[i>>3]>>(i%8))&1;
  for(let i=0;i<n;i++)vector(pixels.subarray(i*1024,i*1024+1024),features,i*64);
  banks[k]={chars,pixels,features,source:unpack(raw.sources)}
 }
 return banks[k]
}
function thumbnail(k,[ch,id]){
 if(!root.HanEvidenceData)return;
 const b=bank(k);if(b.chars[id]!==ch)return;
 return {p:b.pixels.subarray(id*1024,id*1024+1024),origin:origins[b.source[id]]}
}
// 度量网络以 32×32 二值模板训练。通道在最后，归一化参数已折入权重。
let model;
function encoder(){
 if(model)return model;
 const m=root.HanMetricData;
 if(!m||m.v!==1)throw Error('本机字形向量未载入。');
 const layers=m.layers.map(([out,p,w,b])=>({out,p,w:new Float32Array(unpack(w).buffer),b:new Float32Array(unpack(b).buffer)}));
 const vectors=new Int8Array(unpack(m.vectors).buffer);
 const starts=[0];
 for(const g of root.HanEvidenceData.fonts)starts.push(starts.at(-1)+[...g.chars].length*96);
 if(starts.at(-1)!==vectors.length)throw Error('本机字形向量库版本不符。');
 return model={layers,vectors,starts}
}
function embed(a){
 const {layers}=encoder();
 let width=32,channels=1;
 for(const {out,p,w,b} of layers){
  const size=p<0?1:width,z=new Float32Array(size*size*out);
  for(let i=0;i<z.length;i+=out)z.set(b,i);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const j=(size*y+x)*out;
   const n=p<0?width:3;
   for(let v=0;v<n;v++)for(let u=0;u<n;u++){
    const row=p<0?v:y+v-1,col=p<0?u:x+u-1;
    if(row<0||row>=width||col<0||col>=width)continue;
    let m=(row*width+col)*channels,idx=(v*n+u)*channels*out;
    for(let c=0;c<channels;c++,idx+=out){
     const value=a[m++];if(!value)continue;
     for(let k=0;k<out;k++)z[j+k]+=value*w[idx+k]
    }
   }
  }
  if(p<0){
   const norm=Math.sqrt(z.reduce((t,v)=>t+v*v,0))||1;
   return z.map(v=>v/norm)
  }
  if(p){
   width/=2;a=new Float32Array(width*width*out);
   for(let y=0;y<width;y++)for(let x=0;x<width;x++)for(let k=0;k<out;k++){
    const m=(y*width*4+2*x)*out+k,l=m+width*2*out;
    a[(y*width+x)*out+k]=Math.max(0,z[m],z[l],z[m+out],z[l+out])
   }
  }else{a=z;for(let i=0;i<z.length;i++)if(a[i]<0)a[i]=0}
  channels=out
 }
}
function search(k,target,vec,mask,n,deep){
 const {vectors,starts}=encoder();let z0=starts[k];
 const {chars,pixels,features}=bank(k),ids=new Int32Array(56),sims=new Float32Array(56);sims.fill(-2);
 for(let i=0,m=0;i<chars.length;i++){
  let s=0;for(let j=0;j<64;j++)s+=features[m++]*vec[j];
  let distance=0;for(let j=0;j<96;j++)distance+=vectors[z0++]*deep[j];
  s=.17*s+.83*distance/127;
  if(s<=sims[55])continue;
  let u=55;while(u&&s>sims[u-1]){sims[u]=sims[u-1];ids[u]=ids[u-1];u--}
  sims[u]=s;ids[u]=i
 }
 const out=[],d=new Uint8Array(1024);
 for(let j=0;j<ids.length;j++){
  const id=ids[j],p=pixels.subarray(id*1024,(id+1)*1024);
  dilation(p,d);let a=0,b=0,c=0,z=0;
  for(let i=0;i<1024;i++){
   a+=mask[i]*p[i];b+=target[i]*d[i];c+=target[i]*p[i];z+=p[i]
  }
  if(!z)continue;
  const score=.84*sims[j]+.10*(a/z+b/n)/2+.06*2*c/(n+z);
  out.push([chars[id],id,Math.min(1000,Math.round(Math.max(0,score)*1000))])
 }
 const seen=new Set();
 return out.sort((a,b)=>b[2]-a[2]).filter(([ch])=>!seen.has(ch)&&seen.add(ch)).slice(0,5)
}
function query(target){
 if(!target)return;
 const vec=new Float32Array(64),mask=new Uint8Array(1024),n=vector(target,vec,0);
 if(n<12||n>935)return;
 dilation(target,mask);const deep=embed(target);
 return {v:1,sets:labels.map((_,k)=>search(k,target,vec,mask,n,deep))}
}
async function lookup(scan,h,signal,progress){
 await ensure();signal.throwIfAborted();
 const near=[];
 for(const [i,c] of h.cells.entries()){
  if(i%4===0){
   progress(i,h.cells.length);await new Promise(resolve=>setTimeout(resolve,0));signal.throwIfAborted()
  }
  near.push(c.r==='_'?undefined:query(sample(scan,c.b)))
 }
 signal.throwIfAborted();
 h.cells.forEach((c,i)=>{if(near[i])c.near=near[i];else delete c.near});
 return near.filter(Boolean).length
}
function norm(c){return root.HanEvidenceData?.table[c]||c}
function index(){
 if(corpus)return corpus;
 const {pages,names}=root.HanEvidenceData,text=[],pos=new Map(),ends=[];
 for(const page of pages){
  for(const c of page){
   if(c!=='|'){
    if(!pos.has(c))pos.set(c,[]);
    pos.get(c).push(text.length)
   }
   text.push(c)
  }
  ends.push(text.length);text.push('|')
 }
 return corpus={text,pos,ends,names}
}
function neighbor(c){
 if(!c||c.r==='_')return;
 if(isHan(c.ok))return {ch:c.ok,strong:true};
 const lead=[...c.pp?.chars||''][0],main=[!c.pp?.weak&&lead,c.a,c.s,c.s2].filter(isHan);
 const ch=main[0]||lead;
 if(ch)return {ch,strong:main.length>0&&main.every(x=>norm(x)===norm(ch))}
}
function column(h,k){
 if(h.ends){
  const j=h.ends.findIndex(e=>e>k),start=h.ends[j-1]||0,end=h.ends[j];
  let l=k,r=k+1;
  while(l>start&&h.cells[l-1].mini===h.cells[k].mini)l--;
  while(r<end&&h.cells[r].mini===h.cells[k].mini)r++;
  return [l,r]
 }
 if(h.free)return [k,k+1]; // 手框顺序没有列证据
 const l=Math.floor(k/h.rows)*h.rows;return [l,l+h.rows]
}
function candidates(c,mode){
 const sets=c.near?.sets||[],visual=[];
 const add=ch=>{if(isHan(ch)&&!visual.includes(ch))visual.push(ch)};
 for(let j=0;j<5;j++){
  const row=sets.flatMap((s,i)=>(mode==='auto'||i===+mode)&&s[j]?[s[j]]:[]).sort((a,b)=>b[2]-a[2]);
  for(const [ch] of row)add(ch)
 }
 const pool=[...new Set([...[...c.pp?.chars||''],c.a,c.s,c.s2,...visual].filter(isHan))];
 return {visual,pool:c.r==='_'?[]:pool}
}
// 仅对在字形或 OCR 阶段已经出现的字检索。语料隔断符不跨句，邻格也不采用另一格的推读。
function support(ch,left,right){
 const {text,pos,ends,names}=index(),at=pos.get(norm(ch));
 let best=0,hits=0,phrase='',source='',anchors=0,size=0,sides=0;
 if(at)for(const i of at){
  let l=0,r=0,a=0;
  while(l<left.length&&norm(left[l].ch)===text[i-l-1])a+=+left[l++].strong;
  while(r<right.length&&norm(right[r].ch)===text[i+r+1])a+=+right[r++].strong;
  if(!r&&!l)continue;
  const two=+(l*r>0),value=(r+l)*5+a*2+two;
  if(value>best){
   best=value;size=l+r;anchors=a;sides=two;hits=0;
   phrase=text.slice(i-l,i+r+1).join('');source=names[ends.findIndex(n=>n>i)]
  }
  if(value===best)hits++
 }
 return {ch,best,hits,phrase,source,anchors,size,sides}
}
function rank(h,k,mode='auto'){
 const c=h.cells[k],{visual,pool}=candidates(c,mode),[start,end]=column(h,k);
 const lane=d=>{
  const list=[];
  for(let i=k+d;i>=start&&i<end&&list.length<2;i+=d){
   const p=neighbor(h.cells[i]);if(!p)break;
   list.push(p)
  }
  return list
 };
 const l=lane(-1),r=lane(1),fmt=p=>p.ch+(p.strong?'':'?');
 const window=l.slice().reverse().map(fmt).join('')+'□'+r.map(fmt).join('');
 const active=root.HanEvidenceData&&(l.length||r.length);
 const order=pool.map(ch=>active?support(ch,l,r):{ch,best:0,hits:0});
 order.sort((a,b)=>b.best-a.best||b.hits-a.hits);
 const first=order[0],next=order[1],hard=!c.ok&&(!c.pp||c.pp.weak||c.flag||[c.a,c.s,c.s2].some(v=>v&&v!==pool[0]));
 let pick='',reason='';
 if(c.r==='_')reason='空位，跳过';
 else if(!pool.length)reason='没有可比较的字形候选，留缺';
 else if(!l.length&&!r.length)reason='同列无连续邻字，保留原序';
 else if(!active)reason='本机语料尚未载入';
 else if(!first?.best)reason='所查语料无相邻用例';
 else if(first.size<2)reason='仅一个邻字吻合';
 else if(!first.anchors)reason='所依邻字全是弱读';
 else if(first.anchors<2)reason='稳定邻字不足两个';
 else if(next?.best===first.best)reason='多个候选的邻字依据相同';
 else if(!first.sides||!l[0]?.strong||!r[0]?.strong)reason='前后需各有一个稳定邻字，单侧只作线索';
 else if((!c.pp||first.ch!==pool[0])&&first.anchors<3&&!(c.pp?.chars.includes(first.ch)&&visual.includes(first.ch)))reason='缺少字形和 OCR 的交叉支持';
 else if(!hard)reason='已有核字或稳定首读，仅供比对';
 else{pick=first.ch;reason='有 '+first.size+' 个邻字吻合，其中 '+first.anchors+' 个为核字或稳定首读'}
 // 单侧语例可改变备选顺序，但不可把缺少依据的字排在原始首读之前。
 const protect=!pick&&c.pp&&pool.length&&first.ch!==pool[0];
 if(protect)order.unshift(...order.splice(order.findIndex(v=>v.ch===pool[0]),1));
 const clue=first?.best?(protect?'备选「'+first.ch+'」见':'')+'《'+first.source+'》“'+first.phrase+'”'+(first.hits>1?' 等 '+first.hits+' 处':''):'';
 return {visual,pool,window,order,hard,pick,reason,clue}
}
function csv(h,mode){
 const quote=s=>'"'+String(s??'').replace(/^[=+\-@\t\r]/,"'$&").replaceAll('"','""')+'"';
 const x=Math.floor(h.box[0]*h.pw),y=Math.floor(h.box[1]*h.ph);
 const rows=[['原件SHA256','页','段','序号','左','上','右','下','OCR候选','弱读','篆形','隶形','草形','检索范围','合并原序','本列邻字（?弱读）','依语例重排','推读（待核）','例证（统一简体检索）','理由','已核']];
 if(h.lines)rows[0].push('列','列内字序','选用切法','整列试读字（待核）','证据提示','笔脉对位字','列读与字格相符（待核）','同位其他切法首选','笔脉原读','整列试读（待核）','各切法首读与纵坐标');
 for(const [i,c] of h.cells.entries()){
  const t=rank(h,i,mode);
  rows.push([h.sha,h.page,h.id,i+1,...c.b.map((v,j)=>v+(j%2?y:x)),c.pp?.chars,c.pp?.weak?'是':'',...labels.map((_,k)=>c.near?.sets[k].map(a=>a[0]).join('')),labels[mode]||'三体',t.pool.join(''),t.window,t.order.map(a=>a.ch).join(''),t.pick,t.clue,t.reason,c.ok]);
  if(h.lines){
   const {j,k,line,picked,label,glyphs,mapped,together}=root.HanLines.inspect(h,i);
   rows.at(-1).push(j+1,k+1,line.options[line.chosen].kind,picked,label,mapped,together?picked:'□',glyphs.map(o=>o.kind+' '+o.ch).join('／'),line.raw,line.text,
    k===0?line.options.map(o=>o.kind+' '+o.text+' ['+o.cuts.map(v=>v+y).join(' ')+']').join('／'):'')
  }
 }
 return '\ufeff'+rows.map(row=>row.map(quote).join(',')).join('\r\n')
}
root.HanStudy={labels,ensure,sample,query,lookup,rank,thumbnail,csv};
})(globalThis);

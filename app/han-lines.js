/* 整列联合试读。只接收自动版面和原图，不读取题名、对照稿或人工文字。 */
((root)=>{
'use strict';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const mean=a=>a.reduce((u,v)=>u+v,0)/Math.max(1,a.length);
const han=/^\p{Script=Han}$/u;
const head=v=>[...v?.chars||''][0]||'□';
const baseString=a=>a.map(head).join('');
// 每个列内字界都必须落在原列的上下界之间。保留首尾墨迹区，容忍倾斜及字间牵丝。
function profile(scan,boxes){
 const left=Math.min(...boxes.map(b=>b[0])),right=Math.max(...boxes.map(b=>b[2]));
 const top=boxes[0][1],bottom=boxes.at(-1)[3],w=right-left,h=bottom-top;
 const hist=new Uint32Array(256),step=Math.max(1,Math.floor(Math.sqrt(w*h/80000)));
 for(let y=top;y<bottom;y+=step)for(let x=left;x<right;x+=step)hist[scan.ink[y*scan.w+x]]++;
 const n=hist.reduce((u,v)=>u+v,0);
 function q(f){let i=0,m=0;while(i<255&&(m+=hist[i])<n*f)i++;return i}
 const low=q(.32),high=q(.964),span=Math.max(20,high-low);
 const rows=new Float32Array(h),near=new Float32Array(h+1);
 for(let y=0;y<h;y++)for(let x=left;x<right;x++){
  const v=scan.ink[(y+top)*scan.w+x];rows[y]+=clamp((v-low)/span-.26,0,.74)
 }
 const sum=new Float64Array(h+1),r=Math.max(1,Math.round(.023*w));
 for(let i=0;i<h;i++)sum[i+1]=sum[i]+rows[i];
 const avg=sum[h]/h;
 for(let i=1;i<h;i++){
  const l=Math.max(0,i-r),b=Math.min(h,i+r);
  near[i]=Math.min(2,((sum[b]-sum[l])/(b-l)*.66+Math.min(rows[i-1],rows[i])*.34)/Math.max(.5,avg))
 }
 const orig=[0,...boxes.slice(1).map((v,i)=>Math.round((v[1]+boxes[i][3])/2)-top),h];
 return {w,h,left,right,top,bottom,orig,sum,near,avg,low,span}
}
function path(col,count,bias=1){
 const {w,h,near,avg,sum}=col,pitch=h/count;
 if(!Number.isInteger(count)||count<1||count>100||pitch<4)return;
 const step=Math.max(1,Math.round(pitch/30)),N=Math.round(h/step),grid=[0];
 // 在采样位置的邻域内落到最弱连接处，避免只按等高分割。
 for(let j=1;j<N;j++){
  const y=Math.round(j*h/N);let v=y;
  for(let k=Math.max(1,y-Math.floor(step/2));k<=Math.min(y+Math.floor(step/2),h-1);k++)if(near[k]<near[v])v=k;
  if(v>grid.at(-1))grid.push(v)
 }
 grid.push(h);
 let old=new Float64Array(grid.length).fill(Infinity);old[0]=0;
 const prev=[];
 for(let i=1;i<=count;i++){
  const dp=new Float64Array(grid.length).fill(Infinity),a=new Int32Array(grid.length);prev.push(a);
  for(let j=i;j<grid.length;j++){
   const b=grid[j];if(i===count?b!==h:Math.abs(b-i*pitch)>pitch*1.8||b>=h)continue;
   for(let k=j-1;k>=i-1;k--){
    const u=grid[k],len=(b-u)/pitch;if(len>1.95)break;
    if(len<.36||!Number.isFinite(old[k]))continue;
    const mass=(sum[b]-sum[u])/Math.max(1,pitch*avg);
    const thin=mass<.14?1.6*(1-mass/.14):0;
    const score=old[k]+near[b]*bias+1.08*(len-1)**2+.16*Math.min(3,(mass-1)**2)+thin;
    if(score<dp[j]){dp[j]=score;a[j]=k}
   }
  }
  old=dp
 }
 if(!Number.isFinite(old.at(-1)))return;
 let j=grid.length-1;const cuts=[h];
 for(let k=count-1;k>=0;k--){j=prev[k][j];cuts.push(grid[j])}
 return cuts.reverse()
}
function geometric(col,cuts){
 const {sum,avg,near,w,h}=col,heights=cuts.slice(1).map((y,i)=>y-cuts[i]);
 const pitch=h/heights.length,ratio=pitch/w;
 const loss=heights.map((v,i)=>{
  const m=(sum[cuts[i+1]]-sum[cuts[i]])/Math.max(1,pitch*avg);
  return near[cuts[i+1]]*.56+Math.min(1,(v/pitch-1)**2)*.55+Math.min(1,(m-1)**2)*.31+(m<.1?.95:0)
 });
 return mean(loss)+.28*Math.min(2,Math.abs(Math.log(ratio/.93)))
}
function boxes(col,cuts){
 return cuts.slice(1).map((v,i)=>[col.left,col.top+cuts[i],col.right,col.top+v])
}
function proposals(col){
 const {orig,h,w}=col,m=orig.length-1;
 const paths=[{cuts:orig,geom:geometric(col,orig),kind:'原切'}];
 if(m<2||m>80||w<12||h<20||col.avg<.45)return paths;
 const target=clamp(Math.round(h/(w*.91)),Math.ceil(.72*m),Math.floor(1.35*m));
 const options=[];
 for(let n=Math.max(2,Math.min(m-2,target));n<=Math.max(m+2,target);n++){
  if(n>80||n>1.5*m||n<.60*m)continue;
  const cuts=path(col,n);
  if(!cuts||cuts.join()===orig.join())continue;
  options.push({cuts,geom:geometric(col,cuts),kind:n===m?'移界':n<m?'合并':'拆开'})
 }
 options.sort((a,b)=>a.geom-b.geom);
 for(const pred of [n=>n<m,n=>n>m,n=>n===m]){
  const opt=options.find(q=>pred(q.cuts.length-1));if(opt)paths.push(opt)
 }
 return paths
}
function clean(s,n){
 if(typeof s!=='string'||s.length>1050)return '';
 const a=[...s].filter(x=>han.test(x)||x==='□');
 if(a.length<Math.max(1,n*.45)||a.length>Math.max(3,1.66*n)||a.length>100||!a.some(x=>han.test(x)))return '';
 if(/(?:圖片|图中|圖中|無法|无法|辨識|识别|以下|抱歉|釋文|转录|轉錄|不清晰|看不清|這段|这段|似乎|原文為)/u.test(a.join(''))||/(.)\1{3,}|(..)\2{3,}/u.test(a.join('')))return '';
 return a.join('')
}
// 单调对齐。相同读字是锚点，错位和空槽有代价，不能将一个峰分配到两格。
function align(ocr,line){
 const word=[...line],m=ocr.length,n=word.length;
 const d=Array.from({length:m+1},()=>new Float64Array(n+1)),a=Array.from({length:m+1},()=>new Uint8Array(n+1));
 for(let i=1;i<=m;i++){d[i][0]=i*.94;a[i][0]=1}
 for(let j=1;j<=n;j++){d[0][j]=j;a[0][j]=2}
 for(let i=1;i<=m;i++)for(let j=1;j<=n;j++){
  const p=ocr[i-1],s=word[j-1],hit=p?.chars?.includes(s);
  const cost=s==='□'?.31:head(p)===s?-.72:hit?-.34:p&&!p.weak?.90:.52;
  const diag=d[i-1][j-1]+cost+.12*Math.abs(i/m-j/n),skip=d[i-1][j]+.94,miss=d[i][j-1]+1;
  d[i][j]=Math.min(diag,skip,miss);a[i][j]=diag<=Math.min(skip,miss)?0:skip<=miss?1:2
 }
 let i=m,j=n;const mapped=Array(m).fill('□');
 while(i||j){
  if(a[i][j]===2)j--;
  else if(a[i][j]===1)i--;
  else mapped[--i]=word[--j]
 }
 return {mapped,cost:d[m][n]/Math.max(1,m,n)}
}

// 模型只收下这一列的灰度图。只在专用启动入口存在，不向外网或系统默认端口请求。
function picture(scan,c){
 const scale=Math.min(320/c.w,3072/c.h),w=Math.max(1,Math.round(c.w*scale)),h=Math.max(1,Math.round(c.h*scale));
 const canvas=document.createElement('canvas');canvas.width=w+16;canvas.height=h+16;
 const ctx=canvas.getContext('2d'),rgba=ctx.createImageData(w,h);
 ctx.fillStyle='white';ctx.fillRect(0,0,w+16,h+16);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const pos=(y*w+x)*4,px=c.left+Math.floor(x*c.w/w),py=c.top+Math.floor(y*c.h/h);
  const v=255-255*clamp((scan.ink[py*scan.w+px]-c.low)/c.span,0,1);
  rgba.data[pos]=rgba.data[pos+1]=rgba.data[pos+2]=v;rgba.data[pos+3]=255
 }
 ctx.putImageData(rgba,8,8);
 const body=canvas.toDataURL('image/jpeg',.96).split(',')[1];canvas.width=0;return body
}
async function local(scan,col,signal){
 const resp=await fetch('han-line',{method:'POST',body:picture(scan,col),headers:{'x-florian':'preview'},signal});
 if(!resp.ok)throw Error('本机列读未就绪');
 return (await resp.json()).text
}
function rank(options,raw=''){
 const base=options[0],n=base.pp.length;
 const scores=options.map(o=>{
  const k=o.pp.length,certainty=mean(o.trace.map(x=>Math.sqrt(x)));
  const change=Math.abs(k-n)/n;
  let loss=.43*o.geom+.28*change-.88*certainty;
  if(o!==base)loss+=.036;
  if(raw){
   const gap=Math.abs([...raw].length-k)/k;
   loss+=.96*align(o.pp,raw).cost+1.3*gap
  }
  return loss
 });
 return scores.indexOf(Math.min(...scores))
}
function combine(opt,raw){
 if(!raw)return baseString(opt.pp);
 const a=align(opt.pp,raw).mapped;
 return a.map((v,i)=>{
  const p=opt.pp[i];
  if(v==='□'||p&&!p.weak&&opt.trace[i]>.87&&!p.chars.includes(v))return head(p);
  return v
 }).join('')
}
// 按列投票，不跨列拼接。原切与移动端复读的置信只作启发式，未校准为正确概率。
async function run(src,page,scan,signal,progress=()=>{},precise=false,reader=null){
 signal?.throwIfAborted();
 const cols=page.ends.map((end,j)=>{
  const start=page.ends[j-1]||0,b=page.cells.slice(start,end).map(c=>c.b),col=profile(scan,b);
  if(col.orig.some((y,i)=>i&&y<=col.orig[i-1]))throw Error('发现交叠字框，无法整列推读。');
  const options=proposals(col);options[0].boxes=b;
  return {start,end,col,options,raw:''}
 });
 let failed=false;
 async function vision(){
  if(!reader)return;
  for(const [j,row] of cols.entries()){
   const {col,start,end,options}=row,n=end-start;
   signal?.throwIfAborted();
   if(n<2||n>80||col.avg<.45||col.h<col.w||col.h>col.w*38)continue;
   progress('本机整列试读　第 '+(j+1)+' / '+cols.length+' 列');
   try{row.raw=clean(await reader(scan,col,signal),n)}
   catch{signal?.throwIfAborted();failed=true;break}
   const k=[...row.raw].length;
   if(k>=2&&k>=.62*n&&k<=1.45*n&&!options.some(o=>o.cuts.length===k+1)){
    const cuts=path(col,k);
    if(cuts)options.push({kind:'列读',cuts,geom:geometric(col,cuts)})
   }
  }
 }
 const trace=[],pp=await root.HanEnhance.run(src,page,signal,(i,n)=>progress('复核原切　'+i+' / '+n+' 格'),precise,trace);
 await vision();signal?.throwIfAborted();
 const more={tone:page.tone,cells:[],ends:[]};
 for(const {start,end,col,options} of cols){
  Object.assign(options[0],{start,pp:pp.slice(start,end),trace:trace.slice(start,end)});
  for(const o of options.slice(1)){
   o.start=more.cells.length;o.boxes=boxes(col,o.cuts);
   more.cells.push(...o.boxes.map(b=>({b})));more.ends.push(more.cells.length)
  }
 }
 if(more.cells.length){
  more.rows=more.cells.length;
  const peaks=[],alternatives=await root.HanEnhance.run(src,more,signal,(i,n)=>progress('比较合并、拆开与移界　'+i+' / '+n+' 格'),false,peaks);
  for(const row of cols)for(const o of row.options.slice(1)){
   const end=o.start+o.boxes.length;
   o.pp=alternatives.slice(o.start,end);o.trace=peaks.slice(o.start,end)
  }
 }
 signal?.throwIfAborted();
 const cells=[],ends=[],readings=[],lines=[];
 for(const {end,col,options,raw} of cols){
  const offline=rank(options.filter(o=>o.kind!=='列读'));
  let chosen=raw?rank(options,raw):offline;
  if(cells.length+options[chosen].pp.length+page.rows-end>4601)chosen=0;
  const opt=options[chosen],delta=cells.length-opt.start;
  for(const [i,b] of opt.boxes.entries()){
   cells.push({b});const v=opt.pp[i];readings.push(v&&{...v,first:v.first+delta,last:v.last+delta})
  }
  ends.push(cells.length);
  lines.push({v:1,chosen,offline,raw,text:combine(opt,raw),options:options.map(o=>({
   kind:o.kind,cuts:o.cuts.map(y=>y+col.top),text:baseString(o.pp)
  }))})
 }
 return {page:{cells,ends,rows:cells.length,lines},readings,failed}
}
// 同一位置的异切读数只作并列证据。相交很小的字框不能合成一个字的候选。
const mappings=new WeakMap();
function inspect(h,index){
 if(!h.lines)return;
 const j=h.ends.findIndex(end=>end>index),line=h.lines[j],start=h.ends[j-1]||0;
 const k=index-start,at=line.options[line.chosen],picked=[...line.text][k],glyphs=[];
 const [x,y,r,b]=h.cells[index].b;
 for(const [i,o] of line.options.entries()){
  if(i===line.chosen)continue;
  const a=[...o.text];
  for(let q=0;q<a.length;q++){
   const t=o.cuts[q],z=o.cuts[q+1];
   const overlap=(Math.min(b,z)-Math.max(y,t))/(Math.max(b,z)-Math.min(y,t));
   if(overlap>.5&&a[q]!=='□')glyphs.push({ch:a[q],kind:o.kind,box:[x,t,r,z],overlap})
  }
 }
 const agree=h.cells[index].pp?.chars.includes(picked)||glyphs.some(g=>g.ch===picked);
 if(line.raw&&!mappings.has(line)){
  const pp=h.cells.slice(start,h.ends[j]).map(c=>c.pp);
  mappings.set(line,align(pp,line.raw).mapped)
 }
 const mapped=mappings.get(line)?.[k]||'□';
 const together=picked!=='□'&&agree&&mapped===picked;
 const label=picked==='□'?'留缺':!line.raw?'仅字格':together?'列读与字格相符':mapped==='□'?'列读缺位':mapped!==picked?'保留字格，列读不同':'只有列读，缺少字格支持';
 return {j,k,line,picked,glyphs,label,mapped,together:!!together}
}
root.HanLines={inspect,profile,path,proposals,clean,align,rank,combine,run,local};
})(globalThis);

/* 同一画面重叠分扫的局部对照。只产生裁边、等比缩放和错位建议，不填补缺失的图像。 */
((g)=>{
'use strict';
const H=1200,min=Math.min,max=Math.max,round=Math.round;
const fail=reason=>({ok:false,reason});
const sparse='没有找到分散在多处的共同细节。请检查顺序和重叠范围，或手动对齐。';
// 统一以接缝为纵轴，纵向拼接时交换原页的 x、y 轴。整张原页沿接缝方向取 H 个采样点。
function band(frame,part,tall,first){
 const [w,h]=tall?[frame[1],frame[0]]:frame,W=H*w/h;
 const [l,t,r,b]=(tall?[1,0,3,2]:[0,1,2,3]).map(i=>part.trim[i]/10000);
 const edge=(first?1-r:l)*W,width=Math.floor(min(.56*H,W*(1-l-r)*.52));
 const x=first?edge-width:edge,rect=tall?[0,x/W,1,width/W]:[x/W,0,width/W,1];
 return {width,height:H,W,x,edge,rect,top:t*H,bottom:(1-b)*H,part,tall}
}
// 梯度在两个方向都明显的角点。每小块只留一个，避开极窄边界、直线和浅纸纹。
function points(q,rgba){
 const w=q.width,n=w*H,gray=new Float32Array(n),blur=new Float32Array(n),list=[];
 for(let i=0;i<n;i++)gray[i]=(rgba[4*i]*.3+rgba[4*i+1]*.59+rgba[4*i+2]*.11)*rgba[4*i+3]/255+(255-rgba[4*i+3]);
 for(let k=w+1;k<n-w-1;k++)blur[k]=(4*gray[k]+2*(gray[k-1]+gray[k+1]+gray[k-w]+gray[k+w])+gray[k-w-1]+gray[k-w+1]+gray[k+w-1]+gray[k+w+1])/16;
 const low=Math.ceil(max(H*.10,q.top+14)),high=min(H*.865,q.bottom-14);
 for(let j=low;j<high;j+=14)for(let i=14;i<w-14;i+=14){
  let score=3800,x,y;
  for(let v=j;v<min(high,j+14);v++)for(let u=i;u<min(w-14,i+14);u++){
   const k=v*w+u;
   if(Math.abs(blur[k+1]-blur[k-1])+Math.abs(blur[k+w]-blur[k-w])<17)continue;
   let xx=0,xy=0,yy=0;
   for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
    const z=k+a*w+b,dx=blur[z+1]-blur[z-1],dy=blur[z+w]-blur[z-w];
    xx+=dx*dx;xy+=dx*dy;yy+=dy*dy
   }
   const f=(xx*yy-xy*xy)/(1+xx+yy);
   if(f>score){score=f;x=u;y=v}
  }
  if(x===undefined)continue;
  const patch=new Float32Array(121);let sum=0,sq=0,p=0;
  for(let dy=-10;dy<=10;dy+=2)for(let dx=-10;dx<=10;dx+=2){
   const z=blur[(y+dy)*w+x+dx];patch[p++]=z;sum+=z;sq+=z*z
  }
  const mean=sum/p,norm=Math.sqrt(max(0,sq-sum*mean));if(norm<95)continue;
  for(let z=0;z<p;z++)patch[z]=(patch[z]-mean)/norm;
  list.push({x:x+q.x+.5,y:y+.5,patch,score,best:0,next:0})
 }
 const out=[];
 for(const p of list.sort((a,b)=>b.score-a.score)){
  if(!out.some(t=>Math.abs(p.x-t.x)<7&&Math.abs(p.y-t.y)<7))out.push(p);
  if(out.length===540)break
 }
 return out
}
function matches(A,B){
 function offer(a,b,v){
  if(v>a.best){a.next=a.best;a.best=v;a.ref=b}
  else if(v>a.next)a.next=v
 }
 for(const a of A)for(const b of B){
  if(Math.abs(a.y-b.y)>.36*H)continue;
  const p=a.patch,q=b.patch;let v=0;
  for(let i=0;i<p.length;i++)v+=p[i]*q[i];
  offer(a,b,v);offer(b,a,v)
 }
 const certain=p=>p.best>.80&&1-p.best<.72*(1-p.next);
 return A.filter(a=>certain(a)&&a.ref.ref===a&&certain(a.ref)).sort((a,b)=>b.best-a.best)
}
// 最小二乘拟合 a = scale * b + (dx,dy)。禁止旋转、剪切和分别拉伸。
function fit(rows){
 let x=0,y=0,u=0,v=0,num=0,den=0;
 for(const a of rows){x+=a.x;y+=a.y;u+=a.ref.x;v+=a.ref.y}
 const n=rows.length;x/=n;y/=n;u/=n;v/=n;
 for(const a of rows){
  const du=a.ref.x-u,dv=a.ref.y-v;
  num+=(a.x-x)*du+(a.y-y)*dv;den+=du*du+dv*dv
 }
 const s=num/den;return {s,dx:x-u*s,dy:y-v*s}
}
function residual(a,m){return (a.x-m.dx-m.s*a.ref.x)**2+(a.y-m.dy-m.s*a.ref.y)**2}
function consensus(rows){
 let best=[],score=0;
 // 仅从分开的点对提议，全部匹配参与检验。
 for(let i=0;i<min(60,rows.length);i++)for(let j=i+1;j<rows.length;j++){
  if(Math.abs(rows[i].y-rows[j].y)<.1*H)continue;
  const m=fit([rows[i],rows[j]]);if(m.s<.72||m.s>1.38)continue;
  const keep=rows.filter(a=>residual(a,m)<=6.25);
  if(keep.length<8)continue;
  const weight=keep.reduce((n,a)=>n+1-residual(a,m)/12.5,0);
  if(weight>score){best=keep;score=weight}
 }
 if(best.length<8)return null;
 let model=fit(best);
 for(let i=0;i<2;i++){
  best=rows.filter(a=>residual(a,model)<=4);
  if(best.length<8)return null;
  model=fit(best)
 }
 return {best,model}
}
function estimate(A,B,pixelsA,pixelsB){
 if(min(A.width,B.width)<48)return fail('裁边后可对照的范围太窄，请先调整裁边。');
 const pairs=matches(points(A,pixelsA),points(B,pixelsB)),result=consensus(pairs);
 if(!result)return fail(sparse);
 const {best,model}=result,{dx,dy,s}=model;
 const low=min(...best.map(a=>a.y)),high=max(...best.map(a=>a.y)),span=(high-low)/H;
 if(span<.20||new Set(best.map(a=>Math.floor(a.y/(H*.085)))).size<3||
    max(...best.map(a=>a.x))-min(...best.map(a=>a.x))<.015*H)return fail(sparse);
 if(best.length<pairs.length*.60||consensus(pairs.filter(p=>residual(p,model)>36)))
  return fail('有不同的对齐解释，可能存在重复图案、页边标尺或页面弯曲。请手动核对。');
 const begin=dx+s*B.edge,overlap=A.edge-begin;
 if(overlap<.04*H||overlap>min(A.width,B.width*s)*.97||s<.74||s>1.35)
  return fail('重叠宽度或比例超出可核对范围。请检查是否选了相同原页，或先手动裁边。');
 const first=structuredClone(A.part),second=structuredClone(B.part);
 const end=A.tall?3:2,start=B.tall?1:0;
 // 在两片共有的范围中间留一道分界。两边分别映回原件，已裁掉的区域不重新引入。
 const cut=(A.edge+begin)/2;
 first.trim[end]=round((1-cut/A.W)*10000);
 second.trim[start]=round((cut-dx)/(s*B.W)*10000);
 second.scale=round(first.scale*s);
 second.offset=first.offset+round((dy+s*B.top-A.top)*first.scale/H);
 if(second.scale<500||second.scale>2000||Math.abs(second.offset)>1000||
   first.trim[start]+first.trim[end]>9500||second.trim[start]+second.trim[end]>9500)
  return fail('建议排法超过可用范围，请先调整原页比例和裁边。');
 const afterS=second.scale/first.scale,afterY=A.top-B.top*afterS+(second.offset-first.offset)*H/first.scale;
 const afterX=A.W*(1-first.trim[end]/10000)-B.W*(second.trim[start]/10000)*afterS;
 const err=Math.sqrt(best.reduce((z,p)=>z+residual(p,{s:afterS,dx:afterX,dy:afterY}),0)/best.length);
 if(err>1.65)return fail('多处笔画无法同时接齐，请检查弯曲、旋转或局部缺失。');
 // 预览优先选有实际细节的三个高度，避免只用一小块相似图案判断整道缝。
 const marks=[0,.5,1].map(f=>best.reduce((p,q)=>Math.abs(q.y-(low+(high-low)*f))<Math.abs(p.y-(low+(high-low)*f))?q:p).y);
 return {ok:true,first,second,marks,points:best.length,span,err,overlap,cut}
}
// 原图边带只在当前窗口中存在，不参与存档。按实际图像宽高及裁边读回原件。
async function readBand(src,q,signal){
 const {width:w,height:h,rect,tall}=q;
 const cv=await src.read(rect,tall?h:w,tall?w:h,signal);
 try{
  signal.throwIfAborted();
  const strip=document.createElement('canvas');strip.width=w;strip.height=h;
  const ctx=strip.getContext('2d',{willReadFrequently:true});ctx.fillStyle='white';ctx.fillRect(0,0,w,h);
  if(tall)ctx.setTransform(0,1,1,0,0,0);
  const size=tall?[h,w]:[w,h];
  if(cv.rawBounds){
   const [x,y,a,b]=cv.rawBounds;
   ctx.drawImage(cv,(rect[0]-x)*cv.width/a,(rect[1]-y)*cv.height/b,rect[2]*cv.width/a,rect[3]*cv.height/b,0,0,...size)
  }else ctx.drawImage(cv,0,0,...size);
  return {strip,rgba:ctx.getImageData(0,0,w,h).data}
 }finally{cv.width=cv.height=0}
}
// 两张预览中固定左片（竖拼时上片）的同一高度，另一片随建议改变。页界线不进入估计。
function draw(canvas,A,B,left,right,first,second,cy,span){
 const ctx=canvas.getContext('2d'),s=second.scale/first.scale;
 const split=A.W*(1-first.trim[A.tall?3:2]/10000),begin=B.W*second.trim[B.tall?1:0]/10000;
 const delta=A.top-B.top*s+(second.offset-first.offset)*H/first.scale;
 const w=canvas.width,h=canvas.height,k=(A.tall?h:w)/(2*span);
 ctx.fillStyle='#e5e8e4';ctx.fillRect(0,0,w,h);ctx.save();
 ctx.translate(w/2,h/2);if(A.tall)ctx.transform(0,1,1,0,0,0);ctx.scale(k,k);
 function side(cv,x,y,z,from,to,top,bottom){
  ctx.save();ctx.beginPath();ctx.rect(from,top,(to-from),bottom-top);ctx.clip();
  ctx.drawImage(cv,x,y,cv.width*z,cv.height*z);ctx.restore()
 }
 side(left,A.x-split,-cy,1,-span,0,A.top-cy,A.bottom-cy);
 side(right,(B.x-begin)*s,delta-cy,s,0,span,B.top*s+delta-cy,B.bottom*s+delta-cy);
 ctx.beginPath();ctx.moveTo(0,-2*span);ctx.lineTo(0,2*span);ctx.strokeStyle='#aa4b2c';ctx.lineWidth=1.6/k;ctx.setLineDash([9/k,7/k]);ctx.stroke();ctx.restore()
}
function open({parent,plan,frames,sourceOf,number,parts,active}){
 const dialog=document.createElement('dialog'),tall=plan.tall;
 dialog.id='spCompare';dialog.setAttribute('aria-labelledby','spCompareTitle');
 dialog.innerHTML=[
  '<div class="sp-row"><h2 id="spCompareTitle">重叠对齐</h2><select aria-label="选择接缝"></select></div>',
  '<p class="sa-state" role="status"></p>',
  '<div class="sa-check" hidden><div class="sa-pair">',
  '<section><strong>当前排法</strong><canvas width="760" height="510" aria-label="当前页缝"></canvas></section>',
  '<section><strong>建议排法</strong><canvas width="760" height="510" aria-label="建议页缝"></canvas></section></div>',
  '<div class="sa-place"><span>核对位置</span></div><p class="sa-detail"></p></div>',
  '<p class="sa-hint">只适用于两张都扫到同一部分的原件。重复纹样和透印可能误导判断，请核对虚线两侧的细节。</p>',
  '<div class="sa-actions"><button type="button">取消</button><button type="button" class="solid" disabled>采用并看接缝</button></div>'
 ].join('');
 const select=dialog.querySelector('select'),message=dialog.querySelector('.sa-state'),detail=dialog.querySelector('.sa-detail');
 const check=dialog.querySelector('.sa-check'),places=dialog.querySelector('.sa-place'),[before,after]=dialog.querySelectorAll('canvas');
 const [cancel,apply]=dialog.querySelectorAll('.sa-actions button'),entries=[],tabs=[];
 let pair=0,ctrl,current;
 for(let j=1;j<plan.boxes.length;j++){
  const prev=plan.boxes[j-1].pageId,next=plan.boxes[j].pageId;
  if(active===next||active===prev&&j===1)pair=j-1;
  entries.push([prev,next]);select.add(new Option('缝 '+j+'　'+(tall?'上':'左')+number(prev)+' · '+(tall?'下':'右')+number(next),String(j-1)))
 }
 select.value=String(pair);
 for(const [i,label] of (tall?['左部','中部','右部']:['上部','中部','下部']).entries()){
  const b=document.createElement('button');b.type='button';b.textContent=label;
  b.onclick=()=>current?.show(i);places.append(b);tabs.push(b)
 }
 parent.append(dialog);
 function release(){
  ctrl?.abort();current?.release();current=null;check.hidden=true;apply.disabled=true
 }
 async function preview(){
  release();ctrl=new AbortController();const {signal}=ctrl;
  const [leftId,rightId]=entries[+select.value];
  const [A,B]=[leftId,rightId].map((id,i)=>band(frames.get(id),parts.find(p=>p.pageId===id),tall,i===0));
  message.textContent='正在本机查找两张原页中重复的细节…';
  let left,right;
  try{
   if(min(A.width,B.width)<48)throw Error('页边范围太窄，请重新选择或手工对齐。');
   left=await readBand(await sourceOf(leftId),A,signal);signal.throwIfAborted();
   right=await readBand(await sourceOf(rightId),B,signal);signal.throwIfAborted();
   const result=estimate(A,B,left.rgba,right.rgba);left.rgba=right.rgba=null;
   if(!result.ok){message.textContent=result.reason;return}
   const {first,second,points,span,marks,overlap}=result;
   message.textContent='找到 '+points+' 对相符细节，分布跨度约为整页'+(tall?'宽':'高')+'的 '+round(span*100)+'%。请换几处核对。';
   const pct=n=>Number((n/100).toFixed(2))+'%';
   detail.textContent='第 '+number(leftId)+' 张'+(tall?'下':'右')+'裁 '+pct(first.trim[tall?3:2])+
    '，第 '+number(rightId)+' 张'+(tall?'上':'左')+'裁 '+pct(second.trim[tall?1:0])+
    '，大小 '+second.scale/10+'%，'+(tall?'横':'纵')+'向错位 '+second.offset/10+'%。采用会清除临时试读，请再检查相邻页缝。';
   const extent=min(228,A.width-overlap/2-2,(B.width*second.scale/first.scale)-overlap/2-2);
   current={first,second,markY:0,release(){left.strip.width=right.strip.width=0},show(i){
    current.markY=marks[i]/H;tabs.forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)));
    draw(before,A,B,left.strip,right.strip,A.part,B.part,marks[i],extent);
    draw(after,A,B,left.strip,right.strip,first,second,marks[i],extent)
   }};
   current.show(1);check.hidden=false;apply.disabled=false
  }catch(e){if(!signal.aborted)message.textContent=e.message||'这两张原页暂时无法比对。'}
  finally{if(signal.aborted||!current){if(left)left.strip.width=0;if(right)right.strip.width=0}}
 }
 return new Promise(resolve=>{
  const finish=value=>{release();dialog.close();dialog.remove();resolve(value)};
  cancel.onclick=()=>finish(null);
  dialog.oncancel=e=>{e.preventDefault();e.stopPropagation();finish(null)};
  apply.onclick=()=>{if(current)finish({first:current.first,second:current.second,markY:current.markY})};
  select.onchange=preview;dialog.showModal();preview()
 })
}
g.SpreadAlign={band,estimate,open};
})(globalThis);

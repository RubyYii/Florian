/* 配对只给候选。输入限原页像素、文字位置、当前可见原段及本页已圈图框。 */
((g)=>{
'use strict';
const M=1e6,clamp=(n,end)=>Math.min(end,Math.max(0,n));
function iou(a,b){
 const d=Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
 return d/((a[2]-a[0])*(a[3]-a[1])+(b[2]-b[0])*(b[3]-b[1])-d)
}
const unitRect=([x,y,w,h])=>[x,y,x+w,y+h].map(n=>clamp(Math.round(n*M),M));
// 检测用灰度小图。原图逐带读取，用相交面积作整数权重，避开不同画布的缩放滤镜。
// 保留原页供显示、裁图和逐字识读。透明部分按白纸合成。
function sample(sheet){
 const {width:W,height:H}=sheet,k=Math.min(1,1024/Math.max(W,H));
 const w=Math.max(1,Math.round(W*k)),h=Math.max(1,Math.round(H*k)),ctx=sheet.getContext('2d');
 const sums=new Float64Array(w*h),lum=new Uint8Array(w*h),stripe=Math.max(1,Math.floor(524288/W));
 const left=new Uint16Array(W),weight=new Uint32Array(W);
 for(let x=0;x<W;x++){
  left[x]=Math.floor(x*w/W);
  weight[x]=Math.min(w,(left[x]+1)*W-x*w)
 }
 for(let top=0;top<H;top+=stripe){
  const count=Math.min(stripe,H-top),{data}=ctx.getImageData(0,top,W,count);
  for(let y=top,i=0;y<top+count;y++){
   const row=Math.floor(y*h/H),a=Math.min(h,(row+1)*H-y*h),b=h-a;
   for(let x=0;x<W;x++,i+=4){
    const dark=(1020-data[i]-2*data[i+1]-data[i+2])*data[i+3];
    const j=row*w+left[x],p=weight[x]*dark;
    sums[j]+=a*p;
    if(b)sums[j+w]+=b*p;
    if(weight[x]<w){
     const q=(w-weight[x])*dark;
     sums[j+1]+=a*q;
     if(b)sums[j+w+1]+=b*q
    }
   }
  }
 }
 for(let i=0;i<lum.length;i++)lum[i]=Math.round(255-sums[i]/(1020*W*H));
 return {lum,w,h}
}
// 只认连续成片、行距相近且行间留白的笔画。单行题名、图内零散字仍留在画面里。
function textBand(lum,w,h){
 if(Math.min(w,h)<128)return null;
 const rows=new Uint16Array(h),cols=new Uint16Array(w),ink=new Uint8Array(w*h);
 const d=Math.max(2,Math.round(Math.max(w,h)/256)),e=d*w;
 for(let y=d;y<h-d;y++)for(let x=d;x<w-d;x++){
  const i=y*w+x,v=lum[i];
  if(v<175&&Math.max(lum[i-d],lum[i+d],lum[i-e],lum[i+e])-v>32){
   rows[y]++;cols[x]++;ink[i]=1
  }
 }
 function search(proj,vertical){
  const len=proj.length,span=vertical?h:w,blur=d-1,curve=new Float64Array(len),peaks=[];
  for(let i=blur;i<len-blur;i++){
   for(let j=i-blur;j<=i+blur;j++)curve[i]+=proj[j];
   curve[i]/=(2*blur+1)*span
  }
  for(let i=d;i<len-d;i++){
   if(curve[i]<.10)continue;
   let peak=true;
   for(let j=1;j<=2*d;j++)if(curve[i-j]>=curve[i]||curve[i+j]>curve[i]){peak=false;break}
   if(peak)peaks.push(i)
  }
  let best=null;
  for(let i=0;i+4<peaks.length;i++){
   const start=peaks[i];let end=start,pitch=peaks[i+1]-start;
   if(pitch<3*d||pitch>Math.min(len*.11,18*d))continue;
   // 第一行之前也应有空隙。避免把紧挨文字的画框底边算成一行。
   if(start>pitch*.75&&Math.min(...curve.subarray(Math.floor(start-.75*pitch),start))>.09)continue;
   for(let j=i+1;j<peaks.length;j++){
    const p=peaks[j],gap=p-end;
    if(gap<pitch*.72||gap>pitch*1.28)break;
    const valley=Math.min(...curve.subarray(end,p));
    if(valley>Math.min(curve[p],curve[end])*.49)break;
    end=p;pitch=(end-start)/(j-i);
    const count=j-i+1;
    if(count<5||end-start+pitch<len*.16||best&&count<=best.count)continue;
    const lo=clamp(Math.round(start-pitch/2),len),hi=clamp(Math.round(end+pitch/2),len);
    if(lo>len*.23&&hi<len*.77)continue;
    // 检查多数行沿书写方向有分散的笔画，排除片段、整根横线和栏线。
    let broad=0,coverage=0;
    for(const center of peaks.slice(i,j+1)){
     let width=0,solid=0,transitions=0,prev=0;
     const a=Math.max(0,Math.round(center-pitch*.4)),b=Math.min(len,Math.round(center+pitch*.4));
     for(let s=0;s<span;s++){
      let n=0;
      for(let z=a;z<b;z++)n+=ink[vertical?s*w+z:z*w+s];
      if(n)width++;
      if(Math.abs(n-prev)>=2)transitions++;
      prev=n;
      if(n>(b-a)*.9)solid++
     }
     if(width>=span*.38&&solid<width*.38&&transitions>=span*.04)broad++;
     coverage+=width/span
    }
    if(broad>=count*.72)best={vertical,lo,hi,count,coverage:coverage/count}
   }
  }
  return best
 }
 const row=search(rows,false),col=search(cols,true);
 // 方整抄本可能横竖都对齐。用横跨纸面的程度比较，避免截掉上图或侧图。
 return row&&(!col||row.coverage>=col.coverage)?row:col
}
// 在小图上找相邻笔画。先遮住分栏与题签，再压低扫描背景、直线和色卡的影响。
function regions(data,w,h,excluded=[],band=null){
 if(w<48||h<48)return [];
 const lum=data.length===w*h?data:new Uint8Array(w*h),mask=new Uint8Array(w*h);
 if(data!==lum)for(let k=0;k<lum.length;k++){
  const i=k*4;lum[k]=data[i+3]<128?255:(data[i]+data[i+1]*2+data[i+2])>>2
 }
 for(const box of excluded){
  const [l,t,r,b]=box.map((v,i)=>v*(i%2?h:w)/M);
  if((r-l)*(b-t)>.3*w*h)continue;
  for(let y=Math.max(0,Math.floor(t)-2);y<Math.min(h,b+2);y++)
   mask.fill(1,y*w+Math.max(0,Math.floor(l)-2),y*w+Math.min(w,Math.ceil(r)+2))
 }
 // 仅在边部查找贯穿的黑边或明暗分界，给纸内铺满的图保留空间。
 function margin(len,across,slope,stride,offset){
  let cut=Math.round(len*.012);
  for(let j=2;j<len*.49;j++){
   let dark=0,edge=0;
   for(let k=0,i=offset+j*slope;k<across;k++,i+=stride){
    if(lum[i]<70)dark++;
    if(Math.abs(lum[i]-lum[i-2*slope])>32)edge++
   }
   if((dark>across*.64&&j<Math.max(len*.1,cut+len*.08))||j<len*.23&&edge>across*.55)cut=j+4
  }
  return cut
 }
 let L=margin(w,h,1,w,0),R=w-margin(w,h,-1,w,w-1),T=margin(h,w,w,1,0),B=h-margin(h,w,-w,1,w*(h-1));
 if(band){
  const {vertical,lo,hi}=band,len=vertical?w:h;
  if(lo<=len*.23&&hi>=len*.77)return [];
  if(vertical){if(lo<=w*.23)L=Math.max(L,hi);else R=Math.min(R,lo)}
  else if(lo<=h*.23)T=Math.max(T,hi);else B=Math.min(B,lo)
 }
 const step=Math.max(2,Math.round(Math.max(w,h)/245)),nx=Math.ceil(w/step),ny=Math.ceil(h/step);
 const bins=new Uint16Array(nx*ny),strong=new Uint16Array(bins.length),used=new Uint8Array(bins.length);
 for(let y=Math.max(2,T);y<Math.min(h-2,B);y++)for(let x=Math.max(2,L);x<Math.min(w-2,R);x++){
  const i=y*w+x;if(mask[i])continue;
  const v=lum[i],high=Math.max(lum[i-2],lum[i+2],lum[i-2*w],lum[i+2*w]);
  if(high-v>=17){
   const z=Math.floor(y/step)*nx+Math.floor(x/step);bins[z]++;
   if(high-v>=52||v<143)strong[z]++
  }
 }
 const out=[],threshold=Math.max(1,Math.floor(step*step*.14));
 for(let k=0;k<bins.length;k++){
  if(used[k]||bins[k]<threshold)continue;
  const todo=[k],group=[];used[k]=1;
  let l=nx,t=ny,r=0,b=0,sum=0;
  while(todo.length){
   const z=todo.pop(),x=z%nx,y=Math.floor(z/nx);group.push(z);
   l=Math.min(x,l);t=Math.min(y,t);r=Math.max(x+1,r);b=Math.max(y+1,b);sum+=bins[z];
   for(let j=Math.max(0,y-2);j<=Math.min(ny-1,y+2);j++)for(let i=Math.max(0,x-2);i<=Math.min(nx-1,x+2);i++){
    const u=j*nx+i;if(used[u]||bins[u]<threshold)continue;
    used[u]=1;todo.push(u)
   }
  }
  // 小幅横长图下采样后可能少一行。仅对边缘密集的块放宽一个网格。
  const spare=t>ny*.08&&b<ny*.92&&r-l>1.4*(b-t)&&sum>w*h*.0004?1:0;
  if(r-l<nx*.042||b-t<ny*.044-spare||sum<w*h*.00028)continue;
  // 排除空心装裱边、折痕、淡水印。留下内部有较清楚笔画的块。
  let inner=0,ink=0;
  for(const z of group){
   const x=(z%nx-l+.5)/(r-l),y=(Math.floor(z/nx)-t+.5)/(b-t);
   if(x>.09&&x<.91&&y>.09&&y<.91){inner+=bins[z];ink+=strong[z]}
  }
  if(inner<sum*.18||ink<Math.max(8,w*h*.000045)){
   // 实色图内部可能全无笔画，均匀抽查内区，不能只看边缘。
   let filled=0;
   for(let j=1;j<=5;j++)for(let i=1;i<=5;i++){
    const z=Math.floor((t+(b-t)*j/6)*step)*w+Math.floor((l+(r-l)*i/6)*step);
    if(!mask[z]&&lum[z]<143)filled++
   }
   if(filled<18)continue
  }
  if((l*step<L+5*step||r*step>R-5*step)&&(t*step<T+5*step||b*step>B-5*step)&&(r-l)*(b-t)<nx*ny*.032)continue;
  const rect=[l-2,t-2,r+2,b+2].map((n,i)=>clamp(Math.round(n*step*M/(i%2?h:w)),M));
  if(band){
   const axis=band.vertical?0:1,len=band.vertical?w:h;
   if(band.lo<=len*.23)rect[axis]=Math.max(rect[axis],Math.ceil(band.hi*M/len));
   else rect[axis+2]=Math.min(rect[axis+2],Math.floor(band.lo*M/len))
  }
  out.push({rect,sum})
 }
 // 全幅画面内部偶有整条装裱边。只压掉贴边的窄条，保留图中图。
 function rim([l,t,r,b]){
  return (r-l<M*.08&&(l<M*.015||r>M*.985))||(b-t<M*.08&&(t<M*.015||b>M*.985))
 }
 const full=out.some(({rect:[l,t,r,b]})=>(r-l)*(b-t)>.9*M*M);
 return out.sort((a,b)=>b.sum-a.sum).filter((v,i,list)=>!(full&&rim(v.rect))&&!list.slice(0,i).some(u=>iou(u.rect,v.rect)>.72)).slice(0,12).map(v=>v.rect)
}

// 原字不改写，边界全部落在字形之间。无标点的推断另标，整段仍可选。
function clauses(s){
 const cuts=new Set([0,s.length]),guesses=new Set(),glyph=new Intl.Segmenter('zh',{granularity:'grapheme'}).segment(s);
 for(const m of s.matchAll(/[，。！？；、：,.!?;:،؛؟·\r\n]+[」』”’）】»]*/gu)){
  const i=m.index+m[0].length;if(i<s.length&&glyph.containing(i).index===i)cuts.add(i)
 }
 for(const m of s.matchAll(/(?:[未不無无非莫]?(?:[產产](?:[於于自]|(?=[\p{Script=Han}]))|生[於于]|每[入逢至]|一名|又名|或曰|相[傳传]))/gu)){
  const i=m.index;
  if(i<2||cuts.has(i)||glyph.containing(i).index!==i||/[不未無无非莫弗勿罕豈岂生物土出盛特所水財财遺遗家資资][產产]$/u.test(s.slice(i-1,i+1)))continue;
  if(/[未不無无非莫弗勿罕豈岂]/u.test(s[i-1])||!s.slice(0,i).trim())continue;
  cuts.add(i);guesses.add(i)
 }
 const starts=[...cuts].sort((a,b)=>a-b),out=[];
 for(let j=1;j<starts.length;j++){
  const start=starts[j-1],end=starts[j],quote=s.slice(start,end);
  if(quote.trim())out.push({start,end,quote,guess:guesses.has(start)||guesses.has(end)})
 }
 return out
}
function cues(s){
 const hints=[];
 if(/\p{Script=Arabic}/u.test(s))hints.push('按原件核对读序、附点和行界。先分清标记与独立图案，再判断是否有插图。');
 if(/\p{Script=Greek}/u.test(s))hints.push('逐个核对残字、缩写和附加符号。缺损处留疑，勿用画面内容补字。');
 if(/[A-Za-z]{3}/u.test(s))hints.push('对照原页检查分词和缩写。先区分页题、画内文字和正文，题名可能远离图像。');
 if(/或曰|相[傳传]|[聞闻]|[謂谓]|云|曰|似|疑|恐|[蓋盖]/u.test(s))hints.push('分清引述、推测与作者亲见，保留说话人和语气。');
 if(/[不無无未非莫勿弗]|[皆悉俱盡尽凡每必]|惟|唯/u.test(s))hints.push('保留否定和范围词。一个画例不能证明所有情形。');
 if(/其|此|彼|之者/u.test(s))hints.push('回读上文，先确认代词指哪一物。');
 if(/[產产]|出[於于]|生[於于]|[閩闽粵粤]|[海江]中/u.test(s))hints.push('产地需另查地名和出处，单看形色不能核定。');
 if(/月|[時时]節|春|秋|夏|冬|之候|孕|[則则]|入[網网]|常食|[藥药]性/u.test(s))hints.push('时令、习性或条件需旁证。画中一刻无法证明过程或频率。');
 if(/[贊赞圖图]$|一名|又名|[名號号]曰/u.test(s))hints.push('核对题名、别称与正文的关系，题签位置也可能指向另一幅。');
 if(/[赤紅红綠绿紫青黃黄黑白色斑點点紋纹]/u.test(s))hints.push('对照颜色、斑纹和所在部位，留意纸色、褪色及翻拍色差。');
 if(/[足翅目鬚须角尾長长短寬宽闊阔濶圓圆]/u.test(s))hints.push('放大核对部位和相对形状，检查有无遮挡或裁切。');
 return hints.length?hints:['先找原句所指的对象。画面不足时保留「无法判断」。']
}
// 只有原段确实落在窄列组中才借用整组的中心。长篇正文横跨数图时沿用原段。
function block(box,groups){
 if(!box||box[2]*box[3]>=.24)return null;
 const a=unitRect(box),x=(a[0]+a[2])/2,y=(a[1]+a[3])/2;
 for(const group of groups){
  if(group.length<2||!group.some(([l,t,r,b])=>l<=x&&x<r&&t<=y&&y<b))continue;
  const [l,t,r,b]=group.reduce(([l,t,r,b],v)=>[Math.min(l,v[0]),Math.min(t,v[1]),Math.max(r,v[2]),Math.max(b,v[3])],[M,M,0,0]);
  if(r-l<M*.26&&b-t<M*.4)return [l,t,r,b]
 }
 return null
}
// 距离用同一页的像素衡量。段框太大时取消位置推荐，绝不根据已有判词调序。
function rank(items,box,w,h,group=null){
 const reliable=box&&box[2]*box[3]<.24,[l,t,r,b]=reliable?unitRect(box):[0,0,0,0];
 return items.map(f=>{
  if(!reliable)return {...f,dist:null,why:'段框过宽或无原句，按图号列出'};
  const [x,y,u,v]=f.rect,dx=Math.max(0,x-r,l-u)*w/M,dy=Math.max(0,y-b,t-v)*h/M;
  const dist=Math.hypot(dx,dy);
  let score=dist,why=dx===0&&dy===0?'与段框重叠':dx===0?'段框上下':dy===0?'段框左右':'段框斜侧';
  if(group){
   const [gl,gt,gr,gb]=group,across=Math.max(0,x-gr,gl-u)*w/M,along=Math.max(0,y-gb,gt-v)*h/M;
   const offset=Math.abs((gl+gr-x-u)/2)*w/M;
   // 对齐上下题字时看横向中心，旁题则看相邻边。显示的仍是原段到框的最短间隔。
   const beside=along===0&&(v-gt>0&&gb-y>0)&&Math.min(gb,v)-Math.max(gt,y)>.45*(gb-gt);
   score=Math.hypot(across,along,beside?0:offset)+.1*dist;
   why=beside?'与列组并排':across===0?'与列组对齐':'偏离列组'
  }
  return {...f,dist,score,why:why+' · 距原段 '+Math.round(dist)+' 像素'}
 }).sort((a,b)=>a.score-b.score||a.n-b.n)
}
// 不复用完整缩略原件作为练习图片。先裁出选区，再缩放到显示分辨率。
function crop(sheet,rect,side){
 const [l,t,r,b]=rect.map((v,i)=>Math.round(v*(i%2?sheet.height:sheet.width)/M));
 const w=Math.max(1,r-l),h=Math.max(1,b-t),scale=Math.min(1,side/Math.max(w,h));
 const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));
 const ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(sheet,l,t,w,h,0,0,c.width,c.height);
 return c
}
function exercise(data){
 // 变量全由 JSON 读取，正文和署名一律作为纯文字插入。
 const payload=JSON.stringify(data).replaceAll('<','\\u003c');
 return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
 '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">'+
 '<title>看图前后 · 独立试读</title><style>body{font:16px/1.7 system-ui;margin:0;background:#f1f2ed;color:#213f39}main{max-width:700px;margin:4vh auto;padding:clamp(16px,4vw,36px);background:white;border-top:5px solid #236655;overflow-wrap:anywhere}h1{font-size:23px}blockquote{margin:20px 0;padding:20px;color:#183b34;background:#f8f4e7;font:24px/1.7 serif;white-space:pre-wrap}img{display:block;max-width:100%;max-height:55vh;margin:12px auto}textarea{display:block;font:inherit;box-sizing:border-box;width:100%;border:1px solid #8da49f;border-radius:6px;padding:10px;margin:12px 0}button{font:inherit;background:#236655;color:white;padding:8px 16px;border:0;border-radius:6px}button:disabled{opacity:.45}small{color:#556660}#credit{white-space:pre-wrap;font-size:14px}</style>'+
 '<main><small>独立试读　/　离线练习　·　无自动评分</small><h1>第一步　只读原句</h1><blockquote id="raw"></blockquote><p id="state"></p>'+
 '<label>这句话说了什么？哪些部分可能从图中看出来？<textarea id="first" rows="3" maxlength="4000"></textarea></label>'+
 '<button id="next" disabled>锁定初读，查看图像</button><div id="stage" hidden><h1>第二步　对照图像</h1><div id="pics"></div><p id="credit"></p>'+
 '<label>再读原句，记录判断。图可能配错，也可以答无法判断。<textarea id="second" rows="3" maxlength="4000"></textarea></label>'+
 '<label>哪里支持或反驳初读？保留或改变判断的依据是什么？<textarea id="why" rows="3" maxlength="4000"></textarea></label>'+
 '<button id="out" disabled>下载两次记录</button></div><p><small>只保存在当前页，刷新会清空。请勿写入个人信息。没有自动上传。</small></p></main>'+
 '<script type="application/json" id="task">'+payload+'</script><script>('+runExercise.toString()+')()</script></html>'
}
function runExercise(){
 const by=id=>document.getElementById(id),data=JSON.parse(by('task').textContent);
 by('raw').dir='auto';by('raw').textContent=data.quote;by('state').textContent=data.state;
 by('first').oninput=()=>{by('next').disabled=!by('first').value.trim()};
 by('next').onclick=()=>{
  const first=by('first').value;if(!first.trim()||by('first').readOnly)return;
  by('first').readOnly=true;by('stage').hidden=false;by('next').hidden=true;
  for(const url of data.images){
   const img=new Image();img.alt='选取的原图局部';img.src=url;by('pics').append(img)
  }
  if(data.joined)by('pics').append('按已有跨页排法合看，灰底为空隙。分界在'+(data.joined.tall?'由上到下':'由左到右')+'约 '+data.joined.seams.map(s=>Math.round(s*100)+'%').join('、')+' 处。');
  by('credit').textContent=data.credit;
  const ok=()=>by('second').value.trim()&&by('why').value.trim();
  by('second').oninput=by('why').oninput=()=>{by('out').disabled=!ok()};
  by('out').onclick=()=>{
   if(!ok())return;
   const record={schema:'reading-v1',trial:data.trial,first,second:by('second').value,why:by('why').value};
   const link=document.createElement('a');
   link.download='试读记录-'+data.trial+'.json';link.href=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}));
   document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  };
  by('stage').scrollIntoView()
 }
}
function node(tag,name='',cls=''){
 const el=document.createElement(tag);el.className=cls;el.textContent=name;return el
}
function place(el,rect){
 const [l,t,r,b]=rect.map(v=>v/1e4);Object.assign(el.style,{left:l+'%',top:t+'%',width:r-l+'%',height:b-t+'%'})
}
// 仅处理用户选定的一行。所有变换均在副本上进行，不把重排后的坐标当作原页坐标。
function lineImage(tile,tone){
 if(tone==='raw')return tile;
 const w=tile.width,h=tile.height,ctx=tile.getContext('2d');
 const patch=ctx.getImageData(0,0,w,h),d=patch.data,hist=new Uint32Array(511),values=new Uint16Array(w*h);
 for(let k=0,i=0;k<values.length;k++,i+=4){
  const r=d[i],g=d[i+1],b=d[i+2];
  // 朱字看红绿差。浅色字在深蓝底上取反红通道，减轻蓝底的影响。
  const v=tone==='red'?255+g-r:tone==='white'?255-r:Math.round((r+2*g+b)/4);
  hist[v]++;values[k]=v
 }
 function quantile(f){
  let n=0;
  for(let i=0;i<hist.length;i++){n+=hist[i];if(n>=w*h*f)return i}
 }
 const lo=quantile(.025),hi=quantile(.52);
 if(hi-lo<12)throw Error('这个选区的明暗或色差太小。请检查位置或换回原色。');
 const density=new Uint32Array(w);
 for(let k=0,i=0;k<values.length;k++,i+=4){
  const f=(values[k]-lo)/(hi-lo);
  const a=tone==='red'?Number(f>.73):tone==='spaced'?Number(f>.22):f*1.65-.39;
  d[i]=d[i+1]=d[i+2]=255*a;
  if(a<.5)density[k%w]++
 }
 ctx.putImageData(patch,0,0);
 const cv=node('canvas');
 if(tone==='spaced'){
  // 疏排字母只收窄空隙。弱小的点号可能不成组，须与上方原图逐字比较。
  const groups=[],gap=Math.max(2,Math.round(h*.034));
  for(let x=0;x<w;x++)if(density[x]>=gap){
   const last=groups.at(-1);
   if(last&&x-last[1]<=gap)last[1]=x;else groups.push([x,x])
  }
  const letters=groups.filter(([l,r])=>r-l>=Math.max(2,Math.round(h*.055)));
  if(letters.length<2||letters.length>64)throw Error('分不出稳定的字母间距，请缩小到一行或换回原色。');
  const pad=Math.max(4,Math.round(h*.09));
  cv.width=letters.reduce((a,[l,r])=>a+r-l+pad,Math.ceil(pad*1.5));cv.height=h;
  const c=cv.getContext('2d');c.fillStyle='white';c.fillRect(0,0,cv.width,h);
  let x=pad;
  for(const [l,r] of letters){c.drawImage(tile,l-1,0,r-l+3,h,x,0,r-l+3,h);x+=r-l+pad}
 }else{
  const scale=Math.min(2.5,120/h,2600/w);
  cv.width=Math.max(1,Math.round(w*scale))+40;cv.height=Math.max(1,Math.round(h*scale))+40;
  const c=cv.getContext('2d');c.fillStyle='white';c.fillRect(0,0,cv.width,cv.height);
  c.drawImage(tile,20,20,cv.width-40,cv.height-40)
 }
 return cv
}
function probePanel($,sheet,signal,toggle){
 const proof=g.ScriptProof;
 if(!proof||!g.FrakturEngine){$('Probe').hidden=true;return null}
 const panel=$('Probe'),method=$('Method'),tone=$('Tone'),number=$('Count'),out=$('Readings'),run=$('Read');
 const first=['dual-lat','old-grc','dual-ara','dual-fas','dual-chi_tra_vert'];
 for(const key of new Set([...first,...Object.keys(proof.pairs)])){
  if(proof.pairs[key])method.add(new Option(proof.pairTitle(key),key))
 }
 let base=null,area=null,job=null,ready=false;
 function cancel(){
  job?.abort();job=null;out.replaceChildren();run.textContent='本机试读'
 }
 function update(){
  cancel();
  if(!panel.open)return;
  const grid=method.value==='grid',code=proof.pairs[method.value]?.[0];
  $('CountLabel').hidden=!grid;$('ToneLabel').hidden=grid;
  const spaced=code&&!proof.rtl(code)&&!proof.east(code)&&proof.lang(code)!=='kor';
  tone.querySelector('[value=spaced]').disabled=!spaced;
  if(!spaced&&tone.value==='spaced')tone.value='raw';
  const spot=$('Sample');spot.replaceChildren();run.disabled=true;
  $('Area').disabled=!ready;$('Restore').hidden=area===base;
  if(!area){spot.textContent='请在原页框一行或一列字。';return}
  const [l,t,r,b]=area.map((v,i)=>Math.round(v*(i%2?sheet.height:sheet.width)/M));
  const w=r-l,h=b-t;
  if(w<5||h<5||w*h>3200000||Math.max(w,h)>6000||w*h>sheet.width*sheet.height*.55){
   spot.textContent='请在原页重框一行或一列字，避开相邻文字。';return
  }
  const preview=crop(sheet,area,540);spot.append(preview);
  if(grid){
   const n=number.valueAsNumber;
   if(!Number.isInteger(n)||n<1||n>48||n*5>h){
    spot.append(node('small','请按原图填入 1 至 48 格，每格至少高 5 像素。'));return
   }
   const c=preview.getContext('2d');c.fillStyle='#e6faff';
   for(let i=1;i<n;i++)c.fillRect(0,Math.round(i*preview.height/n),preview.width,1)
  }
  run.disabled=!ready||!method.value
 }
 function reset(rect){
  base=area=rect;number.value='';update()
 }
 function result(label,text,rtl=false){
  const v=node('p',text||'〔未读出〕');v.dir=rtl?'rtl':'auto';
  out.append(node('small',label),v)
 }
 run.onclick=async()=>{
  if(job){cancel();out.textContent='已停止试读。';return}
  const local=job=new AbortController(),stop=local.signal;
  run.textContent='停止试读';out.textContent='正在读取这段原图…';
  try{
   const tile=crop(sheet,area,6000),w=tile.width,h=tile.height;
   if(method.value==='grid'){
    const n=number.valueAsNumber;
    const cells=Array.from({length:n},(_,i)=>({b:[0,Math.round(i*h/n),w,Math.round((i+1)*h/n)]}));
    for(const precise of [false,true]){
     const rows=await g.HanEnhance.run(tile,{cells,rows:n,ends:[n],tone:'ink'},stop,()=>{},precise);
     stop.throwIfAborted();if(!precise)out.replaceChildren();
     result(precise?'逐格精读':'逐格快读',rows.map(row=>row?[...row.chars][0]:'□').join(''))
    }
   }else{
    const models=proof.pairs[method.value],input=lineImage(tile,tone.value);
    const readings=await g.FrakturEngine.run(input,{models,oneLine:true,signal:stop});
    stop.throwIfAborted();out.replaceChildren();
    if(tone.value!=='raw')out.append(node('small','处理后 · 请对照上方原图检查缺笔和附点'),input);
    for(const reading of readings)result(proof.names[reading.code],reading.text,proof.rtl(reading.code))
   }
   const [a,b]=[...out.querySelectorAll('p')].map(v=>v.textContent);
   const note=[a,b].includes('〔未读出〕')?'有未读出的结果。':a===b?'两路相同，仍需核字。':'两路有差异，请逐字核对。';
   out.append(node('small',note+'试读不写入原文、配对或练习。'))
  }catch(e){
   if(!stop.aborted)out.textContent=e.message||'本机试读未完成，请检查模型和选区。'
  }finally{
   if(job===local){job=null;run.textContent='本机试读'}
  }
 };
 panel.ontoggle=method.onchange=tone.onchange=number.oninput=update;
 $('Area').onclick=toggle;$('Restore').onclick=()=>reset(base);
 signal.addEventListener('abort',cancel,{once:true});
 return {reset,mark(rect){area=rect;update()},ready(){ready=true;update()},hide(v){
  if(v){cancel();panel.open=false}panel.hidden=v
 }}
}
// 只取跨页框在各原件上真正覆盖的像素。沿用原排法、错位和空隙，不把题名、批注画进裁图。
async function readCut(spread,cut,index,pages,source,signal){
 const I=g.Illustration,scene=I.compose(pages,spread),parts=[];
 for(const f of cut.figureIds.map(id=>index.figures.get(id))){
  const v=scene.boxes.find(p=>p.pageId===f.pageId),area=I.project(v,f.rect),{p,i,page}=index.byId.get(f.pageId);
  if(!area)throw Error('跨页框不可见');
  const [l,t,r,b]=area,rect=[v.l+(l-v.x)/v.fw,v.t+(t-v.y)/v.fh,(r-l)/v.fw,(b-t)/v.fh];
  parts.push({p,i,page,rect,area,original:f.rect})
 }
 const low=axis=>Math.min(...parts.map(q=>q.area[axis])),high=axis=>Math.max(...parts.map(q=>q.area[axis]));
 const x=low(0),y=low(1),w=high(2)-x,h=high(3)-y,scale=1600/Math.max(w,h);
 const cv=document.createElement('canvas');cv.width=Math.round(w*scale);cv.height=Math.round(h*scale);
 if(Math.min(cv.width,cv.height)<2)throw Error('局部过窄');
 const ctx=cv.getContext('2d'),pieces=[];ctx.fillStyle='#e1e5de';ctx.fillRect(0,0,cv.width,cv.height);
 for(const {p,i,page,rect,area,original} of parts){
  signal.throwIfAborted();const src=await source(p);signal.throwIfAborted();
  if(src.frame.some((n,k)=>n!==page.frame[k]))throw Error('原页尺寸变化');
  const [l,t,r,b]=area.map((v,k)=>Math.round((v-(k%2?y:x))*scale));
  if(l>=r||t>=b)throw Error('部分原页太窄');
  const tile=await src.read(rect,r-l,b-t,signal);signal.throwIfAborted();
  if(tile.rawBounds){
   const [a,d,sw,sh]=tile.rawBounds;
   ctx.drawImage(tile,(rect[0]-a)*tile.width/sw,(rect[1]-d)*tile.height/sh,rect[2]*tile.width/sw,rect[3]*tile.height/sh,l,t,r-l,b-t)
  }else ctx.drawImage(tile,l,t,r-l,b-t);
  tile.width=tile.height=0;
  pieces.push({bookPage:i+1,sha256:page.sha256,physicalPage:page.physicalPage,occurrence:page.occurrence,
   frame:page.frame,original,visibleXYWH:rect,pixels:[l,t,r,b]})
 }
 const seams=pieces.map(p=>p.pixels[scene.tall?1:0]).filter(n=>n>0).map(n=>n/(scene.tall?cv.height:cv.width));
 return {cv,info:{pieces,revision:spread.revision,direction:spread.direction,frame:[cv.width,cv.height]},seams,tall:scene.tall}
}
function caution(raw,units,items,w,h,columns,near){
 const group=box=>near?null:block(box,columns),label=s=>s.trim().length<=16&&/[贊赞圖图譜谱][。！？]?$/.test(s.trim());
 if(items.length&&label(raw.raw)){
  const leading=u=>rank(items,u.box,w,h,group(u.box))[0].n,n=leading(raw);
  const other=units.find(u=>u!==raw&&u.raw!==raw.raw&&label(u.raw)&&leading(u)===n);
  if(other)return '另一题名「'+other.raw+'」也把图 '+n+' 排在首位。请一并核对相邻图。'
 }
 return ''
}
function suggest(sheet,groups,rows=[]){
 const columns=groups.map(group=>group.map(z=>z.b.map((v,i)=>v*M/(i%2?sheet.height:sheet.width))));
 const ignore=columns.flat();
 for(const row of rows)ignore.push(unitRect(row.box));
 const {lum,w,h}=sample(sheet),band=textBand(lum,w,h);
 const boxes=regions(lum,w,h,ignore,band);
 const fragmented=boxes.length>=9&&boxes.filter(([l,t,r,b])=>(r-l)*(b-t)<.025*M*M).length>boxes.length/2;
 // 字也可能构成画面。仅在用户主动检查时展示未跳过文字的候选。
 const more=band?regions(lum,w,h).filter(r=>!boxes.some(v=>iou(v,r)>.72)):[];
 return {columns,boxes,fragmented,band,more}
}
function open({sheet,page,ref,units,figures,save,cuts=[]}){
 const dlg=node('dialog'),ctrl=new AbortController(),{signal}=ctrl,w=sheet.width,h=sheet.height;
 dlg.id='imDesk';dlg.setAttribute('aria-labelledby','imTitle');
 dlg.innerHTML='<div class="fi-head"><h2 id="imTitle">图文配对</h2><span id="imPage"></span><div class="spacer"></div><button id="imClose">暂不配对</button></div>'+
 '<div class="im-work"><div class="im-overview"><div id="imView"><div id="imPaper"><div id="imOverlay"></div></div></div>'+
 '<div class="im-note"><span>原段</span><span>图框</span><span>已选</span><button id="imSwitch" hidden>查看原段</button><span class="spacer"></span><button id="imDraw" disabled>补圈局部</button><button id="imZoom">放大查看</button></div></div>'+
 '<div id="imSide"><h3>1　选原句</h3><select id="imUnit" aria-label="选择原段"></select><div id="imParts"></div><div id="imCues"></div>'+
 '<details id="imProbe"><summary>对照原图试读一行或一列</summary>'+
 '<div class="im-fields"><select id="imMethod" aria-label="试读方法"><option value="">选择文字或书写方式</option><option value="grid">汉文竖列 · 逐格双读</option></select>'+
 '<label id="imCountLabel" hidden>格数 <input id="imCount" type="number" min="1" max="48" inputmode="numeric"></label>'+
 '<label id="imToneLabel"><select id="imTone" aria-label="试读图像处理"><option value="raw">原色</option><option value="ink">深色墨字</option><option value="red">提取朱字</option><option value="white">深底浅字</option><option value="spaced">疏排字母 · 收窄空隙</option></select></label></div>'+
 '<div id="imSample"></div><div class="im-actions"><button id="imArea" disabled>临时框字</button><button id="imRestore" hidden>恢复段框</button><button id="imRead" disabled>本机试读</button></div>'+
 '<div id="imReadings" role="status"></div></details>'+
 '<h3>2　对照图框 <small id="imTotal"></small></h3><select id="imCut" aria-label="本页或已圈跨页局部" hidden></select>'+
 '<div id="imTip"></div><div id="imAlert" hidden></div><label id="imOrder" hidden><input id="imNear" type="checkbox">仅按原段距离排列</label><button id="imErase" hidden>撤回上次补圈</button><div id="imCandidates"></div>'+
 '<button id="imMore" hidden>查看可能含正文的图框</button>'+
 '<details id="imStudy"><summary>制作「看图前后」练习</summary><p>选好原句和图框后，练习只带原句、校读状态、所选裁图及下方署名。裁图可能仍含字或印记。请核对授权和图内信息。对应表单独保存，留给出题人。</p>'+
 '<label>出处与署名（按授权要求填写）<textarea id="imCredit" maxlength="1200" rows="2"></textarea></label>'+
 '<div class="fi-row"><button id="imExport">下载练习</button><button id="imKey">下载对应表</button></div><p id="imTrial"></p></details></div></div>'+
 '<div class="im-base"><span id="imStatus" role="status"></span><button id="imKeep">只保留新框</button><button class="solid" id="imUse">带到核对</button></div>';
 const $=k=>dlg.querySelector('#im'+k),preview=crop(sheet,[0,0,M,M],2048);
 $('Paper').prepend(preview);$('Page').textContent='第 '+page+' 张';
 const rows=units.map(u=>{
  const layer=u.witness?.trim()?'witness':'text',raw=u[layer]||'';
  return {...u,layer,raw,state:(layer==='witness'?'忠实转写':'校读稿')+' · '+(u.ready&&(layer==='witness'||u.witness==null)?'已核':'待核')}
 }).filter(u=>u.raw.trim());
 for(const [i,u] of rows.entries())$('Unit').add(new Option((i+1)+'　'+u.raw.slice(0,45)+'　· '+u.state,i));
 $('Unit').hidden=!rows.length;
 if(cuts.length&&rows.length){
  $('Cut').hidden=false;$('Cut').add(new Option('本页找图',''));
  for(const [i,c] of cuts.entries())$('Cut').add(new Option('跨页 · '+c.label,String(i)))
 }
 const items=figures.map((f,i)=>({id:f.id,name:f.name,rect:f.rect,n:i+1})),picked=new Set();
 let q=null,u=null,result=null,trial=null,done=false,zoom=false,report='本机查找中…',columns=[];
 let joined=null,loading=null,cutNote='',showCut=false,drawing=false,drag=null;
 const probe=probePanel($,sheet,signal,()=>draw(drawing==='probe'?false:'probe'));
 const chosen=()=>items.filter(f=>picked.has(f.n));
 let more=[];
 const nextNumber=()=>1+items.reduce((n,f)=>Math.max(n,f.n),0);
 function status(){
  const many=!!joined||picked.size>0,hasNew=chosen().some(f=>!f.id);
  $('Status').textContent=drawing==='probe'?'在原页框一行或一列字，仅供试读。':drawing?'在原图拖出局部。再点一次取消。':cutNote||report+'　已选 '+picked.size+' 框';
  $('Keep').disabled=!hasNew;$('Use').disabled=!many||!q;
  $('Export').disabled=$('Key').disabled=!many||!q||picked.size>8;
  $('Trial').textContent=picked.size>8?'每道练习最多 8 幅。':trial?'题号 '+trial:'选句或换图会生成新题号。'
 }
 function clearTrial(){trial=null;status()}
 function selectPart(part){
  q={...part,unitId:u.id,layer:u.layer};
  for(const button of $('Parts').children)button.setAttribute('aria-pressed',button.part===part);
  $('Cues').replaceChildren(node('strong',u.state+(part.guess?'　·　试断，请核边界':'')));
  for(const msg of cues(q.quote))$('Cues').append(node('p',msg));
  clearTrial()
  warn()
 }
 function warn(){
  const msg=q&&!$('Cut').value?caution(u,rows,items,w,h,columns,$('Near').checked):'';
  const detail=q&&/足|鬚|须|爪|目|翼|[鰭鳍]|斑[點点]/.test(q.quote)&&
   (joined||(picked.size?chosen():items).some(f=>(f.rect[2]-f.rect[0])*(f.rect[3]-f.rect[1])>M*M*.1));
  $('Alert').textContent=msg+(detail?' 原句提到局部，整幅图框可能过大。'+(joined?'请核对裁边。':'可点「补圈局部」标明细节。'):'');
  $('Alert').hidden=!$('Alert').textContent
 }
 function source(){
  draw(false);
  u=rows[+$('Unit').value];picked.clear();q=null;$('Parts').replaceChildren();
  const area=(u||units[0])?.box;
  probe?.reset(area?unitRect(area):null);
  if(u){
   const parts=clauses(u.raw);
   if(parts.length>1)parts.push({start:0,end:u.raw.length,quote:u.raw,whole:true});
   for(const part of parts){
    const e=node('button',part.whole?'整段':part.quote);e.dir='auto';e.part=part;e.onclick=()=>selectPart(part);$('Parts').append(e)
   }
   selectPart(parts[0])
  }else $('Cues').textContent='本页没有可选原文。可先保留图框，再回校译页识读或录入原文。译稿和试读候选不参与配对。';
  clearTrial();render()
 }
 function render(){
  const overlay=$('Overlay'),list=$('Candidates');overlay.replaceChildren();list.replaceChildren();
  $('Draw').hidden=!!$('Cut').value;$('Draw').disabled=!done;
  $('Erase').hidden=!!$('Cut').value||!items.some(f=>f.manual);
  $('More').hidden=!!$('Cut').value||!more.length;
  warn();
  if($('Cut').value){
   $('Order').hidden=true;$('Total').textContent='';$('Tip').textContent=joined?'使用已圈好的跨页局部。虚线标出页界，灰底为空隙。原句仍取自第 '+page+' 张。':cutNote;
   if(joined&&showCut){
    for(const s of joined.seams){
     const bar=node('div','','im-seam'+(joined.tall?' tall':''));bar.style[joined.tall?'top':'left']=s*100+'%';overlay.append(bar)
    }
   }else if(u){const text=node('div','','im-text');place(text,unitRect(u.box));overlay.append(text)}
   status();return
  }
  const cluster=block(u?.box,columns),group=$('Near').checked?null:cluster;
  $('Order').hidden=!cluster||items.length<2;
  if(group){const tint=node('div','','im-group');place(tint,group);overlay.append(tint)}
  if(u){const text=node('div','','im-text');place(text,unitRect(u.box));overlay.append(text)}
  $('Total').textContent=items.length?'共 '+items.length+' 框 · 可多选':'';
  $('Tip').textContent=items.length?(group?'兼顾浅色列组的对齐位置和间隔。':u&&u.box[2]*u.box[3]<.24?'按原段到图框的距离排列。':'按图号列出。')+'请核实所指对象。':done?'没有找到清楚的图框，可用「补圈局部」标记。':'正在排除文字和页面边缘…';
  const ordered=rank(items,u?.box,w,h,group);
  for(const f of ordered.sort((a,b)=>Number(!!b.manual)-Number(!!a.manual))){
   const rect=node('button','','im-box'),card=node('button','','im-card'),label=node('div');
   rect.dataset.n=card.dataset.n=f.n;rect.setAttribute('aria-label','选择图框 '+f.n);
   rect.append(node('span',f.n));place(rect,f.rect);overlay.append(rect);
   if(f.manual)rect.classList.add('im-manual');
   label.append(node('b',f.n+'　'+(f.manual?'手动补圈':f.id?'已有图框':f.unfiltered?'可能含正文':'候选图框')+(f.name?' · '+f.name:'')),node('small',f.why));
   card.append(crop(sheet,f.rect,210),label,node('span','✓'));list.append(card);
   const mark=()=>{for(const e of [rect,card])e.setAttribute('aria-pressed',picked.has(f.n))};
   rect.onclick=card.onclick=()=>{if(picked.has(f.n))picked.delete(f.n);else picked.add(f.n);mark();clearTrial();warn()};mark()
  }
  status()
 }
 function take(study){
  if(!q||(!picked.size&&!joined)||picked.size>8)return;
  trial ||= crypto.randomUUID();status();
  const credit=$('Credit').value,base={trial,quote:q.quote,state:u.state,credit};
  if(study){
   const images=joined?[joined.cv.toDataURL('image/png')]:chosen().map(f=>crop(sheet,f.rect,1280).toDataURL('image/png'));
   save(new Blob([exercise({...base,images,joined:joined?{seams:joined.seams,tall:joined.tall}:null})],{type:'text/html;charset=utf-8'}),'看图前后-'+trial+'.html')
  }else{
   const key={schema:'reading-key-v1',...base,sha256:ref.sha256,physicalPage:ref.physicalPage,occurrence:ref.occurrence,
    frame:[w,h],unitId:q.unitId,layer:q.layer,start:q.start,end:q.end,offset:'UTF-16 [start,end)',unitBox:u.box,
    rects:chosen().map(f=>f.rect),joined:joined?.info,scale:'rects 与 original 为原页百万分比 [左,上,右,下)，visibleXYWH 为原页比例，pixels 为合看图像素边界'};
   save(new Blob([JSON.stringify(key,null,2)],{type:'application/json'}),'对应表-'+trial+'.json')
  }
 }
 $('Export').onclick=()=>take(true);$('Key').onclick=()=>take(false);$('Credit').oninput=clearTrial;
 $('Unit').onchange=source;$('Near').onchange=render;
 function draw(on){
  drag?.outline.remove();drag=null;drawing=on;
  $('Paper').classList.toggle('im-draw',!!on);$('Draw').textContent=on===true?'取消补圈':'补圈局部';
  $('Draw').setAttribute('aria-pressed',on===true);
  $('Area').textContent=on==='probe'?'取消框字':'临时框字';
  $('Area').setAttribute('aria-pressed',on==='probe');status()
 }
 $('Probe').addEventListener('toggle',()=>{if(!$('Probe').open&&drawing==='probe')draw(false)});
 $('Draw').onclick=()=>draw(drawing!==true);
 $('More').onclick=()=>{
  for(const rect of more)if(!items.some(f=>iou(f.rect,rect)>.72))items.push({rect,n:nextNumber(),unfiltered:true});
  more=[];report='已展开含文字的候选，请核实是否有图';render()
 };
 $('Erase').onclick=()=>{
  const i=items.findLastIndex(f=>f.manual);
  if(i>=0){picked.delete(items.splice(i,1)[0].n);clearTrial();render()}
 };
 const point=(ev,r)=>[clamp((ev.clientX-r.left)/r.width,1),clamp((ev.clientY-r.top)/r.height,1)];
 function selection(ev){
  const [x,y]=point(ev,drag.bounds),[l,t]=drag.start;
  return [Math.min(x,l),Math.min(y,t),Math.max(x,l),Math.max(y,t)].map(v=>Math.round(v*M))
 }
 $('Paper').onpointerdown=ev=>{
  if(!drawing||ev.button!==0||drag||!ev.isPrimary)return;
  ev.preventDefault();const bounds=$('Paper').getBoundingClientRect(),outline=node('div','','im-draft');
  drag={id:ev.pointerId,bounds,outline,start:point(ev,bounds)};
  $('Paper').setPointerCapture(ev.pointerId);place(outline,selection(ev));$('Paper').append(outline)
 };
 $('Paper').onpointermove=ev=>{if(drag?.id===ev.pointerId)place(drag.outline,selection(ev))};
 $('Paper').onpointercancel=$('Paper').onlostpointercapture=ev=>{if(drag?.id===ev.pointerId)draw(false)};
 $('Paper').onpointerup=ev=>{
  if(drag?.id!==ev.pointerId)return;
  const rect=selection(ev),[l,t,r,b]=rect,bounds=drag.bounds,reading=drawing==='probe';draw(false);
  if((r-l)*bounds.width/M<5||(b-t)*bounds.height/M<5){
   $('Status').textContent=(reading?'字框':'补圈')+'太小，请放大后重新框选。';return
  }
  if(reading){probe.mark(rect);$('Status').textContent='已截取试读局部。原段位置和图框保持不变。';return}
  const same=items.find(f=>f.rect.every((v,i)=>v===rect[i]));
  const n=same?.n??nextNumber();
  if(!same)items.push({n,rect,manual:true});
  picked.add(n);clearTrial();render();$('Status').textContent='已选中图 '+n+'，共选 '+picked.size+' 框。请检查是否需要取消其他图框。'
 };
 function switchView(v){
  showCut=v;zoom=false;$('View').classList.remove('im-zoom');$('Zoom').textContent='放大查看';
  $('Paper').replaceChildren(v?joined.cv:preview,$('Overlay'));
  $('Switch').hidden=!joined;$('Switch').textContent=showCut?'查看原段':'查看跨页';
  dlg.classList.toggle('im-joined',!!joined);fit();render()
 }
 $('Switch').onclick=()=>switchView(!showCut);
 $('Cut').onchange=async()=>{
  draw(false);loading?.abort();loading=null;joined=null;picked.clear();cutNote='';clearTrial();
  const key=$('Cut').value;
  probe?.hide(!!key);
  if(!key){switchView(false);return}
  const next=cuts[+key],local=loading=new AbortController();
  cutNote='正在读取跨页局部…';switchView(false);
  try{
   const part=await next.load(local.signal);
   if(local.signal.aborted||signal.aborted)return;
   joined={...part,ids:next.ids};cutNote='跨页局部 · 已选 '+next.ids.length+' 个原页图框';switchView(true)
  }catch(err){
   if(local.signal.aborted||signal.aborted)return;
   cutNote='跨页局部无法完整读取。请重新核对原件和裁边。';render()
  }
 };
 $('Zoom').onclick=()=>{zoom=!zoom;$('View').classList.toggle('im-zoom',zoom);$('Zoom').textContent=zoom?'恢复适屏':'放大查看';fit()};
 function fit(){
  const view=$('View'),img=showCut?joined.cv:sheet,n=Math.min(view.clientWidth-20,(view.clientHeight-20)*img.width/img.height);
  $('Paper').style.width=Math.max(1,zoom?Math.max(n*2,Math.min(1600,img.width)):n)+'px'
 }
 const resize=new ResizeObserver(fit);
 async function scan(){
  try{
   const groups=await g.HanPicture.find(sheet,signal,s=>{if(!signal.aborted){report=s;status()}});
   signal.throwIfAborted();
   const res=suggest(sheet,groups,rows);columns=res.columns;
   const fresh=res.fragmented?[]:res.boxes;
   for(const rect of fresh)if(!items.some(f=>iou(f.rect,rect)>.72))items.push({n:items.length+1,rect});
   more=res.more.filter(rect=>!items.some(f=>iou(f.rect,rect)>.72));
   report='新发现 '+(items.length-figures.length)+' 框 · 仅供选择';
   if(res.fragmented)report='碎片过多，已暂停推荐，请人工圈图';
   else if(res.band)report=fresh.length?'已避开成排文字 · 新发现 '+(items.length-figures.length)+' 框':'疑似密集文字，未推荐新图框'
  }catch(err){
   if(signal.aborted)return;
   report='本机分栏未完成，可用已有框或返回手圈'
  }
  done=true;probe?.ready();dlg.dataset.ready='true';render()
 }
 return new Promise(resolve=>{
  // 关闭时立即释放本次识别并交回选择，避免下一次打开时旧任务或旧选区尚未退出。
  function finish(){
   if(signal.aborted)return;
   ctrl.abort();loading?.abort();resize.disconnect();dlg.onclose=null;dlg.close();dlg.remove();resolve(result)
  }
  dlg.oncancel=e=>{e.preventDefault();e.stopPropagation();if(drawing)draw(false);else finish()};
  dlg.onclose=finish;$('Close').onclick=finish;
  $('Use').onclick=()=>{if(q&&(joined||picked.size)){result={items:joined?joined.ids.map(id=>({id})):chosen(),quote:q};finish()}};
  $('Keep').onclick=()=>{result={items:chosen().filter(f=>!f.id)};finish()};
  document.body.append(dlg);dlg.showModal();fit();resize.observe($('View'));source();scan()
 })
}
g.IllustrationMatch={regions,clauses,cues,rank,iou,unitRect,block,suggest,open,readCut,sample};
})(globalThis);

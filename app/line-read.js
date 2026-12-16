// 本机逐行取图和复读。只接受原件、既存读数和可选的书内异页字样，不读转写稿或译稿。
((g)=>{
'use strict';
const M=1e6,codes=['frk','deu_latf'];
const stop=signal=>{if(signal?.aborted)throw new DOMException('已停止','AbortError')};
const key=s=>s.normalize('NFC').replaceAll('ſ','s'),lower=s=>key(s).toLowerCase();
const check=(v,m)=>{if(!v)throw Error(m)};
// 估计正文高度，以行高而非整页宽度决定像素大小。第一版保留细笔，第二版偏重水平方向减墨，第三版双向减墨。
function prepare(image,band,pass){
 const width=image.width,h=band.b-band.a,raw=image.getContext('2d').getImageData(0,band.a,width,h);
 const src=raw.data,d=new Uint8Array(width*h),projection=[];
 for(let y=0,k=0;y<h;y++){
  let sum=0;
  for(let x=0;x<width;x++,k++){
   const a=k*4,v=src[a+3]<128?255:(src[a]*77+src[a+1]*150+src[a+2]*29+128)>>8;
   d[k]=v;sum+=255-v
  }
  projection.push(sum)
 }
 const top=Math.max(...projection),body=projection.filter(s=>s>=.42*top).length;
 if(top<width*6||body<5)return;
 const rx=pass===0?0:Math.max(1,Math.min(4,Math.round(body/(pass===1?32:20)))),ry=pass===2?Math.max(1,Math.floor(rx*.72)):0;
 if(rx){
  const buf=new Uint8Array(d.length);
  for(let y=0,k=0;y<h;y++)for(let x=0;x<width;x++,k++){
   let e=d[k];for(let m=Math.max(k-x,k-rx);m<=Math.min(k+rx,k+width-x-1);m++)e=Math.max(e,d[m]);buf[k]=e
  }
  for(let i=0;i<d.length;i++){
   let e=buf[i];for(let k=i-ry*width;k<=i+ry*width;k+=width)if(k>=0&&k<d.length)e=Math.max(e,buf[k]);
   const a=i*4;src[a]=src[a+1]=src[a+2]=Math.round(.18*d[i]+.82*e)
  }
 }
 const scale=Math.min(1.5,2450/width,125/h,[23,33,21][pass]/body);
 const w=Math.max(1,Math.round(width*scale)),height=Math.max(1,Math.round(h*scale)),pad=12;
 const tmp=document.createElement('canvas'),strip=document.createElement('canvas');
 tmp.width=width;tmp.height=h;tmp.getContext('2d').putImageData(raw,0,0);
 strip.width=w+2*pad;strip.height=height+2*pad;
 const c=strip.getContext('2d');c.fillStyle='white';c.fillRect(0,0,strip.width,strip.height);
 c.imageSmoothingQuality='high';c.drawImage(tmp,0,0,width,h,pad,pad,w,height);tmp.width=tmp.height=0;
 return {strip,pad,w,height,rx,ry,body}
}
async function collect(image,signal,progress=()=>{}){
 stop(signal);
 const {width,height}=image;
 check(width>0&&height>0&&width*height<=20000000,'请先在原件中框选一段。');
 const R=g.CriticalRead,lines=R.lines(R.profile(image)).filter(z=>!z.edge&&z.b-z.a>=14);
 check(lines.length&&lines.length<=30,'没有可靠的行带，或段落超过 30 行，请缩小选区。');
 const pack={version:1,width,height,lines:[]};
 for(const [i,band]of lines.entries()){
  const row={n:i+1,rect:[0,band.a,width,band.b],reads:[]};
  for(let pass=0;pass<3;pass++){
   stop(signal);
   progress('整行校读 · 第 '+(i+1)+' / '+lines.length+' 行 · '+['保留细笔','横向减墨','双向减墨'][pass]);
   const input=prepare(image,band,pass);if(!input)continue;
   const {strip,w,pad,rx,ry,height:h}=input;
   try{
    const reads=await g.FrakturEngine.run(strip,{oneLine:true,models:codes,signal});
    stop(signal);
    const unit=x=>Math.min(M,Math.max(0,Math.round(x*M)));
    for(const v of reads){
     if(!v.text||v.text.length>1800)continue;
     const loc=[];
     for(const {start,end,score,box:[x,y,r,b]}of v.words){
      const a=unit((x-pad)/w),z=unit((r-pad)/w);
      const yy=m=>unit((band.a+Math.max(0,Math.min(1,(m-pad)/h))*(band.b-band.a))/height);
      if(a<z&&yy(y)<yy(b))loc.push([start,end,score,a,yy(y),z,yy(b)])
     }
     row.reads.push({pass,model:v.code,rx,ry,w,h,text:v.text,loc})
    }
   }finally{strip.width=strip.height=0}
  }
  if(row.reads.length)pack.lines.push(row)
 }
 return pack
}
const latin=/^[a-zäöüßſ]{2,28}$/iu,wordRE=/[\p{L}\p{N}]\p{M}*(?:[\p{L}\p{N}]\p{M}*)*/gu;
function words(text){
 return Array.from(text.matchAll(wordRE),m=>({at:m.index,end:m.index+m[0].length,key:key(m[0])}))
}
function project(read,original){
 const t=words(read.text),out=[];let j=0;
 for(const q of read.loc||[]){
  const [a,b]=q;
  while(j<t.length&&t[j].at<a)j++;
  const v=t[j];if(!v||v.end>b||t[j+1]?.at<b||!latin.test(v.key))continue;
  const box=q.slice(original?2:3,original?6:7);
  if(box.length===4&&box.every(v=>Number.isFinite(v)&&v>=0&&v<=M)&&box[2]>box[0]&&box[3]>box[1])
   out.push({...v,box,conf:original?read.spans?.find(s=>s[0]===a)?.[2]??0:q[2]??0})
 }
 return out
}
// 每条识别路径至多接受一份空间对应。拒绝跨行、邻词搭边和一框多词。
function align(rect,line){
 const [l,t,r,b]=rect,dx=r-l,dy=b-t;let result;
 for(const w of line){
  const [a,u,c,v]=w.box,X=Math.min(r,c)-Math.max(l,a),Y=Math.min(b,v)-Math.max(t,u);
  if(X<.61*Math.max(dx,c-a)||Y<.44*Math.max(dy,v-u))continue;
  if(result)return;
  result={...w,fit:Math.round(100*X/Math.max(dx,c-a))}
 }
 return result
}
function distance(a,b){
 const d=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){
  let x=d[0];d[0]=i;
  for(let j=1;j<=b.length;j++){
   const prev=d[j];d[j]=Math.min(d[j]+1,d[j-1]+1,x+Number(a[i-1]!==b[j-1]));x=prev
  }
 }
 return d[b.length]
}
const confusion=[['f','s'],['i','l','t','j'],['u','n','m'],['c','e','o'],['k','t'],['r','v','x'],['b','h','d'],['a','ä'],['ö','o'],['u','ü'],['c','ch'],['k','ck'],['z','tz'],['ß','tz'],['rn','m'],['ch','h'],['ſ','s']];
function neighbors(s,add){
 for(const set of confusion)for(const a of set){
  for(let i=s.indexOf(a);i>=0;i=s.indexOf(a,i+1))for(const b of set)if(a!==b)add(s.slice(0,i)+b+s.slice(i+a.length))
 }
}
// 将常见断笔、长 s 和连字混淆化成可检索的近形串，再回到未折叠的拼写比较。
// 索引只来自随包的历史词表。折叠本身没有票权。
let forms;
const skeleton=t=>lower(t).replace(/ck/g,'k').replace(/tz|ß/g,'z').replace(/ch/g,'h').replace(/rn/g,'m')
 .replace(/[un]/g,'n').replace(/[sf]/g,'s').replace(/[lti]/g,'i').replace(/[bh]/g,'h')
 .replace(/[ce]/g,'e').replaceAll('ö','o').replaceAll('ä','a').replaceAll('ü','u');
function explore(token,add){
 if(!g.DTA19Forms||token.length<4)return;
 if(!forms){
  forms=new Map();
  for(const w of [...Object.keys(g.DTA19?.vocab||{}),...g.DTA19Forms.words.split(' ')]){
   if(w.length<4||w.length>24||!latin.test(w))continue;
   const k=skeleton(w),v=forms.get(k);
   if(!v)forms.set(k,w);else if(typeof v==='string'){if(v!==w)forms.set(k,[v,w])}else if(!v.includes(w))v.push(w)
  }
 }
 const lookup=k=>{
  const v=forms.get(k);
  if(typeof v==='string')add(v);else if(v&&v.length<=8)v.forEach(add)
 };
 const z=skeleton(token);lookup(z);
 if(token.length<6)return;
 for(let i=0;i<=z.length;i++){
  const l=z.slice(0,i),r=z.slice(i);
  if(r)lookup(l+r.slice(1));
  for(const ch of 'adeghijkmnopqrsuvwxyz'){
   if(r)lookup(l+ch+r.slice(1));lookup(l+ch+r)
  }
 }
}
function build(bundle,pack,view){
 check(bundle?.items?.length&&pack?.version===1,'请先保存多路择读并复读整行。');
 const {items,review}=bundle,W=pack.width,H=pack.height;
 if(review)check(review.width===W&&review.height===H,'复读尺寸与底稿不同。');
 if(view)check(view.im.w===W&&view.im.h===H&&view.source.sha===bundle.source.sha&&view.source.page===bundle.source.page,'字样和待校页不对应。');
 const base=g.ReadingChoice.rank(items).ranked[0].index,text=items[base].text,tokens=words(text),lm=g.GermanLM;
 check(lm,'请先加载本机历史德语词表。');
 // Recompute the protected reading only from the original recognition, never from the edited page.
 const selected=words(g.WordChoice.choose(items,{review,view}).text);
 check(selected.length===tokens.length,'原始择读的词位有变化，请重新识别。');
 const initial=items.map(x=>project(x,true)),extra=(review?.lines||[]).flatMap(x=>x.reads.map(r=>project(r,false)));
 const seen=new Set([...items,...(review?.lines||[]).flatMap(x=>x.reads)].flatMap(z=>words(z.text).map(w=>lower(w.key))));
 const rows=pack.lines.map(row=>({...row,tracks:row.reads.map(v=>project(v,false))}));
 const cells=[];
 for(const a of initial[base]){
  const j=tokens.findIndex(w=>w.at===a.at);
  if(j<0||selected[j].key!==a.key||a.key.length>24||/[-¬⸗‐=]/u.test(text[a.end]||'')||/[-¬⸗‐=]\s*$/u.test(text.slice(0,a.at)))continue;
  const mid=(a.box[1]+a.box[3])*H/(2*M),row=rows.find(z=>mid>=z.rect[1]&&mid<z.rect[3]);
  if(!row)continue;
  const prior=[...initial,...extra].map(t=>align(a.box,t)).filter(Boolean);
  const current=[];
  for(const [i,track]of row.tracks.entries()){
   const t=align(a.box,track);if(!t)continue;
   const {pass,model}=row.reads[i];current.push({...t,pass,model})
  }
  if(!current.length)continue;
  const left=[],right=[];
  for(const dir of [-1,1])for(let i=1;i<=2;i++){
   const w=tokens[j+dir*i],prev=tokens[j+dir*(i-1)];if(!w||!latin.test(w.key)||!lm.attested(w.key))break;
   const gap=dir===1?text.slice(prev.end,w.at):text.slice(w.end,prev.at);
   if(!/^[ \t\n]+$/u.test(gap))break;
   if(dir===1)right.push(w.key);else left.unshift(w.key)
  }
  const roots=new Set(prior.map(v=>v.key));roots.add(a.key);
  const fresh=new Set(current.map(x=>x.key));
  const proposals=new Map();
  const add=(k,origin)=>{
   if(!latin.test(k)||k.length<3||k.length>24||roots.has(k)||lower(k)===lower(a.key)||!lm.attested(k)||proposals.has(k))return;
   const diff=distance(lower(a.key),lower(k));
   if(diff>Math.max(2,Math.floor(a.key.length*.46)))return;
   proposals.set(k,{word:k,origin,diff})
  };
  for(const w of fresh)add(w,'整行复读');
  const known=lm.attested(a.key);
  if(!known||lm.freq(a.key)===0||!current.some(v=>v.key===a.key)){
   const style=k=>/^\p{Lu}/u.test(a.key)?k[0].toUpperCase()+k.slice(1):k;
   for(const w of [a.key,...fresh])if(!lm.attested(w))neighbors(lower(w),t=>add(style(t),'近形推读'));
   for(const w of [a.key,...fresh])explore(w,k=>add(style(k),'字形词表'));
   // 按一字编辑搜索常用词，必须回到同一词框校验。不给上下文模型看推读稿。
   const raw=lower(a.key);
   const accept=t=>{if(lm.freq(t)>=20)add(style(t),'词形推读')};
   for(let i=0;i<=raw.length;i++){
    const head=raw.slice(0,i),tail=raw.slice(i);
    if(tail)accept(head+tail.slice(1));
    for(const ch of 'abcdefghijklmnopqrstuvwxyzäöüß'){
     accept(head+ch+tail);if(tail)accept(head+ch+tail.slice(1))
    }
   }
   if(view?.bank?.words)for(const w of view.bank.words.keys()){
    if(Math.abs(w.length-a.key.length)>1||lower(w[0])!==lower(a.key[0])&&lower(w.at(-1))!==lower(a.key.at(-1)))continue;
    if(distance(lower(w),lower(a.key))<=1)add(w,'同书寻形')
   }
  }
  if(!proposals.size)continue;
  const stem=lm.score(left,a.key,right),oldSupport=prior.filter(v=>v.key===a.key).length;
  const options=[];
  for(const u of proposals.values()){
   if(!fresh.has(u.word)&&/^[A-ZÄÖÜ]/u.test(a.key)!==/^[A-ZÄÖÜ]/u.test(u.word))continue;
   const w=u.word,ctx=lm.score(left,w,right),hits=current.filter(z=>z.key===w),models=new Set(hits.map(t=>t.model)).size,passes=new Set(hits.map(t=>t.pass)).size;
   const confidence=Math.round(Math.max(0,...hits.map(t=>t.conf))),fit=Math.max(0,...hits.map(t=>t.fit));
   const delta=Math.round((ctx.log-stem.log)*10)/10;
   let shape=null,whole=null;
   if(view&&view.pages>=2){
    if(g.BookGlyph.comparable({before:a.key,after:w})){
     const z=g.BookGlyph.inspectVariant(view,{text,sha:bundle.source.sha,page:bundle.source.page},bundle,{before:text.slice(a.at,a.end),after:w,start:a.at,end:a.end});
     if(z.wordRect)shape={side:z.side,conflict:z.decision==='残字互相冲突',native:z.native,split:z.split?.side,parts:z.split?.parts.map(p=>[p.index,p.side,p.margin])}
    }
    const near=g.BookGlyph.wordSample(view,a.box,w);
    if(near?.cost!=null)whole=near
   }
   const skeletonGap=distance(skeleton(a.key),skeleton(w));
   const close=current.filter(t=>distance(lower(t.key),lower(w))<=1||skeleton(t.key)===skeleton(w)).length;
   options.push({...u,close,skeletonGap,newToSegment:!seen.has(lower(w)),models,passes,n:hits.length,confidence,fit,delta,freq:ctx.freq,pairs:ctx.bigrams,triples:ctx.trigrams,shape,whole})
  }
  if(!options.length)continue;
  cells.push({at:a.at,end:a.end,before:a.key,box:a.box,line:row.n,j,left,right,prior:[...roots],oldSupport,oldConfidence:Math.round(a.conf),known,
   oldAgain:current.filter(w=>w.key===a.key).length,reads:current,options})
 }
 return {base,width:W,height:H,source:bundle.source,area:bundle.box,cells}
}
function rate(c,o){
 const shape=o.shape?.side||0,near=o.whole?.cost??999,ok=near<=338;
 const lang=o.triples>0||o.pairs>=3&&o.delta>=2.5,word=o.freq>=5;
 const direct=o.models===2||o.n>=2&&o.confidence>=54;
 const weight=2*o.models+1.45*o.passes+o.n*.5+o.confidence/40+Math.min(3,Math.max(-3,o.delta*.45))+
  (lang?2:0)+(shape>0?3:0)+(ok?3:0)+(word?1:0)-o.diff-(c.known?4:0)-.55*c.oldAgain;
 const score=Math.round((weight+(o.close>=3?.8:0)+(!o.skeletonGap?.6:0))*10)/10;
 const reject=reason=>({score,reason});
 if(o.n&&!word&&!ok&&!lang&&o.confidence<55&&o.n<3)return reject('词形稀见且复核置信低');
 if(shape<0||o.shape?.conflict||near<999&&near>425)return reject('字形有反证');
 if(c.known&&(!direct||!lang&&shape<=0||!ok&&shape<=0&&!(o.models===2&&o.delta>=7&&o.pairs>=36)||o.delta<3))return reject('旧读有历史用例');
 if(!o.n&&!(ok&&near<=300&&word||shape>0&&(lang||o.delta>=3.2&&word)))return reject('缺少独立字形支持');
 if(o.n&&!ok&&shape<=0&&!lang&&(!word||o.confidence<54||o.delta<3))return reject('缺少词义支持');
 if(o.n&&!direct&&!ok&&shape<=0&&!(o.fit>=78&&o.confidence>=60&&word&&lang))return reject('整行复读支持不足');
 if(c.oldAgain>=3&&!ok&&shape<=0)return reject('复读仍支持底稿');
 if(o.n&&o.diff>=2&&!ok&&shape<=0&&!lang&&o.n<3)return reject('残字差距过大');
 if(o.n&&o.fit<70||score<(o.n?4.5:2.7))return reject('证据不足');
 return {score,reason:''}
}
function decide(d){
 const notes=[];
 for(const c of d.cells){
  const list=c.options.map(o=>({...o,...rate(c,o)})).sort((a,b)=>b.score-a.score||(a.word<b.word?-1:a.word>b.word?1:0));
  const q=list[0];if(!q)continue;
  const clashes=list.some(t=>t!==q&&t.shape?.side===1&&q.shape?.side===1&&t.delta>=q.delta-1);
  if(!q.reason&&!clashes&&(!list[1]||q.score-list[1].score>=1.4)){
   notes.push({...c,options:undefined,pick:q,grade:'复核建议'});continue
  }
  // 次级推读仅在未知词、原行有形近读数时列出。不可用它给下一个词作证。
  if(c.known||clashes)continue;
  const optional=list.filter(t=>t.word.length>=3&&t.shape?.side!==-1&&!t.shape?.conflict&&t.close>=1&&(t.n>=2||c.oldAgain<2||!t.skeletonGap)&&
   !list.some(v=>v!==t&&skeleton(v.word)===skeleton(t.word)&&v.delta>t.delta+1)&&
   (t.pairs>=5&&t.delta>3&&t.diff<=2||t.freq>=50&&t.word.length>=6&&(!t.skeletonGap||t.delta>=3)&&t.skeletonGap<=1&&t.diff<=2||
    t.models===2&&t.n>=3&&t.fit>=80&&t.word.length>=6)&&(!t.whole?.cost||t.whole.cost<425));
  if(optional.length===1)notes.push({...c,options:undefined,pick:optional[0],grade:'语境推读'})

 }
 return {base:d.base,source:d.source,area:d.area,width:d.width,height:d.height,notes}
}
g.LineRead=Object.freeze({collect,build,decide});
})(globalThis);

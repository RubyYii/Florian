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
 return {sha,entries:new Map(),seen:new Set(),pages:new Set(),count:0}
}
function add(bank,choice,canvas){
 const {source,box,items}=choice;
 check(cleanPage(source)&&source.sha===bank.sha&&fraction(box));
 const id=source.page+'|'+box.join(',');
 if(bank.seen.has(id))return;
 const im=pixels(canvas);
 if(choice.review)check(im.w===choice.review.width&&im.h===choice.review.height);
 const next=[];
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
g.BookGlyph=Object.freeze({create,add,target,compare,reconsider,names,recoveryLabels});
})(globalThis);

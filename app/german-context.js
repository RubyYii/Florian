// 重读产生旁证。原段、对齐词位、十路支持数和可替换字形始终取自首次识别。
((g)=>{
'use strict';
const norm=t=>t.normalize('NFC').replaceAll('ſ','s'),K=t=>norm(t).toLowerCase();
const stop=s=>{if(s?.aborted)throw new DOMException('已停止','AbortError')};
const models=['deu_latf','fraktur'],M=1000000;
const mul=(v,size)=>Math.round(v*M/size);
function candidates(items){
 const {base,rows}=WordChoice.groups(items),text=items[base].text,doc=GermanSentence.parse(text);
 const index=new Map(),focus=[];
 for(const row of rows){
  const a=row[0],j=doc.index.get(a.start);
  if(j==null||doc.words[j].end!==a.end)continue;
  const near=GermanForms.neighbors(text,a),opts=WordChoice.options(row,near,true);
  const top=opts.find(t=>t.key===a.key);
  const same=top.dual&&top.count>=Math.max(3,row.length*.65)&&top.conf>=45;
  index.set(j,{row,a,j,opts,near,same});
 }
 for(const w of index.values()){
  const {opts,a,j,near}=w;
  if(opts.length<2||near.cut||a.key.length<2||GermanForms.isName(a.key))continue;
  const forms=opts.filter(t=>t.form),known=opts.filter(t=>t.form||t.count>=2&&t.conf>=58);
  const dual=new Set(forms.map(t=>K(t.key))).size>1;
  const weak=[-1,1].some(d=>index.has(j+d)&&!index.get(j+d).same);
  if(!dual&&(!known.length||w.same&&opts.find(t=>t.key===a.key).form))continue;
  const priority=(dual?12:known.length>1?7:3)+(weak?3:0)+(!w.same?2:0);
  focus.push({...w,priority})
 }
 return {base,index,focus,doc}
}
function plan(items,canvas){
 const {base,index,focus,doc}=candidates(items),{height:h,width:w}=canvas;
 const bundle={version:1,base,width:w,height:h,lines:[]};
 if(!focus.length)return bundle;
 const R=CriticalRead,profile=R.profile(canvas),bands=R.lines(profile).filter(v=>!v.edge);
 const eligible=new Map();
 function schedule(k,priority){
  const cell=index.get(k);if(!cell)return;
  const [x,y,r,b]=cell.a.box,mid=(y+b)*h/(2*M),height=(b-y)*h/M;
  const band=bands.find(v=>v.a<=mid&&mid<v.b);
  if(!band||band.b-band.a<11||band.b-band.a>height*3.8||height>(band.b-band.a)*1.2)return;
  if(!eligible.has(band))eligible.set(band,{band,priority:0,starts:[]});
  const line=eligible.get(band);
  line.priority=Math.max(priority,line.priority);
  if(!line.starts.includes(cell.a.start))line.starts.push(cell.a.start)
 }
 for(const {j,priority}of focus){
  schedule(j,priority);
  for(const d of [-1,1,-2,2]){
   if(index.has(j+d)&&!index.get(j+d).same&&doc.words[j].sid===doc.words[j+d].sid)schedule(j+d,priority-1)
  }
 }
 const sorted=[...eligible.values()].sort((a,b)=>b.priority-a.priority||b.starts.length-a.starts.length||a.band.a-b.band.a);
 // 带完整基线和空白边距的局部行。限 6 行，不截半个词，也不在整页上重复推理。
 const ink=R.ink(canvas);
 for(const {band:{a,b},starts} of sorted.slice(0,6).sort((x,y)=>x.band.a-y.band.a)){
  const radius=ink.level==='重墨'||ink.radius===2?2:ink.radius===0&&b-a<55?0:1;
  bundle.lines.push({rect:[0,a,w,b],radius,starts:starts.sort((x,y)=>x-y)})
 }
 return bundle
}
async function collect(items,image,render,signal,report=()=>{}){
 stop(signal);
 const bundle=plan(items,image);
 let tmp,rad;
 try{
  for(const [i,line]of bundle.lines.entries()){
   stop(signal);
   report('复核语境 · 第 '+(i+1)+' / '+bundle.lines.length+' 行');
   const [l,t,r,b]=line.rect;
   if(line.radius!==rad){
    if(tmp&&tmp!==image)tmp.width=tmp.height=0;
    tmp=line.radius?await render(line.radius):image;rad=line.radius
   }
   stop(signal);
   if(tmp.width!==bundle.width||tmp.height!==bundle.height)throw Error('语境复读的页面尺寸发生变化。');
   const strip=CriticalRead.cut(tmp,t,b,Math.min(1.2,58/(b-t),2100/(r-l)));
   try{
    const result=await FrakturEngine.run(strip,{oneLine:true,models,signal});
    stop(signal);
    line.reads=models.map(code=>{
     const v=result.find(z=>z.code===code);
     if(!v||v.text.length>1600)return {text:'',loc:[]};
     const loc=[];
     for(const {start,end,score,box:[x,y,u,d]}of v.words){
      const box=[mul(x,strip.width),mul(t+y*(b-t)/strip.height,bundle.height),
       mul(u,strip.width),mul(t+d*(b-t)/strip.height,bundle.height)];
      if(box[0]<box[2]&&box[1]<box[3])loc.push([start,end,score,...box])
     }
     return {text:v.text,loc}
    })
   }finally{strip.width=strip.height=0}
  }
  return bundle
 }finally{if(tmp&&tmp!==image)tmp.width=tmp.height=0}
}
function overlaps([a,b,c,d],[l,t,r,u]){
 return Math.min(c,r)-Math.max(a,l)>=.70*Math.max(c-a,r-l)&&Math.min(d,u)-Math.max(b,t)>=.49*Math.max(d-b,u-t)
}
function readings(bundle,word){
 if(!bundle)return [];
 const y=(word.box[1]+word.box[3])*bundle.height/(2*M);
 const line=bundle.lines.find(o=>o.rect[1]<=y&&o.rect[3]>y);
 if(!line)return [];
 const out=[];
 for(const [model,v]of line.reads.entries()){
  const hits=v.loc.filter(row=>overlaps(word.box,row.slice(3)));
  if(hits.length!==1)continue;
  const [a,b,conf,...box]=hits[0],raw=v.text.slice(a,b);
  const m=/^[^\p{L}\p{N}]*?(\p{Script=Latin}[\p{Script=Latin}\p{M}]*)([^\p{L}\p{N}]*)$/u.exec(raw);
  if(!m||m[1].length>64)continue;
  out.push({key:norm(m[1]),model,conf:conf??0,box,pause:/[.;:!?]/u.test(m[2]),radius:line.radius})
 }
 return out
}
function trust(cell,reads){
 const {a,row,opts,same}=cell;
 const both=reads.length===2&&reads[0].key===reads[1].key;
 // 复读可能和少数初始路线同错。语境替换必须与底稿字形接近，
 // 即使两路局部识别碰巧一致，也不能用相差过大的词去支配别的词。
 const close=key=>ReadingChoice.distance([...K(a.key)],[...K(key)])<=Math.max(1,Math.floor([...a.key].length*.35));
 if(both&&!close(reads[0].key))return null;
 const ranked=opts.map(o=>{
  const local=reads.filter(t=>t.key===o.key);
  const strongest=Math.max(0,...local.map(t=>t.conf));
  const stable=o.dual&&o.count>=Math.max(3,row.length*.65)&&o.conf>=45;
  const backed=local.length&&strongest>=52&&(o.dual||o.count>=2||both);
  return {key:o.key,stable,backed:!!backed,local}
 });
 const confirmed=ranked.filter(v=>v.backed);
 const target=confirmed.length===1?confirmed[0]:null;
 // 校对依据互相冲突时先丢弃。重读得出的新词只作上下文，不作为改字候选。
 if(both&&reads.every(v=>v.conf>=60)&&!ranked.some(v=>v.key===reads[0].key)){
  if(same)return null;
  return {key:reads[0].key,local:reads}
 }
 const base=ranked.find(v=>v.key===a.key);
 if(same&&target&&target!==base&&!both)return null;
 if(target&&!close(target.key))return null;
 if(target&&(!same||target===base||both))return target;
 if(same&&!reads.some(v=>v.key!==a.key&&v.conf>=65))return {key:a.key,local:[]};
 return null
}
// 同一书影会让两个模型同时犯错。先检查已有初读和词形证据，不把复读一致当成独立的两票。
const reasons=Object.freeze({
 missing:'原十路中没有同形读数',unseen:'无足够的历史词形证据',conflict:'多个有据的语境词互相冲突',
 weak:'初读支持不足，局部复读不能单独作证',ambiguous:'易混字形还有更常见的读法',broken:'疑似断行词，先核两行',
 attested:'底稿有历史词形记录，替换词未获证实',unclear:'替换词缺少词形及一致的字形证据',
 minority:'底稿有相符的局部读数，替换依据不足',name:'专名或历史异体应先核对',
 alternative:'两种读法都有记录，现有证据不足以改动底稿'
});
function rejectCue(cell,proposed,near,left){
 if(!proposed)return '';
 const {a,opts,local}=cell,t=opts.find(o=>o.key===proposed.key);
 if(!t)return 'missing';
 if(near.cut)return 'broken';
 // 极短词的一笔就可能改变格支配。两次局部复读仍来自同一处墨迹，
 // 不能替代初读的多数支持。对语境弃权，原词及其候选仍可单独检查。
 if([...t.key].length<=2&&(t.count*2<=cell.row.length||!t.dual||t.sources<2))return 'weak';
 const L=g.GermanLM,f=s=>L?.freq(s)||0;
 const word=K(t.key),n=f(word);
 const solid=t.form||t.known||(word.length>3?L?.attested(word):n>=10000);
 if(!solid||!t.form&&!t.known&&word.length<=5&&n<100&&!agreeingAcrossSources(t))return 'unseen';
 function agreeingAcrossSources(v){return v.dual&&v.count>=4&&v.sources>=2&&v.conf>=65}
 // f 与长 s 容易在所有处理图上一同读错。只停用有危险的语境，绝不据此生成替换词。
 if(n<1500&&word.includes('f')&&f(word.replaceAll('f','s'))>Math.max(n*16,5000))return 'ambiguous';
 const agree=local.length===2&&local.every(v=>v.key===t.key&&v.conf>=55);
 if(!t.dual&&!(t.sources>=2&&t.count>=3&&(agree||t.form&&t.conf>=65)))return 'weak';
 if(t.count<2||t.conf<35&&!agree)return 'weak';
 if(t.key!==a.key&&!agree&&!(t.dual&&t.count>=3&&t.sources>1))return 'weak';
 const rivals=opts.filter(v=>v!==t&&(v.form||v.known||v.key.length>=4&&f(v.key)>0||v.key.length>=6&&L?.attested(v.key))&&
  v.count>=2&&(v.dual||v.sources>=2)&&v.count*2>=t.count);
 if(rivals.length&&(!agree||t.count<3||!t.dual)){
  // 两个词都可能时，不让弱势的复读凭同票翻案。只查未经更改的稳定左邻，不递归取证。
  if(!agree||!t.dual||!L||!left?.same||!near.left||near.left!==left.a.key||!f(near.left))return 'conflict';
  const support=k=>L.score([near.left],k,[]).bigrams;
  if(support(t.key)<Math.max(30,...rivals.map(v=>8*support(v.key))))return 'conflict'
 }
 return ''
}
// 仅限已存在的替换建议。保护不会把另一条候选自动写入原文，也不改变原始证据。
function preserve(frame,row,result){
 const a=row[0],{old,top,basis}=result,L=g.GermanLM;
 const near=GermanForms.neighbors(frame.doc.text,a);
 const slot=frame.slots.get(frame.doc.index.get(a.start));
 const reads=slot?.local||[],both=o=>reads.length===2&&reads.every(r=>r.key===o.key&&r.conf>=50);
 const known=o=>o.form||o.known||L?.attested(o.key);
 if(GermanForms.isName(a.key)||variant(a.key)===variant(top.key))return 'name';
 const cross=top.dual&&top.sources>=2&&top.count>=4&&top.conf>=60&&top.count>=2*old.count;
 if(near.cut&&known(old)&&!known(top))return 'broken';
 if(!known(top)){
  if(known(old))return 'attested';
  // 词表外长词也可以是真词。至少要有两模型跨档多数或高置信复读支持。
  if(!both(top)&&!cross)return 'unclear';
  if(both(old)||old.conf>=65&&old.count>=2&&!near.cut)return 'minority'
 }
 if(!known(old))return '';
 const syntax=basis.sentence?.anchor||basis.review?.kind==='syntax';
 const sequence=basis.review?.scores?.length>0;
 if(syntax||sequence)return '';
 if(both(old)&&!top.form)return 'minority';
 if(known(top)&&!top.form&&!both(top))return 'alternative';
 if(top.form&&top.count>old.count&&top.sources>=2&&top.conf>=60&&L?.freq(top.key)>20*L?.freq(a.key))return '';
 if(known(top)&&!old.form&&L?.freq(a.key)>=100&&a.key.length>=4&&!both(top)&&
    (!top.dual||top.count<=old.count||top.conf<55))return 'alternative';
 return ''
}
function prepare(doc,rows,review,filter=true){
 const slots=new Map();
 for(const row of rows){
  const a=row[0],i=doc.index.get(a.start);
  if(i==null||doc.words[i].end!==a.end)continue;
  const opts=WordChoice.options(row,GermanForms.neighbors(doc.text,a),true);
  const same=opts.some(o=>o.key===a.key&&o.dual&&o.count>=Math.max(3,row.length*.65)&&o.conf>=45);
  const local=readings(review,a);
  const cell={a,row,opts,local,same},proposed=trust(cell,local);
  const rejected=filter?rejectCue(cell,proposed,GermanForms.neighbors(doc.text,a),slots.get(i-1)):'';
  slots.set(i,{...cell,safe:rejected?null:proposed,rejected,candidate:proposed?.key||''})
 }
 return slots
}
// 每次只评估一个词。无论已经采纳或建议了什么，邻词均来自 prepare 固定的原始证据。
const caps=s=>/^[A-ZÄÖÜ]/u.test(s);
const variant=s=>K(s).replaceAll('th','t').replaceAll('ß','ss').replaceAll('ey','ei')
 .replaceAll('ue','ü').replaceAll('ae','ä').replaceAll('oe','ö').replace(/ni(ss|s)$/u,'nis');
const names={preserve:'保护底稿，待核',syntax:'按复读的语境重查句法',local:'局部两模型同读',lm:'历史德语词序',joint:'局部复读与历史词序',guard:'语境不可靠，撤去句法依据'};
function resolve(frame,row,prior,items){
 const {doc,slots,language,contests}=frame,a=row[0],i=doc.index.get(a.start),c=slots.get(i);
 if(!c||c.a!==a)return prior;
 const {opts,local}=c,old=opts.find(o=>o.key===a.key),status=contests.at(-1)?.start===a.start?contests.at(-1):null;
 const near=GermanForms.neighbors(doc.text,a),initial=prior?.top||old;
 if(near.cut||['variant','fragment'].includes(status?.rule)||a.key.length<2||GermanForms.isName(a.key))return prior;
 const signal=(t,k)=>t&&t.local.filter(x=>x.key===k);
 function hasBreak(j){
  const left=slots.get(j),right=slots.get(j+1);
  if(!left||!right)return false;
  // 同张图的墨点能在两模型的少数路线同时出现。每一模型都要过半，
  // 或由重读确认该模型的标点，才据此撤去已成立的语法依据。
  const totals=[0,0],marks=[0,0];
  for(const w of left.row){
   const next=right.row.find(q=>q.i===w.i);
   if(!next||next.start<w.end)continue;
   const gap=items[w.i].text.slice(w.end,next.start);
   if(/[\p{L}\p{N}]/u.test(gap))continue;
   totals[w.route%2]++;
   if(/[;:!?]/.test(gap))marks[w.route%2]++
  }
  return marks.every((n,m)=>n*2>totals[m]||left.local.some(r=>r.model===m&&r.pause&&r.conf>=50))
 }
 // 远距离主谓判断不能越过另一谓语、未可靠辨清的词或复读出的分句终止符。
 let guard=false;
 if(status?.anchor){
  const j=doc.index.get(status.anchorAt),pos=slots.get(j);
  guard=!pos?.safe||pos.safe.key!==pos.a.key;
  for(let n=Math.min(i,j);n<Math.max(i,j);n++)if(hasBreak(n))guard=true;
  if(status.rule==='agreement')for(let n=Math.min(i,j)+1;n<Math.max(i,j);n++){
   const w=slots.get(n);
   if(!w?.safe||GermanForms.verbNumber(w.a.key)||/(?:te|ten|tet|test)$/u.test(w.a.key)&&!caps(w.a.key))guard=true
  }
 }
 const side=step=>{
  const out=[];
  for(let j=i+step;Math.abs(i-j)<=2;j+=step){
   const t=slots.get(j);if(!t?.safe)break;
   const k=Math.min(j,j-step);
   const gap=doc.text.slice(doc.words[k].end,doc.words[k+1].start);
   if(!/^[\s’'‘„“”»«]+$/u.test(gap)||hasBreak(k))break;
   const {a,safe}=t;
   out.push({start:a.start,end:a.end,box:a.box,key:safe.key,reads:safe.local})
  }
  return step<0?out.reverse():out
 };
 const left=side(-1),right=side(1),context=[...left,...right];
 const L=g.GermanLM,known=o=>o.form||language&&L.freq(o.key)>=80;
 const scored=language&&context.length?opts.map(o=>({o,...L.score(left.map(v=>v.key),o.key,right.map(v=>v.key))})).sort((a,b)=>b.log-a.log):[];
 const [best,next]=scored;
 const both=o=>local.length===2&&local.every(r=>r.key===o.key)&&Math.max(...local.map(r=>r.conf))>=54;
 const agree=o=>signal(c,o.key).some(t=>t.conf>=45);
 const verified=opts.find(o=>both(o));
 let pick=initial,kind='',scores=[];
 const reason=status?.rule;
 const protectedWord=o=>GermanForms.isName(o.key)||o.key.length<2||/[a-zäöüß][A-ZÄÖÜ]/u.test(o.key)||
  opts.some(t=>t!==o&&variant(t.key)===variant(o.key)&&t.key!==o.key)||
  (['van','von'].includes(K(a.key))&&caps(near.right));
 function eligible(o){
  if(!known(o)||protectedWord(o)||protectedWord(old)||o.key===initial.key)return false;
  const exceptional=best?.o===o&&!old.form&&!L.freq(a.key)&&best.trigrams>=12&&best.log-next.log>=8&&
   best.lift-next.lift>=3&&context.length>=2&&o.conf>=45&&o.known&&o.key.length>=4;
  if(o.count<2&&(!o.form||!exceptional&&(!agree(o)||o.conf<48)||caps(o.key)||caps(a.key)))return false;
  if(caps(o.key)!==caps(a.key)&&(!both(o)||old.form||caps(o.key)||!o.form||o.count<2))return false;
  const d=ReadingChoice.distance([...K(o.key)],[...K(a.key)]);
  const limit=best?.o===o&&best.trigrams>=8&&agree(o)&&o.count>=3&&!L.freq(a.key)? .5 : .41;
  if(d>Math.max(1,Math.floor(a.key.length*limit)))return false;
  if(initial.key!==old.key&&initial.form&&!both(o))return false;
  if(old.form&&old.count>=row.length*.75&&!both(o))return false;
  return !GermanForms.isName(initial.key)
 }
 if(guard){
  pick=old;kind='guard'
 }
 // 同一原始坐标内只重算一次句法。只使用两路局部重读均确认的语境，
 // 不把模型推断或本轮的更改写回解析，跨分句、存疑的中间词一律避让。
 if(status&&frame.review&&(!status.anchor||guard)){
  const repaired=new Map();
  for(let j=Math.max(0,i-6);j<=Math.min(i+6,doc.words.length-1);j++){
   const x=slots.get(j);
   if(j===i||doc.words[j].sid!==doc.words[i].sid||!x?.safe||x.safe.key===x.a.key)continue;
   if(x.safe.local.length===2&&x.safe.local.every(v=>v.conf>=58)&&!GermanForms.isName(x.a.key)&&
      GermanForms.describe(x.safe.key,{},!!ReadingChoice.familiar(x.safe.key)).form)repaired.set(j,x)
  }
  if(repaired.size){
   const words=doc.words.map((w,j)=>{
    const key=repaired.get(j)?.safe.key;
    return key?{...w,k:K(key),text:key}:w
   });
   const rerun=GermanSentence.compare({...doc,words},a,opts,{sentence:true,cut:false});
   if(rerun?.top&&rerun.evidence?.anchor){
    const j=doc.index.get(rerun.evidence.anchor[0]),x=repaired.get(j);
    let clear=!!x;
    for(let k=Math.min(i,j);k<Math.max(i,j);k++){
     if(hasBreak(k)||k!==i&&k!==j&&!slots.get(k)?.same)clear=false
    }
    const t=rerun.top;
    if(clear&&t.key!==initial.key&&(t===old||eligible(t))&&t.count>=2&&(!verified||verified===t)&&
       !(best&&best.o!==t&&best.log-next.log>3&&best.trigrams>=8)){
     const anchor={start:x.a.start,end:x.a.end,box:x.a.box,key:x.safe.key,reads:x.safe.local};
     frame.audit.push({start:a.start,initial:initial.key,pick:t.key,kind:'syntax',context:[anchor],local,scores:[],guard});
     Object.assign(status,{rule:'syntax',pick:t.key,anchor:anchor.key,anchorAt:anchor.start,distance:Math.abs(j-i)});
     if(t===old)return null;
     return {replace:t,old,opts,record:{kind:'syntax',context:[anchor],local,scores:[],model:'',syntax:rerun.status.rule}}
    }
   }
  }
 }
 // 不拿高频先验代替词序证据。必须在相邻搭配上实际获益，且有原词框支持。
 if((!status?.anchor||guard)&&best&&eligible(best.o)){
  const win=best.o,lead=best.log-next.log,match=agree(win),pair=best.bigrams,tri=best.trigrams;
  const lift=best.lift-Math.max(...scored.slice(1).map(z=>z.lift));
  const margin=lead>=3.2&&lift>=1.55&&(tri>=8||pair>=26);
  const specific=tri>=12&&lead>=8&&lift>=3&&!initial.form&&!L.freq(initial.key)&&context.length>=2&&win.known&&win.conf>=45;
  const contradiction=!specific&&(verified&&verified!==win||local.some(r=>r.key===initial.key&&r.conf>=76)&&!match);
  const strong=win.dual||win.count>=3&&win.conf>=50||match||specific;
  const attested=win.form||win.count>=2&&best.freq>=100&&win.conf>=55;
  if(!contradiction&&strong&&attested&&margin&&(!known(initial)||win.count>=initial.count||match||tri>=10&&win.dual)){
   pick=win;kind=match||context.some(z=>z.reads.length)?'joint':'lm';
   scores=scored.map(z=>({key:z.key,log:Math.round(z.log*1000)/1000,bigrams:z.bigrams,trigrams:z.trigrams}))
  }
 }
 if((!status?.anchor||guard)&&verified&&eligible(verified)&&(!kind||kind==='guard')){
  const win=verified;
  if(win.form&&win.count>=2&&win.conf>=38&&(!initial.form||win.count>=initial.count&&win.dual)&&
     (!initial.known||win.known)&&!(best&&best.o!==win&&best.log-next.log>3&&(best.trigrams||best.bigrams>=30))){
   pick=win;kind='local'
  }
 }
 const audit={start:a.start,initial:initial.key,pick:pick.key,kind:kind||'hold',context,local,scores,guard};
 if(status||kind||local.length)frame.audit.push(audit);
 if(!kind)return prior;
 if(status){
  Object.assign(status,{rule:kind,pick:pick.key});
  if(guard){delete status.anchor;delete status.distance;delete status.anchorAt}
 }
 if(pick===old)return null;
 const record={kind,context:kind==='local'?[]:context,local,scores,model:scores.length?L.id:''};
 return {replace:pick,old,opts,record}
}
g.GermanContext=Object.freeze({collect,plan,prepare,readings,overlaps,resolve,preserve,reasons,names:Object.freeze(names)});
})(globalThis);

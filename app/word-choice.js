// 同框整段首选作为底稿。只换有两侧真实字框的完整拉丁字母词，保留标点和分行。
((g)=>{
'use strict';
const Q=g.ReadingChoice;
const fold=t=>t.normalize('NFC').replaceAll('ſ','s');
const requireOK=(test,why)=>{if(!test)throw Error(why)};
const merge=(a,b)=>!a?b.slice():[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];
const bounds=reader=>reader.reduce((box,z)=>merge(box,z.slice(2,6)),null);
const route=c=>c.radius*4+Number(c.lines)*2+c.model;
function tokens(c,i){
 const letters=[],at=new Map(),words=[];
 for(const m of c.text.matchAll(/[\p{L}\p{N}]\p{M}*/gu)){
  at.set(m.index,letters.length);letters.push(fold(m[0]))
 }
 const conf=new Map(c.spans.map(([a,b,v])=>[a,v]));
 for(const entry of c.loc||[]){
  const [a,b,,,,,symbols]=entry,raw=c.text.slice(a,b);
  const match=/^([^\p{L}\p{N}\p{M}]*)(\p{Script=Latin}[\p{Script=Latin}\p{M}]*)([^\p{L}\p{N}\p{M}]*)$/u.exec(raw);
  if(!match||!match[2])continue;
  const text=match[2],key=fold(text),start=a+match[1].length,end=start+text.length;
  if(/^[IVXLCDM]+$/u.test(text)||Array.from(key).length>64||!at.has(start))continue;
  const glyphs=symbols.filter(s=>s[0]>=start&&s[1]<=end);
  // 连字和组合符若不能与一个具体的原生框对应，不平分词框猜字位。
  if(!glyphs.length||glyphs[0][0]!==start||glyphs.at(-1)[1]!==end||
     glyphs.some(([l,r])=>!/^\p{L}\p{M}*$/u.test(c.text.slice(l,r))))continue;
  const lo=at.get(start),hi=lo+glyphs.length;
  const word={start,end,lo,hi,text,key,glyphs,box:bounds(glyphs),i,route:route(c),conf:conf.get(a)??null};
  words.push(word)
 }
 return {letters,words}
}
function overlaps(x,y){
 const [l,t,r,b]=x,[L,T,R,B]=y;
 const horizontal=(Math.min(r,R)-Math.max(l,L))/Math.max(r-l,R-L);
 const vertical=(Math.min(b,B)-Math.max(t,T))/Math.max(b-t,B-T);
 return horizontal>=.56&&vertical>=.48
}
// 先全段对齐，再要求两个方向都指向唯一同一个词，且在原图占据相同位置。
function matchRoute(src,dst){
 const owner=a=>{const ids=[];for(const w of a.words)for(let i=w.lo;i<w.hi;i++)ids[i]=w;return ids};
 const x=owner(src),y=owner(dst),forward=new Map(),back=new Map();
 function link(map,a,b){
  if(!a)return;
  if(!map.has(a))map.set(a,{other:b,n:0});
  const rec=map.get(a);if(rec.other!==b)rec.other=null;rec.n++
 }
 for(const [i,j] of Q.distance(src.letters,dst.letters,true)){
  if(i==null||j==null)continue;
  link(forward,x[i],y[j]);link(back,y[j],x[i])
 }
 const found=new Map();
 for(const [a,{other:b,n}] of forward)if(b&&back.get(b)?.other===a&&
    n>=.66*Math.max(a.glyphs.length,b.glyphs.length)&&overlaps(a.box,b.box))found.set(a,b);
 return found
}
function groups(items){
 const base=Q.rank(items).ranked[0].index,all=items.map(tokens),src=all[base];
 const maps=all.map((dst,i)=>i===base?null:matchRoute(src,dst));
 return {base,rows:src.words.map(a=>[a,...maps.map(tab=>tab?.get(a)).filter(Boolean)])}
}
// 德语常用虚词及数词仅用于消歧。没有匹配到的生词与人名仍可保留。
const common=new Set(('eines einem einen dieses dessen deren dieselbe derselbe derselben dasselbe diejenigen derjenige diejenige derjenigen dazwischen niemand jemand welche welcher welchem welchen welches was wer wem wen weshalb warum deswegen dann darum immer dort hier dahin während gegen etwa etwaige weder ebenso entweder sowohl damit dazu darin davon darüber noch bald seit indem unter obgleich vorher später ohne selbst nachdem zugleich wieder wirklich nichts niemals alle alles allen aller jede jeder jedem jeden mancher manchen etwas zwar eine zwei drei vier fünf sechs sieben acht neun zehn ersten zweiten dritten vierten fünften sechsten siebenten achten neunten zehnten wird werden müssen können kommen sollen wollen wissen').split(' '));
// 同模型在同一减墨档重复命中只算一次。每个模型的票权在 1 到 1.36 之间。
// 词置信是各模型内部的软证据，不把重复读数相乘当作联合概率。
function options(row,near,lexicon,expanded=true){
 const map=new Map();
 for(const w of row){
  if(!map.has(w.key))map.set(w.key,[]);
  map.get(w.key).push(w)
 }
 return Array.from(map,([key,members])=>{
  const families=[0,1].map(m=>members.filter(t=>t.route%2===m)).filter(v=>v.length);
  const weight=families.reduce((s,f)=>s+1+.18*(new Set(f.map(t=>t.route>>2)).size-1),0);
  const conf=families.reduce((s,f)=>s+Math.max(...f.map(w=>w.conf??0)),0)/families.length;
  const sources=new Set(members.map(w=>w.route>>2)).size;
  const count=members.length,dual=families.length===2;
  const known=!!(Q.familiar(key)||common.has(key.toLowerCase()));
  const {form,context}=lexicon?GermanForms.describe(key,near,known,expanded):{form:'',context:''};
  const bonus=form?(key.length>2?2.18:1.6)+(context ? .88 : 0):known?1.35:0;
  const score=weight+bonus+conf/200;
  return {key,members,sources,count,dual,score,known,conf,form,context}
 }).sort((a,b)=>b.score-a.score||a.key.localeCompare(b.key,'de'))
}
const upper=t=>/^[A-ZÄÖÜ]/u.test(t);
const modern=t=>t.toLowerCase().replaceAll('th','t').replaceAll('ß','ss').replaceAll('ey','ei');
function decide(row,text,lexicon,frame){
 const a=row[0],near=GermanForms.neighbors(text,a);
 if(frame.filter){
  const i=frame.doc.index.get(a.start);
  for(const [side,j]of [['left',i-1],['right',i+1]]){
   const x=frame.slots.get(j);
   // 复读异读已被拒绝时，不能连带删去底稿中另一个有词形依据的原词。
   if(x?.rejected&&(x.candidate===x.a.key||!x.opts.some(o=>o.key===x.a.key&&o.form)))near[side]=''
  }
 }
 const list=options(row,near,lexicon);
 const old=list.find(o=>o.key===a.key);
 const duel=lexicon&&GermanSentence.compare(frame.doc,a,list,{sentence:frame.sentence,cut:near.cut});
 if(duel){
  frame.contests.push(duel.status);
  if(duel.top)return duel.top===old?null:propose(duel.top,old,list,duel.evidence);
  // 新词形本身不足以推翻核心词表加字形证据。句法冲突、姓名、异体继续避让。
  const reason=duel.status.rule;
  if(duel.blocked||reason==='variant'||GermanForms.isName(a.key))return null;
  const core=lexical(a,near,options(row,near,true,false));
  if(core?.top.form&&!GermanForms.isName(core.top.key)){
   Object.assign(duel.status,{rule:'core',pick:core.top.key});
   return core
  }
  if(reason!=='uncertain'||old.form||!list[0].form)return null;
 }
 const decision=lexical(a,near,list);
 if(duel&&decision)Object.assign(duel.status,{rule:'lexical',pick:decision.top.key});
 return decision
}
function lexical(a,near,list){
 const old=list.find(o=>o.key===a.key),[top,second]=list;
 if(top===old||old.known||old.form||top.key.length<2||a.key.length<2)return null;
 if(near.cut&&(!top.dual||top.count<=old.count))return null;
 const margin=top.score-second.score;
 if(modern(top.key)===modern(a.key)||/[a-zäöüß][A-ZÄÖÜ]/u.test(top.key))return null;
 if(/[äöü]/iu.test(a.key)&&!/[äöü]/iu.test(top.key)&&old.count>1)return null;
 if((a.key==='van'||a.key==='von')&&upper(near.right))return null;
 if(top.form){
  if(top.form==='verb'&&upper(top.key)&&near.left&&!top.context)return null;
  // 不用局部词表把另一个已知读法压掉。罕见姓名和断词宁可交给校读者。
  if(margin<.29||list.some(v=>v!==top&&v.form&&v.count>=top.count&&!top.context))return null;
  const edits=Q.distance(Array.from(top.key),Array.from(a.key));
  const reliable=top.known&&top.count>=3&&top.sources>=2&&top.count>=old.count;
  if(edits>Math.max(1,Math.floor(Math.max(top.key.length,a.key.length)*(reliable ? .65 : .44))))return null;
  if(upper(a.key)!==upper(top.key)&&!top.context&&!reliable)return null;
  if(top.count===1){
   const close=edits===1,confident=top.conf>=56;
   // 单路必须是现有词形，有搭配或有明确字形近似且置信不低。无字框不进入 row。
   if(top.key.length<3&&!(close&&top.context&&confident))return null;
   if(!top.context&&(!close||!confident||upper(a.key)||upper(top.key)))return null;
   if(!top.context&&top.key.length===3&&top.conf<74)return null;
   if(!top.context&&list.some(v=>v!==top&&v.form))return null;
   if(upper(a.key)&&!['noun','pair'].includes(top.context))return null;
  }
 }else{
  if(top.count<2||margin<.31||top.score-old.score<.42)return null;
  if(!top.dual&&!(top.sources>=2&&top.count>=3&&(old.count===1||top.known)))return null;
  if(!top.known&&(top.count<3||top.sources<2||top.count<=old.count))return null;
  if(top.known&&top.count<3&&top.conf<80)return null;
  if(!top.known&&a.key.replaceAll('s','f')===top.key.replaceAll('s','f'))return null;
 }
 return propose(top,old,list)
}
function propose(top,old,list,evidence){
 const peak=list.filter(o=>o!==top).sort((x,y)=>y.count-x.count)[0];
 const winner=top.members.slice().sort((l,r)=>(r.conf??0)-(l.conf??0)||l.route-r.route)[0];
 const basis={form:top.form,context:top.context,competitor:peak.key,routes:peak.members.map(w=>w.route)};
 if(evidence)basis.sentence=evidence;
 return {winner,top,old,basis}
}
function label(n){
 return Q.label({model:n%2,radius:n>>2,lines:!!(n&2)})
}
function inkWord(w,items){
 const content=items[w.i].text;
 return {route:w.route,start:w.start,text:w.text,box:w.box,
  chars:w.glyphs.map(([a,b,...box])=>({letter:content.slice(a,b),box}))}
}
function deltas(change){
 const a=change.before.chars,b=change.after.chars,arr=[];
 const key=c=>c.letter.normalize('NFC');
 for(const [x,y] of Q.distance(a.map(key),b.map(key),true)){
  if(x!=null&&y!=null&&key(a[x])===key(b[y]))continue;
  arr.push({from:x==null?null:a[x],to:y==null?null:b[y],oldIndex:x,newIndex:y})
 }
 return arr
}
function compose(text,changes){
 let pos=0,next='';
 for(const {before:a,after:b}of changes){
  requireOK(a.start>=pos&&text.slice(a.start,a.start+a.text.length)===a.text,'改词位置与整段原读不符，请重新对照。');
  next+=text.slice(pos,a.start)+b.text;pos=a.start+a.text.length
 }
 return next+text.slice(pos)
}
function choose(items,{lexicon=true,sentence=true,review=null,local=!!review,language=!!g.GermanLM,filter=true,protect=true,view=null,shapes=true,bidirectional=true}={}){
 const {base,rows}=groups(items),changes=[];let disputed=0;
 const text=items[base].text,frame={doc:GermanSentence.parse(text),sentence,contests:[],audit:[]};
 if(lexicon&&sentence&&g.GermanContext&&(local&&review||language&&g.GermanLM)){
  requireOK(!local||!review||review.base===base,'复读底稿与整段首选不符。');
  frame.language=language&&!!g.GermanLM;frame.review=local?review:null;
  frame.filter=filter;frame.retained=[];frame.excluded=[];
  if(view&&(shapes||bidirectional))Object.assign(frame,{view,shapes,bidirectional});
  frame.slots=GermanContext.prepare(frame.doc,rows,frame.review,filter);
  for(const x of frame.slots.values())if(x.rejected)frame.excluded.push({start:x.a.start,key:x.candidate,reason:x.rejected,
   same:x.local.length===2&&x.local.every(t=>t.key===x.candidate)})
 }
 for(const row of rows){
  const a=row[0];
  if(row.every(w=>w.key===a.key))continue;
  disputed++;
  let result=decide(row,text,lexicon,frame);
  if(frame.slots){
   result=GermanContext.resolve(frame,row,result,items);
   if(result?.replace){
    const {replace,old,opts,record}=result;
    result=propose(replace,old,opts);result.basis.review=record
   }
  }
  let reason=result&&frame.slots&&protect&&GermanContext.preserve(frame,row,result);
  if(frame.view&&protect){
   const check=g.BookGlyph.reconsider(frame,row,result,reason,propose);
   if(check){
    result=check.proposal;reason=check.reason;
    if(['discover','restore'].includes(check.decision)){
     const contest=frame.contests.at(-1),trace=frame.audit.at(-1);
     if(contest?.start===a.start){
      contest.rule='print';contest.pick=result.top.key;
      delete contest.anchor;delete contest.anchorAt;delete contest.distance
     }
     if(trace?.start===a.start){trace.pick=result.top.key;trace.kind='print';trace.context=[];trace.scores=[]}
    }
   }
  }
  if(!result)continue;
  const {winner,top,old}=result;
  const change={before:inkWord(a,items),after:inkWord(winner,items),
   support:top.members.map(w=>w.route),against:old.members.map(w=>w.route),
   basis:result.basis,common:!!top.known};
  if(!deltas(change).length)continue;
  if(reason){
   const contest=frame.contests.at(-1);
   if(contest?.start===a.start){
    contest.rule='preserve';contest.pick=a.key;
    delete contest.anchor;delete contest.anchorAt;delete contest.distance
   }
   const trace=frame.audit.at(-1);
   if(trace?.start===a.start){trace.pick=a.key;trace.preserved=reason}
   frame.retained.push({reason,change});continue
  }
  changes.push(change)
 }
 return {base,original:text,changes,disputed,text:compose(text,changes),contests:frame.contests,...(frame.slots?{audit:frame.audit,retained:frame.retained,excluded:frame.excluded}:{})}
}
function proof(source,box,choice,changes){
 return {version:changes.some(c=>c.basis?.print)?5:changes.some(c=>c.basis?.review)?4:changes.some(c=>c.basis?.sentence)?3:2,at:new Date().toISOString(),sha:source.sha,page:source.page,box:box.slice(),
  original:choice.original,changes,text:compose(choice.original,changes)}
}
// 百万分比是原框内的相对位置。取图时按真实像素宽高还原，不以字数估算。
function cropRect(change,w,h){
 const [x,y,r,b]=merge(change.before.box,change.after.box);
 const dx=Math.max(6,Math.ceil((r-x)*w/1e6*.09)),dy=Math.max(4,Math.ceil((b-y)*h/1e6*.2));
 return [Math.max(0,Math.floor(x*w/1e6)-dx),Math.max(0,Math.floor(y*h/1e6)-dy),
  Math.min(w,Math.ceil(r*w/1e6)+dx),Math.min(h,Math.ceil(b*h/1e6)+dy)]
}
g.WordChoice=Object.freeze({choose,proof,compose,label,deltas,cropRect,groups,options});
})(globalThis);

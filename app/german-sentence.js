// 句内分析在同一份整段底稿上完成。证据位置始终指向未改动的 UTF-16 原串。
((g)=>{
'use strict';
const G=g.GermanForms,set=s=>new Set(s.split(' '));
const upper=t=>/^[A-ZÄÖÜ]/u.test(t);
const norm=s=>s.normalize('NFC').replaceAll('ſ','s').toLowerCase();
const accus=set('für um ohne gegen durch wider'),dative=set('mit nach aus zu von seit bei bey außer gegenüber samt nebst');
const subjectS=set('er es man wer jemand niemand jeder sie'),subjectP=set('wir sie beide alle');
const datPersonal=set('dir mir ihm ihr uns euch ihnen');
const accPersonal=set('dich mich ihn sie es uns euch');
const subject=set('ich du er sie es wir ihr man wer jemand niemand dieser dieses einer etwas');
const datVerb=set('folgt folgen hilft helfen dient dienen antwortet antworten gehört');
const nounDet=set('ein der die das den dem des eines eine einer einen einem diese dieser jener seine ihrer ihr ihre ihrer sein seinen seinem dergleichen dessen kein keine');
const clauseLead=set('daß dass ob weil wenn als obgleich obwohl sobald indem nachdem bevor damit da bis während');
const singular=set('ist war wird hat hätte sei sey kann muß müsse will soll würde'), plural=set('sind waren werden haben hätten seien seyen können müssen wollen sollen würden');
const numberPairs=['ist sind','war waren','hat haben','wird werden','wurde wurden','kann können','soll sollen','sey seyen','sei seien','will wollen','muß müssen','hatte hatten'].map(set);
const spelling=s=>norm(s).replaceAll('th','t').replaceAll('ß','ss').replaceAll('ey','ei').replaceAll('ue','ü').replaceAll('ae','ä').replaceAll('oe','ö').replaceAll('niß','nis').replaceAll('niss','nis');
const names={core:'沿用核心词表与字形判断',government:'介词与格',agreement:'主语与动词的数',head:'名词与限定词',subordinate:'从句末的谓语',personal:'代词与支配词',possessive:'句内主语与物主词',connector:'关联词搭配',address:'第二人称语境',repeat:'句中重现的词组',lexical:'底稿未收录，按词形与读数择优',consensus:'两模型同读，底稿仅一路',uncertain:'证据不足，保留底稿',variant:'保留历史异体或专名',fragment:'断词保留底稿'};
function parse(text){
 const words=Array.from(text.matchAll(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu),m=>({
  text:m[0],k:norm(m[0]),start:m.index,end:m.index+m[0].length
 }));
 const index=new Map();let sid=0;
 for(const [i,w]of words.entries()){
  const prev=words[i-1],gap=text.slice(prev?.end||0,w.start);
  const abbr=prev&&/^(?:[a-zäöü]|z|bzw|dr|hr|vgl|dgl|usw|cap|kap|vers|bd|comm|etc|[0-9]+)$/u.test(prev.k);
  w.clause=/[,;:]/u.test(gap);
  w.break=/[!?]/u.test(gap)||(!abbr&&/[.]/u.test(gap));
  if(w.break)sid++;
  w.sid=sid;index.set(w.start,i)
 }
 return {text,index,words}
}
function context(doc,word){
 const {text,index,words}=doc,i=index.get(word.start),w=words[i];
 if(!w||w.end!==word.end)return null;
 let first=i,last=i;
 while(first&&words[first-1].sid===w.sid)first--;
 while(last+1<words.length&&words[last+1].sid===w.sid)last++;
 let a=i,b=i;
 while(a>first&&!words[a].clause)a--;
 while(b<last&&!words[b+1].clause)b++;
 return {i,a,b,first,last,words,full:words[first].break&&(last+1<words.length||/[.!?]/u.test(text.slice(words[last].end)))}
}
function cues(option,cx){
 const {i,a,b,first,last,words}=cx,word=option.key,k=norm(word),signals=[];
 const l=i>a?words[i-1].k:'',r=i<b?words[i+1].k:'';
 const left=words.slice(a,i),right=words.slice(i+1,b+1),clause=[...left,...right];
 const add=(rule,strength,anchor)=>{
  if(anchor&&anchor!==words[i]&&!signals.some(v=>v.rule===rule))signals.push({rule,strength,anchor})
 };
 const nearLeft=(list,pred)=>list.slice().reverse().find(pred),inSet=s=>w=>s.has(w.k);
 const prep=nearLeft(left.slice(-3),inSet(new Set([...accus,...dative,'zum','zur','am','im','beim','vom'])));
 if(prep&&left.slice(left.indexOf(prep)+1).every(w=>G.describe(w.text,{},false).form==='adjective'||nounDet.has(w.k))){
  const dat=dative.has(prep.k)||!accus.has(prep.k);
  if((dat?datPersonal:accPersonal).has(k))add('personal',4,prep);
  const h=right.find(w=>upper(w.text)||!/(?:en|em|er|es|e)$/u.test(w.k));
  const tag=h?G.nounTags(h.text):'';
  // 与格复数 den 和阳性宾格 den 分开处理。名词性数同形时避让。
  if(dat&&tag==='p'&&k==='den')add('government',4,h);
  const single=!tag||!/[pf]/u.test(tag);
  if((dat?single&&/^(?:dem|einem|seinem|ihrem|welchem|diesem|jedem|jenem)$/u.test(k):
      (!tag||tag==='m')&&/^(?:den|einen|seinen|ihren|welchen|diesen|jeden|jenen)$/u.test(k)))add('government',tag||!right.length?4:2,prep);
  if(k==='herrn')add('government',4,prep);
 }
 // 寻找名词短语的中心，允许跨行和连续修饰语，遇到另一个限定词或动词即止。
 let head=null;
 for(const t of right){
  if(upper(t.text)){head=t;break}
  if(G.describe(t.text,{},false).form!=='adjective'&&!/^(?:ganz|sehr|so|zu|wohl|noch|gar|schon)$/u.test(t.k))break
 }
 if(head){
  const gender=G.nounTags(head.text);
  if(!prep&&(k==='die'||k==='das'||k==='der')){
   if(gender&&(k==='die'?/[fp]/u.test(gender):k==='das'?gender.includes('n'):gender.includes('m')))add('head',3,head);
   if(k==='die'&&!gender)add('head',2,head)
  }
  if(!prep&&k==='das'&&gender==='n'&&r!==head.k)add('head',4,head);
  if(/^(?:ein|kein|mein|dein|sein)$/u.test(k)&&/^(?:n|m)$/u.test(gender)&&!nounDet.has(l)&&!prep)add('head',3,head);
  if(/^(?:eine|keine|meine|deine|seine)$/u.test(k)&&gender==='f'&&!nounDet.has(l)&&!prep)add('head',3,head);
  if(k==='den'&&gender.includes('m')&&prep&&accus.has(prep.k))add('head',4,head);
  if(k==='der'&&gender==='f'&&prep&&dative.has(prep.k))add('government',4,prep);
  const subj=nearLeft(left,w=>['er','es','man','sie','wir','ich','du'].includes(w.k));
  if(subj&&!nounDet.has(l)&&(/^sein(?:em|en|e|es|er)?$/u.test(k)&&['er','es','man'].includes(subj.k)||
    /^ihr(?:em|en|e|es|er)?$/u.test(k)&&subj.k==='sie')){
   add('possessive',3,subj)
  }
 }
 if(datPersonal.has(k)&&k!=='uns'&&k!=='euch'&&!prep){
  add('personal',3,nearLeft(left,inSet(datVerb))||right.find(inSet(datVerb)));
  if(k==='dir')add('address',3,clause.find(inSet(set('du dich dein deine deinem deinen deiner'))))
 }
 if(!prep&&k==='den'&&i<b&&r==='herrn')add('head',3,words[i+1]);
 if(k==='herrn'&&i>a&&set('des dem den einen seinem meines unseres').has(l))add('head',4,words[i-1]);
 const marked=G.verbNumber(k);
 if(marked){
  // 对有限动词只采纳有明确数标记的主语。嵌套名词和并列结构不强判。
  const pronoun=nearLeft(left,w=>subjectS.has(w.k)||subjectP.has(w.k));
  if(pronoun&&pronoun.k!=='sie'&&!left.slice(left.indexOf(pronoun)+1).some(w=>G.verbNumber(w.k)||w.k==='und'||w.k==='oder')){
   if((marked==='p'?subjectP:subjectS).has(pronoun.k))add('agreement',4,pronoun)
  }else if(!pronoun&&left.length&&nounDet.has(left[0].k)&&!left.some(w=>w.k==='und'||w.k==='oder'||G.verbNumber(w.k))){
   const n=left.filter(w=>G.nounTags(w.text)),tag=n.length===1?G.nounTags(n[0].text):'';
   if(tag&&(marked==='p'?tag==='p':!tag.includes('p')))add('agreement',4,n[0])
  }
 }
 const aux=right.find(w=>singular.has(w.k)||plural.has(w.k));
 if((subjectP.has(k)||subjectS.has(k))&&k!=='sie'&&!prep&&!left.some(w=>subject.has(w.k))&&aux&&(subjectP.has(k)?plural:singular).has(aux.k))add('agreement',3,aux);
 // 从句引导词与句尾动词构成远距离证据。跳过括号内的节号和参考文献。
 if(clauseLead.has(k)&&right.length>=2&&(subject.has(r)||nounDet.has(r)||upper(right[0].text))){
  const end=nearLeft(right,w=>G.verbNumber(w.text));
  if(end&&right.indexOf(end)>=1&&right.length-right.indexOf(end)<=2)add('subordinate',4,end)
 }
 // 跨分句搭配只在当前句中找，不取上句、下句或已改词。
 const pairs={entweder:'oder',weder:'noch',sowohl:'als',zwar:'aber',wenn:'so'};
 if(Object.hasOwn(pairs,k))add('connector',3,words.slice(i+2,last+1).find(w=>w.k===pairs[k]&&w.clause));
 for(let j=first;j<=last;j++){
  if(j===i||words[j].k!==k)continue;
  if(i>a&&j>first&&words[j-1].k===l&&i<b&&j<last&&words[j+1].k===r)add('repeat',4,words[j])
 }
 return signals.sort((x,y)=>y.strength-x.strength)
}
function compare(doc,source,options,{sentence=true,cut=false}={}){
 const known=options.filter(v=>v.form);
 if(new Set(known.map(v=>norm(v.key))).size<2)return null;
 const cx=context(doc,source),orig=options.find(v=>v.key===source.key);
 const status={start:source.start,original:source.key,forms:known.map(v=>v.key),full:!!cx?.full,rule:'uncertain',pick:source.key};
 const keep=(rule,blocked=false)=>({status:{...status,rule},blocked});
 if(!cx||cut||source.key.length<2)return keep('fragment');
 const {i,words,first,last}=cx;
 const allowed=v=>v.key.length>=2&&upper(v.key)===upper(source.key)&&
  !/[a-zäöüß][A-ZÄÖÜ]/u.test(v.key)&&!G.isName(v.key)&&
  (ReadingChoice.distance(Array.from(v.key),Array.from(source.key))<=Math.max(1,Math.floor(.45*source.key.length))||
   sentence&&v.count>=2&&v.dual&&v.conf>=70&&numberPairs.some(s=>s.has(norm(v.key))&&s.has(norm(source.key))));
 if(G.isName(source.key)||known.some(v=>v!==orig&&spelling(v.key)===spelling(source.key)))return keep('variant');
 if(['van','von'].includes(norm(source.key))&&upper(words[i+1]?.text||''))return keep('variant');
 const votes=known.map(o=>{
  const signals=sentence?cues(o,cx):[],primary=signals[0];
  return {o,primary,points:(primary?.strength||0)+(signals.length>=2 ? .5 : 0)}
 }).sort((a,b)=>b.points-a.points||b.o.score-a.o.score);
 const [best,next]=votes;
 function pick(o,rule,anchor){
  const rec={...status,pick:o.key,rule};
  const evidence={rule,start:words[first].start,end:words[last].end,full:cx.full};
  if(anchor){evidence.anchor=[anchor.start,anchor.end];rec.anchor=anchor.text;rec.anchorAt=anchor.start;rec.distance=Math.abs(i-words.indexOf(anchor))}
  return {status:rec,top:o,evidence}
 }
 if(best.points){
  if(best.points-next.points<1.5||best.points<3)return keep('uncertain',best.points>=3);
  const target=best.o;
  if(target===orig)return pick(target,best.primary.rule,best.primary.anchor);
  if(!allowed(target)||target.count===1&&(target.conf<65||best.points<3||orig.count>=4&&best.points<4&&best.primary.rule!=='possessive'))return keep('uncertain',true);
  if(target.count<orig.count&&orig.dual&&target.conf<52)return keep('uncertain',true);
  return pick(target,best.primary.rule,best.primary.anchor)
 }
 // 两模型跨档一致且底稿孤立时，可给无句法支持的建议，明确标注依据，勿当作句法命中。
 const top=options[0];
 if(top.form&&top!==orig&&top.dual&&top.count>=4&&top.sources>=2&&orig.count===1&&
    known.every(v=>v===top||v.count<=1)&&top.conf>=52&&allowed(top)&&
    !(upper(top.key)&&i>first&&top.form==='verb'))return pick(top,'consensus');
 return keep('uncertain')
}
g.GermanSentence=Object.freeze({parse,compare,names:Object.freeze(names)});
})(globalThis);

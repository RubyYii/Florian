// DTA 19 世纪词序模型。只计算替换一个词后发生变化的条件概率项。
// 频数经过裁剪，用低阶分布插值。未知词作为一个低频类别，不生成任何文字。
((g)=>{
'use strict';
const data=g.DTA19;if(!data||data.id!=='dta19-1')return;
const N=32768,T=4096;
const clean=s=>s.normalize('NFC').replaceAll('ſ','s').toLowerCase();
const vocab=new Map(Object.keys(data.vocab).map((k,i)=>[k,i+1]));
const id=s=>vocab.get(clean(s))||0;
const counts=[12,...Object.values(data.vocab)],freq=s=>counts[id(s)]*(id(s)?1:0);
// 词频截断不等于这个词不存在。长词、历史拼写另查同一语料的跨文献词形索引。
const extra=g.DTA19Forms;
const forms=extra&&extra.id==='dta19-forms-1'&&extra.sha256===data.sha256?new Set(extra.words.split(' ')):new Set();
const attested=s=>!!id(s)||forms.has(clean(s));
const mass=counts.reduce((a,b)=>a+b);
const bi=(a,b)=>data.bi[a*N+b]||0;
const tri=(a,b,c)=>a<T&&b<T&&c<T?data.tri[(a*T+b)*T+c]||0:0;
let biSum,triSum;
function totals(){
 if(biSum)return;
 biSum=new Uint32Array(N);triSum=new Map();
 for(const k in data.bi)biSum[Math.floor(k/N)]+=data.bi[k];
 for(const k in data.tri){const h=Math.floor(k/T);triSum.set(h,(triSum.get(h)||0)+data.tri[k])}
}
function probability(a,b,c){
 const p=counts[c]/mass;
 if(!b)return p;
 const n=biSum[b],alpha=80+.07*n;
 const p2=(bi(b,c)+alpha*p)/(n+alpha);
 if(!a||a>=T||b>=T)return p2;
 const m=triSum.get(a*T+b)||0,beta=45+.15*m;
 return (tri(a,b,c)+beta*p2)/(m+beta)
}
function score(left,key,right){
 totals();
 const tokens=[0,0,...left.slice(-2).map(id),id(key),...right.slice(0,2).map(id)];
 const pos=tokens.length-1-Math.min(2,right.length);
 let log=0,bigrams=0,trigrams=0;
 for(let i=pos;i<tokens.length;i++){
  const [a,b,c]=tokens.slice(i-2,i+1);
  log+=Math.log(probability(a,b,c));
  if(i<=pos+1)bigrams+=bi(b,c);
  trigrams+=tri(a,b,c)
 }
 return {key,log,bigrams,trigrams,freq:freq(key),lift:log-Math.log(counts[id(key)]/mass)}
}
// 仅用于显式的「语境推读」。此处可提出 OCR 从未读出的词，结果不进入逐词择优或字样库。
function completions(text,start,end,pattern=''){
 if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<=start||end>text.length||
    /[〔〕\r\n]/u.test(text.slice(start,end).replace(/^〔缺〕$/u,'')))return [];
 // 不把另一处推读当作上下文，不得跳过缺字、跨句或错接行尾断词。
 const mask=s=>s.replace(/〔[^〔〕]*〕|⟦[^⟦⟧]*⟧/gu,'|');
 const a=mask(text.slice(0,start)),b=mask(text.slice(end));
 if(/[a-zA-ZäöüÄÖÜßſ-]$/u.test(a)||/^[a-zA-ZäöüÄÖÜßſ]/u.test(b))return [];
 const word=/[a-zäöüßſ]+/giu;
 const left=(a.match(/(?:[a-zäöüßſ]+[ \n\t]+){1,2}$/iu)?.[0].match(word)||[]).map(clean);
 const right=(b.match(/^(?:[ \n\t]+[a-zäöüßſ]+){1,2}/iu)?.[0].match(word)||[]).map(clean);
 const before=left.at(-1),after=right[0];
 if(!id(before||'')&&!id(after||''))return [];
 const chars=clean(pattern.trim());
 if(chars&&!/^[a-zäöüß?]{1,36}$/u.test(chars))throw Error('残字请填德文字母，每个不清楚的字母用一个 ? 代替。');
 const letter=chars?new RegExp('^'+chars.replaceAll('?','.')+'$','u'):null;
 // 同段中独立出现的相邻词对只作补充。把目标整体遮去，防止用猜词本身投票。
 const nearby=new Map();
 for(const phrase of (a+'|'+b).split(/[^a-zäöüßſ \n\t]+/iu)){
  const tokens=phrase.match(word)||[];
  for(let i=0;i<tokens.length;i++){
   if((before&&i&&clean(tokens[i-1])===before)||(after&&i+1<tokens.length&&clean(tokens[i+1])===after))
    nearby.set(clean(tokens[i]),tokens[i])
  }
 }
 const out=[],one=id(before||''),two=id(after||'');
 for(const [key,index]of vocab){
  if((letter&&!letter.test(key))||!/^[a-zäöüß]{1,36}$/u.test(key))continue;
  const pairs=bi(one,index)+bi(index,two);
  if(!pairs&&!nearby.has(key)&&!tri(one,index,two))continue;
  const q=score(left,key,right);
  if(!nearby.has(key)&&!q.trigrams&&q.bigrams<3)continue;
  const both=!!(bi(one,index)&&bi(index,two));
  const weight=q.log+Number(nearby.has(key))*3.5+Number(both)*.7;
  out.push({word:nearby.get(key)||key,left,right,pairs:q.bigrams,triples:q.trigrams,echo:nearby.has(key),weight})
 }
 return out.sort((a,b)=>b.weight-a.weight).slice(0,5)
}
g.GermanLM=Object.freeze({completions,id:data.id,documents:data.docs.length,tokens:data.n,freq,score,attested,extraForms:forms.size});
})(globalThis);

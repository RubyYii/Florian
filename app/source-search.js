// 检索只生成临时索引。所有偏移量回到未经改写的 UTF-16 原文。
((root)=>{
'use strict';
const spellings=new Map([
 ['seyn','sein'],['sey','sei'],['seyns','seins'],['seyen','seien'],['seyd','seid'],['seiest','seist'],
 ['thun','tun'],['thut','tut'],['that','tat'],['thaten','taten'],['gethan','getan'],
 ['theil','teil'],['theile','teile'],['theilen','teilen'],['theils','teils'],
 ['freyheit','freiheit'],['frey','frei'],['preßfreiheit','pressefreiheit'],['preßfreyheit','pressefreiheit'],
 ['bewußtseyn','bewusstsein'],['bewußtsein','bewusstsein'],['mißverständniß','missverständnis'],
 ['mißverständnis','missverständnis'],['bedürfniß','bedürfnis'],['geheimniß','geheimnis'],
 ['aeußerung','äußerung'],['räthsel','rätsel'],['nothwendig','notwendig'],['eigenthümlich','eigentümlich']
]);
const lower=t=>t.toLowerCase().replaceAll('ſ','s');
const lineBreak=/(?<=\p{L})[-\u00ad\u2010=¬⸗][ \t]*\r?\n[ \t]*(?=\p{L})|(?<=\p{L})\u00ad(?=\p{L})|[ \t]*\r?\n[ \t]*|[ \t]+|[\p{L}\p{M}]+|./gsu;
function index(text,german){
 let folded='',from=[],to=[];
 for(const {0:raw,index:at} of text.matchAll(lineBreak)){
  if(/^[-\u00ad\u2010=¬⸗]/u.test(raw)&&(raw.length>1||raw==='\u00ad'))continue;
  const v=/^\s/.test(raw)?' ':lower(raw.normalize('NFC'));
  folded+=v;
  for(let j=0;j<v.length;j++){
   from.push(raw.length===v.length?at+j:at);
   to.push(raw.length===v.length?at+j+1:at+raw.length);
  }
 }
 if(!german)return {folded,from,to};
 // 合并断词后再查整词表。替代词的任一命中都只高亮印本中的整个词。
 let s='',left=[],right=[],last=0;
 const copy=end=>{s+=folded.slice(last,end);for(let j=last;j<end;j++){left.push(from[j]);right.push(to[j])}};
 for(const {0:word,index:i} of folded.matchAll(/[\p{L}\p{M}]+/gu)){
  const next=spellings.get(word);
  if(!next)continue;
  copy(i);last=i+word.length;s+=next;
  for(let j=0;j<next.length;j++){left.push(from[i]);right.push(to[last-1])}
 }
 copy(folded.length);
 return {folded:s,from:left,to:right};
}
// 逐个希腊字母处理附标，保留它们在原串中的完整下标范围。
function greekIndex(text){
 let folded='';const from=[],to=[];
 for(const {0:cluster,index:at} of text.matchAll(/\p{Script=Greek}\p{M}*|./gsu)){
  const v=/^\p{Script=Greek}/u.test(cluster)?cluster.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ϑ','θ').replaceAll('ς','σ'):cluster;
  for(let i=0;i<v.length;i++){from.push(at);to.push(at+cluster.length)}
  folded+=v
 }
 return {folded,from,to}
}
function compile(q,mode='wrap'){
 if(mode==='greek'){
  const strict=compile(q,'wrap'),find=compile(greekIndex(q).folded,'wrap');
  return text=>{
   const exact=strict(text);
   if(exact||!/\p{Script=Greek}/u.test(text))return exact;
   const {folded,from,to}=greekIndex(text),hit=find(folded);
   return hit&&{start:from[hit.start],end:to[hit.end-1],why:'希腊文宽查'}
  }
 }
 const literal=lower(q),wrap=mode!=='exact'&&index(q,false).folded;
 const old=mode==='german'&&index(q,true).folded;
 return text=>{
  const simple=lower(text),at=simple.indexOf(literal);
  if(literal&&at>=0&&simple.length===text.length)return {start:at,end:at+q.length,why:''};
  if(!wrap)return null;
  for(const german of old?[false,true]:[false]){
   if(!german&&simple.length===text.length&&wrap===literal&&!/[\r\n\t\u00ad\p{M}]|  /u.test(text))continue;
   const {folded,from,to}=index(text,german),term=german?old:wrap,i=folded.indexOf(term);
   if(i>=0)return {start:from[i],end:to[i+term.length-1],why:german?'德文异拼':'跨行或断词'};
  }
  return null;
 };
}
function query(q,mode){
 const find=compile(q,mode),printed=/^(?:印页\s*)?(\d+|[ivxlcdm]+)$/i.exec(q);
 return r=>{
  if(r.id===q)return {why:'编号'};
  const match=find(r.text);
  if(match)return match;
  if(printed&&/^(?:\d+|[ivxlcdm]+)(?=$|[\s·，,])/i.exec(r.printed.trim())?.[0].toLowerCase()===printed[1].toLowerCase())return {why:'印页'};
  return null;
 };
}
// 仅在明确对应的原注与续注之间查询。页界由临时换行表示，不写入任何一方。
function across(q,mode,left,right){
 if(mode==='exact'||!q.trim())return null;
 const lhs=left.trimEnd().slice(-600),rhs=right.trimStart().slice(0,600);
 if(!lhs||!rhs||/\n[ \t]*\n/.test(left.slice(left.trimEnd().length)+right.slice(0,right.length-right.trimStart().length)))return null;
 const both=lhs+'\n'+rhs,match=compile(q,mode)(both);
 if(!match||match.start>=lhs.length||match.end<=lhs.length+1)return null;
 const lo=left.trimEnd().length-lhs.length,hi=right.length-right.trimStart().length;
 return [{start:lo+match.start,end:lo+lhs.length,why:'跨页脚注'},{start:hi,end:hi+match.end-lhs.length-1,why:'跨页续注'}]
}
function excerpts(items,q,mode){
 const find=query(q,mode),words=[...new Set(lower(q).match(/[\p{L}\p{N}]{2,}/gu)||[])].slice(0,20);
 const ranked=items.map(item=>{
  const hit=find(item),raw=lower(item.text);
  let score=hit?50:0,start=hit?.start;
  for(const word of words){
   const i=raw.indexOf(word);
   if(i>=0){score++;start??=i}
  }
  return {item,score,start:start??0};
 }).sort((a,b)=>b.score-a.score);
 const out=[];let remaining=11600;
 for(const {item,start} of ranked){
  const n=Math.min(2800,item.text.length);
  if(n>remaining)continue;
  let lo=Math.min(item.text.length-n,Math.max(0,start-Math.floor(n/2))),hi=lo+n;
  if(/[\uDC00-\uDFFF]/.test(item.text[lo]))lo++;
  if(/[\uD800-\uDBFF]/.test(item.text[hi-1]))hi--;
  const text=item.text.slice(lo,hi);
  out.push({id:item.id,text});remaining-=text.length;
  if(!remaining)break;
 }
 return out;
}
root.SourceSearch=Object.freeze({compile,query,excerpts,across});
})(globalThis);

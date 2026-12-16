'use strict';
const assert=require('node:assert/strict');
for(const f of ['edition-core','reading-choice','german-forms','german-sentence','word-choice'])require('../app/'+f+'.js');
const W=WordChoice,sha='a'.repeat(64),source={page:1,sha},box=[0,0,.9,.3];
// 自编句子和模拟字框，基本文字相同，区别限于一个有分歧的词。
function sample(left,many,few,right,ids=[8,11]){
 return [0,1,4,5,6,7,8,9,10,11].map(r=>{
  const word=ids.includes(r)?few:many,text=[left,word,right].filter(Boolean).join(' ');
  const loc=[...text.matchAll(/\S+/gu)].map(({0:s,index:j},n)=>{
   const x=10000+62000*n,w=Math.floor(59000/s.length);
   return [j,j+s.length,x,10000,x+59000,90000,Array.from(s,(_,k)=>[j+k,j+k+1,x+w*k,10000,x+w*(k+1),90000])]
  });
  return {model:r%2,lines:!!(r&2),radius:r>>2,text,loc,spans:loc.map(([a,b])=>[a,b,ids.includes(r)?79:96])}
 })
}
const pick=(l,x,y,r,rule,anchor)=>{
 const data=sample(l,x,y,r),q=W.choose(data);
 assert.equal(q.text,[l,y,r].join(' '),JSON.stringify(q.contests));
 if(rule==='possessive')assert.equal(W.choose(data,{sentence:false}).contests[0].rule,'core');
 else assert.equal(W.choose(data,{sentence:false}).text,[l,x,r].join(' '));
 const ch=q.changes[0],s=ch.basis.sentence;
 assert.equal(s.rule,rule);assert.equal(q.original.slice(...s.anchor),anchor);
 assert.equal(ch.support.length,2);assert.equal(ch.against.length,8);
 assert.equal(W.choose(data.slice().reverse()).text,q.text);
 return q
};
const q=pick('Vorher. Die Kinder heute noch','ist','sind','hier. Nun geht er.','agreement','Kinder');
assert.ok(q.contests[0].full);assert.equal(q.contests[0].distance,3);
pick('Er spricht mit','den','dem','Mann .','government','mit');
pick('Er spricht mit','dem','den','Kindern .','government','Kindern');
pick('Er sagt,','das','daß','er schon hier ist .','subordinate','ist');
pick('Wir fragen,','weiß','weil','er hier ist .','subordinate','ist');
pick('Er hat','feinen','seinen','Freund .','possessive','Er');
for(const [l,x,y,r]of [['Wir gehen. Heute','ist','sind','es so.'],['Der Mann und der Sohn','ist','sind','hier.'],
 ['Es soll','seyn','sein','wie zuvor.'],['Er sagt,','daß','dass','er hier ist.'],
 ['Sie','ist','sind','da.'],['Er fragt','dem','den','Weg.'],['Er hat','feinen=','seinen','Stoff.']]){
 const items=sample(l,x,y,r);assert.equal(W.choose(items).text,items[0].text,x)
}
for(const f of ['keines','keinem','keiner','kein','keinen','keine','eurem','solches','ihren','unsrer']){
 assert.ok(GermanForms.describe(f,{},false).form,f)
}
assert.equal(W.choose(sample('Er kennt','keines','feines','davon .')).changes.length,0);
const back=W.choose(sample('Wir wissen','fein','kein','weiteres .',[11]));
assert.equal(back.contests[0].rule,'core');assert.equal(back.changes[0].after.text,'kein');
const proof=W.proof(source,box,q,q.changes),check=p=>Edition.validateProbes({box,wordLog:[p]},1,sha);
assert.equal(proof.version,3);check(proof);
for(const bad of [s=>s.rule='new',s=>s.start=-1,s=>s.end=0,s=>s.anchor=[0,1],s=>s.anchor=[12,15],s=>s.full=1,s=>s.anchor=[0,1e8]]){
 const p=structuredClone(proof);bad(p.changes[0].basis.sentence);assert.throws(()=>check(p))
}
const lost=structuredClone(proof);delete lost.changes[0].basis.sentence;assert.throws(()=>check(lost));
assert.throws(()=>check({...proof,version:2}));assert.throws(()=>check({...proof,page:2}));
assert.ok(GermanForms.sizes.expanded>GermanForms.sizes.core);
console.log('PASS sentence boundaries, competing inflections, long distance agreement, conservative ties, evidence offsets and replay',GermanForms.sizes);

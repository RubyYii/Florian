'use strict';
const assert=require('node:assert/strict');
for(const f of ['edition-core','reading-choice','german-forms','german-sentence','word-choice'])require('../app/'+f+'.js');
const W=WordChoice,sha='a'.repeat(64),source={page:1,sha},box=[0,0,.9,.3];
// 自编句子和模拟字框，基本文字相同，区别限于一个有分歧的词。
function sample(left,many,few,right,ids=[11]){
 return [0,1,4,5,6,7,8,9,10,11].map(r=>{
  const word=ids.includes(r)?few:many,text=[left,word,right].filter(Boolean).join(' ');
  const loc=[...text.matchAll(/\S+/gu)].map(({0:s,index:j},n)=>{
   const x=10000+240000*n,w=Math.floor(210000/s.length);
   return [j,j+s.length,x,10000,x+210000,90000,Array.from(s,(_,k)=>[j+k,j+k+1,x+w*k,10000,x+w*(k+1),90000])]
  });
  return {model:r%2,lines:!!(r&2),radius:r>>2,text,loc,spans:loc.map(([a,b])=>[a,b,ids.includes(r)?32:96])}
 })
}
const items=sample('das','Buchh','Buch','fehlt');
const picked=W.choose(items),ch=picked.changes[0];
assert.equal(picked.original,'das Buchh fehlt');assert.equal(picked.text,'das Buch fehlt');
assert.deepEqual(ch.support,[11]);assert.equal(ch.basis.routes.length,9);assert.equal(ch.basis.context,'noun');
assert.equal(W.choose(items,{lexicon:false}).changes.length,0);
assert.equal(W.choose(sample('nun','Buchh','Buch','fehlt')).changes.length,0);
assert.equal(W.choose(sample('er','ift','iſt','da')).text,'er iſt da');
assert.equal(W.choose(sample('zu','feyn','seyn','gewiß')).text,'zu seyn gewiß');
for(const [l,x,y,r] of [['zu','seyn','sein','ist'],['zu','thun','tun','ist'],['die','Straße','Strasse','ist'],
 ['der','Grund','Gründ','ist'],['der','Name','Dame','ist'],['von','van','von','Hagen'],
 ['der','Feuer','Feuer','ist'],['der','XV','XI','steht'],['die','άν','αν','ist'],['die','123','128','ist'],
 ['das','Buchh=','Buch','fehlt'],['das','Buchh','Buch','fehlt']]){
 const a=sample(l,x,y,r);
 if(x==='Buchh')a.at(-1).loc.splice(1,1);
 assert.equal(W.choose(a).changes.length,0,x)
}
const blank=sample('das','Buchh','Buch','fehlt');blank.at(-1).loc[1][6].pop();
assert.equal(W.choose(blank).changes.length,0);
const proof=W.proof(source,box,picked,picked.changes);
const validate=q=>Edition.validateProbes({box,wordLog:[q]},1,sha);
validate(proof);
for(const mutate of [x=>delete x.basis,x=>x.basis.routes.push(11),x=>x.basis.context='',x=>x.basis.form='',x=>x.basis.competitor='Buch',x=>x.basis.routes.pop(),x=>x.support=[]]){
 const q=structuredClone(proof);mutate(q.changes[0]);assert.throws(()=>validate(q))
}
const multi=W.choose(sample('das','Buchh','Buch','fehlt',[9,11]));
const legacy=W.proof(source,box,multi,multi.changes);legacy.version=1;delete legacy.changes[0].basis;validate(legacy);
assert.equal(W.choose(items.slice().reverse()).text,picked.text);
console.log('PASS minority with independent glyphs, context, historical forms, protected conflicts, rejection and v1 archive')
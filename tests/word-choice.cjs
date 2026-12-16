'use strict';
const assert=require('node:assert/strict');
for(const mod of ['edition-core','reading-choice','german-forms','german-sentence','word-choice'])require('../app/'+mod+'.js');
const W=WordChoice,sha='1'.repeat(64),box=[0,.1,.9,.2],source={sha,page:2};
function routes(a,b){
 return [0,1,4,5,6,7,8,9,10,11].map((r,i)=>{
  const left=['die','die','die','die','dde','dae','dye','dhe','dpe','dxe'][i];
  const right=['und','und','und','und','uad','uid','uxd','udd','uld','uod'][i];
  const text=left+' '+(i<4?a:b)+' '+right+' *)';
  // 自编测试页的已知坐标，分别模拟两行、漏字与读数冲突。
  const loc=[...text.matchAll(/\S+/gu)].map(({0:s,index:j},n)=>{
   const x=12500+230000*n,width=Math.floor(200000/s.length);
   return [j,j+s.length,x,15000,x+200000,90000,Array.from(s,(_,k)=>[j+k,j+k+1,x+width*k,15000,x+width*(k+1),90000])]
  });
  return {model:r%2,lines:!!(r&2),radius:r>>2,text,loc,spans:loc.map(([a,b])=>[a,b,90])}
 })
}
const items=routes('Hous','Haus'),choice=W.choose(items);
assert.equal(choice.original,'die Hous und *)');assert.equal(choice.text,'die Haus und *)');
const ch=choice.changes[0];
assert.equal(W.deltas(ch)[0].from.letter,'o');assert.equal(W.deltas(ch)[0].to.letter,'a');
assert.equal(W.compose(choice.original,[]),choice.original);
assert.ok(!items.some(c=>c.text===choice.text));
for(const [a,b,absent]of [['Hus','Haus','from'],['Haaus','Haus','to']]){
 const out=W.choose(routes(a,b));
 assert.equal(out.text,'die Haus und *)');
 assert.equal(W.deltas(out.changes[0])[0][absent],null)
}
for(const [a,b]of [['ſie','fie'],['ſein','sein'],['Wort','wort'],['IV','IX'],['123','127'],['Wort','W ort'],['ἄν','αν']]){
 assert.equal(W.choose(routes(a,b)).changes.length,0,a)
}
for(const mutate of [t=>delete t.loc,t=>t.loc.splice(1,1),t=>{const w=t.loc[1];w[3]=300000;w[5]=375000;w[6].forEach(c=>{c[3]=300000;c[5]=375000})}]){
 const split=structuredClone(items);
 split.slice(4).forEach(mutate);
 assert.equal(W.choose(split).changes.length,0)
}
const proof=W.proof(source,box,choice,choice.changes);
const row={box,choice:{items,box,source},wordLog:[proof]};
Edition.validateProbes(row,2,sha);
assert.throws(()=>Edition.validateProbes(row,1,sha),/页码/);
assert.throws(()=>Edition.validateProbes(row,2,'0'.repeat(64)),/指纹/);
for(const mutate of [t=>t.choice.items[0].loc[0][6][0][2]=-1,t=>t.choice.items[0].loc[0][6].pop(),t=>t.choice.source.page=4,
 t=>t.wordLog[0].changes[0].after.chars[0].letter='x',t=>t.wordLog[0].changes[0].after.chars[0].box[0]=0,
 t=>t.wordLog[0].changes[0].support.push(99),t=>t.wordLog[0].text+='!',t=>t.wordLog[0].changes[0].before.start++])
 {const q=structuredClone(row);mutate(q);assert.throws(()=>Edition.validateProbes(q,2,sha))}
const archived={...row,box:[.2,.3,.4,.5]};delete archived.choice;
Edition.validateProbes(archived,2,sha);
assert.deepEqual(archived.wordLog[0].box,box);
const old={items:items.map(({loc,...r})=>r),box};
Edition.validateProbes({box,choice:old});assert.equal(W.choose(old.items).changes.length,0);
console.log('PASS word alignment, source evidence, insertion, deletion, abstention, archived source binding and old data');

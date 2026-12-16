'use strict';
const assert=require('node:assert/strict');
for(const f of ['edition-core','reading-choice','german-forms','german-sentence','word-choice','vendor/dta19','german-lm','german-context'])require('../app/'+f+'.js');
const W=WordChoice,source={page:2,sha:'a'.repeat(64)},box=[.1,.2,.6,.4];
function routes(template,a,b,minor=4){
 return [0,1,4,5,6,7,8,9,10,11].map((n,i)=>{
  const text=template.replace('@',i<10-minor?a:b);
  const loc=[...text.matchAll(/\S+/gu)].map(({0:t,index:j},k)=>{
   const x=5000+k*80000,d=Math.floor(70000/t.length);
   return [j,j+t.length,x,300000,x+70000,700000,Array.from(t,(_,l)=>[j+l,j+l+1,x+d*l,300000,x+d*(l+1),700000])]
  });
  return {text,model:n%2,lines:!!(n&2),radius:n>>2,loc,spans:loc.map(([a,b])=>[a,b,92])}
 })
}
function mock(items,text,other=text){
 const base=W.groups(items).base;
 const reads=[text,other].map(t=>({text:t,loc:[...t.matchAll(/\S+/gu)].map(({0:w,index:i},k)=>[i,i+w.length,90,5000+k*80000,300000,75000+k*80000,700000])}));
 return {base,width:600,height:100,version:1,lines:[{starts:[0],rect:[0,15,600,85],radius:1,reads}]}
}
function check(items,review,v){
 const choice={box,source,items,review};
 Edition.validateProbes({choice,box,wordLog:v?[v]:[]},source.page,source.sha)
}
function proof(q){return W.proof(source,box,q,q.changes)}
assert.equal(GermanLM.documents,682);
assert.ok(GermanLM.tokens>50000000);
assert.equal(GermanLM.freq('ſeine'),GermanLM.freq('seine'));
assert.ok(GermanLM.score(['mit'],'dem',['Manne']).log>GermanLM.score(['mit'],'den',['Manne']).log);
assert.equal(GermanLM.freq('constructor'),0);
assert.ok(DTA19.docs.every(k=>/_18\d{2}$/u.test(k)));
assert.deepEqual(DTA19.docs,require('node:fs').readFileSync(require('node:path').join(__dirname,'../tools/dta19-docs.txt'),'utf8').trim().split(/\r?\n/u));
const items=routes('Er sprach mir @ Mann','den','dem');
const original=structuredClone(items);
for(const v of items.slice(-2))v.text=v.text.replace('mir','mit');
const review=mock(items,'Er sprach mit deq Mann');
assert.equal(W.choose(original,{review:mock(original,'Er sprach mit deq Mann'),language:false}).text,'Er sprach mir den Mann');
const v0=W.choose(items,{language:false}),v=W.choose(items,{review,language:false});
assert.equal(v0.text,'Er sprach mir den Mann');assert.equal(v.text,'Er sprach mir dem Mann',JSON.stringify(v.audit));
assert.equal(v.changes[0].basis.review.kind,'syntax');assert.equal(v.changes[0].support.length,4);
const record=proof(v);
check(items,review,record);assert.equal(record.version,4);
const different=mock(items,'Er sprach mit deq Mann','Er sprach mir deq Mann');
assert.equal(W.choose(items,{review:different,language:false}).text,v0.text);
const far=structuredClone(review);
far.lines[0].reads[1].loc[2][3]+=55000;
assert.equal(W.choose(items,{review:far,language:false}).text,v0.text);
for(const alter of [p=>p.version=3,p=>p.changes[0].basis.review.context[0].start=0,
 p=>p.changes[0].basis.review.context[0].reads[0].key='aus',p=>p.changes[0].basis.review.context[0].reads[0].box=[0,0,10,10]]){
 const z=structuredClone(record);alter(z);assert.throws(()=>check(items,review,z))
}
for(const alter of [p=>p.base=999,p=>p.lines[0].starts=[400],p=>p.lines[0].rect[1]=50,p=>p.lines[0].reads.pop(),
 p=>p.lines[0].reads[0].loc[0][2]=-1,p=>p.lines[0].reads[0].loc[0][4]=0]){
 const z=structuredClone(review);alter(z);assert.throws(()=>check(items,z))
}
const words=routes('Er kam aus dem @ Lande','ganzem','ganzen',5);
const r=mock(words,'Er kam aus dem ganzen Lande'),local=W.choose(words,{review:r,language:false});
assert.equal(local.text,'Er kam aus dem ganzen Lande');check(words,r,proof(local));
const lm=W.choose(words,{language:true});assert.equal(lm.text,'Er kam aus dem ganzen Lande',JSON.stringify(lm));
assert.equal(lm.changes[0].basis.review.kind,'lm');
check(words,undefined,proof(lm));const invalid=proof(lm);invalid.changes[0].basis.review.scores[0].key='foo';
assert.throws(()=>check(words,undefined,invalid));
const d=routes('Sie wollten immer @ wie früher','seyn','sein'),rep=mock(d,'Sie wollten immer sein wie früher');
assert.equal(W.choose(d,{review:rep}).text,W.choose(d,{language:false}).text);
const missed=routes('Alle fürchteten sich @ denn die Kinder hier','wären','wäre');
assert.equal(W.choose(missed,{language:false}).contests[0].anchor,'Alle');
assert.equal(W.choose(missed).contests[0].rule,'guard');
const empty=routes('Die Arbeit war @ schwer','sehr','sehr');
assert.deepEqual(W.choose(empty,{review:mock(empty,'Die Kunst war eher schwer')}).changes,[]);
// 不让两模型在少数路线共同读到的杂点把整段多数清晰的语境隔开。
function noisyBoundary(noisy){
 const rows=routes('Wir stehen mit @ Mann','den','dem');
 for(const r of rows.slice(-noisy))r.text=r.text.replace('mit ','mit:');
 return W.choose(rows)
}
assert.equal(noisyBoundary(4).text,'Wir stehen mit dem Mann');
const farCue=routes('Wir sprechen mir @ Mann','dem','den');
for(const r of farCue.slice(-2))r.text=r.text.replace('mir','für');
const wrong=mock(farCue,'Wir sprechen für dex Mann');
assert.equal(W.choose(farCue,{review:wrong}).text,'Wir sprechen mir dem Mann');
const repeated=routes('Wir sehen die @ heute','Leutx','Leute',6);
const baseline=W.choose(repeated,{language:false});
const confirmation=mock(repeated,baseline.text);
const checked=W.choose(repeated,{review:confirmation});
for(const change of checked.changes)if(change.basis.review)assert.ok(!baseline.changes.some(m=>m.before.start===change.before.start&&m.after.text===change.after.text));
const abort=new AbortController();abort.abort();
GermanContext.collect(words,{},null,abort.signal).then(()=>assert.fail('did not cancel'),e=>assert.equal(e.name,'AbortError'));
console.log('PASS DTA counts, local repair, conflicting and misplaced cues, no propagation, protected variants, sentence boundaries, proof v4, cancellation');
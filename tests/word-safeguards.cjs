'use strict';
const assert=require('node:assert/strict');
for(const f of ['edition-core','reading-choice','german-forms','german-sentence','word-choice','vendor/dta19','vendor/dta19-forms','german-lm','german-context'])require('../app/'+f+'.js');
const W=WordChoice;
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

assert.equal(GermanLM.extraForms,334995);
assert.ok(GermanLM.attested('Wanderers')&&!GermanLM.freq('Wanderers'));
assert.ok(!GermanLM.attested('Wandercrs'));
function trial(old,alt){
 const rows=routes('Die @ liegen hier auf dem Weg im Haus jetzt',old,alt,7);for(const [i,r]of rows.entries()){
  if(i===1)r.text=r.text.replace(old,alt);
  if(i!==0&&i!==2){const j=r.loc[i===1?2:i][0];r.text=r.text.slice(0,j)+'X'+r.text.slice(j+1)}
 }
 const review=mock(rows,'Die '+alt+' liegen hier auf dem Weg im Haus jetzt');
 const before=W.choose(rows,{review,protect:false,filter:false}),after=W.choose(rows,{review});
 return {rows,review,before,after}
}
for(const [word,error] of [['Gelehrten','Gelekrten'],['Freiheiten','Freiheifen'],['Wanderers','Wandercrs']]){
 const {rows,review,before,after}=trial(word,error);
 assert.ok(before.original.includes(word)&&before.text.includes(error));
 assert.equal(after.text,before.original);
 assert.equal(after.retained[0].reason,'attested');
 assert.equal(after.retained[0].change.before.text,word);
 assert.equal(after.retained[0].change.after.text,error);
 assert.ok(after.retained[0].change.support.length===8);
 assert.equal(after.changes.length,0);
 assert.deepEqual(W.choose(rows,{review}),after)
}
const legit=trial('Gelekrten','Gelehrten');
assert.ok(legit.after.text.includes('Gelehrten'));
const two=routes('Die @ stehen dort','Herren','Herreu');
function checkCue(cue){
 const rows=routes(cue+' @ hier','stehen','ftehen');
 const review=mock(rows,cue+' stehen hier');
 const group=W.groups(rows),doc=GermanSentence.parse(rows[group.base].text);
 const before=GermanContext.prepare(doc,group.rows,review,false).get(0);
 const after=GermanContext.prepare(doc,group.rows,review).get(0);
 assert.equal(before.safe.key,cue);assert.equal(after.local.length,2);
 return after
}
for(const cue of ['fich','fie','rnnm','xmpl']){
 const v=checkCue(cue);assert.equal(v.safe,null);assert.ok(v.rejected)
}
assert.equal(checkCue('Sie').safe.key,'Sie');
const mockOnly=mock(two,'Dix Herren stehen dort');
assert.ok(!W.choose(two,{review:mockOnly}).audit.some(t=>t.context.some(x=>x.key==='Dix')));
console.log('PASS shared mistakes, no fabricated readings, pre-edit protection, correct edits, crossing OCR families');

// 两次回读同错，初读也有两路跨模型支持。短介词不能据此改变原冠词的格。
for(const [verb,prep,base,other]of [['kamen','um','dem','den'],['standen','zu','den','dem']]){
 for(const count of [2,3,4]){
  const seq=routes('Wir '+verb+' uu @ Mann.',base,other);
  for(const x of seq.slice(-count))x.text=x.text.replace(' uu ',' '+prep+' ');
  const review=mock(seq,'Wir '+verb+' '+prep+' dex Mann.');
  const full=W.choose(seq,{review}),draft=full.original.split(' ')[3];
  const last=full.text.split(' ')[3];
  assert.equal(last,draft);
  assert.ok(full.excluded.some(v=>v.key===prep&&v.reason==='weak'));
  if(count<=3)assert.notEqual(W.choose(seq,{review,filter:false}).text.split(' ')[3],draft)
 }
}
const steady=routes('Wir kamen zu @ Mann.','den','dem');
assert.equal(W.choose(steady,{review:mock(steady,'Wir kamen zu dex Mann.')}).text,'Wir kamen zu dem Mann.');
console.log('PASS ambiguous short governors, strong short governor');

'use strict';
const assert=require('node:assert/strict');
require('../app/edition-core.js');
require('../app/critical-read.js');
require('../app/reading-choice.js');
const Q=ReadingChoice;
assert.deepEqual(Q.differences('Haus\nὧδε','Haus\n'+'ὧδε'.normalize('NFD')),[]);
assert.deepEqual(Q.differences('a\nÖc','a\nOc!'),[
 {line:2,col:1,left:'Ö',right:'O'},{line:2,col:3,left:'',right:'!'}]);
assert.deepEqual(Q.differences('hie r','hier'),[{line:1,col:4,left:' ',right:''}]);
assert.deepEqual(Q.differences('aſ 3','as 5').map(d=>d.col),[2,4]);
assert.throws(()=>Q.differences('A'.repeat(1601),'A'),/过长/);
const items=['','Am Tor','Am Tor','Am T0r','Am Tor','Am Vor'].map((text,i)=>({
 text,spans:text?[[0,2,i===3?99:65]]:[],model:i%2,radius:i>>1,lines:false
}));
const c=Q.rank(items);
assert.equal(items[c.ranked[0].index].text,'Am Tor');
assert.ok(c.warnings.some(t=>t.includes('注号')));
assert.ok(c.warnings.some(t=>t.includes('漏读')));
assert.throws(()=>Q.rank([{text:'',spans:[],model:0}]),/未读出|没有读出/);
const u=Edition.unit();u.choice={items,box:u.box.slice()};Edition.validateProbes(u);
for(const mutate of [a=>a.box[0]=.1,a=>a.items[1].spans[0][1]=999,a=>a.items[1].spans[0][2]=101,a=>a.items[1].model=0,a=>a.items.pop(),a=>a.items[0].text='\0']){
 const bad=structuredClone(u);mutate(bad.choice);assert.throws(()=>Edition.validateProbes(bad),/择读/)
}
const d='ἐν τῷ λόγῳ',poor='ἐν τοῦ λόγῳ';
assert.equal(Q.grammar(d).links,2);assert.equal(Q.grammar('ἐν τῇ τιμῇ').links,2);
assert.equal(Q.grammar('ἐν, τοῦ').links,0);
assert.equal(Q.grammar('ἄνϑρωπος').links,0);
assert.ok(Q.grammar('ἐν λόγῳ').score>Q.grammar('ἐν λόγῳ\u0301\u0301').score);
assert.ok(Q.grammar('ἔγω ρ\u0345').risks.length);
assert.deepEqual(Q.grammar(d),Q.grammar(d.normalize('NFD')));
const pairs=Array.from({length:6},()=>[poor,d]);
const verdict=Q.hellenic(pairs);
assert.equal(verdict.words[0].text,d);
assert.ok(verdict.words.every(v=>pairs.flat().includes(v.text)));
assert.ok(verdict.changed);
assert.equal(Q.hellenic([['εἰς','εἰς'],['εἰς','εἰς'],['ἐν','ἐν'],['ἐν','ἐν']]).words[0].text,'εἰς');
assert.throws(()=>Q.hellenic([['','ABC']]),/希腊/);
assert.ok(Q.hellenic([['ἄν','ἀν'],['αν','ἀν']]).positions[0].conflict);
const ctl=new AbortController();ctl.abort();
(async()=>{
 await assert.rejects(Q.collect(()=>assert.fail('aborted'),ctl.signal),e=>e.name==='AbortError');
 console.log('PASS intact selection, empty and high-confidence outliers, Unicode alignment, inflection and adjacency, abort and archive guards')
})().catch(e=>{console.error(e);process.exitCode=1});

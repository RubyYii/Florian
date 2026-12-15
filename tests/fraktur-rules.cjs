// 测试六组重点分歧的分派，不评价 OCR 正确率。
const assert=require('node:assert/strict');
global.window={};
require('../app/fraktur-proof.js');
const {classify,groups}=window.FrakturProof;
const expected=['ſsf','KRN','OD','bd','EG','WM'];
const chars=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789ÄÖÜäöüßẞſ'];
const result={alphabet:chars.length,pairs:0,positive:0,negative:0,missing:0,unexpected:0};
for(const a of chars)for(const b of chars){
 const wants=expected.flatMap((s,i)=>a!==b&&s.includes(a)&&s.includes(b)?[i]:[]);
 const got=classify('vo'+a+'en','vo'+b+'en').filter(i=>i<6);
 result.pairs++;
 result[wants.length?'positive':'negative']++;
 result.missing+=wants.filter(i=>!got.includes(i)).length;
 result.unexpected+=got.filter(i=>!wants.includes(i)).length;
 assert.deepEqual(got,wants,a+' vs '+b)
}
assert.equal(result.positive,20);
assert.deepEqual(classify('E\u0301','É'),[]);
assert.deepEqual(classify('weiß','weiß'),[]);
for(const [a,b] of [['ch','ck'],['rn','m'],['ſs','ß'],['für','ſür'],['tröſten','tröften,'],['G.','E.'],['I','1'],['Buſen','Busen']]){
 const ab=classify(a,b),ba=classify(b,a);
 assert(ab.length&&ba.length,a+' / '+b);assert.deepEqual(ab,ba)
}
console.log(JSON.stringify({groups:groups.slice(0,6).map(r=>r[0]),...result}));

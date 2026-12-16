'use strict';
// 自拟练习。候选和存疑标记都必须独立于用户原件。
const a=require('node:assert/strict');
for(const m of ['edition-core','vendor/dta19','vendor/dta19-forms','german-lm'])require('../app/'+m);
const C=Edition,L=GermanLM;
function trial(text,trace){
 const start=text.indexOf('〔缺〕');return L.completions(text,start,start+3,trace)
}
const x=trial('Die 〔缺〕 war still. In die Stadt geht ein Mann.','S?a?t');
a(x.some(q=>q.word==='Stadt'&&q.echo));
a.equal(trial('Die 〔缺〕 war still.','???????').some(q=>q.word==='Stadt'),false);
a.throws(()=>trial('Die 〔缺〕 war still.','[abc]'));
a.deepEqual(trial('〔推读·Stadt〕 〔缺〕 〔推读·sein〕'),[]);
a.deepEqual(trial('Die 〔缺〕 war still. In die 〔推读·Stadt〕 geht er.','S?a?t'),trial('Die 〔缺〕 war still. In die 〔缺〕 geht er.','S?a?t'));
a.deepEqual(trial('Und. 〔缺〕. Dann'),[]);
a.deepEqual(trial('Ge〔缺〕icht'),[]);
const p=C.newPage(0,1),u=p.units[0],file={type:'png',name:'exercise',sha:'e'.repeat(64),size:4};
p.label='1';
const b={v:1,title:'练习',edition:'',files:[file],pages:[p],terms:'',log:[]};
const old='Die 〔缺〕 war still.',q='〔推读·Stadt〕';
Object.assign(u,{text:old,decision:'已核',zh:'旧译',ocr:['Die S....','Die Sta'],checked:true,approved:true,doubt:'旧疑点',memo:'原校记'});
C.validate(b);
const before=JSON.stringify(b);
for(const [i,j,t,r]of [[4,7,'Stadt',''],[5,6,'Stadt','x'],[4,7,'〔推读·X〕','x'],[-1,2,'x','x'],[4,7,'T\nx','x'],[4,7,'s','x'.repeat(361)]]){
 a.throws(()=>C.conjecture(b,u,i,j,t,r));a.equal(JSON.stringify(b),before)
}
a.equal(C.conjecture(b,u,4,7,'Stadt','同段再现'),q);
a.equal(u.text,'Die '+q+' war still.');a.equal(u.zh,'旧译');a.ok(u.stale&&!u.checked&&!u.approved&&!u.decision);
a.deepEqual(u.ocr,['Die S....','Die Sta']);a.equal(b.log[0].old,old);a.equal(C.status(u),'存疑');
a.match(u.memo,/原校记[\s\S]*原录「〔缺〕」[\s\S]*同段再现/);a.ok(u.doubt.includes('旧疑点'));
a.throws(()=>C.conjecture(b,u,8,9,'X','x'));
u.doubt='';a.throws(()=>C.manual(b,p,u,'核原文'),/存疑/);
a.ok(C.prompt(b,C.all(b),'translate').includes('推断'));
const saved=JSON.stringify(b);
for(const mode of ['de','zh','both'])a.ok(C.print(b,mode).includes(q));
a.ok(C.guessIndex(b).includes('1 处推读'));a.equal(JSON.stringify(b),saved);
a.ok(!C.markersKept(q+q,q));a.ok(!C.markersKept(q,'〔推读·Dorf〕'));
C.changed(b,u,'decision','保留推读');C.manual(b,p,u,'核原文');
a.throws(()=>C.manual(b,p,u,'核译文'),/推读/);
C.changed(b,u,'zh','城里'+q+'很安静。');C.manual(b,p,u,'核译文');
a.ok(C.print(b,'clean').includes(q));C.validate(b);
C.changed(b,u,'text',q+' '+'a'.repeat(40)+' '+q+' '+'b'.repeat(40)+' '+q);
const lines=C.guessIndex(b).split('\n').filter(v=>v.startsWith('上下文　'));
a.equal(lines.length,3);
for(const line of lines)a.equal(line.split('〔').length,line.split('〕').length);
C.changed(b,u,'text','A 〔推读·B');
a.throws(()=>C.manual(b,p,u,'核原文'),/推读/);
console.log('PASS conjecture isolation, masks, original and rationale, recheck, marker retention, index and export');

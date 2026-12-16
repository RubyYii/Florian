'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test');
require('../app/war-evidence.js');const E=WarEvidence;
const row={id:'T100',d:'1916-08-14',t:'04:00',units:['第100团'],place:'练习地',names:['练习地'],alias:['Sample Town'],text:'模拟底本',source:'自编例',loc:'页甲',url:'',count:'补89'};
const index=E.makeIndex([row]);
const doc=(text,props={})=>({type:'quote',ref:'自编例·乙',text,url:'',target:'',...props});
const read=(text,props={})=>E.scan(index,[doc(text,props)]).matches[0];
const sample='T100 1916年8月14日 05:20，91名补充人员。';
test('Chinese dates, numeric and language variants never move the day',()=>{
 for(const s of ['1916年8月14日','1916-08-14','14.8.16','14/8/1916','14. August 1916','14 août 1916','August 14, 1916','14th August 1916'])assert.deepEqual(E.dates(s),['1916-08-14'],s);
 for(const [s,t] of [['上午8时','08:00'],['下午3时半','15:30'],['5 Uhr','05:00'],['9h15','09:15'],['08:15','08:15'],['3:30 pm','15:30'],['7.30 a.m.','07:30'],['5 p.m.','17:00'],['3 Uhr nachm.','15:00']])assert.deepEqual(E.readings(s).times,[t],s);
 for(const s of ['25:20','04:60','1916','1200人'])assert.deepEqual(E.readings(s).times,[]);
});
test('unit or place and date, explicit source anchors, ambiguity and wrong day',()=>{
 assert.equal(read('1916-08-14 05:45'),undefined);
 for(const s of ['练习地','第100步兵团','Sample Town'])assert.equal(read('1916-08-14 07:30 '+s).offers.time,'07:30');
 assert.equal(read('1916-08-14\n练习地 06:00'),undefined);
 const m=read(sample);assert.equal(m.offers.time,'05:20');assert.equal(m.offers.people,'91');assert.deepEqual(m.conflicts,['时刻不同','人数不同']);
 for(const d of [doc(sample,{type:'lead'}),doc(sample,{place:'异地'}),doc(sample+' 第101团'),doc('T100 1916-08-15 04:50'),doc(sample+' 次日'),doc('T100 05:00'),doc('T100 8月14日 05:00'),doc('T100 1916-08-14 约 05:00'),doc(sample+' 可能'),doc(sample+' 报告'),doc(sample+' 06:00')])assert(!E.scan(index,[d]).matches[0].offers.time,d.text);
 assert.equal(read(sample,{type:'lead'}).offers.note,undefined);
 assert(!read(sample+'另 5 人').offers.people);
 const two=E.makeIndex([row,{...row,id:'T101'}]);
 const list=E.scan(two,[doc('1916-08-14 练习地 04:50')]).matches;
 assert.equal(list.length,2);assert(list.every(c=>!c.offers.time));
 assert.equal(E.scan(two,[doc('1916-08-14 练习地 04:50',{target:'T101'})]).matches[0].offers.time,'04:50');
});
test('versioned decisions, undo, changed original and tamper rejection',()=>{
 const s=E.blank(),at=new Date().toISOString(),entry={at,id:row.id,base:E.fingerprint(row),quote:sample,field:'time',ref:'自编乙',url:'',value:'05:20'};
 s.log.push(entry);
 assert.equal(E.active(E.check(s),index).get(row.id).time.value,'05:20');
 assert.equal(E.active(s,E.makeIndex([{...row,text:'变更'}])).size,0);
 for(const x of [{value:'24:15'},{value:'04:35'},{field:'geometry'},{url:'javascript:x'},{field:'__proto__'},{quote:'不明'}])assert.throws(()=>E.check({...s,log:[{...entry,...x}]}));
 s.log.push({undo:0,at});assert.equal(E.active(E.check(s),index).size,0);
 assert.throws(()=>E.check({...s,log:[...s.log,{undo:0,at}]}));
 assert.throws(()=>E.check({...s,docs:[doc('b',{url:'file:///secret'})]}));
});
test('RIS is citation metadata, safe links only',()=>{
 const rows=E.ris('TY  - JOUR\nTI  - Synthetic item\nAU  - Author\nDO  - 10.9999/example\nUR  - javascript:bad\nER  -\nTY  - BOOK\nT1  - incomplete');
 assert.equal(rows.length,1);assert.equal(rows[0].url,'https://doi.org/10.9999/example');assert.equal(E.http('https://a:b@test.invalid/'),false);
});

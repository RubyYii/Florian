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
test('French and German local times, dates, and typographical forms',()=>{
 for(const [s,time] of [
  ['13 septembre 1916 – 14 heures','14:00'],['9 h. 05 du soir','21:05'],['6h45 du matin','06:45'],
  ['midi trente','12:30'],['trois heures et demie de l’après-midi','15:30'],
  ['14 heures vingt-trois','14:23'],['7 Uhr 30 Min. nachm.','19:30'],['1 h 13 de l\'après-midi','13:13'],['minuit et quart','00:15'],['trois heures et demie du soir','15:30'],
  ['dix heures dix','10:10'],['3 heures 3/4','03:45'],['7 h','07:00'],['14 heures 5 minutes','14:05'],
  ['3 Uhr 30 nachm.','15:30'],['8.45 Uhr abends','20:45'],['5 Uhr 6 Min.','05:06'],
  ['3.20 nachm.','15:20'],['um 18.45 Uhr','18:45'],['morgens 7 Uhr','07:00'],['halb acht abends','19:30'],
  ['nachmittags 3½ Uhr','15:30'],['viertel vor zehn morgens','09:45'],['12 Uhr vormittags','00:00']
 ]){const r=E.readings(s);assert.deepEqual(r.times,[time],s);assert(!r.uncertain,s)}
 assert.deepEqual(E.dates('13 7bre [1916]'),['1916-09-13']);
 assert.deepEqual(E.dates('16. November 1916 — 2 Uhr'),['1916-11-16']);
 for(const bad of ['14 Uhr 60','24 h','25:12','1916','15.11.16','aus 1800 m','1:10000','pendant 3 heures','2.11.16, 1. fdl. Stell.','14h75','3 Uhr 123','16.11.16 Uhr'])assert.deepEqual(E.readings(bad).times,[],bad);
 for(const unclear of ['vers 14 heures','de 14 à 15 heures','entre 9 et 10 heures','Nuit du 13 au 14 août','ordre reçu à 6 h','gegen 8 Uhr','Meldung um 3 Uhr 10','von 8 bis 10 Uhr','halb acht','nachts 1 Uhr','15 Uhr nachm.','bericht erhalten um 16 Uhr','bis 6 Uhr','暂读07:00'])assert(!read('T100 14 août 1916 '+unclear).offers.time,unclear);
 assert.deepEqual(E.readings('14 h 15 et 16 h 20').times,['14:15','16:20']);
});
test('supplement comparison, no map changes, and paragraph boundaries',()=>{
 const r={...row,id:'Z312',supplement:true};
 const idx=E.makeIndex([r]);
 const e=E.scan(idx,[doc('14 août 1916 14 heures 91 hommes',{target:'Z312'})]).matches[0];
 assert.deepEqual(e.offers,{note:'已并列此条异说'});
 assert(E.significant([e]));
 const entry={at:'2026-12-16T00:00:00Z',id:r.id,base:E.fingerprint(r),field:'time',quote:e.excerpt,value:'14:00',ref:'例',url:''};
 assert.equal(E.active(E.check({v:1,docs:[],log:[entry]}),idx).size,0);
 assert(!E.scan(idx,[doc('14 août 1916\n第100团 14 heures')]).matches.length);
});
test('same date cannot turn a bare battalion, side or a report into a correction',()=>{
 const r={...row,place:'甲村',units:['德军','第121团第2营'],text:'第121团第2营从甲村出发。',names:['甲村'],t:'09:30'};
 const idx=E.makeIndex([r]),scan=s=>E.scan(idx,[doc('1916-08-14 '+s)]).matches;
 for(const s of ['德军','第2营','第21团','第1团','无地名 12:15','甲村 18:00 文字前沿'])assert.deepEqual(scan(s),[],s);
 const [weak]=scan('09:30 发动进攻');
 assert(weak.related);assert.deepEqual(weak.offers,{});assert(!E.significant([weak]));
 assert.equal(scan('第121团09:30 出发')[0].id,r.id);
 assert.equal(scan('121e R.I. 9h30 attaque')[0].id,r.id);
 assert.equal(scan('Infanterie-Regiment Nr. 121 um 9.30 Uhr Angriff')[0].id,r.id);
});
test('same names on different dates and non-equivalent localities remain separate',()=>{
 const rs=[{...row,names:['萨伊'],place:'萨伊'},{...row,id:'T101',names:['萨伊塞勒'],place:'萨伊塞勒'},
  {...row,id:'T102',names:['萨伊塞勒'],place:'萨伊塞勒',d:'1916-08-15'}];
 const hit=E.scan(E.makeIndex(rs),[doc('14 août 1916 Saillisel 5 heures')]).matches;
 assert.deepEqual(hit.map(x=>x.id),['T101']);
});
test('distinct evidence and record codes cannot transfer fields on reassignment',()=>{
 const idx=E.makeIndex([row,{...row,id:'T101'}]);
 const matches=E.scan(idx,[doc('T100 14 août 1916 14 heures 91 hommes',{target:'T101'})]).matches;
 assert.deepEqual(matches.map(x=>x.id),['T101']);assert.deepEqual(matches[0].offers,{});
 assert.deepEqual(E.readings('14 heures 91 hommes'),{times:['14:00'],counts:['91'],uncertain:false});
});
test('different echelons prompt scope review, without claiming incompatible units',()=>{
 const v=read('T100 14 août 1916 第6师 04:00');
 assert.deepEqual(v.conflicts,[]);assert(v.blocks.some(t=>t.includes('层级')));
 assert(!read('T100 14 août 1916 第6师 05:10').offers.time);
 assert(read('T100 14 août 1916 第101团 04:00').conflicts.some(t=>t.includes('同级')));
 assert.deepEqual(E.readings('dans l’après-midi, à 3 heures').times,['15:00']);
});
test('a sketch can retrieve a unit or landmark without assigning a clock to the text',()=>{
 const a={...row,text:'该团在村北教堂一带收到命令。',t:'20:00'};
 const b={...a,id:'T101',text:'该团在村南。'};
 const all=E.scan(E.makeIndex([b,a]),[doc('1916-08-14 第100团右页附图标记教堂，17:30')]).matches;
 assert.equal(all[0].id,'T100');assert(all[0].why.includes('图文互参'));
 assert(all.every(x=>x.related&&Object.keys(x.offers).length===0));
 assert(!E.significant(all));
});
test('simultaneous but distinct actions and later situation reports are not direct comparisons',()=>{
 const a={...row,text:'练习地附近开始轰击。',units:[],t:'10:00'};
 const b={...row,text:'练习地附近的道路开始通行。',units:[],t:'时刻未载'};
 for(const [r,s] of [[a,'练习地 10:00 侦察'],[b,'练习地 14:30 日终态势']]){
  const got=E.scan(E.makeIndex([r]),[doc('1916-08-14 '+s)]).matches;
  assert(got.every(c=>c.related&&!c.offers.time));assert(!E.significant(got));
 }
 const group={...row,text:'同日第19、第22营可能已撤回原线。',units:[],t:'08:00'};
 const later=E.scan(E.makeIndex([group]),[doc('1916-08-14 21:15 第22营已回到出发壕。')]).matches;
 assert.equal(later.length,1);assert(later[0].related);assert.deepEqual(later[0].offers,{});
});

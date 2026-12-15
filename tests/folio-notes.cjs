// 固定例句与模拟测量值只检验决策与定位，不代表扫描识别率。
const assert=require('node:assert/strict');
require('../app/inline-notes.js');require('../app/folio-notes.js');
global.window={};require('../app/note-scan.js');const {resolveYear,suspicious}=window.NoteScan;
const {analyze,pdf,rebase,validHints}=global.InlineNotes;
const {combine,plan,verified}=global.FolioNotes;
const items=[];
function line(x,y,h,s,n=''){
 items.push({str:s,width:95,height:h,transform:[h,0,0,h,x,y],hasEOL:!n});
 if(n)items.push({str:n,width:n.length*.28*h,height:h,transform:[h,0,0,h,x+95,y],hasEOL:true});
}
for(const [x,label]of [[26,'West'],[360,'Ost']]){
 line(x,360,12,label+' A.','21');
 line(x,342,12,label+' B.','22');
 line(x,324,12,'Ende dieser Seite.');
 line(x+9,132,9,'Fortsetzung ohne Nummer.');
 line(x,120,9,'""Erste Quelle '+label+'.');
 line(x,108,9,"'\"Zweite Quelle "+label+'.');
 line(x+10,96,9,'Zweite Zeile.');
}
const source=pdf(items),p=plan(items,source);
assert.equal(p.cuts.length,1);assert.equal(p.groups.length,2);
for(const group of p.groups){
 assert(group.ordered);
 assert(!verified(group));
 for(const scores of [[[.88,.88],[.61,.9]],[[.65,.64],[.71,.85]],[[.6,.94],[.91,.61]],[[0,0],[0,0]]])assert(!verified({...group,scores}));
 group.scores=[[.89,.63],[.63,.9]];
 assert(verified(group));
 assert(!verified({...group,ordered:false}));
}
const page={text:source.text,noteHints:combine(source,p)};
const before=JSON.stringify(page);
let [v]=analyze([page]);
assert.deepEqual(v.pairs.map(r=>r.id),['21','22','21','22']);
assert.equal(v.pending.length,2);assert.equal(JSON.stringify(page),before);
for(const [i,t]of ['West','Ost'].entries()){
 assert(v.plain.includes(t+' A.【注释：Erste Quelle '+t+'.】'));
 assert(v.plain.includes(t+' B.【注释：Zweite Quelle '+t+'. Zweite Zeile.】'));
 const pair=v.pairs[i*2+1];
 assert.equal(page.text.slice(pair.from,pair.to),'22');
 assert.equal(page.text.slice(pair.at,pair.end),"'\"Zweite Quelle "+t+'.\nZweite Zeile.');
}
const first=p.groups[0];first.scores[0][0]=.5;
const [ambiguous]=analyze([{text:page.text,noteHints:combine(source,p)}]);
assert.equal(ambiguous.pairs.length,2);assert(ambiguous.plain.includes('""Erste Quelle West.'));
assert(ambiguous.plain.includes('Ost A.【注释：Erste Quelle Ost.】'));
for(const bad of ['23','21']){
 const wrong=items.map(t=>({...t}));wrong[3].str=bad;assert(!plan(wrong,pdf(wrong)).groups[0].ordered);
}
const raw='Archiv.⁷\n7 492 begann die Teilung. Im Jahr 19984 wurde sie be-\nendet. S. 185.';
const hint=(role,s,id='')=>({role,id,from:raw.indexOf(s),to:raw.indexOf(s)+s.length});
const study={text:raw,noteHints:[hint('year','492'),hint('year','19984','1984'),hint('join','-\n')]};
const r=analyze([study])[0];assert.equal(study.text,raw);
assert.equal(r.pending.length,1);assert.equal(r.years.length,1);
assert(r.plain.includes('〔年份待核，原识别 492〕'));assert(r.plain.includes('1984 wurde sie beendet. S. 185.】'));
assert(!r.html.includes('19984'));assert.equal(study.text.slice(r.years[0].from,r.years[0].to),'19984');
assert(!validHints({text:raw,noteHints:[hint('year','19984','1234<script>')]}));
assert(!validHints({text:raw,noteHints:[hint('join','Archiv')]}));
assert(!validHints({text:raw,noteHints:[hint('year','5.','1234')]}));
rebase(study,raw.replace('19984','1944'));study.text=raw.replace('19984','1944');
assert(analyze([study])[0].plain.includes('1944 wurde sie beendet.'));assert(!study.noteHints.some(x=>x.id==='1984'));
const scan={old:'19984'};
const good=['1984','1984','1984'];
assert.equal(resolveYear(scan,[good,good]),'1984');
assert.equal(resolveYear(scan,[good.concat(good)]),'');
assert.equal(resolveYear(scan,[good,good,['1998','1998','1998','1998']]),'');
assert.equal(resolveYear({old:'492'},[good,good]),'');
assert.equal(resolveYear({old:'19325'},[good,good]),'');
assert.equal(resolveYear(scan,[good,good,['19984','19984'],['19984','19984']]),'');
const fake={getContext(){return {getImageData(){return {data:new Uint8ClampedArray(800).fill(255)}}}}};
for(const s of ['S. 285','Bd. 17429','Nr. 12034','1984','110-125','Art. 18889','219 Jahre','12345 Häuser']){
 const t='1 '+s;
 const out={text:t,noteHints:[{role:'def',from:0,to:2,id:'1'}],words:[{start:t.search(/\d{3}/),text:t.match(/\d{3,}/)[0],box:[30,40,62,50]}]};
 assert.equal(suspicious(out,fake).length,0,s);
}
console.log('PASS independent sides, repeated numbering, reversed/tied/missing glyphs, continuation, raw offsets, year checks, page and catalog exclusions');

'use strict';
// 自编例子。一个标注跨多个词，两个片段的断行、注号和初读都要可回查。
const a=require('node:assert/strict');
require('../app/edition-core');
const C=Edition,p=C.newPage(0),u=p.units[0],note=C.unit('原注'),image=new Blob(['unit-test']);
(async()=>{
 const sha=await C.digest(await image.arrayBuffer());
 const b={v:1,title:'练习',edition:'印本',terms:'',files:[{name:'test.png',type:'png',size:image.size,sha}],pages:[p],log:[]};
 p.label='x';p.units.push(note);Object.assign(u,{text:'Eine 〔推读·gute alte〕\nStadt. *)',line:'1–2',memo:'校记仅见第二层',zh:'旧译'});
 Object.assign(note,{line:'N1',mark:'*)',parent:u.id,text:'*) Ein Dorf.'});
 const mask='Eine 〔缺〕\nStadt. *)';
 C.validate(b);
 a.equal(C.witness(u),mask);
 for(const bad of ['〔推读·unsicher〕','〔拟补词〕','⟦ab⟧','  '])a.throws(()=>C.setWitness(b,u,bad));
 a.equal(C.visibleOnly('a〔推读·uncertain'),'〔原标记不完整，待核图〕');
 const old=JSON.stringify(b),w=C.layerText(b,'witness');
 a.equal(old,JSON.stringify(b));
 a(w.includes(mask)&&w.includes('N1')&&!w.includes('gute')&&!w.includes('校记仅见')&&!w.includes('旧译'));
 a(C.layerText(b,'reading').includes(u.memo));a(C.layerText(b,'research').includes('推读标记不一致'));
 const m='〔推读·Wort〕',n='〔推读·Gut〕';
 a(C.markersKept(m+n,n+m));a(!C.markersKept(m,m+m));a(!C.markersKept('',m));
 a(!C.markersKept(m,m+'〔推读·'));a(!C.markersKept(m+'〔推读·',m));
 C.setWitness(b,u,mask);a.ok(u.stale&&u.text.includes('推读'));a(!C.layerConflict(u));
 C.changed(b,u,'text','Eine 〔推读·alte〕\nStadt. *)');a.equal(C.witness(u),mask);
 C.changed(b,u,'zh','一座老城〔推读·alte〕。*)');C.changed(b,u,'decision','保留缺文');C.manual(b,p,u,'核原文');C.manual(b,p,u,'核译文');
 C.setWitness(b,u,'Eine 〔缺〕\nStadt! *)');a(u.stale&&!u.checked&&!u.approved&&!u.decision);a(C.layerConflict(u));
 a.equal(u.zh,'一座老城〔推读·alte〕。*)');
 // 老版可能允许原文已不含推读、旧译仍附拟读的情况。打开时只撤销译文核准。
 const prev=structuredClone(b),legacy=prev.pages[0].units[0];
 delete legacy.witness;Object.assign(legacy,{text:'Stadt. *)',checked:true,approved:true,stale:false,decision:'已核图'});
 a.throws(()=>C.validate(prev),/推读/);
 const buf=new TextEncoder().encode(JSON.stringify(prev)),hash=await C.digest(buf);
 const archive=new Blob(['FLED0001'+String(buf.length).padStart(10,'0')+hash,buf,image]);
 const {b:loaded}=await C.unpack(archive),review=loaded.pages[0].units[0];
 a(review.checked&&review.stale&&!review.approved);a.equal(review.zh,legacy.zh);
 a.match(loaded.log.at(-1).action,/旧译/);C.validate(loaded);
 a.throws(()=>C.manual(loaded,loaded.pages[0],review,'核译文'),/推读/);
 const copy=structuredClone(b);copy.pages[0].units[0].witness='〔推读·abc〕';a.throws(()=>C.validate(copy));
 const {b:again}=await C.unpack(await C.pack(b,[image]));
 a.deepEqual(again,b);
 for(const k of Object.keys(C.layerNames))a.equal(C.layerText(again,k),C.layerText(b,k));
 a.throws(()=>C.layerText(b,'unknown'));
 const t=C.unit();t.text='Am Fluß';C.conjecture(b,t,3,7,'Weg','自编');a.equal(C.witness(t),'Am 〔缺〕');
 a.equal(C.visibleOnly('ge-\nwiſſe'), 'ge-\nwiſſe');
 console.log('PASS independent witness, marked reading, translation, legacy masking, stale flags and archive')
})().catch(e=>{console.error(e);process.exitCode=1})
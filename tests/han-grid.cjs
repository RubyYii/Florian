'use strict';
// 只用自拟字串和人工墨块。分开检查版面、候选证据和旧项目。
const a=require('node:assert/strict');
require('../app/edition-core');require('../app/han-grid');
const C=Edition,G=HanGrid;
const x=Float64Array.from({length:120},(_,i)=>i%20<3||i%20>16?0:12);
const y=Float64Array.from({length:80},(_,i)=>i%16<2||i%16>13?0:12);
const g=G.grid({x,y},'v'),h=G.grid({x,y},'h',5,6,false);
a.equal(g.cols,6);a.equal(g.rows,5);
const large=G.grid({x:Float64Array.from({length:2160},(_,i)=>i%360<45||i%360>315?0:10),y:Float64Array.from({length:2380},(_,i)=>i%340<36||i%340>304?0:10)},'v');
a.equal(large.cols,6);a.equal(large.rows,7);
a.ok(g.cells[0].b[0]>g.cells[5].b[0]);a.ok(g.cells[0].b[1]<g.cells[1].b[1]);
a.deepEqual(h.cells[1].b,[20,0,40,16]);
a.throws(()=>G.reference('天地\n人',2,2),/第 2 行/);
a.deepEqual(G.reference('𠀀風\n□　',2,2),['𠀀','風','□','_']);
a.throws(()=>G.grid({x,y},'v',100,60,false),/5000/);
const shape={w:120,h:80,...h},match=G.align(shape,{text:'春風',words:[{box:[0,0,40,16],start:0,end:2,glyphs:[[0,1,1,1,18,15],[1,2,22,2,38,14]]}]});
a.deepEqual([...match.entries()],[[0,'春'],[1,'風']]);
a.equal(G.align(shape,{text:'春風',words:[{box:[0,0,40,16],start:0,end:2}]}).size,0);
a.equal(G.align(shape,{text:'春風',words:[{box:[0,0,20,16],glyphs:[[0,1,2,1,10,14],[1,2,12,1,18,14]]}]}).size,0);
const t={cells:[...'春□□林春風過路'].map(r=>({r}))};
a.equal(G.context(t,2).length,0);t.cells[1].t='風';
a.equal(G.context(t,2)[0].ch,'過');a.equal(G.context(t,2,false).length,0);
a.equal(G.read(t.cells[1]),'□');a.equal(G.preview(t.cells[1]),'風');t.cells[5].r='□';t.cells[5].t='風';a.equal(G.context(t,2).length,0);
a.equal(G.read({s:'曉',s2:'晓'}),'□');a.equal(G.read({r:'□',s:'風',s2:'風'}),'□');
a.equal(G.read({r:'雲',ok:'云',t:'風'}),'云');a.equal(G.preview({r:'雲',ok:'云',t:'風'}),'云');
(async()=>{
 const img=new Blob(['demo']),sha=await C.digest(await img.arrayBuffer()),p=C.newPage(0),u=p.units[0];
 const book={v:1,title:'自拟',terms:'',edition:'',files:[{name:'页.png',size:img.size,type:'png',sha}],pages:[p],log:[]};
 C.validate(book);
 u.han={...shape,v:1,lang:'tra',id:u.id,sha,page:1,pw:120,ph:80,box:[...u.box],tone:'white'};
 Object.assign(u.han.cells[0],{r:'□',t:'𠀀',s:'風',s2:'凤',lang:'tra',note:'=1+2',forms:'雲云',face:'KaiTi'});
 const csv=G.csv(u.han);
 a.ok(csv.includes('"\'=1+2"'));a.equal(csv.split('\r\n').length,31);
 const loaded=await C.unpack(await C.pack(book,[img]));a.deepEqual(loaded.b,book);a.equal(u.text,'');a.equal(u.witness,undefined);
 for(const change of [z=>z.sha='0'.repeat(64),z=>z.page++,z=>z.id+='1',z=>z.box[0]=.1,z=>z.ph++,z=>z.cells.pop(),z=>z.cells[0].b[2]=121,z=>z.cells[3].ok='??',z=>z.cells[4].ok='□',z=>z.cells[4].forms='木',z=>z.cells[1].t='\n',z=>z.cells[6].note='a'.repeat(601),z=>z.cells[1].s='字',z=>z.lang='foo']){
  const bad=structuredClone(book);change(bad.pages[0].units[0].han);a.throws(()=>C.validate(bad),/逐字|字框|字模/)
 }
 console.log('PASS Chinese orientation, slots, clipping, word collisions, no circular readings, two models, project round trip and 14 invalid records')
})().catch(e=>{console.error(e);process.exitCode=1})

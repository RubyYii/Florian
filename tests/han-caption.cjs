'use strict';
const a=require('node:assert/strict');
require('../app/edition-core');require('../app/han-grid');require('../app/han-picture');
const p=Edition.newPage(0),u=p.units[0],sha='a'.repeat(64);
const original=[[0,0,40,40],[0,40,40,60],[0,60,40,80]];
const suggested=[original[0],[20,40,40,60],[20,60,40,80],[0,40,20,60],[0,60,20,80]];
const q={b:[0,0,40,80],original,suggested,pair:{at:1,split:20},cells:suggested};
const h=u.han={v:1,sha,page:p.n,id:u.id,box:u.box.slice(),pw:80,ph:90,w:80,h:90,lang:'tra',dir:'v',cols:1,free:true,...HanPicture.selected([[q]])};
const validate=()=>Edition.validateHan(u,p.n,sha);
validate();
a.deepEqual(h.ends,[5]);a.deepEqual(h.cells.map(c=>c.mini),[undefined,'R','R','L','L']);
const csv=HanGrid.csv(h);
a.match(csv,/版面位置/);a.equal(csv.match(/小字右行/g).length,2);a.equal(csv.match(/小字左行/g).length,2);
q.cells=original;
const old={...h,...HanPicture.selected([[q]])};a.equal(old.rows,3);a(!old.cells.some(c=>c.mini));a(!HanGrid.csv(old).includes('版面位置'));
Edition.validateHan({...u,han:old},p.n,sha);
const c=h.cells[2];c.mini='?';a.throws(validate,/小字/);c.mini='R';
c.pp={v:1,chars:'舟',weak:false,first:1,last:3};validate();
c.pp.last=4;a.throws(validate,/来源范围/);c.pp.last=3;c.pp.first=0;a.throws(validate,/来源范围/);delete c.pp;
delete h.ends;a.throws(validate,/小字/);h.ends=[5];validate();
// 假设右行末字待核，左行首字重复右行首字。禁止据左行补全右行的末字。
const adjacent={ends:[5],cells:[{ok:'雲'},{mini:'R',ok:'風'},{mini:'R'},{mini:'L',ok:'風'},{mini:'L',ok:'日'}]};
a(!HanGrid.context(adjacent,2).some(t=>t.ch==='雲'));
a(HanGrid.context({...adjacent,cells:adjacent.cells.map(({ok})=>({ok}))},2).some(t=>t.ch==='雲'));

// 用自编墨迹和两档可控检测概率图复验实际 find 路径。
const w=800,hgt=480;
async function run(areas,draw,onlyOnce=false){
 const data=new Uint8ClampedArray(w*hgt*4).fill(255);
 draw((l,t,r,b,red=false)=>{
  for(let y=t;y<b;y++)for(let x=l;x<r;x++)data.set([red?182:26,26,26,255],4*(y*w+x))
 });
 globalThis.HanEnhance={detect:(signal,use)=>use(async(_,W,H)=>{
  const prob=new Float32Array(W*H);if(onlyOnce&&W<1000)return prob;
  for(const [l,t,r,b] of areas)for(let y=Math.round(t*H/hgt);y<Math.round(b*H/hgt);y++)
   prob.fill(.95,y*W+Math.round(l*W/w),y*W+Math.round(r*W/w));
  return prob
 })};
 const src={width:w,height:hgt,getContext:()=>({getImageData:()=>({data})})};
 return (await HanPicture.find(src,new AbortController().signal)).flat()
}
(async()=>{
 const area=[[264,162,336,210]],short=(fill,red=false)=>{
  for(const x of [250,285,320])for(const y of [144,180,216]){
   fill(x,y,x+6,y+19,red);fill(x,y+6,x+24,y+11,red)
  }
 };
 const group=await run(area,short);
 a.deepEqual(group.map(q=>q.cells.length),[3,3,3]);a(group.every(q=>q.compact));
 a.equal((await run(area,short,true)).length,0);a.equal((await run(area,f=>short(f,true))).length,0);
 const pair=[[292,120,308,240],[242,120,258,240]];
 function draw(fill,bridge=false){
  for(const x of [250,300])for(const y of [117,145,173]){
   fill(x-13,y+5,x+12,y+11);fill(x-6,y,x,y+19)
  }
  for(const y of [201,229]){
   fill(287,y,295,y+17);fill(305,y,314,y+17);if(bridge)fill(293,y+3,307,y+6);
   fill(236,y,263,y+9)
  }
 }
 const two=await run(pair,draw);
 a.equal(two.length,2);a(two[0].pair);a(!two[1].pair);
 a(!(await run(pair,f=>draw(f,true))).some(q=>q.pair));
 console.log('PASS 夹注行序、旧切法、存档来源校验、上下文、短题、红印与连通笔画对照')
})().catch(e=>{console.error(e);process.exitCode=1});

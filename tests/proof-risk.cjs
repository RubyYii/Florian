// node tests/proof-risk.cjs。只用自编词、合成笔画及原版对齐代码，无需浏览器、网络或私人档案。
'use strict';
const assert=require('node:assert/strict');
global.window={};
require('../app/fraktur-proof.js');
require('../app/proof-risk.js');
const {align}=window.FrakturProof,{analyze}=window.ProofRisk;
const simple=(text,box)=>({text,start:0,end:text.length,box});
const equal=(s,b=null)=>({a:simple(s,b),b:simple(s,b),tag:[],risk:[],gap:false,diff:false,priority:4});
const natural=rows=>rows.map(({rank,alerts,...other})=>other);
const status={runs:0};
function verify(rows,canvas,settings={},prior=[]) {
  const before=JSON.stringify(natural(rows));
  const result=analyze(rows,canvas,settings,prior);
  assert.equal(before,JSON.stringify(natural(rows)),'原稿、标记和词框须原样保留');
  assert(Array.isArray(result.gaps)&&Array.isArray(result.warnings));
  for(const r of rows){
    assert([0,1,2].includes(r.rank));
    assert(Array.isArray(r.alerts)&&r.alerts.every(s=>typeof s==='string'&&s.length>0));
    assert.equal(r.rank===2,!r.alerts.length);
    assert.equal(new Set(r.alerts).size,r.alerts.length);
  }
  for(const {box,reason} of result.gaps){
    assert.equal(typeof reason,'string');
    assert(box.every(x=>Number.isInteger(x)&&x>=0)&&box[0]<box[2]&&box[1]<box[3]&&box[2]<=canvas.width&&box[3]<=canvas.height);
  }
  status.runs++;
  return result;
}
// 用笔画密度仿真，检查图像像素与两路词框的相交关系。
function sheet(width=400,height=300){
 const a=new Uint8ClampedArray(width*height*4);a.fill(255);
 const reads=[];
 const ctx={getImageData(x,y,w,h){
   assert(x>=0&&y>=0&&x+w<=width&&y+h<=height);
   reads.push([x,y,x+w,y+h]);
   const d=new Uint8ClampedArray(w*h*4);
   for(let r=0;r<h;r++)d.set(a.subarray(((y+r)*width+x)*4,((y+r)*width+x+w)*4),r*w*4);
   return {width:w,height:h,data:d};
 }};
 function rect(x,y,w,h,shade=15){
   for(let i=x;i<x+w;i++)for(let j=y;j<y+h;j++){
     const k=(j*width+i)*4;
     a[k]=a[k+1]=a[k+2]=shade;
   }
 }
 function text(x,y,n,h=16){
   for(let i=0;i<n;i++){
     const l=x+7*i;
     if(i%5===4)continue;
     rect(l,y+i%2,2,h-i%2);
     rect(l+2,y+i%2,3,2);
   }
   return [x,y,x+n*7,y+h];
 }
 return {width,height,getContext:()=>ctx,reads,rect,text};
}
{
 const src='die alten Bücher liegen auf dem Tisch und ich lese in einer kleinen Stadt.';
 const rows=align({text:src},{text:src});
 assert(verify(rows,null).warnings.length);
 assert(rows.filter(r=>r.alerts.length).length<rows.length/4);
 const risky=['1902','§17','11--9','1l.','G.','Anton','Wagner','ge-','ﬅatt','Straße','Aрfel','†','VIII.','Hof|mann','Emil','Müller'];
 const list=risky.map(s=>equal(s));
 verify(list,null);
 for(const r of list)assert(r.alerts.length,r.a.text);
 assert.equal(list[0].rank,0);assert.equal(list[3].rank,0);
 assert(list[2].alerts.some(s=>s.includes('逆序')));
 assert(list[10].alerts.some(s=>s.includes('字系')));
 const derived=['Bahn','Sahn','Haus','Baus','Senkung','Stiftung','Kreis','Preiß','Reſißt','ſein','fein'];
 const alt=derived.map(s=>equal(s));
 verify(alt,null);
 assert(alt[2].alerts.some(s=>s.includes('同页近形词')));
 assert(alt[4].alerts.some(s=>s.includes('竖笔')));
 assert(alt[8].alerts.some(s=>s.includes('ß')));
 assert(alt[9].alerts.some(s=>s.includes('同页近形词')));
 const diff=align({text:'Er liest viel über Rosen.'},{text:'Er lieft über Roſen.'});
 verify(diff,null);
 assert(diff.some(r=>r.gap && r.rank===0));
 assert(diff.filter(r=>r.diff).every(r=>r.alerts.length));
 const learned=[{from:'fagen',to:'ſagen',page:9}];
 const reviews=[{...equal('fagen,'),decision:'存疑'},equal('Fagen'),equal('Anfragen')];
 verify(reviews,null,{},learned);
 assert.equal(reviews[0].rank,0);assert(reviews.slice(1).every(r=>!r.alerts.some(s=>s.includes('本书'))));
 learned.push({from:'fagen',to:'sagen',page:8});
 verify(reviews,null,{},learned);assert(reviews[0].alerts.some(s=>s.includes('多种')));
 verify(reviews,null);assert.equal(reviews[0].rank,2);
}
{
 const c=sheet();
 const first=c.text(35,44,21);c.text(40,82,35);const last=c.text(35,118,19);
 c.rect(20,164,340,2);c.rect(7,0,3,300);c.rect(260,216,4,4);
 const rows=[equal('erste',first),equal('letzte',last)];
 const out=verify(rows,c);
 assert.equal(out.gaps.length,1);
 assert(out.gaps[0].box[1]<=82 && out.gaps[0].box[3]>=98 && out.gaps[0].reason.includes('一行'));
 const third=c.text(66,282,10);rows.push(equal('Rand',third));
 verify(rows,c);assert(rows[2].alerts.some(s=>s.includes('页脚')));
 rows.push({a:null,b:simple('mittlere',[40,82,285,98]),gap:true,diff:true,priority:3});
 assert.equal(verify(rows,c).gaps.length,0,'任意一稿已覆盖的行均须排除');
 c.text(136,282,6);
 const edge=verify(rows,c);
 assert.equal(edge.gaps.length,1);assert.equal(rows[2].rank,0);
 assert(rows[2].alerts.some(s=>s.includes('截短')));
}
{
 const c=sheet();
 c.text(115,80,22); c.text(72,148,10); c.text(240,148,10); c.text(50,30,12); c.text(140,252,20);
 const s={top:25,mid:50,ink:{region:[100,200,900,800],cropped:true,sourceWidth:800,sourceHeight:600,inputWidth:320,inputHeight:180}};
 // 原图 x=40..360，y=60..240；切栏线 x=200，排除两侧各3像素；报头截止到 y=105。
 const cases={auto:1,columns:3,left:1,right:1,head:1};
 for(const [layout,reads] of Object.entries(cases)){
   c.reads.length=0;
   const {gaps}=verify([],c,{...s,layout});
   assert.equal(c.reads.length,reads);
   assert.equal(gaps.length,layout==='auto'||layout==='columns'?3:1);
   for(const {box:[a,b,l,r]} of gaps){
     assert(a>=40&&l<=360&&b>=60&&r<=240);
     if(layout==='left')assert(l<=197&&b>=105);
     if(layout==='right')assert(a>=203&&b>=105);
     if(layout==='head')assert(r<=105);
   }
 }
 const rows=[equal('1910',[241,148,275,164]),equal('1856',[122,80,154,96]),equal('Rand',[40,137,63,159])];
 verify(rows,c,{...s,layout:'left'});assert.deepEqual(rows.map(r=>r.rank),[2,2,0]);
 assert(rows[2].alerts.some(s=>s.includes('边界')));
 for(const bad of [{layout:'head',top:0},{layout:'right',mid:150},{layout:'bad'},{ink:{cropped:true}},{ink:{region:[500,0,500,1000]}}]){
   c.reads.length=0;const x=verify([],c,bad);assert.equal(c.reads.length,0);assert(x.warnings.length);
 }
}
{
 const c=sheet();
 assert.equal(verify([],c).gaps.length,0);
 c.text(340,282,4,11);
 assert(verify([],c).gaps.some(g=>g.reason.includes('页脚')));
 c.rect(330,275,64,25,255);
 c.rect(6,42,380,5);c.rect(6,160,380,4);
 assert.equal(verify([],c).gaps.length,0);
 assert.equal(verify([equal('ohne')],c).gaps.length,0);
 const missed=verify([equal('ohne')],c);
 assert(missed.warnings.some(s=>s.includes('词框')));
 assert(verify([],{width:900,height:1200,getContext(){throw Error('unavailable')}}).warnings.length);
 assert(verify([],{width:12000,height:12000}).warnings.length);
 assert(verify([],sheet(2,2)).gaps.length===0);
}
console.log('PASS',JSON.stringify(status));

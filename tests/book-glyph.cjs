'use strict';
// 人工绘制的形状与自编候选。测试用例中无史料、模型或页面答案。
const a=require('node:assert/strict');
for(const m of ['reading-choice','german-forms','german-sentence','word-choice','vendor/dta19','vendor/dta19-forms','german-lm','german-context','book-glyph','edition-core'])require('../app/'+m);
const sha='a'.repeat(64),box=[0,0,1,1],G=BookGlyph,W=WordChoice;
function image(word){
 const width=180,height=50,data=new Uint8ClampedArray(width*height*4).fill(255);
 for(let i=0;i<word.length;i++){
  if(word[i]===' ')continue;
  for(let y=0;y<30;y++)for(let x=0;x<16;x++){
   if((word[i]==='f'?x>=3&&x<8||y>=7&&y<11:y<4||y>=26||y>12&&y<17||y<15&&x<4||y>=15&&x>11)){
    const j=4*((y+10)*width+10+20*i+x);data.fill(0,j,j+3)
   }
  }
 }
 return {width,height,data}
}
const u=x=>Math.round(x*1e6/180);
function entry(text,n){
 const loc=[];
 for(const {index:i,0:t} of text.matchAll(/\S+/gu)){
  const end=i+t.length;
  loc.push([i,end,u(10+20*i),200000,u(6+20*end),800000,Array.from(t,(_,j)=>[j+i,j+i+1,u(10+20*(j+i)),200000,u(26+20*(j+i)),800000])])
 }
 return {model:n%2,radius:n>>2,lines:!!(n&2),text,loc,spans:loc.map(([a,b])=>[a,b,94])}
}
function readings(a,b=a){return [0,1,4,5,6,7,8,9,10,11].map((n,i)=>entry(i<6?a:b,n))}
const refs=readings('auf aus'),spec=page=>({source:{sha,page},box,items:refs});
const bank=G.create(sha),ref=image('auf aus'),test=image('auf');
G.add(bank,spec(1),ref);const size=bank.count;a.ok(size>0);
G.add(bank,spec(1),ref);a.equal(bank.count,size);
const items=readings('aus','auf'),row=W.groups(items).rows[0],opts=W.options(row,{},true);
const x=opts.find(t=>t.key==='aus'),y=opts.find(t=>t.key==='auf');
const view=(page,im=test)=>G.target(bank,{sha,page},im);
a.equal(G.compare(view(3),x,y),undefined);
G.add(bank,spec(2),ref);a.equal(G.compare(view(1),x,y),undefined);
const before=G.compare(view(3),x,y),reverse=G.compare(view(3),y,x);
a.equal(before.side,1);a.equal(reverse.side,-1);a.equal(before.margin,-reverse.margin);a.deepEqual(before.rect,reverse.rect);
a.deepEqual(before.before,reverse.after);a.equal(G.compare(view(3,image('aus')),x,y).side,-1);
a.equal(G.compare(view(3,image('   ')),x,y),undefined);
a.throws(()=>G.add(bank,{...spec(4),source:{sha:'b'.repeat(64),page:4}},ref));
a.throws(()=>G.target(bank,{sha:'b'.repeat(64),page:3},test));
a.throws(()=>G.add(bank,{...spec(4),box:[.5,.2,.6,.2]},ref));
G.add(bank,spec(3),ref);
const later=G.compare(view(3),x,y);a.deepEqual(later,before);
const garbled=readings('auf aus','auf aus');
for(let i=4;i<10;i++)garbled[i]=entry('abh zzz',garbled[i].radius*4+garbled[i].model+(garbled[i].lines?2:0));
const empty=G.create(sha);G.add(empty,{...spec(4),items:garbled},ref);a.equal(empty.count,0);
const q=W.choose(items),r=W.choose(items,{view:view(3),shapes:false,bidirectional:false});a.deepEqual(q,r);
console.log('PASS symmetric pixels, same-page and cross-source exclusion, weak templates, blank regions, reverse order, original control');

// 历史词序用固定分数隔离测试。字形仍然来自上方手绘的字框。
const lm=globalThis.GermanLM;
try{
 globalThis.GermanLM={attested:()=>true,freq:()=>100,score:(_,k)=>({log:k==='auf'?5:0,bigrams:k==='auf'?100:1,trigrams:0})};
 const word={key:'aus',start:0,end:3},peer={key:'die'};
 const cell={a:word,opts,local:[]},other={a:peer,safe:peer};
 const frame={slots:new Map([[0,cell],[1,other]]),doc:{text:'aus die',index:new Map([[0,0]])},contests:[],view:view(3),bidirectional:true,shapes:true};
 const probe=()=>G.reconsider(frame,[word],{top:y,basis:{}},'alternative');
 const hit=probe();
 a.equal(hit.decision,'restore');a.equal(hit.proposal.basis.print.rescue.rule,'phrase');
 other.safe=null;a.equal(probe().decision,'keep');other.safe=peer;
 frame.view=view(3,image('aus'));a.equal(probe().decision,'keep');
 frame.view=view(3);cell.opts=[...opts,{...y,key:'als'}];a.equal(probe().decision,'keep');
 const z={key:'wäre',start:0,end:4};
 const dots={...x,key:z.key,dual:true,count:8},plain={...y,key:'ware',count:1};
 Object.assign(frame,{doc:{text:z.key,index:new Map([[0,0]])},view:G.target(empty,{sha,page:3},test)});
 frame.slots=new Map([[0,{a:z,opts:[dots,plain],local:[{key:z.key,conf:94}]}]]);
 const tryDots=()=>G.reconsider(frame,[z],{top:plain,basis:{}},'');
 a.equal(tryDots().proposal.basis.print.caution,'dots');
 plain.count=2;a.equal(tryDots().decision,'pass');
}finally{globalThis.GermanLM=lm}
console.log('PASS held reading, unreliable neighbor, contrary pixels, competitor and isolated umlaut loss');

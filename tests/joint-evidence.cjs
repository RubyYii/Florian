'use strict';
// 自绘字块与虚构的德文句子。先检验必须拒绝的情况，再比较正向和反向。
const a=require('node:assert/strict');
for(const name of ['reading-choice','german-forms','german-sentence','word-choice','vendor/dta19','vendor/dta19-forms','german-lm','german-context','book-glyph','knowledge-aid'])require('../app/'+name);
const A=KnowledgeAid,G=BookGlyph,sha='1'.repeat(64),box=[0,0,1,1],bank=G.create(sha);
const image=(word,ink=0)=>{
 const width=340,height=50,data=new Uint8ClampedArray(width*height*4).fill(255);
 for(let j=0;j<word.length;j++)if(word[j]!==' ')for(let y=0;y<30;y++)for(let x=0;x<16;x++){
  const p=4*((y+10)*width+10+20*j+x);
  if(word[j]==='f'?x>=3&&x<8||y>=7&&y<11:y<4||y>=26||y>12&&y<17||y<15&&x<4||y>=15&&x>11)data.fill(ink,p,p+3)
 }
 return {width,height,data}
};
const X=x=>Math.round(x*1e6/340);
function frame(text,page){
 const loc=[];
 for(const {index:i,0:w}of text.matchAll(/\S+/gu)){
  const end=i+w.length;
  loc.push([i,end,X(10+20*i),200000,X(6+20*end),800000,Array.from(w,(_,j)=>[j+i,j+i+1,X(10+20*(j+i)),200000,X(26+20*(j+i)),800000])])
 }
 return {source:{sha,page},box,items:[0,1,4,5,6,7,8,9,10,11].map(n=>({model:n%2,radius:n>>2,lines:!!(n&2),text,loc,spans:loc.map(([l,r])=>[l,r,94])}))}
}
for(const i of [1,2,3])G.add(bank,frame('auf aus',i),image('auf aus'));
const s={text:'und aus der',sha,page:3},q=frame('und auf der',3);
const x={start:4,end:7,before:'aus',after:'auf',refStart:4,refEnd:7,left:4,right:4,ref:{start:0,quote:'und auf der'}};
const run=(img,choice=q,z=x,src=s)=>G.inspectVariant(G.target(bank,q.source,img),src,choice,z);
const im=image(q.items[0].text),joint=run(im);
a.equal(joint.recommend,'auf');a.equal(joint.letters[0].side,1);
a(joint.letters[0].after.matches.every(t=>t.page!==s.page));a.equal(run(image(q.items[0].text,48)).recommend,'auf');
a.equal(run(im,q,{...x,right:1}).recommend,'');a.equal(run(im,q,{...x,refStart:2}).recommend,'');
a.equal(run(image(s.text),frame(s.text,3)).decision,'字形与参照有分歧');
a.equal(run(im,frame(s.text,3)).recommend,'');a.equal(run(image('           ')).recommend,'');
a.equal(run(image(q.items[0].text,240)).recommend,'');
a.throws(()=>run(im,q,x,{...s,sha:'2'.repeat(64)}));a.throws(()=>run(im,q,x,{...s,text:'aus der'}));
a(!G.comparable({...x,after:'auf der'}));a(!G.comparable({...x,after:'eines'}));
a.deepEqual(G.repeats('und aus der aus',x),[{before:'aus',after:'auf',start:12,end:15}]);
const ref={origin:'参照',kind:'待核旁证',series:'著作',author:'Autor A',title:'Autor A · Andere Blätter (1841)',loc:'P1'};
const term={origin:'参照',kind:'术语',text:'Verstand',zh:'知性',title:'自编词汇',loc:'条一'};
const row=(text,loc)=>({...ref,text,loc}),left=row('Dem Lehrer ging sein kurzer Verstand verloren.','P1'),right=row('Die Kinder hatten den menschlichen Verstand gerühmt.','P2');
const model=arr=>A.build([{name:'练习册',rows:[term,...arr],key:'roots',stamp:sha}]);
const test={title:'Autor A · Test',text:'Auch hier sieht man den schwachen Verstand der Schüler.',zh:'保留译文'};
const probe=(arr,opts)=>A.analyse(model(arr),{...test,...opts}).terms[0],both=[left,right];
a.equal(probe(both).pick.zh,'理解力');a.equal(probe(both,{author:false}).pick.zh,'知性');
a.equal(probe(both,{title:'Autor B · Test'}).pick.zh,'知性');a.equal(probe(both,{title:'Autor A'}).pick.zh,'知性');
a.equal(probe(both,{title:ref.title}).pick.zh,'知性');a.equal(probe(both,{brokenStart:true,text:'schwachen Verstand'}).pick.zh,'知性');
a.equal(probe(both,{exclude:['roots']}),undefined);a.equal(probe([left,{...right,author:'Autor B'}]).pick.zh,'知性');
a.equal(probe([left,{...right,series:'注释'}]).pick.zh,'知性');a.equal(probe([left,{...left,loc:'P3'}]).pick.zh,'知性');
a.equal(probe([left,{...right,loc:left.loc}]).pick.zh,'知性');
a.equal(probe([left,{...right,text:'Auch hier sieht man den schwachen Verstand der Schüler. Weitere Zeilen.'}]).pick.zh,'知性');
a.equal(probe([left,{...right,sha,pdf:12}],{sha,page:5}).pick.zh,'知性');
a.equal(probe(both,{terms:'Verstand=自订译名'}).pick,null);a.equal(probe(both,{terms:'Verstand=知性'}).pick.zh,'知性');
const result=A.analyse(model(both),test);
a.equal(result.draft,test.zh);a.equal(result.terms[0].semantic.author.neighbors.length,2);
a(!JSON.stringify(A.brief(result)).includes('Schüler'));a(!JSON.stringify(A.brief(result)).includes('理解力'));
console.log('PASS isolated author examples, opt-out, collisions, blur guards, original boxes and review-only suggestions');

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
const checkSplit=z=>{
 a(z.split);const [,,width,height]=z.split.bounds;
 const cuts=z.split.cuts;a.equal(cuts.length,2);
 for(const c of cuts)a.equal(c.path.length,height);
 for(let i=0;i<height;i++)a(0<cuts[0].path[i]&&cuts[0].path[i]<cuts[1].path[i]&&cuts[1].path[i]<width)
};
checkSplit(joint);
const flip=run(im,q,{before:'auf',after:'aus',start:4,end:7},{...s,text:'und auf der'});
a.equal(flip.side,-joint.side);a.deepEqual(flip.whole.after,joint.whole.before);
a.deepEqual(flip.split.cuts,joint.split.cuts);
for(const z of [joint.whole.before,joint.whole.after]){
 a.equal(new Set(z.matches.map(m=>m.page)).size,2);a(z.matches.every(m=>m.page!==3))
}
a.equal(run(im,q,{...x,ref:undefined}).recommend,'');
const one=G.create(sha);for(const i of [1,2,3])G.add(one,frame('auf',i),image('auf'));
const alone=G.inspectVariant(G.target(one,q.source,im),s,q,x);
a.equal(alone.whole.side,0);a.equal(alone.whole.before.matches.length,0);
const dark=image(q.items[0].text);
for(let y=22;y<27;y++)for(let u=98;u<146;u++){
 const pos=4*(y*dark.width+u);dark.data.fill(0,pos,pos+3)
}
const touch=run(dark);checkSplit(touch);a(touch.split.touching);
const none=run(image('           '));a(!none.whole?.side&&!none.split?.side&&!none.recommend);
const ref={origin:'参照',kind:'待核旁证',series:'著作',author:'Autor A',title:'Autor A · Text I',loc:'S. 5'};
const rows=[{...ref,text:'Die Gemeinde sieht ihren Geist in der Ferne.'},{...ref,title:'Autor A · Text II',loc:'S. 8',text:'Im Geist erblickt die Gemeinde ihren Ursprung.'}];
const term={origin:'参照',kind:'术语',text:'Verstand',zh:'知性',title:'试用词表',loc:'一'};
const model=arr=>A.build([{name:'练习册',rows:[term,...arr],key:'roots',stamp:sha}]);
const probe=(text,opts={},arr=rows)=>A.analyse(model(arr),{title:'Autor A · Test',lead:[],text,zh:'保留译文',...opts});
const phrase='In der Gemeinde zeigt sich der Geist des Hauses.';
const oneIdea=probe(phrase);a.equal(oneIdea.ideas[0].examples.length,2);
a(!probe(phrase,{},rows.slice(0,1)).ideas);a(!probe(phrase,{},[rows[0],{...rows[1],author:'Autor B'}]).ideas);
a(!probe('„'+phrase+'“').ideas);a(!probe(phrase,{author:false}).voices);
a(!probe(phrase,{},[rows[0],{...rows[1],text:'„'+rows[1].text+'“'}]).ideas);
a(!JSON.stringify(A.brief(oneIdea)).includes('Geist'));a.equal(oneIdea.draft,'保留译文');
const quote=probe('„Der Verstand des Lehrers“, sagt Müller, „ist mir nicht bekannt.“ Nein, das ist falsch!');
const parts=quote.voices;
a.equal(parts[0].type,'Q');a.equal(parts.at(-1).type,'C');a.equal(quote.terms[0].semantic.blocked,'引录');
a(!quote.terms[0].semantic.author?.applied);
a(probe('Er erklärt, daß dies sein Buch sei.').voices.some(t=>t.type==='R'));
a(!probe('Wo ist das Haus?').voices.some(t=>t.irony));
const first={id:'one',kind:'正文',text:'„Er steht'},two={kind:'正文',text:'am Fenster.“'};
const lead=A.lead({units:[first,two]},two);
a(probe(two.text,{lead}).voices[0].continued);
a.equal(A.lead({units:[{...first,kind:'原注'},two]},two).length,0);
a.equal(A.lead({units:[{...first,stale:true},two]},two).length,0);
console.log('PASS touching, mirrored hypotheses, missing samples, voice boundaries and cross-volume evidence');

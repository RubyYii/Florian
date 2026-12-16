'use strict';
const A=require('node:assert/strict');
for(const name of ['edition-core','source-search','shelf-source','critical-read'])require('../app/'+name+'.js');
const C=Edition,Q=SourceSearch,S=ShelfSource,R=CriticalRead;
const b={title:'练习',edition:'甲',terms:'',log:[],pages:[1,2,3].map(n=>({...C.newPage(0,n),label:String(n)}))};
const [a,d,e]=b.pages;
const body=Object.assign(a.units[0],{text:'Im Dorf. **)',checked:true});
const f=Object.assign(C.unit('原注'),{mark:'**)',text:'**) '+('Vorher '.repeat(75))+'zur alten',parent:body.id,checked:true});
a.units.push(f);
const g=Object.assign(d.units[0],{kind:'续注',mark:'续上页 ＊＊）',text:'Schule ἄνθρωπος und Weg-',parent:f.id,checked:true});
const h=Object.assign(e.units[0],{kind:'续注',mark:'无号',text:'weiser',parent:f.id,checked:true});
A.equal(C.continuationRisk(b,g),'');A.equal(C.continuationRisk(b,h),'');
A.equal(C.compareMarks('*)','**)'),'异号');A.equal(C.compareMarks('续 ２）','2)'),'同号');
A.match(C.anchorHint(a,{...f,parent:'',mark:'*)'}),/未找到/);
A.equal(C.anchorHint(a,{...f,parent:''}),'');
const prompt=withContext=>JSON.parse(C.prompt(b,[{p:d,u:g}],'translate',withContext).split('\n').slice(3).join('')).items[0];
A.equal(prompt(false).previousNote,undefined);A.equal(prompt(false).anchor,'');A.ok(prompt(true).previousNote.endsWith('zur alten'));
A.equal(prompt(true).nextNote,'weiser');
const rows=()=>[f,g,h].map((v,i)=>({pdf:i+1,region:{uid:v.id,kind:v.kind,mark:v.mark,parent:v.parent}}));
const joins=pages=>S.joins({selection:{type:'segments'},pages});
A.deepEqual(joins(rows()),[[0,1],[1,2]]);
const skip=rows();skip.splice(1,1);A.deepEqual(joins(skip),[]);
const duplicate=rows();duplicate.splice(1,0,duplicate[1]);A.deepEqual(joins(duplicate),[]);
g.mark='*)';A.match(C.continuationRisk(b,g),/异号/);
A.throws(()=>C.manual(b,d,g,'核原文'),/异号/);A.deepEqual(joins(rows()),[]);A.equal(prompt(true).previousNote,undefined);
g.mark='**)';g.parent='outside';A.match(C.continuationRisk(b,h),/未接/);A.deepEqual(joins(rows()),[]);g.parent=f.id;
C.changed(b,f,'mark','*)');A.equal(g.checked,false);A.equal(h.checked,false);
const pair=Q.across('alten Schule','wrap',f.text,g.text);
A.equal(f.text.slice(pair[0].start,pair[0].end),'alten');A.equal(g.text.slice(pair[1].start,pair[1].end),'Schule');
A.ok(Q.across('Wegweiser','wrap',g.text,h.text));A.equal(Q.across('Wegweiser','exact',g.text,h.text),null);
A.equal(Q.across('Schule','wrap',f.text,g.text),null);A.equal(Q.across('alten Schule','wrap',f.text+'\n\n',g.text),null);
const greek='ἄνϑρωπος'.normalize('NFD'),orig='Das Wort '+greek+' ist hier.';
const found=Q.compile('ανθρωποσ','greek')(orig);A.ok(found);A.equal(orig.slice(found.start,found.end),greek);
A.equal(Q.compile('ανθρωποσ','wrap')(orig),null);
A.equal(Q.compile('Muller','greek')('Müller'),null);
A.ok(Q.compile('αυτω','greek')('αὐτῷ'));A.ok(Q.compile('αυτω','greek')('αὐτῶ'));
A.deepEqual(R.lines(Array(45).fill(0)),[]);
const test=Array.from({length:190},(_,i)=>i<13||i>35&&i<76||i>124&&i<165?.45:0);
const parts=R.lines(test);A.equal(parts.length,3);A.ok(parts[0].edge);A.ok(!parts[1].edge);
const u=Object.assign(C.unit('正文',[0,.2,1,.6]),{greek:[{box:[.1,.4,.5,.1],pairs:Array.from({length:4},()=>['ὁ','ο\u0314'])}]});
C.validateProbes(u);A.equal(R.readings(u.greek[0].pairs)[0].origins.length,8);
u.greek[0].box[1]=.8;A.throws(()=>C.validateProbes(u),/希腊文/);
delete u.greek;u.fine={box:u.box,radius:1,height:130,omitted:0,rows:[{a:1,b:70,texts:['Weg','Weg']},{a:69,b:124,texts:['in','in']}]};
A.throws(()=>C.validateProbes(u),/逐行/);u.fine.rows[1].a=70;C.validateProbes(u);
console.log('PASS Greek source offsets, mark and gap guards, selected note context, row bands and nested box validation');

// 墨量判断只看原始像素，不依赖用户填写的正文/注释类型。
function mockCanvas(stroke,shift=0){
 const width=740+2*shift,height=188,data=new Uint8ClampedArray(width*height*4).fill(255);
 for(const start of [30,116])for(let y=start;y<start+36;y++)for(let x=0;x<720;x++){
  if(x%28>=stroke)continue;
  const i=4*(y*width+x+10+shift);
  data[i]=data[i+1]=data[i+2]=0
 }
 return {width,height,getContext:()=>({getImageData:()=>({data})})}
}
const heavy=R.ink(mockCanvas(15)),light=R.ink(mockCanvas(4));
A.equal(heavy.level,'重墨');A.equal(heavy.radius,2);A.equal(heavy.byLine,true);
A.deepEqual(R.ink(mockCanvas(15,110)),heavy);
A.equal(light.radius,0);A.equal(light.byLine,false);
A.equal(R.ink(mockCanvas(9)).level,'常规');
A.equal(R.ink(mockCanvas(0)).level,'不确定');
A.equal(R.suggest(heavy,[{},{}]).byLine,true);A.equal(R.suggest(heavy,[{}]).byLine,false);
A.equal(R.suggest(heavy,[{edge:true},{}]).byLine,false);
A.deepEqual(R.bodyBand(mockCanvas(8)),[35,61]);
A.equal(R.bodyBand(mockCanvas(0)),null);
const vocal=[['αὐτῷ','αὐτῶ'],['αὐτῷ'.normalize('NFD'),'αὐτῶ'],['αὐτῷ','αὐτῶ'],['αὐτῷ','αὐτῷ']];
const v=R.compare(vocal);
A.equal(v.words[0].text,'αὐτῷ');A.equal(v.support,8);
A.deepEqual(v.positions.map(p=>[p.index,p.conflict]),[[2,false],[4,true]]);
A.match(v.positions[1].variants[0].marks,/下标/);
const mark=R.compare([['ἕν','ἔν'],['ἓν','ἒν'],['ἔν','εν'],['en','ἔν'],['ἔν','ἔν'],['ἔν','ἔν']]);
A.equal(mark.conflict,true);A.equal(mark.support,11);A.equal(mark.positions[0].variants.length,5);
A.equal(mark.words[0].text,'ἔν');A.equal(mark.positions[0].variants[0].marks,'柔气符、锐音');
A.equal(R.compare([['α','a']]).support,1);
A.equal(R.compare([['α','α'],['A','A'],['A','A']]).words[0].text,'α');
const extra={box:[.1,.4,.5,.1],pairs:vocal,guarded:[['ὧ','ὣ'],['ὣ','ὧ']]};
C.validateProbes({...u,greek:[extra]});
for(const guarded of [null,{},[[]],[['',''],['x',1]],[['a',''],['z','X'.repeat(501)]]]){
 A.throws(()=>C.validateProbes({...u,greek:[{...extra,guarded}]}),/希腊文/)
}
console.log('PASS line-normalised ink assessment, conservative fallback, NFC positional accent differences and legacy/new records');
const kept=R.compare([['ὧδε','ὧδε'],['ὧδε','ὧδε.'],...Array.from({length:4},()=>['ὧδι','ὧδι'])]);
A.equal(kept.words[0].text,'ὧδε');A.equal(kept.support,4);A.ok(kept.conflict&&kept.stable);
A.ok(R.compare([["᾿ε","'ε"],['ε','ἔ']]).detached);
A.equal(R.compare([['α','β'],['γ','δ']]).weak,true);
const patchy=mockCanvas(15),single={...patchy,height:93};
A.ok(R.ink(single).byLine);A.equal(R.ink(single).radius,2);
const arr=patchy.getContext().getImageData().data;
for(let y=0;y<188;y++)for(let x=10;x<370;x++)if((x-10)%28>=5)arr.fill(255,(y*740+x)*4,(y*740+x+1)*4);
A.equal(R.ink(patchy).level,'浓淡不一');A.equal(R.ink(patchy).byLine,false);
console.log('PASS single line, patchy ink, detached breathing and original consensus protection');
u.fine.control=['Absatz','Abſatz'];C.validateProbes(u);
for(const control of [[],[1,''],['',''],null,{},['text','a'.repeat(60001)]]){
 A.throws(()=>C.validateProbes({...u,fine:{...u.fine,control}}),/整段对照/)
}
console.log('PASS paired whole-block control validation');

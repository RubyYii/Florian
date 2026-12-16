'use strict';
// 自编例句，作者、页号均为练习值。
const a=require('node:assert/strict');
for(const file of ['reading-choice','german-forms','german-sentence','word-choice','vendor/dta19','vendor/dta19-forms','german-lm','german-context','book-glyph','line-read','knowledge-aid'])require('../app/'+file);
const A=KnowledgeAid,model=A.build([]),title='Beispiel · Der Weg in der Stadt';
const analyse=(text,lead=[])=>A.analyse(model,{title,text,uid:'now',kind:'正文',zh:'保留译稿',lead});
const prev={text:'Der Lehrer hätte sagen müssen: Ich gehe',id:'then',kind:'正文'};
const u={id:'now',kind:'正文',text:'mit meinem Bruder in den Garten.'};
const p={file:0,n:2,units:[u]},start={file:0,n:1,units:[prev]};
const before=A.lead(p,u,start);a.equal(before.length,1);
for(const page of [{...start,file:1},{...start,n:0},{...start,units:[{...prev,text:'Hier endet der Satz.'}]},{...start,units:[{...prev,stale:true}]}])a.deepEqual(A.lead(p,u,page),[]);
const note={kind:'续注',parent:'alpha',text:'hier im Buch.'},beg={id:'alpha',kind:'原注',text:'Die Antwort steht'};
a.equal(A.lead({...p,units:[note]},note,{...start,units:[beg]}).length,1);
a.equal(A.lead({...p,units:[note]},note,{...start,units:[{...beg,id:'beta'}]}).length,0);
const part=analyse(u.text,before),z=part.voices[0],link=z.argument.parent;
a.equal(z.type,'R');a.equal(link.uid,'then');a.equal(prev.text.slice(link.start,link.end),link.text);
a.equal(part.draft,'保留译稿');a(!JSON.stringify(A.brief(part)).includes('Lehrer'));
const q=analyse('Er hätte richtiger sagen müssen: Du gehst selbst nach Hause.').voices;
a(q.some(t=>t.type==='R'&&t.irony));
const quote=analyse('„Der Garten ist weit.“ Aber diese Behauptung ist falsch.').voices;
a.equal(quote[0].type,'Q');a.equal(quote.at(-1).type,'C');a(!quote.at(-1).irony);
a(!analyse('Ist der kleine Garten geöffnet?').voices.some(t=>t.irony));
a(analyse('Er habe gesagt, er werde morgen kommen.').voices.some(t=>t.type==='R'));
a(analyse('Wir wissen, wie der Bericht das Ereignis darstellt.').voices.some(t=>t.type==='R'));
a(!analyse('Ich habe gesagt, ich komme später.').voices.some(t=>t.type==='R'));
const opts={word:'Haus',n:3,passes:2,models:2,freq:1200,confidence:93,fit:91,delta:6,pairs:6,triples:0,shape:{side:1},whole:null,diff:1,close:3,skeletonGap:1};
const c={known:false,oldAgain:0,options:[opts]},read=x=>LineRead.decide({cells:[{...c,...x}]}).notes;
a.equal(read({}).length,1);a.equal(read({options:[{...opts,shape:{side:-1}}]}).length,0);
a.equal(read({options:[opts,{...opts,word:'Maus'}]}).length,0);
a.equal(read({known:true,options:[{...opts,n:0,models:0}]}).length,0);
a.throws(()=>LineRead.build({items:[{}],review:{width:60,height:60}},{width:50,height:60,version:1}),/尺寸/);
a.throws(()=>LineRead.build({items:[{}],source:{sha:'a',page:1}},{width:50,height:60,version:1},{im:{w:50,h:60},source:{sha:'b',page:1}}),/对应/);
(async()=>{
 const c=new AbortController();c.abort();
 await a.rejects(LineRead.collect(null,c.signal),v=>v.name==='AbortError');
 console.log('PASS speech spans, tracked provenance, role and tone, mismatched pages, ties and stop')
})().catch(e=>{console.error(e);process.exitCode=1});

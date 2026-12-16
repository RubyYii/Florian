'use strict';
const a=require('node:assert/strict');
for(const m of ['edition-core','knowledge-aid'])require('../app/'+m+'.js');
const A=KnowledgeAid,C=Edition;
const refs=A.parseTable([
 '类别\t原文\t译名\t书名\t篇页',
 '术语\tFreiheit\t自由\t词表\t第 5 页\t\tFreyheit\t\t自主权',
 '人物\tDorn\t多恩\t甲书\t第 3 页\t画师\t\tMaler|Bild\t道恩',
 '人物\tDorn\t多恩\t乙书\t第 7 页\t船长\t\tSchiff|Hafen\t道恩',
 '平行文本\tAm offenen Fenster glänzt ein Spiegel.\t窗边的镜子\t乙书\t第 8 页'
].join('\n'));
const book={name:'不应外发的项目名',key:'trial',stamp:'8'.repeat(64),rows:refs};
const idx=A.build([book]);
const read=(text,zh='',scope={})=>A.analyse(idx,{text,zh,...scope});
a.throws(()=>A.parseTable('术语\tX\tY'));
a.throws(()=>A.validate({...refs[1],url:'javascript:bad'}));
a.throws(()=>A.validate({...refs[2],text:'〔推读·X〕'}));
a.throws(()=>A.validate({...refs[0],blob:'not allowed'}));
a.equal(read('Unfreiheit').terms.length,0);
a.equal(read('Frey-\nheit','自主权').draft,'自由');
a.equal(read('Freyheit','自主权',{terms:'Freiheit=自由意志'}).draft,'自主权');
a.equal(read('Freiheit','自主权〔推读·自主权〕').draft,'自由〔推读·自主权〕');
a.equal(read('Freiheit','自主权',{exclude:['trial']}).terms.length,0);
a.equal(read('〔推读·Freiheit〕','自主权').edits.length,0);
a.equal(read('Dorn, der Maler.').terms[0].pick.sense,'画师');
a.equal(read('Das Schiff von Dorn').terms[0].pick.sense,'船长');
for(const t of ['Dorn','Dorn. Ein Bild','Dorn, Bild und Schiff.','Dorn 〔推读·Schiff〕']){
 const result=read(t,'道恩');a.equal(result.terms[0].pick,null,t);a.equal(result.draft,'道恩')
}
a.equal(read('Ein Bild von Dorn. Dorn war jung.','道恩和道恩').draft,'道恩和道恩');
const comparison=read('Dort am offenen Fenster glänzt ein Spiegel.').parallel;
a.equal(comparison[0].type,'连续词组');a.equal(comparison[0].ref.loc,'第 8 页');
a.equal(read('Am offenen Fenster glänzt ein Spiegel.').parallel.length,0);
a.equal(read('Am offenen Fenster 〔缺〕 ein Spiegel.').guesses[0].hits[0].value,'glänzt');
a.equal(read('Am offenen Fenster 〔推读·glänzt〕 ein Spiegel.').guesses[0].status,'语境相合');
a.equal(read('Der Herr 〔推读·fehlte〕 in der Stadt.').guesses[0].hits.length,0);
const latin=A.build([{...book,rows:[{...refs[1],variants:'Dorn'}]}]);
const names=A.analyse(latin,{text:'Dorn, der Maler',zh:'Dorn 和 Dorn，见 Dorn《画册》。'});
a.equal(names.draft,'多恩（Dorn） 和 多恩，见 Dorn《画册》。');
a.equal(A.analyse(latin,{text:'Dorn, der Maler',zh:names.draft}).edits.length,0);
const source=refs[3],other={...source,text:source.text.replace('glänzt','steht')};
const conflict=A.build([{...book,rows:[source,other]}]),s={text:'Am offenen Fenster 〔缺〕 ein Spiegel.'};
const amb=A.analyse(conflict,s);a.equal(amb.guesses[0].status,'多种读法');a.deepEqual(A.brief(amb).guesses,[]);
a.equal(A.analyse(A.build([{...book,rows:[{...source,sha:'b'.repeat(64),pdf:2}]}]),{...s,sha:'b'.repeat(64),page:2}).guesses[0].hits.length,0);
// 只靠泛泛的两侧搭配不能推读。同位置跨模型读数与另一本的连续词组一起才作提示。
const short=A.build([{...book,rows:[{...source,text:'Hafen zieht Schiffe'}]}]);
const missing={text:'Hafen 〔缺〕 Schiffe'};
a.equal(A.analyse(short,missing).guesses[0].hits.length,0);
const ocr=(model,text='Hafen zieht Schiffe')=>({model,text});
const tryGap=readings=>A.analyse(short,{...missing,readings}).guesses[0].hits;
a.equal(tryGap([ocr(0),ocr(0)]).length,0);
a.equal(tryGap([ocr(0),ocr(1,'Hafen zieht Schiffe Hafen teilt Schiffe')]).length,0);
a.equal(tryGap([ocr(0),ocr(1)])[0].value,'zieht');
const options=[{word:'fährt'}],forms=tryGap([ocr(0),ocr(1)]);
a.equal(A.rankGuesses(options,forms)[0].word,'zieht');a.equal(options[0].word,'fährt');
a.equal(A.rankGuesses(options,forms,'f????')[0].word,'fährt');
a.equal(A.rankGuesses(options,forms,'z?e?t')[0].word,'zieht');
const ambiguous={text:'Hafen 〔缺〕 Schiffe. Hafen birgt Schiffe.',readings:[ocr(0),ocr(1)]};
a(!A.analyse(short,ambiguous).guesses[0].hits.some(h=>h.routes),'repeated target borrowed OCR');
const stored=[{...source,origin:'03',kind:'整理摘要'},{...other,origin:'03',kind:'手录摘文'}];
a.equal(A.build([{...book,rows:stored}]).count,0);
const brief=JSON.stringify(A.brief(read('Dorn am Hafen und Freiheit.')));
a(brief.includes('船长')&&!brief.includes(book.name)&&!brief.includes('画师'));
const f={sha:'f'.repeat(64),size:12,name:'book.pdf',type:'pdf'},b={title:'自拟',v:1,edition:'',terms:'',files:[f],pages:[C.newPage(0)],log:[]};
const u=b.pages[0].units[0];Object.assign(u,{text:'Freiheit',zh:'自主权'});
const report=[{id:u.id,sha:f.sha,pdf:1,...read(u.text,u.zh)}];
const nextUnit={id:'test',kind:'正文',zh:'自由。邻段私有文字'};
const page={units:[u,nextUnit]};
const adjacent=()=>read(u.text,'人们坚持', {adjacent:A.adjacent(page,u)});
a.deepEqual(adjacent().missing[0].near,[{id:'test',side:'下一段首'}]);
a.deepEqual(A.brief(adjacent()),A.brief(read(u.text,'人们坚持')));
a(!JSON.stringify(adjacent()).includes('邻段私有文字'));
nextUnit.stale=true;a(!adjacent().missing[0].near);nextUnit.stale=false;
nextUnit.kind='原注';a(!adjacent().missing[0].near);nextUnit.kind='正文';
nextUnit.zh='〔推读·自由〕';a(!adjacent().missing[0].near);
nextUnit.zh='远'.repeat(65)+'自由';a(!adjacent().missing[0].near);
page.units.reverse();a.equal(adjacent().missing[0].near[0].side,'上一段末');
const copy=A.revise(b,report).copy;a.equal(copy.pages[0].units[0].zh,'自由');a.equal(u.zh,'自主权');a.equal(u.text,'Freiheit');
u.zh='改过了';a.throws(()=>A.revise(b,report));u.zh='自主权';u.stale=true;a.equal(A.revise(b,report).changes.length,0);
b.pages[0].label='7';u.stale=false;u.checked=u.approved=true;a.equal(A.revise(b,report).changes.length,0);
console.log('PASS terms, person ambiguity, context, markup, source filters, matched and conflicting parallels, private fields, stale and approved drafts');
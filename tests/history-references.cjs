'use strict';
const assert=require('node:assert/strict');
require('../app/knowledge-aid.js');
const A=KnowledgeAid,raw={origin:'参照',title:'自编练习 II (1830)',loc:'印页 23 · 扫描叶 n36'};
const work={...raw,kind:'待核旁证',series:'注释',author:'夏季讲师',url:'https://example.org/n36',
 text:'Zur Probe. Ein besonderer Abend am kleinen Hu\u0364—\ngel über den ſieben langen Straßen. Ende.'};
const title={...raw,text:'Nord',kind:'人物',sense:'夏季讲师',zh:'诺德',cues:'Sommer',variants:'Nord'};
const rival={...title,zh:'诺尔德',sense:'冬季画家',cues:'Winter'};
const mentor={...raw,text:'West',kind:'人物',zh:'维斯特',sense:'导师'};
const link={...raw,kind:'人物关系',text:'夏季讲师',zh:'导师',sense:'共同编写习题'};
const noun={...raw,kind:'术语',text:'Reisen',zh:'旅行',variants:'行旅',accepted:'游历',caseMode:'首字母'};
const make=rows=>A.build([{name:'虚构参照',key:'test',stamp:'1'.repeat(64),rows}]);
const rows=[title,rival,mentor,link,work,noun],idx=make(rows);
const src='Ein besonderer Abend am kleinen Hügel über den sieben langen Straßen';
const s={uid:'a',text:'„'+src+'“ schreibt Nord, dann West.',zh:'Nord 写道。',apparatus:[{id:'b',role:'注号出处',text:'*) Comm. II, 23.'}]};
const r=A.analyse(idx,s),x=r.parallel[0],m=r.terms[0];
assert.equal(x.series,'注释');assert.equal(x.n,11);
assert.equal(work.text.slice(x.ref.start,x.ref.end),x.ref.quote);
assert.equal(s.text.slice(x.start,x.end),src);
assert.equal(m.status,'著作旁证');assert.equal(m.evidence.note,'b');assert.equal(m.pick.zh,'诺德');
assert.equal(r.links[0].nearby,true);assert.equal(r.draft,s.zh);
assert(!JSON.stringify(A.brief(r)).includes('夏季讲师'));
for(const text of ['Comm. I, 23.','Comm. II, 231.','〔推读·Comm. II, 23.〕','']){
 const a=A.analyse(idx,{...s,apparatus:[{role:'注号出处',text}]});
 assert.equal(a.terms[0].status,'未消歧');assert(!a.terms[0].pick)
}
const both=make([...rows,{...work,author:'冬季画家',title:'另一虚构练习 II (1831)',url:'https://example.org/n37'}]);
assert.equal(A.analyse(both,s).terms[0].status,'未消歧');
assert.equal(A.analyse(idx,{...s,exclude:['test']}).parallel.length,0);
assert.equal(A.analyse(idx,{...s,text:src.replace('kleinen Hügel über','〔缺〕')}).parallel.length,0);
assert.equal(A.analyse(idx,{text:'Wir reisen oft.'}).terms.length,0);
assert.equal(A.analyse(idx,{text:'Reisen',zh:'游历与行旅'}).edits.length,0);
assert.equal(A.analyse(idx,{text:'Reisen',zh:'行旅'}).draft,'旅行');
const first={id:'c',text:'Nord schrieb:',kind:'原注'},continued={id:'d',kind:'续注',parent:'c',text:src+' (Comm. II, 23.)'};
const p={units:[first,continued]};
const app=()=>A.analyse(idx,{...first,apparatus:A.apparatus(p,first)});
assert.equal(app().terms[0].evidence.at,'d');
continued.parent='other';assert.equal(app().terms[0].status,'未消歧');
// 双侧锚点足以给出本机待核旁证。暂录不能写回原稿或进入试译请求。
const lacuna={text:'Ein besonderer 〔缺〕 am kleinen Hügel über den sieben langen Straßen.'};
const suggestion=A.gap(idx,lacuna,15,18);
assert.equal(suggestion.length,1);assert.equal(suggestion[0].value,'Abend');
assert.equal(suggestion[0].ref.kind,'待核旁证');assert(suggestion[0].alignment);
assert.equal(A.brief(A.analyse(idx,lacuna)).guesses.length,0);
assert.equal(A.gap(idx,{...lacuna,exclude:['test']},15,18).length,0);
assert(lacuna.text.includes('〔缺〕'));
const t=A.parseTable('人物关系\t夏季讲师\t导师\t卷一\t第 1 页\t共同编写习题\n待核旁证\tAuf dem Berg.\t\t序言\t第二页\t\t\t\t\t\t著作\t作者甲\n术语\tReisen\t旅行\t题名\t篇页\t\t\t\t\t\t\t\t首字母\t游历');
assert.equal(t[1].author,'作者甲');assert.equal(t[2].accepted,'游历');
for(const item of [{...link,sense:''},{...link,zh:link.text},{...work,author:''},{...work,kind:'平行文本'},{...noun,caseMode:'无效'}])assert.throws(()=>A.validate(item));
console.log('PASS historical tokens, linked citations, ambiguity, exclusions, grammar, private OCR, relations and TSV');

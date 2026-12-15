const a=require('node:assert/strict');require('../app/edition-core');const C=globalThis.Edition;
const page=C.newPage(0),doc={v:1,edition:'',title:'自拟样张',terms:'Stadt=城',pages:[page],files:[{size:1,name:'mock.png',sha:'b'.repeat(64),type:'png'}],log:[]};
page.label='78';
const main=page.units[0],n=C.unit('原注'),c=C.unit('续注');page.units.push(n,c);
main.text='Kein Ort. **)';n.text='*) 123.';n.mark='*)';n.parent=main.id;c.parent=n.id;c.mark='无号';c.text='Weiter.';
a.match(C.noteRisk(doc,n),/未找到/);a.throws(()=>C.manual(doc,page,n,'核原文'));n.decision='照录';
for(const u of page.units){u.zh='试译';C.manual(doc,page,u,'核原文');C.manual(doc,page,u,'核译文')}
C.validate(doc);a.match(C.print(doc,'clean'),/正文/);
C.changed(doc,main,'text','Anderer Ort. **)');a(!main.approved&&!n.approved&&!c.approved&&!n.checked);C.validate(doc);
a.throws(()=>C.print(doc,'clean'));a.throws(()=>C.parse('{"rows":[{"id":"missing","text":"a"}]}',C.all(doc)));
a.throws(()=>C.parse(JSON.stringify({rows:[main,main,c].map(u=>({id:u.id,text:'a'}))}),C.all(doc)));
a.throws(()=>C.validate({...doc,pages:[page,page]}));
C.changed(doc,c,'parent','outside');c.memo='上页未收入';C.validate(doc);
a.equal(C.status(n),'需重核');console.log('PASS mismatched stars, linked annotation invalidation, revalidation, foreign and duplicate ids, outside reference')

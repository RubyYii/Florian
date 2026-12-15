// 纯文本、文字层和跨页定位。不需要浏览器或模型。
const assert=require('node:assert/strict');
require('../app/inline-notes.js');
const {analyze,pdf,rebase}=global.InlineNotes;
const single=(text,hints)=>analyze([{text,noteHints:hints}])[0];
const fmt=text=>single(text).plain;
const multi=(...pages)=>analyze(pages.map(text=>({text}))).map(p=>p.plain);
const examples=[
 ['Text. 126 Danach.\n126 Beleg.', 'Text.【注释：Beleg.】 Danach.'],
 ['Siehe S. 126 und Bd. 33.\n126 Quelle.','Siehe S. 126 und Bd. 33.\n126 Quelle.'],
 ['Ein Wort. ¹\n1 Kurzer Beleg.', 'Ein Wort.【注释：Kurzer Beleg.】'],
 ['Text.¹²⁶\n126\nBeleg A.\nZweite Zeile.', 'Text.【注释：Beleg A. Zweite Zeile.】'],
 ['Text.¹\n1 First.\n2024 edition.', 'Text.【注释：First. 2024 edition.】'],
 ['Text.2\n2 Second.\n3 Missing.','Text.【注释：Second.】\n\n3 Missing.'],
 ['Text.¹²⁶ Ein Satz.¹²⁸\n126 Ein Beleg.\n128 Zwei\nZeilen.', 'Text.【注释：Ein Beleg.】 Ein Satz.【注释：Zwei Zeilen.】'],
 ['正文[1]及其后文[2]。\n[1] 参见甲\n[2] 参见乙','正文【注释：参见甲】及其后文【注释：参见乙】。'],
 ['Zeile.*) Weiter.\n*) Anmerkung.', 'Zeile.【注释：Anmerkung.】 Weiter.'],
 ['Text.1\n1 Ein Beleg.', 'Text.【注释：Ein Beleg.】'],
 ['Eine Zeile.¹ Nochmals¹\n¹ Quelle.','Eine Zeile.【注释：Quelle.】 Nochmals【注释：Quelle.】'],
 ['甲①，乙②。\n①一条\n②二条','甲【注释：一条】，乙【注释：二条】。'],
 ['A.† B.‡\n† Atlas\n‡ Band 2','A.【注释：Atlas】 B.【注释：Band 2】'],
 ['正文〔4〕。\n———\n〔4〕 Q','正文【注释：Q】。'],
 ['正文（4）。\n（4）内容','正文【注释：内容】。'],
 ['abc[^5]\n[^5]: xxx','abc【注释：xxx】'],
 ['Schon im Jahr 1811. Ende 2024. S. 126.','Schon im Jahr 1811. Ende 2024. S. 126.'],
 ['0.1 1.2.3\n2.1 These 1796\n3.14 1820','0.1 1.2.3\n2.1 These 1796\n3.14 1820'],
 ['Text.【注释：Quelle [1]】','Text.【注释：Quelle [1]】'],
 ['Text.¹\n1 Erste\n1 Zweite','Text.¹\n1 Erste\n1 Zweite'],
 ['X.²\n1 Ohne Bezug','X.²\n1 Ohne Bezug'],
 ['No marker\n1. Numbered line\n2. Second line','No marker\n1. Numbered line\n2. Second line'],
 ['Text[8].\n[8] One note\n\nNew chapter','Text【注释：One note】.\n\nNew chapter'],
 ['Text.¹\n1 Beleg.\n32','Text.【注释：Beleg.】\n\n32'],
 ['正文¹\n────\n¹ 第一行\n第二行','正文【注释：第一行 第二行】'],
 ['Text.126\n126. Footnote\n127 Other note','Text.【注释：Footnote】\n\n127 Other note'],
 ['Wort.¹ 1862\n1 First.\n2 Next.','Wort.【注释：First.】 1862\n\n2 Next.'],
 ['Text[1].\n[1] Text <b>Bold</b> & test','Text【注释：Text <b>Bold</b> & test】.']
];
for(const [input,expected] of examples)assert.equal(fmt(input),expected,input);
assert(!single(examples.at(-1)[0]).html.includes('<b>Bold'));
assert.deepEqual(multi('Eins¹','¹ Source.'),['Eins【注释：Source.】','']);
assert.deepEqual(multi('Erste¹\n1 One.','Zweite¹\n1 Two.'),['Erste【注释：One.】','Zweite【注释：Two.】']);
assert.equal(single('A.²\n2 First.\n2 Second.').pending.length,3);
const plain=pdf([{str:'Beleg.',height:12,transform:[1,0,0,1,30,200]},{str:'126',height:7,transform:[1,0,0,1,65,205],hasEOL:true},{str:'126',height:6,transform:[1,0,0,1,30,35]},{str:'Hier.',height:10,transform:[1,0,0,1,45,31]}]);
assert.equal(plain.text,'Beleg.126\n126Hier.');
const p={text:plain.text,noteHints:plain.hints};
assert.equal(analyze([p])[0].plain,'Beleg.【注释：Hier.】');
rebase(p,'Hier '+p.text);p.text='Hier '+p.text;
assert.equal(analyze([p])[0].plain,'Hier Beleg.【注释：Hier.】');
const joined=single('A.¹\nKein Beginn 1 des Texts.',[{from:17,to:18,id:'1',role:'def'}]);
assert.equal(joined.plain,joined.text);
assert.equal(single('A.\n12\n12 Wo.',[{from:3,to:5,role:'ref',id:'12'}]).plain,'A.【注释：Wo.】');
assert(!InlineNotes.validHints({text:'x',noteHints:[{from:0,to:3,id:'1',role:'def'}]}));
const keep=JSON.stringify(p);analyze([p]);assert.equal(JSON.stringify(p),keep);
console.log('PASS',examples.length,'text cases, escaping, adjacent pages, repeated numbers, ambiguous matches, PDF baselines and offsets');

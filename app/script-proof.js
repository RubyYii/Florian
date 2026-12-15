// 单页、队列与项目使用同一份离线模型配对清单。字形规则只用于复核。
(()=>{
'use strict';
const names={
 enm:'中古英语',frm:'中古法语',ita_old:'旧意大利语',spa_old:'旧西班牙语',grc:'古希腊语',deu_latf:'德文旧字形',fraktur:'通用 Fraktur',frk:'德文 frk',deu:'德语',lat:'拉丁语',ita:'意大利语',rus:'俄语',fra:'法语',nor:'挪威语',nld:'荷兰语',pol:'波兰语',spa:'西班牙语',por:'葡萄牙语',jpn:'日语',jpn_vert:'日文竖排',eng:'英语',
 chi_sim:'简体中文',chi_tra:'繁体中文',chi_sim_vert:'简中竖排',chi_tra_vert:'繁中竖排',kor:'韩语',kor_vert:'韩文竖排',ell:'希腊语',ara:'阿拉伯语',fas:'波斯语',
 latin:'拉丁字系',cyrillic:'西里尔字系',japanese:'日文字系',japanese_vert:'日文字系竖排',arabic:'阿拉伯字系',greek:'希腊字系',hans:'简体汉字系',hant:'繁体汉字系',hans_vert:'简体汉字系竖排',hant_vert:'繁体汉字系竖排',hangul:'韩文字系',hangul_vert:'韩文字系竖排'
};
const roman='lat ita fra nor nld pol spa por eng'.split(' ');
const pairs={dual:['deu_latf','fraktur']};
for(const a of ['deu',...roman])pairs['dual-'+a]=[a,'latin'];
for(const [a,b] of Object.entries({rus:'cyrillic',ara:'arabic',fas:'arabic',ell:'greek',jpn:'japanese',chi_sim:'hans',chi_tra:'hant',kor:'hangul'})){
 pairs['dual-'+a]=[a,b];
 if(['jpn','chi_sim','chi_tra','kor'].includes(a))pairs['dual-'+a+'_vert']=[a+'_vert',b+'_vert']
}
for(const [a,b] of Object.entries({enm:'eng',frm:'fra',ita_old:'ita',spa_old:'spa',grc:'ell'}))pairs['old-'+a]=[a,b];
for(const a of roman)pairs['black-'+a]=[a,'fraktur'];
const alias={enm:'eng',frm:'fra',ita_old:'ita',spa_old:'spa',grc:'ell',deu_latf:'deu',frk:'deu',fraktur:'deu',latin:'lat',cyrillic:'rus',japanese:'jpn',chi_sim:'chi',chi_tra:'chi',hans:'chi',hant:'chi',greek:'ell',arabic:'ara',hangul:'kor'};
const lang=code=>{const k=(code||'deu').replace(/_vert$/,'');return Object.hasOwn(alias,k)?alias[k]:k};
const match=(a,b)=>Object.keys(pairs).find(k=>pairs[k][0]===a&&pairs[k][1]===b);
function select(a,last=''){
 if(!Object.hasOwn(names,a))return '';
 if(['frk','deu_latf'].includes(a))return 'dual';
 if(pairs[last]?.[0]===a)return last;
 // 切到字系稿时保留原语种。单独选通用拉丁字系则从拉丁语开始。
 if(pairs[last]?.[1]===a&&!Object.keys(pairs).some(k=>pairs[k][0]===a))return last;
 if(a==='latin')return 'dual-lat';
 if(a==='nor')return 'black-nor';
 return Object.keys(pairs).find(k=>pairs[k][0]===a)||Object.keys(pairs).find(k=>pairs[k][1]===a)||''
}
const pairTitle=k=>k==='dual'?'德文花体双读':names[pairs[k][0]]+(k.startsWith('black-')?' · 哥特双读':' · 双读');
const rtl=c=>['ara','fas'].includes(lang(c)),vertical=c=>/_vert$/.test(c);
const east=c=>['chi','jpn'].includes(lang(c));
const sortZones=(zones,c)=>{
 if((rtl(c)||vertical(c))&&zones.length>=2&&zones.at(-2).label==='左栏'&&zones.at(-1).label==='右栏'){
  const x=zones.length-2;[zones[x],zones[x+1]]=[zones[x+1],zones[x]]
 }
 if(vertical(c))for(const z of zones)if(z.label!=='报头')z.psm='5';
 return zones
};
const groups={
 lat:['p 与省写|p ꝑ ꝓ','省略横线|m m̄ n n̄ q q̄','u / v|u v','i / j|i j','圆尾 r|r ꝛ','拉丁合字|æ ae Æ AE œ oe Œ OE','省写与数字|ꝯ 9'],
 ita:['省写与尾环|ꝑ p ꝯ 9','省略线|qn̄ qn q','连笔 r / z|r z','i / j / ij|i j ij','e 的重音|e è é','重音元音|a à i ì o ò o ó u ù'],
 fra:['合字 œ / oe|œ oe Œ OE','合字 æ / ae|æ ae Æ AE','软音符|c ç C Ç','e 的重音|e é è ê ë E É È Ê Ë','分音与长音|i î i ï u ù u û u ü o ô a à a â','历史月份简写|7bre 8bre 9bre Xbre'],
 nor:['圆圈与双写|å aa Å Aa AA','斜线与两点|o ø ö O Ø Ö','连字 æ|æ ae Æ AE','竖笔|ij y i j','连笔 d|d dt','德式字形|ß ſ ss'],
 nld:['ij 连写|ij ĳ y ÿ','IJ 大写|IJ Ĳ Y Ÿ','词末 i / j|i j','分音点|e ë i ï a ä o ö u ü','拉丁字形|u v'],
 pol:['斜杠|l ł L Ł','点和尖音|z ź ż Z Ź Ż','下钩|a ą A Ą e ę E Ę','尖音|c ć n ń o ó s ś C Ć N Ń O Ó S Ś','连写|y ÿ ii'],
 spa:['鼻音符号|n ñ N Ñ','软音符|c ç C Ç','分音与重音|u ü ú U Ü Ú','重音元音|a á e é i í o ó','连写|r s x','i / j|i j'],
 por:['鼻音 a|a ã â á à A Ã Â Á À','鼻音 o|o õ ó ô O Õ Ó Ô','软音符|c ç C Ç','重音元音|e é ê i í u ú','连写|s z','i / y|i y'],
 eng:['古字母 thorn|þ p y Þ P Y','古字母 yogh|ȝ z 3 Ȝ Z','eth|ð d Ð D','wynn|ƿ p w','元音合字|æ ae Æ AE œ oe Œ OE','连写|u v w vv'],
 rus:['连写竖笔|т ш и п м л','上下伸笔|д г ч у','软硬符号|ь ъ ы Ь Ъ Ы','旧式 е|ѣ е Ѣ Е','旧式 и|і и І И','旧式 ф|ѳ ф Ѳ Ф','旧式 ѵ|ѵ в и Ѵ В И','短音号|и й И Й','两点|е ё Е Ё','草写 б / в|б в','西里尔与拉丁|а a е e с c р p о o у y х x А A В B С C Р P Н H К K М M О O Т T Х X'],
 ell:['词尾 σ / ς|σ ς ϲ','元音附标|α ά ἀ ἁ ὰ ᾶ ᾳ','ε 附标|ε έ ἐ ἑ','元音 η|η ή ἠ ἡ ῃ','分音 ι|ι ί ϊ ΐ ἰ ἱ','分音 υ|υ ύ ϋ ΰ ὐ ὑ','ο / ω|ο ό ὀ ὁ ω ώ ὠ ὡ ῳ','手写异形|β ϐ θ ϑ φ ϕ π ϖ','数字与圆形|Ο O 0 ο o'],
 jpn:['片假名方向|シ ツ ソ ン','相近假名|ぬ め','连笔假名|ね れ わ','小字假名|つ っ ツ ッ','浊点与半浊点|は ば ぱ ハ バ パ','横画及长音|一 ー ―','汉字与假名|口 ロ','力与片假名|力 カ','历史假名|ゐ い ヰ イ ゑ え ヱ エ','旧字体|國 国 體 体 學 学 讀 読','重复记号|々 ゝ ゞ ヽ ヾ'],
 chi:['横画位置|未 末','收笔与开口|己 已 巳','横画长短|土 士','点与撇|人 入 八','框内笔画|日 曰 目','干与千|千 干 于','王与玉|王 玉 主','偏旁|氵 冫','旧字形|國 国 學 学 書 书 體 体 臺 台 萬 万','计数与圈号|〇 零 0 ○','数目|一 二 三 十 千 廿 卅'],
 kor:['辅音笔画|ㄱ ㅋ ㄲ','起笔收笔|ㄴ ㄹ ㄷ ㅌ','圆与方框|ㅁ ㅇ ㅎ','双写|ㅅ ㅆ ㅈ ㅊ','元音方向|ㅏ ㅓ ㅑ ㅕ','元音位置|ㅗ ㅜ ㅛ ㅠ','复合元音|ㅐ ㅔ ㅒ ㅖ','旧元音|ㆍ ᆞ ㅏ','收音|ㄴ ㅇ ㄹ'],
 ara:['基线与点位|ب ت ث ن ي','下点上点|ج ح خ','一点之差|د ذ','尾笔|ر ز','齿形与点|س ش','圈内点|ص ض','竖笔与点|ط ظ','回环|ع غ','字头点|ف ق','竖笔和符号|ا أ إ آ','圆尾|ه ة','词末|ى ي ی','连写|لا ﻻ ﻼ','异体 Kaf|ك ک'],
 fas:['点数与位置|ب پ ت ث ن ی','下点与三点|ج چ ح خ','尾笔与点|ر ز ژ','一点之差|د ذ','齿形与点|س ش','回环|ع غ','圈内点|ص ض','竖笔与点|ط ظ','字头点|ف ق','Kaf / Gaf|ک ك گ','Yeh|ی ي ى','竖笔和符号|ا آ أ','连写|لا ﻻ ﻼ']
};
const common=['ſ / s / f|ſ s f ﬅ ﬆ ſt st ft','K / R / N|K R N','O / D|O D','b / d|b d','E / G|E G','W / M|W M','竖笔与连写|rn m nn n u','h / b|h b','u / v|u v','I / J / 1|I J l 1','O / 0|O 0','连字 fi|fi ﬁ ſi','连字 fl|fl ﬂ ſl','连字 ff|ff ﬀ ſſ','c / e|c e','cl / d|cl d','连笔 i / t|i t','元音连字|œ æ Œ Æ','古式变音|aͤ ä oͤ ö uͤ ü'];
const simpleDigits=['0','1','2','3','4','5','6','7','8','9'];
const tables={};
for(const [k,list] of Object.entries(groups)){
 const records=[...list,...(roman.includes(k)?common:[])];
 if(['ara','fas'].includes(k))records.push(...simpleDigits.map((c,i)=>'数字 '+c+'|'+c+' '+String.fromCodePoint(1632+i)+' '+String.fromCodePoint(1776+i)));
 const pairOnly=new Set(['旧字体','旧字形','西里尔与拉丁','手写异形','附标与元音','古式变音','历史假名','重音元音','下钩','尖音','分音点','分音与长音','小字假名']);
 tables[k]=records.flatMap(s=>{
   const [name,letters]=s.split('|'),g=letters.split(' ');
   if(!pairOnly.has(name))return [[name,g]];
   const out=[];for(let i=0;i<g.length;i+=2)if(g[i+1])out.push([name+' '+g[i]+' / '+g[i+1],g.slice(i,i+2)]);
   return out
 });
}

tables.jpn.push(['清浊与半浊音',['か','が','ハ','バ','パ']]);
tables.ell.push(['重音、气符与下标',['α','ά','ἀ','ἁ','ἄ','ᾳ']]);
const examples={
 lat:['ꝑ ꝓ q̄','先分辨下伸笔和省写横线，展开写入校记。'],ita:['qn̄ ꝯ ſ','留意省略线和尾环，核对重音。'],fra:['œ ç 8bre','区分连字、重音、日期省写。'],nor:['Aa Å ø æ','哥特印刷可换 Fraktur。双写与附标按原件录入。'],nld:['ij ĳ y','连写 ij、单字 ĳ 与 y 分别核对。'],pol:['ł ź ż ę','核对斜线、上点、音符和尾钩。'],spa:['ñ ç dho','查看鼻音号、软音符和省写。'],por:['ã õ ç','注意波浪号、软音符与上标。'],eng:['ſ f þ ȝ','比对长 ſ、thorn 和 yogh，不整页替换。'],
 rus:['д т ш ѣ','比对草写笔势、旧字母和词尾硬音号。'],ell:['ς σ ϲ ἁ','词尾 sigma、气符及重音分开核对。'],
 jpn:['シ ツ 𛀅','逐字比较。变体假名可能有多个读法，草书需看原件。'],chi:['未 末 己 已','逐字比较保留异体字，辨别末笔和框内短画。'],kor:['ㄱ ㅋ ᆞ','对照音节的初声、中声与收音。'],
 ara:['ب ت ث','从右向左，对照点位、连写与数字。'],fas:['ک ك ی ي','从右向左，核对 Kaf、Yeh、半空格与数字。'],deu:['ſ f K R N','先对照同页的 ſ 和 f，再辨认大写和连字。']
};
// 找到一个最小差异，并把公共前后缀中的连字补回比较。只对已列出的替换报警。
const pad=s=>s.normalize('NFC').replace(/^[.,;:!?“”„()‘’«»"'،؛؟。]+|[.,;:!?“”„()‘’«»"'،؛？。]+$/gu,'');
const kome='ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
function parts(s){
 return [...s.normalize('NFD')].map(c=>{
  const n=c.codePointAt(0);
  if(n>=4352&&n<=4370)return 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[n-4352];
  if(n>=4449&&n<=4469)return String.fromCodePoint(12623+n-4449);
  if(n>=4520&&n<=4546)return kome[n-4520];
  return c
 }).join('');
}
function classify(a,b,k){
 const A=k==='kor'?parts(pad(a)):pad(a),B=k==='kor'?parts(pad(b)):pad(b);
 if(A===B||!A||!B)return [];
 const groups=tables[k]||[],x=[...A],y=[...B],hits=new Set();
 if(['jpn','ell'].includes(k)&&A.normalize('NFD').replace(/\p{M}/gu,'')===B.normalize('NFD').replace(/\p{M}/gu,''))hits.add(groups.length-1);
 let l=0,r=0;
 while(l<Math.min(x.length,y.length)&&x[l]===y[l])l++;
 while(r<Math.min(x.length,y.length)-l&&x.at(-r-1)===y.at(-r-1))r++;
 const hit=(a,b)=>{if(!a||!b||a===b)return;
  groups.forEach(([,g],i)=>{if(g.includes(a)&&g.includes(b))hits.add(i)})
 };
 for(let i=0;i<=Math.min(l,3);i++)for(let j=0;j<=Math.min(r,3);j++)
   hit(x.slice(l-i,x.length-r+j).join(''),y.slice(l-i,y.length-r+j).join(''));
 if(!hits.size&&x.length===y.length&&x.length-r-l<=16)for(let i=l;i<x.length-r;i++)hit(x[i],y[i]);
 return [...hits]
}
// 排印/便读对比仅供独立筛选。不忽略大小写、拉丁音标、点位、数字或单词内部的半空格。
function reading(text){
 return text.normalize('NFC').replaceAll('ſ','s').replaceAll('ﬅ','st').replaceAll('ﬆ','st')
   .replace(/[aouAOU]\u0364/gu,x=>(x[0]+'\u0308').normalize('NFC'))
   .replace(/[ﬀﬁﬂﬃﬄĲĳ]/gu,c=>c.normalize('NFKC'))
}
function category(row){
 if(row.gap)return 'gap';
 if(!row.diff)return 'same';
 const a=row.a.text,b=row.b.text;
 return reading(a)===reading(b)||a.normalize('NFC')===b.normalize('NFC')||pad(a)===pad(b)?'form':'body'
}
function cues(k,text){
 const a=[],flag=(t,s)=>{if(t)a.push(s)};
 if(roman.includes(k)){
   flag(/[ꝑꝓꝯꝛ\u0304\u0364]|[āēīōū]|qn̄/u.test(text),'省写、附标或旧字形，另查原件');
   flag(/[ſﬀ-ﬆĳĲæœÆŒ]/u.test(text),'核对长 ſ 或连字');
   if(k==='eng')flag(/[þȝƿð]/iu.test(text),'核对历史字母');
   if(k==='fra'||k==='por')flag(/^(?:[789]|x)(?:bre|bro)\b/iu.test(text),'可能是月份简写');
   if(k==='nld')flag(/[ivx]ij[.,)]?$/iu.test(text),'词末 j 或罗马数字');
   if(k==='spa'||k==='ita'||k==='por')flag(/^(?:dho|pte|qn̄|Qm|Roiz)[.,]?$/u.test(text),'疑似缩写，先看上标');
 }
 if(k==='jpn'&&/[𛀀-𛄢]/u.test(text)&&!window.LetterData?.kana?.has(text))a.push('核对旧假名字形');
 if(k==='rus'){
   flag(/[ѣѳѵі]/iu.test(text)||/ъ[.,!?]?$/iu.test(text),'旧字母或词尾硬音号');
   flag(/[иштпм]{3}/iu.test(text),'连写竖笔密集');
 }
 if(k==='ell')flag(/[\u1f00-\u1fff\u0342\u0345ϲϑϕ]/u.test(text),'复合附标或异形字母');
 if(k==='jpn'){
   const item=window.LetterData?.kana?.get(text);
   if(item)a.push('变体假名 · 参考 '+[item.h,item.alt].filter(Boolean).join(' / '));
   flag(/[ゐゑヰヱゞヾ]/u.test(text),'旧假名或重复记号');
 }
 if(k==='kor')flag(/[ㆍᆞ\u1113-\u115f]/u.test(text),'确认古韩文或点位');
 if(k==='chi')flag(/[廿卅〇]/u.test(text),'检查旧式计数或圈号');
 if(k==='ara'||k==='fas'){
   flag(k==='fas'?/[كي]/u.test(text):/[کی]/u.test(text),'核对阿语和波斯语的 Kaf / Yeh');
   flag(/[\u200c\u200d]/u.test(text),'含半空格或连写控制符');
   flag(/[\u064b-\u065f\u0670]/u.test(text),'核对上、下附标及叠音符号');
   flag(/[٠-٩]/u.test(text)&&/[۰-۹0-9]/u.test(text)||/[۰-۹]/u.test(text)&&/[0-9]/u.test(text),'核对混排的数字字形')
 }
 return a
}
function annotate(rows,k){
 for(const r of rows){
  r.kind=category(r);
  const x=r.a?.score,y=r.b?.score;
  r.score=Number.isFinite(x)&&Number.isFinite(y)?(x+y)/2:null;
  if(r.kind==='form'&&!r.alerts.includes('字形与便读可能不同'))r.alerts.push('字形与便读可能不同');
  for(const s of new Set([r.a?.text,r.b?.text].filter(Boolean)))for(const t of cues(k,s))if(!r.alerts.includes(t))r.alerts.push(t);
  if(k==='fas'&&r.diff&&[r.a,r.b].some(w=>w?.text.includes('\u200c')))r.rank=0;
  if(!r.diff&&r.score!==null&&r.score<75)r.alerts.push('两稿同读，平均分偏低');
  if(r.alerts.length)r.rank=Math.min(1,r.rank)
 }
}
// 中日文不依靠 OCR 插入的空格断词。保留组合符与扩展区字符的完整范围。
// 一个原词框可以给多个字作参照，但不会按宽度臆分笔画。
function units(text,byChar){
 if(!byChar)return [...text.matchAll(/\S+/gu)].map(m=>({text:m[0],start:m.index,end:m.index+m[0].length}));
 const it=new Intl.Segmenter('ja',{granularity:'grapheme'}).segment(text),out=[];
 for(const {segment:s,index} of it){
  if(!s.trim())continue;
  const last=out.at(-1);
  if(last&&last.end===index&&/^[a-z0-9Ａ-Ｚａ-ｚ０-９]+$/iu.test(last.text+s)&&last.text.length<60){
   last.text+=s;last.end+=s.length
  }else out.push({text:s,start:index,end:index+s.length})
 }
 return out
}
function tokens(r){
 const byChar=r.byChar??east(r.code),list=units(r.text,byChar),words=r.words||[];
 let p=0;
 return list.map(t=>{
  while(p<words.length&&words[p].end<=t.start)p++;
  const w=words[p];
  const ok=w&&w.start<=t.start&&w.end>=t.end&&w.text===r.text.slice(w.start,w.end);
  return {...t,box:ok?w.box:null,score:ok&&Number.isFinite(w.score)?w.score:null,
    sharedBox:!!(ok&&(w.sharedBox||w.start<t.start||w.end>t.end))}
 })
}
window.ScriptProof=Object.freeze({names,pairs,pairTitle,lang,select,match,rtl,vertical,east,sortZones,tables,examples,parts,classify,category,reading,cues,annotate,units,tokens});
})();

// 检索只在本机进行。索引始终指回原文字符位置，不把检索时的归一化写进转写。
((g)=>{
'use strict';
const clean=(x,n)=>typeof x==='string'&&x.length<=n&&!/[\0\u202a-\u202e\u2066-\u2069]/.test(x);
const split=s=>(s||'').split(/[|｜]/).map(t=>t.trim()).filter(Boolean);
const strip=t=>t.replace(/[-¬=⸗\u00ad‐][ \t]*\r?\n[ \t]*/gu,'').normalize('NFC').replaceAll('ſ','s');
const key=t=>strip(t).toLowerCase();
const empty=/〔[^〕]*〕|⟦[^⟧]*⟧/gu;
const lexical=/〔[^〕]*〕|⟦[^⟧]*⟧|[\p{L}\p{M}]+(?:[-¬=⸗\u00ad‐][ \t]*\r?\n[ \t]*[\p{L}\p{M}]+)*|[.!?;]+|\n[ \t]*\n/gu;
function tokenize(s){
 return Array.from(s.matchAll(lexical),m=>({v:/^\p{L}/u.test(m[0])?key(m[0]):'',start:m.index,end:m.index+m[0].length}))
}
const phrase=t=>tokenize(t).map(x=>x.v).join(' ');
const unique=xs=>[...new Set(xs)];
const kinds=['术语','人物','平行文本','待核旁证','人物关系'];
const dictionary=r=>r.kind==='术语'||r.kind==='人物';
function validate(r){
 const fields={caseMode:6,accepted:350,series:8,author:120,origin:12,kind:10,title:260,loc:400,text:12000,zh:12000,aliases:350,cues:450,variants:350,sense:120,url:1500,sha:64,pdf:5};
 if(r?.kind==='待核旁证'){fields.title=320;fields.loc=2200} // 对齐知识库，保留多级章节及卷页行。
 const err=()=>{throw Error('参照条目缺少原文、出处或必要译名，或含无效标记。')};
 if(!r||r.origin!=='参照'||!kinds.includes(r.kind)||!['title','loc','text'].every(k=>r[k]?.trim?.())
   ||Object.keys(r).some(k=>!Object.hasOwn(fields,k)||(k!=='pdf'&&!clean(r[k],fields[k])))||/〔推读|〔拟补|⟦|⟧/.test(r.text))err();
 if(r.url){let u;try{u=new URL(r.url)}catch{err()}
  if(!/^https?:\/\//i.test(r.url)||u.username||u.password||/\s/.test(r.url))err()}
 if(('sha' in r||'pdf' in r)&&(!/^[0-9a-f]{64}$/.test(r.sha)||!Number.isInteger(r.pdf)||r.pdf<1||r.pdf>50000))err();
 if((r.caseMode&&(!dictionary(r)||r.caseMode!=='首字母'))||
   (r.accepted&&(!dictionary(r)||split(r.accepted).some(x=>x.length<2||x.length>100||/[〔〕⟦⟧]/.test(x)))))err();
 if(r.kind==='人物关系'){
  if(!r.sense?.trim()||!r.zh?.trim()||r.text===r.zh||r.text.length>120||r.zh.length>120||r.aliases||r.variants||r.cues||r.author||r.series)err()
 }
 if((r.series||r.author)&&(!['著作','注释','辞书'].includes(r.series)||r.kind!=='待核旁证'||!r.author?.trim()))err();
 if(dictionary(r)){
  if(!r.zh?.trim()||r.zh.length>100||r.text.length>100||/[\n\r〔〕⟧⟦]/.test(r.text+r.zh)||
   ![r.text,...split(r.aliases)].every(a=>/^[\p{L}\p{M}]+(?:[ \t]+[\p{L}\p{M}]+){0,7}$/u.test(a.trim()))||
   (r.kind==='人物'&&!r.sense?.trim())||split(r.variants).some(x=>x.length<2||x.length>100||/[〔〕⟦⟧]/.test(x)))err()
 }else if(r.kind!=='人物关系'&&(r.aliases||r.variants||r.sense||r.cues))err();
 return r
}
// 以制表符分栏，姓名的区分线索和旧译均由整理者指定。
function parseTable(text){
 const rows=[];
 for(const [i,l]of text.replace(/^\uFEFF/,'').split(/\r?\n/).entries()){
  if(!l.trim()||l.startsWith('#')||l.startsWith('类别\t'))continue;
  const a=l.split('\t').map(s=>s.trim());
  if(a.length<5||a.length>14)throw Error('参照表第 '+(i+1)+' 行应有 5–14 栏，用制表符分隔。');
  const [kind,text,zh,title,loc,sense='',aliases='',cues='',variants='',url='',series='',author='',caseMode='',accepted='']=a;
  try{rows.push(validate({origin:'参照',kind,text,zh,title,loc,sense,aliases,cues,variants,url,...(series||author?{series,author}:{}),...(caseMode?{caseMode}:{}),...(accepted?{accepted}:{})}))}
  catch(e){throw Error('参照表第 '+(i+1)+' 行。'+e.message)}
 }
 if(!rows.length)throw Error('参照表没有条目。');
 return rows
}
const put=(map,k,v)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(v)};
function build(projects){
 const idx={links:new Map(),names:new Map(),docs:[],grams:new Map(),frames:new Map(),words:new Map(),count:0};
 for(const p of projects)for(const [i,r] of p.rows.entries()){
  if(r.origin==='参照')validate(r);
  else if(r.origin==='03'&&!['读者已核','已对电子文本'].includes(r.kind))continue;
  if(!clean(r.text,60000)||!r.text.trim()||/〔推读|〔拟补|⟦|⟧/.test(r.text))continue;
  const d={p,r,i};idx.count++;
  if(r.origin==='参照'&&r.kind==='人物关系'){
   put(idx.links,r.text,d);put(idx.links,r.zh,d);continue
  }
  if(r.origin==='参照'&&r.series){indexVolume(idx.history??=catalogue(),d);continue}
  if(r.origin==='参照'&&r.kind==='平行文本')indexVolume(idx.texts??=catalogue(),d);
  if(dictionary(r)){
   for(const term of unique([r.text,...split(r.aliases)])){
    const words=phrase(term).split(' ');
    put(idx.names,words[0],{d,words,term,clues:split(r.cues).map(phrase).filter(Boolean)})
   }
   continue
  }
  const t=tokenize(r.text);d.t=t;const n=idx.docs.push(d)-1;
  for(let j=0;j<t.length;j++){
   const k=t[j].v;if(!k)continue;
   // 每个位置唯一。倒排表只保存数字，长段不复制全文。
   const packed=n*65536+j;
   if(k.length>=3)put(idx.words,k,packed);
   if(t[j+1]?.v)put(idx.grams,k+' '+t[j+1].v,packed);
   if(t[j+1]?.v&&t[j+2]?.v)put(idx.frames,k+' '+t[j+2].v,packed)
  }
 }
 return idx
}
function skip(d,s){
 const {r,p}=d;
 return (s.exclude||[]).includes(p.key)||!!(s.sha&&s.sha===r.sha&&(!s.page||!r.pdf||s.page===r.pdf))||
  !!(s.excludeSha&&s.excludeSha===r.sha)||(!dictionary(r)&&r.text.trim()===s.text?.trim())
}
const unpack=(idx,z)=>[idx.docs[Math.floor(z/65536)],z%65536];
const fragment=(text,start,end)=>text.slice(Math.max(0,start-40),Math.min(text.length,end+40));
function cite(d,a=0,b=d.r.text.length){
 const {r,p,i}=d;
 return {project:p.name,version:p.stamp,entry:i+1,kind:r.kind,title:r.title,loc:r.loc,url:r.url||'',sha:r.sha,pdf:r.pdf,
   id:r.id,box:r.region?.box,start:a,end:b,quote:r.text.slice(a,b),context:fragment(r.text,a,b),translation:(r.zh||'').slice(0,220)}
}
const label=c=>[c.project,c.title,c.loc,c.kind,'#'+c.entry+' · '+(c.version||'').slice(0,12)].filter(Boolean).join(' / ');
const summary=c=>[c.title.slice(0,68),c.loc.slice(0,84),c.kind,'#'+c.entry+' · '+(c.version||'').slice(0,12)].join(' / ');
// 外部整卷按三词索引。词号、链表和坐标只供检索，抽取证据始终使用原字符串。
const catalogue=()=>({ids:new Map(),pages:[],lookup:new Map(),heads:new Uint32Array(1<<19)});
function historicalTokens(text){
 // 长横仅在行末接小写字母时视作断词。一个码位换一个码位，保留 UTF-16 偏移。
 const s=text.replace(/([\p{L}\p{M}])—(?=[ \t]*\r?\n\p{Ll})/gu,'$1-');
 const t=tokenize(s);
 for(const a of t)a.v=a.v.replaceAll('\u0364','\u0308').normalize('NFC');
 return t
}
const bucket=(a,b,c)=>(Math.imul(a,73856093)^Math.imul(b,19349663)^Math.imul(c,83492791))&524287;
function indexVolume(h,d){
 const t=historicalTokens(d.r.text),len=t.length;
 if(h.pages.length>=262143||len>=16384)throw Error('历史参照过大，请分卷启用。');
 const words=new Uint32Array(len),next=new Uint32Array(len),bounds=new Uint16Array(len*2);
 const page={d,words,next,bounds};
 const base=(h.pages.push(page)-1)*16384;
 h.lookup.set(d.p.stamp+'|'+d.p.name+'|'+(d.i+1),page);
 for(let i=0;i<len;i++){
  const w=t[i];if(!w.v)continue;
  let id=h.ids.get(w.v);
  if(!id){id=h.ids.size+1;h.ids.set(w.v,id)}
  words[i]=id;bounds[2*i]=w.start;bounds[2*i+1]=w.end;
  if(i<2||!words[i-1]||!words[i-2])continue;
  const k=bucket(words[i-2],words[i-1],id);
  next[i-2]=h.heads[k];h.heads[k]=base+i-1
 }
}
const filler=new Set('alle allen aller alles auch auf aus daß dass dann das dem den der dessen des die diese dieser diesem diesen doch dort durch eine einem einen einer eines etwas haben hatte haben hätte ihrer ihnen ihren ihrem nicht noch schon sein seine seiner seinem selbst sondern über unter unser unsere waren werden wenn welche welcher welches wieder würde wurde wird sich sind um und von vom wie mehr aber oder kann soll wohl'.split(' '));
function historicalMatches(h,s){
 if(!h)return [];
 const t=historicalTokens(s.text),ids=t.map(w=>h.ids.get(w.v)||0),found=new Map();
 for(let i=0;i+4<t.length;i++){
  const a=ids[i],b=ids[i+1],c=ids[i+2];
  if(!a||!b||!c||!ids[i+3]||!ids[i+4])continue;
  let link=h.heads[bucket(a,b,c)];
  while(link){
   const j=(link-1)%16384,{d,words,next,bounds}=h.pages[(link-1)>>>14];link=next[j];
   if(words[j]!==a||words[j+1]!==b||words[j+2]!==c||i&&j&&ids[i-1]&&ids[i-1]===words[j-1])continue;
   let n=3;
   while(n<80&&ids[i+n]&&ids[i+n]===words[j+n])n++;
   if(n<5||skip(d,s))continue;
   const keyTerms=unique(t.slice(i,i+n).map(w=>w.v).filter(w=>w.length>=5&&!filler.has(w)));
   if(keyTerms.length<(n>=9?1:2))continue;
   const score=n*3+keyTerms.length;
   const start=t[i].start,end=t[i+n-1].end;
   const ref=cite(d,bounds[j*2],bounds[(j+n)*2-1]);
   const hit={type:'连续词组',series:d.r.series,author:d.r.author,score,n,start,end,ref};
   const list=found.get(d)||[];
   list.push(hit);found.set(d,list)
  }
 }
 // 每页取最长连续段。保留同页其他分开的匹配，不能把中间差异拼成连续引文。
 const top=[];
 for(const list of found.values()){
  list.sort((a,b)=>b.score-a.score||a.start-b.start);
  const first=list[0],more=[];
  for(const z of list.slice(1)){
   if(more.length>=2)break;
   if([first,...more].every(x=>x.end<=z.start&&x.ref.end<=z.ref.start||z.end<=x.start&&z.ref.end<=x.ref.start))more.push(z)
  }
  if(more.length)first.other=more;
  top.push(first)
 }
 const counts=new Map(),seen=new Set();
 return top.sort((a,b)=>b.score-a.score||a.start-b.start||a.ref.title.localeCompare(b.ref.title,'de')).filter(x=>{
  const k=x.series+'|'+x.ref.url+'|'+x.ref.title+'|'+x.ref.loc;
  if(seen.has(k)||(counts.get(x.series)||0)>=3)return false;
  seen.add(k);counts.set(x.series,1+(counts.get(x.series)||0));return true
 })
}
// 只沿用户已关联的原注和续注取上下文，不按相距远近合并两个脚注。
function apparatus(p,u){
 const out=[];
 if(u.kind==='续注'&&u.parent){
  const parent=p.units.find(t=>t.id===u.parent&&t.kind==='原注');
  if(parent)out.push({id:parent.id,role:'原注',text:parent.text})
 }
 for(const a of p.units){
  if(a.parent!==u.id)continue;
  if(u.kind==='正文'&&a.kind==='原注')out.push({id:a.id,role:'注号出处',text:a.text});
  if(u.kind==='原注'&&a.kind==='续注')out.push({id:a.id,role:'续注',text:a.text})
 }
 return out
}
function attribution(h,s,terms,parallel){
 if(!h)return;
 const matches=parallel.filter(x=>x.series==='注释').map(x=>({x,at:s.uid,text:s.text,role:'本段'}));
 let continuations=null;
 for(const m of terms){
  if(m.pick||m.status!=='未消歧'||m.choices.some(c=>c.kind!=='人物'))continue;
  if(continuations===null)continuations=(s.apparatus||[]).filter(t=>t.role==='续注').flatMap(v=>
   historicalMatches(h,{...s,text:v.text}).filter(x=>x.series==='注释').map(x=>({x,at:v.id,text:v.text,role:'续注'})));
  const possible=[];
  for(const {x,at,text,role} of [...matches,...continuations]){
   const c=m.choices.find(c=>c.sense===x.author);
   if(!c||m.local&&m.local!==c.zh||x.n<8||!x.ref.url||!x.ref.loc)continue;
   const pg=/印页\s*(\d+)(?!\d)/.exec(x.ref.loc)?.[1];
   if(!pg)continue;
   const candidates=[{text,id:at},...(role==='本段'?(s.apparatus||[]).filter(t=>t.role==='注号出处'):[])];
   const volume=/\s([IVX]+)\s*\(\d{4}\)$/.exec(x.ref.title)?.[1];
   const note=candidates.find(t=>new RegExp('\\b(?:Comm\\.|Commentar|Kommentar)\\s*'+(volume?volume+'\\s*[,.:]?\\s*':'')+'(?:S\\.\\s*)?'+pg+'(?!\\d)','i').test(t.text.replace(empty,' ')));
   if(!note||role==='本段'&&Math.max(m.start-x.end,x.start-m.end)>360)continue;
   possible.push({c,x,at,note:note.id,role})
  }
  if(!possible.length||new Set(possible.map(o=>o.c)).size!==1)continue;
  const {c,x,at,note,role}=possible[0];
  // 待核扫描只用于本机辨认，不由此修改人名或加入 AI 请求。
  m.evidence={role,at,note,ref:x.ref,n:x.n};
  m.status='著作旁证';m.pick={...c,variants:[]}
 }
}
function connections(idx,s,terms){
 const out=[],seen=new Set();
 const people=terms.filter(m=>m.choices.every(c=>c.kind==='人物'));
 for(const m of people)for(const c of m.pick?[m.pick]:m.choices){
  for(const d of idx.links.get(c.sense)||[]){
   if(skip(d,s))continue;
   const {text,zh,sense}=d.r,other=text===c.sense?zh:text;
   const peer=people.find(v=>v!==m&&v.pick?.sense===other&&v.status!=='著作旁证');
   const k=JSON.stringify([text,zh,sense,d.r.title,d.r.loc]);
   if(seen.has(k))continue;
   seen.add(k);
   out.push({from:text,to:zh,relation:sense,form:m.form,start:m.start,end:m.end,
    nearby:!!peer,tentative:!m.pick||m.status==='著作旁证',ref:cite(d)})
  }
 }
 return out.sort((a,b)=>Number(b.nearby)-Number(a.nearby)||Number(a.tentative)-Number(b.tentative))
}
// 只解释已启用的德中词条。第一项是原词表译法，后面是可供校者比较的语义。
// 普通词根限于局部句法范围，带 # 的搭配必须在目标位置连续出现。词根末尾 * 表示屈折变化。
const germanSenses={
 Anschauung:{直观:'sinnlich* unmittelbar* empirisch* verstand* vernunft* wahrnehm* begriff* ästhetisch* raum zeit',见解:'religiös* jüdisch* christlich* volk* verfasser* herrsch* meinung* vorstellung* glaub* dogm* verkehrt* evangelist* allgemein* geschichtlich* gemeinde* eigenthümlich* ganz*',图景:'bild* schilder* lebendig* anschaulich* darstell* maler*|zur # bringen|zur # gebracht'},
 Erscheinung:{现象:'wesen* schein* wirklich* natur* empirisch* einzeln* äußer* sinnlich* allgemein* gesetz* begriff* geschichtlich*',显现:'engel* auferstand* gott* offenbar* herrlichkeit* offenbarung* vision* licht* sichtbar* geister* erlöser*|in die #|in der #',登场:'auftret* auftreten bühne* öffentlich* täufer* wirksamkeit* geschichte* evangelist*|erste #|ersten #'},
 Vorstellung:{表象:'anschau* sinnlich* begriff* einbildung* bewusst* bewußt* wirklich* wahrnehm* erkenntni* denken',观念:'religiös* jüdisch* christlich* dogm* gewöhnlich* vorurtheil* allgemein* volk* meinung* tradition* messia* gemeinde* glaub* gott* falsch* heid* gesetz*',描绘:'darstell* schilder* dichter* erzähl* bericht*'},
 Verstand:{知性:'vernunft* reflexion* urtheil* denken begriff* abstract* abstrakt* sinnlichkeit dialektisch* anschauung*',理解力:'begreif* verstehen fass* einsicht* mangel* menschlich* gesund* einfältig* kind* geistig* verstehen* unverständ* unverstand*|gesunde #|gesunden #',意义:'wörtlich* bildlich* übertragen* eigentlich* buchstäblich*|in diesem #|in dem #'},
 Geschichte:{历史:'welt* wirklich* geschichtlich* urkund* jahr* zeit* volk* herkunft* entwicklung* tatsächlich* thatsächlich*',叙事:'erzählen erzählt evangelist* bericht* erzählung* verfasser* leser* darstell* abschnitt* überliefer* schriftsteller* synoptiker* wunder*|diese #|der folgenden #',事件:'begebenheit* ereign* vorfall* geschehen vorgefallen'},
 Gesetz:{律法:'mos* jüd* pharis* sabbath* sabbat* circumcision beschneid* übertret* erfüll* halten hält thut tun thun sünde* gebot* prophet* schrift* israel* gott*|das # des herrn|das # mosis',法则:'natur* geist* logisch* denken entwicklung* causal* nothwend* bewegung* allgemein* schwere vernunft*|# der schwere|# der natur|# des denkens',法律:'staat* bürger* gericht* erlassen strafe* römisch* richter* straf*'},
 Glaube:{信仰:'christ* kirch* religion* lehre* gemeinde* volk* jüdisch* apost* dogm* messia* religiös* bekenntni*',信心:'vertrau* rett* heil* zweifel* stark* schwach* mut* wunder* genug* treu*|dein #|euer #',相信:'nachricht* aussage* bericht* erzählung* wahr* worte* zeuge*|der # daß|der # dass|# schenken'},
 Evangelium:{福音书:'johann* synopt* matthä* lukas* markus* viert* erst* ander* verfass* schreib* prolog* buch* leser* abschnitt* text* schluß* geschicht*|im #|in dem #|dieses #',福音:'verkünd* predig* heils* botschaft* gnade* annahme* verkündig* glaub*|das # predigen|# vom reich|# gottes'},
 Logos:{逻各斯:'philo* speculat* begriff* princip* system* lehre* philosophie* griech* gedanke* idee* vernunft* metaphys*',道:'fleisch* anfang* gott* licht* wort* wohnen schöpf* welt* leben*|der # ward|der # wird'},
 Synoptiker:{对观福音书作者:'sag* bericht* erzähl* schreib* bezeug* lassen* hervorheb* schilder* setz* erwähn* führ* stell* bring* wiss* kennen* geben* thun* mein* zeig* ebenbürtig* leute schüler* verfasser*|die # berichten|die # haben|die # sind|nach den angaben der #',对观福音书:'text* stelle* abschnitt* fassung* parallelstelle* vergleich* lesart*|bei den #|in den #|aus den #|mit den #|nach den #|stelle der #'},
 Wunder:{奇迹:'natur* möglich* unmöglich* erklär* glaubwürdig* vernunft* widerspruch* theorie* geschichte* myth* wirklich*',神迹:'jes* thut that* wirken wirkt zeichen* heilen* heilung* wein wasser brod* speisung* glaub* gott* herr* auferweck* wunderth* verricht*|ein # thun|das # zu'},
 Kritik:{批判:'philosoph* vernunft* denken selbst* bewußt* system* widerspruch* dogm* geist*|# der reinen|# der praktischen',考辨:'text* quell* historisch* ächtheit* echt* schriftsteller* überlieferung* handschrift* notiz* lesart* chronolog* synoptisch* urkunde*'},
 Schluß:{推论:'folg* beweis* prämiss* voraussetzung* logisch* zieh* gezogen ergiebt* ziehen* mittelbegriff*|den # ziehen|der # aus',结尾:'ende* anfang* schreib* kapitel* buch* abschnitt* rede* bericht* jahr* evangelium*|am #|zum #|der # des',决定:'beschluß* entschluß* entscheid* entschließ* entschliess*'},
 Dasein:{定在:'sein werden nicht* rein* bestimmtheit* begriff* logisch* endlich* dialek* allgemeine*',存在:'mensch* welt* leben* geschicht* wirklich* gott* beweis* zeit* leib* geschöpf*'},
 Bestimmung:{规定:'bestimmt* allgemein* besonder* begriff* negativ* positiv* wesen* wesentlich* abstract* abstrakt* gesetz* inhalt*',使命:'beruf* mensch* zweck* menschheit* heil* messia* gott* bestimmt*|seine #|ihrer #',界定:'zeit* ort* datum* zahl* genau* chronolog* näher* termin*'},
 Persönlichkeit:{人格:'selbst* freiheit* bewußt* geist* individual* unendlich* vernunft* sittlich* absolut* göttlich* idee* begriff* kraft*',个性:'eigen* charakter* individuell* besonder* verschieden* originell*',人物:'geschicht* person* mensch* historisch* namen* einzeln* wirklich* bekannt*|eine #|einer #'},
 Princip:{原理:'philosoph* system* logisch* wissenschaft* method* erkennt* erklärung* allgemein* theorie* untersuch* geistig*',原则:'handeln* praktisch* sittlich* moral* verfahren* gesetz* forder* festhalt* befolg*|nach dem #',本原:'ursprung* schöpf* anfang* logos* welt* absolut* licht* gott* leben* urgrund*'},
 Wahrheit:{真理:'geist* gott* erkennen* wissen* offenbar* wirklich* absolut* idee* glaub* leben* ewig* frei*|die # und',事实:'wirklich* tatsach* thatsach* historisch* geschicht* bericht* behaupt* angabe* begeben*|in #|der # nach'},
 Vermittlung:{中介:'unmittel* gegensatz* aufheb* positiv* negativ* dialekt* princip* form* einheit* verhältni* gedanke* begriff*',调和:'streit* versöhn* fried* partei* widerstreit* ausgleich*'},
 Gleichniß:{比喻:'sag* rede* reden erzähl* deut* sinn* bild* lehre* himmelreich* jes* herr* jünger* evangelist* synopt* ausleg*|im #|dieses #|das # vom',相似:'ähnlich* gleichheit* ebenbild* gestalt*|nach seinem #|nach dem #'},
 Zeugniß:{见证:'zeug* bekenn* gott* johann* täufer* sohn* vater* herr* jes* christ* wahrheit* glaub*|# geben|# ablegen',证据:'quelle* historisch* geschicht* urkund* schrift* bericht* beweis* schriftsteller* dafür* ächt*'},
 Gottesreich:{上帝之国:'eingehen* kommen* himmel* erben* reich* neu* bürger* jünger*|in das #|im #',上帝的统治:'herrschaft* regier* herrsch* macht* unterwerf*'},
 Parabel:{寓言:'fabel* thier* tier* dichter* dichtung*',比喻:'jes* evangel* synopt* ausleg* gleichni* deutung* jünger* himmelreich* sage* rede*'},
 Begriff:{概念:'denk* geist* allgemein* wesen* inhalt* form* idee* anschauung* bestimmung* gegensatz* philosophie*',理解:'fass* versteh* begreif*|kein # von|keinen # von|einen # von'},
 Subject:{主体:'object* objekt* geist* selbst* bewußt* freiheit*',主语:'satz* grammati* prädicat* verb*',主题:'thema* abhandlung* untersuchung* vortrag*'},
 Wesen:{本质:'erscheinung* begriff* inner* wahr* natur* grund*',存在者:'lebendig* vernünftig* persönlich* geschöpf*|ein #|höchste #'},
 Urtheil:{判断:'vernunft* logisch* prädicat* schluß* denk*',判决:'gericht* richter* strafe* verurtheil*'},
 Bund:{盟约:'mos* gott* israel* abraham* testament*|alten #|neuen #',联盟:'staat* partei* krieg* völker*'},
 Geist:{精神:'vernunft* absolut* geistig* philosophie* natur* freiheit* bewußt* buchstab* zeit* denk*',心灵:'inner* menschlich* gemüth* empfind* seele*',圣灵:'heilig* taufe* wasser* gott* vater* herab* ausgieß* wiedergeb* paraklet*|der heilige #|den heiligen #|# gottes|wasser und #'},
 Wort:{词:'sprache* griech* bedeutung* übersetz* deutsch* ausdruck*',话语:'sagen* sprechen* hören* rede* antwort* glauben* herr*',道:'fleisch* logos* schöpf* anfang*|das # ward|anfang war das #'},
 Schrift:{书写:'handschrift* buchstabe* druck* leserlich* linie*',著作:'verfasser* schriftsteller* buch* erschienen autor* abhandlung*',圣经:'heilig* erfüll* prophet* mos* apost* gott*|die # sagt|in der # geschrieben'},
 Reich:{王国:'kaiser* römisch* könig* staat*',国度:'himmel* gott* messia*|# gottes'},
 Zeichen:{符号:'sprache* bedeutung* buchstab* schrift* begriff*',神迹:'wunder* jes* herr* gott* wein*|# und wunder',征兆:'zeit* ende* zukunft* vorzeichen*'},
 Leben:{生命:'ewig* tod* aufersteh* geist* fleisch* gott* welt*|das ewige #',生平:'biograph* geschichte* darstell*|# jesu|# des herrn',生活:'alltäglich* praktisch* gesellig* wirthschaft* menschlich* bürgerlich*'},
 Welt:{世界:'schöpf* natur* geist* licht* ganz*|in die #|der #',世人:'glaub* hassen* erkennen* lieb*|die # haßt'},
 Sinn:{意义:'wort* versteh* rede* buchstäblich* wörtlich* bildlich* ausleg*|in diesem #',感官:'körper* sehen* hören* leib* äußer*',意向:'absicht* zweck* streben* willen*'},
 Rede:{话语:'wort* sagen* antwort* hören* ausspruch*',讲论:'jünger* jes* berg* lang* abschnitt* halten* evangelist*|diese #|die # über',论及:'|die # von|von der #|davon die #|die # ist'},
 Grund:{根据:'beweis* satz* vernunft* logisch* zureichend*',理由:'warum* deswegen* darum* weil|aus dem #|aus diesem #',根基:'bau* boden* stein* legen*|auf den #'}
};
function interpret(m,t,pos,len,s,lemma){
 const choices=m.choices,only=choices[0];
 if(choices.length!==1||only.kind!=='术语'||only.conditional||!Object.hasOwn(germanSenses,lemma))return;
 const rules=germanSenses[lemma],options=Object.keys(rules);
 if(only.zh!==options[0])return;
 const nearby=[],seen=new Map();
 for(const dir of [-1,1]){
  const offset=dir<0?pos:pos+len-1;
  for(let n=1;n<=10;n++){
   const w=t[offset+n*dir];if(!w?.v)break;
   const prev=t[offset+(n-1)*dir];
   if(/[;!?。；]|[〔⟦]/.test(s.text.slice(Math.min(prev.end,w.end),Math.max(prev.start,w.start))))break;
   nearby.push({...w,n,relative:n*dir,raw:s.text.slice(w.start,w.end)});seen.set(n*dir,w)
  }
 }
 const rank=options.map(zh=>{
  const [stems,...phrases]=rules[zh].split('|'),roots=stems.split(' ').filter(Boolean);
  const hits=[],used=new Set();let score=0;
  for(const q of phrases){
   const ws=q.split(' '),mid=ws.indexOf('#');
   if(mid<0||!ws.every((v,i)=>i===mid||seen.get(i-mid)?.v===v))continue;
   const start=mid?seen.get(-mid).start:m.start,end=mid+1<ws.length?seen.get(ws.length-1-mid).end:m.end;
   hits.push({start,end,clue:s.text.slice(start,end),pattern:true});score+=11
  }
  for(const w of nearby){
   const root=roots.find(k=>k.endsWith('*')?w.v.startsWith(k.slice(0,-1)):k===w.v);
   if(!root||used.has(root))continue;
   used.add(root);score+=w.n<=2?5:w.n<=5?3:2;
   hits.push({start:w.start,end:w.end,clue:w.raw})
  }
  return {zh,score,hits}
 }).sort((a,b)=>b.score-a.score);
 const top=rank[0],strong=top.score>=3&&top.score-rank[1].score>=2;
 const temporal=lemma==='Schluß'&&top.zh==='结尾'&&nearby.some(x=>x.relative>0&&x.n<=5&&/^(jahr(hundert|zehnt)?|monat|woche|tag)(e|s|es|en)?$/.test(x.v));
 const zh=strong?top.zh:'';
 m.semantic={lemma,base:only.zh,zh,options,...(temporal&&zh?{render:'年代或时段用「末」「末尾」'}:{}),signals:rank.filter(x=>x.score),decision:!strong?(top.score?'线索相近':'缺少线索'):top.hits.some(x=>x.pattern)?'固定搭配':'近邻词支持'};
 if(!strong){
  if(!m.local&&rank[1].score){m.pick=null;m.status='义项待辨'}
  return
 }
 if(m.local&&m.local!==zh){m.pick=null;m.status='与本书术语冲突';return}
 if(zh!==only.zh&&rank[1].score&&!top.hits.some(x=>x.pattern)){
  m.semantic.check=true;m.status='义项待辨';m.pick=null;return
 }
 m.status='语境选义';
 // 词典只为词头和译名提供出处。解释依据留在此处的原文，不把编拟译法冒充辞书引文。
 m.pick={...only,zh,variants:[],accepted:zh===only.zh?only.accepted:[],sense:'语境建议 · '+(m.semantic.render||m.semantic.decision),hits:top.hits.map(x=>x.clue)}
}

// 作者条件下的近邻分类。特征和弱标签来自已启用的其他著作，绝不使用目标译稿或已采纳次数。
// 先标出有鉴别力的构式。仅作为检索与给外卷例句分组的线索，单独命中不能改变本书建议。
const frames={
 Verstand:[
  ['人的理解能力','理解力',/^(gr[äe]nz|unverstand|unverständ|schwach|kurz|beschr[äa]nkt|endlich|verl[oie]|beraub|nikod|pharisä|sinnlos|menschlich|einfältig|gering|thorheit|narrheit)/],
  ['逻辑范畴','知性',/^(vernunft|dialekt|abstract|abstrakt|begriff|urtheil|wesen|reflexion)/],
  ['词语解释','意义',/^(wörtlich|buchstäblich|eigentlich|bildlich|übertragen)/]],
 Erscheinung:[
  ['显现与见证','显现',/^(wunderbar|übernatür|erscheinend|aufersteh|auferstand|sichtbar|eng[ae]l|vision|herrlich|offenbar|herabkomm|erleucht|erlöser|leucht)/],
  ['历史出场','登场',/^(auftret|auftrat|wirksamkeit|thätigkeit|öffentlich|bühne)/],
  ['现象与本质','现象',/^(begriff|wesen|schein|allgemein|einzeln|empirisch)/]],
 Vorstellung:[
  ['群体信念','观念',/^(jüd|volk|gemeinde|tradition|überliefer|messia|nachkomm|glaub|prophet|relig|dogm|apostol|david|israel|herrsch|alttestament|verbreitet)/],
  ['认知形式','表象',/^(sinnlich|wahrnehm|verstand|anschau|denk|begriff|bewußt|abstract)/]],
 Anschauung:[
  ['群体的看法','见解',/^(gemeinde|ansicht|auffassung|jüd|christlich|apostol|volk|später|früher|spätest|zeitalter|relig|herrsch|tradition|evangelist|verhältni|lehrartikel|dogm)/],
  ['感知与反思','直观',/^(sinnlich|unmittelbar|reflexion|denken|begriff|vernunft|wahrnehm)/]],
 Kritik:[
  ['考察经文与史料','考辨',/^(handschrift|bericht|evangel|quelle|text|notiz|urkunde|urtext|lesart|bemerkung|zeuge|abschnitt|erzähl|verfasser|schriftsteller|synopt|nachricht|angabe)/],
  ['哲学批判','批判',/^(vernunft|system|philosoph|geist|dialekt|dogm|selbstbewu)/]],
 Parabel:[['叙说比喻','比喻',/^(lehr|gleichni|synopt|erzähl|jünger|red[e]|vortr|vorgetrag|sag|gesagt|evangel|spruch|sprechen|hörer|deut|ausleg|jes|markus|lukas|matthä)/],
  ['动物故事','寓言',/^(thier|tier|fabel|fuchs|wolf|rabe)/]],
 Glaube:[['相信所说的话','相信',/^(red[en]|spruch|aussage|zeugni|gesagt|wort|erzähl|bericht|überzeug|bringen|gebracht)/],
  ['相信与怀疑','信心',/^(zweifel|stark|schwach|heilung|wunder|vertrau|rett)/],
  ['宗教信仰','信仰',/^(christ|lehre|gemeinde|kirch|relig|dogm)/]],
 Princip:[['世界的根源','本原',/^(schöpf|göttlich|gott|ursprung|logos|anfang|welt|licht|finstern)/]],
 Persönlichkeit:[['人的特性','个性',/^(individuell|charakter|eigenheit|besonderheit|original|eigenthümlich)/],
  ['作为人格','人格',/^(selbst|bewußt|freiheit|unendlich|geistig|absolut|sittlich)/]],
 Dasein:[['具体存在','存在',/^(gemeinde|volk|kirche|mensch|geschicht|leib|welt|leben)/],
  ['逻辑范畴','定在',/^(unmittelbar|bestimmtheit|abstract|logisch|wesen|endlich|dialekt|begriff)/]]
};
const identity=s=>s.trim().replace(/\s+/gu,' ').normalize('NFC').toLowerCase();
const stem=v=>v.length>=6?v.replace(/(en|es|em|er|e|s)$/u,''):v;
function context(t,i,lemma){
 const keys=new Map(),cues=new Map(),near=[],scope=[];
 const add=(k,w,word)=>{if(!keys.has(k)||keys.get(k).weight<w)keys.set(k,{weight:w,word})};
 for(const dir of [-1,1])for(let n=1;n<=10;n++){
  const x=t[i+n*dir];if(!x?.v)break;
  const v=x.v,side=n*dir;
  // 并列分句另起一个主语，阻止把下一句谓词当作前一名词的支配词。
  if(/^(und|aber|sondern|oder)$/.test(v)&&/^(ein|eine|die|der|das|er|sie|wir|ich|ihr|man)$/.test(t[i+side+1]?.v))break;
  scope.push(i+side);
  if(n<=4)near.push([side,v]);
  if(n<=2)add(side+'|'+v,n===1?1.7:1,v);
  if(v.length>=4&&!filler.has(v)&&!banal.has(v)&&!/^(jene[nrms]?|solche[rnms]?|dazu|dabei|daran|darum|dort|dagegen|folglich|nunmehr)$/.test(v))add('w|'+stem(v),n<=3?3:n<=6?2:1,v);
  if(n<=6)for(const [name,zh,re]of frames[lemma]||[])if(re.test(v)){
   if(!cues.has(zh))cues.set(zh,[]);
   cues.get(zh).push(v);add('c|'+name,n<=3?6:4,name+'（'+v+'）')
  }
 }
 // 保留包括术语在内的五词指纹。排除近乎逐字转引，不用后作同一句自证。
 const sig=near.sort(([a],[b])=>a-b).map(([j,v])=>[j,v]);
 const words=[...sig.filter(([j])=>j<0).map(([,v])=>v),'#',...sig.filter(([j])=>j>0).map(([,v])=>v)];
 const grams=words.length<5?[words.join(' ')]:words.slice(4).map((_,j)=>words.slice(j,j+5).join(' '));
 return {keys,cues,grams,start:t[Math.min(i,...scope)].start,end:t[Math.max(i,...scope)].end}
}
// 归属按原段内半开字符区间记录。前段只提供未闭合引号和邻接主语，不写进译稿。
function lead(p,u,previous){
 const pos=p.units.indexOf(u);
 if(pos<0||!['正文','续注'].includes(u.kind)||u.stale)return [];
 const rows=[];
 const take=v=>{
  if(!v.text||v.stale)return false;
  if(u.kind==='正文'?v.kind!=='正文':!u.parent||!(v.id===u.parent||v.kind==='续注'&&v.parent===u.parent))return false;
  rows.unshift({id:v.id,text:v.text});return v.id!==u.parent
 };
 for(let j=pos-1;j>=0&&rows.length<6;j--)if(!take(p.units[j]))return rows;
 if(!previous||previous.file!==p.file||previous.n+1!==p.n||rows.length>=6)return rows;
 const prior=previous.units;
 if(u.kind==='正文'){
  const v=prior.findLast(q=>q.kind==='正文');
  // 正文只接相邻页未完句。页码跳跃、段落完结和空白页都断开。
  if(!v||!v.text||/[.?!][”»“"')]*\s*$/u.test(v.text)||!/^\s*\p{Ll}/u.test(rows[0]?.text||u.text))return rows;
  take(v)
 }else if(u.parent){
  const list=prior.filter(q=>q.id===u.parent||q.kind==='续注'&&q.parent===u.parent);
  for(const v of list.reverse())if(rows.length>=6||!take(v))break
 }
 return rows
}
const voicesLabel={A:'作者论述',Q:'引录',R:'转述或代拟',C:'作者批评',U:'归属待辨'};
const voiceReading=t=>t.replace(empty,m=>' '.repeat(m.length)).replaceAll('ſ','s');
function quotations(text){
 const pairs={'„':'“','‚':'‘','»':'«','«':'»','“':'”','"':'"'};
 const list=[];let end='',at=0;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(end){
   if(c===end||end==='“'&&c==='”'){list.push({start:at,end:i+1});end=''}
   else if(c==='„'&&end==='“'){list.push({start:at,end:i,open:true});at=i}
  }else if(pairs[c]){end=pairs[c];at=i}
 }
 if(end)list.push({start:at,end:text.length,open:true});
 return list
}
const says=/\b(?:sagt[e]?|schreibt|fragt[e]?|fragt[e]?\s+er|meint[e]?|bemerkt|lehrt[e]?|ausruft|ausrufen|ruft|behauptet|versichert|verräth|erklärt|erwiedert|antwortet[e]?|fordert|gesteht|berichtet|erzählt|versteht|folgert|glaubt|bezeichnet|theilt|spricht|läßt|will|äußert|hinzufügt|einwendet|annimmt)\b/giu;
const act=t=>[...t.matchAll(says)];
const subjunctive=/(?:^|\s)(?:sey(?:en)?|sei(?:en)?|habe|hätten?|werde|wolle|würde|könne|solle|müsse|meine|fasse|verhalte|fühle|hielte|halte)(?=\s|[,.!?;:]|$)/iu;
const role=/^(?:Evangelist(?:en)?|Verfasser|Schriftsteller|Apologet(?:en)?|Ausleger|Herrn?|Erzähler|Kritiker|Kommentator|Exeget|Lehrer)$/u;
function namesIn(idx,s,t){
 const out=[];
 for(const m of t.matchAll(/\p{Lu}[\p{L}\p{M}]{2,40}/gu)){
  const word=m[0],pos=m.index;
  const known=(idx?.names.get(key(word))||[]).find(v=>v.words.length===1&&v.d.r.kind==='人物'&&!skip(v.d,s));
  // 称谓只按原文记录。不能因写着“主”就猜某一人名。
  const name=known?.d.r.text||word;
  const cited=/^\s*\([^()]{0,58}(?:\d|[IVX]+)[^()]{0,36}\)\s*(?:will|sagt|meint|lehrt|schreibt)/u.test(t.slice(pos+word.length,pos+word.length+120));
  const director=/(?:^|\s)(?:sagt|fragt|schreibt|meint|bemerkt|behauptet|kennt)\s+$/iu.test(t.slice(Math.max(0,pos-28),pos));
  if(!known&&!role.test(word)&&!cited&&!director)continue;
  out.push({name,word,start:pos,end:pos+word.length})
 }
 return out
}
function namedSpeech(text,all,start,end){
 const s=text.slice(start,end),hits=[];
 for(const m of act(s)){
  const i=start+m.index,j=i+m[0].length;
  for(const n of all){
   if(n.start<start||n.end>end||n.start>j+31||n.end<i-120)continue;
   const back=n.end<=i,gap=(back?text.slice(n.end,i):text.slice(j,n.start)).replace(/\([^()]*\d[^()]*\)/gu,'');
   if(gap.length>42)continue;
   if(/[,;:!?„“”]|[.]\s|(?:^|\s)(?:nach|von|an|in|der|einen|über|mit|dem|den|für|und|er|sie|wie|wir|des|sich|um|zu)\s/iu.test(gap.trim()+' ')&&gap.trim()!=='der')continue;
   if(!back&&/^(Herrn|Evangelisten|Apologeten)$/.test(n.word))continue;
   if(back&&/(?:von|nach|des|den|dem|mit|über|für|gegen|an)\s+$/iu.test(text.slice(Math.max(start,n.start-10),n.start)))continue;
   if(!back&&gap.trim()&&gap.trim()!=='der'&&!/^(?:selbst|auch|nun|aber|noch|hier|dagegen)$/iu.test(gap.trim()))continue;
   hits.push({name:n.name,at:Math.min(n.start,i),end:Math.max(j,n.end),gap:gap.length,word:m[0]})
  }
 }
 return hits.sort((a,b)=>a.gap-b.gap||a.at-b.at)
}
function quoteSource(q,t,names,base,extra){
 const from=Math.max(0,q.start-194),upto=Math.min(t.length,q.end+83);
 const before=t.slice(from,q.start),inside=t.slice(q.start,q.end);
 const last=Math.max(before.lastIndexOf('“'),before.lastIndexOf('”'),before.lastIndexOf('?'),before.lastIndexOf('!'));
 const left=from+last+1;
 const insideActs=namedSpeech(t,names,q.start,q.end).filter(v=>/,\s*$/.test(t.slice(Math.max(0,v.at-5),v.at))&&/^(?:sagt|fragt|meint|schreibt|bemerkt|ruft)/i.test(v.word));
 const post=namedSpeech(t,names,q.end,upto).filter(v=>v.at-q.end<32&&/^[\s,.;:—]*(?:so\s+(?:muß\s+)?(?:selbst\s+)?|wie\s+)?$/iu.test(t.slice(q.end,v.at))&&/^(?:sagt|schreibt|fragt|meint|bemerkt|ruft|ausruf)/i.test(v.word));
 const prior=namedSpeech(t,names,left,q.start).filter(v=>!/[.!?]\s+\p{Lu}/u.test(t.slice(v.end,q.start).replace(/\b(?:Comm|S|V|p|d|h)\./g,' '))).sort((a,b)=>b.end-a.end);
 const cites=extra.filter(x=>x.series==='注释'&&x.n>=8&&x.start<q.end-base&&x.end>q.start-base&&Math.min(q.end-base,x.end)-Math.max(q.start-base,x.start)>=Math.min(32,(x.end-x.start)*.7));
 // 后置的“某某说”和引文内部的说话提示优先于相邻人名。
 let who=insideActs[0]||post[0]||prior[0],kind=insideActs.length?'引文内提示':post.length?'后置署名':'引前提示';
 if(!who&&/(?:fragt|sagt|meint)\s+er(?:\s+weiter)?\s*:\s*$/i.test(before)){
  const older=namedSpeech(t,names,Math.max(0,q.start-580),q.start).filter(v=>!/^(Herr|Jesus|Nikodemus)$/.test(v.name));
  who=older.at(-1);kind='前段提示与代词'
 }
 // 引文前只出现书目时，查找明确的署名，避免将引文里的对象当成说话者。
 if(!who&&/[\d)]\s*[.);,]*\s*$/u.test(before)){
  const ref=names.filter(n=>n.start>=left&&n.end<=q.start&&!role.test(n.word)&&/^[\s(,;.\dIVX)]*$/u.test(t.slice(n.end,q.start).replace(/(?:Comm|p|S)\./g,''))).at(-1);
  if(ref){who={name:ref.name,at:ref.start,end:ref.end};kind='引前署名'}
 }
 if(!who&&/(?:Comm|S|p)\.\s*\d+/iu.test(before)&&/(?:verräth|behauptet|bemerkt|berichtet|meint|erklärt|schreibt|sagt)/iu.test(before)){
  const namesHere=names.filter(n=>n.start>=left&&n.end<=q.start&&!role.test(n.word)&&
    /(?:kennt|sagt|meint|schreibt|bemerkt|erklärt)\s*$/iu.test(t.slice(Math.max(0,n.start-27),n.start)));
  if(namesHere.length===1){const n=namesHere[0];who={name:n.name,at:n.start,end:n.end};kind='引前书目和主语'}
 }
 if(!who&&/^(?:\s|,)*(?:aber|und|oder|sondern|noch)(?:\s|\p{Ll}){0,14}$/u.test(before.slice(last+1))&&last>=0){
  const named=namedSpeech(t,names,Math.max(0,q.start-225),q.start).filter(z=>z.end<=from+last);
  if(named.length===1){who=named[0];kind='相连引词的共同署名'}
 }
 const evidence=[];
 if(who)evidence.push({kind,start:who.at-base,end:who.end-base,text:t.slice(who.at,who.end)});
 const byBook=unique(cites.map(x=>x.author.split(' · ')[0]));
 const same=(a,b)=>key(a).split(' ').includes(key(b))||key(b).split(' ').includes(key(a));
 let speaker=who?.name||'',clash=false;
 if(byBook.length){
  for(const v of cites.slice(0,2))evidence.push({kind:'注释书平行段',text:v.author,ref:v.ref});
  clash=byBook.length>1||!!(speaker&&!same(byBook[0],speaker));
  if(!clash)speaker=byBook[0]
 }
 return {speaker:clash?'':speaker,evidence,clash,incise:insideActs,short:tokenize(inside).filter(z=>z.v).length<=2}
}
// 观察反驳在句中的作用。反讽必须同时有语气信号和可指认的语境，不凭问号或单个否定推断。
function rhetoric(local,left,right){
 const u=strip(local).replace(/\s+/g,' '),prior=strip(left).replace(/\s+/g,' '),next=strip(right).replace(/\s+/g,' ');
 const hits=[],tone=[];
 const collect=(re,arr=hits)=>{const m=u.match(re);if(m)arr.push(m[0].trim())};
 collect(/(?:unrichtig|unverständlich|unbegreiflich|unhaltbar|unvereinbar|unbestimmt|unauflöslich|unberechtigt|widersinnig|vermeintlich|sinnlos|schwerlich|unmöglichkeit|unwahrscheinlich|absurd|störend|widerspricht|widerspräche|aufhebt|durchkreuzen|verschwendet|erschwert|verfehlt|überflüssig|zwecklos|falsch|keinesweg|verworren|willkührlich|verkehrt|unstatthaft)\w*/iu);
 collect(/(?:\bNein,|aber hinweg|wie kann|wie hätte|nicht einmal|keine Rede|nicht etwa|ja doch|dürfen wir nicht|vielmehr nicht|nicht mehr zu|keinen Sinn|wie sollte|nicht zuschreiben|nicht annehmen|nicht vielmehr|aus der \p{L}+ heraus|schreienden Widerspruch|(?:Unsinn|Widerspruch) (?:mit|gegen)|Anstoß nehmen|in Wahrheit nicht)/iu);
 collect(/\b(?:müßt\w*|müsst\w*|hätt\w*|hätte|sollt\w*)\b(?=.{0,220}(?:vielmehr|müssen|doch|wenigstens|sagen|gesagt|bemerkl|nicht aber|müßt|dürfen))/iu);
 collect(/\b(?:nicht|kein\p{L}*)\b(?=.{0,58}(?:vielmehr|sondern|dürfen|aber doch))/iu);
 const question=/[?]/.test(u)||!/[.!?;]\s*$/.test(u)&&/^[^.!?;]{0,96}\?/.test(next);
 if(question){
  collect(/(?:soll(?:en|te)?|darf|kann|konnte|dürfen|wie|wer|was|denn|muß|sollten|wozu|warum|hätte|wäre|müßte|könnte|möchte|erst dann|Frevel)\b/iu);
  if(/(?:soll(?:en|te)?|will|kann)[^.!?;]{0,150}$/iu.test(prior)&&/^\s*\p{Ll}/u.test(u))hits.push('承接问句')
 }
 const discourse=/\b(?:doch|nur|wohl|ja|etwa|eigentlich|denn|selbst|einmal|nicht|eben|überhaupt|wieder|gar|also|natürlich|vielmehr|viel|erst)\b/iu;
 if(/(?:widerspruch|Verlegenheit|Apologet|Unrichtigkeit|schwerlich|unverständlich|Anstoß|vermeintlich|Vorwurf|Einwand|Ausleger|Erwiderung|unmöglich|Fehler|Einwurf|nicht mehr zu|schwankend)/iu.test(prior.slice(-300))&&
    /^(?:\s|,|—)*(?:Aber|Doch|In diese|Wenn|Allein|Da |Fassen|Dann|Denn|Dagegen|So |Nur |Dieß|Dies|Es |Er |Wir |Das |Indessen|Darin|[A-ZÄÖÜ]\p{Ll}+en\s+\p{Ll}+t\b)/u.test(u)&&discourse.test(u))hits.push('承接前文异议');
 if(/(?:Widerspruch|Finster|Erscheinung|Forderung|Bedingung)/iu.test(u)&&/Vermittlung|Unmittelbarkeit|Geist der|Begriff|Princip|Bewußtseyn/iu.test(u)
    &&!/(?:falsch|Apolog|Unsinn|unhaltbar|unrichtig|\?)/iu.test(u)&&hits.length===1&&hits[0]==='承接前文异议')hits.length=0;
 collect(/(?:hinter dem Rücken|viel gründlicher|an Billigkeit übertreffen|auserwählter Schützling|unter [\p{L}]+s Zucht|viel gelehriger|wieder überraschen|literärischen Putz|so gut, wie|kinderleicht|wie billig|wohl gar|recht artig|so ganz einfach)/iu,tone);
 if(discourse.test(u)||question)collect(/(?:[Aa]m (?:aller)?leichtesten|Mühe abnimmt|Mühe erspart|sich leicht machen|natürlich|schon deshalb|gläubige\w* (?:Apologet|Ausleger)|Casuistik|casuistisch\w*|versteiner\w*|Zauber|im Blauen|lehrreich|großartig|getreu\w*|gütige\w*|auf einmal|so vortrefflich)/iu,tone);
 if(/(?:dann|also|hätte|müßte|so|vielmehr|sollten|hinter)\b/iu.test(u))collect(/(?:richtiger|sehr falsch|viel besser|übertreffen|gründlicher|gelehriger|überraschen)/iu,tone);
 if(!tone.length&&/\b(?:also|doch|denn|wohl)\b/iu.test(u)&&/(?:nicht einmal|ebenbürtig|gar nicht|Sollen denn)/iu.test(u))tone.push('语气词与反向评价');
 const ironicFrame=/(?:casuistisch|Casuistik|[Aa]pologet|viel gründlicher|so gut, wie|nicht einmal|sehr falsch|richtiger|wohl gar|hinter dem Rücken|an Billigkeit|Zauber|Schützling|Zucht|Glück|im Blauen|überraschen|im Ernste|großartig|so vortrefflich|[vV]ersteinern|vortrefflich|Mühe abnimmt|wohl am leichtesten)/iu;
 const marker=ironicFrame.test(u)||ironicFrame.test(prior.slice(-165))&&(question||/^\s*\p{Ll}/u.test(u));
 const irony=!!(tone.length&&(marker||question&&discourse.test(u))||question&&marker&&/^\s*\p{Ll}/u.test(u));
 if(irony&&!tone.length)tone.push('承接带反语信号的问句');
 return {crit:!!(hits.length||irony),tone:irony,hits:unique([...hits,...tone]).slice(0,4)}
}
function voices(idx,s,extra=[]){
 const prefix=(s.lead||[]).map(x=>x.text+'\n').join(''),base=prefix.length,raw=prefix+s.text,t=voiceReading(raw),names=namesIn(idx,s,t);
 const all=quotations(t),spans=[],author=s.title?.match(/^(.{1,120}?)\s+·\s+\S/u)?.[1]||'';
 const emit=(start,end,type,details={})=>{
  start=Math.max(start,base);
  while(start<end&&/\s/u.test(raw[start]))start++;
  while(end>start&&/\s/u.test(raw[end-1]))end--;
  if(end<=start||!/\p{L}/u.test(raw.slice(start,end)))return;
  const {speaker,evidence=[],...other}=details;
  const refs=evidence.map(z=>{
   if(!(z.start<0))return z;
   let i=base+z.start;
   for(const row of s.lead||[]){
    if(i<row.text.length)return {...z,uid:row.id,start:i,end:Math.min(i+z.text.length,row.text.length)};
    i-=row.text.length+1
   }
   return {kind:z.kind,text:z.text}
  });
  spans.push({start:start-base,end:end-base,type,label:voicesLabel[type],speaker:speaker||(['A','C'].includes(type)?author:''),evidence:refs,...other})
 };
 function prose(start,end){
  if(end<=start)return;
  const part=t.slice(start,end),breaks=[start];
  for(const m of part.matchAll(/[?!;]+|\.(?=\s|$)|(?=,\s+(?:aber|sondern|doch|wie\s+\p{Lu}\p{L}+\s+meint)\b)|:(?=\s)/gu)){
   const x=start+m.index+m[0].length;
   if(m[0]==='.'&&/(?:\b(?:Comm|Cap|Kap|Abth|Abschn|Jh|vgl|z|B|s|h|u|p|S|V|C|d|e|i|v|Nikod)|\d+)\.$/u.test(t.slice(start,x)))continue;
   breaks.push(x)
  }
  // 代拟原话可在没有引号时出现。冒号后的称呼和主句评语分开。
  for(const x of part.matchAll(/:\s*(?:Du|Ihr|Ich|Wir)\b[^.!?;:]{2,136}?,(?=\s+(?:kennt|sagt|antwortet|meint|schreibt|behauptet|erklärt)\s+\p{Lu})/gu))breaks.push(start+x.index+x[0].length);
  for(const x of part.matchAll(/\s+[—–]\s+(?=(?:aber|doch|allein)\s)/giu))breaks.push(start+x.index);
  breaks.push(end);breaks.sort((a,b)=>a-b);
  for(let j=1;j<breaks.length;j++){
   const a=breaks[j-1],b=breaks[j],local=t.slice(a,b),u=strip(local).replace(/\s+/g,' ').trim();
   if(!u||!/\p{L}/u.test(u))continue;
   const prior=t.slice(Math.max(0,a-148),a).replace(/\s+/gu,' '),prev=spans.at(-1);
   const bibliography=/^[\s(*†\d.)]*?(?:Comm\.|Commentar\b|S\.\s*\d|Hora\b|V\.\s*\d|vgl\.)/iu.test(u)&&u.length<85;
   if(bibliography){emit(a,b,'U',{clues:['注号或书目']});continue}
   const q=rhetoric(u,t.slice(Math.max(0,a-310),a),t.slice(b,b+140)),persons=namedSpeech(t,names,a,b);
   const cue=persons[0],reported=act(u),last=reported.at(-1);
   const subj=subjunctive.test(u);
   const attribution=/\b(?:wie|nach|laut|bei)\s+\p{Lu}\p{L}{2,}/u.test(u)&&names.some(v=>v.start>=a&&v.end<=b&&!role.test(v.word));
   const lead=/:\s*$/u.test(prior)&&/(?:sagt|antwortet|sagen müssen|sagen sollen|behauptet|erklärt|ruft|meint|zu hören|sagen dürfen)[^.!?]{0,45}:\s*$/iu.test(prior);
   const indirect=last&&subj&&!/^(?:wir|ich)\b/iu.test(u)&&!/\b(?:wir|ich)\s+(?:sagen|meinen|glauben|fragen|wollen)\b/iu.test(u);
   const relative=!!(subj&&(/\b(?:daß|dass|weil|die|dessen|wie|wenn)\b/i.test(u)||/,\s*$/.test(prior))&&prev?.type==='R');
   const frames=/^(?:[^\p{L}]*\p{Lu}\p{L}+\s+(?:sagt|fragt|antwortet|bemerkt|erzählt|schreibt))\b/iu.test(u)&&!subj&&!/\b(?:daß|dass|ob)\b/iu.test(u);
   const reader=/\b(?:man|Jemand|Leser|wir|jeder|einer|Sie|er|ihm)\b[^.!?]{0,66}\b(?:glaubt|meint|weiß|versteht|sieht)\b/iu.test(u)&&!subj;
   const argument=/\b(?:der|die)\s+(?:Kritik|Auslegung|Apologetik)\b[^.!?]{0,32}\b(?:schließt|folgert|lehrt|behauptet|weiß|sieht)/iu.test(u);
   const continueSpeech=/[:,]\s*$/u.test(prior)&&subj&&/(?:\bsey\b|\bsei\b|lasse|verstehe|erklären|sagt|meint|angibt|will|erzählt)/iu.test(prior);
   const secondPerson=/\b(?:ihr|euch|dir|euer\w*)\b/iu.test(u)&&/\b(?:wollt|könnt|sollt|seyd|seid|werdet|wisset|habt)\b/iu.test(u);
   const r=!reader&&(!frames&&cue&&!/^(?:Herr|Evangelist|Verfasser)$/.test(cue.name)||attribution&&subj||indirect||lead||relative||continueSpeech||secondPerson||argument);
   let speaker=cue?.name||'';
   if(!speaker&&lead)speaker=namedSpeech(t,names,Math.max(0,a-90),a).at(-1)?.name||'';
   if(!speaker&&relative)speaker=prev.speaker;
   const evidence=cue?[{kind:'转述提示',start:cue.at-base,end:cue.end-base,text:t.slice(cue.at,cue.end)}]:[];
   const clues=unique([...(cue||lead||indirect?[cue?.word||last?.[0]||'冒号后代言']:[]),...(relative?['承接转述']:[]),...q.hits]);
   const critical=q.crit&&!(lead||secondPerson||continueSpeech&&!q.tone)&&(!r||q.tone||!cue&&!subj||/^(?:Nein|Aber|Doch)|\b(?:falsch|nicht einmal|Widerspruch|unbegreiflich)\b/iu.test(u));
   const type=critical?'C':r?'R':q.crit?'C':u.length<14&&!/^\p{Lu}/u.test(u)?'U':'A';
   const counterfactual=lead&&/(?:vielmehr|doch|richtiger)[^.!?]{0,48}sagen (?:sollen|müssen)/iu.test(prior);
   if(counterfactual)clues.push('虚拟式代拟对方措辞');
   if(secondPerson)clues.push('第二人称代言，发言人待核');
   if(argument)clues.push('转述一种解释');
   if(continueSpeech)clues.push('上句引出虚拟式');
   emit(a,b,type,{...(type==='R'&&speaker?{speaker}:{}),evidence,clues,irony:type==='C'&&q.tone||counterfactual})
  }
 }
 let p=base;
 for(const q of all){
  if(q.end<=base)continue;
  prose(p,q.start);
  const z=quoteSource(q,t,names,base,extra),info={speaker:z.speaker,evidence:z.evidence,short:z.short,conflict:z.clash,
    continued:q.start<base,open:!!q.open,clues:[z.short?'引词或强调':'引号界定']};
  if(z.short&&/(?:sogenannt|angeblich|in der [\p{L}]+ Sprache|wie .* sagen)/iu.test(t.slice(Math.max(0,q.start-80),q.start))&&/(?:!|aber|doch|nicht)/iu.test(t.slice(q.end,q.end+64))){
   info.irony=true;info.clues.push('借用他人措辞后立即转折，可能反讽')
  }
  let at=q.start;
  for(const m of z.incise){
   if(m.at<at)continue;
   emit(at,m.at,'Q',info);emit(m.at,m.end,'A',{clues:['引文中的署名插句']});at=m.end
  }
  emit(at,q.end,'Q',info);p=q.end
 }
 prose(p,t.length);
 return argumentFlow(s,spans)
}
// 只从原段与可追溯的上文找起点，不让上一条分类给下一条当作新证据。
function argumentFlow(s,spans){
 const lead=s.lead||[],rows=[...lead,{id:s.uid,text:s.text}],author=s.title?.split(/\s+·\s+/u)[0]||'';
 let raw='';
 const sources=rows.map(q=>{const a=raw.length;raw+=q.text+'\n';return {...q,a,b:a+q.text.length}});
 const base=sources.at(-1).a,read=voiceReading(raw),out=[];
 const compact=t=>strip(t).replace(/\s+/gu,' ').trim();
 const sentenceEnd=t=>/[.!?][”’“»«"')]*\s*$/u.test(t.replace(/\b(?:Comm|Cap|Kap|V|St|S|p|bzw|u|s|d|h)\.\s*$/iu,''));
 function parent(at,pattern){
  const end=at+base,left=Math.max(0,end-485),prior=read.slice(left,end);
  const matches=pattern?[...prior.matchAll(new RegExp(pattern.source,'giu'))]:[];
  const x=matches.length?left+matches.at(-1).index:end-1;
  const row=sources.filter(v=>v.a<x+1&&v.a<end&&raw.slice(v.a,Math.min(end,v.b)).trim()).at(-1);
  if(!row)return;
  const b=Math.min(row.b,end,matches.length?x+95:end),a=Math.max(row.a,matches.length?x:b-100);
  const part=raw.slice(a,b),full=part.trim(),text=(a>row.a&&!matches.length?full.replace(/^\p{L}+\s+/u,''):full).replace(/\s+\p{L}*$/u,q=>b<row.b&&/\p{L}/u.test(raw[b])?'':q),start=a-row.a+part.indexOf(text);
  if(text)return {uid:row.id,start,end:start+text.length,text}
 }
 const posed=/\b(?:müßt\p{L}*|müsst\p{L}*|sollt\p{L}*|hätt\p{L}*)\b[^.!?;]{0,100}?(?:(?:gesagt|erklärt|geantwortet|gerufen)\s+haben|(?:sagen|antworten|rufen|reden)\s+(?:sollen|müssen|können))/iu;
 const delegation=/(?:der\s+(Herr|Evangelist|Verfasser|Erzähler)|\b(Jesus|Christus))\s+[^.!?;]{0,90}(?:gesagt|sagen|erklärt|geantwortet|reden|eröffnet|anreden|ausrufen)/iu;
 const self=/\b(?:ich|mir|mich|mein\p{L}*|unser\p{L}*|wir)\b/iu;
 const address=/(?:\b(?:euer|eure|euren|euern|euch|ihr|wisset|seyd|seid|dir|du)\b)/iu;
 const warning=/\b(?:Einwand|Irrthum|Vorwurf|Vorwürfe|Widerspruch|Fehler|Verlegenheit|Ausleger|Apologet\p{L}*|Unmögliche\p{L}*|unrichtig|verwirr\p{L}*|verkehrt\p{L}*|erstaunlich|wunderlich|unhaltbar|unbegreiflich|widerlegen|absurd|falsch|keineswegs|kinderleicht\p{L}*|Unglaubens)\b/iu;
 const quoted=new Set(['Q','U']);
 // 先分开“他本该说”与后面作者替对方拟出的那句话。
 const chunks=[];
 for(const z of spans){
  const text=read.slice(base+z.start,base+z.end),m=text.match(posed);
  const reported=text.match(/\b(?:annehmen|versichern|erklären|behaupten|voraussetzen|meinen)\s*(?=,\s*da(?:ß|ss)\s+.{0,240}(?:habe|sey|sei|werde|müsse|wolle)(?!\p{L}))/isu);
  const frame=m||reported,pos=frame&&frame.index+frame[0].length,tail=frame&&text.slice(pos).match(/^\s*[:,]\s+(?=[\p{L}])/u);
  const resumption=text.match(/,\s+(?=(?:gilt|betrifft|erfüllt sich|trifft|beweist|zeigt)\s+(?:nun|auch|uns|sich|aber|dagegen|nur)\b)/iu);
  if(!quoted.has(z.type)&&resumption&&/\b(?:Verheißung|Lehre|Aussage|Behauptung|Worte?|Versprechen)\b/iu.test(text)&&/da(?:ß|ss)\s+/iu.test(text.slice(0,resumption.index))){
   const at=z.start+resumption.index;
   chunks.push({...z,end:at},{start:at,end:z.end,type:'A',speaker:author,label:voicesLabel.A,evidence:[],clues:['作者恢复评论'],irony:false});continue
  }
  if(!quoted.has(z.type)&&tail&&text.length-pos>tail[0].length+3){
   const at=z.start+pos+tail[0].length;
   chunks.push({...z,end:z.start+pos+tail[0].trimEnd().length},{start:at,end:z.end,type:'R',speaker:'',label:voicesLabel.R,evidence:[],clues:[],irony:!!z.irony})
  }else chunks.push(z)
 }
 for(const span of chunks){
  const z={...span,clues:[...span.clues],evidence:[...span.evidence]};
  const at=base+z.start,end=base+z.end,u=compact(read.slice(at,end));
  const past=read.slice(Math.max(0,at-570),at),prior=compact(past);
  const prev=out.at(-1),head=prior.split(/[.!?;](?:\s+|$)/u).at(-1)||'',same=!!prior&&!sentenceEnd(past);
  const recent=prior.slice(-330),bridge=same&&/^(?:[\s,—–]*\p{Ll}|(?:Aber|Denn|Sondern)\s)/u.test(u);
  const assign=(type,move,why,pattern,who='',irony=false)=>{
   const link=pattern&&!new RegExp(pattern.source,'iu').test(prior)&&!bridge&&!activeQuote?null:parent(z.start,pattern);
   z.type=type;z.label=voicesLabel[type];z.speaker=type==='C'||type==='A'?author:who;
   z.argument={move,why,...(link?{parent:link}:{})};
   if(why&&!z.clues.includes(why))z.clues.push(why);
   z.irony=!!(irony||span.irony)
  };
  if(quoted.has(z.type)||z.clues.includes('引文中的署名插句')){
   if(z.type==='Q'&&z.continued)z.argument={move:'引文续接',why:'上文引号延续至本段',parent:parent(z.start,/[„«»“]/u)};
   out.push(z);continue
  }
  const cue=compact(head+' '+u),speaker=cue.match(delegation),person=speaker?.[1]||speaker?.[2]||'';
  const dictated=posed.test(head)&&/[:,]\s*/.test(head.slice(head.search(posed)))&&(self.test(u)||address.test(u)||/^(?:daß|dass|also|deshalb|so)\b/iu.test(u));
  const indirect=/(?:eröffnet|versichert|behauptet|mitgetheilt|mitgeteilt|gesagt|angekündigt|erzählt|erklärt|geantwortet|berichtet|gemeint)\s+(?:habe|sey|sei)\b|\b(?:er|sie|man)\s+habe\s+(?:gesagt|versichert|behauptet|erklärt|berichtet|geantwortet)\b(?=\s*[,;:]\s*(?:er|sie|man|daß|dass)\b)/iu;
  const hypothetical=/(?:\b(?:habe|werde|sei|sey|wolle|könne|solle|müsse|dürfe|möge|lasse|komme|stehe|sage|halte|nehme|bleibe|scheine|liege|thue)\b|(?:\p{L}{3,}(?:iebe|reite|weise|trete|führe|nehme|gebe|finde|bringe))\b)/iu;
  const reported=indirect.test(u)&&/(?:\b(?:er|sie|man)\s+(?:werde|sey|sei|habe)|\bdaß\b|\bdass\b)/iu.test(u);
  const voiceChain=/(?:ihr|euch|seyd|wisset|euer)\b/iu.test(recent)&&/(?:wollt|werdet|könnt|seyd|sollt|wisset|euch)\b/iu.test(recent);
  const refutation=/^(?:[,—\s]*)(?:Nein|Aber|Vielmehr|Dagegen|Allein|Doch|Jedoch)\b/iu.test(u);
  const concession=/(?:^|\s)(?:als ob|als wenn|gleich als|wie wenn)\b/iu;
  const mock=concession.test(u)&&(/^(?:als ob|als wenn)/iu.test(u)&&warning.test(recent)||/(?:doch|ja|nur|gar|etwa)\b/iu.test(u)&&/\b(?:nicht vielmehr|völlig|gerade|höchst|wirklich)\b/iu.test(u));
  const hyperbole=/\b(?:Zauber\p{L}*|verstein\p{L}*|übermenschlich\p{L}*|Wunderwerk\p{L}*|in aller Welt|der ganzen Welt|ganz ander\p{L}* Art|himmelhoch|aller Zeiten)\b/iu;
  const absurd=hyperbole.test(u)&&/\b(?:mußte|musste|müßte|müsste|müssen|müßten|mu(?:ß|ss)|hätte|wohl|wäre|gewiß)\b/iu.test(u+' '+head.slice(-90));
  const feigned=/(?:\bnatürlich\b|\bfreilich\b|\bwie sich versteht\b|\bwohl\b)/iu.test(u)&&
   (/(?:der Mühe|Mühe werth|verlohn\p{L}*|belieben|gütigst|Gefälligkeit)/iu.test(u)&&/[!?]/.test(recent)||warning.test(u)&&/\b(?:mu(?:ß|ss)|soll|müßte|auch noch|gar|unfehlbar)(?!\p{L})/iu.test(u));
  const reductio=/\b(?:nicht|keineswegs)\b.{1,80}\bsondern\b.{0,60}\b(?:müßte|müsste|hätte|müßten|wäre)\b/iu.test(head.slice(-80)+' '+u)&&/(?:überrasch\p{L}*|erwidern|antworten|fragen|erlauben)/iu.test(recent);
  const echoed=/^[^.!?]{3,60}!$/u.test(u)&&/\b(?:jahr\p{L}*|tag\p{L}*|stunde\p{L}*|mal)\b/iu.test(u)&&hyperbole.test(recent);
  const polemic=/(?:\b(?:mangelhaft\p{L}*|vergeblich|Verwirrung|unbegreiflich|verwirren|widersinnig|widersprechend\p{L}*|gewaltsam\p{L}*|ohne Grund|kinderleicht\p{L}*|unstatthaft\p{L}*|zwecklos|verkehrt\p{L}*|Unrichtigkeit|Unmöglichkeit)\b|keine[rsnm]? (?:Grund|Recht)|nicht (?:anders|berechtigt|nöthig|weniger|möglich)|nicht einmal|das hieße)/iu.test(u);
  const doubt=/(?:\b(?:muß|sollte|dürfte|hätte|konnte|müßte|müßten|könnte)\b.{0,125}\b(?:nicht|doch|nothwendig|unmöglich|gar|selbst|denn)\b|\b(?:nicht|doch|warum)\b.{0,100}\b(?:nothwendig|widersprechend|unerklärlich|müßte|möglich)\b)/iu.test(u)&&(/[?]/u.test(u)||warning.test(recent)||/\b(?:das hieße|nicht einmal)\b/iu.test(u));
  const activeQuote=prev?.type==='Q'&&!prev.short;
  const headObjection=bridge&&/(?:hätte|wäre|müßte|müsste|sollte|dürfte)\b/iu.test(head)&&
   /(?:hätte|wäre|müßte|müsste|können|müssen)\b/iu.test(u)&&/(?:nicht|nur|aber|doch|vielleicht|kaum|unmöglich)\b/iu.test(cue);
  const demand=/(?:^|,\s+)(?:so\s+)?(?:wollen|verlangen|fordern|wünschen|erwarten)\s+(?:der|die|das)\s+(\p{Lu}[\p{L}-]+)\s*,\s+da(?:ß|ss)(?!\p{L})/iu.exec(u);
  const pledge=/\b(?:Verheißung|Verheissung|Versprechen|Versicherung|Zusicherung|Botschaft|Aussage|Behauptung|Lehre|Worte?)\s+(?:des|der)\s+(\p{Lu}[\p{L}-]+)\s*,\s+da(?:ß|ss)(?!\p{L})/u.exec(u);
  const document=/\b(?:wie|daß|dass)\s+(?:der|die|das)\s+(Prolog|Bericht|Evangelist|Verfasser|Schrift|Text|Erzählung|Quelle|Darstellung)\b.{0,162}\b(?:betrachtet|schildert|behauptet|bezeichnet|darstellt|lehrt|nennt|voraussetzt|hinstellt)\b/u.exec(u);
  const described=/\b(?:Bewußtse[yi]n|Bewusstsein|Überzeugung|Gedanken|Ansicht|Meinung|Auffassung|Vorstellung)\b.{0,78},\s*da(?:ß|ss)\s+\p{L}+/iu.test(cue)&&hypothetical.test(u);
  const offered=/\b(?:zurufen|sagen|fragen|antworten|sprechen|rufen|erwidern|reden|ausrufen)\s+(?:lassen\s+)?(?:kann|könnte|muß|sollte|dürfte|möchte|wollte|konnte)\s*:\s*$/iu.test(prior)&&/^(?:du|ihr|ich|wir|wer|was|wie)\b/iu.test(u);
  const dismiss=/\b(?:wenigstens|immerhin|wohl|freilich|gewiß|allerdings)\b.{0,80}\b(?:Ruhm|Ehre|Verdienst|Lob|Anerkennung)\b.{0,70}\b(?:nicht|kaum|weniger|nur)\b/iu.test(u);
  const paradox=/\b(?:wollten|sollten|sollen|müßten|dürften)\s+wir\b.{0,110}(?:Unglaubliche\w*\s+glauben|Unmögliche\w*\s+(?:glauben|annehmen)|Unverständliche\w*\s+verstehen)/iu.test(u);
  const contrary=/\b(?:vergebens|verschwendet|umsonst|verloren)\b.{0,135}\bwenn\b.{0,60}\b(?:immer noch|noch immer|wieder)\b/iu.test(u);
  if(offered){
   const who=prior.match(/\b(?:den|dem|der)\s+(Herrn?|Lehrer|Evangelisten?|Verfasser)\b[^.!?;]{0,85}:\s*$/u)?.[1]||'';
   assign('R','代拟发言','让某人这样说，冒号后转入直接称呼',/\b(?:sagen|zurufen|fragen|antworten|rufen|reden)\b/iu,who,/\?\s*$/u.test(u)&&/^Du\s*,/u.test(u)&&/\bnicht\b/iu.test(u))
  }else if((demand||pledge||document||described)&&!refutation&&!z.irony&&
           (z.type==='A'||z.type==='C'&&z.clues.every(k=>k==='承接前文异议'))){
   const who=demand?.[1]||pledge?.[1]||document?.[1]||'';
   assign('R','转述命题',demand?'请求内容由从句引出':pledge?'承诺或表述引出从句':document?'转述文献的叙述方式':'意识或意见内容使用虚拟式',described?/\b(?:Bewußtse[yi]n|Vorstellung|Meinung|Gedanken)\b/iu:/\b(?:Versicherung|Verheißung|wollen|fordern|Verfasser)\b/iu,who)
  }else if(activeQuote&&prev.speaker&&z.type==='A'&&/^(?:Indem|Wenn|Da|Weil)\s+er\b/iu.test(u)){
   assign('R','承接引文','署名引文后的代词，所指仍须核对',/[„«»“]/u,prev.speaker)
  }else if((dismiss||paradox||contrary)&&z.type!=='R'){
   assign('C','反讽待辨',dismiss?'先让给对方一项荣誉，随即限制评价':paradox?'假设性让步与自相抵触的措辞':'假设某一结果会使前文的努力全然落空',warning,'',true)
  }else if(dictated){
   assign('R','代拟发言','情态动词引出假想发言',posed,person)
  }else if(reported||indirect.test(head)&&bridge&&hypothetical.test(u)){
   assign('R','间接引述','转述动词与虚拟式呼应',indirect,person||z.type==='R'&&z.speaker||'')
  }else if(!refutation&&voiceChain&&address.test(u)&&!/^(?:der|die|das)\s/iu.test(u)&&!/\?\s*$/u.test(u)){
   assign('R','延续代言','第二人称与上文连续',/\b(?:ihr|euch|wisset|seyd|wollt)\b/iu,prev?.type==='R'?prev.speaker:'')
  }else if(!refutation&&z.type==='A'&&(!prior||/^\p{Ll}/u.test(u))&&hypothetical.test(u)&&/,\s*(?:weil|daß|dass|indem|er\s+werde)\b/iu.test(u)&&
    (bridge&&/(?:behauptet|erklärt|sagt|glaubt|meint|sey|sei|habe)\b/iu.test(head)||!prior&&/\p{L}{3,}(?:iebe|nehme|gebe|stehe|trete|lasse|komme)\b/iu.test(u))){
   assign('R','疑似间接引述','从句及虚拟式提示，主语须回查',/\b(?:sagt|meint|glaubt|behauptet|erklärt)\b/iu)
  }else if(mock||absurd||feigned||reductio||echoed||bridge&&concession.test(head)&&warning.test(recent)){
   const why=mock||bridge&&concession.test(head)?'佯作认同后反驳':absurd?'假设与夸张并置':echoed?'夸张后重复感叹':reductio?'顺着对方的说法反推':'貌似赞同与质疑并置';
   assign('C','反讽待辨',why,warning,'',true)
   }else if(headObjection&&z.type==='A'){
   assign('C','假设的后果','未完的反事实条件句',/(?:hätte|wäre|sollte|müßte)/iu)
  }else if((polemic||doubt)&&!/^(?:Herr|Jesus)$/u.test(z.speaker)&&!(z.type==='R'&&z.speaker&&hypothetical.test(u)&&!z.irony)){
   assign('C','反驳或质疑',polemic?'明确的反对或贬义判断':'反问或假设的后果',warning,'',z.irony)
  }else if(z.type==='A'&&activeQuote&&refutation){
   assign('C','回应引文','引号闭合后转折',/[„«»“]/u)
  }else if(bridge&&z.type==='A'&&/^(?:[\p{Ll}—]|,)/u.test(u)&&/^(?:ich|wir)\s/iu.test(u)===false&&
    (/\b(?:Nein|keineswegs|nicht einmal|unmöglich|widerlegt|falsch|vergeblich|keinerlei|nicht etwa|Anstoß|müßten wir|nicht bloß deshalb)\b/iu.test(head)||/\b(?:aber|doch|vielmehr)\b/iu.test(u)&&warning.test(head))){
   assign('C','接续反驳','句法未完，承接上文批评',warning)
  }else if(z.type==='R'&&z.speaker===''&&prev?.type==='R'&&prev.speaker&&!refutation&&bridge&&hypothetical.test(u)){
   assign('R','承接转述','前段主语与虚拟式连续',says,prev.speaker,z.irony)
  }else if(prev&&['Q','R'].includes(prev.type)&&z.type==='C'){
   assign('C','回应他人','引述结束，转入作者判断',null,'',z.irony)
  }else if(z.type==='R'||z.type==='C'){
   z.argument={move:z.type==='R'?'转述或代拟':'批评或反问',why:z.clues.join('、')||'核对上下文'}
  }
  out.push(z)
 }
 return out
}
// 以下是检索入口，只有目标片段和同一作者其他卷的实词搭配都存在时才显示。
// 共现不等于思想主张。引文、转述和被驳观点不进入作者论述索引。
const clusters=[
 ['共同体与精神','gemeinde','geist','bewußt|bewusst','vermitt','unmittelbar','freiheit'],
 ['历史与叙事','geschicht','bericht','erzähl','darstell','schriftstell','evangelist','verfasser','überliefer'],
 ['批判与护教','kritik|kritisch','apolog','beweis','ausleg','erklär','voraussetz','widerspruch'],
 ['直接性与中介','unmittelbar','vermitt','einheit','gegensatz','widerspruch','aufheb|aufgehob','besonderheit','allgemein','totalität'],
 ['直观与概念','anschau','vorstellung','begriff','reflexion','bewußt|bewusst','verstand','vernunft','sinnlich'],
 ['信仰与见证','glaub','zeugni','zeugniss','wunder','zeichen','offenbar','erkenntni'],
 ['律法与先知','gesetz','gebot','prophet','mosaisch|moses','pentateuch','israel','jüdisch'],
 ['逻各斯与启示','logos','princip','fleisch','schöpf','licht','offenbar','finstern']
].map(([name,...keys])=>({name,keys:keys.map(s=>new RegExp('^(?:'+s+')','u'))}));
function concepts(words,group){
 const seen=new Map();
 for(const w of words){
  const j=group.keys.findIndex(re=>re.test(w.v));
  if(j>=0&&!seen.has(j))seen.set(j,w)
 }
 return seen
}
function ideaIndex(profile,d,t,spans){
 const text=d.r.text;
 for(const group of clusters){
  const hits=t.filter(w=>w.v&&group.keys.some(r=>r.test(w.v)));
  if(hits.length<2)continue;
  for(const [i,w]of hits.entries()){
   const use=hits.slice(i,i+6).filter(q=>q.start-w.end<136&&!/[.!?;„“”»«]/u.test(text.slice(w.end,q.start)));
   if(use.length<2)continue;
   const start=w.start,end=use.at(-1).end;
   if(spans.some(x=>x.end>start&&x.start<end)||act(text.slice(Math.max(0,start-58),end)).length)continue;
   const z=concepts(use,group);if(z.size<2)continue;
   put(profile,group.name,{d,keys:[...z.keys()],start,end})
  }
 }
}
function themes(model,s,parts){
 const out=[],text=s.text;
 for(const u of parts){
  if(u.type!=='A'||u.clues?.includes('引文中的署名插句'))continue;
  const body=text.slice(u.start,u.end),t=tokenize(body);
  for(const g of clusters){
   const seen=concepts(t,g);if(seen.size<2)continue;
   const words=[...seen.values()],start=u.start+words[0].start,end=u.start+words.at(-1).end;
   const examples=[],titles=new Set(),own=identity(s.title||'').replace(/\s*\(\d{4}\)$/u,'');
   for(const a of model.ideas.get(g.name)||[]){
    const r=a.d.r;
    if(titles.has(r.title)||identity(r.title).replace(/\s*\(\d{4}\)$/u,'')===own||s.sha&&r.sha===s.sha||skip(a.d,s))continue;
    const shared=a.keys.filter(k=>seen.has(k));if(shared.length<2)continue;
    const phrase=r.text.slice(a.start,a.end);
    if(key(text).includes(key(phrase))||key(phrase).includes(key(text.slice(start,end))))continue;
    const ref=cite(a.d,a.start,a.end);
    examples.push({ref,matches:shared.map(j=>body.slice(seen.get(j).start,seen.get(j).end))});titles.add(r.title);
    if(examples.length===2)break
   }
   if(examples.length>=2)out.push({topic:g.name,start,end,author:model.name,examples,words:words.map(w=>body.slice(w.start,w.end))});
   if(out.length===4)return out
  }
 }
 return out
}
function authorProfile(idx,s){
 const title=s.title||'',name=typeof s.author==='string'?s.author:title.match(/^(.{2,120}?)\s+·\s+\S/u)?.[1];
 if(!idx.history||!name||s.author===false)return;
 const id=identity(name);
 if(!id)return;
 const cache=idx.authors??=new Map();
 if(cache.has(id))return cache.get(id);
 const byForm=new Map(),groups=new Map(),books=new Set(),ideas=new Map();
 for(const [word,entries]of idx.names){
  const labels=unique(entries.filter(x=>x.words.length===1&&x.d.r.kind==='术语').map(x=>x.d.r.text));
  if(labels.length===1&&Object.hasOwn(germanSenses,labels[0]))byForm.set(idx.history.ids.get(word),labels[0])
 }
 byForm.delete(undefined);
 for(const {words,bounds,d}of idx.history.pages){
  const {r}=d;if(r.series!=='著作'||identity(r.author)!==id)continue;
  books.add(r.title);
  const t=historicalTokens(r.text),quoted=quotations(voiceReading(r.text));
  ideaIndex(ideas,d,t,quoted);
  for(let i=0;i<words.length;i++){
   const lemma=byForm.get(words[i]);if(!lemma||!/^\p{Lu}/u.test(r.text.slice(bounds[i*2],bounds[i*2+1])))continue;
   if(quoted.some(q=>t[i].start>=q.start&&t[i].end<=q.end))continue;
   const beginning=voiceReading(r.text.slice(Math.max(0,t[i].start-94),t[i].start)).split(/[.!?;]/).at(-1);
   if(act(beginning).length&&subjunctive.test(beginning+' '+r.text.slice(t[i].end,t[i].end+42)))continue;
   const ctx=context(t,i,lemma);
   const only={kind:'术语',zh:Object.keys(germanSenses[lemma])[0]},m={choices:[only],pick:only,start:t[i].start,end:t[i].end};
   interpret(m,t,i,1,r,lemma);
   const q=m.semantic,frame=ctx.cues.size===1?[...ctx.cues.keys()][0]:'';
   if(ctx.cues.size>1||q.check||frame&&q.zh&&frame!==q.zh)continue;
   const zh=frame||q.zh;
   if(!zh||!q.options.includes(zh))continue;
   put(groups,lemma,{d,zh,ctx,at:t[i].start,clues:frame?ctx.cues.get(zh):q.signals[0].hits.map(h=>h.clue)})
  }
 }
 const profile={name:name.trim(),books,groups,ideas};
 if(books.size){if(cache.size>=3)cache.delete(cache.keys().next().value);cache.set(id,profile);return profile}
}
function authorSense(model,m,t,i,s){
 const q=m.semantic,list=model.groups.get(q.lemma);
 if(!list?.length)return;
 const ctx=context(t,i,q.lemma),examples=[],df=new Map(),seen=new Set(),works=new Set();
 const title=identity(s.title||'').replace(/\s*\(\d{4}\)$/u,'');
 for(const a of list){
  const r=a.d.r;
  if(skip(a.d,s)||s.sha&&r.sha===s.sha||identity(r.title).replace(/\s*\(\d{4}\)$/u,'')===title||
    a.ctx.grams.some(x=>ctx.grams.includes(x)))continue;
  const sig=a.ctx.grams.join('|');if(seen.has(sig))continue;
  seen.add(sig);examples.push(a);works.add(r.title);
  for(const k of ctx.keys.keys())if(a.ctx.keys.has(k))df.set(k,(df.get(k)||0)+1)
 }
 if(examples.length<2)return;
 const rank=[];
 for(const a of examples){
  const shared=[];let score=0,specific=false;
  for(const [k,v]of ctx.keys){
   const u=a.ctx.keys.get(k);if(!u)continue;
   const n=Math.min(u.weight,v.weight),topic=k.startsWith('c|');
   score+=n*(topic?1:Math.min(2,1+Math.log((examples.length+1)/(df.get(k)+1))*.36));
   specific||=topic||k.startsWith('w|');shared.push(v.word)
  }
  if(specific&&score>=3)rank.push({...a,score,shared:unique(shared)})
 }
 const pages=new Set(),neighbors=[],votes=new Map();
 for(const a of rank.sort((a,b)=>b.score-a.score)){
  const {r}=a.d,leaf=r.title+'|'+r.loc;
  if(pages.has(leaf))continue;
  pages.add(leaf);neighbors.push({zh:a.zh,weight:+a.score.toFixed(2),shared:a.shared,clues:a.clues,at:a.at,ref:cite(a.d,a.ctx.start,a.ctx.end)});
  votes.set(a.zh,(votes.get(a.zh)||0)+a.score);
  if(neighbors.length===5)break
 }
 if(!neighbors.length)return;
 const sorted=[...votes].sort((a,b)=>b[1]-a[1]),[top,w]=sorted[0],support=neighbors.filter(v=>v.zh===top);
 const strong=support.length>=2&&support[1].weight>=4&&w>=2*(sorted[1]?.[1]||0)&&neighbors[0].zh===top&&
   (!ctx.cues.size||ctx.cues.size===1&&ctx.cues.has(top));
 const incomplete=i<4&&s.brokenStart;
 const prior=m.pick?.zh||'',apply=!!(!incomplete&&strong&&prior&&!m.local&&!q.check&&!q.zh&&(!q.signals.length||q.signals[0].zh===top));
 q.author={name:model.name,examples:examples.length,books:works.size,neighbors,votes:sorted.map(([zh,n])=>({zh,weight:+n.toFixed(2)})),
  zh:strong?top:'',prior,applied:apply,decision:incomplete?'段首断词，保留原判':!strong?'同作者证据不足':m.local?'保留本书术语':apply?'同作者近例支持':(q.zh||prior)===top?'与原建议相合':'与原有线索并列'};
 if(!apply)return;
 q.zh=top;q.decision='同作者近例支持';m.status='作者语境建议';
 m.pick={...m.pick,zh:top,variants:[],accepted:top===q.base?m.pick.accepted:[],sense:'同作者近例推断 · 需核对',hits:[]}
}
function dictionaryHits(idx,s,t){
 const out=[],local=new Map();
 for(const line of (s.terms||'').split('\n')){
  const m=line.split('=');if(m[1]?.trim())local.set(phrase(m[0]),m[1].trim())
 }
 for(let i=0;i<t.length;i++){
  const matched=(idx.names.get(t[i].v)||[]).filter(a=>!skip(a.d,s)&&a.words.every((v,j)=>t[i+j]?.v===v)
   &&(!a.d.r.caseMode||/^\p{Lu}/u.test(a.term)===/^\p{Lu}/u.test(s.text.slice(t[i].start,t[i].end)))
   &&(a.d.r.kind!=='人物'||!/^\p{Lu}/u.test(a.term)||/^\p{Lu}/u.test(s.text.slice(t[i].start,t[i].end))));
  if(!matched.length)continue;
  const len=Math.max(...matched.map(a=>a.words.length)),keys=matched.filter(a=>a.words.length===len);
  const start=t[i].start,end=t[i+len-1].end,form=s.text.slice(start,end);
  const left=t.slice(Math.max(0,i-16),i).map(v=>v.v),right=t.slice(i+len,i+len+16).map(v=>v.v);
  const window=' '+[...left.slice(left.lastIndexOf('')+1),'#',...right.slice(0,right.includes('')?right.indexOf(''):right.length)].join(' ')+' ';
  const groups=new Map();
  for(const a of keys){
   const r=a.d.r,k=JSON.stringify([r.kind,r.zh,r.sense||'']);
   if(!groups.has(k))groups.set(k,{kind:r.kind,zh:r.zh,sense:r.sense||'',hits:[],refs:[],variants:[],conditional:false});
   const h=groups.get(k);h.hits.push(...a.clues.filter(c=>window.includes(' '+c+' ')));
   if(r.accepted)h.accepted=unique([...(h.accepted||[]),...split(r.accepted)]);
   h.conditional||=!!a.clues.length;h.variants.push(...split(r.variants));
   if(!h.refs.some(x=>x.version===a.d.p.stamp&&x.entry===a.d.i+1))h.refs.push(cite(a.d))
  }
  const choices=[...groups.values()];
  for(const a of choices){a.hits=unique(a.hits);a.variants=unique(a.variants)}
  const grounded=choices.filter(a=>a.hits.length);
  let pick=grounded.length===1?grounded[0]:choices.length===1&&!choices[0].conditional?choices[0]:null;
  const own=local.get(phrase(form))||local.get(phrase(keys[0].d.r.text));
  const conflict=!!(own&&(pick?own!==pick.zh:!choices.some(c=>c.zh===own)));
  if(conflict)pick=null;
  out.push({form,start,end,choices,pick,local:own||'',status:conflict?'与本书术语冲突':!pick?'未消歧':pick.hits.length?'语境支持':'词表对应'});
  interpret(out[out.length-1],t,i,len,s,keys[0].d.r.text);
  i+=len-1
 }
 return out
}
// 命中连续原词才称作平行。只共享少量实词的段落单列为线索。
const banal=new Set(('diesem dieser diese dieses diesen welcher welches welche welchen solche noch nicht auch nach aber über damals schon selbst unter denn daß dass als sein seyn wäre waren würde konnte worden worden jeder wenn seine ihren seiner allein jede ihn ihm der des die das den dem ein eine einem einer eines einen von zum sein seine sich sind oder wird hier noch zwischen uebrigen beim daher damit dieser diese allen weder indem dabei durch würde haben hätte alle aller jener jener wegen nämlich als sondern wieder') .split(' '));
const anchor=(idx,v)=>!!v&&v.length>=4&&!banal.has(v)&&(idx.words.get(v)?.length||0)<=Math.max(6,idx.docs.length*.012);
function parallels(idx,s,t){
 const matches=new Map(),rare=new Map();
 for(let j=0;j<t.length;j++){
  const word=t[j].v;if(!word)continue;
  const post=idx.words.get(word)||[];
  if(anchor(idx,word)&&word.length>=5&&post.length>0&&post.length<=Math.max(4,idx.docs.length*.006))for(const z of post){
   const [d,k]=unpack(idx,z);if(skip(d,s))continue;
   if(!rare.has(d))rare.set(d,new Map());rare.get(d).set(word,{j,k})
  }
  const hits=idx.grams.get(word+' '+t[j+1]?.v)||[];
  if(hits.length>1200)continue;
  for(const z of hits){
   const [d,k]=unpack(idx,z);
   if(skip(d,s)||t[j-1]?.v&&t[j-1].v===d.t[k-1]?.v)continue;
   let n=2;
   while(n<40&&t[j+n]?.v&&t[j+n].v===d.t[k+n]?.v)n++;
   const strong=t.slice(j,j+n).filter(v=>anchor(idx,v.v));
   const nouns=t.slice(j,j+n).filter(v=>v.v.length>=4&&!banal.has(v.v)&&/^\p{Lu}/u.test(s.text[v.start]));
   if(n<3||n<=4&&strong.length<2&&!(n===4&&nouns.length>=2)||n<=6&&!strong.length&&nouns.length<2)continue;
   const score=n*3+strong.length;
   if((matches.get(d)?.score||0)>=score)continue;
   matches.set(d,{type:'连续词组',score,n,start:t[j].start,end:t[j+n-1].end,ref: cite(d,d.t[k].start,d.t[k+n-1].end)})
  }
 }
 for(const [d,m]of rare){
  if(matches.has(d)||m.size<2)continue;
  const a=[...m.values()],js=a.map(x=>x.j),ks=a.map(x=>x.k);
  if(m.size<3&&![...m.keys()].some(w=>idx.names.has(w)||w.length>=9))continue;
  if(Math.max(...js)-Math.min(...js)>28||Math.max(...ks)-Math.min(...ks)>28)continue;
  matches.set(d,{type:'相关线索',score:Math.min(m.size*2,9),words:[...m.keys()],start:t[Math.min(...js)].start,end:t[Math.max(...js)].end,
    ref:cite(d,d.t[Math.min(...ks)].start,d.t[Math.max(...ks)].end)})
 }
 return [...matches.values()].sort((a,b)=>b.score-a.score).slice(0,6)
}
// 仅在匹配的连续上下文中取缺口。未知区域是屏障，不能穿过另一处推读。
// 只用缺口两端可见的词在每路原读中对位。某一路找到两处便放弃这一路。
// 传给模型的内容和手校稿不回流到原读，同模型不同减墨档不能代替第二个模型。
function supports(readings,left,right,required=2){
 const votes=new Map();
 if(!left?.v||!right?.v)return votes;
 for(const [n,item]of (readings||[]).entries()){
  const t=tokenize(item.text),found=[];
  for(let k=1;k+1<t.length;k++)if(t[k].v&&t[k-1].v===left.v&&t[k+1].v===right.v)found.push(t[k]);
  if(found.length===1)put(votes,found[0].v,{route:n,model:item.model,start:found[0].start,end:found[0].end})
 }
 for(const [k,items]of votes)if(new Set(items.map(x=>x.model)).size<required)votes.delete(k);
 return votes
}
// 由确切三词组定位原书。先核对词号，命中只给出位置，不等于两个版本相同。
function seeds(h,ids,i,visit){
 const a=ids[i],b=ids[i+1],c=ids[i+2];
 if(!a||!b||!c)return;
 let z=h.heads[bucket(a,b,c)];
 while(z){
  const at=(z-1)%16384,page=h.pages[(z-1)>>>14],w=page.words;
  z=page.next[at];
  if(w[at]===a&&w[at+1]===b&&w[at+2]===c)visit(page,at)
 }
}
const meaningful=w=>w.length>=4&&!filler.has(w)&&!banal.has(w);
const readingKey=t=>strip(t.replace(/—[ \t]*\r?\n(?=\p{Ll})/gu,'')).replaceAll('\u0364','\u0308').normalize('NFC').replace(/\s+/g,' ').trim();
const fold=w=>w.replace(/th/g,'t').replace(/ß/g,'ss').replace(/ey/g,'ei').replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue');
// 在两个确定的锚点之间做小范围词级最短编辑路径。遇到多文不推定哪一版有误。
function differences(a,b){
 const n=a.length,m=b.length,cost=Array.from({length:n+1},()=>new Uint16Array(m+1));
 for(let i=n;i>=0;i--)for(let j=m;j>=0;j--){
  cost[i][j]=i===n?m-j:j===m?n-i:Math.min(cost[i+1][j]+1,cost[i][j+1]+1,cost[i+1][j+1]+Number(a[i]!==b[j]))
 }
 const parts=[];let i=0,j=0,open=null;
 while(i<n||j<m){
  if(i<n&&j<m&&a[i]===b[j]){open=null;i++;j++;continue}
  if(!open){open={i,j};parts.push(open)}
  if(i<n&&j<m&&cost[i][j]===cost[i+1][j+1]+1){i++;j++}
  else if(j<m&&cost[i][j]===cost[i][j+1]+1)j++;
  else i++;
  open.u=i;open.v=j
 }
 return parts
}
// 重复短语容易把同一页连到两处。按总相合词数选出顺序一致、互不重叠的路径。
function monotone(runs){
 if(runs.length<2)return runs;
 const best=[],prev=[];let last=0;
 for(let i=0;i<runs.length;i++){
  const u=runs[i];best[i]=u.n;prev[i]=-1;
  for(let j=0;j<i;j++){
   const v=runs[j];
   if(v.i+v.n<=u.i&&v.j+v.n<=u.j&&best[j]+u.n>best[i]){
    best[i]=best[j]+u.n;prev[i]=j
   }
  }
  if(best[i]>best[last])last=i
 }
 const chain=[];
 for(let i=last;i>=0;i=prev[i])chain.unshift(runs[i]);
 return chain
}
function aligned(h,s){
 if(!h)return [];
 const t=historicalTokens(s.text),ids=t.map(w=>h.ids.get(w.v)||0),byPage=new Map(),out=[];
 for(let i=0;i+2<t.length;i++)seeds(h,ids,i,(p,j)=>{
  if(i&&j&&ids[i-1]&&ids[i-1]===p.words[j-1])return;
  let n=3;
  while(ids[i+n]&&ids[i+n]===p.words[j+n])n++;
  if(!byPage.has(p))byPage.set(p,[]);
  const a=byPage.get(p);
  if(a.length<120)a.push({i,j,n})
 });
 const seen=new Set();
 for(const [p,spans]of byPage){
  const runs=monotone(spans);
  if(runs.length<2||skip(p.d,s))continue;
  const {words,bounds,d}=p;
  for(let k=0;k<runs.length;k++){
   const l=runs[k],i=l.i+l.n,j=l.j+l.n;
   for(const r of runs.slice(k+1,k+2)){
    if(r.i>i+24||r.j>j+24||r.i===i&&r.j===j)continue;
    const a=t.slice(i,r.i).map(x=>x.v),b=Array.from(words.slice(j,r.j));
    if(l.n+r.n<7)continue;
    // 引文句末同样有标点，允许在两侧长锚之间比对省略的整段从句。
    const boundary=a.includes('')||b.includes(0);
    if(boundary&&!(l.n>=5&&r.n>=5&&a.at(-1)===''&&b.at(-1)===0&&a.filter(x=>!x).length===1&&b.filter(x=>!x).length===1))continue;
    if(boundary){a.pop();b.pop();if(!a.length&&!b.length)continue}
    const left=Math.min(l.n,10),right=Math.min(r.n,10);
    const context=[...t.slice(i-left,i),...t.slice(r.i,r.i+right)];
    if(unique(context.map(x=>x.v).filter(meaningful)).length<2)continue;
    const start=t[i-left].start,end=t[r.i+right-1].end;
    const ref=cite(d,bounds[(j-left)*2],bounds[(r.j+right-1)*2+1]);
    if(/〔|⟦/.test(s.text.slice(start,end)+ref.quote))continue;
    for(const part of differences(a.map(w=>h.ids.get(w)||-1),b)){
     const x=t[i+part.i].start,y=part.u===part.i?x:t[i+part.u-1].end;
     const u=bounds[(j+part.j)*2],v=part.v===part.j?u:bounds[(j+part.v-1)*2+1];
     const before=s.text.slice(x,y),after=d.r.text.slice(u,v);
     if(!before&&!after||before.length>160||after.length>160)continue;
     const signature=JSON.stringify([d.p.key,d.i,x,y,u,v]);
     if(seen.has(signature))continue;
     seen.add(signature);
     const A=phrase(readingKey(before)),B=phrase(readingKey(after));
     const type=!before?'参照多文':!after?'本书多文':fold(A)===fold(B)?'拼写异文':
      A.replaceAll('f','s')===B.replaceAll('f','s')?'疑似长 s 误识':'措辞异文';
     out.push({type,start:x,end:y,before,after,refStart:u,refEnd:v,left,right,windowStart:start,windowEnd:end,ref,
      series:d.r.series||d.r.kind,author:d.r.author||'',score:left+right});
    }
   }
  }
 }
 return out.sort((a,b)=>b.score-a.score||a.start-b.start).slice(0,16)
}
// 待补区的原字符、已有推读和译文一概不用。左右邻词分别召回，枚举参照中 0–4 词的间隔。
// 首尾破损只有很短的邻文时，须另有一段不重叠的长匹配落在同一页。
// 短匹配与远处的长匹配分别展示，绝不拼成一句，也不提升排序。
function sameLeaf(h,s,start,end,left,right,limit,candidates){
 const mask='〔缺〕',text=s.text.slice(0,start)+mask+s.text.slice(end);
 if(!left.length||!right.length||![left[0],left[1],right[0],right[1]].some(w=>w&&w.length>=5&&meaningful(w)))return new Map();
 const pages=new Map(),pad=5;
 for(const hit of historicalMatches(h,{...s,text})){
  if(hit.n<8||!(hit.end+pad<start||hit.start>=start+mask.length+pad))continue;
  const p=h.lookup.get(hit.ref.version+'|'+hit.ref.project+'|'+hit.ref.entry);
  if(!p||skip(p.d,s))continue;
  const L=h.ids.get(left[0]),R=h.ids.get(right[0]);
  const side=hit.end<start?-1:1;
  const ids=p.words;
  for(let i=1;i<ids.length;i++)if(ids[i-1]===L){
   for(let n=0;n<=Math.min(limit,4);n++)if(ids[i+n]===R){
    if(!candidates.has(p))candidates.set(p,new Set());
    candidates.get(p).add(i*8+n);pages.set(p,{ref:hit.ref,side})
   }
  }
 }
 return pages
}
function inferFromVolume(h,s,start,end,limit){
 if(!h)return [];
 const take=(text,back)=>{
  const ts=historicalTokens(text),v=[];
  if(back)ts.reverse();
  for(const w of ts){if(!w.v||v.length>=11)break;v.push(w.v)}
  return v
 };
 const left=take(s.text.slice(0,start),true),right=take(s.text.slice(end),false);
 if(!left.length||!right.length||left.length+right.length<3)return [];
 const L=left.map(w=>h.ids.get(w)||0),R=right.map(w=>h.ids.get(w)||0);
 const candidates=new Map(),matched=[];
 for(const [ids,back]of [[L,true],[R,false]]){
  const a=back?ids.slice().reverse():ids;
  for(let q=0;q<Math.min(5,a.length-2);q++){
   const u=back?a.length-q-3:q;
   seeds(h,a,u,(p,k)=>{
    const ix=back?k+3+q:k-q;
    if(ix<=0||ix>=p.words.length)return;
    if(!candidates.has(p))candidates.set(p,new Set());
    const set=candidates.get(p);
    for(let n=0;n<=Math.min(limit,4);n++){
     const i=back?ix:ix-n;
     if(i>0&&i+n<p.words.length)set.add(i*8+n)
    }
   })
  }
 }
 const more=sameLeaf(h,s,start,end,left,right,limit,candidates);
 function side(ids,words,base,dir){
  let n=0;
  while(ids[n]&&ids[n]===words[base+n*dir])n++;
  // 可另记一处邻近异文，只提供复核线索，不能参与自动排序。
  if(n&&n<4&&n+3<ids.length&&words[base+n*dir]){
   let k=n+1;
   while(ids[k]&&ids[k]===words[base+k*dir])k++;
   if(k>=n+4)return {n:k,noise:n}
  }
  return {n,noise:-1}
 }
 for(const [p,set]of candidates){
  const {words,bounds,d}=p;
  if(skip(d,s))continue;
  for(const code of set){
   const n=code%8,i=(code-n)/8,j=i+n;
   if(!L[0]||!R[0]||L[0]!==words[i-1]||R[0]!==words[j]||words.subarray(i,j).includes(0))continue;
   const l=side(L,words,i-1,-1),r=side(R,words,j,1),noise=l.noise>=0||r.noise>=0;
   const count=l.n+r.n-Number(l.noise>=0)-Number(r.noise>=0);
   const short=count<6||Math.min(l.n,r.n)<2&&count<8;
   const support=more.get(p);
   if(short&&(!support||count<3||noise||n!==1)||l.noise>=0&&r.noise>=0)continue;
   const clip=(a,o)=>a.slice(0,o.n).filter((_,i)=>i!==o.noise);
   const terms=unique([...clip(left,l),...clip(right,r)].filter(meaningful));
   if(terms.length<(short?1:2))continue;
   const a=bounds[i*2],b=n?bounds[j*2-1]:a,raw=d.r.text.slice(a,b),value=readingKey(raw);
   if(n&&(!/^[\p{L}\p{M}]+(?: [\p{L}\p{M}]+)*$/u.test(value)||value.length>100))continue;
   const ref=cite(d,bounds[(i-l.n)*2],bounds[(j+r.n-1)*2+1]);
   if(/[〔⟦]/.test(ref.quote))continue;
   if(short&&(support.side>0?support.ref.start<ref.end:support.ref.end>ref.start))continue;
   const score=count+2+Math.min(3,terms.length)-(noise?4:0);
   matched.push({value,left:l.n,right:r.n,score,ref,alignment:{series:d.r.series||d.r.kind,author:d.r.author||'',start:a,end:b,raw,noise,...(short?{separate:support.ref}:{}),
    strong:!short&&!noise&&Math.min(l.n,r.n)>=2&&count>=7&&n===1&&d.r.series!=='辞书'}})
  }
 }
 return matched.sort((a,b)=>b.score-a.score)
}
function combineGaps(old,extra){
 if(!extra.length)return old;
 const all=[...old,...extra].sort((a,b)=>b.score-a.score);
 const forms=unique(all.map(h=>key(h.value)));
 const out=[];
 for(const word of forms.slice(0,5)){
  const matches=all.filter(h=>key(h.value)===word),h={...matches[0]};
  const withRoutes=matches.find(m=>m.routes);
  if(withRoutes)h.routes=withRoutes.routes;
  if(forms.length>1)h.disputed=true;
  if(matches.length>1)h.also=matches.slice(1,4).map(o=>o.ref);
  out.push(h)
 }
 return out
}

function gap(idx,s,start,end,limit=3){
 if(start<0||end<=start||end>s.text.length)return [];
 const left=tokenize(s.text.slice(0,start)).slice(-4).reverse(),right=tokenize(s.text.slice(end)).slice(0,4);
 // 底稿中也须只出现一次这对邻词，不能把同段另一位置的两路同读借到缺口。
 const masked=tokenize(s.text.slice(0,start)+'〔缺〕'+s.text.slice(end));
 let positions=0;
 if(left[0]?.v&&right[0]?.v)for(let i=1;i+1<masked.length;i++){
  if(masked[i-1].v===left[0].v&&masked[i+1].v===right[0].v)positions++
 }
 const found=new Map(),seen=positions===1?supports(s.readings,left[0],right[0],1):new Map();
 const votes=new Map([...seen].filter(([,r])=>new Set(r.map(o=>o.model)).size>=2));
 // 短搭配须同时有两路模型在同位置读出候选。单一普通词形不能补缺。
 if(votes.size===1){
  const [form,routes]=votes.entries().next().value;
  for(const z of idx.frames.get(left[0].v+' '+right[0].v)||[]){
   const [d,k]=unpack(idx,z);if(skip(d,s)||d.t[k+1].v!==form)continue;
   if(![form,left[0].v,right[0].v].some(w=>anchor(idx,w)))continue;
   const value=strip(d.r.text.slice(d.t[k+1].start,d.t[k+1].end));
   if(value.length>100||!/^\p{L}[\p{L}\p{M}]*$/u.test(value))continue;
   if(!found.has(value)||found.get(value).ref.kind==='待核旁证')
    found.set(value,{value,left:1,right:1,score:9,routes,ref:cite(d,d.t[k].start,d.t[k+2].end)})
  }
 }
 for(const [a,b,side]of [[left[1],left[0],-1],[right[0],right[1],1]]){
  if(!a?.v||!b?.v)continue;
  for(const z of idx.grams.get(a.v+' '+b.v)||[]){
   const [d,k]=unpack(idx,z);if(skip(d,s))continue;
   for(let size=1;size<=limit;size++){
    const i=side<0?k+2:k-size,j=i+size;
    if(i<0||j>d.t.length||d.t.slice(i,j).some(q=>!q.v))continue;
    let l=0,r=0;
    while(left[l]?.v&&left[l].v===d.t[i-1-l]?.v)l++;
    while(right[r]?.v&&right[r].v===d.t[j+r]?.v)r++;
    if(l<2||r<2||d.r.kind==='待核旁证')continue;
    if(!left.slice(0,l).some(w=>anchor(idx,w.v))||!right.slice(0,r).some(w=>anchor(idx,w.v)))continue;
    const meaningful=[...left.slice(0,l),...right.slice(0,r)].filter(w=>anchor(idx,w.v));
    if(meaningful.length<(l+r>=6?1:2))continue;
    const value=strip(d.r.text.slice(d.t[i].start,d.t[j-1].end));
    if(!/^[\p{L}\p{M}]+(?:\s+[\p{L}\p{M}]+)*$/u.test(value)||value.length>100)continue;
    const h={value:value.replace(/\s+/g,' '),left:l,right:r,score:l+r+(l&&r?2:0),ref:cite(d,d.t[i-l].start,d.t[j+r-1].end)};
    const prior=found.get(h.value);
    if(!prior||!prior.routes&&h.score>prior.score)found.set(h.value,h)
   }
  }
 }
 // 同一段两处重复也可以提示，单独标示。只看缺口以外可见文字，屏蔽全部推读。
 const t=tokenize(s.text);
 const proper=w=>w?.v&&/^\p{Lu}/u.test(s.text.slice(w.start,w.end))&&anchor(idx,w.v);
 const rightStart=end+(right[0]?.start||0);
 if(proper(left[0])&&proper({...right[0],start:rightStart,end:end+(right[0]?.end||0)})){
  for(let i=0;i<t.length;i++)if(t[i].v===left[0].v)for(let n=1;n<=limit;n++){
   const j=i+n+1;
   if(t[j]?.v!==right[0].v||t[i].start<end&&t[j].end>start||t.slice(i+1,j).some(z=>!z.v))continue;
   if(!proper(t[i])||!proper(t[j]))continue;
   const value=strip(s.text.slice(t[i+1].start,t[j-1].end)).replace(/\s+/g,' ');
   if(!/^[\p{L}\p{M}]+(?: [\p{L}\p{M}]+)*$/u.test(value)||value.length>100||found.has(value))continue;
   const ref=cite({r:{title:'当前段',kind:'本段复现',text:s.text,loc:'PDF '+(s.page||'?')+' · 段内第 '+s.text.slice(0,t[i].start).split('\n').length+' 行',sha:s.sha,pdf:s.page},
    p:{name:'本书',stamp:s.sha},i:0},t[i].start,t[j].end);
   found.set(value,{value,left:1,right:1,score:4,ref})
  }
 }
 const old=[...found.values()].sort((a,b)=>b.score-a.score).slice(0,5);
 const extra=[idx.history,idx.texts].flatMap(h=>inferFromVolume(h,s,start,end,limit));
 for(const h of extra)if(h.alignment.strong&&seen.size&&!seen.has(key(h.value))){
  h.alignment.strong=false;h.alignment.contradicted=true;
  h.alignment.opposing=[...seen].slice(0,5).map(([form,routes])=>({form,routes}))
 }
 return combineGaps(old,extra)
}
// 只调整待核候选顺序，保留原语料分数。强双侧参照或原有双模型同位证据可以优先。
function explainGap(h){
 const x=h.alignment;
 const reason=h.disputed?'不同参照有分歧':x.contradicted?'同位 OCR 另读「'+x.opposing.map(o=>o.form).join('、')+'」':x.separate?'短搭配，另据同页长词组定位':x.noise?'附近还有异文':x.strong?'两侧连续相合':'仅作异文线索';
 return reason+' · 左 '+h.left+' 词，右 '+h.right+' 词。仅供推读，须核本书原图。'
}
function rankGuesses(original,hits,pattern=''){
 const trace=key(pattern.trim());
 if(trace&&!/^[a-zäöüß?]{1,36}$/u.test(trace))return original;
 if(hits.some(h=>h.disputed))return original;
 // 版本间冠词、指示词、物主代词可随改写变化；无残字和 OCR 支持时不据此压过原来的限定词。
 const determiner=w=>/^(?:der|die|das|dem|den|des|dessen|deren|(?:diese?|jen|ein|kein|mein|dein|sein|ihr|unser|euer|welch)(?:e|er|em|en|es)?)$/.test(key(w));
 const first=original[0]?.word;
 if(!/[a-zäöüß]/u.test(trace)&&first&&determiner(first)&&hits.some(h=>h.alignment&&!h.routes&&key(h.value)!==key(first)&&determiner(h.value)))return original;
 const eligible=hits.filter(h=>h.value&&(h.alignment?.strong||h.routes?.length&&new Set(h.routes.map(x=>x.model)).size>=2)&&
   (!trace||trace.length===key(h.value).length&&[...trace].every((c,i)=>c==='?'||c===key(h.value)[i])));
 if(eligible.length!==1||hits.some(h=>h!==eligible[0]&&h.score>=eligible[0].score&&key(h.value)!==key(eligible[0].value)))return original;
 const h=eligible[0];
 return [{word:h.value,reference:h},...original.filter(t=>key(t.word)!==key(h.value))]
}
function reviewGuesses(idx,s){
 const a=[];
 for(const m of s.text.matchAll(/〔推读·([^〔〕]+)〕|〔缺〕/gu)){
  const value=m[1]||'',start=m.index,end=start+m[0].length;
  const hits=gap(idx,s,start,end,4),best=hits.filter(h=>h.score===hits[0].score);
  let ref=null;
  // 独立词形最多作线索，不能据此证明整句。
  const w=tokenize(value);
  if(value&&w.length&&w.every(q=>q.v)&&w.some(q=>anchor(idx,q.v))){
   const post=w.length===1?idx.words.get(w[0].v):idx.grams.get(w[0].v+' '+w[1].v);
   for(const z of post||[]){
    const [d,i]=unpack(idx,z);
    if(!skip(d,s)&&w.every((q,k)=>q.v===d.t[i+k]?.v)){
     ref=cite(d,d.t[i].start,d.t[i+w.length-1].end);break
    }
   }
  }
  const status=best.length>1||best[0]?.disputed?'多种读法':best.length&&!best[0].value?'参照无对应文字':best.length?(value?(key(best[0].value)===key(value)?'语境相合':'语境异读'):'可供推读'):ref?'仅见词形':'缺少旁证';
  a.push({start,end,value,hits,ref,status})
 }
 return a
}
// 译文可能随断词移动到另一段。只在同页紧邻的正文首尾查找，不把邻段内容放进模型摘录。
function brokenStart(p,u){
 const i=p.units.indexOf(u),prev=p.units[i-1];
 return !!(prev&&u.kind===prev.kind&&/[-¬=⸗\u00ad‐]\s*$/u.test(prev.text)&&/^\s*\p{Ll}/u.test(u.text))
}
function adjacent(p,u){
 if(u.kind!=='正文')return [];
 const i=p.units.indexOf(u);
 if(i<0)return [];
 const out=[];
 for(const delta of [-1,1]){
  const v=p.units[i+delta];
  if(!v||v.kind!=='正文'||v.stale||!v.zh)continue;
  const zh=v.zh.replace(empty,t=>' '.repeat(t.length));
  out.push({id:v.id,side:delta<0?'上一段末':'下一段首',edge:delta<0?zh.slice(-60):zh.slice(0,60)})
 }
 return out
}
function harmonize(s,terms){
 const zh=s.zh||'',masked=zh.replace(empty,t=>' '.repeat(t.length)),edits=[],missing=[],risks=[];
 const blocked=new Set(terms.filter(a=>!a.pick||a.evidence).flatMap(a=>[strip(a.form),...a.choices.flatMap(c=>[c.zh,...c.variants])]));
 const targets=new Map();
 for(const m of terms)if(m.pick)for(const v of m.pick.variants){
  if(!targets.has(v))targets.set(v,new Set());targets.get(v).add(m.pick.zh)
 }
 for(const m of terms){
  const e=m.pick;
  if(!e||!zh)continue;
  if(e.accepted?.some(v=>masked.includes(v)))continue;
  if(!masked.includes(e.zh)&&!missing.some(v=>key(v.form)===key(m.form)&&v.zh===e.zh)){
   const near=(s.adjacent||[]).filter(z=>z.edge.includes(e.zh)).map(({id,side})=>({id,side}));
   missing.push({form:m.form,zh:e.zh,ref:e.refs[0],...(near.length?{near}:{})})
  }
  // 不做无界替换。相同外文词有不同指代、旧译冲突或属于另一个标准译名时不替换。
  for(const v of e.variants){
   if(!masked.includes(v)||e.zh===v||e.zh.includes(v))continue;
   if(blocked.has(v)||targets.get(v).size>1||terms.some(z=>z.pick&&z.pick.zh!==e.zh&&(z.pick.zh.includes(v)||key(z.form)===key(m.form)))){
    risks.push(v);continue
   }
   let k=0;
   while((k=masked.indexOf(v,k))!==-1){
    const end=k+v.length;
    // 书目作者、已有双语括注和引文定位保持原样。
    if(new RegExp('^\\s*(?:《|[（(]\\s*(?:[IVXLCDM]+|\\d+)[，,])').test(masked.slice(end,end+22))||
       (/[（(]$/.test(masked.slice(0,k))&&/^[）)]/.test(masked.slice(end)))){k=end;continue}
    const latin=/[\p{Script=Latin}\p{Script=Greek}]/u.test(v);
    if(latin&&(/[\p{Script=Latin}\p{Script=Greek}\p{M}]/u.test(masked[k-1]||'')||/[\p{Script=Latin}\p{Script=Greek}\p{M}]/u.test(masked[end]||''))){k=end;continue}
    if(!edits.some(x=>x.start===k&&x.end===end&&x.after===e.zh))
     edits.push({start:k,end,before:v,after:e.zh,form:m.form,ref:e.refs[0],keepName:latin&&e.kind==='人物'});
    k=end
   }
  }
 }
 const use=edits.filter(x=>!edits.some(y=>x!==y&&x.start<y.end&&y.start<x.end)).sort((a,b)=>a.start-b.start);
 const romanized=new Set();
 for(const x of use)if(x.keepName&&!romanized.has(x.before)){
  romanized.add(x.before);x.after+='（'+x.before+'）'
 }
 let draft=zh;
 for(const x of use.slice().reverse())draft=draft.slice(0,x.start)+x.after+draft.slice(x.end);
 return {draft,edits:use,missing,risks:unique(risks)}
}
function analyse(idx,s){
 const t=tokenize(s.text),terms=dictionaryHits(idx,s,t);
 const extra=historicalMatches(idx.history,s);
 attribution(idx.history,s,terms,extra);
 const links=connections(idx,s,terms);
 const draft=harmonize(s,terms);
 const mode=!!(s.title&&s.author!==false&&Array.isArray(s.lead));
 const parts=mode?voices(idx,s,extra):[];
 const model=(mode||terms.some(m=>m.semantic))&&authorProfile(idx,s);
 const ideas=mode&&model?themes(model,s,parts):[];
 if(model)for(const m of terms)if(m.semantic){
  const i=t.findIndex(v=>v.start===m.start);
  if(i>=0&&t[i].end===m.end){
   const part=parts.find(v=>v.start<=m.start&&v.end>=m.end);
   if(part&&['Q','R','U'].includes(part.type))m.semantic.blocked=part.label;
   else authorSense(model,m,t,i,s)
  }
 }
 const variants=[...aligned(idx.history,s),...aligned(idx.texts,s)];
 return {terms,...(parts.length?{voices:parts}:{}),...(ideas.length?{ideas}:{}),...(variants.length?{variants}:{}),parallel:[...extra,...parallels(idx,s,t)],...(links.length?{links}:{}),guesses:reviewGuesses(idx,s),...draft}
}
// 在已有 OCR 字框内复核。获选的异读必须已真实出现，所有候选须在同一处比较。
function proofread(idx,s,items,choice){
 const W=g.WordChoice,changes=new Map(choice.changes.map(x=>[x.before.start,x]));
 const notes=[],used=new Set(),text=choice.original,ts=tokenize(text),pos=new Map(ts.map((w,i)=>[w.start,i]));
 const protect=/^(nicht|nichts|kein(e[nrms]?)?|nie|nur|ohne|weder|noch|nein|und|oder|aber|doch|als|wenn|dann|ja|auch|immer|alle|selbst|schon|mehr)$/i;
 for(const row of W.groups(items).rows){
  const a=row[0],k=pos.get(a.start),old=changes.get(a.start),current=old?.after.text||a.text;
  const options=unique(row.map(x=>strip(x.text)));
  if(k==null||ts[k].end!==a.end||options.length<2||!options.some(w=>w.length>=3))continue;
  const l=ts[k-1],r=ts[k+1],cand=new Map();
  if(l?.v&&r?.v){
   for(const v of options){
    const w=key(v),post=idx.grams.get(l.v+' '+w)||[];
    if(post.length>1500)continue;
    for(const z of post){
     const [d,i]=unpack(idx,z);
     if(d.t[i+2]?.v!==r.v||skip(d,{...s,text}))continue;
     const word=strip(d.r.text.slice(d.t[i+1].start,d.t[i+1].end));
     if(word!==v&&!(word.toLowerCase()===v&&v.length<=4))continue;
     let left=1,right=1;
     while(left<4&&ts[k-left-1]?.v&&ts[k-left-1].v===d.t[i-left]?.v)left++;
     while(right<4&&ts[k+right+1]?.v&&ts[k+right+1].v===d.t[i+2+right]?.v)right++;
     const n=left+right;
     if((cand.get(v)?.n||0)<n)cand.set(v,{n,ref:cite(d,d.t[i+1-left].start,d.t[i+1+right].end)})
    }
   }
  }
  const found=options.filter(v=>v.length>=5&&(idx.names.get(key(v))||[]).some(z=>z.words.length===1&&z.term===v&&!skip(z.d,s)));
  // 同一词条的词形不互证。保留格尾，不能用词头排斥合法屈折。
  const stemOnly=found.length===1&&found[0].length>=4&&['s','es','en','n','e','er'].some(end=>key(current)===key(found[0])+end);
  if(found.length===1&&!stemOnly&&!cand.has(found[0])){
   const x=idx.names.get(key(found[0])).find(z=>z.term===found[0]&&!skip(z.d,s));
   cand.set(found[0],{n:0,ref:cite(x.d)})
  }
  const list=[...cand].sort((a,b)=>b[1].n-a[1].n);
  if(!list.length||list.length>1&&list[0][1].n<=list[1][1].n+1)continue;
  const [v,h]=list[0];if(v===strip(current)||key(v)===key(current))continue;
  const sameEntry=(idx.names.get(key(v))||[]).some(t=>t.words.length===1&&
    (idx.names.get(key(current))||[]).some(u=>t.d===u.d&&u.words.length===1));
  if(sameEntry&&!h.n)continue;
  const support=row.filter(x=>strip(x.text)===v),after=support.slice().sort((x,y)=>(y.conf||0)-(x.conf||0))[0];
  const against=row.filter(x=>strip(x.text)===strip(current));
  const both=new Set(support.map(x=>x.route%2)).size===2;
  const known=!!(g.GermanLM?.freq?.(key(current))||g.ReadingChoice?.familiar?.(current));
  const strong=h.n>=3||h.n===2&&l.v.length+r.v.length>=7&&support.length>=2;
  const echo=!h.n&&v.length>=6&&ts.some((m,j)=>j!==k&&m.v===key(v)&&strip(text.slice(m.start,m.end))===v);
  const nameEvidence=echo&&support.length>=2&&against.length<support.length&&new Set(support.map(x=>x.route>>2)).size>=2;
  const safe=!old&&!protect.test(v)&&!protect.test(current)&&!(/^[A-ZÄÖÜ]/.test(v)!==/^[A-ZÄÖÜ]/.test(current))&&
    !(key(v).replace(/[äöü]/g,'_')!==key(current).replace(/[äöü]/g,'_')&&/[äöü]/i.test(current))&&
    !s.locked&&!used.has(k-1)&&h.ref.kind!=='待核旁证'&&
    ((strong&&(both||support.length>=2||h.n>=4)&&(!known||h.n>=3))||
     (!h.n&&!known&&(nameEvidence||both&&support.length>=3&&against.length<=2&&Math.abs(v.length-current.length)<=1)));
  if(safe)used.add(k);
  notes.push({start:a.start,before:current,after:after.text,anchor:h.n,echo,ref:h.ref,selected:safe,
    raw:a.text,source:{sha:s.sha,page:s.page,box:s.box},originalBox:a.box,box:after.box,
    baseRoute:a.route,route:after.route,originalChars:a.glyphs.map(([l,r,...box])=>({letter:items[a.i].text.slice(l,r),box})),
    chars:after.glyphs.map(([l,r,...box])=>({letter:items[after.i].text.slice(l,r),box})),routes:support.map(x=>x.route),against:against.map(x=>x.route)})
 }
 const merged=choice.changes.slice();
 for(const a of notes)if(a.selected)merged.push({before:{text:a.raw,start:a.start},after:{text:a.after}});
 return {notes,text:W.compose(text,merged.sort((x,y)=>x.before.start-y.before.start))}
}
// 这是供模型预览的最小摘录。文件名、项目名称、整库、词形猜测不进入请求。
function brief(a){
 const ids=new Set(),terms=[];
 for(const m of a.terms){
  if(m.evidence||m.semantic?.author?.applied)continue;
  const k=phrase(m.form)+'|'+m.status+'|'+(m.pick?.zh||'')+(m.semantic?.zh?'|'+m.start:'');
  if(ids.has(k))continue;ids.add(k);
  terms.push({source:m.form,zh:m.pick?.zh||'',...(m.semantic?.zh&&m.pick?{offset:m.start}:{}),...(m.pick?.accepted?{alternatives:m.pick.accepted}:{}),identity:m.pick?.sense||'',status:m.status,clues:m.pick?.hits||[],
   citation:m.pick?summary(m.pick.refs[0]):''});
  if(terms.length>=14)break
 }
 const parallel=a.parallel.filter(x=>x.type==='连续词组'&&x.ref.kind!=='待核旁证').slice(0,2).map(x=>({quote:x.ref.quote.slice(0,120),citation:summary(x.ref)}));
 const guesses=a.guesses.filter(x=>x.hits.length&&x.hits[0].value&&!x.hits[0].alignment&&x.status!=='多种读法'&&x.hits[0].ref.kind!=='待核旁证').slice(0,3).map(x=>({offset:x.start,status:x.status,candidate:x.hits[0].value,citation:summary(x.hits[0].ref)}));
 return {terms,parallel,guesses}
}
// 批处理只返回副本，不回写编辑器，也不动已批准、过期或标记不一致的译稿。
function revise(b,report){
 const C=g.Edition,copy=structuredClone(b),changes=[],byId=new Map(report.map(x=>[x.id,x]));
 for(const {u,p} of C.all(copy)){
  const x=byId.get(u.id);
  if(!x?.edits.length||u.approved||u.stale||!u.zh.trim())continue;
  C.need(x.sha===copy.files[p.file].sha&&p.n===x.pdf,'参校页与原稿不符。');
  let proposal=u.zh;
  for(const t of x.edits.slice().reverse()){
   C.need(proposal.slice(t.start,t.end)===t.before,'旧译已变化，请重新比对。');
   proposal=proposal.slice(0,t.start)+t.after+proposal.slice(t.end)
  }
  C.need(proposal===x.draft&&C.clean(proposal)&&C.markersKept(u.text,proposal),'待核译稿与原文的推读标记不一致。');
  C.log(copy,u,'跨书统一译名 · 旧译',u.zh);
  for(const t of x.edits)C.log(copy,u,'译名参照',t.before+' → '+t.after+'　'+label(t.ref)+'　'+(t.ref.url||'')+'　'+t.ref.version);
  C.changed(copy,u,'zh',proposal);u.via='跨书参校 · 待核';
  changes.push({id:u.id,location:x.location,edits:x.edits})
 }
 C.validate(copy);
 return {copy,changes}
}
g.KnowledgeAid=Object.freeze({voices,lead,apparatus,adjacent,brokenStart,explainGap,rankGuesses,revise,validate,parseTable,build,authorProfile,analyse,gap,proofread,brief,label,summary,tokenize,phrase});
})(globalThis);

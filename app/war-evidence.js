'use strict';
// Evidence stays in the project. An identifier is an anchor, not corroboration.
globalThis.WarEvidence=(()=>{
 const fields={time:'时刻',people:'人数',note:'异说注记'};
 const key=/^[A-Z][A-Z0-9]{1,11}(?:\.\d+)?$/;
 const clock=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
 const unique=a=>Array.from(new Set(a));
 const clean=(s,n)=>typeof s==='string'&&s.length<=n&&!/[\u0000\u202a-\u202e\u2066-\u2069]/.test(s);
 const http=s=>{try{let u=new URL(s);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password&&!!u.hostname}catch{return false}};
 const pad=n=>String(n).padStart(2,'0');
 const fold=s=>s.normalize('NFKC').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
 const months={july:7,jul:7,juillet:7,juli:7,aug:8,august:8,aout:8,september:9,septembre:9,sept:9,sep:9,october:10,octobre:10,oktober:10,oct:10,okt:10,nov:11,november:11,novembre:11};
 const mname=Object.keys(months).join('|');
 function dates(s){
  const out=[],put=(m,d,y='1916')=>{
   let value=y+'-'+pad(+m)+'-'+pad(+d);
   if(+d>0&&+m>0&&+m<13&&+d<=new Date(Date.UTC(Number(y),Number(m),0)).getUTCDate())out.push(value);
   else out.push('日期待核');
  };
  const str=fold(s).replace(/\[(\d{4})\]/g,'$1').replace(/\b([789])bre\b/g,(_,m)=>['septembre','octobre','novembre'][m-7]);
  for(const m of str.matchAll(/(?:^|\D)(\d{4})(?:\s*年\s*|[./-])(\d{1,2})(?:\s*月\s*|[./-])(\d{1,2})(?!\d)/g))put(m[2],m[3],m[1]);
  for(const m of str.matchAll(/(?:^|[^\d./-])(\d{1,2})[./-](\d{1,2})[./-](\d{4}|16)(?!\d)/g))put(m[2],m[1],m[3]==='16'?'1916':m[3]);
  for(const m of str.matchAll(/(?:^|[^\d])(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]/g))put(m[1],m[2],str.match(/(\d{4})\s*年/)?.[1]);
  for(const m of str.matchAll(new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th|er|\\.)?\\s+('+mname+')\\b[., ]*(\\d{4})?','g')))put(months[m[2]],m[1],m[3]);
  for(const m of str.matchAll(new RegExp('\\b('+mname+')\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b[, ]*(\\d{4})?','g')))put(months[m[1]],m[2],m[3]);
  return unique(out);
 }
 // Interpret local clock notation only. Keep uncertainty and reporting context
 // on the passage, never shift calendar days or infer missing meridiems.
 const hourWords='zero une deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf vingt vingt-et-une vingt-deux vingt-trois'.split(' ');
 const germanHours='null ein zwei drei vier funf sechs sieben acht neun zehn elf zwolf dreizehn vierzehn funfzehn sechzehn siebzehn achtzehn neunzehn zwanzig einundzwanzig zweiundzwanzig dreiundzwanzig'.split(' ');
 const words=new Map([...hourWords,...germanHours].map((v,i)=>[v,i%24]).concat([['eins',1]]));
 const wordClock=new RegExp('\\b('+Array.from(words.keys()).sort((a,b)=>b.length-a.length).join('|')+')(?=\\s+(?:heures?|uhr)\\b)','g');
 const minutes=new Map(['zero','cinq','dix','quinze','vingt','vingt-cinq','trente','trente-cinq','quarante','quarante-cinq','cinquante','cinquante-cinq'].map((m,i)=>[m,i*5]));
 for(const [n,t] of [[20,'vingt'],[30,'trente'],[40,'quarante'],[50,'cinquante']]){
  for(let i=1;i<10;i++)minutes.set(t+(i===1?'-et-un':'-'+hourWords[i]),n+i);
 }
 const minuteWords=new RegExp('\\b(heures?|uhr) ('+[...minutes.keys()].sort((a,b)=>b.length-a.length).join('|')+')(?![a-z-])','g');
 function readings(s){
  const times=[],counts=[];
  let doubtful=false;
  const plain=fold(s);
  const t=plain.replace(/(\d{1,2})\s*1⁄2\s*(uhr|h(?:eures?)?)\b/g,'$1 $2 30')
   .replace(/\b(\d{1,2})\s*(h(?:eures?)?|uhr)\s*(1[/⁄]2|1[/⁄]4|3[/⁄]4)\b/g,(_,h,u,frac)=>h+' '+u+' '+(frac[0]==='3'?45:frac[2]==='4'?15:30))
   .replace(wordClock,word=>words.get(word))
   .replace(/\bapres[- ]midi\b/g,'apresmidi')
   .replace(/\b(midi|minuit)\b/g,(_,v)=>v==='midi'?'12 heures':'0 heures')
   .replace(minuteWords,(_,unit,v)=>unit+' '+minutes.get(v))
   .replace(/\b(halb|viertel nach|viertel vor)\s+([a-z]+|\d{1,2})(?:\s+uhr)?\b/g,(v,kind,value)=>{
    const n=words.get(value)??Number(value);
    if(!(n>=1&&n<=24))return v;
    const h=kind==='viertel nach'?n:n-1;
    if(n<=12&&!/\b(?:morgens|abends|vormittags|nachmittags|nachts)\b/.test(plain))doubtful=true;
    return h+' uhr '+(kind==='halb'?30:kind==='viertel vor'?45:15);
   });
  // Dot notation needs an hour marker. Do not consume dates, map scales,
  // decimal coordinates, invalid minutes or a trailing part of an invalid clock.
  const pattern=/(?:^|[^\da-z:./⁄])(\d{1,2})(?:\s*([:.])\s*(\d{2})(?:\s*(uhr|heures?|h)\b)?|\s*(h(?:eures?)?|uhr)\.?(?![a-z])(?:\s*(\d{1,2})(?!\d)|\s+(et demie?|et quart|moins le quart)\b)?|\s*[时時点](?:(?:\s*([0-9]{1,2})\s*分)|(半))?|(?=\s*[ap]\.?\s*m\.?\b))(?!\d)/g;
  for(const m of t.matchAll(pattern)){
   const before=t.slice(Math.max(0,m.index-24),m.index+1).trim(),after=t.slice(m.index+m[0].length).trimStart().replace(/^(?:min(?:uten|utes?)?)\b\.?\s*/,'');
   const ampm=after.match(/^([ap])\.?\s*m\b/);
   if(m[2]==='.'&&!m[4]&&!ampm&&!/^(?:nachm|vorm|morgens|abends)/.test(after))continue;
   if(m[5]&&!m[6]&&/^\d/.test(after)||m[2]&&/^[:.]\d/.test(after)){doubtful=true;continue}
   if(/(?:pendant|durant|depuis|duree de|seit|wahrend|dauer von|持续|历时)\s*$/.test(before)||/^(?:plus tard|auparavant|spater|lang\b|小时)/.test(after)){doubtful=true;continue}
   const quantity=m[6]&&/^(?:hommes?\b|mann\b|men\b|soldiers?\b|e(?:me)?\b|er\b|名|人|团|旅|军|师|营|连)/.test(after);
   let h=Number(m[1]),minute=quantity?0:Number(m[3]||m[6]||m[8]||0);
   if((m[5]&&!m[6]&&/^(?:moins|et |[a-z]+[ -](?:minute|minuten)|[a-z]+-)/.test(after))||/^⁄/.test(after))doubtful=true;
   if(h>23||minute>59){doubtful=true;continue}
   if(m[9]||m[7]?.startsWith('et dem'))minute=30;
   if(m[7]==='et quart')minute=15;
   const pm=ampm?.[1]==='p'||/^(?:nachm(?:ittags)?\b|abends\b|du soir\b|de l['’ ]apresmidi\b)/.test(after)||/(?:下午|晚上|傍晚|apresmidi[, ]*(?:a)?|nachm(?:ittags)?\.?|abends)\s*(?:um)?$/.test(before);
   const am=ampm?.[1]==='a'||/^(?:vorm(?:ittags)?\b|morgens\b|du matin\b)/.test(after)||/(?:凌晨|上午|morgens|vorm(?:ittags)?\.?)\s*(?:um)?$/.test(before);
   if((am||pm)&&(h>12||am&&pm))doubtful=true;
   if(pm&&h<12)h+=12;
   if(am&&h===12)h=0;
   if(m[7]==='moins le quart'){if(!h)doubtful=true;h=(h+23)%24;minute=45}
   if(/^nachts\b/.test(after)||/nachts$/.test(before))doubtful=true;
   times.push(pad(h)+':'+pad(minute));
  }
  for(const m of t.matchAll(/(?:^|[^\d])([1-9]\d{0,5})\s*(?:名|人(?!民)|men\b|soldiers\b|hommes?\b|mann\b)/g))counts.push(m[1]);
  const fuzzy=/约|左右|前后|大概|大致|不详|不明|推测|可能|据说|或许|待核|暂读|[?？]|未能|并非|并无|不曾|并未|不在|不是|疑为|\b(?:about|ca|circa|approx\w*|environ|vers|gegen|ungefahr|etwa|wohl|possibly|not|no|nicht|kein\w*|pas|peut-etre|probablement)\b/.test(t);
  const range=/\d:\d\d\s*(?:[左右前后许]|[-–—~])|[时点]\s*(?:许|后|前|至|到|[-~–—])|(?<!\d)\d{1,2}(?:[.:]\d\d)?\s*(?:至|到|[~–—])\s*\d|\d[,.]\d{3}\s*(?:人|名)|(?:至少|超过|不足|不到|余|多于|上限|下限)|\d+\s*[-–—]\s*\d+\s*(?:人|名|men)|(?:发令|接令|命令|预计|拟于|报称|预定|收到|收报|获报|报告|刊发|reported|orders?|prevu|meldung)/.test(t);
  const qualified=/\b(?:avant|apres|jusqu['’]a|entre|bis|zwischen|spatestens|fruhestens|vor|befehl\w*|gemeldet|befohlen|erhalten|eingang|ordre\w*|recu\w*|rapport\w*|signale\w*|le lendemain|veille|folgetag|vortag)\b/.test(t)||/\d\s*(?:h(?:eures?)?|uhr)\.?\s*(?:[–—~-]|a\s+\d)|\d\s*(?:a|und|ou|oder)\s*\d{1,2}\s*(?:h|uhr)/.test(t);
  const spansDays=/\b(?:nuit du|nacht (?:zum|vom)|lendemain|tag darauf|vom \d{1,2}\.?\s+(?:zum|bis)|du \d{1,2}\s+au \d{1,2})\b/.test(t);
  return {times:unique(times),counts:unique(counts),uncertain:doubtful||fuzzy||range||qualified||spansDays};
 }
 // A normalized label is a search aid, never a translation of the cited text.
 const aliases=[
  ['布沙韦讷','bouchavesnes(?:-bergen)?'],['拉贝林农场','(?:ferme (?:du )?)?bois labbe'],
  ['萨伊塞勒','sailly[- ]saillisel|saillisel'],['萨伊','sailly'],['朗库尔','rancourt'],
  ['弗雷日库尔','fregicourt'],['莫瓦勒','morval'],['孔布勒','combles'],['勒福雷','le forest'],
  ['格德壕','gird trench'],['格德支援壕','gird support'],['弗莱尔','flers'],['贝尔尼','berny(?:-en-santerre)?'],
  ['克莱里','clery(?:-sur-somme)?'],['蒂耶普瓦勒','thiepval'],['波济耶尔','pozieres'],
  ['莫尔帕','maurepas'],['穆凯农场','mouquet farm'],['阿尔贝','albert'],['佩龙','peronne']
 ].map(([name,p])=>[name,new RegExp('\\b(?:'+p+')\\b','g')]);
 function normalized(s){
  let t=fold(s);
  for(const [name,p] of aliases)t=t.replace(p,' '+name+' ');
  return t.replace(/(\d{1,3})\s*(?:eme|e|er|\.)\s*(?:r\.?\s*i\.?|regiment(?: d['’]infanterie)?|infanterie-regiment)\b/g,'第$1团')
   .replace(/\b(\d{1,3})\s*(?:eme|e|er)\s+(?:regiment (?:de )?)?zouaves\b/g,'第$1祖阿夫团')
   .replace(/第?(\d{1,3})[、和与](第?\d{1,3})((?:步兵|预备步兵|猎兵|预备|祖阿夫)?(?:师|旅|团|营|连))/g,'第$1$3、$2$3')
   .replace(/(\d{1,3})\s*(?:eme|e|er|\.)\s*(?:d\.?\s*i\.?|division|infanterie-division)\b/g,'第$1师')
   .replace(/(\d{1,3})\s*(?:eme|e|er|\.)\s*(?:c\.?\s*a\.?|corps|armeekorps)\b/g,'第$1军')
   .replace(/\b(?:i\.?\s*r\.?|infanterie-regiment)\s*(?:nr\.?)?\s*(\d{1,3})\b/g,'第$1团');
 }
 function unitCodes(s){
  // The first digit of 121 must never be dropped when looking up 21.
  const it=s.matchAll(/(?<!\d)([1-9]\d{0,2})(?:步兵|预备步兵|猎兵|预备|祖阿夫)?(集团军|殖民军|军(?!团)|师|旅|团|营|连)/g);
  return unique(Array.from(it,m=>m[1]+m[2]));
 }
 const actions=[
  ['进攻',/攻势|攻取|进攻|起攻|攻击|攻向|攻入|攻村|出击|突击|发动|出发|离开战壕|反攻|反击|attaqu|angriff/],
  ['占领',/推进至|推进到|占领|夺回|占有|获得|攻下|攻克|攻取|取得|攻占|占据|进入|进村|入村|控制|夺取|已占|收复|拿下|夺得|复占|parvenu|besetzt|genommen/],
  ['退出',/撤|回到出发壕|回到原线|退回|退却|退至|后退|赶回|逐出|击退|repli|ruckzug/],
  ['交接',/交接|接掌|接管|接防|换防|接替|接任|releve|ablos/],
  ['位置',/部署|位置|前沿|态势|防线|分布|分区|situation|stellung/],
  ['通报',/收到|据报|新消息|报告|汇报|来报|报称|电话|收报|获悉|接到|meldung|rapporte/],
  ['炮击',/炮击|炮火|轰击|轰炸|bombard/],
  ['到达',/到达|抵达|已到|达到|已达/],
  ['联络',/联络|接通|联系|会合|联结/],
  ['目标',/已到|达到|夺取|已占|占领|目标/],
  ['交战',/战斗|交战|受阻|反击|战壕/],
  ['侦察',/侦察|探察|reconnaissance|erkundung/],
  ['休整',/宿营|驻地|休整|休息/]
 ];
 const isMap=/航片|航空照片|专题图|图签|题注|图题|片缘|部署图|略图|附图|位置图|示意图|图幅|态势图/;
 const labels=t=>actions.filter(([,re])=>re.test(t)).map(([name])=>name);
 const specific=u=>!/[营连]$/.test(u);
 const intersects=(a,b)=>a.filter(v=>b.includes(v));
 function phrases(s){
  const all=new Set();
  for(const m of s.matchAll(/[\u3400-\u9fff]{3,}/gu)){
   const word=m[0];
   for(let i=0;i<=word.length-3;i++)all.add(word.slice(i,i+3));
  }
  return all;
 }
 function profile(r){
  const body=normalized(r.text||''),t=normalized([r.place,...r.units,body].join(' '));
  const names=unique([...r.names,...(r.place||'').split(/[、，；／·至]/)].map(fold)
   .filter(v=>v.length>=2&&!/^(?:德军|英军|法军|英法|前沿|战线|地段|村庄|全线|索姆河|阵地|第?\d+.*[团营军连师旅])$/.test(v)));
  return {r,t,body,names,units:unitCodes(t),acts:labels(body),time:readings(r.t).times,
    aliases:(r.alias||[]).map(fold).filter(v=>v.length>3),phrases:phrases(body),map:isMap.test(body)};
 }
 function fingerprint(r){return JSON.stringify([r.d,r.t,r.text,r.place,r.units,r.source,r.loc,r.url,r.count])}
 function makeIndex(rows){
  const byId=new Map(),byDay=new Map(),features=new Map(),freq=new Map();
  for(const r of rows){
   byId.set(r.id,r);
   if(!byDay.has(r.d))byDay.set(r.d,[]);
   byDay.get(r.d).push(r);
   const f=profile(r);features.set(r.id,f);
   for(const token of f.phrases)freq.set(token,(freq.get(token)||0)+1);
  }
  return {rows,byId,byDay,features,freq};
 }
 const clockValue=v=>Number(v.slice(0,2))*60+Number(v.slice(-2));
 function candidatesFor(index,s){
  const ds=dates(s);
  if(ds.length!==1||!index.byDay.has(ds[0]))return [];
  const text=normalized(s),plain=fold(s),units=unitCodes(text),act=labels(text),time=readings(s).times;
  const map=isMap.test(text),ranked=[];
  const snapshot=/文字前沿|前沿位置|态势图|部署图|日终态势|航片|航摄|位置图|夜间配置|图题核时/.test(text);
  const grouped=/多次|两次|再次|两轮|先后|几次/.test(text);
  const day=index.byDay.get(ds[0]).map(r=>index.features.get(r.id));
  const found=new Set();
  for(const {names} of day)for(const name of names)if(text.includes(name))found.add(name);
  const cleanNames=[...found].filter(n=>![...found].some(a=>a!==n&&a.includes(n)&&!text.split(a).join('').includes(n)));
  const strip=v=>v.replace(/第?\d{1,3}(?:步兵|预备步兵|猎兵|预备|祖阿夫)?(?:集团军|殖民军|军|师|旅|团|营|连)/g,' ')
    .replace(/德军|法军|英军|当日|日记|集团军|司令部|原图|战斗|行动|当时|攻击|进攻|占领/g,' ');
  const excerpt=phrases(strip(text));
  for(const f of day){
   const {r}=f;
   const name=f.names.find(v=>cleanNames.includes(v))||f.aliases.find(v=>plain.includes(v));
   const unit=intersects(units,f.units),strong=unit.filter(specific);
   const events=intersects(act,f.acts),clock=intersects(time,f.time);
   const mismatch=map!==f.map;
   // An adjacent sketch can describe the same unit without dating the action.
   const acrossMedia=mismatch&&(
    map&&strong.length&&/正文|略图|附图|右页|左页/.test(text)||
    f.map&&name&&/部署|位置|地段/.test(text)&&/位置图|部署图/.test(f.body)
   );
   const tokens=[...f.phrases].filter(t=>excerpt.has(t)&&!name?.includes(t)&&!cleanNames.some(n=>n.includes(t)));
   const rare=tokens.filter(t=>index.freq.get(t)<=8);
   const overlaps=rare.length>0||tokens.length>=2;
   const reason=[];
   if(name)reason.push(name);
   if(unit.length)reason.push(unit[0]);
   if(clock.length)reason.push(clock[0]);
   if(events.length)reason.push(events[0]);
   if(rare.length)reason.push(rare[0]);
   if(acrossMedia)reason.push('图文互参');

   const different=units.some(u=>specific(u)&&f.units.some(v=>v.replace(/^\d+/,'')===u.replace(/^\d+/,''))&&!f.units.includes(u))&&!strong.length;
   const noCommonEvent=act.length&&f.acts.length&&!events.length;
   const statsOnly=events.length===1&&['通报','位置','交战'].includes(events[0]);
   const diffTime=time.length&&f.time.length&&!clock.length;
   const phase=(time.some(t=>/^1[12]:/.test(t))&&/中午|午间/.test(r.t)||
    time.some(t=>/^0[5-9]:|^1[01]:/.test(t))&&/上午|晨间/.test(r.t)||
    time.some(t=>/^1[3-7]:/.test(t))&&/下午|午后/.test(r.t)||
    /拂晓|天亮|清晨/.test(text)&&/拂晓|天亮|清晨/.test(r.t)||
    /夜间|夜里|后半夜/.test(text)&&/夜间|夜里|后半夜/.test(r.t));
   const nearby=time.some(t=>f.time.some(u=>Math.abs(clockValue(t)-clockValue(u))<=45));
   const repeated=grouped&&/两次|先后|多次/.test(f.body);
   const counter=unit.length&&events.length>=1&&!statsOnly;
   const timeContext=events.length&&!statsOnly&&(clock.length||nearby||phase||repeated);
   const support=strong.length||name||overlaps||timeContext||counter;
   if(!support||!reason.length)continue;
   if(diffTime&&!nearby&&!events.length&&act.length&&!strong.length&&!acrossMedia)continue;
   // A description of a line hours later does not date an earlier operation.
   if(snapshot&&diffTime&&!f.map&&!/前沿|态势|日终/.test(f.body))continue;
   if(mismatch&&!strong.length&&!overlaps&&!acrossMedia)continue;
   if(noCommonEvent&&!strong.length&&!overlaps&&!clock.length&&!name)continue;
   if(!clock.length&&phase)reason.push('时段相近');
   const sequence=unit.length>=2&&overlaps;
   const laterReport=unit.some(u=>u.endsWith('营'))&&events.includes('退出')&&
    /撤|退回|回到出发壕/.test(text)&&/撤|退回|回到出发壕/.test(f.body);
   if(!name&&!unit.length&&!overlaps&&phase&&!clock.length&&!nearby&&
     units.length>1)continue;
   const landmark=(acrossMedia||name)&&['教堂','墓地','采石场','铁路','车站','磨坊','十字路口','农场','公路'].find(k=>text.includes(k)&&f.body.includes(k));
   if(landmark)reason.push(landmark);
   const rawScore=(name?6:0)+Math.min(strong.length,2)*5+(unit.length&&!strong.length?1:0)+
    Math.min(2,events.length)*2+Math.min(2,rare.length)*2+Math.min(tokens.length,4)+
    (clock.length?5:nearby?3:phase?3:0)-(noCommonEvent?1:0)-(mismatch?4:0)-(different&&!clock.length&&!name?1:0)-(diffTime&&!nearby&&events.length?2:0)+
    (repeated?3:0)+(counter?1:0);
   const score=acrossMedia||laterReport||sequence?Math.max(4,rawScore)+(landmark?4:0):rawScore+(landmark?2:0);
   if(score<4)continue;
   // Distinguish the action itself from subsequent situation reports, reactions
   // and statements of control. Co-location alone does not establish identity.
   const opposed=/反击|遭袭|受攻击|被迫后撤/.test(text)!==/反击|遭袭|受攻击|被迫后撤/.test(f.body);
   const inBody=name&&aliases.reduce((t,[key])=>key!==name&&key.includes(name)?t.split(key).join(' '):t,f.body).includes(name);
   const distinctContext=!!(act.length&&!f.acts.length&&!clock.length||
    snapshot&&!f.map&&!/前沿|态势|日终/.test(f.body)||
    !strong.length&&!clock.length&&(opposed||name&&!inBody&&act.length&&f.acts.length||
     /稍后才|此为收令|该时刻为|该钟点为/.test(f.body))||
    !strong.length&&!overlaps&&(
     /前一日|前日取得|发报时|战报|另有一次|又有一次/.test(text+' '+f.body)&&!clock.length||
     /侦察|炮击|轰击/.test(text+' '+f.body)&&!events.length
    )
   );
   const primary=!distinctContext&&!acrossMedia&&!(laterReport&&diffTime)&&!!(name||strong.length)&&!different&&!(diffTime&&!nearby&&act.length&&!strong.length)&&!mismatch&&!noCommonEvent&&
     !!(clock.length||strong.length&&name||events.length&&!statsOnly&&(!diffTime||overlaps)||overlaps||(!act.length&&!map&&(!f.acts.length||day.length===1)));
   ranked.push({id:r.id,why:'同日 · '+reason.join(' · '),score,related:!primary});
  }
  ranked.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
  // Ties are never treated as a unique anchor. Related passages are for reading only.
  const best=ranked[0]?.score;
  const result=ranked.filter((v,i)=>i<3&&v.score>=best-6);
  for(const hit of result){
   if(hit.score<best-2 || result.length>1&&hit.score<8)hit.related=true;
  }
  return result;
 }
 function assess(r,doc,excerpt,why){
  const day=dates(excerpt),{times,counts,uncertain}=readings(excerpt);
  const conflicts=[],blocks=[],offers={};
  if(day.some(d=>d!==r.d)||/(?:次日|翌日|跨日|\d日\s*(?:至|到|[-–—~])\s*\d+日)/.test(excerpt)){
   conflicts.push('日期不同或跨日');blocks.push('日期须核对');
  }
  if(!day.length)blocks.push('缺少对应日期');
  if(!/(?:^|\D)1916(?!\d)/.test(excerpt)&&!/\b\d{1,2}[./-]\d{1,2}[./-]16\b/.test(excerpt))blocks.push('年份未明');
  if(doc.type==='lead')blocks.push('线索或摘要未核原件');
  if(uncertain)blocks.push('含约数、范围、不确定或报告语气');
  const previous=readings(r.t).times;
  if(times.length>1)conflicts.push('同段多个钟点');
  if(counts.length>1)conflicts.push('同段多组人数');
  if(times.length&&previous.length&&times.some(v=>!previous.includes(v)))conflicts.push('时刻不同');
  if(counts.length&&r.count&&counts.some(v=>!(r.count.match(/\d+/g)||[]).includes(v)))conflicts.push('人数不同');
  const unit=unitCodes(normalized(excerpt)),units=unitCodes(normalized(r.units.join(' ')));
  // A regiment and its parent division can describe the same incident.
  // Compare numbers only at shared echelons. Still require a scope check.
  if(unit.length&&units.length){
   const level=u=>u.replace(/^\d+/,'');
   const same=unique(unit.map(level)).filter(k=>units.some(u=>level(u)===k));
   if(same.some(k=>!unit.some(u=>level(u)===k&&units.includes(u)))){
    conflicts.push('同级番号不同');blocks.push('核对部队归属');
   }else if(!same.length)blocks.push('所记部队层级不同，请核对行动范围');
  }
  if(r.supplement)blocks.push('旁证仅供对读，不改日内时刻与人数');
  if(doc.place&&r.place&&!r.place.includes(doc.place)&&!doc.place.includes(r.place)){conflicts.push('地名写法不同');blocks.push('请核对地段')}
  if(!blocks.length){
   if(times.length===1&&r.t!==times[0])offers.time=times[0];
   if(counts.length===1&&r.units.length===1&&counts[0]!==r.count.replace(/^\D+/,''))offers.people=counts[0];
  }
  if(doc.type!=='lead')offers.note='已并列此条异说';
  return {id:r.id,doc,excerpt,why,conflicts,blocks,offers,dates:day,times,counts};
 }
 // An anchor pinpoints a comparison. Ranked neighbours are not assertions of identity.
 // Do not carry a date across paragraphs or a source across PDF pages.
 function scan(index,docs,limit=1200){
  const matches=[],seen=new Set();let inspected=0,capped=false;
  outer:for(const doc of docs){
   let lines=doc.text.split(/[\r\n]+/);
   for(const line of lines){
    if(!line.trim())continue;
    if(++inspected>50000){capped=true;break outer}
    const s=(doc.context?'〔资料卡字段　'+doc.context+'〕　':'')+line.trim();
    const ids=unique(Array.from(s.matchAll(/(?:^|[^a-z0-9.])([A-Z][A-Z0-9]{1,11}(?:\.\d+)?)(?![a-z0-9]|\.\d)/gi),m=>m[1].toUpperCase()).filter(id=>index.byId.has(id)));
    // A confirmed lookup overrides incidental record-like text. Never apply
    // a field from an excerpt that also names a different record.
    const otherId=doc.target&&ids.some(id=>id!==doc.target);
    if(doc.target)ids.splice(0,ids.length,doc.target);
    const found=ids.length?unique(ids).filter(id=>index.byId.has(id)).map(id=>({
     id,why:id===doc.target?'手选记录':'编号相同',related:false
    })):candidatesFor(index,s);
    for(const {id,why,score,related} of found){
     const r=index.byId.get(id);
     const sig=JSON.stringify([id,doc.ref,s,doc.url,doc.type]);
     if(seen.has(sig))continue;
     seen.add(sig);
     if(matches.length>=limit){capped=true;break outer}
     const c=assess(r,doc,s,why);
     c.related=related;c.score=score;
     if(related){
      c.blocks.push('仅供检索，事件身份待核。请指定编号后再比对');
      c.offers={};
     }
     if(s.length>1800||otherId||unique(ids).length>1||found.length>1&&!ids.length){
      c.blocks.push(s.length>1800?'长段请截取原句':otherId?'原文另含其他编号，请核对并分录':'匹配多条，请指定原记录');
      delete c.offers.time;delete c.offers.people;
      if(s.length>1800||otherId)delete c.offers.note;
     }
     matches.push(c);
    }
   }
  }
  return {matches,capped};
 }
 // The queue must not label unverified search results as source disagreements.
 function significant(items,personal={}){
  const g=items.filter(c=>!c.related);
  return g.some(c=>c.conflicts.length||['time','people'].some(k=>c.offers[k]&&personal[k]&&c.offers[k]!==personal[k].value))||
   ['times','counts','dates'].some(k=>new Set(g.flatMap(c=>c[k])).size>1);
 }
 function ris(text){
  const list=[];let row=null,last='';
  for(let line of text.replace(/^\uFEFF/,'').split(/\r?\n/)){
   const m=line.match(/^([A-Z0-9]{2})\s+-\s?(.*)$/);
   if(m?.[1]==='TY'){row={};last='';continue}
   if(!row)continue;
   if(m?.[1]==='ER'){
    const title=row.TI||row.T1||row.CT;
    if(title){
     const doi=row.DO?.replace(/^https?:\/\/(?:dx\.)?doi\.org\//i,'')||'';
     const url=http(row.UR)?row.UR:/^10\.\d{4,9}\/\S+$/.test(doi)?'https://doi.org/'+doi:'';
     list.push({title:title.slice(0,320),detail:[row.AU||row.A1,row.PY||row.Y1,row.JO||row.T2||row.PB,doi,row.AB].filter(Boolean).join(' · ').slice(0,1500),url});
    }
    row=null;continue;
   }
   if(m){last=m[1];row[last]=[row[last],m[2].trim()].filter(Boolean).join(' · ').slice(0,2000)}
   else if(last&&line.trim())row[last]=(row[last]+' '+line.trim()).slice(0,2000);
  }
  return list;
 }
 // The portable file carries sources and a reversible decision journal, never executable HTML.
 const blank=()=>({v:1,docs:[],log:[]});
 function check(state){
  const bad=()=>{throw Error('兵棋校正记录或引文格式无效，未切换项目。')};
  if(!state||Object.keys(state).some(k=>!['v','docs','log'].includes(k))||state.v!==1||!Array.isArray(state.docs)||!Array.isArray(state.log)||state.docs.length>800||state.log.length>2500)bad();
  let size=0;
  for(const d of state.docs){
   if(!d||Object.keys(d).some(k=>!['ref','text','url','type','target'].includes(k))||!['lead','quote'].includes(d.type)||!clean(d.ref,700)||!d.ref.trim()||!clean(d.text,500000)||!d.text.trim()||!clean(d.url,1800)||(d.url&&!http(d.url))||!clean(d.target,32)||d.target&&!key.test(d.target)||d.context!=null||d.place!=null)bad();
   size+=d.text.length;
  }
  if(size>4000000)throw Error('本项目新增摘录超过 400 万字，请分册保存。');
  const undone=new Set();
  for(let i=0;i<state.log.length;i++){
   let e=state.log[i];
   if(!e||typeof e!=='object'||!clean(e.at,28)||!Number.isFinite(Date.parse(e.at)))bad();
   if(e.undo!=null){
    if(Object.keys(e).some(k=>k!=='undo'&&k!=='at'))bad();
    if(!Number.isInteger(e.undo)||e.undo<0||e.undo>=i||state.log[e.undo].undo!=null||undone.has(e.undo))bad();
    undone.add(e.undo);continue;
   }
   if(Object.keys(e).some(k=>!['id','field','value','ref','url','quote','at','base'].includes(k)))bad();
   if(!clean(e.id,32)||!key.test(e.id)||!clean(e.base,12000)||typeof e.field!=='string'||!Object.hasOwn(fields,e.field)||!clean(e.value,150)||!e.value.trim()||!clean(e.ref,700)||!e.ref.trim()||!clean(e.quote,1800)||!e.quote.trim()||!clean(e.url,1800)||e.url&&!http(e.url))bad();
   const v=readings(e.quote);
   if(e.field==='time'&&(!clock.test(e.value)||v.times.length!==1||v.times[0]!==e.value||v.uncertain))bad();
   if(e.field==='people'&&(!/^[1-9]\d{0,5}$/.test(e.value)||v.counts.length!==1||v.counts[0]!==e.value||v.uncertain))bad();
  }
  return state;
 }
 function active(state,index){
  const result=new Map(),undone=new Set(state.log.map(e=>e.undo));
  state.log.forEach((e,i)=>{
   if(e.undo!=null||undone.has(i))return;
   const r=index.byId.get(e.id);
   if(!r||fingerprint(r)!==e.base)return;
   if(e.field!=='note'&&assess(r,{type:'quote'},e.quote,'').offers[e.field]!==e.value)return;
   if(!result.has(e.id))result.set(e.id,{});
   result.get(e.id)[e.field]=e;
  });
  return result;
 }
 return Object.freeze({fields,key,http,dates,readings,makeIndex,assess,scan,significant,ris,blank,check,active,fingerprint});
})();

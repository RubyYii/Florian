'use strict';
// Evidence stays in the project. An identifier is an anchor, not corroboration.
globalThis.WarEvidence=(()=>{
 const fields={time:'时刻',people:'人数',note:'异说注记'};
 const key=/^[A-Z][A-Z0-9]{1,11}(?:\.\d+)?$/;
 const clock=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
 const date=/^1916-(?:0[789]|10|11)-\d\d$/;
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
  const str=fold(s);
  for(const m of str.matchAll(/(?:^|\D)(\d{4})(?:\s*年\s*|[./-])(\d{1,2})(?:\s*月\s*|[./-])(\d{1,2})(?!\d)/g))put(m[2],m[3],m[1]);
  for(const m of str.matchAll(/(?:^|[^\d./-])(\d{1,2})[./-](\d{1,2})[./-](\d{4}|16)(?!\d)/g))put(m[2],m[1],m[3]==='16'?'1916':m[3]);
  for(const m of str.matchAll(/(?:^|[^\d])(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]/g))put(m[1],m[2],str.match(/(\d{4})\s*年/)?.[1]);
  for(const m of str.matchAll(new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th|er|\\.)?\\s+('+mname+')\\b[., ]*(\\d{4})?','g')))put(months[m[2]],m[1],m[3]);
  for(const m of str.matchAll(new RegExp('\\b('+mname+')\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b[, ]*(\\d{4})?','g')))put(months[m[1]],m[2],m[3]);
  return unique(out);
 }
 function readings(s){
  const t=fold(s).replace(/\b(\d{1,2})[.](\d\d)\s*([ap]\.?\s*m\.?)(?![a-z])/g,'$1:$2 $3')
   .replace(/\b(\d{1,2})\s+uhr\s+(nachm\.?|nachmittags|abends)\b/g,'$1:00 pm')
   .replace(/\b(\d{1,2})\s*([ap])\.\s*m\./g, (v,h,a,i,str)=>str[i-1]===':'?v:h+':00 '+a+'m'),times=[],counts=[];
  for(const m of t.matchAll(/(?:^|[^\d:])([01]?\d|2[0-3])\s*(?:[:h]\s*([0-5]\d)(?!\d)|[时時点](?:\s*([0-5]?\d)\s*分|半)?(?!\d)|uhr\b)/g)){
   const i=m.index+m[0].indexOf(m[1]),before=t.slice(Math.max(0,i-8),i),after=t.slice(i+m[0].trimStart().replace(/^[^\d]/,'').length).trimStart();
   let h=+m[1];
   if(/下午|晚上|傍晚/.test(before)&&h<12)h+=12;
   if(/凌晨/.test(before)&&h===12)h=0;
   if(/^p\.?\s*m\.?\b/.test(after)&&h<12)h+=12;
   if(/^a\.?\s*m\.?\b/.test(after)&&h===12)h=0;
   times.push(pad(h)+':'+pad(m[2]||m[3]||(m[0].includes('半')?30:0)));
  }
  for(const m of t.matchAll(/(?:^|[^\d])([1-9]\d{0,5})\s*(?:名|人(?!民)|men\b|soldiers\b|hommes?\b|mann\b)/g))counts.push(m[1]);
  const fuzzy=/约|左右|前后|大概|大致|不详|不明|推测|可能|据说|或许|待核|[?？]|未能|并非|并无|不曾|并未|不在|不是|疑为|\b(?:about|circa|approx\w*|environ|vers|gegen|ungefahr|possibly|not|no|nicht|kein|pas)\b/.test(t);
  const range=/\d:\d\d\s*(?:[左右前后许]|[-–—~])|[时点]\s*(?:许|后|前|至|到|[-~–—])|\d(?:[.:]\d\d)?\s*(?:至|到|[~–—])\s*\d|\d[,.]\d{3}\s*(?:人|名)|(?:至少|超过|不足|不到|余|多于|上限|下限)|\d+\s*[-–—]\s*\d+\s*(?:人|名|men)|(?:报告|发令|接令|命令|预计|拟于|报称|reported|orders?|prevu|meldung)/.test(t);
  return {times:unique(times),counts:unique(counts),uncertain:fuzzy||range};
 }
 const unitCodes=s=>Array.from(s.matchAll(/(?:第)?(\d{1,3})(?:步兵|预备步兵)?(团|营|师|旅)/g),x=>x[1]+x[2]);
 function fingerprint(r){return JSON.stringify([r.d,r.t,r.text,r.place,r.units,r.source,r.loc,r.url,r.count])}
 function makeIndex(rows){
  const byId=new Map(),byDay=new Map();
  for(const r of rows){
   byId.set(r.id,r);
   if(!byDay.has(r.d))byDay.set(r.d,[]);
   byDay.get(r.d).push(r);
  }
  return {rows,byId,byDay};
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
  const unit=unitCodes(excerpt),units=unitCodes(r.units.join(' '));
  if(unit.length&&units.length&&!unit.some(u=>units.includes(u))){
   conflicts.push('番号不同');blocks.push('核对部队归属');
  }
  if(doc.place&&r.place&&!r.place.includes(doc.place)&&!doc.place.includes(r.place)){conflicts.push('地名写法不同');blocks.push('请核对地段')}
  if(!blocks.length){
   if(times.length===1&&r.t!==times[0])offers.time=times[0];
   if(counts.length===1&&r.units.length===1&&counts[0]!==r.count.replace(/^\D+/,''))offers.people=counts[0];
  }
  if(doc.type!=='lead')offers.note='已并列此条异说';
  return {id:r.id,doc,excerpt,why,conflicts,blocks,offers,dates:day,times,counts};
 }
 // Only match an explicit identifier or the same day AND a name or unit.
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
    if(doc.target)ids.push(doc.target);
    const candidates=new Map();
    for(const id of ids)if(index.byId.has(id))candidates.set(id,doc.target?'手选记录':'编号相同');
    if(!ids.length){
     const words=unitCodes(s),plain=fold(s);
     for(const d of dates(s)){
      for(const r of index.byDay.get(d)||[]){
       let hit=r.units.find(u=>u.length>=2&&s.includes(u));
       if(!hit&&words.length)hit=unitCodes(r.units.join(' ')).find(w=>words.includes(w));
       if(!hit)hit=r.names.find(v=>v.length>=2&&s.includes(v));
       if(!hit&&r.alias)hit=r.alias.find(v=>v.length>3&&plain.includes(fold(v)));
       if(hit)candidates.set(r.id,'同日 · '+hit);
      }
     }
    }
    for(const [id,why] of candidates){
     const r=index.byId.get(id);
     const sig=JSON.stringify([id,doc.ref,s,doc.url,doc.type]);
     if(seen.has(sig))continue;
     seen.add(sig);
     if(matches.length>=limit){capped=true;break outer}
     const c=assess(r,doc,s,why);
     if(s.length>1800||unique(ids).length>1||candidates.size>1&&!ids.length){
      c.blocks.push(s.length>1800?'长段请截取原句':'匹配多条，请指定原记录');
      delete c.offers.time;delete c.offers.people;
      if(s.length>1800)delete c.offers.note;
     }
     matches.push(c);
    }
   }
  }
  return {matches,capped};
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
 return Object.freeze({fields,key,http,dates,readings,makeIndex,assess,scan,ris,blank,check,active,fingerprint});
})();

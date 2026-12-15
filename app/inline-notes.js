// 注号只在阅读副本中替换。原图、文字层、校读稿和证据索引均保留。
(function(root){
 'use strict';
 const key=s=>s.normalize('NFKC').replace(/[^\d*†‡]/gu,'').replace(/^0+(?=\d)/,'');
 const token=/(?:\[\^?\d{1,3}\]|【\d{1,3}】|〔\d{1,3}〕|［\d{1,3}］|[（(]\d{1,3}[)）]|[⁰¹²³⁴⁵⁶⁷⁸⁹]{1,3}|[①-⑳]|\^\d{1,3}|\*{1,3}\)?|[†‡])/.source;
 const head=new RegExp('^(\\s*)(?:('+token+')[.:：]?|(\\d{1,3})(?:[.)、:：]|$|\\s+(?=\\S)))(?:\\s*)','u');
 const ref=new RegExp(token+'|(?<=[.!?。！？»”’])[ \\t]+\\d{1,3}(?=[ \\t]|$)|(?<=[\\p{L}.,!?;:»”’。！？；，）)〉」])\\d{1,3}(?![\\p{L}\\d])','gu');
 const rule=/^(?:[-―—_─⸻]{3,}|Fußnoten|Anmerkungen|Notes|Footnotes|脚注|注释)[：:]?$/iu;
 const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const style='color:#135e58;font-family:Georgia,&quot;Noto Serif SC&quot;,&quot;Songti SC&quot;,SimSun,serif;font-size:.94em';
 const cleanup=s=>s.replace(/[ \t]*\r?\n[ \t]*/g,' ').replace(/ +/g,' ').trim();
 const valid=(m,len)=>m&&Number.isInteger(m.from)&&Number.isInteger(m.to)&&m.from>=0&&m.to>=m.from&&m.to<=len&&m.to-m.from<=24
   &&typeof m.id==='string'&&(m.role==='year'?/^(?:[12]\d{3})?$/.test(m.id)&&m.to-m.from>=3&&m.to-m.from<=5:
     m.role==='break'?m.from===m.to&&!m.id:
     m.role==='join'?m.to>m.from&&!m.id:
     ['ref','def','edge','skip'].includes(m.role)&&(/^(?:[0-9]{1,3}|\*{1,3}|†|‡)$/.test(m.id)||(!m.id&&['edge','skip'].includes(m.role))));
 function yearMatches(p,m){
   const s=p.text.slice(m.from,m.to);
   if(!/^\d{3}(?:\d{2})?$/.test(s))return false;
   return !m.id||s.length===5&&[...s].some((_,i)=>s.slice(0,i)+s.slice(i+1)===m.id);
 }
 function marks(page){
   return Array.isArray(page.noteHints)&&page.noteHints.length<=400?page.noteHints.filter(m=>valid(m,page.text.length)&&(m.role!=='join'||/^[-\u00ad]?\r?\n$/.test(page.text.slice(m.from,m.to)))&&(m.role!=='year'||yearMatches(page,m))):[];
 }
 function validHints(p){return p.noteHints==null||Array.isArray(p.noteHints)&&marks(p).length===p.noteHints.length}
 function rebase(page,next){
   const old=page.text;
   if(!page.noteHints||old===next)return;
   let a=0,b=0;
   while(a<Math.min(old.length,next.length)&&old[a]===next[a])a++;
   while(b<Math.min(old.length,next.length)-a&&old[old.length-b-1]===next[next.length-b-1])b++;
   const delta=next.length-old.length;
   page.noteHints=marks(page).flatMap(m=>m.to<=a?[m]:m.from>=old.length-b?[{...m,from:m.from+delta,to:m.to+delta}]:[]);
 }
 // 文字层的基线和字号只用于定位上标，不往原文插入合成标记。
 function pdf(items){
   let all='';const spans=[];
   for(const v of items){
     if(typeof v.str!=='string')continue;
     const from=all.length;
     all+=v.str;
     if(v.str.trim())spans.push({from:from+v.str.length-v.str.trimStart().length,to:all.length-v.str.length+v.str.trimEnd().length,s:v.str.trim(),h:Math.abs(v.height),y:v.transform?.[5],x:v.transform?.[4]});
     if(v.hasEOL)all+='\n';
   }
   const trim=all.length-all.trimStart().length,text=all.trim(),hints=[];
   const marker=new RegExp('^(?:'+token+'|\\d{1,3})$','u');
   for(let i=0;i<spans.length;i++){
     const m=spans[i];if(!marker.test(m.s)||!m.h)continue;
     const prev=spans[i-1],next=spans[i+1],inline=v=>v&&m.h<=v.h*.89&&(m.y-v.y)>.12*v.h&&(m.y-v.y)<.88*v.h;
     const before=inline(prev)&&m.x>prev.x,after=inline(next)&&next.x>m.x;
     if(!before&&!after)continue;
     const id=key(m.s);
     if(id)hints.push({from:m.from-trim,to:m.to-trim,role:before?'ref':'def',id});
   }
   return {text,hints:hints.filter(v=>valid(v,text.length)).slice(0,400)};
 }
 function parse(p,index){
   const text=p.text||'',hints=marks(p);
   const out={text,index,refs:[],defs:[],edges:[],edits:[],pending:[],pairs:[],years:[],changes:hints.filter(m=>m.role==='year'||m.role==='join').sort((a,b)=>a.from-b.from)};
   const lines=Array.from(text.matchAll(/[^\n]+/g)).filter(m=>m[0].trim());
   for(const [i,line]of lines.entries()){
     const s=line[0],start=line.index,end=start+s.length;
     const layer=hints.filter(m=>m.role!=='join'&&m.from>=start&&m.from<=end);
     const lead=layer.find(m=>(m.role==='def'||m.role==='skip')&&!s.slice(0,m.from-start).trim());
     const opening=s.match(head);
     let def=null;
     if(layer.some(m=>m.role==='edge')||rule.test(s.trim()))out.edges.push(start);
     if(lead){
       def={from:start,to:lead.to,id:lead.id,high:true,scan:true};
     }else if(opening&&!layer.some(m=>m.role==='ref'&&m.from<start+opening[0].length)){
       const id=key(opening[2]||opening[3]),rest=s.slice(opening[0].length);
       const pageEnd=/^\s*\d+\s*$/.test(s)&&i>=lines.length-3&&lines.slice(i+1).every(v=>/^\s*\d+\s*$/.test(v[0]));
       if(id&&!pageEnd&&!/^\s*\d+\.\d/.test(s)&&(rest.trim()||i+1<lines.length))def={from:start,to:start+opening[0].length,id,high:!!opening[2]};
     }
     if(def)out.defs.push({...def,line:i});
     for(const m of layer)if(m.role==='ref')out.refs.push({...m,scan:true,line:i});
     const masked=s.replace(/【注释：[^】]*】/gu,m=>' '.repeat(m.length));
     for(const m of masked.matchAll(ref)){
       const from=start+m.index,to=from+m[0].length,t=m[0];
       if(def&&from<def.to||layer.some(v=>v.role!=='edge'&&from<=v.to&&to>=v.from))continue;
       if(/^\s*\d/.test(t)){
         if(/(?:\d[.,:]|\b(?:S|Bd|Nr|Vol|pp?|Fig|Anm|Kap|Abs|Art|No|vgl|Bl|Abb)\.)$/iu.test(s.slice(Math.max(0,m.index-12),m.index))||/^[.,:–—-]\d/.test(s.slice(m.index+t.length)))continue;
       }
       out.refs.push({from,to,id:key(t),line:i,strong:!/^\s*\d/.test(t)});
     }
   }
   out.refs.sort((a,b)=>a.from-b.from);
   return out;
 }
 function group(list){
   const by=new Map();
   for(const v of list){if(!by.has(v.id))by.set(v.id,[]);by.get(v.id).push(v)}
   return by;
 }
 // 对开扫描件按原阅读顺序分栏。切分只发生在副本，跳转仍使用完整转写中的位置。
 function analyze(pages){
   if(!pages.some(p=>Array.isArray(p.noteHints)&&p.noteHints.some(m=>m?.role==='break')))return matchPages(pages);
   const parts=[],offsets=[];
   for(const [page,p]of pages.entries()){
     const marksOnPage=marks(p),text=p.text||'';
     const cuts=Array.from(new Set(marksOnPage.filter(m=>m.role==='break'&&m.from>0&&m.from<text.length&&text[m.from-1]==='\n').map(m=>m.from))).sort((a,b)=>a-b);
     let pos=0;
     for(const end of [...cuts,text.length]){
       parts.push({text:text.slice(pos,end),noteHints:marksOnPage.filter(m=>m.role!=='break'&&m.from>=pos&&m.from<end&&m.to<=end).map(m=>({...m,from:m.from-pos,to:m.to-pos}))});
       offsets.push({page,pos});pos=end;
     }
   }
   const result=pages.map((p,index)=>({index,text:p.text,plain:'',html:'',pairs:[],pending:[],years:[]}));
   for(const [k,part]of matchPages(parts,offsets).entries()){
     const {page,pos}=offsets[k],dest=result[page];
     for(const entry of part.pairs){
       const orig=offsets[entry.origin];
       dest.pairs.push({...entry,from:entry.from+pos,to:entry.to+pos,origin:orig.page,at:entry.at+orig.pos,end:entry.end+orig.pos});
     }
     for(const key of ['pending','years'])for(const m of part[key])dest[key].push({...m,from:m.from+pos,to:m.to+pos});
     for(const key of ['plain','html']){
       if(dest[key]&&part[key]&&!dest[key].endsWith('\n'))dest[key]+='\n\n';
       dest[key]+=part[key];
     }
   }
   return result;
 }
 function matchPages(pages,offsets){
   const all=pages.map(parse);
   for(const [i,p]of all.entries()){
     const prev=offsets&&offsets[i]?.page===offsets[i-1]?.page?null:all[i-1],next=offsets&&offsets[i]?.page===offsets[i+1]?.page?null:all[i+1],ids=new Map();
     for(const r of p.refs)if(!ids.has(r.id))ids.set(r.id,r.from);
     const prevIds=new Set(prev?.refs.map(r=>r.id)||[]);
     const first=p.defs.find(d=>d.scan||ids.get(d.id)<d.from||
       prevIds.has(d.id)&&d.line<3&&!ids.has(d.id)||d.high&&p.edges.some(a=>a<=d.from));
     if(!first){
       p.defs=[];
       p.refs=p.refs.filter(r=>r.strong||r.scan||next?.defs.some(d=>d.id===r.id&&d.line<3));
       continue;
     }
     // 注区中有些脚注的正文标号已被遮盖。保留这些条目，不能把它们拼到上一条。
     const before=p.defs.filter(d=>d.from<first.from);
     let start=first.from;
     const lastBody=p.refs.filter(r=>r.from<first.from).at(-1)?.from??-1;
     for(const d of before.reverse()){
       if(d.from<=lastBody||!d.high)break;
       start=d.from;
     }
     p.defs=p.defs.filter(d=>d.from>=start);
     const edge=p.edges.filter(x=>x<=start).at(-1);
     p.start=edge??start;
     p.refs=p.refs.filter(r=>r.from<p.start);
     if(edge!=null&&edge<start){
       const gap=p.text.slice(edge,start).trim();
       if(gap&&!rule.test(gap))p.pending.push({id:'',reason:'无编号的续注或段落，原位保留',from:edge,to:start});
       else p.separator={from:edge,to:start};
     }
     for(const [k,d]of p.defs.entries()){
       let end=p.defs[k+1]?.from??p.text.length;
       if(!p.defs[k+1]){
         const tail=p.text.slice(d.to);
         const stop=tail.search(/\n[ \t]*(?:[-–—]?\s*\d{1,5}\s*[-–—]?|(?:PDF\s*)?第\s*\d+\s*页|[-_─]{3,})[ \t]*(?=\n|$)/iu);
         if(stop>=0)end=d.to+stop;
         const split=p.text.slice(d.to,end).search(/\n[ \t]*\n[ \t]*(?=[^\n])/);
         if(split>=0&&!d.scan)end=d.to+split;
       }
       while(end>d.to&&/\s/u.test(p.text[end-1]))end--;
       d.end=end;
       let pos=d.to,content='';d.years=[];
       for(const m of p.changes){
         if(m.from<pos||m.to>end)continue;
         if(m.role==='join'){content+=p.text.slice(pos,m.from);pos=m.to;continue}
         const old=p.text.slice(m.from,m.to);
         content+=p.text.slice(pos,m.from)+(m.id||'〔年份待核，原识别 '+old+'〕');pos=m.to;
         d.years.push({...m,old,note:d.id});
       }
       d.content=cleanup(content+p.text.slice(pos,end));
     }
   }
   const used=new Set(),groups=all.map(p=>group(p.defs));
   for(const [i,p]of all.entries()){
     const lookup=groups[i],after=offsets&&offsets[i]?.page===offsets[i+1]?.page?null:groups[i+1];
     let expanded=0;
     for(const r of p.refs){
       let target=p,defs=lookup.get(r.id)||[];
       if(!defs.length&&after?.has(r.id)&&!all[i+1].refs.some(v=>v.id===r.id)){
         const list=after.get(r.id);
         if(list.every(v=>v.line<=2||v.scan)){defs=list;target=all[i+1]}
       }
       if(defs.length!==1||!defs[0].content){
         if(r.strong||r.scan||defs.length)p.pending.push({id:r.id,from:r.from,to:r.to,reason:defs.length>1?'同号脚注不止一条':'未找到唯一的注文'});
         continue;
       }
       const d=defs[0];
       if(!d.id||d.end<=d.to)continue;
       if((expanded+=d.content.length)>200000){
         p.pending.push({id:d.id,reason:'重复引注过长，保留原编号',from:r.from,to:r.to});continue;
       }
       const pair={from:r.from,to:r.to,id:d.id,text:d.content,origin:target.index,at:d.from,end:d.end};
       p.pairs.push(pair);p.edits.push(pair);used.add(d);
     }
   }
   for(const p of all){
     for(const d of p.defs){
       if(used.has(d)){
         p.edits.push({from:d.from,to:d.end});
         for(const m of d.years){
           if(m.id)p.years.push(m);
           else p.pending.push({id:d.id,from:m.from,to:m.to,year:true,reason:'年份读作 '+m.old+'，请对照原页'});
         }
       }
       else p.pending.push({id:d.id,from:d.from,to:d.end,reason:d.id?'缺少唯一的引用位置，原位保留':'注号不清，原位保留'});
     }
     if(p.separator&&p.defs.every(d=>used.has(d)))p.edits.push(p.separator);
     for(const m of p.changes)if(m.role==='join')p.edits.push({from:m.from,to:m.to});
     p.edits.sort((a,b)=>a.from-b.from);
     let pos=0;const chunks=[];
     for(const e of p.edits){
       if(e.from<pos)continue;
       const part=p.text.slice(pos,e.from);
       chunks.push(e.text?part.trimEnd():part);
       if(e.text)chunks.push(e);
       pos=e.to;
     }
     chunks.push(p.text.slice(pos));
     const join=rich=>chunks.map(s=>{
       if(typeof s==='string')return rich?esc(s):s;
       const note='【注释：'+s.text+'】';
       return rich?'<span style="'+style+'" title="原注 '+esc(s.id)+' · 第 '+(s.origin+1)+' 页" data-note="'+esc(s.id)+'">'+esc(note)+'</span>':note;
     }).join('').replace(/\n(?:[ \t]*\n){2,}/gu,'\n\n').trim();
     p.plain=p.edits.length?join(false):p.text;p.html=p.edits.length?join(true):esc(p.text);delete p.edits;
   }
   return all;
 }
 root.InlineNotes=Object.freeze({analyze,pdf,rebase,marks,validHints,style});
})(typeof window==='undefined'?globalThis:window);

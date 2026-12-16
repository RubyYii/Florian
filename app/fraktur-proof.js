// 只提出复核位置。同形字、近形字、连字及排版错误都不批量改写。
(()=>{
'use strict';
const groups=[
 ['ſ / s / f',['ſ','s','f','ﬅ','ﬆ']],
 ['K / R / N',['K','R','N']],
 ['O / D',['O','D']],
 ['b / d',['b','d']],
 ['E / G',['E','G']],
 ['W / M',['W','M']],
 ['k / f',['k','f']],
 ['n / u / m',['n','u','m','rn','nn']],
 ['h / b',['h','b']],
 ['d / v',['d','v']],
 ['e / c',['e','c']],
 ['ch / ck',['ch','ck','<','>','‹','›','«','»','c<','<h','ſch']],
 ['tz / ß',['tz','ß','ſz','ſs']],
 ['I / J / 1',['I','J','1','l','|','Ⅰ','Ⅱ','Ⅲ','ꝛ']],
 ['O / 0',['O','0']],
 ['V / B',['V','B']],
 ['附标与元音',['a','ä','o','ö','u','ü','A','Ä','O','Ö','U','Ü']],
 ['其他数字',['2','3','4','7','Z','S','5','8','B']],
 ['i / j',['i','j']],
 ['u / v',['u','v']],
 ['ſ / l / t',['ſ','l','t']],
 ['F / S',['F','S']],
 ['a / o',['a','o']],
 ['U / V',['U','V']],
 ['C / G / O / Q',['C','G','O','Q']],
 ['P / B',['P','B']],
 ['H / N',['H','N']],
 ['U / A',['U','A']],
 ['T / F',['T','F']],
 ['cl / d',['cl','d']],
 ['r / v',['r','v']],
 ['a / e',['a','e']],
 ['c / o',['c','o']],
 ['i / l',['i','l']],
 ['ſ / h',['ſ','h']],
 ['1 / 7',['1','7']],
 ['0 / 6 / 9',['0','6','9']],
 ['ß / ss',['ß','ss','ſſ','ſs']],
 ['元音写法',['ä','ae','ö','oe','ü','ue','Ä','Ae','Ö','Oe','Ü','Ue']],
 ['ſch / sch',['ſch','sch','ſh','sh']],
 ['连笔 fi / fl / ff',['fi','fl','ff','ſi','ſl','ſf','ﬀ','ﬁ','ﬂ']],
 ['大小写',[]]
];
const C=s=>s.normalize('NFC').replaceAll('ﬅ','ſt').replaceAll('ﬆ','st').replaceAll('ﬀ','ff').replaceAll('ﬁ','fi').replaceAll('ﬂ','fl').replaceAll('ﬃ','ffi').replaceAll('ﬄ','ffl');
const bare=s=>s.replace(/^[.,;:!?"'„“”…‚‘’()\[\]{}]+|[.,;:!?"'„“”…‚‘’()\[\]{}]+$/gu,'');
const clusters=groups.flatMap(([,g],k)=>g.some(t=>t.length>1)?[k]:[]);
function classify(a,b){
 const x=bare(C(a)),y=bare(C(b));
 if(x===y)return [];
 let i=0,j=0;
 while(i<x.length&&i<y.length&&x[i]===y[i])i++;
 while(j<x.length-i&&j<y.length-i&&x.at(-1-j)===y.at(-1-j))j++;
 const l=x.slice(i,x.length-j),r=y.slice(i,y.length-j);
 const hit=[];
 for(let k=0;k<groups.length-1;k++){
  const g=groups[k][1];
  if(g.includes(l)&&g.includes(r))hit.push(k)
 }
 // 去掉相同前后缀时可能连同 ch / ck 的 c 或 rn / nn 的 n 一起去掉。
 for(const k of clusters){
  if(hit.includes(k))continue;
  const g=groups[k][1];
  for(let u=0;u<=Math.min(i,2);u++)for(let v=0;v<=Math.min(j,2);v++){
   if((u||v)&&g.includes(x.slice(i-u,x.length-j+v))&&g.includes(y.slice(i-u,y.length-j+v))&&!hit.includes(k))hit.push(k)
  }
 }
 if(x.toLowerCase()===y.toLowerCase())hit.push(groups.length-1);
 if((/[<>‹›«»]/.test(l+r)||['ch','ck'].includes(l+r)||l+r==='h'&&x[i-1]==='c'||l+r==='k'&&x[i-1]==='c')&&!hit.includes(11))hit.push(11);
 if(/^[1Il|]+$/u.test(l+r)&&l&&r&&!hit.includes(13))hit.push(13);
 if(!hit.length&&l.length===r.length&&l.length<=32)for(let k=0;k<l.length;k++){
  if(l[k]!==r[k])groups.slice(0,-1).forEach(([,g],n)=>{if(g.includes(l[k])&&g.includes(r[k])&&!hit.includes(n))hit.push(n)})
 }
 return hit
}
function tokens(r){
 if(window.ScriptProof)return window.ScriptProof.tokens(r).map(t=>({...t,fold:C(t.text).toLowerCase().replaceAll('ſ','s').replace(/[^\p{L}\p{N}\p{M}<>]/gu,'')}));
 const map=new Map((r.words||[]).map(w=>[w.start,w]));
 return [...r.text.matchAll(/\S+/gu)].map(m=>{
  const start=m.index,end=start+m[0].length,w=map.get(start);
  const box=w&&w.end===end&&w.text===m[0]?w.box:null;
  return {text:m[0],start,end,box,fold:C(m[0]).toLowerCase().replaceAll('ſ','s').replace(/[^\p{L}\p{N}<>]/gu,'')}
 })
}
// 词序对齐，将页内删词与替换分开。对过长输入限制矩阵，避免错误地用行号硬配。
function align(left,right){
 const P=window.ScriptProof,key=P?.lang(left.code)||'deu',gset=P?.tables[key]||groups;
 const a=tokens(left),b=tokens(right),m=a.length,n=b.length;
 if(m+n>11000||m*n>7500000)throw Error('本页过长，请按左右栏分开双读。');
 const back=new Uint8Array((m+1)*(n+1));
 let prev=Float64Array.from({length:n+1},(_,i)=>i),next=new Float64Array(n+1);
 for(let i=1;i<=m;i++){
  next[0]=i;const u=a[i-1];
  for(let j=1;j<=n;j++){
   const v=b[j-1];
   let cost=u.text===v.text ? 0 : u.fold===v.fold ? .16 : (u.fold[0]===v.fold[0]||u.fold.slice(-2)===v.fold.slice(-2)) ? .84 : 1.24;
   if(u.box&&v.box){
    const [x1,y1,x2,y2]=u.box,[l,t,r,d]=v.box;
    const overlap=Math.max(0,Math.min(x2,r)-Math.max(x1,l))*Math.max(0,Math.min(y2,d)-Math.max(y1,t));
    const total=Math.min((x2-x1)*(y2-y1),(r-l)*(d-t));
    if(overlap/total>.5)cost*=.42;
    else if(!overlap)cost+=2.2
   }
   const diag=prev[j-1]+cost,up=prev[j]+1,lt=next[j-1]+1;
   const dir=diag<=up&&diag<=lt?1:up<lt?2:3;
   next[j]=dir===1?diag:dir===2?up:lt;back[i*(n+1)+j]=dir
  }
  [prev,next]=[next,prev]
 }
 const rows=[];
 let i=m,j=n;
 while(i||j){
  const dir=!i?3:!j?2:back[i*(n+1)+j];
  const u=dir===3?null:a[--i],v=dir===2?null:b[--j];
  const x=u?.text||'',y=v?.text||'',gap=!u||!v,diff=x!==y;
  const tag=gap?[]:gset===groups?classify(x,y):P.classify(x,y,key);
  const word=key==='kor'?P.parts(x+' '+y):x+' '+y;
  const risk=gset.map(([,g],k)=>g.some(c=>word.includes(c))?k:-1).filter(k=>k>=0);
  const priority=tag.some(k=>gset!==groups||k<6)?0:tag.length?1:gap?3:diff?2:4;
  rows.push({a:u,b:v,tag,risk,priority,diff,gap})
 }
 return rows.reverse()
}
function bind($,ticket,api){
 const root=$('proof');root.className='proof-desk';
 let live=null,source=null,results=null,rows=[],selected=null,seen=new Set(),adopted=null,mapped=new Map(),scan=null;
 const mk=(t,s,c)=>el(t,s,c),btn=(s,fn,c)=>{const b=mk('button',s,c);b.type='button';b.onclick=fn;return b};
 const S=ScriptProof;
 let language='deu',menu=groups,face='BookFace',activePair='',retryJob=null;
 const top=mk('div',null,'pr-row pr-tools'),status=mk('div','','pr-small'),panel=mk('div',null,'pr-panel');
 status.setAttribute('role','status');status.id='pr-msg';
 const run=btn('花体双读',runOCR,'pr-go'),stop=btn('停止',()=>{if(live)live.abort()});
 const pair=mk('select'),caption=mk('div',null,'pr-guide'),reopenChart=k=>{
   Alphabet.show(k);const a=rootEl('alphabet');a.open=true;a.scrollIntoView({block:'start'})
 };
 pair.id='pr-pair';pair.setAttribute('aria-label','花体双读语言和书体');
 for(const [id,name] of [['dual','按语种与字系'],['old','旧语与现代语对照'],['black','哥特印刷与语种对照']]){
   const g=mk('optgroup');g.label=name;
   for(const [k,l] of Object.entries(S.pairs))if(k.split('-')[0]===id)g.append(new Option(S.pairTitle(k).replace(/\s*·?\s*双读$/,''),k));
   pair.append(g)
 }
 const link=btn('查易混字',()=>reopenChart(S.lang(S.pairs[pair.value]?.[0]||$('lang').value)));
 link.id='pr-lookup';run.id='pr-run';stop.id='pr-stop';stop.hidden=panel.hidden=true;
 const mode=mk('select'),tip=mk('div','难页建议框选 3–12 行。减墨会削弱细笔画，须另核星号和变音点。','pr-small');
 mode.id='pr-mode';mode.setAttribute('aria-label','双读取图方式');
 mode.add(new Option('常规双读',''));DetailOCR.labels.forEach((label,i)=>mode.add(new Option(label,String(i))));
 mode.onchange=()=>{tip.hidden=mode.value===''};
 const describe=s=>s.radius==null?PageInk.describe(s.ink):DetailOCR.labels[s.radius]+(s.ink?.cropped?' · 选区':' · 整页');
 top.append(pair,mode,run,stop,link);root.append(top,caption,tip,status,panel);
 const bidi=text=>{const b=mk('bdi',text);b.dir='auto';return b};
 function guide(){
   const codes=S.pairs[pair.value],ink=document.getElementById('ink-run');
   caption.replaceChildren();run.hidden=link.hidden=!codes;if(ink)ink.hidden=!codes;
   const languageCodes={deu:'de',lat:'la',ita:'it',rus:'ru',fra:'fr',nor:'no',nld:'nl',pol:'pl',spa:'es',por:'pt',jpn:'ja',eng:'en',ell:'el',ara:'ar',fas:'fa',chi:'zh',kor:'ko'};
   $('text').lang=languageCodes[S.lang($('lang').value)]||'';
   const direction=S.rtl($('lang').value)||S.vertical($('lang').value);
   $('layout').querySelector('[value="columns"]').textContent=direction?'双栏 · 先右后左':'双栏 · 先左后右';
   if(!codes){caption.textContent='自选语言包请用上方单稿 OCR，或在此选择内置双读语言。';return}
   const key=S.lang(codes[0]),[letters,cue]=S.examples[key];
   const tag=mk('b',S.names[codes[0]]+' ＋ '+S.names[codes[1]]);
   caption.append(tag,'　',bidi(letters),'　',cue);
   if(codes.includes('latin'))caption.append(' 拉丁字系首次载入较慢。');
   if(S.vertical(codes[0]))caption.append(' 竖排正文从右向左查栏。');
   if(S.rtl(codes[0])||S.vertical(codes[0])||S.east(codes[0]))caption.append(' 此排版请手动核注号。');
 }
 function choose(key,send){
   pair.value=key;
   if(send&&S.pairs[key]){
      $('lang').value=S.pairs[key][0];$('lang').dispatchEvent(new Event('change'));
   }
   guide()
 }
 pair.onchange=()=>choose(pair.value,true);
 $('lang').addEventListener('change',()=>choose(S.select($('lang').value,pair.value),false));
 choose(S.select($('lang').value),false);
 const filter=mk('select'),find=mk('input'),sort=mk('select'),list=mk('div',null,'pr-list'),detail=mk('div',null,'pr-detail'),total=mk('p',null,'pr-small'),nav=mk('div',null,'pr-row'),tools=mk('div',null,'pr-row'),stats=mk('p',null,'pr-small'),choice=mk('div',null,'pr-row');
 filter.id='pr-kind';sort.id='pr-group';find.id='pr-find';find.type='search';find.placeholder='查词或字符';find.setAttribute('aria-label','检索两份识别稿');
 filter.setAttribute('aria-label','两份识别结果的关系');sort.setAttribute('aria-label','筛选字形');
 for(const [value,name] of [['urgent','优先复核'],['diff','全部分歧'],['number','数字及章号'],['core','六组重点分歧'],['same','同读有疑点'],['equal','全部同读'],['all','整页逐词'],['doubt','只看存疑'],['done','已处理']])opt(filter,value,name);
 opt(filter,'body','正文读法分歧');opt(filter,'form','字形或标点分歧');opt(filter,'gap','仅一稿有字');opt(filter,'low','低分同读');
 const order=mk('select');order.id='pr-order';order.setAttribute('aria-label','复核次序');
 opt(order,'score','同级低分优先');opt(order,'rank','原优先级');opt(order,'page','原文顺序');
 nav.append(filter,sort,order,find);
 function refreshMenu(){
   menu=S.tables[language]||groups;sort.replaceChildren();opt(sort,'','全部字形');
   menu.forEach(([name],i)=>opt(sort,i,name));
   filter.querySelector('[value="core"]').textContent=language==='deu'?'六组重点分歧':'本语种易混分歧'
 }
 refreshMenu();
 const review=mk('details'),summary=mk('summary','查看两份原始 OCR，选择转写底稿'),raw=[];
 review.append(summary);
 for(let i=0;i<2;i++){
  const r=mk('textarea');r.readOnly=true;r.rows=5;raw.push(r);
  const name=['A · 德语旧字形','B · 通用 Fraktur'][i];r.setAttribute('aria-label',name);
  const use=btn('以 '+(i?'B':'A')+' 为底稿',()=>adopt(i));use.id='pr-adopt-'+i;review.append(mk('b',name),r,use)
 }
 const download=btn('导出本页复核记录',()=>{if(fresh())saveJSON({kind:language==='deu'?'fraktur-review-v1':'script-review-v1',language,order:order.value,sha256:api.hash(),page:api.page().pdf,settings:results.settings,models:results.map(r=>({code:r.code,text:r.text})),pending:api.pending(),uncovered:source.uncovered||[],pairs:rows.map(r=>({a:r.a,b:r.b,tags:r.tag.map(i=>menu[i][0]),category:r.kind,alerts:r.alerts||[],priority:r.rank,decision:r.decision||null})),notice:'识别结果和人工处理记录，仅为校勘线索。'},'校读-第'+api.page().pdf+'页.json')});download.id='pr-export';
 const collapse=btn('收起复核',()=>{panel.hidden=true;reopen.hidden=false}),reopen=btn('继续复核',()=>{panel.hidden=false;reopen.hidden=true});reopen.hidden=true;top.append(reopen);
 tools.append(download,collapse);
 const stale=mk('p','当前显示的是上次设置的结果。可导出旧记录，或恢复设置后继续校读。','ink-stale');
 stale.hidden=true;
 const digits=btn('核对数字',()=>{filter.value='number';sort.value=find.value='';selected=null;paint()});
 digits.id='pr-digits';
 const back=btn('调回识别时的设置',async()=>{try{if(fresh()){if(activePair)choose(activePair,true);mode.value=String(results.settings.radius??'');mode.onchange();await PageInk.restore(results.settings);sync()}}catch(e){warn(e.message)}});
 const coverage=mk('div',null,'rc-cover');
 const lookup=btn('查本稿字表',()=>reopenChart(language));lookup.id='pr-viewchart';
 const scoreHint=mk('small','分数只用于安排复核顺序。手写和残损字请回看原件。','pr-note');
 const short=mk('div',null,'pr-row');short.append(digits,lookup);
 panel.append(stale,back,stats,review,coverage,short,nav,scoreHint,total,list,detail,choice,tools);
 function sync(){
   const changed=!!results&&(source?.signature!==PageInk.signature()||!!activePair&&pair.value!==activePair);
   stale.hidden=back.hidden=!changed;
   for(const e of review.querySelectorAll('button'))e.disabled=changed;
   choice.inert=changed;
 }
 $('ink').addEventListener('inkchange',sync);
 pair.addEventListener('change',sync);$('lang').addEventListener('change',sync);
 function reset(){
  retryJob?.abort();retryJob=null;live?.abort();live=null;panel.inert=false;scan=null;coverage.replaceChildren();
  source=results=selected=adopted=null;seen.clear();mapped.clear();rows=[];list.replaceChildren();detail.replaceChildren();choice.replaceChildren();
  raw.forEach(r=>r.value='');run.disabled=false;panel.hidden=reopen.hidden=stop.hidden=true;review.open=false;
  mode.value='';mode.onchange();activePair='';mode.disabled=pair.disabled=$('lang').disabled=false;status.textContent='在本机对读两稿。先查易混处，核实后逐处采用。'
 }
 function fresh(){return source&&source.canvas===$('paper').querySelector('canvas')&&ticket()===source.ticket&&source.page===api.page()}
 function warn(msg){status.textContent=msg;notify(msg,true)}
 function mapDraft(){
  adopted=null;mapped.clear();
  if(!results)return;
  const text=api.page().text;
  if(!text.trim())return;
  for(const changes of [false,true])for(const [i,m] of results.entries()){
   if(!changes&&m.text!==text)continue;
   let end=0,built='';const temp=new Map();
   for(const row of rows){
    const t=i?row.b:row.a;if(!t)continue;
    built+=m.text.slice(end,t.start);
    const word=changes&&row.replacement?row.replacement:t.text;
    temp.set(row,{start:built.length,end:built.length+word.length,word});
    built+=word;end=t.end;
   }
   if(built+m.text.slice(end)===text){mapped=temp;adopted=i;return}
  }
 }
 function adopt(i){
  if(!fresh()||source.signature!==PageInk.signature()||activePair&&activePair!==pair.value||!results?.[i].text.trim())return warn('没有可用的识别稿。');
  const p=api.page(),s=results[i];
  if(p.text!==s.text){
   const partial=results.settings.ink?.cropped||['head','left','right'].includes(results.settings.layout);
   if(partial||p.text.trim()||p.checked||p.ocrSource||p.corrections?.length){
    if(!confirm((partial?'本次只识别了部分原页，会替换全页转写。':'')+'确实用 '+(i?'B':'A')+' 替换本页转写和当前 OCR 底稿？原 PDF 保留，旧校记和译稿需重新核对。建议先保存原项目。'))return
   }
   try{api.adopt(s.text,[(results.length===1?'分批单稿 · ':'花体双读 · ')+describe(results.settings)+' · 采用 '+s.code+' 作待核底稿。旧校记与译稿须回看原页。'],s.noteHints)}catch(e){return warn(e.message)}
  }
  mapDraft();review.open=false;
  status.textContent='正在校读底稿 '+(i?'B':'A')+'。每次只改选中的这一处，译稿请另行复核。';paint()
 }
 const hasNumber=r=>[r.a,r.b].some(w=>w&&(/\p{Nd}/u.test(w.text)||/^[([[]?[IVXLCDM]{2,}[).,:\]]*$/u.test(w.text)));
 const matches=r=>(sort.value===''||r.tag.includes(+sort.value)||(!r.diff||['all','done','doubt','number'].includes(filter.value))&&r.risk.includes(+sort.value))&&
  (!find.value.trim()||[r.a,r.b].some(w=>w?.text.includes(find.value.trim())))&&
  (filter.value==='all'||(['body','form','gap'].includes(filter.value)?r.kind===filter.value:filter.value==='low'?!r.diff&&r.score!==null&&r.score<75:filter.value==='urgent'?r.rank===0||r.decision==='存疑'||r.priority===0:filter.value==='number'?hasNumber(r):filter.value==='doubt'?r.decision==='存疑':filter.value==='done'?seen.has(r)&&r.decision!=='存疑':filter.value==='same'?!r.diff&&r.alerts?.length:filter.value==='equal'?!r.diff:filter.value==='core'?r.priority===0:r.diff));
 function paint(){
  if(!fresh())return;
  const filtered=rows.filter(matches);
  if(order.value!=='page'&&!['all','done','doubt','number'].includes(filter.value))
    filtered.sort((a,b)=>Number(b.decision==='存疑')-Number(a.decision==='存疑')||a.rank-b.rank||a.priority-b.priority||(order.value==='score'?(a.score??101)-(b.score??101):0));
  order.disabled=['all','done','doubt','number'].includes(filter.value);
  if(!filtered.includes(selected))selected=filtered[0];
  total.textContent='匹配 '+filtered.length+' 处，已处理 '+filtered.filter(r=>seen.has(r)&&r.decision!=='存疑').length+' 处。'+(filter.value==='number'?'含数字与罗马序号。数字也可能漏读。':filter.value==='same'?'只列有具体线索的同读词。可切到“全部同读”。':'分歧仅供对照，不代表错误。')+' 本页存疑 '+api.pending().length+' 处。';
  list.replaceChildren();detail.replaceChildren();choice.replaceChildren();
  if(!selected){detail.append(mk('p','没有匹配项。可选“整页逐词”或清空检索。'));return}
  const idx=filtered.indexOf(selected),from=Math.floor(idx/6)*6;
  const go=i=>{selected=filtered[i];paint()};
  const prev=btn('‹',()=>go(idx-1)),next=btn('›',()=>go(idx+1));prev.disabled=!idx;next.disabled=idx===filtered.length-1;
  prev.setAttribute('aria-label','上一词');next.setAttribute('aria-label','下一词');
  const ln=mk('div',null,'pr-row');ln.append(prev,mk('small',(idx+1)+' / '+filtered.length),next);list.append(ln);
  for(const r of filtered.slice(from,from+6)){
   const b=btn('',()=>{selected=r;paint()});
   b.append(r.decision==='存疑'?'? ':seen.has(r)?'✓ ':'',bidi(r.a?.text||'—'));
   if(r.diff)b.append('  /  ',bidi(r.b?.text||'—'));
   b.setAttribute('aria-pressed',String(r===selected));list.append(b)
  }
  const row=selected,words=[row.a,row.b],w=row.a||row.b;
  if(row.alerts?.length)detail.append(mk('p',row.alerts.join(' · '),'rc-why'));
  const lessons=api.learned().filter(x=>x.page!==api.page().pdf&&words.some(t=>t&&t.text===x.from)).slice(-3);
  for(const x of lessons){
   const ref=mk('div','本书第 '+x.page+' 页曾核为 '+x.from+' → '+x.to+'。请对照此处再定。','rc-ref');
   const look=btn('比对已核原字',async()=>{look.disabled=true;
    try{const c=await api.previous(x);if(ref.isConnected)look.replaceWith(c||mk('small','此改字没有词框，可在全书检查里回到原页。'))}
    catch{look.disabled=false}
   });ref.append(look);detail.append(ref)
  }
  const tags=[...new Set([...(sort.value!==''?[+sort.value]:[]),...(row.tag.length?row.tag:row.diff?[]:row.risk.slice(0,3))])];
  detail.append(mk('h3',tags.map(i=>menu[i][0]).join('　')||(row.gap?'单侧识别':'原图与两份读法')));
  if(row.a?.sharedBox||row.b?.sharedBox)detail.append(mk('small','原图显示所在词框，多个字可能共用同一个框和分数。','pr-note'));
  const box=row.a?.box||row.b?.box;
  if(box){
   const [x,y,x1,y1]=box,c=source.canvas,crop=mk('canvas'),mx=Math.max(16,y1-y),my=Math.max(7,(y1-y)*.38),l=Math.max(0,x-mx),t=Math.max(0,y-my);
   crop.width=Math.ceil(Math.min(c.width,x1+mx)-l);crop.height=Math.ceil(Math.min(c.height,y1+my)-t);
   crop.getContext('2d').drawImage(c,-l,-t);crop.setAttribute('aria-label','当前词原图局部');crop.className='pr-ink';detail.append(crop)
  }else detail.append(mk('p','当前词没有可靠定位框，请直接看上方原件。','pr-small'));
  const h=mk('div',null,'pr-readings');
  words.forEach((t,i)=>{
   if(i>=results.length)return;
   const col=mk('div'),term=mk('strong',t?.text||'未配对');
   term.dir='auto';
   col.append(mk('small',(i?'B · ':'A · ')+S.names[results[i].code]),term);
   if(t){
    if(Number.isFinite(t.score))col.append(mk('small',(t.sharedBox?'所在词框 ':'引擎分 ')+t.score.toFixed(1)));
    const v=S.reading(t.text);if(v!==t.text)col.append(mk('small','便读 '+v));
    if(/[\u200c\u200d]/u.test(t.text))col.append(mk('small',t.text.replaceAll('\u200c','〔半空格〕').replaceAll('\u200d','〔连写〕')));
    if(language==='jpn'){
      const kana=LetterData.kana.get(t.text);
      if(kana)col.append(mk('small','读作 '+[kana.h,kana.alt].filter(Boolean).join(' / ')+' · 字母 '+kana.b))
    }
   }
   h.append(col)
  });detail.append(h);
  const original=results[row.a?0:1].text;
  const piece=mk('p',null,'pr-context');piece.dir='auto';piece.append(original.slice(Math.max(0,w.start-30),w.start),mk('mark',w.text),original.slice(w.end,w.end+30));detail.append(piece);
  if(tags.length){
   const band=mk('div',null,'pr-band');
   const letters=menu[tags[0]][1].length?menu[tags[0]][1]:[...new Set([...w.text,...(row.b?.text||'')])].filter(g=>/[a-zA-ZäöüÄÖÜ]/.test(g)).slice(0,10);
   for(const g of letters){
    const block=mk('div');block.append(GlyphView.sample(g,face),mk('span',g));band.append(block)
   }
   detail.append(band);
   const samples=mk('details',null,'pr-examples'),grid=mk('div',null,'pr-samples');
   samples.append(mk('summary','同页字例 · 查看两套模型读法相同的词'));
   for(const g of letters){
    const examples=rows.filter(r=>r!==row&&!r.diff&&r.a?.box&&r.a.text.includes(g)&&r.a.text.length<=17)
      .sort((r,s)=>Number(!r.a.text.startsWith(g))-Number(!s.a.text.startsWith(g))||r.a.text.length-s.a.text.length);
    if(!examples.length)continue;
    const block=mk('div'),r=examples[0].a;
    const [x0,y0,x1,y1]=r.box,c=mk('canvas');c.width=x1-x0+6;c.height=y1-y0+6;
    c.getContext('2d').drawImage(source.canvas,3-x0,3-y0);
    c.setAttribute('aria-label','同页对读词图');block.append(c,mk('small',g+' · '+r.text));grid.append(block)
   }
   if(grid.children.length){samples.append(grid,mk('p','这些词只作同页笔形参照。两套模型也可能共同误读。','pr-small'));detail.append(samples)}
  }
  const pos=mapped.get(row);
  if(adopted===null)detail.append(mk('p','要逐词修改，可在上方选择识别底稿。已有转写可保留，按原图手动核对。','pr-small'));
  else if(!pos)detail.append(mk('p','底稿无对应词。请对照原件后在转写框手动补录。','pr-small'));
  else detail.append(mk('p','底稿 '+(adopted?'B':'A')+' 当前读数　'+pos.word,'pr-small'));
  const done=(s)=>{
   const context=original.slice(Math.max(0,w.start-27),Math.min(w.start+99,w.end+28));
   if(s.startsWith('改为 '))row.replacement=s.slice(3);
   api.note({id:row.id,decision:s,a:(row.a?.text||'').slice(0,150),b:(row.b?.text||'').slice(0,150),context,box:box||null,replacement:row.replacement||''});
   seen.add(row);row.decision=s;selected=filtered.slice(idx+1).find(r=>!seen.has(r))||filtered.find(r=>!seen.has(r))||row;paint()
  };
  if(pos&&row.diff&&!row.gap){
   const j=pos.word===words[0].text?1:0,replacement=words[j].text;
   const replace=btn('仅此处改为 '+replacement,()=>applyOne(replacement,'对照花体双读 '+results[j].code+'，读者采用'),'pr-go');
   replace.id='pr-change';choice.append(replace)
  }
  function applyOne(replacement,why){
    if(!safe(replacement,90)||replacement===pos.word)return warn('请输入不同的原件读数，最多 90 个字符。');
    if(!fresh()||source.signature!==PageInk.signature()||activePair&&activePair!==pair.value||mapped.get(row)!==pos||api.page().text.slice(pos.start,pos.end)!==pos.word||pos.word.length>90||replacement.length>90)return warn('转写已有变化或词过长，请改为手动校勘。');
    const before=api.page().text;
    editing=true;
    try{
     api.correct(pos.start,pos.end,replacement,why);
     if(before===api.page().text)return;
     const delta=replacement.length-pos.word.length;
     for(const v of mapped.values())if(v.start>=pos.end){v.start+=delta;v.end+=delta}
     pos.end+=delta;pos.word=replacement;done('改为 '+replacement)
    }catch(e){warn(e.message)}finally{editing=false}
  }
  if(pos&&pos.word.length<=90){
   const own=mk('input');own.type='text';own.dir='auto';own.value=pos.word;own.maxLength=90;own.id='pr-own';own.setAttribute('aria-label','人工核对的本处读数');
   const put=btn('写入这一处',()=>applyOne(own.value.trim(),'花体双读后对照原页，人工改读'));put.id='pr-put';
   const box=mk('div',null,'pr-edit');box.append(own,put);detail.append(box)
  }
  if(box)retryArea(detail,()=>box,'原图局部复读',detail.querySelector('#pr-own'));
  choice.append(btn('已看，保留现状',()=>done('保留现状')),btn('存疑，稍后查',()=>done('存疑')));
  if(row.decision)choice.append(mk('small','本处记录　'+row.decision));
 }
 let editing=false;
 $('text').addEventListener('input',()=>{if(!editing&&results&&fresh()){mapDraft();paint()}});
 for(const e of [filter,sort,find,order])e.addEventListener('input',()=>{selected=null;paint()});
 // 本次读数不写进原稿，也不覆盖整页 OCR。每次只处理一个已定位的字词或缺框区域。
 function retryArea(host,resolve,label,insert){
  const view=mk('div',null,'pr-retry'),bar=mk('div',null,'pr-row'),answers=mk('div'),note=mk('small','','pr-note');
  const action=btn(label,async()=>{
   if(retryJob||live||$('ocr').disabled||run.disabled||run.getAttribute('aria-disabled')==='true'||window.cancelPageOCR){
     note.textContent='请等上一次识别结束，或先暂停批次。';return
   }
   if(!fresh()||!stale.hidden){note.textContent='请先调回识别时的设置。';return}
   const box=resolve();if(!box)return;
   const [x,y,r,b]=box,base=source.canvas,orig=source,control=retryJob=new AbortController(),models=results.map(o=>o.code);
   const w=r-x,h=b-y,pad=Math.max(4,Math.min(15,Math.round(Math.min(w,h)*.2)));
   const left=Math.max(0,x-pad),top=Math.max(0,y-pad),width=Math.min(base.width,r+pad)-left,height=Math.min(base.height,b+pad)-top;
   const wait=()=>fresh()&&source===orig&&retryJob===control&&view.isConnected&&resolve()===box;
   cancel.hidden=false;action.disabled=pair.disabled=$('lang').disabled=true;PageInk.lock(true);answers.replaceChildren();
   const readings=new Set();
   try{
    for(const factor of [1,Math.min(w,h)>50 ? .6 : 1.5]){
     if(!wait())break;
     const c=mk('canvas');c.width=Math.max(1,Math.floor(width*factor));c.height=Math.max(1,Math.floor(height*factor));
     const pen=c.getContext('2d');pen.imageSmoothingQuality='high';pen.drawImage(base,left,top,width,height,0,0,c.width,c.height);
     note.textContent='正在本机复读原图局部 · '+Math.round(100*factor)+'%';
     const local=await FrakturEngine.run(c,{models,oneLine:true,signal:control.signal});
     if(!wait())break;
     local.forEach((o,i)=>{
      const text=o.text.trim();if(!text||readings.has(text))return;readings.add(text);
      const result=mk('div',null,'pr-retry-text'),name=mk('small',S.names[o.code]+' · '+Math.round(factor*100)+'%');
      const value=mk('textarea');value.dir='auto';value.rows=Math.min(4,1+Math.floor(text.length/31));value.readOnly=true;
      value.setAttribute('aria-label',name.textContent+' 的临时读数');value.value=text;
      result.append(name,value);
      if(insert&&text.length<=90&&!/[\r\n]/u.test(text))result.append(btn('填到核对框',()=>{if(view.isConnected&&fresh()&&stale.hidden&&orig===source){insert.value=text;insert.focus()}}));
      else result.append(btn('选中读数',()=>{value.focus();value.select()}));
      answers.append(result)
     });
    }
    if(wait())note.textContent=readings.size?'只列不同的临时读数。请核对原图后再录入，离开此处会清空。':'未得到可用读数，可查字表手动录入。'
   }catch(e){if(wait())note.textContent=e.name==='AbortError'?'已停止，原稿未动。':e.message}
   finally{
    if(retryJob===control){
     retryJob=null;action.disabled=pair.disabled=$('lang').disabled=false;cancel.hidden=true;PageInk.lock(false)
    }
   }
  });
  const cancel=btn('停止局部复读',()=>retryJob?.abort());cancel.hidden=true;
  action.className='pr-local';bar.append(action,cancel);
  view.append(bar,note,answers);host.append(view);
  return ()=>{if(!cancel.hidden)retryJob?.abort();answers.replaceChildren();note.textContent=''}
 }
 function presentCoverage({warnings,gaps}){
  coverage.replaceChildren();
  if(results.settings.ink?.cropped||['head','left','right'].includes(results.settings.layout))warnings.unshift('只检查了本次识别范围。请另看范围外的行首、栏尾与脚注。');
  if(!gaps.length&&!warnings.length)return;
  const details=mk('details'),title=mk('summary',gaps.length?'原页有墨迹、缺词框 · '+gaps.length+' 处':'原页定位提示');
  details.append(title);coverage.append(details);
  if(warnings.length)details.append(mk('p',warnings.join(' '),'pr-small'));
  if(!gaps.length)return;
  const nav=mk('div',null,'pr-row'),sel=mk('select'),sample=mk('canvas',null,'pr-ink'),reason=mk('p',null,'pr-small');
  sel.setAttribute('aria-label','查看未覆盖的墨迹');sample.setAttribute('aria-label','未覆盖墨迹的原图');
  gaps.forEach((g,i)=>opt(sel,i,'第 '+(i+1)+' 处 · 距页顶 '+Math.round(100*g.box[1]/source.canvas.height)+'%'));
  function update(){
   clearReading();const g=gaps[+sel.value],c=source.canvas,[l,t,r,b]=g.box;
   const x=Math.max(0,l-25),y=Math.max(0,t-14);
   sample.width=Math.min(c.width,r+25)-x;sample.height=Math.min(c.height,b+14)-y;
   const ctx=sample.getContext('2d');ctx.drawImage(c,-x,-y);ctx.strokeStyle='#a63b10';ctx.strokeRect(l-x-1,t-y-1,r-l+2,b-t+2);
   reason.textContent=g.reason+'。可手动补录或留待复查。';
   const id=api.page().pdf+'.'+scan.serial+'.g'+sel.value;
   mark.disabled=api.pending().some(n=>n.id===id);
   mark.textContent=mark.disabled?'已列为存疑':'标记该区域存疑';
  }
  const mark=btn('',()=>{if(!fresh())return;const g=gaps[+sel.value];
   api.note({id:api.page().pdf+'.'+scan.serial+'.g'+sel.value,decision:'存疑',context:g.reason.slice(0,200),a:'可能漏读',b:'',box:g.box});update();paint()
  });
  mark.id='pr-gap-mark';nav.append(sel,mark);sel.onchange=update;details.append(nav,sample,reason);
  const clearReading=retryArea(details,()=>gaps[+sel.value]?.box,'只复读这处墨迹');
  update()
 }
 function display(s,target,out,next,focus){
   scan=s;rows=next;results=out;source=target;results.settings=s.settings;selected=adopted=null;seen.clear();mapped.clear();review.open=false;reopen.hidden=true;
   const old=new Map(api.notes().map(v=>[v.id,v]));
   rows.forEach((r,i)=>{
    r.id=api.page().pdf+'.'+s.serial+'.'+i;
    const prev=old.get(r.id);
    if(prev){r.decision=prev.decision;r.replacement=prev.replacement;seen.add(r)}
   });
   const single=out.length===1;
   language=S.lang(out[0].code);activePair=single?'':S.match(out[0].code,out[1].code);
   if(activePair){
    if(activePair!==pair.value||$('lang').value!==out[0].code)choose(activePair,true);
    else Alphabet.show(language)
   }
   else if([...$('lang').options].some(o=>o.value===out[0].code)){$('lang').value=out[0].code;$('lang').dispatchEvent(new Event('change'))}
   face=out[1]?.code==='fraktur'?'BookFace':LetterData.data[language]?.faces[0]||'Antiqua';
   refreshMenu();
   review.querySelector('summary').textContent=single?'查看本机识别稿，选择转写底稿':'查看两份原始 OCR，选择转写底稿';
   raw.forEach((el,i)=>{
    el.hidden=el.previousElementSibling.hidden=el.nextElementSibling.hidden=!out[i];
    el.value=out[i]?.text||'';el.dir='auto';
    el.previousElementSibling.textContent=single?'本机 OCR · '+out[0].code:(i?'B · ':'A · ')+(S.names[out[i]?.code]||'');
   });
   const findings=ProofRisk.analyze(rows,target.canvas,s.settings,api.learned(),language);
   if(!single)S.annotate(rows,language);
   if(single)for(const r of rows){r.rank=2;r.alerts=[]}
   source.uncovered=findings.gaps;presentCoverage(findings);sync();
   digits.textContent='核对数字（'+rows.filter(hasNumber).length+'）';
   const diff=rows.filter(r=>r.diff),core=rows.filter(r=>r.priority===0).length;
   const same=rows.filter(r=>!r.diff&&r.alerts?.length).length;
   stats.textContent=(single?'':S.pairTitle(activePair)+'　')+(s.settings.noteScanFailed?'注号复读失败，请手动核对。':'')+describe(s.settings)+'。'+(single?'单模型候选，未作双读。':'共 '+diff.length+' 处分歧，其中'+(language==='deu'?'六组重点':'本语种易混')+' '+core+' 处。同读有疑点 '+same+' 处。')+'存疑随项目保存。';
   selected=focus&&rows.find(r=>r.id===focus);
   filter.value=selected?'all':single?'all':rows.some(r=>r.rank===0||r.priority===0)?'urgent':diff.length?'diff':same?'same':'all';
   sort.value=find.value='';panel.hidden=false;mapDraft();paint();
   if(focus&&String(focus).includes('.g')&&coverage.querySelector('details')){
    coverage.querySelector('details').open=true;const sel=coverage.querySelector('select'),i=+focus.split('.g')[1];
    if(sel&&i<sel.options.length){sel.value=i;sel.onchange()}
   }
 }
 function resume(id){
  try{
   const s=api.scan(),canvas=$('paper').querySelector('canvas');
   if(live||retryJob||!s||!canvas||canvas.width!==s.width||canvas.height!==s.height)return warn('请等待本页原图，或重新识别该页。');
   const {ink,layout,top,mid}=s.settings,signature=JSON.stringify([ink?.region||InkCore.full,ink?.level||'off',layout,+top,+mid]);
   const out=ReviewLog.unpack(s);
   const next=out.length>1?align(...out):tokens(out[0]).map(a=>({a,b:null,diff:false,gap:false,tag:[],risk:[],priority:4}));
   display(s,{canvas,ticket:ticket(),page:api.page(),signature},out,next,id);
   status.textContent='已调出随书保存的识别结果。转写未改。';
   panel.scrollIntoView({block:'nearest'})
  }catch(e){warn(e.message)}
 }
 function ready(){
  if(!api.scan())return;
  reopen.textContent='查看本页已存候选';reopen.hidden=false;reopen.onclick=()=>resume();
  status.textContent='本页有已存候选，无需重新识别。';
 }
 async function runOCR(){
  const canvas=$('paper').querySelector('canvas');
  if(!canvas||live)return warn('请等待本页原图显示。');
  if($('ocr').disabled)return warn('请等待本页识别结束。');
  if(api.scan()&&!confirm('成功后会更新本页识别候选。已经标记的存疑和已写入的转写保留。继续？'))return;
  if(window.useSourceForProof?.()===false)return;
  let input;try{input=PageInk.snapshot()}catch(e){return warn(e.message)}
  const control=live=new AbortController(),target={canvas,ticket:ticket(),page:api.page(),signature:input.signature};
  const key=pair.value,models=S.pairs[key];
  if(!models){live=null;return warn('请先选择内置双读语言。')}
  const settings={layout:$('layout').value,top:+$('top').value,mid:+$('mid').value,ink:input.settings};
  if(mode.value!==''&&input.settings?.level&&input.settings.level!=='off'){
   live=null;return warn('难页复读从原件取图。请将透印强度调回原色，保留框选范围。');
  }
  panel.inert=true;mode.disabled=pair.disabled=$('lang').disabled=true;PageInk.lock(true);run.disabled=$('ocr').disabled=true;stop.hidden=false;
  const start=performance.now();
  try{
   if(mode.value!==''){
    settings.radius=+mode.value;
    const region=PageInk.bounds().slice(),[l,t,r,b]=region;
    status.textContent='正在从原件读取高分辨率图像…';
    const hi=await api.detail([l/1000,t/1000,(r-l)/1000,(b-t)/1000],settings.radius,control.signal);
    if(control!==live||target.ticket!==ticket()||target.page!==api.page())return;
    input.canvas=hi.canvas;
    input.settings=settings.ink={...input.settings,version:1,level:'off',region,cropped:region.some((v,i)=>v!==InkCore.full[i]),sourceWidth:hi.sourceWidth,sourceHeight:hi.sourceHeight};
   }
   const lineGrid=settings.radius!=null&&settings.ink.cropped&&!S.vertical(models[0]);
   const out=await FrakturEngine.run(input.canvas,{...settings,lineGrid,models,signal:control.signal,progress:s=>{if(live===control&&target.ticket===ticket())status.textContent=s}});
   if(control!==live||target.ticket!==ticket()||target.page!==api.page()||target.signature!==PageInk.signature())return;
   if(settings.layout==='auto'){
     try{await NoteScan.detect(input.canvas,out,{signal:control.signal,progress:s=>{if(live===control)status.textContent=s}})}
     catch(e){if(control.signal.aborted)throw e;settings.noteScanFailed=true}
     if(control!==live||target.ticket!==ticket()||target.page!==api.page()||target.signature!==PageInk.signature())return;
   }
   InkCore.restoreBoxes(out,input.canvas,canvas,input.settings);
   if(out.length!==2||S.match(out[0].code,out[1].code)!==key)throw Error('模型返回与双读组合不符。');
   if(out.every(r=>!r.text.trim()))throw Error('未识别到文字。请对照整张原图，检查选区、分栏和透印，也可选区标存疑。');
   if(out.some(r=>r.text.length>30000))throw Error('单页文字过多，请分栏识别。');
   const next=align(...out);
   const saved=api.store(out,settings,canvas);
   display(saved,target,out,next);
   status.textContent='双读完成 · '+((performance.now()-start)/1000).toFixed(1)+' 秒。未改转写。';
  }catch(e){if(live===control){if(e.name==='AbortError')status.textContent='已停止，转写未改。';else warn(e.message)}}
  finally{if(live===control){live=null;panel.inert=false;mode.disabled=pair.disabled=$('lang').disabled=false;stop.hidden=true;PageInk.lock(false)}}
 }
 reset();return {reset,resume,ready,busy:()=>!!live||!!retryJob,update(){if(fresh()&&scan)resume(selected?.id)}}
}
window.FrakturProof={bind,align,classify,groups};
})();

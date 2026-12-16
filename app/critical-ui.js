// 分段校译中的局部对读及注释校核。没有任何候选自动写入原文。
((g)=>{
'use strict';
function bind(api){
 const {$,on,op,library,contextRow,node,button,row,panel,close,add,para,tell,wait,ready,book,active,loadEditor,go,render,touch,download}=api;
 const C=Edition,R=CriticalRead,{need}=C;
 function enter(title){
  ready();
  const {p,u,i}=active();
  need(u.kind!=='空白','请先选一个有文字的段。');
  const area=$('text'),start=area.selectionStart,end=area.selectionEnd;
  panel(title);const info=node('small',C.locator(book(),{p,u,i}));info.id='critSession';add(info);
  return {p,u,i,start,end,original:u.text}
 }
 $('panel').addEventListener('close',()=>{
  if(!$('panel').open&&$('critSession'))$('modal').replaceChildren()
 });
 async function work(fn){
  const ctl=new AbortController(),stop=button('停止',()=>ctl.abort());
  stop.id='haltReading';$('close').before(stop);
  try{
   tell('正在本机取图…');
   const value=await wait(()=>fn(ctl.signal));
   if(ctl.signal.aborted)throw new DOMException('已停止','AbortError');
   tell('');return value
  }catch(e){
   if(e.name==='AbortError')throw Error('已停止，保留原稿和上次读数。');
   throw e
  }finally{stop.remove()}
 }
 const tile=(s,cl)=>node('div',s,cl);
 function fitImage(c,w=1500){
  const thumb=R.cut(c,0,c.height,Math.min(1,w/c.width,1200/c.height));
  c.width=c.height=0;return thumb
 }
 function replaceButton(s,val){
  if(s.end<=s.start||!val)return null;
  return button('仅替换选中文字',()=>{
   const u=s.u;
   need(u===active().u&&u.text===s.original,'原文已变动，请重新选择。');
   const proposal=u.text.slice(0,s.start)+val+u.text.slice(s.end);
   need(C.clean(proposal),'请先检查候选内容或缩短原文。');
   if(!confirm('将“'+u.text.slice(s.start,s.end).slice(0,100)+'”替换为“'+val.slice(0,100)+'”。改动后须重新核对。继续？'))return;
   C.log(book(),u,'选区改读',u.text);C.changed(book(),u,'text',proposal);
   touch();close();loadEditor();$('text').focus();$('text').setSelectionRange(s.start,s.start+val.length);
   tell('已替换所选文字。请按原件核对。')
  })
 }
 function caution(s){
  const t=s.original.slice(s.start,s.end);
  return para(t?'当前选中“'+t.slice(0,95)+(t.length>95?'…':'')+'”。只在确认后替换。':'只记录读数。若要局部改字，请先在校读稿中选中文字，再打开对照。')
 }
 function recorded(s,action){
  C.log(book(),s.u,action);touch();loadEditor()
 }
 const Q=ReadingChoice;
 const W=WordChoice;
 // 词序表较大，只为需要复读的德文段加载。本地脚本由工坊随包提供。
 let modelReady;
 async function loadModel(){
  if(g.GermanLM)return;
  const script=src=>new Promise((resolve,reject)=>{
   const tag=node('script');tag.src=src;
   tag.onload=resolve;tag.onerror=()=>{tag.remove();reject(Error('未能读取本机历史德语模型，请检查工坊文件是否完整。'))};
   document.head.append(tag)
  });
  if(!modelReady)modelReady=(async()=>{
   if(!g.DTA19)await script('app/vendor/dta19.js');
   if(!g.DTA19Forms)await script('app/vendor/dta19-forms.js');
   await script('app/german-lm.js');
   need(g.GermanLM?.extraForms&&g.GermanLM.extraForms===g.DTA19Forms.count,'历史德语词形表或词序表与程序版本不符。')
  })().catch(e=>{modelReady=null;throw e});
  return modelReady
 }
 // 推读是整理校记的独立入口，不改动 OCR、字样来源和自动择词的统计。
 on('infer',async()=>{
  const s=enter('据上下文推读 · 存疑'),{u,original,start,end}=s;
  add(para('仅供处理缺墨或污损。圈选整词，或先在校读稿中插入「〔缺〕」再选中。无把握时保留缺字。'));
  const hits=tile();hits.id='guessOptions';
  const selection=original.slice(start,end);
  if(!selection.trim()||selection.length>150||/[\r\n]/.test(selection)){
   add(para('请先回到德文校读稿，选中同一行的一处待补文字。'));
   const pos=original.indexOf('〔缺〕');
   if(pos>=0)add(button('定位本段第一个缺字',()=>{close();$('text').focus();$('text').setSelectionRange(pos,pos+3)}));
   return
  }
  need(!C.guesses(original).some(m=>m.start<end&&m.end>start),'选区包含已有推读，请先核对。');
  const context=tile(null,'cr-original');
  context.append(original.slice(Math.max(0,start-78),start),node('mark',selection),original.slice(end,end+78));
  add(context);
  const thumb=tile();
  const image=button('核对本段原图',async()=>{
   const c=await work(signal=>render(s.p,u.box,0,signal));
   const t=fitImage(c);t.setAttribute('aria-label','推读处所在原段');t.style.maxWidth='100%';t.style.height='auto';
   thumb.replaceChildren(t)
  });
  function entry(label,id,placeholder,n){
   const l=node('label',label),input=node('input');
   input.id=id;input.maxLength=n;input.placeholder=placeholder;l.append(input);add(l);return input
  }
  const trace=entry('尚可辨认的字母（可空）','guessTrace','例如 Z??t，每个 ? 对应一个不清楚的字母',36);
  const ask=button('查本机历史德语语料',async()=>{
   hits.replaceChildren();
   const pattern=trace.value;
   const result=await work(async signal=>{
    tell('正在本机查询历史词序…');await loadModel();
    if(signal.aborted)return [];
    return GermanLM.completions(original,start,end,pattern)
   });
   if(pattern!==trace.value)return;
   const ranked=KnowledgeAid.rankGuesses(result,library.valid(lookupVersion)?parallels:[],pattern);
   if(!ranked.length){hits.append(para('没有足够的德语搭配。请保留缺字，或查证后填写推读理由。'));return}
   hits.append(para('以下均为推测。请自行核对大小写、拼法及否定词。次数来自语料，不能证明原书用字。'));
   for(const t of ranked){
    if(t.reference){
     hits.append(button('优先核对「'+t.word+'」',()=>selectReference(t.reference)),
      para(t.reference.alignment?KnowledgeAid.explainGap(t.reference):'两种模型在同一位置读出。下列出处有相同搭配，请对照图像。原有语料候选列在后面。'));
     KnowledgePanel.cite(hits,t.reference.ref);continue
    }
    const line=node('div',null,'row');
    const windowText=[...t.left,'〔'+t.word+'〕',...t.right].join(' ');
    const reason='据 '+windowText+' 推测'+(t.echo?'，本段另见同样的相邻搭配':'')+
     '。语料中相关词对 '+t.pairs+' 次，三词组合 '+t.triples+' 次'+(trace.value.trim()?'，残字 '+trace.value.trim():'');
    const candidate=button(t.word,()=>{referenceVersion=null;value.value=t.word;why.value=reason;preview()});
    line.append(candidate,node('small',reason));hits.append(line)
   }
  });ask.id='lookupGuess';
  trace.oninput=()=>{hits.replaceChildren();if(referenceVersion!=null){referenceVersion=null;value.value=why.value='';preview()}};
  add(row(ask,image),thumb,hits);
  const value=entry('推读文字','guessValue','选择候选或自行填写，不确定时留空',120);
  const why=entry('推读依据','guessWhy','写明相邻句、残存笔画或同书用例',360);
  const sample=tile(null,'cr-advice');sample.id='guessPreview';
  const save=button('带推读标记写入',()=>{
   need(active().u===u&&u.text===original,'原文已变动，请重新选择。');
   need(referenceVersion==null||library.valid(referenceVersion),'参照已变动，请重新打开。');
   const mark=C.conjecture(book(),u,start,end,value.value,why.value);
   touch();close();loadEditor();$('text').focus();$('text').setSelectionRange(start,start+mark.length);
   tell('已注明推读，原录与理由见校记。可在「导出」汇总。')
  },'solid');save.id='insertGuess';
  const preview=()=>{
   const word=value.value.trim();
   sample.textContent=word?'登记为 〔推读·'+word+'〕。原读与理由存入校记，译文需重核。':'所选文字没有改动。推读不会成为后续推测的依据。';
   save.disabled=!word||!why.value.trim()
  };
  let referenceVersion=null;
  value.oninput=()=>{referenceVersion=null;why.value='';preview()};why.oninput=preview;
  const lookupVersion=library.version(),parallels=library.lookup(contextRow(s),start,end);
  function selectReference(h){
   need(library.valid(lookupVersion),'参照已变动，请重新打开。');
   const pattern=trace.value.trim().toLowerCase().replaceAll('ſ','s'),word=h.value.toLowerCase().replaceAll('ſ','s');
   need(!pattern||pattern.length===word.length&&[...pattern].every((k,i)=>k==='?'||k===word[i]),'该读法与残字不符。');
   referenceVersion=lookupVersion;value.value=h.value;
   why.value=((h.alignment?KnowledgeAid.explainGap(h)+'　':'')+KnowledgeAid.summary(h.ref)+(h.routes?' · 双模型同位 '+h.routes.length+' 路':'')+'　对应文字「'+h.ref.quote.replace(/\s+/g,' ').slice(0,112)+'」').slice(0,360);preview()
  }
  if(parallels.length){
   const d=tile(null,'cr-card');d.id='libraryGuesses';d.append(node('strong','跨书参校 · 只作推读'));
   for(const h of parallels){
    if(h.value)d.append(button('拟读「'+h.value+'」',()=>selectReference(h)));
    else d.append(para('参照此处无对应文字。不可据此删除本书原字。'));
    if(h.alignment)d.append(para(KnowledgeAid.explainGap(h)));
    KnowledgePanel.cite(d,h.ref);
    if(h.alignment?.separate){d.append(para('同一页另有长词组对应，分开核对。'));KnowledgePanel.cite(d,h.alignment.separate)}
    for(const f of h.also||[])KnowledgePanel.cite(d,f)
   }
   add(d)
  }
  add(sample,row(save));preview()
 });
 function wordSource(s){return {sha:book().files[s.p.file].sha,page:s.p.n}}
 function wordImages(container,change,image,retained=false){
  const [l,t,r,b]=W.cropRect(change,image.width,image.height),w=r-l,h=b-t;
  const deltas=W.deltas(change);
  const both=tile(null,'wc-pictures');
  function view(word,title,color,field){
   const cell=tile(null,'wc-view'),canvas=node('canvas');
   canvas.width=w;canvas.height=h;canvas.setAttribute('aria-label',title+'字框 '+word.text);
   const ctx=canvas.getContext('2d');
   ctx.drawImage(image,l,t,w,h,0,0,w,h);
   ctx.strokeStyle=color;ctx.lineWidth=Math.max(1.4,h/65);
   for(const d of deltas){
    if(!d[field])continue;
    const [x,y,x2,y2]=d[field].box;
    ctx.strokeRect(x*image.width/1e6-l,y*image.height/1e6-t,(x2-x)*image.width/1e6,(y2-y)*image.height/1e6)
   }
   cell.append(node('small',title+' · '+W.label(word.route)),canvas);
   both.append(cell)
  }
  view(change.before,retained?'保留的底稿':'改前','#a43f0e','from');view(change.after,retained?'未采用的异读':'改后','#007866','to');
  container.append(both);
  const list=tile(null,'wc-deltas');
  for(const d of deltas){
   const old=d.from?d.from.letter+'（'+(d.oldIndex+1)+'）':'∅';
   const now=d.to?d.to.letter+'（'+(d.newIndex+1)+'）':'∅';
   list.append(node('span',old+' → '+now))
  }
  container.append(list)
 }
 function wordDownload(v){
  const data={...v,coordinateSystem:'物理页左上角为原点。box 是页内 x、y、宽、高比例。词与字的 box 是本段内左、上、右、下百万分比。start 为对应原读的 UTF-16 偏移。',
   changes:v.changes.map(x=>({...x,from:W.label(x.before.route),to:W.label(x.after.route),letters:W.deltas(x)}))};
  download(JSON.stringify(data,null,2),'逐词证据_图'+v.page+'_'+v.sha.slice(0,10)+'.json')
 }
 function wordReason(change){
  const {basis:h,against,support}=change;
  if(!h)return '旧版逐词建议 · 支持 '+support.length+' 路，原词 '+against.length+' 路';
  const count=m=>support.filter(n=>n%2===m).length;
  const form={noun:'名词',function:'常用词',historical:'历史词表',verb:'动词',adjective:'形容词'};
  const context={pair:'相邻搭配',noun:'前接限定词或介词',article:'后接大写词',modifier:'修饰语位置',verb:'邻近的主语或虚词',pronoun:'代词位置',preposition:'介词位置',particle:'副词位置'};
  const caution=support.length===1?'单路读法，请重点核图':support.length<h.routes.length?'少数读法，请重点核图':'逐词建议';
  return [caution,'支持 '+support.length+' 路（A '+count(0)+'，B '+count(1)+'）','其他读法中「'+h.competitor+'」有 '+h.routes.length+' 路',
   form[h.form],context[h.context]].filter(Boolean).join(' · ')
 }
 function explainContest(c){
  const tag=c.rule==='print'?'同书双向核对':GermanSentence.names[c.rule]||GermanContext.names[c.rule];
  return c.forms.join(' / ')+'　'+(c.original===c.pick?'保留 ':'建议 ')+c.pick+'　·　'+tag+
   (c.anchor?'（'+c.anchor+'）':'')+(c.full?'':' · 句界不全')
 }
 function sentenceContext(target,change,original){
  const s=change.basis?.sentence;if(!s)return;
  const reason=GermanSentence.names[s.rule],anchor=s.anchor?original.slice(...s.anchor):'';
  target.append(node('small',reason+(anchor?' · 依据「'+anchor+'」':'')+(s.full?' · 句界可见':' · 句界不全，请回看前后文')));
  const d=node('details'),show=tile(null,'cr-original'),a=change.before;
  d.append(node('summary','查看底稿中的上下文'));
  let pos=s.start;
  for(const [l,r]of [[a.start,a.start+a.text.length],...(s.anchor?[s.anchor]:[])].sort((x,y)=>x[0]-y[0])){
   show.append(original.slice(pos,l),node('mark',original.slice(l,r)));pos=r
  }
  show.append(original.slice(pos,s.end));d.append(show);target.append(d)
 }
 function reviewEvidence(target,change,original){
  const r=change.basis?.review;if(!r)return;
  const d=node('details');d.className='context-proof';
  const reads=arr=>arr.map(z=>(z.model?'B':'A')+'「'+z.key+'」').join('，');
  d.append(node('summary',GermanContext.names[r.kind]+' · 查看依据'));
  if(r.local.length)d.append(para('目标词局部重读　'+reads(r.local)+'。不计入原有票数。'));
  if(r.kind==='syntax')d.append(para('复核的关系　'+GermanSentence.names[r.syntax]));
  if(r.context.length){
   const show=tile(null,'cr-original');
   const tokens=r.context.map(c=>({...c,label:normWord(original.slice(c.start,c.end))===c.key?c.key:original.slice(c.start,c.end)+' → '+c.key}));
   tokens.push({start:change.before.start,label:change.before.text+' / '+change.after.text,focus:true});
   for(const t of tokens.sort((a,b)=>a.start-b.start))show.append(t.focus?node('mark',t.label):node('span',t.label),' ');
   d.append(node('small','参与判断的词（箭头指示局部重读采用的语境，校读稿不随之变动）'),show);
   for(const t of r.context)if(t.reads.length)d.append(node('small','依据词「'+original.slice(t.start,t.end)+'」的复读　'+reads(t.reads)))
  }
  if(r.scores.length){
   d.append(para('19 世纪德语模型 · 只比较本处。分值越高，词序越常见。分值不能当成正确率。'));
   for(const t of r.scores)d.append(node('small',t.key+'　'+t.log.toFixed(2)+'　相关二词组 '+t.bigrams+' 次，三词组 '+t.trigrams+' 次'))
  }
  target.append(d)
 }
 const normWord=t=>t.normalize('NFC').replaceAll('ſ','s');
 function reviewPanel(host,review,choice,image){
  if(!review){host.append(node('small','当前沿用旧读数。重新比较可加入局部重读与历史德语模型。'));return}
  const d=node('details');d.id='contextReview';
  const guards=choice.audit.filter(z=>z.guard);
  d.append(node('summary','局部复读与历史词序 · '+review.lines.length+' 行，撤去 '+guards.length+' 处可疑句法依据'),
   para('从原图重读争议字行，只取与原词框重合的读法作旁证。词序模型只用可靠的邻词，最多向左右各看两词。复读、词频和已建议的改字都不增加票数。'));
  for(const t of guards)d.append(para('「'+t.initial+'」的依据可能错读或跨分句，撤去该依据，当前读作「'+t.pick+'」。'));
  if(!review.lines.length)d.append(para('没有适合局部重读的字行。只用原有候选和词序证据。'));
  for(const [i,line]of review.lines.entries()){
   const [l,a,r,b]=line.rect,c=R.cut(image,a,b,Math.min(1,1350/(r-l)));
   c.style.maxWidth='100%';c.style.height='auto';c.setAttribute('aria-label','待查字行 '+(i+1)+' 未减墨原图');
   d.append(node('strong','第 '+(i+1)+' 处 · '+DetailOCR.labels[line.radius]),c);
   for(const [m,z]of line.reads.entries())d.append(tile((m?'B　':'A　')+(z.text||'〔未读出〕'),'cr-original'))
  }
  host.append(d)
 }
 // 单个项目只保留一份会话内像素索引。换项目、换原件或重取读数即失效。
 const libraries=new WeakMap();
 async function sameBook(s,signal){
  const b=book(),sha=wordSource(s).sha,library=libraries.get(b);
  let samples=C.all(b).filter(({p,u})=>b.files[p.file].sha===sha&&u.choice?.source?.sha===sha);
  const pinned=samples.some(x=>x.u.choice.glyphSource);
  if(pinned)samples=samples.filter(x=>x.u.choice.glyphSource);
  samples=samples.slice(0,80);
  if(new Set(samples.map(v=>v.p.n).filter(n=>n!==s.p.n)).size<2)return null;
  if(library?.b===b&&library.sha===sha&&samples.length===library.keys.length&&samples.every((x,i)=>library.keys[i]===x.u.choice))return library.bank;
  const bank=BookGlyph.create(sha);
  for(const [i,{p,u}]of samples.entries()){
   if(signal.aborted)throw new DOMException('已停止','AbortError');
   tell('从已比较的原页提取同书字样　'+(i+1)+' / '+samples.length);
   const c=await render(p,u.choice.box,0,signal);
   try{BookGlyph.add(bank,u.choice,c)}finally{c.width=c.height=0}
  }
  libraries.set(b,{b,sha,bank,keys:samples.map(x=>x.u.choice)});
  return bank
 }
 function printEvidence(host,c,s){
  const t=c.basis?.print;if(!t)return;
  const d=node('details');d.className='print-evidence';
  const z=t.shape,side=z?.side;
  d.append(node('summary','双向核对 · '+(t.caution==='dots'?'保留变音点':BookGlyph.names[t.decision])+(z?' · '+(side===1?'字形偏向异读':side===-1?'字形偏向底稿':'字形接近'):' · 字样不足')));
  if(t.rescue){
   const r=t.rescue;
   d.append(para('重新核查搁置项。'+BookGlyph.recoveryLabels[r.rule]+(r.stem?'（上行词根 '+r.stem+'）':r.other!=null?'（另一处从底稿第 '+(r.other+1)+' 字符起）':'')+'。请对原图核实。'))
  }
  const info=(label,a)=>label+'「'+a.key+'」　'+a.votes+' 路，'+a.models+' 个模型，'+a.inks+' 档图像，局部支持 '+a.local+' 路。'+
   (a.freq?'语料词频 '+a.freq+' 次':a.listed?'词表有据':'词表未见')+'，相邻词对 '+a.pairs+' 次。';
  d.append(para(info('底稿',t.before)),para(info('异读',t.after)));
  if(t.context.some(Boolean))d.append(node('small','核对所用邻词　'+t.context.map(x=>x||'—').join(' ｜ ')));
  if(z){
   const refs=[z.before,z.after],out=tile();
   d.append(para('同一块原图与其他页对照，距离越小越接近。印刷、墨色和分框会影响距离，不能当作正确率。'));
   for(const q of refs)d.append(para('「'+q.key+'」距离 '+q.cost+'　参照图 '+q.matches.map(m=>m.page).join('、')));
   const see=button('查看同书原字',async()=>{
    const pane=tile(null,'wc-pictures');
    await work(async signal=>{
     const draw=(im,rect,title,cell)=>{
      const a=rect.map((v,i)=>Math.round(v*(i%2?im.height:im.width)/1e6));
      const canvas=node('canvas'),w=a[2]-a[0],h=a[3]-a[1];need(w>0&&h>0,'字样框太小，请核原图。');
      canvas.width=w;canvas.height=h;canvas.setAttribute('aria-label',title);
      canvas.getContext('2d').drawImage(im,a[0],a[1],w,h,0,0,w,h);cell.append(node('small',title),canvas)
     };
     const cur=book().pages.find(p=>p.n===t.page&&book().files[p.file].sha===t.sha);
     need(cur,'找不到字样原件。');
     const im=await render(cur,s.area,0,signal);
     try{
      for(const q of refs){
       const col=tile(null,'wc-view');pane.append(col);
       draw(im,z.rect,'待核原图 · 假设为「'+q.key+'」',col);
       for(const m of q.matches){
        const p=book().pages.find(p=>p.n===m.page&&book().files[p.file].sha===t.sha);
        need(p&&p.n!==cur.n,'找不到字样所在页。');
        const pic=await render(p,m.box,0,signal);
        try{draw(pic,m.rect,'图 '+m.page+'「'+m.word+'」 · 距离 '+m.error,col)}finally{pic.width=pic.height=0}
       }
      }
     }finally{im.width=im.height=0}
    });
    out.replaceChildren(pane)
   });
   d.append(see,out)
  }
  host.append(d)
 }
 function wordView(host,s,image){
  const {u}=s,{items,source}=u.choice;
  const area=tile(null,'cr-card');area.id='wordView';host.append(area);
  if(!source){
   area.append(node('strong','逐词择优 · 旧读数没有字框'),para('可继续查看整段对照。请先另存原项目，再点「比较本段读数」补取字框。'));return
  }
  const review=u.choice.review;
  const view=review&&s.bank?BookGlyph.target(s.bank,source,image):null;
  const choice=W.choose(items,{review,language:!!review,view}),changes=choice.changes;
  const count=changes.reduce((n,c)=>n+W.deltas(c).length,0);
  area.append(node('strong','逐词择优 · '+changes.length+' 处建议，涉及 '+count+' 个字位'));
  reviewPanel(area,review,choice,image);
  const compared=library.words({...source,box:u.choice.box,text:choice.original},items,choice);
  if(compared?.notes.length){
   const v=library.version(),panel=node('details'),selected=compared.notes.filter(x=>x.selected);
   panel.id='libraryWords';panel.open=true;
   panel.append(node('summary','跨书参校 · '+selected.length+' 处建议，另 '+(compared.notes.length-selected.length)+' 处待查'),
    para('下图按底稿和异读分别标框。旁证不能证明原字。参校建议不改变忠实稿和下方逐词勾选。'));
   for(const n of compared.notes){
    const item=tile(null,'cr-card'),delta={before:{route:n.baseRoute,box:n.originalBox,text:n.raw,chars:n.originalChars},after:{route:n.route,box:n.box,text:n.after,chars:n.chars}};
    item.append(node('strong',(n.selected?'建议核改':'只提示')+'　'+n.before+' → '+n.after),
     para(n.anchor?'相邻 '+n.anchor+' 词一致。':'词表命中。'+(n.echo?'本段另见相同拼法。':'')));
    wordImages(item,delta,image,true);KnowledgePanel.cite(item,n.ref);
    if(n.selected&&s.original===choice.text){
     const offset=n.start+choice.changes.filter(x=>x.before.start<n.start).reduce((t,c)=>t+c.after.text.length-c.before.text.length,0);
     const take=button('在第二层标注此推读',()=>{
      need(library.valid(v)&&active().u===u&&u.text===s.original&&u.text.slice(offset,offset+n.before.length)===n.before,'参照或底稿已变动，请重查。');
      C.conjecture(book(),u,offset,offset+n.before.length,n.after,(KnowledgeAid.summary(n.ref)+'　核图位置 '+n.originalBox.join(',')+'　多路读数 '+n.routes.join(',')).slice(0,360));
      touch();close();loadEditor();tell('已注明推读。出处及原始位置见校记，原始字框保留在多路读数中。')
     });item.append(take)
    }
    panel.append(item)
   }
   panel.append(button('导出参校建议与原字框',()=>{
    need(library.valid(v),'参照已变动，请重查。');
    download(JSON.stringify({kind:'florian-word-review',notes:compared.notes},null,2),'跨书参校_原字框.json')
   }));
   area.append(panel)
  }
  if(review){
   const count=changes.filter(c=>['restore','discover'].includes(c.basis.print?.decision)).length;
   const note=tile(null,'cr-advice');note.id='bookGlyphs';
   if(view){
    const seen=[...changes,...choice.retained.map(t=>t.change)].filter(c=>c.basis.print?.shape).length;
    note.append(node('strong','同书字形 · 另 '+view.pages+' 页 · '+seen+' 处可比 · 新增 '+count+' 条建议'),
     para('只取同一原件其他页的初读。展开词下的「双向核对」可回看原字。新增建议须核字，尤其留意否定词和词尾。'));
    if(count||choice.retained.some(x=>x.reason==='pixels')){
     const plain=node('details');plain.id='printPrevious';
     plain.append(node('summary','对照未启用同书复核的读法'),tile(W.choose(items,{review}).text,'cr-original'));note.append(plain)
    }
   }else note.append(node('small',s.bankFailure||'要做同书字形比对，请在这份原件的另外两页以上使用多路择读。字样不足时沿用原判断。'));
   const marks=C.all(book()).filter(x=>x.u.choice?.source?.sha===source.sha&&x.u.choice.glyphSource).length;
   const pick=button(u.choice.glyphSource?'解除本段字样指定':'将本段指定为字样来源',()=>{
    if(u.choice.glyphSource)delete u.choice.glyphSource;else u.choice.glyphSource=true;
    libraries.delete(book());touch();close();tell('已修改字样来源。重新打开多路择读后生效，请另存项目。')
   });
   pick.id='pinGlyphSource';
   note.append(node('small',(marks?'只用指定片段，共 '+marks+' 段。':'自动选择已比较的片段。')+'最多取前 80 段，不从目标页取字样。'),row(pick));
   area.append(note)
  }
  const withheld=choice.retained||[],excluded=(choice.excluded||[]).filter(t=>t.same);
  if(withheld.length||excluded.length){
   const note=node('details');note.id='wordProtection';
   note.append(node('summary','底稿保护 · '+withheld.length+' 处保留，'+excluded.length+' 处同读未作语境'),
    para('同一处墨迹可能让两路同时读错。以下未采用的异读不在勾选清单中，仍可查原图。'));
   const conflict=t=>t.change.basis.print?.shape?.side===1;
   const first=withheld.filter(conflict);
   if(first.length){
    const heads=para('优先核图 · '+first.length+' 处同书字形支持暂缓的异读。'+first.map(t=>t.change.before.text+' → '+t.change.after.text).join('、')+'。污损难辨时，可选中校读稿中的对应文字，用「语境推读」注明。');
    heads.id='shapeConflict';heads.className='cr-advice';area.append(heads)
   }
   for(const t of excluded)note.append(para('两路均读「'+t.key+'」，未用作依据。'+GermanContext.reasons[t.reason]+'。'));
   for(const {change,reason}of [...first,...withheld.filter(t=>!conflict(t))]){
    const box=tile(null,'cr-card');
    box.append(node('strong','保留「'+change.before.text+'」，暂不改为「'+change.after.text+'」'),para(change.basis.print?.caution==='dots'?'异读只出现一次，复读支持保留变音点，请回看原色图。':reason==='pixels'?'其他页的字形更支持底稿。':GermanContext.reasons[reason]+'。'));
    wordImages(box,change,image,true);printEvidence(box,change,{area:u.choice.box});note.append(box)
   }
   area.append(note)
  }
  if(choice.contests.length){
   const panel=node('details');panel.id='wordContests';
   panel.append(node('summary','多个词表读法 · '+choice.contests.length+' 处'),para('按同一底稿检查句内关系。这里只列出有字框的词表读法，句界不全时仅看框内文字。'));
   for(const c of choice.contests)panel.append(para(explainContest(c)));
   area.append(panel)
  }
  if(!changes.length){
   area.append(para('没有满足替换条件的异读。沿用整段首选，请核原件。'));return
  }
  area.append(para('以整段首选为底稿。同模型的重复读数已降权。词表、相邻词和句内关系辅助判断。两侧均为未减墨原图，框线来自各路 OCR。括号内为词内字位，∅ 表示缺位。重墨可能让字框偏移，须看完整词。'));
  const draft=tile(null,'cr-original'),list=tile(),checks=[];
  draft.id='wordDraft';
  const selected=()=>changes.filter((_,i)=>checks[i].checked);
  const record=()=>W.proof(source,u.choice.box,choice,selected());
  const adopt=button('采用勾选后的整段',()=>{
   need(s.u===active().u&&u.text===s.original,'校读稿已变，请重新打开。');
   need(selected().length,'请先选取一处改词。');
   const proof=record(),next=[...(u.wordLog||[]),proof];
   C.validateProbes({...u,wordLog:next},s.p.n,wordSource(s).sha);
   if(!confirm('将用上方预览替换整段校读稿。原有手改也会被替换，原稿记入校读记录。保留译文并转待核。继续？'))return;
   C.log(book(),u,'逐词采用 '+proof.changes.length+' 处，保留原词与字框',u.text);
   C.changed(book(),u,'text',proof.text);u.wordLog=next;
   touch();close();loadEditor();tell('已保留逐词证据。请另存项目，并核对校译稿。')
  },'solid');adopt.id='adoptWords';
  const save=button('导出勾选的证据坐标',()=>wordDownload(record()));save.id='wordExport';
  function sync(){
   const chosen=selected();draft.replaceChildren();
   let start=0;
   for(const {before:a,after:b} of chosen){
    draft.append(choice.original.slice(start,a.start),node('mark',b.text));start=a.start+a.text.length
   }
   draft.append(choice.original.slice(start));
   adopt.disabled=!chosen.length||draft.textContent===u.text;save.disabled=!chosen.length
  }
  for(const change of changes){
   const {before:a,after:b}=change,card=tile(null,'wc-card'),line=node('label'),tick=node('input');
   tick.type='checkbox';tick.checked=true;tick.onchange=sync;checks.push(tick);
   line.append(tick,node('strong',a.text+' → '+b.text));
   const hint=wordReason(change);
   card.append(line,node('small',hint));sentenceContext(card,change,choice.original);reviewEvidence(card,change,choice.original);wordImages(card,change,image);printEvidence(card,change,{area:u.choice.box});list.append(card)
  }
  area.append(node('small','勾选后的整段预览 · 绿色为拟替换词'),draft,list,row(adopt,save),
   node('small','校读稿与整段首选可能不同。采用前请核对整段预览，保存 .fedit 以保留原件与证据。'));
  sync()
 }
 function wordHistory(s){
  if(!s.u.wordLog?.length)return;
  const archive=node('details');archive.id='wordHistory';
  archive.append(node('summary','已采用的逐词证据 · '+s.u.wordLog.length+' 次'));
  for(const v of s.u.wordLog.slice().reverse()){
   const target=tile(),show=button('回看原图',async()=>{
    const im=await work(signal=>render(s.p,v.box,0,signal));
    try{
     target.replaceChildren();
     for(const c of v.changes){
      const card=tile(null,'wc-card');card.append(node('strong',c.before.text+' → '+c.after.text));
      card.append(node('small',wordReason(c)));sentenceContext(card,c,v.original);reviewEvidence(card,c,v.original);wordImages(card,c,im);printEvidence(card,c,{area:v.box});target.append(card)
     }
    }finally{im.width=im.height=0}
   });
   archive.append(row(node('strong','图 '+v.page+' · '+v.changes.length+' 处 · '+new Date(v.at).toLocaleString()),show,button('导出证据坐标',()=>wordDownload(v))),
    tile(v.text,'cr-original'),target)
  }
  add(archive)
 }
 function chosenView(host,s,image){
  host.replaceChildren();if(!s.u.choice)return;
  const {items}=s.u.choice,{ranked,warnings,support}=Q.rank(items);
  const best=items[ranked[0].index],status=tile(null,'cr-advice');
  status.append(node('strong',(warnings.length?'优先复核':'建议先看')+' · '+Q.label(best)),
   tile('忽略标点、空白和长 s 差异后，A 有 '+support[0]+' 路、B 有 '+support[1]+' 路与首选相同。'));
  if(warnings.length)status.append(tile(warnings.join('。')+'。','cr-dispute'));
  const against=node('select');against.id='choiceAgainst';against.setAttribute('aria-label','选择对照读数');
  const candidates=ranked.slice(1).map(v=>items[v.index]);
  const other=candidates.find(t=>t.model!==best.model&&t.text!==best.text)||candidates.find(t=>t.text!==best.text)||candidates[0];
  candidates.forEach((c,i)=>against.add(new Option(Q.label(c)+(c.text===best.text?' · 同读':!c.text.trim()?' · 未读出':''),i)));
  against.value=String(candidates.indexOf(other));
  const display=tile(null,'cr-card');display.id='choiceDiff';
  const show=t=>t?t.replaceAll(' ','␣').replaceAll('\n','↵').replaceAll('\t','⇥'):'∅';
  function candidate(c,title){
   const line=tile(null,'cr-original'),box=tile(null,'cr-candidate');
   let last=0;
   for(const [a,b,n] of c.spans)if(n<60){
    const mark=node('mark',c.text.slice(a,b));mark.title='词置信 '+n;
    line.append(c.text.slice(last,a),mark);last=b
   }
   line.append(c.text.slice(last)||(!c.text.trim()?'〔未读出〕':''));
   const head=row(node('strong',title+' · '+Q.label(c)));
   if(c.text.trim()&&c.text!==s.original)head.append(button('采用此整段',()=>{
    const u=s.u;
    need(u===active().u&&u.text===s.original,'原文已变动，请重新打开。');
    if(!confirm('将整段校读稿替换为 '+Q.label(c)+'，译文保留并转待核。继续？'))return;
    C.log(book(),u,'采用择读 '+Q.label(c),u.text);C.changed(book(),u,'text',c.text);
    touch();close();loadEditor();tell('校读稿已更新，请核对分歧和注号。')
   }));
   box.append(head,line);return box
  }
  function compare(){
   const c=candidates[+against.value],diffs=Q.differences(best.text,c.text);
   display.replaceChildren(candidate(best,'首选'),candidate(c,'对照'));
   display.append(node('strong','逐字对齐 · '+diffs.length+' 处分歧'));
   if(!diffs.length){display.append(para('两稿一致，仍可能同错。'));return}
   display.append(node('small','位置按首选从 1 起计，含空格、标点。∅ 为缺位，␣ 为空格，↵ 为换行。'));
   const table=tile(null,'cr-variants');
   for(const s of ['首选行 · 字','首选','对照'])table.append(node('b',s));
   for(const d of diffs)table.append(node('small',d.line+' · '+d.col),node('span',show(d.left)),node('span',show(d.right)));
   display.append(table)
  }
  against.onchange=op(compare);
  const explain=node('details');explain.append(node('summary','查看 '+items.length+' 路排序依据和原始读数'),
   para('按每路与 A、B 两组有效候选的平均字差等权排序，命中不同的常见德文虚词每个抵 0.45 字。词置信只提示风险，黄色为低于 60 的词。各路共享书影，易有相同误读。'));
  for(const [i,r] of ranked.entries()){
   const c=items[r.index];
   explain.append(node('small',(i+1)+'　'+Q.label(c)+(r.value>=1e6?'　缺读':'　平均字差 '+r.diff.toFixed(2)+'　虚词 '+r.known+'　词置信 '+(r.conf==null?'无':r.conf.toFixed(1)))),
    tile(c.text||'〔未读出〕','cr-original'))
  }
  host.append(status);wordView(host,s,image);
  host.append(row(node('strong','对照'),against),node('small','黄底为低置信词。切换路线可逐处查差异，未确认前校读稿保持原样。'),display,explain);compare()
 }
 on('choiceRead',async()=>{
  const s=enter('德文多路择读 · 逐字对齐'),u=s.u;
  add(para('适合单栏的短段和脚注。两模型比较原色、轻减墨、强减墨整段及可分行的减墨读数。首选保留一份完整原读，不能保证每个字都对。'));
  const preview=tile(null,'cr-card'),result=tile();result.id='choiceResult';
  const prepare=async signal=>{
   s.bank=null;s.bankFailure='';
   try{s.bank=await sameBook(s,signal)}
   catch(e){
    if(signal.aborted||e.name==='AbortError')throw e;
    s.bankFailure='未能加载其他页字样，已沿用原读数。'+e.message
   }
  };
  const run=button('比较本段读数',async()=>{
   if(u.choice&&!confirm('更新本段多路读数？校译稿与其他候选均保留。'))return;
   const choice=await work(async signal=>{
    await loadModel();
    const draw=r=>render(s.p,u.box,r,signal);
    const {items}=await Q.collect(draw,signal,tell);
    const review=await GermanContext.collect(items,image,draw,signal,tell);
    await prepare(signal);
    return {box:u.box.slice(),items,source:wordSource(s),review,...(u.choice?.glyphSource?{glyphSource:true}:{})}
   });
   const {items}=choice;
   C.validateProbes({...u,choice},s.p.n,choice.source.sha);Q.rank(items);W.choose(items,{review:choice.review});
   u.choice=choice;recorded(s,'多路择读');chosenView(result,s,image);
   tell('已记录候选，校读稿未改。')
  },'solid');run.id='runChoice';
  wordHistory(s);add(preview,row(run),result);
  const image=await work(async signal=>{
   if(u.choice?.review){await loadModel();await prepare(signal)}
   return render(s.p,u.box,0,signal)
  });
  image.setAttribute('aria-label','多路择读原始选框');preview.append(image);chosenView(result,s,image)
 });
 // 整行复读和原多路择读分库存证，只导出建议。已编辑的德文不进入候选生成。
 if($('lineCompare'))on('lineCompare',async()=>{
  const s=enter('整行图像校读'),{u,p}=s,choice=u.choice;
  if(!choice){
   add(para('先在本段用「多路择读」保存原框和识别读数，再回到这里核对整行。'));
   return
  }
  const sha=wordSource(s).sha,doc=book(),still=()=>doc===book()&&u===active().u&&u.choice===choice&&u.text===s.original;
  const target=tile();target.id='lineEvidence';
  const run=button('按原图复读整段',async()=>{
   need(still(),'当前段或原稿已变，请重新打开。');
   const result=await work(async signal=>{
    await loadModel();
    const image=await render(p,choice.box,0,signal);
    try{
     const pack=await g.LineRead.collect(image,signal,tell);
     const bank=await sameBook(s,signal);
     if(signal.aborted)throw new DOMException('已停止','AbortError');
     const view=bank?BookGlyph.target(bank,wordSource(s),image):null;
     const data=g.LineRead.decide(g.LineRead.build(choice,pack,view));
     const previews=data.notes.map(q=>{
      const [,a,,b]=pack.lines.find(v=>v.n===q.line).rect;
      const cut=R.cut(image,a,b,1),ctx=cut.getContext('2d');
      const left=q.box[0]*cut.width/1e6,right=q.box[2]*cut.width/1e6;
      ctx.fillStyle='#f4b33538';ctx.fillRect(left,0,right-left,cut.height);
      ctx.strokeStyle='#b3510b';ctx.lineWidth=3;ctx.strokeRect(left,2,right-left,cut.height-4);
      cut.setAttribute('aria-label','第 '+q.line+' 行 · '+q.before+' 原框');return cut
     });
     return {pack,data,previews,bank:!!bank}
    }finally{image.width=image.height=0}
   });
   need(still(),'段落改变，本次结果未写入。');
   const {pack,data,previews,bank}=result;
   const strong=data.notes.filter(v=>v.grade==='复核建议').length;
   target.replaceChildren(node('h3',pack.lines.length+' 行 · '+strong+' 处复核建议 · '+(data.notes.length-strong)+' 处语境推读'));
   if(!bank)target.append(para('同一原件可用的异页字样不足，本次未用同书比对。'));
   if(!data.notes.length)target.append(para('没有达到提示条件的候选，仍可展开逐行读数。'));
   const show=button('导出本段校读证据',()=>{
    need(still(),'段落改变，请重新复读。');
    download(JSON.stringify({kind:'florian-lines-review',version:1,id:u.id,sha,location:C.locator(doc,s),pack,data},null,2),'整行复核_图'+p.n+'.json')
   });show.id='lineSave';target.append(row(show));
   for(const [i,z]of data.notes.entries()){
    const q=z.pick,card=tile(null,'cr-card'),weak=z.grade==='语境推读';
    card.append(node('strong','第 '+z.line+' 行　'+z.before+' → '+q.word+'　'+z.grade),
     node('p',weak?'〔推读〕本行证据偏弱，保留原读。':'仅供核原图与上下文。原稿未改。',weak?'ka-risk':''),
     previews[i],tile('旧框读法　'+z.prior.join('、')),tile('整行复读　'+z.reads.map(v=>v.key).join('、')));
    card.append(tile('候选来自'+q.origin+'。'+(q.n?'复读中出现 '+q.n+' 次，来自 '+q.models+' 个识别模型。':'此处各路均未直接读出该词。')));
    if(q.whole?.matches?.length)card.append(tile('同书近例　'+q.whole.matches.map(v=>'图 '+v.page+' '+v.word).join('、')));
    if(q.shape?.side)card.append(tile(q.shape.side>0?'异页字形支持候选。':'异页字形支持底稿。'));
    if(q.reason)card.append(tile('保留疑问　'+q.reason));
    target.append(card)
   }
   const all=node('details');all.append(node('summary','对照每行的原始复读结果（共 '+pack.lines.length+' 行，向下滚动查看）'));
   for(const line of pack.lines){
    all.append(node('h4','第 '+line.n+' 行'));
    for(const v of line.reads)all.append(tile(v.model+' · '+['保留细笔','横向减墨','双向减墨'][v.pass]+'　'+v.text,'cr-original'))
   }
   target.append(all)
  },'solid');
  run.id='lineRun';
  add(para('按原选区重新分行，以两种本地模型比较三种墨量处理。只列出旧词框中未见的新候选。已有译文和人工改字不参与识别。'),
   para('橙框标出对照位置。语境推读可能全部读错，核对前请勿当作原文。关闭后不保留本次建议，可先导出证据。'),row(run),target)
 });
 function fineView(target,s,source){
  const f=s.u.fine;target.replaceChildren();if(!f)return;
  target.append(node('h3','已存逐行读数 · '+DetailOCR.labels[f.radius]+' · '+f.rows.length+' 行'),caution(s));
  const control=f.control||(s.u.detail?.radius===1?s.u.detail.texts:null);
  if(control){
   const box=tile(null,'cr-advice');box.id='fineControl';
   box.append(node('strong','同框对照 · 整段轻减墨'),tile('以下为完整选框，可能包含未勾选的边缘行。请与下方逐行读数对照。'));
   control.forEach((t,j)=>box.append(node('small',j?'B · fraktur':'A · deu_latf'),node('div',t||'〔未读出〕','cr-original')));
   target.append(box)
  }
  if(f.omitted)target.append(para('有 '+f.omitted+' 条检测到的墨迹未送识别。请核对边缘残行和注号。'));
  for(const [j,r] of f.rows.entries()){
   const section=tile(null,'cr-card'),a=Math.floor(r.a*source.height/f.height),b=Math.ceil(r.b*source.height/f.height);
   const img=R.cut(source,a,b,Math.min(1,1500/source.width));img.setAttribute('aria-label','选框内第 '+(j+1)+' 条原始书影');
   section.append(node('small','选行 '+(j+1)+'　'+(C.norm(r.texts[0])===C.norm(r.texts[1])?'两稿同读，仍须看图':'两稿有分歧')),img);
   r.texts.forEach((t,k)=>{
    const line=tile(null,'cr-line');line.append(node('small',k?'B · fraktur':'A · deu_latf'),node('span',t||'〔未读出〕'));
    const adopt=replaceButton(s,t);if(adopt)line.append(adopt);section.append(line)
   });
   target.append(section)
  }
 }
 on('fineRead',async()=>{
  const s=enter('重墨小字 · 逐行对照'),u=s.u;
  add(para('同一栏框选 1–12 行，先核对预览。墨量只能提示笔画粘连，逐行或强减墨可能多错。自动模式逐行识别时保留整段轻减墨对照。'));
  const strength=node('select');strength.id='fineMode';strength.setAttribute('aria-label','逐行减墨强度');
  strength.add(new Option('自动判断墨量','auto'));
  const names=['原色','轻减墨','强减墨'];
  for(const [i,t] of names.entries())strength.add(new Option(t,i));
  const advice=tile(null,'cr-advice');advice.id='inkAdvice';
  const summary=tile(null,'cr-tip'),preview=tile(null,'cr-preview'),result=tile();result.id='fineResult';
  const run=button('识别选中行',async()=>{
   const chosen=bands.filter((v,i)=>boxes[i].checked);
   need(chosen.length,'请选至少一行。');
   if(u.fine&&!confirm('将更新本段逐行候选。原始双读、整段复读和校译稿均保留。继续？'))return;
   const auto=strength.value==='auto';
   let missing='';
   const control=u.fine?.control|| (u.detail?.radius===1?u.detail.texts:null);
   const fine=await work(async signal=>{
    const rows=await R.fine(processed,chosen,signal,(i,n)=>tell('正在双读第 '+i+' / '+n+' 行…'));
    const next={box:u.box.slice(),radius,height:processed.height,omitted:bands.length-rows.length,rows};
    if(control)next.control=control.slice();
    else if(auto){
     let light;
     try{
      tell('正在保留整段轻减墨对照…');
      light=radius===1?processed:await render(s.p,u.box,1,signal);
      const texts=await R.whole(light,signal);
      need(texts.every(t=>C.clean(t)),'读数过长');
      next.control=texts
     }catch(e){
      if(signal.aborted||e.name==='AbortError')throw e;
      missing='整段对照未取得。'+e.message
     }finally{if(light&&light!==processed)light.width=light.height=0}
    }
    return next
   });
   C.validateProbes({...u,fine});u.fine=fine;
   recorded(s,'逐行复读 '+fine.rows.length+' 行');fineView(result,s,source);result.scrollIntoView({block:'nearest'});
   tell('已存逐行候选，原文和译稿未改。'+missing,!!missing)
  },'solid');
  run.id='runFine';run.disabled=true;
  const toggle=button('全选',()=>boxes.forEach(x=>x.checked=true));
  const block=button('按建议整段复读',async()=>{
   if(u.detail&&!confirm('将更新整段复读候选。逐行读数、普通双读和校译稿均保留。继续？'))return;
   const texts=await work(signal=>R.whole(processed,signal));
   need(texts.every(t=>C.clean(t)),'读取结果过长，请缩小原段。');
   u.detail={box:u.box.slice(),radius,texts};
   recorded(s,'按墨量整段复读 · '+names[radius]);close();$('reads').open=true;
   tell('已按'+names[radius]+'整段复读。请展开原始读数核对，校读稿和译稿未改。')
  },'solid');block.id='inkBlock';block.hidden=true;
  add(advice,row(strength,block,toggle,run),summary,preview,result);
  let bands=[],boxes=[],source,processed,assessment,radius;
  async function setup(){
   run.disabled=true;block.hidden=true;toggle.disabled=true;preview.replaceChildren();summary.textContent='';boxes=[];
   await work(async signal=>{
    if(!source)source=await render(s.p,u.box,0,signal);
    if(processed&&processed!==source)processed.width=processed.height=0;
    if(!assessment)assessment=R.ink(source);
    const auto=strength.value==='auto';radius=auto?assessment.radius:+strength.value;
    processed=radius?await render(s.p,u.box,radius,signal):source;
    bands=R.lines(R.profile(processed));
    const plan=R.suggest(assessment,bands);
    const {level,fill,weight,count}=assessment;
    const stats=fill?'按 '+count+' 行估算，字身墨量 '+Math.round(100*fill)+'%，相对笔画宽度 '+Math.round(100*weight)+'%。':'';
    const action=plan.byLine?'逐行识别':'整段复读';
    advice.replaceChildren(node('strong','原图判断 · '+level+'　建议'+names[assessment.radius]+'、'+action),
     tile(stats+plan.reason+(auto?'':' 当前已手动改为'+names[radius]+'。')));
    block.hidden=!auto||plan.byLine;
    run.classList.toggle('solid',block.hidden);
    toggle.disabled=false;
    if(!bands.length||bands.length>18){
     summary.textContent='检测到 '+bands.length+' 条墨迹带。请缩小选区、换减墨强度或使用整段复读。';return
    }
    for(const [i,v] of bands.entries()){
     const label=node('label'),x=node('input');x.type='checkbox';x.checked=!v.edge;
     x.setAttribute('aria-label','第 '+(i+1)+' 条'+(v.edge?' · 疑似残行':''));boxes.push(x);
     label.append(x,node('span',String(i+1)+(v.edge?' 残？':'')),R.cut(processed,v.a,v.b,Math.min(1,1370/processed.width)));
     if(v.edge)label.className='cr-edge';preview.append(label)
    }
    summary.textContent='检测到 '+bands.length+' 条墨迹带。'+(bands.some(v=>v.edge)?'疑似边缘残行未选中，可手动勾回。':'如有错分或漏行，请重新框选。');
    run.disabled=false
   })
  }
  strength.onchange=op(setup);await setup();fineView(result,s,source)
 });

 function greekResults(host,s,image){
  host.replaceChildren();if(!s.u.greek?.length)return;
  host.append(node('h3','局部读数 · '+s.u.greek.length+' 处'),caution(s));
  const [x,y,w,h]=s.u.box;
  for(const [j,v] of s.u.greek.entries()){
   const card=tile(null,'cr-card'),[l,t,r,b]=v.box;
   const pairs=v.pairs.concat(v.guarded||[]),{words,positions,support,conflict,stable,weak,detached,changed}=Q.hellenic(pairs);
   const preview=node('canvas');
   preview.width=Math.max(1,Math.round(r/w*image.width));preview.height=Math.max(1,Math.round(b/h*image.height));
   preview.getContext('2d').drawImage(image,(l-x)/w*image.width,(t-y)/h*image.height,preview.width,preview.height,0,0,preview.width,preview.height);
   preview.className='cr-glyph';
   const remove=button('移除此框',()=>{
    if(!confirm('删除这处局部读数？校读稿文字保持原样。'))return;
    s.u.greek.splice(j,1);if(!s.u.greek.length)delete s.u.greek;
    recorded(s,'移除希腊文选框');greekResults(host,s,image)
   });
   const msg=conflict?'字母有分歧或缺读，请核原图':positions.some(t=>t.conflict)?'同字附标有分歧':'请核附标及标点';
   card.append(row(node('strong','选框 '+(j+1)+'　'+msg),remove),preview);
   const mode=v.guarded?'包含护标读数':'旧版读数，重新识别同框可增加护标对照';
   const note=tile(null,'cr-advice');note.append(node('strong','附标对照 · '+support+' / '+pairs.length*2+' 路与首项基字相同'));
   note.append(tile(mode+'。按字母和数字计位，忽略空格与标点。只比较基字串相同的读数。'));
   const ev=words[0].evidence;
   note.append(node('strong','词形与语境 · '+(changed?'已调整首选顺序':'保留原首选')));
   if(ev.notes.length)note.append(tile(ev.notes.join('。')+'。'));
   if(!ev.links)note.append(tile('框内没有可判的相邻词搭配。需要时请连同冠词或介词一起框选。'));
   if(ev.risks.length)note.append(tile('待核 · '+ev.risks.join('。')+'。','cr-dispute'));
   if(stable&&conflict)note.append(tile('四路原色字形一致，优先保留。减墨后有异读。'));
   if(weak)note.append(tile('待核 · 基字读数分散，请勿按首项定稿。','cr-dispute'));
   if(detached)note.append(tile('待核 · 元音或 ρ 前有独立符号，请分辨气符与引号。','cr-dispute'));
   for(const pos of positions){
    const label=tile('第 '+pos.index+' 字　'+pos.variants.map(z=>z.letter+'（'+z.marks+'）× '+z.n).join('　/　'),'cr-mark');
    if(pos.conflict){label.classList.add('cr-dispute');label.prepend('待核 · ')}
    note.append(label)
   }
   if(!positions.length)note.append(tile('同组未读出附标，仍请对照原图。'));
   card.append(note);
   for(const item of words){
    const line=tile(null,'cr-line'),text=node('span',item.text,'cr-hellenic');text.lang='grc';
    const tag=node('small',item.origins.length+' / '+pairs.length*2+' 次');tag.title=item.origins.join('、');
    const adopt=replaceButton(s,item.text);
    line.append(tag,text);if(adopt)line.append(adopt);card.append(line);
    if(item!==words[0]&&item.evidence.risks.length)card.append(node('small',item.evidence.risks.join('。 '),'cr-dispute'))
   }
   const all=node('details');all.append(node('summary','查看各模型及取图方式'));
   for(const [i,pair] of pairs.entries()){
    all.append(para(R.mode(i)+'　grc　'+(pair[0]||'〔无〕')+'　/　Greek　'+(pair[1]||'〔无〕')))
   }
   card.append(all);host.append(card)
  }
 }
 on('greekRead',async()=>{
  const s=enter('德文中的希腊文 · 局部对读'),u=s.u;
  add(para('在下图框住一个词或一行短语，留出上方气符、重音和下方小字。相邻德文字母尽量留在框外。护标取图只减淡字身中部，无法分清字身时保留原色。四路原色字形一致时优先保留。同时比较基字、附标、常见词形和框内相邻词。专名、缩合与残词可能例外，只列实际读数。出现次数不代表置信度。'));
  const image=await work(signal=>render(s.p,u.box,0,signal));
  const view=tile(null,'cr-scroll'),stage=tile(null,'cr-image'),marquee=tile(null,'cr-rect');
  image.id='greekImage';image.setAttribute('aria-label','在本段原件框选希腊文');
  marquee.hidden=true;stage.append(image,marquee);view.append(stage);
  const results=tile(),inputs=[],controls=tile(null,'cr-fields');results.id='greekResults';
  const zoom=node('select');zoom.setAttribute('aria-label','局部图放大');
  for(const size of [1,2,3,4])zoom.add(new Option('放大 '+size+' 倍',size));
  zoom.onchange=()=>{stage.style.width=100*+zoom.value+'%'};
  for(const [i,t] of ['左','上','宽','高'].entries()){
   const label=node('label',t),x=node('input');x.type='number';x.min=String(i>=2?1:0);x.max=String(i%2?image.height:image.width);
   x.id='greek-'+i;label.append(x);inputs.push(x);controls.append(label)
  }
  const run=button('识别希腊文',async()=>{
   const [l,t,r,b]=inputs.map(i=>i.valueAsNumber),[x,y,w,h]=u.box;
   need(valid()&&r>=15&&b>=10,'请在图内选择足够大的文字区域。');
   const W=+image.dataset.fullWidth,H=+image.dataset.fullHeight,ox=Math.round(x*W),oy=Math.round(y*H);
   const X=Math.max(x,(ox+l)/W),Y=Math.max(y,(oy+t)/H);
   const box=[X,Y,Math.min(x+w,(ox+l+r)/W)-X,Math.min(y+h,(oy+t+b)/H)-Y];
   const list=(u.greek||[]).slice(),same=list.findIndex(v=>JSON.stringify(v.box)===JSON.stringify(box));
   need(same>=0||list.length<32,'每段最多保留 32 个选框。');
   if(same>=0&&!confirm('重新识别并更新同一选框的读数？'))return;
   const pairs=await work(signal=>R.greek(rad=>render(s.p,box,rad,signal),signal,(i,n)=>tell('本机希腊文对读 '+i+' / '+n+'…')));
   const probe={box,pairs:pairs.slice(0,4),guarded:pairs.slice(4)};
   if(same<0)list.push(probe);else list[same]=probe;
   C.validateProbes({...u,greek:list});u.greek=list;recorded(s,'希腊文局部双读');
   greekResults(results,s,image);results.querySelectorAll('.cr-card')[same<0?list.length-1:same].scrollIntoView({block:'nearest'});
   tell('已保存读数。请核对气符、重音和词尾，原文未改。')
  },'solid');
  run.id='runGreek';run.disabled=true;
  const valid=()=>{
   const [l,t,r,b]=inputs.map(i=>i.valueAsNumber);
   return [l,t,r,b].every(Number.isInteger)&&l>=0&&t>=0&&r>0&&b>0&&l+r<=image.width&&t+b<=image.height
  };
  function draw(){
   marquee.hidden=run.disabled=!valid();
   if(marquee.hidden){if(inputs.every(x=>x.value))tell('请把整框放在本段图内，左加宽不超过 '+image.width+'，上加高不超过 '+image.height+'。',true);return}
   tell('');
   ['left','top','width','height'].forEach((k,i)=>marquee.style[k]=100*inputs[i].valueAsNumber/(i%2?image.height:image.width)+'%')
  }
  inputs.forEach(x=>x.oninput=draw);
  function point(e){
   const r=image.getBoundingClientRect(),pos=(n,max)=>Math.round(Math.max(0,Math.min(1,n))*max);
   return [pos((e.clientX-r.left)/r.width,image.width),pos((e.clientY-r.top)/r.height,image.height)]
  }
  let start;
  image.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();start=point(e);image.setPointerCapture(e.pointerId)};
  image.onpointermove=e=>{
   if(!start)return;
   const [l,t]=start,[x,y]=point(e);
   [Math.min(l,x),Math.min(t,y),Math.abs(l-x),Math.abs(t-y)].forEach((v,i)=>inputs[i].value=v);draw()
  };
  image.onpointerup=e=>{image.onpointermove(e);start=null};image.onpointercancel=()=>{start=null};
  add(row(zoom,node('small','本段 '+image.width+' × '+image.height+' 像素，拖框后可微调')),view,controls,row(run),results);
  greekResults(results,s,image)
 });

 on('crossRead',async()=>{
  const s=enter('跨页脚注 · 对照原页'),b=book(),flat=C.all(b);
  const loc=x=>C.locator(b,x),entry=id=>flat.find(x=>x.u.id===id);
  const linked=u=>flat.filter(v=>v.u.kind==='续注'&&v.u.parent===u.id);
  const chosen=s.u,here=entry(chosen.id);
  const original=chosen.kind==='原注'?here:chosen.kind==='续注'?entry(chosen.parent):null;
  const target=chosen.kind==='续注'?'原注':chosen.kind==='原注'?'续注':'原注';
  const options=flat.filter(x=>{
   if(x.u.kind!==target||x===here)return false;
   if(chosen.kind==='续注')return x.i===s.i-1&&x.u.id!==chosen.parent;
   if(chosen.kind==='原注')return x.i===s.i+1&&!x.u.parent;
   return x.i===s.i
  });
  const open=x=>{close();return go(x.i,x.p.units.indexOf(x.u))};
  if(!['原注','续注'].includes(chosen.kind)){
   add(para('本页登记的原注如下。请选择原注查看上下页，或先框选页脚登记为原注。'));
   for(const x of options)add(row(button(loc(x),()=>open(x)),node('small',x.u.parent===chosen.id?'已关联本段':x.u.parent?'关联其他段':'尚未关联')));
   return
  }
  const anchor=original&&entry(original.u.parent),chain=original?[original,...linked(original.u)]:[here];
  const problems=chain.map(x=>C.continuationRisk(b,x.u)||C.noteRisk(b,x.u));
  const repeated=new Set(chain.map(x=>x.i)).size!==chain.length;
  if(anchor)add(row(button('回正文 · '+loc(anchor),()=>open(anchor))));
  else if(original){
   const hint=C.anchorHint(original.p,original.u);
   add(para(original.u.parent==='outside'?'正文在卷外，请查校记。':hint||'原注没有对应正文，请先核对印本注号。'));
   if(hint){
    const bodies=flat.filter(x=>x.i===original.i&&x.u.kind==='正文'&&C.noteTokens(x.u.text).length);
    for(const x of bodies.slice(0,6))add(row(button('查正文 · '+loc(x),()=>open(x)),node('small',C.noteTokens(x.u.text).slice(0,8).join('、'))))
   }
  }
  add(para('只按已经登记的关联显示原文。页界、断词和缺字保留在各自的图下。相邻或同号只能提示候选。'));
  if(repeated)add(para('同一页有多段，请核对段序。'));
  const report=[b.title,b.edition,'跨页注释工作稿 · 只列已登记片段，不代表全注或人工审定',anchor?'正文　'+loc(anchor):'正文未收入或待核'];
  const pictures=[];
  if(chain.length>1){
   const preview=tile(null,'cr-bridge');
   preview.id='noteSeam';
   for(let i=1;i<chain.length;i++){
    const left=chain[i-1],right=chain[i];
    const safe=right.i===left.i+1&&!problems[i]&&!problems[i-1]&&!repeated;
    const r=tile(null,'cr-seam');
    r.append(node('span',left.u.text.trimEnd().slice(-88)||'〔未转写〕'),node('b',safe?'图 '+(left.i+1)+' → '+(right.i+1):'关系待核 · 不合并'),node('span',right.u.text.trimStart().slice(0,88)||'〔未转写〕'));
    preview.append(r)
   }
   add(preview)
  }else add(para('这条注释目前只有一段。尚未登记另一页时，请先到相邻页框选原注或续注。'));
  function part(x,warning,offer=false){
   const v=x.u,box=tile(null,'cr-card'),head=row(node('strong',loc(x)),button('定位',()=>open(x)));
   if(offer){
    const label=C.compareMarks(chosen.mark,v.mark);
    head.append(node('small',label==='未知'?'请对照注号及上下文':label));
    if(label!=='异号'&&chosen.parent!=='outside'&&(!chosen.parent||chosen.kind==='原注')){
     const pair=button('确认关联',()=>{
      const from=chosen.kind==='原注'?v:chosen,to=chosen.kind==='原注'?chosen:v;
      need(!from.parent,'续注已有对应段，请先在关联栏复核。');
      if(!confirm('将“'+loc(entry(from.id))+'”接到“'+loc(entry(to.id))+'”？请先逐行核对，两段仍需复核。'))return;
      C.log(b,from,'关联上一页原注',from.parent);C.changed(b,from,'parent',to.id);touch();loadEditor();close();tell('已记录关联，核验状态请重新确认。')
     });
     pair.classList.add('link-note');head.append(pair)
    }else if(label==='异号')warning='异号，暂停快捷关联。请核对资料后在关联栏处理。'
   }
   const image=tile('读取原图…','cr-facsimile');
   box.append(head,node('small',C.status(v)+(warning?'　'+warning:'')),image,node('p',v.text||'〔未转写〕','cr-original'));
   if(v.zh)box.append(node('p','译稿　'+v.zh));
   if(v.doubt)box.append(node('small','存疑　'+v.doubt));
   if(v.decision)box.append(para('结论　'+v.decision));
   add(box);pictures.push({x,image})
  }
  for(const [j,x] of chain.entries()){
   const v=x.u;
   report.push('',loc(x)+'　'+C.status(v),v.id+'　原件 SHA-256 '+b.files[x.p.file].sha,'框　'+v.box.map(z=>(z*100).toFixed(3)+'%').join(' '),
    v.text||'〔未转写〕','译稿　'+(v.zh||'〔无〕'),'存疑　'+(v.doubt||'无登记'),'核查结论　'+(v.decision||'未登记'));
   if(problems[j])report.push('关联提示　'+problems[j]);
   part(x,problems[j])
  }
  if(chain.length>1){
   const out=button('导出跨页对照 TXT',()=>download(report.join('\n'),'跨页脚注_图'+(chain[0].i+1)+'.txt'));out.id='exportChain';add(row(out))
  }
  if(options.length){
   add(node('h3','邻页候选 · 尚未关联'));
   for(const item of options.slice(0,8))part(item,'',true);
   if(options.length>8)add(para('仅预览前八条，其他条目请在关联栏查阅。'))
  }
  await work(async signal=>{
   for(const {x,image} of pictures){
    if(signal.aborted)break;
    try{image.replaceChildren(fitImage(await render(x.p,x.u.box,0,signal)))}
    catch(e){if(signal.aborted)throw e;image.textContent='该框无法绘制，请定位原页查看。'}
   }
  })
 });
 // 按同一个项目、原页和段号取图。导出清单只保留数值、原生字框和可追溯的页号。
 function inkPreview(image,rect,label){
  const [x,y,r,b]=rect.map((v,i)=>Math.round(v*(i%2?image.height:image.width)/1e6));
  const l=Math.max(0,x-4),t=Math.max(0,y-4),w=Math.min(image.width,r+4)-l,h=Math.min(image.height,b+4)-t;
  const c=node('canvas');c.width=w;c.height=h;
  c.setAttribute('role','img');c.setAttribute('aria-label',label);
  c.getContext('2d').drawImage(image,l,t,w,h,0,0,w,h);
  return c
 }
 async function variantInk(s,variants,signal,show=false){
  const b=book(),hit=C.all(b).find(z=>z.u.id===s.uid&&z.p.n===s.page&&b.files[z.p.file].sha===s.sha);
  need(hit&&hit.u.text===s.text,'当前原文或原件已变，请重新参校。');
  const {u,p}=hit,choice=u.choice,pictures=[];
  const list=variants.flatMap(x=>[x,...BookGlyph.repeats(s.text,x)]);
  const empty=decision=>({records:list.map(({before,after,start,end})=>({before,after,start,end,decision,side:0,recommend:''})),pictures});
  if(!choice||choice.items!==s.readings)return empty('请先在本段保存多路择读');
  await loadModel();
  let bank;
  try{bank=await sameBook(hit,signal)}finally{tell('')}
  if(!bank)return empty('请先在同一原件另外两页保存多路择读');
  if(signal.aborted||b!==book())throw Error('本次核对已停止。');
  const image=await render(p,choice.box,0,signal);
  try{
   const view=BookGlyph.target(bank,wordSource(hit),image),records=[];
   for(const x of list){
    const z=BookGlyph.inspectVariant(view,s,choice,x);
    records.push({before:x.before,after:x.after,start:x.start,end:x.end,...z});
    if(!show||!z.wordRect)continue;
    const samples=[{text:'本书词框',image:inkPreview(image,z.wordRect,x.before+' 原图')}];
    pictures[records.length-1]=samples;
    if(z.split){
     const [x,y,w,h]=z.split.bounds,c=node('canvas'),label='分字路径 · 橙线穿过较多墨迹';
     c.width=w;c.height=h;c.setAttribute('role','img');c.setAttribute('aria-label',label);
     const ctx=c.getContext('2d');ctx.drawImage(image,x,y,w,h,0,0,w,h);
     for(const cut of z.split.cuts){
      ctx.beginPath();cut.path.forEach((col,row)=>row?ctx.lineTo(col,row):ctx.moveTo(col,row));
      ctx.lineWidth=3;ctx.strokeStyle='#ffffffb0';ctx.stroke();
      ctx.lineWidth=1.6;ctx.strokeStyle=cut.cross>=32?'#cc4b05':'#007e7e';ctx.stroke()
     }
     samples.push({text:label,image:c,span:true})
    }
    if(z.whole)for(const side of [z.whole.before,z.whole.after]){
     const match=side.matches[0];if(!match)continue;
     const ref=b.pages.find(y=>y.file===p.file&&y.n===match.page);
     if(!ref)continue;
     const c=await render(ref,match.box,0,signal);
     try{
      const text='整词近例 · 图 '+match.page+' '+match.word;
      samples.push({text,image:inkPreview(c,match.rect,text),span:true})
     }finally{c.width=c.height=0}
    }
    for(const part of z.letters){
     if(!part.rect)continue;
     const label='第 '+(part.index+1)+' 字';
     samples.push({text:label,image:inkPreview(image,part.rect,label)});
     for(const side of [part.before,part.after])if(side){
      const match=side.matches[0],ref=b.pages.find(y=>y.file===p.file&&y.n===match.page);
      if(!ref)continue;
      const c=await render(ref,match.box,0,signal);
      try{
       const text=side.key+' · 图 '+match.page+' '+match.word;
       samples.push({text,image:inkPreview(c,match.rect,text)})
      }finally{c.width=c.height=0}
     }
    }
   }
   return {records,pictures}
  }finally{image.width=image.height=0}
 }
 function update(u){
  if($('lineCompare'))$('lineCompare').disabled=u.kind==='空白';
  $('fineRead').textContent=u.fine?'逐行对照 · '+u.fine.rows.length:'重墨逐行';
  $('greekRead').textContent='希腊文'+(u.greek?.length?' · '+u.greek.length:'');
  $('crossRead').disabled=!['正文','原注','续注'].includes(u.kind);
  $('choiceRead').textContent=u.choice?'多路择读 · '+u.choice.items.length:u.wordLog?.length?'多路择读 · 存证':'多路择读';
  $('infer').disabled=$('choiceRead').disabled=$('fineRead').disabled=$('greekRead').disabled=u.kind==='空白'
 }
 return {update,variantInk}
}
g.CriticalUI={bind};
})(globalThis);

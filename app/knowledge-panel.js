// 本次窗口选择材料，编辑即重算。默认不读库，不把检索上下文送给模型。
((g)=>{
'use strict';
const A=g.KnowledgeAid;
function el(tag,text,cls){
 const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n
}
function button(text,f){
 const n=el('button',text);n.type='button';n.onclick=f;return n
}
function cite(parent,ref){
 const d=el('details',null,'ka-source'),name=el('summary',A.label(ref));d.append(name);
 d.append(el('div',ref.context,'ka-quote'));
 if(ref.translation)d.append(el('div',ref.translation,'ka-quote'));
 if(ref.url)d.append(el('small',ref.url));
 if(ref.sha)d.append(el('small','原件 SHA-256 '+ref.sha));
 if(ref.version)d.append(el('small','版本 '+ref.version));
 parent.append(d)
}
function brief(data){
 const r=A.brief(data);return r.terms.length||r.parallel.length||r.guesses.length?r:null
}
function bind({id,current,source,translation,apply,all,save,revision,exportBook,ink}){
 const host=document.getElementById(id),box=el('details'),toggle=el('summary','跨书参校'),state=el('span','本机 · 未启用');
 box.className='ka';toggle.append(state);box.append(toggle);host.append(box);
 let idx=null,job=0,timer,fingerprint='',seen=[],last=null;
 const info=el('p','按来源比对译名、同名人物、平行文本和缺字。只在本次窗口启用。');
 const tools=el('div',null,'ka-tools'),filters=el('details'),sources=el('div'),result=el('div'),status=el('p');
 status.setAttribute('role','status');
 const reset=button('停用',()=>stop('已停用，稿件未改变。')),enable=button('启用本机参校',load);
 enable.id=id+'-enable';reset.hidden=filters.hidden=true;
 const open=el('a','管理知识库 ↗');open.href='打开工坊.html#2';open.target='_blank';open.rel='noopener';
 if(id==='kb-reader')open.onclick=e=>{e.preventDefault();document.getElementById('kb-open').click()};
 const heading=el('summary','选择参照项目');filters.append(heading,sources);
 tools.append(enable,reset,open);box.append(info,tools,filters,status,result);
 const useAuthor=el('input');useAuthor.type='checkbox';useAuthor.checked=true;
 const options=el('label');options.append(useAuthor,' 按作者辨义并提示话语归属（书名格式为「作者 · 书名」）');
 if(all){useAuthor.id='ka-use-author';filters.append(options);useAuthor.onchange=()=>{job++;refresh()}}
 // 归属规则仅适用于德语。无署名的项目仍可检索，不为别的语种默认填入作者论述。
 function review(s){
  if(!useAuthor.checked)return A.analyse(idx,{...s,author:false});
  if(!Array.isArray(s.lead))return A.analyse(idx,s);
  const german=t=>(t.replaceAll('ſ','s').match(/(?<!\p{L})(?:der|dem|des|und|oder|auf|ein|eine|wie|nicht|dass|ist|im|wird|sind|sich|den|zu|er|wir|auch|hat|aus|mein|für|über|daß|könnte|sie|herrn|sagt|nein|aber|doch|mit|nach|ich|durch|da|soll|vom|eine[mnrs])(?!\p{L})/giu)||[]).length;
  const marked=/^.{1,120}\s+·\s+\S/u.test(s.title||'');
  const ok=marked&&/\p{Script=Latin}/u.test(s.text)&&(german(s.text)>=2||german(s.title.split(' · ').slice(1).join(' '))>=2);
  return A.analyse(idx,ok?s:{...s,lead:undefined})
 }
 function stop(note){
  clearTimeout(timer);info.hidden=false;idx=null;job++;seen=[];last=null;fingerprint='';
  sources.replaceChildren();result.replaceChildren();status.textContent=note;
  state.textContent='未启用';reset.hidden=filters.hidden=true;enable.disabled=false;enable.textContent='启用本机参校'
 }
 const report=e=>stop('无法读取本机书目。'+(e.message||'请检查存储权限。'));
 async function load(){
  stop('正在核对本机书目…');const ticket=job;enable.disabled=true;
  try{
   const projects=await KnowledgeStore.list();if(ticket!==job)return;
   if(!projects.length){stop('此浏览器和站点尚无书目。先在主工坊导入项目或参照表，再回到这里启用。');return}
   seen=projects;info.hidden=true;fingerprint=stamp(projects);enable.disabled=false;enable.textContent='刷新书目';filters.hidden=reset.hidden=false;
   for(const p of projects){
    const label=el('label'),input=el('input');input.type='checkbox';input.checked=true;input.onchange=select;
    label.append(input,' '+p.name+' · '+p.rows.length+' 条');sources.append(label)
   }
   select()
  }catch(e){if(ticket===job)report(e)}
 }
 function stamp(list){return JSON.stringify(list.map(p=>[p.key,p.version,p.stamp]))}
 function select(){
  try{
   job++;const selected=seen.filter((p,i)=>sources.children[i].firstChild.checked);
   idx=selected.length?A.build(selected):null;
   heading.textContent='参照项目 '+selected.length+' / '+seen.length+' · '+(idx?.count||0)+' 条可用';
   refresh()
  }catch(e){report(e)}
 }
 function invalidate(){if(idx||seen.length||enable.disabled)stop('书目已变动，旧建议已撤下。请重新启用。')}
 g.addEventListener('florian-library-changed',invalidate);
 document.addEventListener('visibilitychange',async()=>{
  if(document.hidden||!seen.length)return;
  const at=job;
  try{const list=await KnowledgeStore.list();if(job===at&&fingerprint!==stamp(list))invalidate()}catch(e){if(at===job)report(e)}
 });
 async function ensure(version){
  const list=await KnowledgeStore.list();
  if(!idx||job!==version||stamp(list)!==fingerprint){
   if(idx&&job===version)invalidate();throw Error('参照范围或资料有变化，请重新预览。')
  }
 }
 function task(rows){
  if(!idx)return null;
  const version=job,items=rows.map(s=>brief(review(s)));
  if(!items.some(Boolean))return null;
  return {items,validate:()=>ensure(version),valid:()=>idx&&version===job}
 }
 function schedule(){
  if(!idx)return;
  clearTimeout(timer);result.replaceChildren();last=null;state.textContent='重算中';timer=setTimeout(refresh,180)
 }
 source.addEventListener('input',schedule);translation.addEventListener('input',schedule);
 function refresh(){
  clearTimeout(timer);last=null;result.replaceChildren();
  if(!idx){if(seen.length){state.textContent='未选项目';status.textContent='请选择参照项目。'}return}
  const s=current();
  if(!s?.text.trim()&&!all){state.textContent='已启用';status.textContent='录入原文后自动参校。';return}
  try{
   const a=review(s);last=a;
   const unresolved=a.terms.filter(x=>!x.pick).length;
   state.textContent=a.terms.length+' 处词名 · '+a.parallel.length+' 处比对'+(a.variants?.length?' · '+a.variants.length+' 处异文':'')+(unresolved?' · '+unresolved+' 待辨':'');
   status.textContent=s.text?'选择的资料仅在本机比对。相似句不能证明引用关系，旧译替换须复核。':'录入原文后自动参校，也可以直接导出全书清单。';
   render(a,s)
  }catch(e){report(e)}
 }
 function group(text,open){
  const d=el('details',null,'ka-group');d.open=!!open;d.append(el('summary',text));result.append(d);return d
 }
 function render(a,s){
  const snapshot=job;
  const still=()=>{const t=current();return idx&&job===snapshot&&last===a&&t.uid===s.uid&&t.sha===s.sha&&t.page===s.page&&t.text===s.text&&t.zh===s.zh&&t.terms===s.terms&&t.title===s.title&&t.brokenStart===s.brokenStart&&t.readings===s.readings};
  const locate=x=>button('定位',()=>{if(still()){source.focus();source.setSelectionRange(x.start,x.end)}});
  if(a.voices?.length){
   const count=a.voices.filter(v=>v.irony).length;
   const d=group('话语归属与反讽 · '+a.voices.length+' 段'+(count?' · '+count+' 处疑似反讽':''));
   d.append(el('p','以下均为推断。转述可能被误归给作者，尤其要核对未加引号的转述和上下文中的反讽。'));
   for(const v of a.voices){
    const line=el('section',null,'ka-block ka-voice');
    line.append(el('b',v.label+' · '+(v.speaker||'说话人待辨')),locate(v));
    if(v.irony)line.append(el('div','疑似反讽，翻译前核对语气与批评对象。','ka-risk'));
    line.append(el('div',s.text.slice(v.start,v.end),'ka-quote'));
    if(v.argument){
     const {move,parent}=v.argument;
     line.append(el('div','论证关系　'+move,'ka-move'));
     if(parent){
      const d=el('details',null,'ka-source'),here=parent.uid===s.uid;
      d.append(el('summary',here?'查看本段上文':'查看前段依据'),el('div',parent.text,'ka-quote'));
      if(here)d.append(locate(parent));
      line.append(d)
     }
    }
    const flags=[v.continued&&'承接上文',v.open&&'引号未合',v.short&&'可能只是引词',v.conflict&&'署名与出处有分歧'].filter(Boolean);
    if(flags.length)line.append(el('div',flags.join(' · '),'ka-risk'));
    if(v.clues?.length)line.append(el('div','线索　'+v.clues.join('、')));
    for(const e of v.evidence){
     line.append(el('div',e.kind+(e.uid&&e.uid!==s.uid?'（前段）':'')+'　'+e.text));
     if(e.ref)cite(line,e.ref)
    }
    d.append(line)
   }
  }
  if(a.ideas?.length){
   const d=group('作者概念关联 · '+a.ideas.length);
   d.append(el('p','按本段和同作者另两卷的用词提示相关概念。共现不能证明作者的立场或直接引文关系。'));
   for(const v of a.ideas){
    const line=el('section',null,'ka-block');
    line.append(el('b',v.topic),locate(v),el('div',v.words.join(' · ')),el('div',s.text.slice(v.start,v.end),'ka-quote'));
    for(const e of v.examples){
     line.append(el('div',e.ref.quote,'ka-quote'));cite(line,e.ref)
    }
    d.append(line)
   }
  }
  if(a.terms.length){
   const groupEl=group('术语与人物 · '+a.terms.length,a.terms.length<=3);
   const lines=new Map();
   for(const m of a.terms){
    const k=JSON.stringify([A.phrase(m.form),m.status,m.pick?.sense,m.pick?.hits,m.evidence?.at,m.semantic&&m.start]);
    if(lines.has(k)){lines.get(k).push(m);continue}lines.set(k,[m])
   }
   for(const matches of lines.values()){
    const m=matches[0],line=el('section',null,'ka-block');
    const picks=m.pick?[m.pick]:m.choices;
    line.append(el('b',m.form.replace(/\n/g,'')+'　'+(m.pick?m.pick.zh:'待辨')),el('small',m.status+(m.local?' · 本书用「'+m.local+'」':''),m.pick?'':'ka-risk'));
    if(matches.length===1)line.append(locate(m));
    else{
     let i=0;line.append(button('逐处看 × '+matches.length,()=>locate(matches[i++%matches.length]).click()))
    }
    for(const e of picks){
     if(!m.semantic&&(e.sense||!m.pick))line.append(el('div',(m.pick?'':e.zh+' · ')+e.sense+(e.hits.length?'　线索 '+e.hits.join('、'):'')));
     if(e.accepted?.length)line.append(el('small','按语境也可保留 '+e.accepted.join('、')));
     for(const ref of e.refs.slice(0,3))cite(line,ref)
    }
    if(m.semantic){
     const q=m.semantic;
     const title=q.zh?(m.pick?'语境建议「'+q.zh+'」':'候选「'+q.zh+'」仍待核'):'未定词义';
     line.append(el('b',title+' · '+q.decision),el('small','词表「'+q.base+'」　可辨义项 '+q.options.join(' / ')));
     if(q.render)line.append(el('div',q.render));
     if(q.signals.length)for(const o of q.signals.slice(0,3)){
      line.append(el('div',o.zh+'　'+o.hits.map(t=>t.clue).join('、')))
     }
     if(q.blocked)line.append(el('div',q.blocked+' · 未采用作者惯用义。','ka-risk'));
     if(q.author){
      const o=q.author,extra=el('details',null,'ka-source');
      extra.append(el('summary',o.name+' · '+o.decision+(o.zh?'「'+o.zh+'」':'')));
      extra.append(el('small','自 '+o.books+' 卷取 '+o.examples+' 条可比用例。例句义项由程序推断，扫描原录待核。'));
      if(s.kind==='原注'||s.kind==='续注'||/[„“«]/u.test(s.text.slice(Math.max(0,m.start-100),m.start)))extra.append(el('div','此处可能是引文或他人观点，请核对说话人。','ka-risk'));
      if(o.applied)extra.append(el('div','原建议「'+o.prior+'」。仅列入待核建议，不改译稿。'));
      for(const v of o.neighbors){
       extra.append(el('div','拟作「'+v.zh+'」　相似处 '+v.shared.join('、')),el('div',v.ref.quote,'ka-quote'));
       cite(extra,v.ref)
      }
      line.append(extra)
     }
     if(q.check||q.zh&&m.local&&m.local!==q.zh)line.append(el('small','线索或本书用词有分歧，保留原译。','ka-risk'))
    }
    if(m.evidence){
     const e=m.evidence;
     line.append(el('small',e.role+'连续 '+e.n+' 词与著作对应，注内卷页相符。扫描待核，保留原译。','ka-risk'));
     cite(line,e.ref)
    }
    groupEl.append(line)
   }
  }
  if(a.links?.length){
   const d=group('人物关系与出处 · '+a.links.length);
   d.append(el('p','人物关系来自所选资料。同段出现不能证明交往或引用。'));
   for(const x of a.links){
    const v=el('section',null,'ka-block');
    v.append(el('b',x.form+' · '+(x.tentative?'身份待辨':x.nearby?'两人同段出现':'背景资料')),locate(x),
      el('div',x.from+' → '+x.to),el('div',x.relation));
    cite(v,x.ref);d.append(v)
   }
  }
  function inkControl(v,x,trigger){
   const buttonBox=el('div',null,'ka-tools'),result=el('div');
   const run=button('核对残字与参照',async()=>{
    if(!still()||run.disabled)return;
    const version=revision(),ctl=new AbortController();
    const stop=button('停止核对',()=>ctl.abort());
    result.textContent='正在本机提取同书其他页字样…';run.disabled=true;if(trigger)trigger.disabled=true;buttonBox.append(stop);
    try{
     const {records,pictures}=await ink(s,[x],ctl.signal,true);
     if(ctl.signal.aborted)throw Error('已停止，未改动稿件。');
     if(!still()||revision()!==version)throw Error('原段已变化，请重新参校。');
     await ensure(snapshot);
     if(!still()||revision()!==version||ctl.signal.aborted)return;
     result.replaceChildren();
     for(const [i,z]of records.entries()){
      const group=el('section',null,'ka-block');
      group.append(el('b',(i?'同段复现 · 单独辨形':x.manual?'自选比对':'平行文本对齐')+'　'+z.decision),locate(z));
      if(z.recommend)group.append(el('div','建议复核「'+z.before+'」是否应读「'+z.recommend+'」。原稿未改。','ka-risk'));
      if(z.ocr)group.append(el('small','原框各路读数　'+z.ocr.map(t=>t.word+' × '+t.n).join('　')+'。同源读数合看，不重复计票。'));
      for(const part of z.letters||[]){
       const cost=part.before?'　'+part.from+' '+part.before.cost+' / '+part.to+' '+part.after.cost:'';
       group.append(el('div','第 '+(part.index+1)+' 字 '+part.from+' / '+part.to+'　'+(part.side?'字形偏向 '+(part.side>0?part.to:part.from):part.status)+cost))
      }
      if(z.split){
       group.append(el('b',z.split.touching?'疑似粘连 · 分离试读':'分离试读'));
       for(const p of z.split.parts){
        const hit=p.side?'偏向 '+(p.side>0?p.to:p.from):p.status;
        group.append(el('div','第 '+(p.index+1)+' 字 · '+hit+(p.joined?' · 涉及墨迹粘连':'')))
       }
      }
      if(z.whole){
       const o=z.whole,dist=u=>u.key+' '+(u.cost??'不足两页');
       group.append(el('div','整词距离　'+dist(o.before)+' / '+dist(o.after)),
        el('div',o.side?'整词偏向 '+(o.side>0?z.after:z.before):o.status));
      }
      if(pictures[i]){
       const strip=el('div',null,'ka-ink');
       for(const {text,image,span}of pictures[i]){
        const t=el('div',null,span?'ka-wide':'');t.append(el('small',text),image);strip.append(t)
       }
       group.append(strip,el('small','同一项距离越小越接近。分离与整词共用原图，证据冲突时保留待辨。'))
      }
      result.append(group)
     }
    }catch(e){if(still())result.textContent=ctl.signal.aborted?'已停止，保留原稿。':e.message}
    finally{stop.remove();run.disabled=false;if(trigger)trigger.disabled=false}
   });
   buttonBox.append(run);result.setAttribute('role','status');v.append(buttonBox,result);
   if(x.manual){run.hidden=true;run.click()}
  }
  if(ink&&s.readings?.length&&g.BookGlyph){
   const d=group('自选单词辨形'),tools=el('div',null,'ka-tools'),alt=el('input'),result=el('div');
   d.append(el('p','在原文中选中一个完整单词，再输入另一种读法。只比图像，不改稿，不写入全书清单。'));
   alt.placeholder='另一种拼法';alt.setAttribute('aria-label',alt.placeholder);alt.maxLength=24;
   result.setAttribute('aria-live','polite');
   const check=button('比对所选单词',()=>{
    const start=source.selectionStart,end=source.selectionEnd,before=s.text.slice(start,end);
    const x={start,end,before,after:alt.value.trim(),manual:true};
    if(!still()||source.value!==s.text||/\p{L}/u.test(s.text[start-1]||'')||/\p{L}/u.test(s.text[end]||'')||!g.BookGlyph.comparable(x)){
     result.textContent='请选完整的拉丁字母单词。两种拼法须等长，差一至两字，至少一半字母相同。';return
    }
    result.replaceChildren(el('b',before+' / '+x.after));inkControl(result,x,check)
   });
   tools.append(alt,check);d.append(tools,result)
  }
  if(a.variants?.length){
   const d=group('平行文本异文对齐 · '+a.variants.length);
   d.append(el('p','标出两版用词不同的地方。多出的字可能来自改写、删节或误识，不直接补入原文。'));
   const show=(text,x,y)=>{const pad=el('div',null,'ka-quote');
    pad.append(text.slice(0,x),el('mark',text.slice(x,y)||'∅'),text.slice(y));return pad};
   for(const x of a.variants){
    const v=el('section',null,'ka-block'),u=x.windowStart,w=x.ref.start;
    v.append(el('b',x.type+' · '+x.series),locate(x),
     el('small','本书原段'),show(s.text.slice(u,x.windowEnd),x.start-u,x.end-u),
     el('small','参照原录 · ∅ 表示此处无对应文字'),show(x.ref.quote,x.refStart-w,x.refEnd-w),
     el('small','相合的左侧 '+x.left+' 词、右侧 '+x.right+' 词。须核书影。'));
    if(ink&&g.BookGlyph?.comparable(x))inkControl(v,x);
    cite(v,x.ref);d.append(v)
   }
  }
  if(a.parallel.length){
   const d=group('平行文本与相关线索 · '+a.parallel.length);
   const comparison=x=>[el('small','本书原段'),el('div',s.text.slice(x.start,x.end),'ka-quote'),
    el('small',x.ref.kind==='待核旁证'?'参照书 · 待核原录':'参照原文'),el('div',x.ref.quote,'ka-quote')];
   for(const x of a.parallel){
    const line=el('section',null,'ka-block');
    line.append(el('b',(x.series?x.series+' · '+(x.n>=8?'长词组':'短搭配'):x.type)+(x.n?' · '+x.n+' 词':' · '+x.words.join('、'))),locate(x),
     ...comparison(x));
    if(x.series){
     const reused=a.parallel.some(y=>y.series&&y.start===x.start&&y.end===x.end&&y.ref.title!==x.ref.title);
     line.append(el('small',reused?'同一段文字也见于其他书目，单凭措辞无法确定出处。扫描 OCR 待核。':'扫描 OCR 待核。相合部分不代表全文一致。','ka-risk'))
    }
    cite(line,x.ref);
    if(x.other?.length){
     const more=el('details');
     more.append(el('summary','同页另有 '+x.other.length+' 处匹配，保留中间差异'));
     for(const a of x.other){
      more.append(...comparison(a),locate(a));
      cite(more,a.ref)
     }
     line.append(more)
    }
    d.append(line)
   }
  }
  if(a.guesses.length){
   const d=group('缺字与推读 · '+a.guesses.length,true);
   for(const x of a.guesses){
    const line=el('section',null,'ka-block');
    line.append(el('b',x.value||'〔缺〕'),el('small',x.status,'ka-risk'),locate(x));
    if(x.hits.length)for(const o of x.hits){
     line.append(el('div',(o.value?'拟读「'+o.value+'」':'参照无对应文字')+(o.routes?' · 双模型同位置共 '+o.routes.length+' 路':'')));
     if(o.alignment)line.append(el('small',A.explainGap(o),'ka-risk'));
     cite(line,o.ref);
     if(o.alignment?.separate){line.append(el('small','同一参照页的另一处独立定位'));cite(line,o.alignment.separate)}
     for(const f of o.also||[])cite(line,f)
    }
    else if(x.ref)cite(line,x.ref);
    d.append(line)
   }
  }
  const absent=a.missing.filter(m=>!m.near);
  if(absent.length)result.append(el('p','译名待比　'+absent.map(m=>m.form+' → '+m.zh).join('、')+'。代词和省译须按文意判断。','ka-risk'));
  for(const m of a.missing)if(m.near)result.append(el('p',m.form+'　'+m.near.map(z=>z.side).join('、')+'已见「'+m.zh+'」，请对读两段，避免重复补译。'));
  if(a.risks.length)result.append(el('p','指代或旧译冲突，保留　'+a.risks.join('、'),'ka-risk'));
  if(a.edits.length){
   const d=group('待核译稿 · 统一 '+a.edits.length+' 处旧译');
   d.append(el('p',[...new Set(a.edits.map(x=>x.before+' → '+x.after))].join('、')),el('div',a.draft,'ka-quote'));
   const take=button('采用上方待核译稿',async()=>{
    try{
     await ensure(snapshot);if(!still())throw Error('已换稿，请重新预览。');
     if(!confirm('仅按上方对照更新中文译稿，原文保持不变。要继续吗？'))return;
     apply(a);refresh()
    }catch(e){status.textContent=e.message}
   });take.className='ka-apply';d.append(take)
  }
  if(!result.children.length)result.append(el('p','未找到可用旁证，保留原稿。'));
  if(all&&save){
   const exportReport=button('导出全书参校清单',()=>collect(false));
   const exportDraft=button('另存统一译名副本',()=>collect(true));
   exportDraft.id='ka-save-book';exportReport.id='ka-save-review';
   async function collect(book){
    const version=revision(),ctl=new AbortController(),cancel=button('停止导出',()=>ctl.abort());
    const check=()=>{if(ctl.signal.aborted)throw Error('已停止导出。');if(!still()||version!==revision())throw Error('内容已改变，停止导出。')};
    exportDraft.disabled=true;
    exportReport.disabled=true;bar.append(cancel);
    try{
     const rows=all(),out=[];
     for(let i=0;i<rows.length;i++){
      check();
      const x=rows[i];if(!x.text.trim())continue;
      const r=review(x);
      const variants=!book&&ink&&r.variants?.filter(t=>g.BookGlyph?.comparable(t));
      if(variants?.length){
       status.textContent='原图核对　'+(i+1)+' / '+rows.length;
       try{
        const {records}=await ink(x,variants,ctl.signal);
        check();r.ink=records
       }catch(e){
        check();r.inkIssue='本段字形未能核对。'+e.message
       }
      }
      out.push({id:x.uid,pdf:x.page,sha:x.sha,location:x.location,...r});
      if(i%12===0)await new Promise(resolve=>setTimeout(resolve,0))
     }
     await ensure(snapshot);check();
     if(book){await exportBook(out,async()=>{await ensure(snapshot);check()});return}
     const failures=out.filter(t=>t.inkIssue).length;
     status.textContent='已请求保存参校清单，原稿未变。'+(failures?failures+' 段取图失败，详见清单。':'');
     save(JSON.stringify({kind:'florian-review-only',rows:out},null,2),'跨书参校_待核.json')
    }catch(e){if(still())status.textContent=ctl.signal.aborted?'已停止导出。':e.message}finally{cancel.remove();exportReport.disabled=exportDraft.disabled=false}
   }
   const bar=el('div',null,'ka-tools'),actions=el('div',null,'ka-actions');
   bar.append(exportDraft,exportReport);
   actions.append(bar,el('small','副本含原件，清单含译文与出处。已复核或过期译稿会跳过。'));
   result.prepend(actions)
  }
 }
 return {refresh,schedule,task,version:()=>job,valid:k=>!!idx&&job===k,
  analyse:s=>idx&&review(s),lookup:(s,i,j)=>idx?A.gap(idx,s,i,j,4):[],
  words:(s,items,w)=>idx?A.proofread(idx,s,items,w):null}
}
g.KnowledgePanel=Object.freeze({bind,cite,brief});
})(globalThis);

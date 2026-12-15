(()=>{
'use strict';
const {data,type,entry,chars,numbers,kana,alt,glyphFace,digits}=LetterData;
const E=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n};
const button=(s,f,c)=>{const b=E('button',c,s);b.type='button';b.onclick=f;return b};
const tag=(s,g='')=>{const t=E('span',s,g);return t};
const codes=g=>[...g].map(c=>'U+'+c.codePointAt(0).toString(16).padStart(4,'0').toUpperCase()).join(' ');
function sample(g,want,cls=''){
 const face=glyphFace(g,want),s=tag('gx-form '+cls,g==='\u200c'?'断连':g);s.dir='auto';if(g==='\u200c')s.classList.add('gx-zwnj');s.style.fontFamily=face;s.dataset.face=face;
 if(!face||!type[face]){s.classList.add('gx-alt');s.title='本地字表未覆盖，使用系统字体示意。'}
 else if(face!==want){s.classList.add('gx-alt');s.title='此字改用 '+type[face][1]}
 if(g.length>=3&&!kana.has(g))s.classList.add('gx-long');
 return s
}
function placeLink([a,b,c]){
 const l=E('a','gx-ref');l.append(tag('gx-kind',a),tag('',b+' ↗'));l.href=c;l.target='_blank';l.rel='noopener noreferrer';return l
}
const reading=(g,mode)=>mode==='reading'?g.replaceAll('ſ','s'):g;
// 仅展示连接笔势，写入动作仍使用单个字符的原始值。
function joining(g,face,lang){
 if(g.length!==1||!/[\u0621-\u063a\u0641-\u064aپچژکگیۀ]/u.test(g)||g==='ء')return null;
 const singleSide='آأؤإادذرزژوةۀ'.includes(g),row=E('div','gx-joining');
 for(const [label,value] of [['独立',g],['词首',singleSide?g:g+'ـ'],['词中',singleSide?'ـ'+g:'ـ'+g+'ـ'],['词尾','ـ'+g]]){
   const cell=E('div'),letter=sample(value,face);letter.lang=lang;letter.dir='rtl';cell.append(letter,E('small','',label));row.append(cell)
 }
 row.title='横线只示意连写。与下一字不连的字母可重复相同形状。';
 return row
}
const rules='点选字形看放大和编码。示意字体有别于原件，缩写展开只供核对。';
function mount(host,options={}){
 const mini=!!options.apply;
 const initial=Object.hasOwn(data,options.lang)?options.lang:'deu';
 let k=initial,face=data[k].faces[0],active=data[k].focus[0][1][0],mode='diplomatic',section='focus';
 host.classList.add('gx');host.classList.toggle('gx-mini',mini);
 const title=E('div','gx-title'),name=E('h2'),sub=tag('gx-native'),up=E('div','gx-top'),nav=E('div','gx-nav');
 const lang=E('select'),style=E('select'),search=E('input'),writeMode=E('select'),filters=E('div','gx-fields');
 lang.id='refLanguage';lang.setAttribute('aria-label','查对照资料的语言');style.setAttribute('aria-label','示意字体');style.id='gx-style';
 search.type='search';search.id='gx-search';search.setAttribute('aria-label','查字形或编码');search.autocomplete='off';search.spellcheck=false;
 writeMode.id='gx-mode';writeMode.setAttribute('aria-label','转写方式');
 writeMode.add(new Option('保留长 ſ','diplomatic'));writeMode.add(new Option('便读 ſ → s','reading'));
 for(const [id,row] of Object.entries(data)){
  lang.add(new Option(row.name,id));
  const b=button(row.name,()=>choose(id));b.dataset.lang=id;nav.append(b)
 }
 const m=E('div','gx-name');m.append(name,sub);title.append(m,tag('gx-tag',Object.keys(data).length+' 语种'));
 if(!mini)up.append(title,nav);
 filters.append(lang,style,writeMode,search);up.append(filters);
 const tabs=E('div','gx-tabs'),main=E('div','gx-main'),work=E('div','gx-work'),list=E('div','gx-list'),side=E('div','gx-aside'),detail=E('div','gx-detail'),examples=E('div','gx-examples'),sources=E('details','gx-links'),legend=E('p','gx-legend');
 const message=E('div','gx-live');message.setAttribute('role','status');
 side.append(detail,examples,sources);work.append(tabs,list,legend);main.append(work,side);
 host.replaceChildren(up,main);
 function choose(id,preferred){
  if(!Object.hasOwn(data,id))return;
  k=id;face=data[k].faces.includes(preferred)?preferred:data[k].faces[0];
  active=data[k].focus[0][1][0];section='focus';search.value='';mode='diplomatic';writeMode.value=mode;
  host.dataset.gxLang=k;sub.lang=data[k].lang||'';sub.dir='auto';search.dir='auto';name.textContent=data[k].name;sub.textContent=data[k].label;lang.value=k;
  for(const b of nav.children)b.setAttribute('aria-pressed',String(b.dataset.lang===k));
  style.replaceChildren();for(const t of data[k].faces)style.add(new Option(type[t][0],t));style.value=face;style.disabled=style.length===1;
  writeMode.hidden=!!data[k].alpha||['rus','jpn'].includes(k);
  search.placeholder=data[k].placeholder||(k==='jpn'?'查 あ、安 或 U+1B002':k==='rus'?'查字形或编码，如 ѣ、U+0463':'查字形或编码，如 ſ、U+017F');
  refresh();if(!mini&&location.hash!=='#'+k)history.replaceState(null,'','#'+k)
 }
 function refresh(){
  const row=data[k],extra=k==='jpn'?[]:[['extra',row.extraLabel||'特有字与连字'],['num','数字']];
  tabs.replaceChildren();
  for(const [code,t] of [['focus','易混字'],['alpha',k==='jpn'?'假名表 265':(row.alphaLabel||'字母表')],...extra,['refs','资料出处']]){
   const b=button(t,()=>{section=code;search.value='';refresh();if(code==='refs')sources.open=true});
   b.dataset.group=code;b.setAttribute('aria-pressed',String(section===code&&!search.value));tabs.append(b)
  }
  const q=search.value.trim();if(!q&&!active)active=row.focus[0][1][0];
  list.replaceChildren();
  const box=(label,gs,hint)=>{
   const sec=E('div','gx-block'),grid=E('div','gx-grid');
   if(row.rtl&&section!=='num')grid.dir='rtl';
   if(label)sec.append(E('h3','',label));
   for(const g of gs){
    const a=kana.get(g),v=reading(g,mode),b=button('',()=>{active=g;inspect();if(mini||window.matchMedia('(max-width:850px)').matches)detail.scrollIntoView({block:'nearest'})},'gx-key');
    b.dataset.glyph=g;b.setAttribute('aria-label',a?g+'，'+a.h+'，字母 '+a.b:g+'，'+codes(g));b.title=a?a.b+' · '+codes(g):codes(g);
    const s=sample(g,face),value=tag('gx-out',a?a.h+(a.alt?' / '+a.alt:''):g==='\u200c'?'200C':v);
    if(row.lang){s.lang=value.lang=row.lang;value.dir='auto'}
    if(g==='\u200c'){b.title='断连符 · U+200C';b.setAttribute('aria-label',b.title)}
    if(row.rtl&&section==='num'&&!q){value.textContent=[...row.digits,...numbers].indexOf(g)%10;b.title+=' · '+(g>='۰'&&g<='۹'?'波斯语数字':g>='٠'&&g<='٩'?'阿拉伯语数字':'西文数字')}
    b.append(s,value);
    if(a)b.append(tag('gx-jbase',a.b));
    if(s.dataset.face!==face)b.append(tag('gx-star','*'));
    grid.append(b)
   }
   sec.append(grid);if(hint)sec.append(E('p','gx-hint',hint));list.append(sec)
  };
  list.classList.toggle('gx-focus',section==='focus'&&!q);list.classList.toggle('gx-kana',k==='jpn');
  const found=entry(k).filter(g=>{
   const a=kana.get(g);return g.includes(q)||(/^(?:U\+|0X|[0-9a-f]{4})/i.test(q)&&codes(g).includes(q.toUpperCase().replace(/^0X/,'U+')))||(a&&[a.h,a.b,a.alt,a.id].some(v=>v.includes(q)))
  });
  if(q){
   if(found.length)box('找到 '+found.length+' 项',found);
   else list.append(E('p','gx-empty','当前字表没有匹配项。可清空搜索，或查阅下方机构原表。'))
  }else if(section==='focus')for(const r of row.focus)box(...r);
  else if(section==='refs'){
   const d=E('div','gx-reference');d.append(E('h3','','机构与学术资料'),E('p','gx-hint',row.note),...row.links.map(placeLink),E('p','gx-hint','外链需要联网。字表、课程和编辑实例适用范围不同。'));list.append(d)
  }else if(section==='num'&&row.rtl){
    const all=digits(k);
    for(let offset=0;offset<all.length;offset+=10)box(all[offset]==='۰'?'波斯语数字':all[offset]==='٠'?'阿拉伯语数字':'西文数字',all.slice(offset,offset+10))
  }else box('',section==='alpha'?chars(k):section==='num'?digits(k):alt(k));
  const first=list.querySelector('[data-glyph]');
  // 空检索结果不能保留上一次的写入动作。
  if(q&&!first)active='';if(first&&![...list.querySelectorAll('[data-glyph]')].some(b=>b.dataset.glyph===active))active=first.dataset.glyph;
  const fallback=list.querySelector('.gx-star');
  legend.textContent=(section==='refs'?'':(k==='jpn'?'小字为平假名，最下方是来源汉字。':row.rtl&&section==='num'&&!q?'上行为录入值，下行为对应数值。':'上行为字形，下行为录入值。')+(fallback?' * 这项另用补充字体，点选可查。':'')+' '+rules);
  examples.replaceChildren(E('h3','',k==='jpn'?'字母与读音':row.alpha?'辨形示例':'原读与便读'));
  for(const [a,b,h] of row.examples){
   const pair=E('div','gx-eg'),form=sample(a,face),out=tag('gx-read',b);out.dir='auto';
   if(row.lang)form.lang=out.lang=row.lang;
   if(row.alpha)out.style.fontFamily=glyphFace(b.replaceAll(' ',''),row.faces.at(-1))||'';
   pair.append(form,tag('gx-arrow',row.alpha?'·':'→'),out,E('small','',h));examples.append(pair)
  }
  sources.replaceChildren(E('summary','','资料出处 · '+row.links.length),...row.links.map(placeLink));
  sources.hidden=section==='refs'&&!q;sources.open=false;
  inspect()
 }
 function inspect(){
  if(!active){detail.replaceChildren(E('p','gx-hint','未匹配字形。请换用字符或 Unicode 编码检索。'));return}
  const a=kana.get(active),v=reading(active,mode),key=glyphFace(active,face);
  message.textContent='';
  for(const b of list.querySelectorAll('[data-glyph]'))b.setAttribute('aria-pressed',String(b.dataset.glyph===active));
  const focus=E('div','gx-enlarge'),form=sample(active,face),zwnj=active==='\u200c';
  const value=tag('gx-value',a?a.h+(a.alt?' / '+a.alt:''):zwnj?'U+200C':v);value.dir='auto';
  if(data[k].lang)form.lang=value.lang=data[k].lang;
  if(zwnj)focus.classList.add('gx-has-zwnj');
  focus.append(form,tag('gx-arrow','→'),value);
  const more=E('div','gx-more');
  more.append(tag('gx-uc',codes(active)),tag('gx-face',zwnj?'不可见字符 · 半空格':(type[key]?.[1]||'系统字体')+(face!==key?' · 补充字体':'')));
  if(a)more.append(tag('gx-face','字母 '+a.b+'　NINJAL '+a.id));
  const tools=E('div','gx-tools');
  const act=async(b,out)=>{
   if(mini){if(out==='\u200c'){options.apply(out,'断连符 · 半空格 U+200C');return}options.apply(out,'字形 '+active+'（'+(type[key]?.[1]||'系统字体')+'），'+(out===active?'保留原字':'手选便读'));return}
   try{await navigator.clipboard.writeText(out);message.textContent='已复制 '+(zwnj?'半空格 U+200C':out)}
   catch{
    const tmp=E('textarea');tmp.value=out;tmp.style.position='fixed';host.append(tmp);tmp.select();const ok=document.execCommand('copy');tmp.remove();message.textContent=ok?'已复制 '+out:'请选中放大的字符手动复制。'
   }
  };
  const add=(desc,val)=>{
   const b=button('',()=>act(b,val),'gx-action');
   if(kana.has(val)){const v=tag('gx-inline-kana',val);v.style.fontFamily='KanaJP';v.style.fontSize='22px';b.append(desc.slice(0,-val.length),v)}
   else if(val==='\u200c'){b.id=mini?'gxInsertZwnj':'insertZwnj';b.textContent=mini?'写入半空格 U+200C':'复制半空格 U+200C'}
   else if(data[k].lang){const v=E('bdi','gx-insert',val);v.lang=data[k].lang;b.append(desc.slice(0,-val.length),v)}
   else b.textContent=desc;
   tools.append(b)
  };
  add(mini?'替换选区 · '+v:'复制 '+v,v);
  if(mini&&options.insert&&!zwnj){
    const ins=button('在光标处插入',()=>options.insert(v,'字表录入 · '+data[k].name+' · '+codes(v)),'gx-insert-at');
    ins.id='gx-insert-at';tools.append(ins)
  }
  if(a)for(const h of [a.h,a.alt].filter(Boolean))add((mini?'写入 ':'复制 ')+h,h);
  const line=data[k].rtl&&joining(active,face,data[k].lang);
  detail.replaceChildren(focus,more,...(line?[line]:[]),tools,message);
  if(line)detail.append(E('p','gx-hint','横线只示意连写。每次仅录入所选字母。'));
  if(zwnj)detail.append(E('p','gx-hint','半空格切断连写，不占普通空格的宽度。'));
  if(mini)detail.append(E('p','gx-hint',zwnj?'先定位到需要断开连写之处。':'可先在原文转写框放置光标，再点插入。选中错字后可替换选区。每次留校记。'));
  else detail.append(E('p','gx-hint',data[k].note),E('small','gx-model','OCR 参考　'+data[k].ocr))
 }
 lang.onchange=()=>choose(lang.value);
 style.onchange=()=>{face=style.value;refresh()};
 writeMode.onchange=()=>{mode=writeMode.value;refresh()};
 search.oninput=refresh;
 choose(initial);
 if(!mini)addEventListener('hashchange',()=>{const id=location.hash.slice(1);if(id!==k&&Object.hasOwn(data,id))choose(id)});
 return {choose,code:()=>k}
}
window.GlyphView={mount,sample,placeLink,codes};
})();

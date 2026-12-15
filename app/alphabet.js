// 共用独立字表中的字形与机构资料，字表导航不改动 OCR 语言。
(()=>{
 const $=rootEl;
 let apply,chart='';
 const view=GlyphView.mount($('transcriptBoard'),{apply:(value,why)=>apply(value,why),insert:(value,why)=>apply(value,why,true),lang:'deu'});
 const board=$('transcriptBoard');
 const arabic=el('div');arabic.id='arabicBoard';board.before(arabic);arabic.hidden=true;
 function renderArabic(code){
  const persian=code==='fas',lang=persian?'fa':'ar';
  const tag=s=>'U+'+s.codePointAt(0).toString(16).toUpperCase().padStart(4,'0');
  function glyph(g,kind,detail=false){
   const key=el('button');key.type='button';key.dataset.char=g;
   key.title=kind+' · '+tag(g);key.setAttribute('aria-label',kind+' '+g+' '+tag(g));
   const letter=el('bdi',g);letter.lang=kind==='波斯语'?'fa':kind==='阿拉伯语'?'ar':lang;letter.dir='rtl';
   key.append(letter);
   if(detail){
    const forms=el('bdi',g+'ـ ـ'+g+'ـ ـ'+g);forms.dir='rtl';forms.lang=letter.lang;
    forms.className='joiningForms';forms.setAttribute('aria-hidden','true');
    key.append(el('small',tag(g)),forms)
   }
   key.onclick=()=>apply(g,key.title);
   return key
  }
  function row(label,chars,dir){
   const line=el('div',null,'scriptKeys');line.dir=dir;
   for(const [i,ch] of Array.from(chars).entries()){
    const key=glyph(ch,label);
    if(dir==='ltr')key.append(el('small',i));
    line.append(key)
   }
   arabic.append(el('b',label),line)
  }
  arabic.replaceChildren(el('b',persian?'现代波斯语 · 伊朗':'现代标准阿拉伯语 · 埃及等'),
   el('p','选中转写里的错字，点下方字形替换。对照格下行从右到左依次为词首、词中、词尾连写示意，写入时只取单个字母。','small'));
  const compare=el('div',null,'scriptPairs');
  for(const [label,letters] of [['阿拉伯语','كي'],['波斯语','کی']]){
   compare.append(el('b',label),...Array.from(letters,g=>glyph(g,label,true)))
  }
  arabic.append(compare);
  if(persian){
   const half=el('button','半空格 U+200C');half.type='button';half.id='insertZwnj';
   half.onclick=()=>apply('\u200c','半空格 · ZWNJ U+200C');
   const example=el('bdi','می\u200cروم');example.lang='fa';example.dir='rtl';
   const hint=el('p','将光标放在两个字母之间，或选中中间的一个空格，点此断开连写，如 ','small');
   hint.append(example,'。');arabic.append(half,hint)
  }
  row(persian?'波斯语字母':'阿拉伯语字母',persian?'ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی':'ابتثجحخدذرزسشصضطظعغفقكلمنهوي','rtl');
  row('其他常见写法','ءآأإؤئةى','rtl');
  row('阿拉伯语数字','٠١٢٣٤٥٦٧٨٩','ltr');
  row('波斯语数字','۰۱۲۳۴۵۶۷۸۹','ltr');
  arabic.append(el('p','请逐位比对原图，尤其留意 4、5、6。这里的按键仅替换选区，不转换整页数字。','small'))
 }
 const more=el('button','检索全部字形');
 more.type='button';more.hidden=true;arabic.after(more);
 more.onclick=()=>{board.hidden=!board.hidden;more.textContent=board.hidden?'检索全部字形':'收起字形检索'};
 function updateBoard(code,full){
   const quick=['ara','fas'].includes(code);
   arabic.hidden=more.hidden=!quick;
   board.hidden=quick&&!full;
   more.textContent=board.hidden?'检索全部字形':'收起字形检索';
   open.href='字形对照.html#'+code;
   const links=$('scriptSources');links.replaceChildren();
   if(quick){
    renderArabic(code);arabic.append(open);
    for(const [label,href] of [['W3C · 阿拉伯语与波斯语排版及连写','https://www.w3.org/TR/alreq/'],['Unicode · 阿拉伯文字码表（PDF）','https://www.unicode.org/charts/PDF/U0600.pdf']]){
     const link=el('a',label+' ↗');link.href=href;link.target='_blank';link.rel='noreferrer';links.append(link)
    }
   }else links.append(open)
 }
 function choose(code,full=false){
   view.choose(code);updateBoard(code,full)
 }
 const open=el('a','另开完整字表 ↗');
 open.href='字形对照.html#deu';open.target='_blank';open.rel='noreferrer';
 $('scriptSources').append(open);
 function sync(){
  const k=$('m1-lang').value,route=ScriptProof.select(k,$('pr-pair')?.value);
  const code=ScriptProof.lang(ScriptProof.pairs[route]?.[0]||k);
  if(Object.hasOwn(LetterData.data,code))choose(code);
  open.href='字形对照.html#'+view.code();
 }
 $('refLanguage').addEventListener('change',()=>updateBoard(view.code(),true));
 $('m1-lang').addEventListener('change',sync);
 async function prepare(src){
  if(src){
   failIf(typeof src!=='string'||src.length>8400000||!/^data:image\/(png|jpeg);base64,/.test(src),'参考图无效。');
   const img=new Image();img.src=src;await img.decode();failIf(img.width*img.height>16000000,'字表太大。')
  }
  return ()=>{chart=src||'';if(chart)$('chart').src=chart;else $('chart').removeAttribute('src');
   $('chart').hidden=$('clearTable').hidden=!chart;$('alphabet').open=!!chart}
 }
 $('tableFile').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{
   failIf(f.size>6*1024**2,'请选择 6 MiB 内的 PNG 或 JPG。');
   const src=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(Error('读取失败。'));r.readAsDataURL(f)});
   (await prepare(src))();changed()
  }catch(err){notify(err.message,true)}
 };
 $('clearTable').onclick=async()=>{if(confirm('从此项目移除转写参考图？')){(await prepare())();changed()}};
 window.Alphabet={show(code){if(Object.hasOwn(LetterData.data,code)){choose(code,true);open.href='字形对照.html#'+code}},showGerman(){choose('deu');open.href='字形对照.html#deu'},bind:f=>{apply=f},snapshot:()=>chart,prepare}
})();

// 外部链接只在读者点击后打开。本机对照字形由随包字体排印，不复制机构的字表图像。
(()=>{
 const $=rootEl,refs={
 "rtl": "https://www.w3.org/TR/alreq/",
 "arabic": "https://www.unicode.org/charts/PDF/U0600.pdf",
 "de": "https://ocr-d.de/de/gt-guidelines/trans/trLigaturen2.html",
 "bbf": "https://bbf.dipf.de/de/aktuell/pdfs/leipziger-fraktur/%40%40download/file/Alphabet_Fraktur_2022_A4.pdf",
 "en": "https://www.archives.gov/citizen-archivist/transcribe/tips",
 "lat": "https://www.adfontes.uzh.ch/en/ressourcen/abkuerzungen/cappelli-online/transcription/up",
 "ita": "https://www.adfontes.uzh.ch/en/ressourcen/abkuerzungen/cappelli-online/transcription/up",
 "fra": "https://www.archives-nationales.culture.gouv.fr/cours-de-paleographie",
 "nor": "https://www.bergen.kommune.no/hvaskjer/tema/bergen-byarkiv-forteller/byhistorie/byarkivets-publikasjoner/gotisk-skrift",
 "nld": "https://watstaatdaer.nl/uitleg",
 "pol": "https://ank.gov.pl/co-robimy/popularyzacja-edukacja-i-wydawnictwa/edukacja/portal-dawne-pismo/",
 "spa": "https://www.memoria.fahce.unlp.edu.ar/libros/pm.4904/pm.4904.pdf",
 "por": "https://adstb.dglab.gov.pt/wp-content/uploads/sites/2/2017/03/Transcricao_Almeida-Carvalho.pdf",
 "rus": "https://kp.rusneb.ru/item/material/6acca81f144e634833c0705b",
 "jpn": "https://codh.rois.ac.jp/char-shape/search/",
 "ndl": "https://ndlsearch.ndl.go.jp/rnavi/humanities/post_1006",
 "en2": "https://www.archives.gov/citizen-archivist/transcribe/tips",
 "ocr": "https://ocr-d.de/de/gt-guidelines/trans/trBeispiele.html",
 "jp2": "https://codh.rois.ac.jp/char-shape/hentaigana/",
 "abc": "https://ocr-d.de/de/gt-guidelines/trans/trFremdsprache.html"
};
 const rtlLinks=[['rtl','W3C · 阿拉伯语与波斯语排版及连写'],['arabic','Unicode · 阿拉伯文字码表（PDF）']];
 const links={
  ara:rtlLinks,fas:rtlLinks,
  deu:[['bbf','德国 BBF / DIPF · 莱比锡 Fraktur 字母表（约 1600 年式样，PDF）'],['abc','OCR-D · 字母与特殊符号分层表'],['de','OCR-D · 连字与复合字形分层表']],
  lat:[['lat','苏黎世大学 Ad fontes · Cappelli 拉丁文与意大利文缩写检索']],
  ita:[['ita','苏黎世大学 Ad fontes · Cappelli 缩写词典']],
  fra:[['fra','法国国家档案馆 · 古文字课程与读写练习']],
  eng:[['en','美国国家档案馆 · 转写指南与疑字处理']],
  nor:[['nor','卑尔根市档案馆 · 哥特手写体识读资料']],
  nld:[['nld','荷兰 BHIC 等档案机构 · Wat staat daer? 旧手稿识读训练']],
  pol:[['pol','克拉科夫国家档案馆 · Dawne pismo 旧书写教学']],
  spa:[['spa','阿根廷拉普拉塔国立大学开放库 · 西语古文字教材（PDF）']],
  por:[['por','葡萄牙塞图巴尔区档案馆 · 文书转写实例（PDF，站点可能暂不可用）']],
  rus:[['rus','俄罗斯国家电子图书馆 · 俄文速写体字母与抄写范本（历史原件）']],
  jpn:[['jpn','日本 CODH · 崩字字形库'],['jp2','CODH · Unicode 变体假名表'],['ndl','日本国立国会图书馆 · 崩字检索指引']]
 };
 const names={deu:'德语',lat:'拉丁语',ita:'意大利语',rus:'俄语',fra:'法语',nor:'挪威语',nld:'荷兰语',pol:'波兰语',spa:'西班牙语',por:'葡萄牙语',jpn:'日语',eng:'英语',ara:'现代标准阿拉伯语 · 埃及等',fas:'现代波斯语 · 伊朗'};
 const picker=el('select'),out=el('div');picker.id='refLanguage';picker.setAttribute('aria-label','查对照资料的语言');
 for(const [k,t] of Object.entries(names))opt(picker,k,t);
 $('scriptSources').append(picker,out,el('p','字形样本、专业规范与教学资料用途不同。链接由对应机构提供，并非每种语言都有统一的官方转写表。','small'));
 function refsFor(code){
  picker.value=code;out.replaceChildren();
  for(const [id,t] of links[code]){const a=el('a',t+' ↗');a.href=refs[id];a.target='_blank';a.rel='noreferrer';out.append(a,el('br'))}
  $('transcriptBoard').hidden=['rus','jpn','ara','fas'].includes(code);
  arabic.hidden=code!=='ara'&&code!=='fas';
  if(!arabic.hidden)renderArabic(code);
 }
 picker.onchange=()=>refsFor(picker.value);
 $('m1-lang').addEventListener('change',()=>{const k=$('m1-lang').value,v=({deu_latf:'deu',frk:'deu',fraktur:'deu',cyrillic:'rus',japanese:'jpn',jpn_vert:'jpn'})[k]||k;if(links[v])refsFor(v)});
 const board=$('transcriptBoard'),grid=el('div',null,'letters'),extra=el('div',null,'letters'),mode=el('select',null,'modes');
 mode.setAttribute('aria-label','转写方式');opt(mode,'diplomatic','保留长 ſ 与原拼写');opt(mode,'reading','便读写法 · 长 ſ 改作 s');
 board.append(el('b','拉丁字母 · Fraktur 示意'),el('p','在“原文转写”选中错字，再点下方字形替换。上下两行分别为示意字形和将写入的字符。','small'),mode,grid,el('p','复合字形与易混字符'),extra,el('small','依 OCR-D 字母表，长 ſ 在第 2 级保留，在第 1 级示例中可写为 s。连字表的 ß 三档均保留，独立的 ſz 和 ſs 另列。此处为辅助选字，便读模式不代表完整的 OCR-D 第 1 级。I 与 J 需看原版和词义。'));
 let apply,chart='';
 const arabic=el('div');arabic.id='arabicBoard';board.after(arabic);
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
 function render(){
  function key(g,v,t){
   const b=el('button');b.append(el('span',g),document.createTextNode(v));b.title='将所选文字替换为 '+v;
   b.onclick=()=>apply(v,'字形 '+g+'，'+mode.selectedOptions[0].text);t.append(b)
  }
  grid.replaceChildren();extra.replaceChildren();
  for(const s of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')for(const letter of [s,s.toLowerCase()])key(letter,letter,grid);
  for(const g of ['ſ','s','f','ch','ck','ſſ','ſs','ß','ſz','ſch','ſp','ſt','th','tz','ä','ö','ü','æ','œ']){
   key(g,mode.value==='reading'?g.replaceAll('ſ','s'):g,extra)
  }
 }
 mode.onchange=render;render();refsFor('deu');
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
 window.Alphabet={bind:f=>{apply=f},snapshot:()=>chart,prepare}
})();

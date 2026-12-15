(()=>{
const $=id=>document.getElementById('m1-'+id);
const show=(msg='',err=false)=>{ $('feedback').textContent=msg; $('feedback').classList.toggle('error',err);if(err)notify(msg,true); };
function guarded(f){return async e=>{try{await f(e)}catch(err){show('已停止。'+err.message,true)}}}
function setUpload(id,fn){$(id).onchange=guarded(async e=>{const files=Array.from(e.target.files);e.target.value='';if(files.length){await fn(files);window.changed?.()}})}

let sourceDocument,drawTicket=0;
let book,index,sample=true,translations=[],summaries=[];
let exercise=null;
const names=window.Biography?.bind($,()=>book.pages[index]);
if(!names)$('lookup').onclick=()=>notify('缺少人名查找程序。请重新下载完整项目。',true);
$('text').addEventListener('input',()=>names?.reset());
// The saved transcript stays in logical Unicode order, including embedded numbers and half-spaces.
function scriptDirection(){
 const field=$('text'),code=$('lang').value;
 const language=code==='ara'?'ar':code==='fas'?'fa':'';
 const first=field.value.match(/\p{L}/u)?.[0];
 const arabicScript=first&&/\p{Script=Arabic}/u.test(first);
 field.dir=arabicScript||(!first&&language)?'rtl':'auto';
 field.lang=field.dir==='rtl'?language:'';
}
for(const k of ['raw','cross','first'])$(k).dir='auto';
$('text').addEventListener('input',scriptDirection);
$('lang').addEventListener('change',scriptDirection);
const hints=[['5 月 3 日，北队离开石门。书记员记下，那座桥……〔下接第 13 页〕','记下离开石门的日期，桥的通行情况见下一页。'],['〔上接第 12 页〕……不允许马车通行。5 月 4 日黄昏，北队到达白榆渡。','行记将抵达时间记为 5 月 4 日黄昏。'],['5 月 6 日，北队在南驿。行记没有附路线图。','记录了当天所在地点。']];
function start(b,isSample){
 document.querySelector('.readspread').classList.remove('dual');$('dual').textContent='原图与译文对照';$('dual').setAttribute('aria-pressed','false');$('paper').classList.remove('wide');book=clone(b);index=0;sample=isSample;
 if(sample)book.pages.forEach(p=>p.checked=false);
 translations=b.pages.map((p,i)=>sample?hints[i][0]:'');summaries=b.pages.map((p,i)=>sample?hints[i][1]:'');
 $('page').replaceChildren();book.pages.forEach(p=>opt($('page'),p.pdf-1,'PDF 第 '+p.pdf+' 页'));
 if(exercise?.sha256!==book.sha256)exercise=null;
 if($('practice'))$('practice').hidden=!exercise;
 rootEl('module1').classList.toggle('rtlPractice',!!exercise);
 $('getsource').hidden=false;$('sourceLabel').textContent=sample?'虚构示例 · 自编译稿':exercise?'自编双栏练习 · 自编译稿':'个人资料 · '+book.filename;$('reset').hidden=sample;render()
}
function auditState(){
 const n=book.pages.filter(p=>p.checked).length;$('count').textContent='已对照 '+n+' / '+book.pages.length+' 页';
 $('approve').textContent=book.pages[index].checked?'撤销本页核对':'我已对照原页，记为已核';
 $('send').disabled=$('checked').disabled=n!==book.pages.length;$('exportHint').textContent=n!==book.pages.length?'每页核对后可导出或送入书架。':'已核齐，可以导出。';
}
function render(){
 names?.reset();
 names?.showNotes();
 const p=book.pages[index];$('page').value=index;$('currentbook').textContent=book.key+'　《'+book.title+'》'+book.edition;
 $('printed').value=p.printed;$('text').value=p.text;$('raw').textContent=p.raw||'这一页没有可提取的文字。请对照原图转写，或先做 OCR。';
 scriptDirection();$('tr').value=translations[index];$('sum').value=summaries[index];
 $('prev').disabled=index===0;$('next').disabled=index===book.pages.length-1;
 $('cross').textContent=(index?'上一页末尾　'+book.pages[index-1].text.slice(-100)+'\n':'')+p.text+(index+1<book.pages.length?'\n下一页开头　'+book.pages[index+1].text.slice(0,100):'');
 $('variants').hidden=true;$('first').textContent=p.ocrSource||'本页未采用 OCR。';$('log').textContent=(p.corrections||[]).join('\n')||'暂无校勘记录。';$('contextwrap').open=false;$('ocrResult').hidden=true;$('ocrMsg').textContent='';pageHint();show();auditState();drawPage()
}
function pageHint(){
 const p=book.pages[index],next=book.pages[index+1]?.text||'',prev=book.pages[index-1]?.text||'';
 const test=(a,b)=>a && !/[.!?。！？]$/.test(a.trim())&&/^\s*(not\b|never\b|no\b|nicht\b|ne\b|pas\b|不|未|無|无)/i.test(b);
 const hint=!p.text.trim()?'没有提取到正文。请在原页上方选择识别语言，再点“识别本页 OCR”。':test(p.text,next)?'下一页以否定词开头。请连读两页，核对句意。':test(prev,p.text)?'本页开头可能否定上一页的内容，请连读。':'';
 const tip=exercise&&!p.text.trim()?'已选好语言和栏序。点“识别本页 OCR”，再展开“核对练习原文”，逐行检查词形和年份。':hint;
 $('warning').hidden=!tip;$('warning').textContent=tip
}
$('page').onchange=e=>{index=Number(e.target.value);render()};
$('prev').onclick=()=>{if(index>0){index--;render()}};
$('next').onclick=()=>{if(index+1<book.pages.length){index++;render()}};
$('getsource').onclick=()=>original(book);
$('reset').onclick=()=>{
 if(!confirm('当前编辑不会自动保存。确定返回练习样本？'))return;
 if(exercise){
  $('import').open=true;$('lang').value='eng';$('layout').value='auto';$('lang').dispatchEvent(new Event('change'));
  history.replaceState(null,'',location.pathname+'#1')
 }
 sourceDocument=null;start(D.books[0],true);examplePaper()
};
for(const k of ['printed','text']) $(k).oninput=e=>{const p=book.pages[index];p[k]=e.target.value;p.checked=false;pageHint();auditState();$('cross').textContent=(index?'上一页末尾　'+book.pages[index-1].text.slice(-100)+'\n':'')+p.text+(index+1<book.pages.length?'\n下一页开头　'+book.pages[index+1].text.slice(0,100):'');show('原文或印页有变化，请重新核对。')};
$('tr').oninput=e=>translations[index]=e.target.value;$('sum').oninput=e=>summaries[index]=e.target.value;
$('approve').onclick=guarded(()=>{const p=book.pages[index];failIf(!p.checked&&p.text.includes('〔拟补'),'拟补未核实。请先核对原件，无法确认时标为〔缺〕。');failIf(!safe(p.text)||!safe(p.printed,40),'请填写转写和印页。无法确认印页时写“未标”，不要推算。');p.checked=!p.checked;auditState();show(p.checked?'已记录你的核对声明。系统没有判断文意。':'已撤回本页核对。')});
function checkedCopy(){
 const b=clone(book);
 for(const p of b.pages)if(p.corrections)p.corrections=p.corrections.filter(v=>!v.startsWith('〔人名旁证'));
 return b
}
$('checked').onclick=guarded(async()=>{const b=checkedCopy();checkBook(b,true);const t=await seal(b);failIf(t!==await seal(checkedCopy()),'内容变化，请重试。');saveJSON({kind:'checked-v1',book:b,seal:t},b.key+'.checked.json');show('已导出核对稿。译文、概述与人名旁证没有进入证据库。')});
setUpload('load',async files=>{const data=await readBooks(files,'raw-v1');if(confirm('载入将替换当前练习，未导出的内容不会保留。继续吗？')){const d=await pdfData(await originals.get(data[0].sha256).arrayBuffer());failIf(d.numPages!==data[0].pages.length,'页数不同。');sourceDocument=d;start(data[0],false);show('已载入原页与待核转写。')}});
function exportDraft(web){
 const name='《'+book.title+'》'+book.edition+'　'+book.key;
 const blocks=[name+'\n'+book.category+'　'+book.filename+'\nPDF SHA-256　'+book.sha256+'\n译文、概述均为草稿，不得用作原始证据。'];
 book.pages.forEach((p,i)=>blocks.push('PDF '+p.pdf+'　印页 '+(p.printed||'待核')+'　'+(p.checked?'已由读者核对转写':'转写待核')+'\n\n原文转写\n'+p.text+'\n\n译文草稿\n'+(translations[i]||'尚未翻译')+'\n\n概述草稿\n'+(summaries[i]||'尚未撰写')+((p.corrections||[]).length?'\n校勘记录\n'+p.corrections.join('\n'):'')));
 if(web){
 const sections=book.pages.map((p,i)=>'<section><h2>PDF '+p.pdf+'　印页 '+esc(p.printed||'待核')+' · '+(p.checked?'转写已核':'转写待核')+'</h2><div><article><b>原文转写</b><p dir="auto">'+esc(p.text)+'</p></article><article><b>中文译稿</b><p>'+esc(translations[i]||'尚未翻译')+'</p></article></div><aside>概述草稿　'+esc(summaries[i]||'尚未撰写')+'</aside><p>'+(p.corrections||[]).map(v=>window.Biography?.noteHTML(v)??esc(v)).join('\n')+'</p></section>').join('');
 save('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>'+esc(name)+'</title><style>body{max-width:74rem;margin:2rem auto;padding:1em;font:17px/1.85 system-ui;color:#213f39;overflow-wrap:anywhere}div{display:grid;grid-template-columns:1fr 1fr;gap:2rem}section{border-top:1px solid #aaa;margin:2em 0}p,aside{white-space:pre-wrap}aside{background:#f8f5ed;padding:1em}h2{font-size:1rem}@media(max-width:700px){div{grid-template-columns:auto}}</style><h1>'+esc(name)+'</h1><p>'+esc(blocks[0])+'</p>'+sections+'</html>',book.key+'.reading.html','text/html;charset=utf-8')
 }
 else save('\ufeff'+blocks.join('\r\n\r\n------------------------\r\n\r\n'),book.key+'.reading.txt','text/plain;charset=utf-8')
}
$('txt').onclick=()=>exportDraft(false);$('html').onclick=()=>exportDraft(true);start(D.books[0],true)

// PDF.js 只读文字层。原图要和核后文字分别对照。
let pdfModule;
async function getPdfTools(){
 if(!pdfModule){
  const mod=s=>import(URL.createObjectURL(new Blob([s],{type:'text/javascript'})));
  globalThis.pdfjsWorker=await mod(window.PDF_JS_WORKER);
  pdfModule=await mod(window.PDF_JS_LIBRARY)
 }
 return pdfModule
}
async function drawPage(){
 const turn=++drawTicket,area=$('original');$('paper').replaceChildren();$('ocr').disabled=true;area.hidden=!sourceDocument;
 if(!sourceDocument)return;
 try{
  const pg=await sourceDocument.getPage(index+1);if(turn!==drawTicket)return;
  const a=pg.getViewport({scale:1}),view=pg.getViewport({scale:Math.min(2.1,1450/Math.max(a.height,a.width))});
  const tmp=document.createElement('canvas');tmp.width=Math.ceil(view.width);tmp.height=Math.ceil(view.height);
  await pg.render({canvasContext:tmp.getContext('2d'),viewport:view}).promise;
  if(turn!==drawTicket)return;
  $('paper').replaceChildren(tmp);$('ocr').disabled=false;window.cutLines?.()
 }catch{area.hidden=true;show('本页无法绘制，请另开 PDF 核对原件。',true)}
}
async function pdfData(buffer){
 const lib=await getPdfTools();
 const read=lib.getDocument({data:new Uint8Array(buffer),useSystemFonts:true,useWorkerFetch:false,useWasm:false,isEvalSupported:false,disableFontFace:false,verbosity:0});
 read.onPassword=()=>read.destroy();
 return read.promise
}
async function imagesPDF(files){
 failIf(files.length>80||files.some(f=>!['image/jpeg','image/png'].includes(f.type))||files.reduce((n,f)=>n+f.size,0)>50*1024**2,'请一次选择 1–80 张 PNG / JPG，合计不超过 50 MiB。');
 const pdf=await PDFLib.PDFDocument.create();files.sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
 pdf.setCreationDate(new Date(0));pdf.setModificationDate(new Date(0));
 for(const f of files){
  const bmp=await createImageBitmap(f);const large=bmp.width*bmp.height>26000000;bmp.close();failIf(large,'单张图片请控制在 2600 万像素以内。');
  const data=new Uint8Array(await f.arrayBuffer()),image=f.type==='image/jpeg'?await pdf.embedJpg(data):await pdf.embedPng(data);
  const page=pdf.addPage([image.width,image.height]);page.drawImage(image,{x:0,y:0,width:image.width,height:image.height})
 }
 const name=files[0].name.replace(/\.[^.]+$/,'')+(files.length>1?'等'+files.length+'页':'')+'.pdf';
 return new File([await pdf.save()],name,{type:'application/pdf'})
}
setUpload('images',async files=>openDirect([await imagesPDF(files)]));
setUpload('direct',openDirect);
async function openDirect(files){
 const f=files[0];
 failIf(!/\.pdf$/i.test(f.name)||f.size>50*1024*1024,'请选择不超过 50 MiB、未加密的 PDF。');
 const key=$('code').value.trim(),title=$('title').value.trim()||f.name.slice(0,-4),edition=$('edition').value.trim()||'版本待核',category=$('category').value.trim()||'资料类型待核';
 failIf(!/^[a-zA-Z0-9_-]{1,32}$/.test(key),'先填一个版本号，只用英文字母、数字、短横线或下划线。');
 if(!confirm('载入后替换当前校勘台，未导出的编辑会丢失。继续吗？'))return;
 show('正在本机读取文字层。');const data=await f.arrayBuffer(),sha256=await digest(data);
 let doc;
 try{doc=await pdfData(data)}catch{throw Error('未能读取。请检查文件是否加密、受损或当前浏览器不支持此 PDF。')}
 failIf(doc.numPages>80,'练习版每份最多 80 页。请先用节选副本。');
 const pages=[];
 for(let n=1;n<=doc.numPages;n++){
  const pg=await doc.getPage(n);const content=await pg.getTextContent();
  let raw='';
  for(const part of content.items)if(typeof part.str==='string')raw+=part.str+(part.hasEOL?'\n':'');
  raw=raw.trim();
  pages.push({pdf:n,printed:'',raw,text:raw,checked:false})
 }
 const b={key,title,edition,category,filename:f.name,sha256,pages};checkBook(b,false);
 originals.set(sha256,f);sourceDocument=doc;start(b,false);$('code').value='MY-'+String(Date.now()).slice(-6);show('已打开 '+pages.length+' 页。扫描页请选语言进行本机 OCR。')
}
async function examplePaper(){
 try{const d=await pdfData(bytes(D.files['A-v1']).buffer);if(sample){sourceDocument=d;drawPage()}}
 catch{show('可以下载原 PDF 并排核对。')}
}
$('send').onclick=guarded(()=>{checkBook(book,true);window.shelfAdd(checkedCopy());go(2)});
$('dual').onclick=()=>{
 const active=document.querySelector('.readspread').classList.toggle('dual');
 $('paper').classList.remove('wide');$('dual').textContent=active?'返回校勘':'原图与译文对照';$('dual').setAttribute('aria-pressed',String(active));
};
$('wide').onclick=()=>$('paper').classList.toggle('wide')
setupOCR($,()=>drawTicket,show,txt=>{const p=book.pages[index];p.ocrSource=txt;$('first').textContent=txt;p.corrections=(p.corrections||[]).filter(x=>x.startsWith('〔人名旁证'));$('log').textContent=p.corrections.join('\n');$('variants').hidden=true});
function selection(halfSpace=false){
 const t=$('text'),a=t.selectionStart,b=t.selectionEnd,src=t.value;
 if(halfSpace){
  const between=/(?=\p{L})\p{Script=Arabic}\p{M}*$/u.test(src.slice(0,a))&&/^(?=\p{L})\p{Script=Arabic}/u.test(src.slice(b));
  failIf(!between||!/^[ \u00a0]?$/.test(src.slice(a,b)),'请在两个波斯语字母之间放置光标，或只选中它们之间的一个空格。');
 }else failIf(a===b||b-a>90,'请先在原文转写中选中 1–90 个字符。看不清时可先输入〔缺〕。');
 return {a,b,src,fragment:src.slice(a,b),target:book.pages[index]}
}
function correct(s,after,why){
 failIf(s.target!==book.pages[index]||s.src!==$('text').value,'原文或页码已变化，请重新选择。');
 const t=$('text'),newText=s.src.slice(0,s.a)+after+s.src.slice(s.b),p=s.target;
 failIf(!safe(newText),'修订超出本页字数限制。');
 p.corrections??=[];failIf(p.corrections.length>=120,'本页校勘记录达到上限。请先导出项目。');
 p.corrections.push('第 '+(s.a+1)+' 字起　'+s.fragment+' → '+after+'　'+why);
 $('log').textContent=p.corrections.join('\n');t.value=newText;t.dispatchEvent(new Event('input',{bubbles:true}));t.focus();t.setSelectionRange(s.a,s.a+after.length);$('variants').hidden=true
}
Alphabet.bind((text,mode)=>{try{correct(selection(text==='\u200c'),text,'人工对照 · '+mode)}catch(e){notify(e.message,true)}});
$('missing').onclick=guarded(()=>correct(selection(),'〔缺〕','人工标记缺字'));
$('repair').onclick=guarded(()=>{
 const s=selection(),prev=book.pages[index-1]?.text||'',next=book.pages[index+1]?.text||'';
 askModel('repair',{before:(prev+'\n'+s.src.slice(0,s.a)).slice(-420),fragment:s.fragment,after:(s.src.slice(s.b)+'\n'+next).slice(0,420)},res=>{
  failIf(s.target!==book.pages[index]||s.src!==$('text').value,'选区已改变，请重新选择。');
  const area=$('variants');area.replaceChildren(el('b','推测，不是原件读数。请与影像核对。'));
  area.hidden=false;
  if(!res.options.length)area.append(el('p','证据不足，请保留缺字。'));
  for(const v of res.options){
   const b=el('button','保留括注　〔拟补：'+v.text+'〕');b.onclick=guarded(()=>correct(s,'〔拟补：'+v.text+'〕','模型建议，人工选择。'+v.reason));area.append(el('p',v.reason),b)
  }
  const keep=el('button','保留原状');keep.onclick=()=>area.hidden=true;area.append(keep)
 })
});
$('ai').onclick=guarded(()=>{
 const old=book,i=index,src=book.pages[i].text,previous=[translations[i],summaries[i]];
 failIf(!src.trim(),'请先转写或识别这一页。');
 const input={page:i+1,source:src,previous:book.pages[i-1]?.text.slice(-150)||'',next:book.pages[i+1]?.text.slice(0,150)||''};
 askModel('translate',input,res=>{
   failIf(old!==book||i!==index||src!==book.pages[i].text||previous[0]!==translations[i]||previous[1]!==summaries[i],'本页已变更。请重新核对再生成。');
   failIf(!safe(res.translation)||!safe(res.summary,3000),'译稿或概述无效。');
   if((previous[0]||previous[1])&&!confirm('用所见草稿替换本页译文和概述？原文保持不变。'))return false;
   $('tr').value=translations[i]=res.translation;$('sum').value=summaries[i]=res.summary;changed();notify('已写入草稿。请对照原页复核。')
 })
});
window.Reader={
 snapshot(){return clone({book,index,sample,translations,summaries})},
 async prepare(d,file){
  checkBook(d.book,false);
  const n=d.book.pages.length;
  for(const p of d.book.pages)failIf(p.ocrSource!=null&&!safe(p.ocrSource)||p.corrections!=null&&(!Array.isArray(p.corrections)||p.corrections.length>120||p.corrections.some(v=>!safe(v,700))),'校勘记录异常。');
  failIf(!Number.isInteger(d.index)||d.index<0||d.index>=n||typeof d.sample!=='boolean'||d.sample&&d.book.sha256!==D.books[0].sha256,'阅读页信息不符。');
  for(const [a,m] of [[d.translations,30000],[d.summaries,3000]])failIf(!Array.isArray(a)||a.length!==n||a.some(x=>typeof x!=='string'||x.length>m),'译文页数或长度有误。');
  const doc=await pdfData(await file.arrayBuffer());failIf(doc.numPages!==n,'PDF 页数与项目不一致。');
  return ()=>{sourceDocument=doc;start(d.book,d.sample);book=clone(d.book);index=d.index;translations=d.translations;summaries=d.summaries;render()}
 },pdfData
};
// The practice links open a new reading desk. The reference is separate from the blank
// transcript and the raster-only PDF. Only an explicit click can run the OCR engine.
async function practice(code){
 const current=book,initial=JSON.stringify(Reader.snapshot());
 const fa=code==='fas',title=fa?'现代波斯语':'现代标准阿拉伯语';
 const rows=fa
  ?[['در کتابخانه','کتابی درباره تهران می‌خوانم','سال چاپ ۱۴۰۵'],['در موزه','نقشه ایران را می‌بینم','سال نقشه ۱۳۲۰']]
  :[['في المكتبة','أقرأ كتابا عن القاهرة','سنة النشر ٢٠٢٦'],['في المتحف','أنظر إلى خريطة مصر','تاريخ الخريطة ١٩٣٥']];
 const canvas=document.createElement('canvas');canvas.width=1440;canvas.height=610;
 const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,1440,610);
 ctx.direction='rtl';ctx.textAlign='right';ctx.fillStyle='#141414';ctx.font='54px Arial';
 rows.forEach((col,i)=>col.forEach((line,j)=>ctx.fillText(line,1390-i*720,123+169*j,635)));
 const blob=await new Promise(resolve=>canvas.toBlob(resolve));
 failIf(!blob,'无法生成练习页。');
 const file=await imagesPDF([new File([blob],code+'-practice.png',{type:'image/png'})]);
 const data=await file.arrayBuffer(),sha256=await digest(data),doc=await pdfData(data);
 if(book!==current||initial!==JSON.stringify(Reader.snapshot())){if(sample)await examplePaper();return}
 const b={key:'DEMO-'+code.toUpperCase(),title,edition:'自编双栏练习',category:'自编练习',filename:file.name,sha256,
   pages:[{pdf:1,printed:'未标',raw:'',text:'',checked:false}]};
 checkBook(b,false);originals.set(sha256,file);sourceDocument=doc;exercise=b;
 $('import').open=false;
 $('layout').value='columns';$('top').value=0;$('mid').value=50;
 $('lang').value=code;$('lang').dispatchEvent(new Event('change'));
 $('reference').lang=fa?'fa':'ar';
 const lines=rows.flat();
 function compare(){
  if(!exercise)return;
  const value=$('text').value||(!$('ocrResult').hidden?$('ocrText').value:'');
  const source=$('text').value?'转写':'识别候选';
  const normalize=str=>str.replace(/[\u200e\u200f\u061c]/g,'').trim();
  const actual=value.split('\n').map(normalize).filter(Boolean);
  const note=$('practiceHint');
  const aligned=actual.length===lines.length;
  note.textContent=!value?'这是排印练习页用的原文，供识别后对照。':!aligned?'当前'+source+'的行数与原文不同，请核对分栏、断行和漏行。':lines.every((l,i)=>l===actual[i])?'当前'+source+'与六行练习原文相符。':'底色标出与当前'+source+'不同的原文行，请回看影像。';
  $('reference').replaceChildren();
  lines.forEach((line,i)=>{
   if(i)$('reference').append(i===3?'\n\n':'\n');
   $('reference').append(aligned&&actual[i]!==line?el('mark',line):line)
  });
 }
 $('practice').ontoggle=compare;
 $('text').addEventListener('input',compare);
 const observer=new MutationObserver(()=>{if(!exercise)observer.disconnect();else if($('practice').open)compare()});
 observer.observe($('ocrMsg'),{childList:true});
 compare();
 start(b,false);
 $('tr').value=translations[0]=fa?'右栏　我在图书馆读一本关于德黑兰的书。出版年份为伊朗历 1405 年。\n左栏　我在博物馆看一幅伊朗地图。地图年份为伊朗历 1320 年。':'右栏　我在图书馆读一本关于开罗的书。出版年份为 2026 年。\n左栏　我在博物馆看一幅埃及地图。地图年份为 1935 年。';
}
const demo=new URLSearchParams(location.search).get('demo');
if($('practice')&&['ara','fas'].includes(demo)&&(!location.hash||location.hash==='#1')){
 practice(demo).catch(()=>{if(sample)examplePaper();notify('练习页载入失败，请重新打开。',true)})
}else examplePaper();

})();

(()=>{
const $=id=>document.getElementById('m1-'+id);
const show=(msg='',err=false)=>{ $('feedback').textContent=msg; $('feedback').classList.toggle('error',err); };
function guarded(f){return async e=>{try{await f(e)}catch(err){show('已停止。'+err.message,true)}}}
function setUpload(id,fn){$(id).onchange=guarded(async e=>{const files=Array.from(e.target.files);e.target.value='';if(files.length)await fn(files)})}

let sourceDocument,drawTicket=0;
let book,index,sample=true,translations=[],summaries=[];
const hints=[['5 月 3 日，北队离开石门。书记员记下，那座桥……〔下接第 13 页〕','记下离开石门的日期，桥的通行情况见下一页。'],['〔上接第 12 页〕……不允许马车通行。5 月 4 日黄昏，北队到达白榆渡。','行记将抵达时间记为 5 月 4 日黄昏。'],['5 月 6 日，北队在南驿。行记没有附路线图。','记录了当天所在地点。']];
function start(b,isSample){
 book=clone(b);index=0;sample=isSample;
 if(sample)book.pages.forEach(p=>p.checked=false);
 translations=b.pages.map((p,i)=>sample?hints[i][0]:'');summaries=b.pages.map((p,i)=>sample?hints[i][1]:'');
 $('page').replaceChildren();book.pages.forEach(p=>opt($('page'),p.pdf-1,'PDF 第 '+p.pdf+' 页'));
 $('getsource').hidden=!sample;$('reset').hidden=sample;render()
}
function auditState(){
 const n=book.pages.filter(p=>p.checked).length;$('count').textContent='已对照 '+n+' / '+book.pages.length+' 页';
 $('approve').textContent=book.pages[index].checked?'撤销本页核对':'我已对照原页，记为已核';
 $('send').disabled=$('checked').disabled=n!==book.pages.length;$('exportHint').textContent=n!==book.pages.length?'每页核对后可导出或送入书架。':'已核齐，可以导出。';
}
function render(){
 const p=book.pages[index];$('page').value=index;$('currentbook').textContent=book.key+'　《'+book.title+'》'+book.edition;
 $('printed').value=p.printed;$('text').value=p.text;$('raw').textContent=p.raw||'这一页没有可提取的文字。请对照原图转写，或先做 OCR。';
 $('tr').value=translations[index];$('sum').value=summaries[index];
 $('prev').disabled=index===0;$('next').disabled=index===book.pages.length-1;
 $('cross').textContent=(index?'上一页末尾　'+book.pages[index-1].text.slice(-100)+'\n':'')+p.text+(index+1<book.pages.length?'\n下一页开头　'+book.pages[index+1].text.slice(0,100):'');
 $('contextwrap').open=false;show();auditState();drawPage()
}
$('page').onchange=e=>{index=Number(e.target.value);render()};
$('prev').onclick=()=>{if(index>0){index--;render()}};
$('next').onclick=()=>{if(index+1<book.pages.length){index++;render()}};
$('getsource').onclick=()=>original(book);
$('reset').onclick=()=>{if(confirm('当前编辑不会自动保存。确定返回练习样本？')){sourceDocument=null;start(D.books[0],true);examplePaper()}};
for(const k of ['printed','text']) $(k).oninput=e=>{const p=book.pages[index];p[k]=e.target.value;p.checked=false;auditState();$('cross').textContent=(index?'上一页末尾　'+book.pages[index-1].text.slice(-100)+'\n':'')+p.text+(index+1<book.pages.length?'\n下一页开头　'+book.pages[index+1].text.slice(0,100):'');show('原文或印页有变化，请重新核对。')};
$('tr').oninput=e=>translations[index]=e.target.value;$('sum').oninput=e=>summaries[index]=e.target.value;
$('approve').onclick=guarded(()=>{const p=book.pages[index];failIf(!safe(p.text)||!safe(p.printed,40),'请填写转写和印页。无法确认印页时写“未标”，不要推算。');p.checked=!p.checked;auditState();show(p.checked?'已记录你的核对声明。系统没有判断文意。':'已撤回本页核对。')});
$('checked').onclick=guarded(async()=>{const b=clone(book);checkBook(b,true);const t=await seal(b);failIf(t!==await seal(book),'内容变化，请重试。');saveJSON({kind:'checked-v1',book:b,seal:t},b.key+'.checked.json');show('已导出核对稿。译文和概述没有进入证据库。')});
setUpload('load',async files=>{const data=await readBooks(files,'raw-v1');if(confirm('载入将替换当前练习，未导出的内容不会保留。继续吗？')){sourceDocument=null;start(data[0],false);show('PDF 指纹相符。请另开原件核对每页。')}});
function exportDraft(web){
 const name='《'+book.title+'》'+book.edition+'　'+book.key;
 const blocks=[name+'\n'+book.category+'　'+book.filename+'\nPDF SHA-256　'+book.sha256+'\n译文、概述均为草稿，不得用作原始证据。'];
 book.pages.forEach((p,i)=>blocks.push('PDF '+p.pdf+'　印页 '+(p.printed||'待核')+'　'+(p.checked?'已由读者核对转写':'转写待核')+'\n\n原文转写\n'+p.text+'\n\n译文草稿\n'+(translations[i]||'尚未翻译')+'\n\n概述草稿\n'+(summaries[i]||'尚未撰写')));
 if(web)save('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(name)+'</title><style>body{max-width:48em;margin:auto;padding:1em;font:17px/1.8 system-ui}section{white-space:pre-wrap;overflow-wrap:anywhere;border-bottom:1px solid #ddd;padding:1.5em 0}section:first-child{color:#85341f}</style>'+blocks.map(t=>'<section>'+esc(t)+'</section>').join('')+'</html>',book.key+'.reading.html','text/html;charset=utf-8');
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
 const turn=++drawTicket,area=$('original');area.hidden=!sourceDocument;
 if(!sourceDocument)return;
 try{
  const pg=await sourceDocument.getPage(index+1);if(turn!==drawTicket)return;
  const a=pg.getViewport({scale:1}),view=pg.getViewport({scale:Math.min(2.1,1450/Math.max(a.height,a.width))});
  const tmp=document.createElement('canvas');tmp.width=Math.ceil(view.width);tmp.height=Math.ceil(view.height);
  await pg.render({canvasContext:tmp.getContext('2d'),viewport:view}).promise;
  if(turn!==drawTicket)return;
  $('paper').replaceChildren(tmp)
 }catch{area.hidden=true;show('本页无法绘制，请另开 PDF 核对原件。',true)}
}
async function pdfData(buffer){
 const lib=await getPdfTools();
 const read=lib.getDocument({data:new Uint8Array(buffer),useSystemFonts:true,useWorkerFetch:false,useWasm:false,isEvalSupported:false,disableFontFace:false,verbosity:0});
 read.onPassword=()=>read.destroy();
 return read.promise
}
setUpload('direct',async files=>{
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
 sourceDocument=doc;start(b,false);show('已打开 '+pages.length+' 页。只取文字层，图像页请对照原图手录或另作 OCR。')
});
async function examplePaper(){
 try{const d=await pdfData(bytes(D.files['A-v1']).buffer);if(sample){sourceDocument=d;drawPage()}}
 catch{show('可以下载原 PDF 并排核对。')}
}
$('send').onclick=guarded(()=>{checkBook(book,true);window.shelfAdd(clone(book));go(2)});
$('wide').onclick=()=>$('paper').classList.toggle('wide')
examplePaper();

})();
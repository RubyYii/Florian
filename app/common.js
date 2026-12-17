'use strict';
const rootEl = id => document.getElementById(id);
const el = (tag,text,cls) => { const v=document.createElement(tag);if(text!=null)v.textContent=text;if(cls)v.className=cls;return v;};
const originals=new Map();
const projectByteLimit=320*1024**2;
function notify(message,error=false){
 const n=rootEl('notice');n.hidden=!message;n.classList.toggle('bad',error);n.textContent=message;clearTimeout(notify.time);
 if(message)notify.time=setTimeout(()=>{n.hidden=true},error?9000:4600)
}
const clone=x=>JSON.parse(JSON.stringify(x));
function failIf(flag,reason){ if(flag)throw Error(reason); }
function save(data,filename,mime='application/json;charset=utf-8'){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:mime}));a.download=filename;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function bytes(s){return Uint8Array.from(atob(s),v=>v.charCodeAt(0))}
function saveJSON(x,n){save(JSON.stringify(x,null,2),n)}
function safe(s,max=30000){return typeof s==='string'&&!!s.trim()&&s.length<=max&&!/[\u0000\u202a-\u202e\u2066-\u2069]/.test(s)}
function esc(s){return s.replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[v]))}
function hex(x){return Array.from(new Uint8Array(x),v=>v.toString(16).padStart(2,'0')).join('')}
async function digest(data){
 failIf(!globalThis.crypto?.subtle,'当前浏览器不能计算指纹。请在新版桌面 Chrome 或 Edge 中打开原 HTML。');
 return hex(await crypto.subtle.digest('SHA-256',data))
}
const seal=obj=>digest(new TextEncoder().encode(JSON.stringify(obj)));
async function copy(s,b){
 const orig=b.innerText;
 try{await navigator.clipboard.writeText(s);b.textContent='已复制'}
 catch{const a=el('textarea');a.value=s;document.body.append(a);a.select();try{let ok=document.execCommand('copy');b.textContent=ok?'已复制':'请手动复制'}finally{a.remove()}}
 setTimeout(()=>b.textContent=orig,1500)
}
document.querySelectorAll('.copy').forEach(b=>b.onclick=()=>copy(b.closest('div').nextElementSibling.textContent,b));
function pageItem(b,p){return {id:ShelfSource.id(b,p),title:b.title,edition:b.edition,category:b.category,pdf:p.pdf,printed:p.printed,text:p.text,sha256:b.sha256,
 ...(b.reading?{reading:b.reading}:{}),...(b.selection?{selection:clone(b.selection)}:{}),...(p.region?{region:clone(p.region)}:{})}}
const ref=r=>r.id+'　《'+r.title+'》'+r.edition+'，'+r.category+'，PDF 第 '+r.pdf+' 页，印页 '+r.printed+
 (r.region?' · '+[r.region.kind,r.region.line,r.region.mark].filter(Boolean).join(' '):'')+(r.reading?' · 校读稿 '+r.reading.slice(0,12):'');
function checkBook(b,checked,shelf=false){
 const parts=shelf&&b?.selection?.type==='segments';
 failIf(!b||typeof b.key!=='string'||typeof b.sha256!=='string'||!/^[a-zA-Z0-9_-]{1,32}$/.test(b.key)||![b.title,b.edition].every(x=>safe(x,parts?280:100))||!safe(b.category,100)||!safe(b.filename,parts?400:255)||!/^[0-9a-f]{64}$/.test(b.sha256),'版本信息有误。');
 failIf((('selection' in b||'reading' in b)&&(!shelf||!checked))||('reading' in b&&!/^[a-f0-9]{64}$/.test(b.reading)),'请使用已核范围的书架入口。');
 if('selection' in b)return ShelfSource.validate(b);
 failIf(!Array.isArray(b.pages)||b.pages.length<1||b.pages.length>500,'每册限 1 至 500 页。');
 b.pages.forEach((p,i)=>{
  failIf(!p||typeof p!=='object'||'region' in p||typeof p.checked!=='boolean'||p.pdf!==i+1||typeof p.raw!=='string'||p.raw.length>30000||typeof p.text!=='string'||p.text.length>30000||typeof p.printed!=='string'||p.printed.length>40,'页序或页内字段有误。');
  failIf(p.ocrSource!=null&&!safe(p.ocrSource)||p.corrections!=null&&(!Array.isArray(p.corrections)||p.corrections.length>1500||p.corrections.some(v=>!safe(v,700))),'校勘记录格式异常。');
  if(checked)failIf(ShelfSource.uncertain(p.text),'第 '+p.pdf+' 页仍有拟补或推读。请对照原图后确认读数，无法确认时改成〔缺〕再加入书架。');
  if(checked)failIf(p.checked!==true||!safe(p.text)||!safe(p.printed,40),'第 '+p.pdf+' 页没有完整的核对记录。')
 })
}
async function jsonFile(f){
 failIf(f.size>110*1024**2,'JSON 超过 110 MiB，请缩小样本。');
 let data;
 try{data=JSON.parse((await f.text()).replace(/^\uFEFF/,''))}catch{throw Error('JSON 语法不正确。请检查双引号、逗号和 UTF-8 编码。')}
 return data
}
async function readBooks(list,mode,destination=originals){
 const files=Array.from(list),pdf=files.filter(f=>/\.pdf$/i.test(f.name)),js=files.filter(f=>/\.json$/i.test(f.name));
 failIf(!js.length||pdf.length!==js.length||files.length!==2*js.length||(mode==='raw-v1'&&js.length!==1),'请选择配对的 JSON 和 PDF。校读每次 1 对，书架可同时选多对。');
 const hashes=new Map(),keys=new Set(),result=[],verified=new Set();
 for(const f of pdf){failIf(f.size>150*1024**2,'单份 PDF 不超过 150 MiB。');hashes.set(await digest(await f.arrayBuffer()),f)}
 for(const f of js){
   const o=await jsonFile(f),b=o?.book;
   failIf(o?.kind!==mode,mode==='raw-v1'?'请选 extract.py 的 raw.json 草稿。':'只读第一册导出的 checked.json 核对稿。');
   checkBook(b,mode==='checked-v1');
   failIf(await seal(b)!==o.seal,'记录已变化。请回第一册重新核对。');
   failIf(!hashes.has(b.sha256),'PDF 文件指纹不符，可能选错版本。');
   failIf(verified.has(b.sha256)||keys.has(b.key),'文件或版本号重复。');
   verified.add(b.sha256);keys.add(b.key);result.push(b)
 }
 for(const [hash,f] of hashes)destination.set(hash,f);
 return result
}
function original(book){
 if(originals.has(book.sha256))return save(originals.get(book.sha256),book.filename,'application/pdf');
 failIf(!D.files[book.key]||D.books.find(v=>v.key===book.key)?.sha256!==book.sha256,'请在本机另开原件。');
 save(bytes(D.files[book.key]),book.filename,'application/pdf')
}
function opt(select,v,t){select.add(new Option(t,v))}

function go(num){
 for(let i=1;i<=4;i++){
  document.getElementById('module'+i).hidden=num!==i;
  document.getElementById('tab'+i).setAttribute('aria-pressed',String(num===i))
 }
 document.body.className='m'+num;
 window.Wargame?.visible(num===4);
 if(num===2)window.Shelf?.refresh();
 if(window.Campaign)Campaign.visible(num===3);else window.Crossings?.visible(num===3);
 document.getElementById('guide').href='使用帮助.html#part'+num;
 if(num!==3 && window.stopMap)window.stopMap();if(num!==3)window.Formation?.stop();
 if(num===3&&window.repaintTerrain)window.repaintTerrain();
 if(location.hash!=='#'+num)history.replaceState(null,'','#'+num);
 window.scrollTo(0,0)
}
window.addEventListener('hashchange',()=>go([1,2,3,4].includes(+location.hash.slice(1))?+location.hash.slice(1):1))
for(let i=1;i<=4;i++)document.getElementById('tab'+i).onclick=()=>go(i);

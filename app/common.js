'use strict';
const rootEl = id => document.getElementById(id);
const el = (tag,text,cls) => { const v=document.createElement(tag);if(text!=null)v.textContent=text;if(cls)v.className=cls;return v;};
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
function pageItem(b,p){return {id:b.key+'#'+p.pdf,title:b.title,edition:b.edition,category:b.category,pdf:p.pdf,printed:p.printed,text:p.text,sha256:b.sha256}}
const ref=r=>r.id+'　《'+r.title+'》'+r.edition+'，'+r.category+'，PDF 第 '+r.pdf+' 页，印页 '+r.printed;
function checkBook(b,checked){
 failIf(!b||!/^[a-zA-Z0-9_-]{1,32}$/.test(b.key)||![b.title,b.category,b.edition].every(x=>safe(x,100))||!safe(b.filename,255)||!/^[0-9a-f]{64}$/.test(b.sha256),'版本信息有误。');
 failIf(!Array.isArray(b.pages)||b.pages.length<1||b.pages.length>80,'每册限 1 至 80 页。');
 b.pages.forEach((p,i)=>{
  failIf(!p||p.pdf!==i+1||typeof p.raw!=='string'||p.raw.length>30000||typeof p.text!=='string'||p.text.length>30000||typeof p.printed!=='string'||p.printed.length>40,'页序或页内字段有误。');
  if(checked)failIf(p.checked!==true||!safe(p.text)||!safe(p.printed,40),'第 '+p.pdf+' 页没有完整的核对记录。')
 })
}
async function jsonFile(f){
 failIf(f.size>24*1024**2,'JSON 超过 24 MiB，请缩小样本。');
 let data;
 try{data=JSON.parse((await f.text()).replace(/^\uFEFF/,''))}catch{throw Error('JSON 语法不正确。请检查双引号、逗号和 UTF-8 编码。')}
 return data
}
async function readBooks(list,mode){
 const files=Array.from(list),pdf=files.filter(f=>/\.pdf$/i.test(f.name)),js=files.filter(f=>/\.json$/i.test(f.name));
 failIf(!js.length||pdf.length!==js.length||files.length!==2*js.length||js.length>(mode==='raw-v1'?1:4),'请选择配对的 JSON 和 PDF。第一册每次 1 对，第二册每次 1 至 4 对。');
 const hashes=new Set(),keys=new Set(),result=[],verified=new Set();
 for(const f of pdf){failIf(f.size>50*1024**2,'单份 PDF 不超过 50 MiB。');hashes.add(await digest(await f.arrayBuffer()))}
 for(const f of js){
   const o=await jsonFile(f),b=o?.book;
   failIf(o?.kind!==mode,mode==='raw-v1'?'请选 extract.py 的 raw.json 草稿。':'只读第一册导出的 checked.json 核对稿。');
   checkBook(b,mode==='checked-v1');
   failIf(await seal(b)!==o.seal,'记录已变化。请回第一册重新核对。');
   failIf(!hashes.has(b.sha256),'PDF 文件指纹不符，可能选错版本。');
   failIf(verified.has(b.sha256)||keys.has(b.key),'文件或版本号重复。');
   verified.add(b.sha256);keys.add(b.key);result.push(b)
 }
 return result
}
function original(book){
 failIf(!D.files[book.key]||D.books.find(v=>v.key===book.key)?.sha256!==book.sha256,'请在本机另开原件。');
 save(bytes(D.files[book.key]),book.filename,'application/pdf')
}
function opt(select,v,t){select.add(new Option(t,v))}

function go(num){
 for(let i=1;i<=3;i++){
  document.getElementById('module'+i).hidden=num!==i;
  document.getElementById('tab'+i).setAttribute('aria-pressed',String(num===i))
 }
 document.body.className='m'+num;
 document.getElementById('guide').href=['手册/01_在自己的电脑上用Codex处理PDF.html','手册/02_用Codex搭建可核查的知识库.html','手册/03_用Codex制作三维历史地图.html'][num-1];
 if(num!==3 && window.stopMap)window.stopMap();
 if(num===3&&window.repaintTerrain)window.repaintTerrain();
 if(location.hash!=='#'+num)history.replaceState(null,'','#'+num);
 window.scrollTo(0,0)
}
window.addEventListener('hashchange',()=>go(Number(location.hash.slice(1))||1))
for(let i=1;i<=3;i++)document.getElementById('tab'+i).onclick=()=>go(i);

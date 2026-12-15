// Static edition. Keep the two-column pairs in catalogue order and use only local scans.
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const person=$('person'),viewer=$('viewer'),stage=$('stage'),scan=$('scan'),sheet=$('sheet');
const pages=$('pages'),turn=pages.parentElement,box=$('highlight'),notice=$('notice');
const numbers=Array.from({length:8},(_,i)=>2081+2*i);
const valid=new Set(['meyen','contents',...Array.from({length:16},(_,i)=>String(2081+i))]);
const source='https://api-digital.ub.uni-koeln.de/iiif/image/retro_2488087-5_023764-';
const label=n=>n+'–'+(n+1);
for(const n of numbers)pages.add(new Option(label(n),String(n)));
for(const a of document.querySelectorAll('a[data-view]')){
 const id=a.dataset.view;
 a.href='#'+id;
 a.setAttribute('aria-haspopup','dialog');
 a.setAttribute('aria-controls',id==='meyen'?'person':'viewer');
 a.addEventListener('click',e=>{
  if(e.button||e.metaKey||e.altKey||e.shiftKey||e.ctrlKey)return;
  e.preventDefault();
  history.pushState({halle:true},'','#'+id);
  render();
 });
}
let ticket=0,current='',index=0,mode='width',loaded=false;
const bounds=()=>[Math.min(stage.clientWidth,stage.clientHeight*scan.naturalWidth/scan.naturalHeight),Math.max(2600,stage.clientWidth*2)];
function scale(width,focus=null){
 if(!loaded)return;
 const w=stage.clientWidth,h=stage.clientHeight;
 const x=focus?.[0]??(stage.scrollWidth>w?(stage.scrollLeft+w/2)/sheet.offsetWidth:.5);
 const y=focus?.[1]??(stage.scrollHeight>h?(stage.scrollTop+h/2)/sheet.offsetHeight:.5);
 const [low,high]=bounds();
 const target=Math.round(Math.max(low,Math.min(high,width)));
 sheet.style.width=target+'px';
 stage.scrollLeft=x*target-w/2;
 stage.scrollTop=y*sheet.offsetHeight-h/2;
 $('minus').disabled=target<=low+1;
 $('plus').disabled=target>=high-1;
 $('fit').textContent=target<=low+1?'适宽':'整页';
}
function defaultScale(){
 if(!loaded)return;
 if(mode==='catalogue')scale(Math.min(2220,stage.clientWidth/.47),[.286,.194]);
 else if(mode==='signature')scale(Math.min(2400,stage.clientWidth*2.4),[.858,.902]);
 else if(mode==='pause')scale(Math.min(2020,stage.clientWidth*2.3),[.68,.42]);
 else if(mode==='resume')scale(Math.min(1880,stage.clientWidth/.47),[.705,.725]);
 else if(mode==='page')scale(bounds()[0],[.5,0]);
 else if(mode==='width')scale(Math.min(stage.clientWidth,1280),[.5,0]);
 else scale(sheet.offsetWidth)
}
async function loadPage(id){
 const sequence=++ticket;
 const catalogue=id==='contents',sign=id==='2096';
 index=catalogue?-1:Math.floor((Number(id)-2081)/2);
 const col=numbers[index],file=catalogue?'contents':col;
 const canvas=catalogue?1:1044+index;
 $('sourceImage').href=source+String(canvas).padStart(8,'0')+'/full/full/0/default.jpg';
 $('scanLabel').textContent=catalogue?'目录 · 第 III–IV 栏':(index<4?'第 261 号':'第 262 号')+' · '+label(col)+' 栏'+(sign?' · 署名':'');
 turn.hidden=catalogue;
 $('resume').hidden=index<2||index>6||id==='2094';
 if(!catalogue)pages.value=String(col);
 $('prev').disabled=index<=0;
 $('next').disabled=index<0||index===7;
 loaded=false;
 mode=catalogue?'catalogue':sign?'signature':id==='2086'?'pause':id==='2094'?'resume':'width';
 box.hidden=true;sheet.hidden=true;notice.hidden=false;
 notice.textContent='载入影像…';
 scan.alt=catalogue?'1839 年卷目录，左栏框内为阿尔尼姆书评条目':'《哈勒年鉴》原刊第 '+label(col)+' 栏'+(sign?'，右下角署名 E. Meyen':'');
 scan.src='示例/halle-1839/'+file+'.jpg';
 try{await scan.decode()}catch{
  if(sequence===ticket)notice.textContent='这张影像未能载入。可打开上方的馆藏原图，或重新打开本页。';
  return;
 }
 if(sequence!==ticket)return;
 loaded=true;notice.hidden=true;sheet.hidden=false;
 box.className=({catalogue:'catalogue',signature:'signatureMark',pause:'pauseMark',resume:'resumeMark'})[mode]||'';
 box.hidden=!box.className;
 defaultScale();
}
function render(){
 const key=location.hash.slice(1),next=valid.has(key)?key:'';
 if(current===next)return;
 current=next;
 if(!next||next==='meyen'){
  ++ticket;loaded=false;
  if(viewer.open)viewer.close();
  if(next){
   if(!person.open)person.showModal();
   person.querySelector('img').loading='eager';
  }else if(person.open)person.close();
  return;
 }
 if(!viewer.open)viewer.showModal();
 loadPage(next);
}
function close(){
 if(history.state?.halle){history.back();return}
 history.replaceState(null,'',location.pathname+location.search);
 render()
}
for(const d of [viewer,person]){
 d.querySelector('[data-dismiss]').onclick=close;
 d.oncancel=e=>{e.preventDefault();close()};
 d.onclick=e=>{
  if(e.target!==d)return;
  const r=d.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
 }
}
function change(i){
 if(index<0||!numbers[i])return;
 history.replaceState(history.state,'','#'+numbers[i]);render()
}
pages.onchange=()=>change(pages.selectedIndex);
$('prev').onclick=()=>change(index-1);
$('next').onclick=()=>change(index+1);
$('resume').onclick=()=>{
 history.replaceState(history.state,'','#2094');render();stage.focus()
};
$('fit').onclick=()=>{mode=$('fit').textContent==='整页'?'page':'width';defaultScale()};
function zoom(k){mode='manual';scale(sheet.offsetWidth*k)}
$('minus').onclick=()=>zoom(.75);
$('plus').onclick=()=>zoom(4/3);
viewer.addEventListener('keydown',e=>{
 if(e.target===pages||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.key==='ArrowLeft')change(index-1);
 else if(e.key==='ArrowRight')change(index+1);
 else if(e.key==='+'||e.key==='=')zoom(4/3);
 else if(e.key==='-')zoom(.75);
 else return;
 e.preventDefault()
});
// Pointer dragging for desktop. Touch panning and pinch zoom use native browser controls.
let drag;
stage.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='mouse'||e.button||e.target!==scan)return;
 drag=[e.clientX+stage.scrollLeft,e.clientY+stage.scrollTop];stage.setPointerCapture(e.pointerId);stage.classList.add('grab')
});
stage.addEventListener('pointermove',e=>{
 if(drag&&stage.hasPointerCapture(e.pointerId)){stage.scrollLeft=drag[0]-e.clientX;stage.scrollTop=drag[1]-e.clientY}
});
stage.addEventListener('lostpointercapture',()=>{drag=null;stage.classList.remove('grab')});
window.addEventListener('resize',()=>{if(viewer.open)defaultScale()});
window.addEventListener('popstate',render);
window.addEventListener('hashchange',render);
render()
})();

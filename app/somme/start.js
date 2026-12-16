'use strict';
// Only handle control messages from the hosting workbench. Project text stays outside the map.
window.addEventListener('message', event=>{
 if(parent===window || event.source!==parent)return;
 if(event.data==='florian.somme.pause')stop();
 if(event.data==='florian.somme.resize')draw();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
window.onhashchange=loadPage;
loadPage();
new ResizeObserver(()=>{
 if(film||!$('canvas').clientWidth||!$('canvas').clientHeight)return;
 if(series&&!follow)fitSeries();
 draw();
}).observe($('canvas'));

// The private channel accepts only known row IDs, a clock, a headcount and a flag.
// No private passage, URL, project name, HTML or coordinates enter this document.
window.addEventListener('message',e=>{
 if(film||parent===window||e.source!==parent||e.data!=='florian.somme.review'||!e.ports[0]||reviewPort)return;
 const ids=D.flatMap(d=>d.ids);
 const rows=ids.map(id=>{
  const o=R[id],units=unq(o.features.map(f=>f.unit).filter(Boolean));
  const names=unq([...(o.place||'').split(/[、，；／]/),...o.features.flatMap(f=>f.names||[])].filter(Boolean));
  const alias=(o.loc||'').split(/[，,；;。·]/).map(v=>v.trim()).filter(v=>/^[a-zÀ-ž][a-zÀ-ž '\-]{3,40}$/i.test(v));
  return {id,d:o.d,t:o.t,source:o.source,url:o.url,loc:o.loc||'',text:o.text,units,names,alias,place:o.place||names.join('、'),count:HexBoard.originalCount(id)};
 });
 reviewPort=e.ports[0];
 reviewPort.onmessage=({data})=>{
  if(data?.go&&Object.hasOwn(which,data.go)){gotoRecord(data.go,true);return}
  if(!Array.isArray(data?.items)||data.items.length>ids.length)return;
  const next=new Map();
  for(const v of data.items){
   if(!v||!Object.hasOwn(which,v.id)||typeof v.id!=='string')return;
   if(typeof v.time!=='string'||v.time&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v.time))return;
   if(typeof v.people!=='string'||v.people&&!/^[1-9]\d{0,5}$/.test(v.people))return;
   next.set(v.id,{time:v.time,people:v.people,note:v.note===true});
  }
  if(!next.size&&!personal.size)return;
  stop();personal=next;update();
 };
 reviewPort.postMessage({rows});
 update();
});

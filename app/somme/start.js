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

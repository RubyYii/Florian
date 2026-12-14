(()=>{
const $=id=>document.getElementById('m3-'+id);
const show=(msg='',err=false)=>{ $('feedback').textContent=msg; $('feedback').classList.toggle('error',err);if(err)notify(msg,true); };
function guarded(f){return async e=>{try{await f(e)}catch(err){show('已停止。'+err.message,true)}}}
function setUpload(id,fn){$(id).onchange=guarded(async e=>{const files=Array.from(e.target.files);e.target.value='';if(files.length){await fn(files);window.changed?.()}})}

const NS='http://www.w3.org/2000/svg';
let positioned=false,generated=false;
let frame=0,timer=null,events,items,practice=true,customImage=false;
// Interpolate ONLY the bundled fictional exercise. A pair of citations is not a route.
let trail=[],motion=0;
function walkSample(){
 const from=events[frame],to=events[frame+1];
 if(!practice||!to||to.actor!==from.actor||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const dx=to.x-from.x,dy=to.y-from.y,len=Math.hypot(dx,dy);
 if(len<1){$('mapremark').textContent='两份记录指向同一地点，时间写法有分歧。队伍留在原处。';return}
 const start=performance.now(),layer=geo('g',{'aria-label':'虚构队列示意'},$('paths'));
 const glyphs=Array.from({length:42},()=>{
  const g=geo('g',{},layer);
  geo('ellipse',{rx:2.9,ry:1.4,cy:1,fill:'#1d322e50'},g);
  geo('path',{d:'M-1.6 -1 L-1.8 -5 L1.8 -5 L1.6 -1Z',fill:'#30473f',stroke:'#f5f2cd','stroke-width':.55},g);
  geo('circle',{cy:-6,r:1.6,fill:'#813d27'},g);return g
 });
 $('mapremark').textContent='虚构队列过场 · '+from.place+' → '+to.place+'。人物、路线和用时仅供动画练习。';
 function tick(now){
  const u=Math.max(0,Math.min(1,(now-start)/2350));
  trail=glyphs.map((g,i)=>{
   const v=Math.max(0,Math.min(1,(u-i*.006)/.75)),along=v*v*(3-2*v),across=((i%3)-1)*5+Math.sin(v*18+i*.3);
   const x=from.x+along*dx-(dy/len)*across,y=from.y+along*dy+(dx/len)*across,bob=Math.abs(Math.sin(v*55+i))*.85;
   g.setAttribute('transform','translate('+x+' '+(y-bob)+')');return [x,y,bob]
  });
  if(threeD)draw3D();if(u<1)motion=requestAnimationFrame(tick)
 }
 motion=requestAnimationFrame(tick)
}
function endWalk(){
 cancelAnimationFrame(motion);motion=0;
 $('paths').querySelector('g[aria-label]')?.remove();
 if(trail.length){trail=[];if(threeD)draw3D()}
}
function geo(t,attrs,parent){const s=document.createElementNS(NS,t);for(const [k,v] of Object.entries(attrs))s.setAttribute(k,v);parent.append(s);return s}
function validate(raw,evi){
 failIf(raw?.kind!=='events-v1'||evi?.kind!=='evidence-v1'||!Array.isArray(raw.events)||!Array.isArray(evi.items),'需要 events.json 和 evidence.json 各一份。');
 failIf(raw.events.length<1||raw.events.length>80||!evi.items.length||evi.items.length>320,'限 1 至 80 条事件及 1 至 320 页证据。');
 const byId=new Map();
 for(const r of evi.items){
  failIf(!r||!safe(r.id,50)||!Number.isInteger(r.pdf)||r.pdf<1||r.pdf>80||!new RegExp('^[a-zA-Z0-9_-]{1,32}#'+r.pdf+'$').test(r.id)||!safe(r.text)||![r.title,r.edition,r.category,r.printed].every(v=>safe(v,100))||!/^[0-9a-f]{64}$/.test(r.sha256)||byId.has(r.id),'来源编号重复或无效。');
  byId.set(r.id,r)
 }
 raw.events.forEach((r,i)=>{
  const at='第 '+(i+1)+' 条事件';
  failIf(!r||r.step!==i+1||![r.when,r.place,r.actor].every(v=>safe(v,60))||typeof r.uncertain!=='boolean',at+'的步号、名称或存疑字段有误。');
  failIf(!Number.isFinite(r.x)||r.x<0||r.x>800||!Number.isFinite(r.y)||r.y<0||r.y>380,at+'的坐标越界或不是数字。');
  failIf(!byId.has(r.id),at+'没有对应的来源页。');
  failIf(!safe(r.quote,1200)||r.quote.includes('〔拟补')||r.quote.includes('〔缺〕')||!byId.get(r.id).text.includes(r.quote),at+'的引句不在指定原文页中。')
 });
 return byId
}
function verifiedMap(){return !!texture&&!generated&&safe($('basis').value,550)&&$('verifyMap').checked}
function allowPoints(){return practice||verifiedMap()}
function plot(){
 $('mapgate').hidden=practice||generated;
 $('lines').disabled=!practice;if(!practice)$('lines').checked=false;
 paint2D();
 if(!events.length){emptyFrame();return}const now=events[frame],r=items.get(now.id);$('range').value=frame;
 $('status').textContent=(frame+1)+' / '+events.length;
 $('mapcaption').textContent=now.when+'　'+now.actor+'　'+now.place;
 $('mapquote').textContent=now.quote;$('locator').textContent=r.category==='资料卡'?r.title+' · 手录摘文 '+(r.sourceURL||''):ref(r);
 $('back').disabled=!frame;$('forward').disabled=frame===events.length-1;
 $('mapremark').textContent=(generated?'虚构生成地图。':'')+(now.uncertain?'存疑，勿作定论。':'')+($('lines').checked?'虚线仅连接同一对象的记录点，未证明实际路线。':'当前只标记录点。')+(practice?'':'图上标注由填表人解释，须人工核对。');
 $('dots').replaceChildren();$('paths').replaceChildren();
 if(!allowPoints()){$('mapremark').textContent='仅显示文字，未在当前底图核实位置。'+(now.uncertain?'本条存疑。':'');refreshScene();return}
 const last=new Map();
 events.slice(0,frame+1).forEach((e,i)=>{
  const old=last.get(e.actor);
  if(old&&$('lines').checked)geo('line',{x1:old.x,y1:old.y,x2:e.x,y2:e.y,stroke:'#813b23','stroke-dasharray':'9 7','stroke-width':3.4},$('paths'));
  last.set(e.actor,e)
 });
 for(const [actor,e] of last){
  const col=e.uncertain?'#a64321':'#145c50';
  const point=geo('g',{transform:'translate('+e.x+' '+e.y+')'},$('dots'));
  geo('circle',{r:e===now?16:12,fill:'#fffdf5',stroke:col,'stroke-width':3,'stroke-dasharray':e.uncertain?'6 3':'none'},point);
  geo('circle',{r:e===now?9:6,fill:col},point);
  const desc=actor.slice(0,8)+(actor.length>8?'…':'')+(e.uncertain?' ?':'');
  geo('text',{x:e.x<134?22:(e.x>650?-22:0),y:e.y>330?-26:39,fill:col,'text-anchor':e.x<134?'start':e.x>650?'end':'middle','paint-order':'stroke',stroke:'#fffdf8','stroke-width':5,'font-weight':700,'font-size':21},point).textContent=desc
 }
 refreshScene();
}
function stop(){clearInterval(timer);endWalk();$('halt').hidden=true;timer=null;$('play').textContent='播放'}
function jump(n){stop();frame=Math.max(0,Math.min(events.length-1,n));plot()}
function background(){
 $('terrain').setAttribute('visibility',practice&&!customImage?'visible':'hidden');
 $('basemap').setAttribute('visibility',customImage?'visible':'hidden');
 $('mapbadge').textContent=generated?'虚构生成底图':customImage?'自选底图　示意点位':practice?'虚构地形　非比例图':'示意坐标　非比例图';
}
function start(raw,evi,ex){
 const checked=validate(raw,evi);resetScene();
 items=checked;events=raw.events;practice=ex;customImage=false;
 $('basemap').removeAttribute('href');$('lines').checked=false;$('range').max=events.length-1;
 background();jump(0)
}
$('basis').oninput=()=>{$('verifyMap').checked=false;$('attest').checked=false;plot()};
$('verifyMap').onchange=()=>{if($('verifyMap').checked&&(!texture||!$('basis').value.trim())){$('verifyMap').checked=false;show('请先导入有依据的底图，并填写来源与定位依据。',true)}plot()};
rootEl('mapDesk').ontoggle=()=>{if(!rootEl('mapDesk').open)stop();else refreshScene()};
$('range').oninput=e=>jump(+e.target.value);$('lines').onchange=plot;
$('back').onclick=()=>jump(frame-1);$('forward').onclick=()=>jump(frame+1);
$('play').onclick=()=>{
 window.Crossings?.stop();
 if(timer){stop();return}
 if(events.length<2)return;
 if(frame===events.length-1)jump(0);
 $('halt').hidden=true;$('play').textContent='暂停';
 const advance=()=>{
  endWalk();
  if(frame+1>=events.length){stop();return}
  frame++;plot();
  if(events[frame].uncertain){
   stop();$('halt').hidden=false;$('halt').textContent='第 '+(frame+1)+' 步存疑，已暂停。请核对下方出处。';
   $('play').textContent=frame===events.length-1?'从头播放':'继续'
  }else if(frame===events.length-1)stop();else walkSample()
 };
 walkSample();timer=setInterval(advance,2400)
};
$('reset').onclick=()=>{if(!practice&&!confirm('恢复示例会替换当前地图及记录。已保存项目吗？'))return;resetScene();start({kind:'events-v1',events:D.events},D.evidence,true);show();$('xy').textContent='点图可读坐标'};
$('atlas').onclick=e=>{const v=$('atlas').createSVGPoint();v.x=e.clientX;v.y=e.clientY;const p=v.matrixTransform($('atlas').getScreenCTM().inverse());if(texture){const a=Math.min(800/texture.width,380/texture.height);if(Math.abs(p.x-400)>texture.width*a/2||Math.abs(p.y-190)>texture.height*a/2)return show('请在底图范围内选点。',true)}
 positioned=true;$('attest').checked=false;setPos(Math.round(p.x),Math.round(p.y));window.changed?.();$('xy').textContent='x = '+Math.round(p.x)+'，y = '+Math.round(p.y)};
$('template').onclick=()=>saveJSON({kind:'events-v1',events:D.events},'events.json');
setUpload('load',async files=>{
 stop();failIf(files.length!==2,'请一次选中事件和证据两份 JSON。');
 const pair=await Promise.all(files.map(jsonFile)),raw=pair.find(x=>x?.kind==='events-v1'),evi=pair.find(x=>x?.kind==='evidence-v1');
 failIf(!evi||!raw,'需要事件和证据各一份。');
 failIf(await seal(evi.items)!==evi.seal,'证据文件有变化。请从第二册重新导出。');
 start(raw,evi,false);$('xy').textContent='点图可读坐标';show('已载入 '+events.length+' 条标注。已切换为空白网格，可再选底图。仅核验引句逐字存在。')
});
// 地图状态只存在本次会话中。可导出为单独的 JSON 档案。
let threeD=false,alt=false,texture=null,heightmap=null,point=[386,175],houses=[],chosen=null;
const viewer=reliefViewer($('view'));
function setPos(x,y){
 point=[Math.max(0,Math.min(800,x)),Math.max(0,Math.min(380,y))];
 $('chosenPos').textContent='坐标 '+point.join('，');$('xy').textContent='x = '+point[0]+'，y = '+point[1];paint2D();refreshScene()
}
function setupButtons(){
 $('xy').textContent=threeD?'拖动旋转，回二维图选点':'点图读坐标　'+point.join('，');
 $('plane').setAttribute('aria-pressed',String(!threeD));$('space').setAttribute('aria-pressed',String(threeD));
 $('baseMode').setAttribute('aria-pressed',String(!alt));$('whatif').setAttribute('aria-pressed',String(alt));
 $('d3').hidden=!threeD;$('d2').hidden=threeD;$('changes').hidden=!alt
}
function clearPin(){
 positioned=false;$('attest').checked=false;$('chosenPos').textContent='请点击二维图定位';
}
function resetScene(){
 generated=false;clearPin();$('verifyMap').checked=false;$('basis').value='';for(const k of ['date','actor','place'])$(k).value='';$('unknown').checked=true;
 texture=null;heightmap=null;point=[386,175];chosen=null;$('refLabel').textContent='尚未选入原页';$('sentence').value='';$('provenance').value='';
 $('edit').open=false;$('layers').open=true;$('chosenPos').textContent='请点击二维图定位';
 alt=false;threeD=false;houses=[];$('rise').value=0;$('water').value=0;$('sky').value='无覆盖';setupButtons()
}
function newBase(im){
 generated=false;clearPin();$('verifyMap').checked=false;$('basis').value='';point=[400,190];
 if(practice){events=[];items=new Map();practice=false;frame=0;stop();$('lines').checked=false}
 texture=im;heightmap=null;houses=[];alt=false;threeD=false;$('sky').value='无覆盖';$('rise').value=0;$('water').value=0;$('provenance').value='';setupButtons()
}
function emptyFrame(){
 $('status').textContent='0 / 0';$('range').value=0;$('range').max=0;
 for(const btn of ['play','back','forward','range'])$(btn).disabled=true;
 $('mapcaption').textContent='尚无历史事件';$('mapquote').textContent='先在第二页找到一句原文，再点“用本页标点”。';$('locator').textContent='';$('mapremark').textContent='不会沿用虚构样本的点位。';$('paths').replaceChildren();$('dots').replaceChildren();refreshScene()
}
function paint2D(){
 for(const btn of ['play','range'])$(btn).disabled=events.length<2;
 $('range').max=Math.max(0,events.length-1);
 const overlay=$('overlays');overlay.replaceChildren();
 if(positioned)geo('circle',{cx:point[0],cy:point[1],r:9,stroke:'#b64d31',fill:'#fff9','stroke-width':3},overlay);
 if(alt){
  for(const [x,y] of houses)geo('path',{d:'M'+x+' '+y+'m-12 5v-13l12-9 12 9v13z',fill:'#96472c',stroke:'#fff','stroke-width':2},overlay);
  geo('circle',{cx:point[0],cy:point[1],r:24,fill:'none',stroke:'#af541e','stroke-dasharray':'5 3','stroke-width':3},overlay)
 }
}
function sceneData(){
 return {generated,img:texture,hm:heightmap,demo:practice,alt,rise:+$('rise').value,water:alt?+$('water').value:0,sky:$('sky').value,events:allowPoints()?events.slice(0,frame+1):[],lines:$('lines').checked,houses,pos:point,report:reportDelta}
}
function reportDelta(pct){
 const title=generated?'这是虚构生成的底图和相对高度，不能充当史料。':practice?'虚构地形与建筑。':heightmap?'高度图只表示相对起伏。':'无高度资料，初始地表为平面。';
 $('impact').textContent=title+(alt?('假设建筑 '+houses.length+' 栋。'+(threeD&&pct!=null?'着色只示意相对高低，不代表淹没面积。':'')+'天气仅改变画面，不推断事件结果。'+(!threeD?'切到 3D 看起伏、天气与低地着色。':'')):'当前按原始图层展示。地图、时间和文字需分别核实。')
}
function draw3D(){viewer.update({...sceneData(),trail:practice?trail:[]})}
function refreshScene(){
 setupButtons();$('riseRead').textContent=$('rise').value;$('waterRead').textContent=$('water').value;
 $('sceneTitle').textContent=alt?'假设演示，非历史结论':generated?'虚构生成地图':practice?'虚构练习':heightmap?'自选高度图':'无实测高程';
 reportDelta(null);if(threeD)draw3D()
}
$('space').onclick=()=>{threeD=true;refreshScene()};$('plane').onclick=()=>{threeD=false;refreshScene()};
$('home').onclick=()=>viewer.reset();$('plus').onclick=()=>viewer.mag(1.18);$('minus').onclick=()=>viewer.mag(.84);
$('baseMode').onclick=()=>{alt=false;plot()};$('whatif').onclick=()=>{alt=true;plot()};
for(const k of ['rise','water','sky'])$(k).oninput=refreshScene;
$('house').onclick=()=>{if(!positioned)return show('请先回到二维图选定建筑位置。',true);if(houses.length>=80)return show('最多添加 80 栋。',true);if(houses.length<80)houses.push(point.slice());plot()};
$('undoHouse').onclick=()=>{houses.pop();plot()};
$('clear').onclick=()=>{houses=[];$('rise').value=0;$('water').value=0;$('sky').value='无覆盖';plot()};
async function imageFrom(src){
 failIf(typeof src!=='string'||!/^data:image\/(png|jpeg|webp);base64,/.test(src)||src.length>11200000,'图片格式不支持或图片过大。');
 const im=new Image();im.src=src;await im.decode();
 failIf(im.naturalWidth*im.naturalHeight>26000000,'请把图片缩至 2600 万像素内。');return im
}
async function readPic(f){
 failIf(f.size>8*1024*1024,'每张图片不超过 8 MiB。');
 return imageFrom(await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(Error('图片读取失败。'));r.readAsDataURL(f)}))
}
setUpload('basequick',async ([f])=>{
 const im=await readPic(f);
 if((texture||heightmap||houses.length||(!practice&&events.length))&&!confirm('替换底图将清除本次高度、图层说明和假设。已录入的自有点位会保留，须手动重核。继续吗？'))return;
 stop();newBase(im);customImage=true;$('basemap').setAttribute('href',im.src);background();plot();show('已换底图。切到 3D 可旋转。')
});
setUpload('height',async ([f])=>{
 failIf(!texture,'先选择对应的地图图片，再选同一图幅的灰度高度图。');
 failIf(f.type!=='image/png','高度图请用灰度 PNG。');const im=await readPic(f);
 failIf(im.naturalWidth!==texture.naturalWidth||im.naturalHeight!==texture.naturalHeight,'高度图和底图的像素宽高必须相同，且图幅要一致。');
 checkHeight(im);heightmap=im;threeD=true;refreshScene();show('按亮度演示相对高度。越白越高，不代表米数。')
});
function checkHeight(im){
 const c=document.createElement('canvas');c.width=90;c.height=60;const g=c.getContext('2d');g.drawImage(im,0,0,90,60);
 const px=g.getImageData(0,0,90,60).data;
 for(let i=0;i<px.length;i+=4)failIf(Math.abs(px[i]-px[i+1])>3||Math.abs(px[i]-px[i+2])>3||px[i+3]<255,'请选不透明灰度图，普通彩色截图不能充当高程。');
}
window.pickEvidence=r=>{
 rootEl('mapDesk').open=true;
 if(practice){stop();resetScene();practice=false;events=[];items=new Map();frame=0;customImage=false;background();plot()}
 failIf(generated,'生成地图只作假设。请先载入有来源的底图，再标注史料。');
 clearPin();for(const k of ['date','actor','place'])$(k).value='';$('unknown').checked=true;
 chosen=clone(r);$('refLabel').textContent=r.category==='资料卡'?r.title+' · 手录摘文':ref(r);$('sentence').value=r.chosen||r.text.slice(0,1200);$('edit').open=true;
 threeD=false;refreshScene();show('在二维图点位置，再到下方补时间和地名。')
};
for(const k of ['date','actor','place','sentence'])$(k).addEventListener('input',()=>{$('attest').checked=false});
$('addEvent').onclick=guarded(()=>{
 failIf(!chosen,'先在第二页选一张原文页。');
 failIf(!positioned,'尚未定位。请在二维图上点击对应位置。');
 failIf(!verifiedMap(),'请先在地图上方填写图源和位置依据并确认。没有证据时请保留文字记录。');
 failIf(!$('attest').checked,'请核对时间、对象、地点和图上位置，再勾选确认。');
 const list=practice?[]:events.slice(),idx=practice?new Map():new Map(items);
 failIf(idx.has(chosen.id)&&(idx.get(chosen.id).sha256!==chosen.sha256||idx.get(chosen.id).text!==chosen.text),'同编号页的版本或文字不相符。');
 const r=clone(chosen);delete r.chosen;idx.set(r.id,r);
 list.push({step:list.length+1,when:$('date').value.trim(),place:$('place').value.trim(),actor:$('actor').value.trim(),x:point[0],y:point[1],uncertain:$('unknown').checked,id:r.id,quote:$('sentence').value.trim()});
 validate({kind:'events-v1',events:list},{kind:'evidence-v1',items:[...idx.values()]});
 if(practice){practice=false;houses=[];alt=false;setupButtons()}
 items=idx;events=list;clearPin();background();jump(events.length-1);show('已添加。引句与指定页相符，时间和点位还需人工核实。')
});
$('popEvent').onclick=()=>{if(practice){show('虚构示例保留原样，请先添加自己的记录。');return}events.pop();jump(events.length-1)};
function snapshot(){
 return clone({basis:$('basis').value,generated,demo:practice,events,items:[...items.values()],base:texture?.src||null,height:heightmap?.src||null,point,houses,notes:$('provenance').value,sky:$('sky').value,water:+$('water').value,rise:+$('rise').value,alt,threeD,frame,lines:$('lines').checked})
}
$('saveScene').onclick=guarded(async()=>{const data=snapshot();
 saveJSON({kind:'scene-v1',data,seal:await seal(data)},'地图档案.json')
});
setUpload('openScene',async ([f])=>{
 failIf(f.size>44*1024*1024,'档案过大。');
 const a=JSON.parse(await f.text()),d=a?.data;failIf(a?.kind!=='scene-v1'||!d||await seal(d)!==a.seal,'档案格式或校验值有误。');
 const apply=await prepare(d);if(!confirm('用已保存的地图档案替换当前场景？'))return;apply()
});
async function prepare(d){
 failIf(!d||d.basis!=null&&(typeof d.basis!=='string'||d.basis.length>550)||!['无覆盖','薄雾','降雨','降雪'].includes(d.sky)||typeof d.notes!=='string'||d.notes.length>4000||!Number.isFinite(d.rise)||d.rise< -45||d.rise>75||!Number.isFinite(d.water)||d.water<0||d.water>80||!Array.isArray(d.items)||d.items.length>320||![d.alt,d.threeD,d.lines,d.demo].every(x=>typeof x==='boolean'),'图层字段有误。');
 const pointOk=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=0&&p[0]<=800&&p[1]>=0&&p[1]<=380;
 failIf(!pointOk(d.point)||!Array.isArray(d.houses)||d.houses.length>80||!d.houses.every(pointOk)||!Array.isArray(d.events)||!Number.isInteger(d.frame)||d.frame<0||d.frame>=Math.max(1,d.events.length),'坐标或档案步数不正确。');
 const idx=d.events.length?validate({kind:'events-v1',events:d.events},{kind:'evidence-v1',items:d.items}):new Map();
 const t=d.base?await imageFrom(d.base):null,h=d.height?await imageFrom(d.height):null;
 failIf(h&&(!t||h.width!==t.width||h.height!==t.height),'高度图与底图不匹配。');
 if(h)checkHeight(h);
 failIf(d.demo&&(!!t||JSON.stringify(d.events)!==JSON.stringify(D.events))||d.generated&&!t,'底图标记错误。');
 return ()=>{stop();resetScene();generated=!!d.generated;items=idx;events=d.events;frame=d.frame;practice=!!d.demo;texture=t;heightmap=h;customImage=!!t;
 if(t)$('basemap').setAttribute('href',t.src);else $('basemap').removeAttribute('href');
 $('basis').value=d.basis||'';$('verifyMap').checked=false;$('provenance').value=d.notes;point=d.point;houses=d.houses;alt=!!d.alt;threeD=!!d.threeD;$('sky').value=d.sky;$('rise').value=d.rise;$('water').value=d.water;$('lines').checked=d.lines;background();plot();show('已恢复档案，请核对图层来源。')}
}
window.Atlas={
 hasMap:()=>!!texture&&!generated,
 snapshot(){const d=snapshot();d.deskOpen=rootEl('mapDesk').open;d.pending=chosen?{chosen,when:$('date').value,actor:$('actor').value,place:$('place').value,quote:$('sentence').value,uncertain:$('unknown').checked}:null;return d},
 async prepare(d){
  const apply=await prepare(d),r=d.pending;
  if(r)failIf(!r.chosen||!safe(r.chosen.text)||!safe(r.chosen.id,50)||![r.when,r.actor,r.place,r.quote].every(t=>typeof t==='string'&&t.length<=1200),'未完成的标注有误。');
  return ()=>{apply();rootEl('mapDesk').open=!!d.deskOpen;if(r){chosen=r.chosen;$('refLabel').textContent=ref(chosen);$('sentence').value=r.quote;$('date').value=r.when;$('actor').value=r.actor;$('place').value=r.place;$('unknown').checked=!!r.uncertain;$('edit').open=true;clearPin()}}
 },
 async generate(base,height,notes){
  const [a,b]=await Promise.all([imageFrom(base),imageFrom(height)]);
  if((!practice||houses.length)&&!confirm('新地图会替换当前场景，包括之前的标注和假设。请先保存需要的项目。继续吗？'))return false;
  stop();resetScene();practice=true;newBase(a);generated=true;customImage=true;heightmap=b;
  $('basemap').setAttribute('href',a.src);$('provenance').value=notes;threeD=true;background();plot();changed();return true
 }
};
$('exportPng').onclick=()=>{threeD=true;refreshScene();viewer.render(sceneData());$('view').toBlob(b=>{if(b)save(b,'地形示意.png','image/png')})};

start({kind:'events-v1',events:D.events},D.evidence,true);window.stopMap=stop;window.repaintTerrain=()=>{if(threeD)draw3D()};
})();

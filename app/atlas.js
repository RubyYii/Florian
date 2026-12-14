(()=>{
const $=id=>document.getElementById('m3-'+id);
const show=(msg='',err=false)=>{ $('feedback').textContent=msg; $('feedback').classList.toggle('error',err); };
function guarded(f){return async e=>{try{await f(e)}catch(err){show('已停止。'+err.message,true)}}}
function setUpload(id,fn){$(id).onchange=guarded(async e=>{const files=Array.from(e.target.files);e.target.value='';if(files.length)await fn(files)})}

const NS='http://www.w3.org/2000/svg';
let frame=0,timer=null,events,items,practice=true,customImage=false;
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
  failIf(!safe(r.quote,1200)||!byId.get(r.id).text.includes(r.quote),at+'的引句不在指定原文页中。')
 });
 return byId
}
function plot(){paint2D();
 if(!events.length){emptyFrame();return}const now=events[frame],r=items.get(now.id);$('range').value=frame;
 $('status').textContent=(frame+1)+' / '+events.length;
 $('mapcaption').textContent=now.when+'　'+now.actor+'　'+now.place;
 $('mapquote').textContent=now.quote;$('locator').textContent=ref(r);
 $('back').disabled=!frame;$('forward').disabled=frame===events.length-1;
 $('mapremark').textContent=(now.uncertain?'存疑，勿作定论。':'')+($('lines').checked?'虚线仅连接同一对象的记录点，未证明实际路线。':'当前只标记录点。')+(practice?'':'图上标注由填表人解释，须人工核对。');
 $('dots').replaceChildren();$('paths').replaceChildren();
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
function stop(){clearInterval(timer);timer=null;$('play').textContent='播放'}
function jump(n){stop();frame=Math.min(events.length-1,Math.max(0,n));plot()}
function background(){
 $('terrain').setAttribute('visibility',practice&&!customImage?'visible':'hidden');
 $('basemap').setAttribute('visibility',customImage?'visible':'hidden');
 $('mapbadge').textContent=customImage?'自选底图　示意点位':practice?'虚构地形　非比例图':'示意坐标　非比例图';
}
function start(raw,evi,ex){
 const checked=validate(raw,evi);resetScene();
 items=checked;events=raw.events;practice=ex;customImage=false;
 $('basemap').removeAttribute('href');$('lines').checked=false;$('range').max=events.length-1;
 background();jump(0)
}
$('range').oninput=e=>jump(+e.target.value);$('lines').onchange=plot;
$('back').onclick=()=>jump(frame-1);$('forward').onclick=()=>jump(frame+1);
$('play').onclick=()=>{
 if(timer){stop();return}
 if(frame===events.length-1)jump(0);
 if(events.length===1)return;
 $('play').textContent='暂停';
 timer=setInterval(()=>{if(frame+1<events.length){frame++;plot()}if(frame===events.length-1)stop()},2500)
};
$('reset').onclick=()=>{resetScene();start({kind:'events-v1',events:D.events},D.evidence,true);show();$('xy').textContent='点图可读坐标'};
$('atlas').onclick=e=>{const v=$('atlas').createSVGPoint();v.x=e.clientX;v.y=e.clientY;const p=v.matrixTransform($('atlas').getScreenCTM().inverse());setPos(Math.round(p.x),Math.round(p.y));$('xy').textContent='x = '+Math.round(p.x)+'，y = '+Math.round(p.y)};
$('template').onclick=()=>saveJSON({kind:'events-v1',events:D.events},'events.json');
setUpload('load',async files=>{
 stop();failIf(files.length!==2,'请一次选中事件和证据两份 JSON。');
 const pair=await Promise.all(files.map(jsonFile)),raw=pair.find(x=>x?.kind==='events-v1'),evi=pair.find(x=>x?.kind==='evidence-v1');
 failIf(!evi||!raw,'需要事件和证据各一份。');
 failIf(await seal(evi.items)!==evi.seal,'证据文件有变化。请从第二册重新导出。');
 start(raw,evi,false);$('xy').textContent='点图可读坐标';show('已载入 '+events.length+' 条标注。已切换为空白网格，可再选底图。仅核验引句逐字存在。')
});
setUpload('image',async files=>{
 const f=files[0];failIf(!['image/png','image/jpeg'].includes(f.type)||f.size>8*1024*1024,'请选择不超过 8 MiB 的 PNG 或 JPEG。');
 const src=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=()=>no(Error('图片读取失败。'));reader.readAsDataURL(f)});
 const im=new Image();im.src=src;await im.decode();newBase(im,src);customImage=true;$('basemap').setAttribute('href',src);background();plot();show('已载入自选底图。请核对点位。普通图片不含高程。')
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
function resetScene(){
 texture=null;heightmap=null;point=[386,175];chosen=null;$('refLabel').textContent='尚未选入原页';$('sentence').value='';$('provenance').value='';
 $('edit').open=false;$('layers').open=false;$('chosenPos').textContent='请点击二维图定位';
 alt=false;threeD=false;houses=[];$('rise').value=0;$('water').value=0;$('sky').value='无覆盖';setupButtons()
}
function newBase(im){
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
 if(alt){
  for(const [x,y] of houses)geo('path',{d:'M'+x+' '+y+'m-12 5v-13l12-9 12 9v13z',fill:'#96472c',stroke:'#fff','stroke-width':2},overlay);
  geo('circle',{cx:point[0],cy:point[1],r:24,fill:'none',stroke:'#af541e','stroke-dasharray':'5 3','stroke-width':3},overlay)
 }
}
function sceneData(){
 return {img:texture,hm:heightmap,demo:practice,alt,rise:+$('rise').value,water:alt?+$('water').value:0,sky:$('sky').value,events:events.slice(0,frame+1),lines:$('lines').checked,houses,pos:point,report:reportDelta}
}
function reportDelta(pct){
 const title=practice?'虚构地形与建筑。':heightmap?'高度图只表示相对起伏。':'无高度资料，初始地表为平面。';
 $('impact').textContent=title+(alt?('假设建筑 '+houses.length+' 栋。'+(threeD&&pct!=null?'有 '+pct+'% 的图内采样点低于或等于所选阈值，不等于淹没面积。':'')+'天气仅改变画面，不推断事件结果。'+(!threeD?'切到 3D 看起伏、天气与低地着色。':'')):'当前按原始图层展示。地图、时间和文字需分别核实。')
}
function draw3D(){viewer.update(sceneData())}
function refreshScene(){
 setupButtons();$('riseRead').textContent=$('rise').value;$('waterRead').textContent=$('water').value;
 $('sceneTitle').textContent=alt?'假设演示，非历史结论':practice?'虚构练习':heightmap?'自选高度图':'无实测高程';
 reportDelta(null);if(threeD)draw3D()
}
$('space').onclick=()=>{threeD=true;refreshScene()};$('plane').onclick=()=>{threeD=false;refreshScene()};
$('home').onclick=()=>viewer.reset();$('plus').onclick=()=>viewer.mag(1.18);$('minus').onclick=()=>viewer.mag(.84);
$('baseMode').onclick=()=>{alt=false;plot()};$('whatif').onclick=()=>{alt=true;plot()};
for(const k of ['rise','water','sky'])$(k).oninput=refreshScene;
$('house').onclick=()=>{if(houses.length<80)houses.push(point.slice());plot()};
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
 const c=document.createElement('canvas');c.width=90;c.height=60;const g=c.getContext('2d');g.drawImage(im,0,0,90,60);
 const px=g.getImageData(0,0,90,60).data;
 for(let i=0;i<px.length;i+=4)failIf(Math.abs(px[i]-px[i+1])>3||Math.abs(px[i]-px[i+2])>3||px[i+3]<255,'请选不透明灰度图，普通彩色截图不能充当高程。');
 heightmap=im;threeD=true;refreshScene();show('按亮度演示相对高度。越白越高，不代表米数。')
});
window.pickEvidence=r=>{
 chosen=clone(r);$('refLabel').textContent=ref(r);$('sentence').value=r.chosen||r.text.slice(0,1200);$('edit').open=true;
 threeD=false;refreshScene();show('在二维图点位置，再到下方补时间和地名。')
};
$('addEvent').onclick=guarded(()=>{
 failIf(!chosen,'先在第二页选一张原文页。');
 const list=practice?[]:events.slice(),idx=practice?new Map():new Map(items);
 failIf(idx.has(chosen.id)&&(idx.get(chosen.id).sha256!==chosen.sha256||idx.get(chosen.id).text!==chosen.text),'同编号页的版本或文字不相符。');
 const r=clone(chosen);delete r.chosen;idx.set(r.id,r);
 list.push({step:list.length+1,when:$('date').value.trim(),place:$('place').value.trim(),actor:$('actor').value.trim(),x:point[0],y:point[1],uncertain:$('unknown').checked,id:r.id,quote:$('sentence').value.trim()});
 validate({kind:'events-v1',events:list},{kind:'evidence-v1',items:[...idx.values()]});
 if(practice){practice=false;houses=[];alt=false;setupButtons()}
 items=idx;events=list;background();jump(events.length-1);show('已添加。引句与指定页相符，时间和点位还需人工核实。')
});
$('popEvent').onclick=()=>{if(practice){show('虚构示例保留原样，请先添加自己的记录。');return}events.pop();jump(events.length-1)};
$('saveScene').onclick=guarded(async()=>{
 const data={demo:practice,events,items:[...items.values()],base:texture?.src||null,height:heightmap?.src||null,point,houses,notes:$('provenance').value,sky:$('sky').value,water:+$('water').value,rise:+$('rise').value,alt,threeD,frame,lines:$('lines').checked};
 saveJSON({kind:'scene-v1',data,seal:await seal(data)},'地图档案.json')
});
setUpload('openScene',async ([f])=>{
 failIf(f.size>44*1024*1024,'档案过大。');
 const a=JSON.parse(await f.text()),d=a?.data;failIf(a?.kind!=='scene-v1'||!d||await seal(d)!==a.seal,'档案格式或校验值有误。');
 const pointOk=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=0&&p[0]<=800&&p[1]>=0&&p[1]<=380;
 failIf(!pointOk(d.point)||!Array.isArray(d.houses)||d.houses.length>80||!d.houses.every(pointOk)||!Array.isArray(d.events)||!Number.isInteger(d.frame)||d.frame<0||d.frame>=Math.max(1,d.events.length),'坐标或档案步数不正确。');
 const idx=d.events.length?validate({kind:'events-v1',events:d.events},{kind:'evidence-v1',items:d.items}):new Map();
 const t=d.base?await imageFrom(d.base):null,h=d.height?await imageFrom(d.height):null;
 failIf(h&&(!t||h.width!==t.width||h.height!==t.height),'高度图与底图不匹配。');
 if(!confirm('用已保存的地图档案替换当前场景？'))return;
 stop();resetScene();items=idx;events=d.events;frame=d.frame;practice=!!d.demo;texture=t;heightmap=h;customImage=!!t;
 if(t)$('basemap').setAttribute('href',t.src);else $('basemap').removeAttribute('href');
 $('provenance').value=d.notes;point=d.point;houses=d.houses;alt=!!d.alt;threeD=!!d.threeD;$('sky').value=d.sky;$('rise').value=d.rise;$('water').value=d.water;$('lines').checked=d.lines;background();setPos(...point);plot();show('已恢复档案，请核对图层来源。')
});
$('exportPng').onclick=()=>{threeD=true;refreshScene();viewer.render(sceneData());$('view').toBlob(b=>{if(b)save(b,'地形示意.png','image/png')})};

start({kind:'events-v1',events:D.events},D.evidence,true);window.stopMap=stop;window.repaintTerrain=()=>{if(threeD)draw3D()};
})();
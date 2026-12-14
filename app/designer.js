// 仅生成虚构场景。相同参数、相同种子产生相同地表。深色代表低地。
(()=>{
 const $=rootEl,places=['无','北','南','西','东','中部','西北','东北','西南','东南'];
 const schema={mountain:places,river:['无','南北向','东西向'],forest:places,village:places,count:[0,1,2,3,4,5,6,7,8],relief:['低丘','山岭','高山']};
 const names={mountain:'山地',river:'河流',forest:'林地',village:'村庄位置',count:'村庄数量',relief:'相对起伏',seed:'地形种子'};
 const base=$('mapPreview'),height=el('canvas'),W=base.width,H=base.height;
 height.width=W;height.height=H;
 for(const [k,t] of Object.entries(names)){
  const l=el('label',t),v=el(k==='seed'?'input':'select');v.id='cfg-'+k;
  if(k==='seed'){v.type='number';v.min='1';v.max='999999';v.value='1839'}
  else schema[k].forEach(a=>opt(v,a,a));
  v.onchange=()=>{draw();$('parseNote').textContent='已按当前参数重绘。地形种子相同可复现同一幅图。'};l.append(v);$('params').append(l)
 }
 function get(){
  const config={};for(const k of Object.keys(names))config[k]=$('cfg-'+k).value;
  config.count=+config.count;config.seed=Math.max(1,Math.min(999999,Math.trunc(+config.seed)||1));$('cfg-seed').value=config.seed;
  return config
 }
 function set(p){
  for(const [k,a] of Object.entries(schema))failIf(!a.includes(p[k]),'无法辨认的地图参数，请手动设置。');
  for(const k of Object.keys(schema))$('cfg-'+k).value=String(p[k]);draw()
 }
 function parse(){
  const text=$('description').value.trim(),p={mountain:'无',forest:'无',river:'无',village:'无',count:0,relief:'山岭'},miss=[];
  for(const line of text.split(/[，、。；,;！\n]/).map(s=>s.trim()).filter(Boolean)){
   const dir=line.match(/西北|西南|东北|东南|北|南|西|东|中部|中央/),d=dir?dir[0].replace('中央','中部'):'中部',no=/无|没有|不要|不设/.test(line);
   let read=false;
   if(/山|丘|岭/.test(line)){p.mountain=no?'无':d;p.relief=/高山|雪山|峻/.test(line)?'高山':/丘/.test(line)?'低丘':'山岭';read=true}
   if(/河|溪|江/.test(line)){p.river=no?'无':/西.*东|东.*西|横/.test(line)?'东西向':'南北向';read=true}
   if(/林|树/.test(line)){p.forest=no?'无':d;read=true}
   if(/村|镇|聚落/.test(line)){
    const n=line.match(/([一二两三四五六七八1-8])\s*(?:座|个|处|片)?(?:小|古)?(?:村|镇|聚落)/);
    p.village=no?'无':d;p.count=no?0:n?Number(n[1])||'零一二三四五六七八'.indexOf(n[1].replace('两','二')):1;read=true
   }
   if(!read&&!/平原|平地/.test(line))miss.push(line)
  }
  set(p);$('parseNote').textContent='本机按关键词提取，每种地物限一个区域。未指定的地面为平原。请核对参数，河流只表示走向。'+(miss.length?'未处理的描述有“'+miss.join('”，“')+'”。':'')
 }
 const centers={'北':[.5,.14],'南':[.5,.86],'西':[.17,.5],'东':[.83,.5],'中部':[.5,.5],'西北':[.17,.18],'东北':[.83,.18],'西南':[.17,.82],'东南':[.83,.82]};
 function draw(){
  const cfg=get(),g=base.getContext('2d'),m=height.getContext('2d'),hm=m.createImageData(W,H),pic=g.createImageData(W,H);
  let state=cfg.seed;const rand=()=>((state=Math.imul(state,1664525)+1013904223)>>>0)/4294967296;
  const center=centers[cfg.mountain],forest=centers[cfg.forest],village=centers[cfg.village],vertical=cfg.river==='南北向',river=cfg.river!=='无',phase=rand()*6.28;
  const wind=t=>.5+.071*Math.sin(t*7+phase)+.032*Math.sin(t*15+phase*2)+.015*Math.sin(37*t+phase);
  const distance=(x,y)=>river?Math.abs((vertical?x/W:y/H)-wind(vertical?y/H:x/W))*(vertical?W:H):999;
  const hills=[];
  if(center)for(let i=0;i<20;i++)hills.push([center[0]+(rand()-.5)*(/北|南/.test(cfg.mountain)?.7:.3),center[1]+(rand()-.5)*(/北|南/.test(cfg.mountain)?.25:.73),.033+.081*rand(),.45+rand()*.53]);
  const z=new Float32Array(W*H),strength={'低丘':65,'山岭':148,'高山':223}[cfg.relief];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const j=x+W*y;let peak=0;
   for(const [cx,cy,r,k] of hills){
    const d=((x/W-cx)**2+((y/H-cy)*.62)**2)/(r*r);
    if(d<6)peak=Math.max(peak,k*Math.exp(-d))
   }
   const noise=Math.sin(x*.025+y*.017+phase)*Math.cos(y*.054+phase)+Math.sin(x*.082-y*.045)*.3;
   z[j]=Math.min(255,(23+peak*strength*(1+.125*noise)+noise*4)*Math.min(1,Math.max(0,(distance(x,y)-6)/45)));
  }
  const mix=(a,b,t)=>a+(b-a)*t;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const j=x+W*y,h=z[j],i=j*4,f=Math.min(1,h/175),water=distance(x,y)<6;
   const light=(h-(z[j-1]||h))*.8+(h-(z[j-W]||h))*.7;
   const contour=~~(h/23)!==~~((z[j-W]||h)/23)||~~(h/23)!==~~((z[j-1]||h)/23);
   const shadow=Math.min(35,Math.max(-40,light*4))+rand()*7-(contour&&h>35?31:0);
   const woods=forest&&((x/W-forest[0])**2+((y/H-forest[1])*.6)**2)<.035*(1+.14*Math.cos(x*.066)+.1*Math.sin(y*.1));
   const c=water?[83,149,170]:h>201?[229,224,209]:woods?[117,154,109]:[mix(225,133,f),mix(221,149,f),mix(174,117,f)];
   for(let k=0;k<3;k++){hm.data[i+k]=h;pic.data[i+k]=c[k]+shadow}hm.data[i+3]=pic.data[i+3]=255
  }
  g.putImageData(pic,0,0);m.putImageData(hm,0,0);
  if(forest)for(let k=0;k<410;k++){
   const x=(forest[0]+rand()*.32-.16)*W,y=(forest[1]+rand()*.45-.225)*H;
   if(distance(x,y)<14)continue;
   g.strokeStyle='#365c49a1';g.lineWidth=1.4;g.beginPath();g.moveTo(x-3,y+3);g.lineTo(x,y-5);g.lineTo(x+3,y+3);g.stroke()
  }
  const used=[];
  if(village)for(let j=0;j<cfg.count;j++){
   for(let tries=0;tries<120;tries++){
    const x=(village[0]+rand()*.32-.16)*W,y=(village[1]+rand()*.41-.205)*H;
    if(x<45||y<35||x>W-45||y>H-35||distance(x,y)<22||used.some(([a,b])=>Math.hypot(a-x,b-y)<53))continue;
    used.push([x,y]);g.fillStyle='#fff7d6';g.strokeStyle='#733b28';g.lineWidth=3;g.beginPath();g.arc(x,y,9,0,Math.PI*2);g.fill();g.stroke();g.fillStyle='#8f4028';g.fillRect(x-4,y-4,8,8);break
   }
  }
  g.fillStyle='#193d35df';g.fillRect(15,H-47,224,32);g.font='17px sans-serif';g.fillStyle='#fff';g.fillText('虚构地图   /   种子 '+cfg.seed,26,H-24);
 }
 $('modelMap').onclick=()=>askModel('map',{description:$('description').value,allowed:schema},result=>{set(result);$('parseNote').textContent='已按模型参数重绘。请核对预览，这幅图没有历史依据。'});
 $('parseMap').onclick=parse;$('newSeed').onclick=()=>{$('cfg-seed').value=Math.floor(Math.random()*999998)+1;draw()};
 for(const [id,c,n] of [['basePng',base,'底图'],['heightPng',height,'相对高度']])$(id).onclick=()=>c.toBlob(b=>save(b,'虚构'+n+'-'+get().seed+'.png','image/png'));
 $('applyMap').onclick=async()=>{
  try{const p=get(),note='虚构示意图。不可当作历史证据。'+Object.keys(p).map(k=>names[k]+' '+p[k]).join('，')+'。';
   if(await Atlas.generate(base.toDataURL(),height.toDataURL(),note)){$('designer').open=false;$('m3-d3').scrollIntoView({block:'center'})}
  }catch(e){notify(e.message,true)}
 };
 $('designer').addEventListener('toggle',()=>{if($('designer').open&&!$('designer').dataset.on){parse();$('designer').dataset.on='1'}})
})();

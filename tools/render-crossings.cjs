// Developers: node tools/render-crossings.cjs <new-output-folder> [--segments]
// Requires Playwright, local Chrome and ffmpeg (or set FFMPEG). Uses only the offline public example.
const path=require('node:path'),fs=require('node:fs'),{chromium}=require('playwright'),{pathToFileURL}=require('url'),{spawn}=require('child_process'),{once}=require('events');
const dir=path.resolve(__dirname,'..'),ff=process.env.FFMPEG||'ffmpeg',segments=process.argv.includes('--segments');
if(!process.argv[2]||process.argv[2].startsWith('--'))throw Error('Choose a new output folder.');
const output=path.resolve(process.argv[2]);fs.mkdirSync(output);
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});let enc;
 try{
 const p=await b.newPage({offline:true,viewport:{width:1340,height:1060}});
 p.on('pageerror',e=>console.error(e.message));await p.goto(pathToFileURL(path.join(dir,'打开工坊.html')).href+'#3');
 await p.waitForSelector('#csTerrain[data-engine=three]',{timeout:6000});
 await p.evaluate(segments=>{
 const $=id=>document.getElementById(id);
 $('csView').style.height=segments?'410px':'355px';$('csView').style.width=segments?'1280px':'840px';
 },segments);
 await p.waitForTimeout(420);
 await p.evaluate(segments=>{
 const $=id=>document.getElementById(id);
 const out=document.createElement('canvas');out.width=1280;out.height=720;
 const ctx=out.getContext('2d',{alpha:false}),serif='"Noto Serif SC","SimSun",serif',sans='"Microsoft YaHei",sans-serif';
 const green='#144e44',ink='#1b3933',cream='#f9f7ee',rust='#963d29',muted='#48635b';
 const plate=(x,y,w,h,c,r=0)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=c;ctx.fill()};
 const txt=(str,x,y,sz=20,c=ink,bold=false,align='left',font=sans)=>{ctx.font=(bold?'bold ':'')+sz+'px '+font;ctx.textAlign=align;ctx.fillStyle=c;ctx.fillText(str,x,y)};
 const line=(str,x,y,size,w,col)=>{let s='';ctx.font=size+'px '+sans;for(let ch of str){if(ctx.measureText(s+ch).width>w){txt(s,x,y,size,col);y+=size+10;s=''}s+=ch}txt(s,x,y,size,col);return y};
 const {stages}=CrossingRecords;
 const notes=[
  ['从土城与猿猴场西渡。年表把猿猴场注明为今天的元厚。','纪念馆报道把时间写作前一晚至次日凌晨，可能与年表所记同属一个跨夜过程。','参阅《中国民族报》纪念馆报道'],
  ['队伍东渡。图上用古蔺县的太平和二郎两处聚落作参照。','年表写 18 至 21 日。陵园碑记只写 18、19 日。尚不能断定记录范围相同。','参阅四渡赤水红军烈士陵园碑记'],
  ['从茅台附近西渡。地方资料提到了上、中、下三个渡口。','图上只有茅台这一处聚落标记。当年各渡口的确切坐标仍待查证。','参阅文化和旅游部网站茅台渡口介绍'],
  ['年表记载再次东渡，沿用“等地”的说法，没有列尽所有地点。','另有记载提到九溪口。不同材料出现林滩、淋滩两种写法，暂未作同地处理。','参阅《人民周刊》与陵园碑记']
 ];
 // Offscreen controlled clock for smooth deterministic camera keyframes.
 let now=0,jobs=new Map(),id=0;
 performance.now=()=>now;
 window.requestAnimationFrame=fn=>{jobs.set(++id,fn);return id};
 window.cancelAnimationFrame=i=>jobs.delete(i);
 const march=out.ownerDocument.createElement('canvas'),people=crossingIllustration(march);
 let last=-1;
 window.frameAt=(ix,t)=>{
  now=(ix+t)*10000;
  if(ix!==last){$('csSteps').children[ix].click();last=ix}
  const todos=[...jobs.values()];jobs.clear();for(const fn of todos)fn(now);
  const s=stages[ix],v=s.versions[0],dir=s.dir==='西'?-1:1;
  plate(0,0,1280,720,cream);
  if(segments){
   ctx.drawImage($('csTerrain'),0,0,1280,410);
   for(const el of $('csPins').children){
    if(el.hidden)continue;
    const x=parseFloat(el.style.left),y=parseFloat(el.style.top),sel=el.dataset.on==='true';
    const w=el.textContent.length===3?66:51;plate(x-w/2,y-14,w,28,sel?rust:'#fffdf1eb',4);
    txt(el.textContent,x,y+6,17,sel?'white':ink,true,'center')
   }
   plate(15,15,376,36,'#fffdf3ed',4);txt('现代地形 · 高度 ×3　聚落仅作今地参照',29,40,18,green,true);
   plate(1202,15,62,36,'#fffdf3ed',4);txt('↑ 北',1233,40,19,green,true,'center');
   plate(15,372,594,27,'#fffdf3eb',4);
   txt('Mapzen / USGS    ·    Source: EC JRC/Google    ·    GeoNames CC BY 4.0',26,391,15,ink);
   people(t,dir);
   ctx.drawImage(march,0,414,1280,256);
   plate(12,426,374,34,'#144e44ef',4);
   txt((dir===1?'向东 →':'← 向西')+'　人数、队形与通道仅为示意',25,449,18,'white',true);
   plate(0,620,1280,100,'#14332f');
   return out.toDataURL('image/jpeg',.93).split(',')[1]
  }
  txt('四渡赤水',24,53,37,green,true,'left',serif);txt('1935  /  历史地理对读',211,49,18,muted);
  for(let j=0;j<4;j++){
   const x=513+j*188;
   plate(x,16,179,52,j===ix?green:'#e5ebe2',6);
   txt(stages[j].name,x+16,49,21,j===ix?'#fffced':ink,true);
   txt(stages[j].dir==='西'?'← 西渡':'东渡 →',x+157,48,17,j===ix?'#fff4c8':muted,false,'right');
   if(j===ix)plate(x,65,t*179,3,'#e6ad64')
  }
  ctx.save();ctx.translate(22,83);ctx.beginPath();ctx.roundRect(0,0,840,355,7);ctx.clip();
  ctx.drawImage($('csTerrain'),0,0,840,355);
  for(const el of $('csPins').children){
   if(el.hidden)continue;const x=parseFloat(el.style.left),y=parseFloat(el.style.top),sel=el.dataset.on==='true';
   const w=el.textContent.length===3?66:51;plate(x-w/2,y-13,w,26,sel?rust:'#fffdf1eb',4);
   txt(el.textContent,x,y+5.8,16,sel?'white':ink,true,'center')
  }
  plate(10,10,242,30,'#fffdf3ea',4);txt('现代地形 · 高度夸张 3 倍',20,31,17,green,true);
  plate(779,10,51,30,'#fffdf3ea',4);txt('↑ 北',804,31,17,green,true,'center');
  plate(10,309,250,34,'#fffdf3ef',4);txt('地名标记为今地，非渡口坐标',19,332,16,ink);
  ctx.restore();
  const ox=882;
  txt('1935 年  '+v.date,ox,109,20,rust,true);
  txt(s.brief,ox,156,30,ink,true,'left',serif);
  line(notes[ix][0],ox,194,19,363,ink);
  plate(ox,252,367,128,'#efe5d2',6);
  txt('对照记载',ox+14,279,18,rust,true);
  line(notes[ix][1],ox+14,308,17,340,'#4e3d2e');
  txt('主表《中国共产党大事记》1935 年',ox,407,15,muted);
  txt(notes[ix][2],ox,432,15,muted);
  people(t,dir);
  ctx.save();ctx.beginPath();ctx.roundRect(22,457,1236,204,7);ctx.clip();ctx.drawImage(march,22,435,1236,247.2);
  plate(32,466,238,33,'#164a40e8',4);txt(s.name+'   '+(dir===1?'向东 →':'← 向西')+'  /  队列示意',44,489,18,'white',true);
  plate(22,655,1236,6,'#fbf6e0aa');plate(22,655,1236*t,6,'#a34028');
  ctx.restore();
  txt('插画只示意渡河方向。人数、队形、通道和时长不代表实况。',24,692,16,ink,true);
  txt('Mapzen / USGS    ·    Source: EC JRC/Google    ·    GeoNames CC BY 4.0',1253,692,15,muted,false,'right');
  const tr=Math.max(0,1-Math.min(t,1-t)*22);
  if(tr)plate(0,0,1280,720,'rgba(249,247,238,'+tr+')');
  return out.toDataURL('image/jpeg',.93).split(',')[1]
 }
 },segments);
 const fps=24,count=10*fps;
 for(let i=0;i<(segments?4:1);i++){
  const filename=path.join(output,segments?'chapter-0'+(i+1)+'.mp4':'四渡赤水_分段示意.mp4');
  enc=spawn(ff,['-nostdin','-loglevel','error','-n','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-an','-vcodec','libx264','-preset','fast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',filename],{stdio:['pipe','ignore','inherit'],windowsHide:true});
  const complete=once(enc,'close');
  for(let ix=i;ix<(segments?i+1:4);ix++){
   for(let frame=0;frame<count;frame++){
    const jpg=Buffer.from(await p.evaluate(([stage,t])=>window.frameAt(stage,t),[ix,frame/(count-1)]),'base64');
    if(frame===117)fs.writeFileSync(path.join(output,'chapter-0'+(ix+1)+'.jpg'),jpg);
    if(!enc.stdin.write(jpg))await once(enc.stdin,'drain')
   }
   console.log('rendered chapter',ix+1)
  }
  enc.stdin.end();const [code]=await complete;if(code!==0)throw Error('ffmpeg exit '+code);
  console.log('bytes',fs.statSync(filename).size)
 }
 }finally{await b.close();if(enc&&!enc.stdin.writableEnded)enc.stdin.end()}
})().catch(e=>{console.error(e.stack);process.exitCode=1})

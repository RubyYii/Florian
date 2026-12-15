// Developers: node tools/render-crossings.cjs <new-output-folder> [--segments | --both | --proof]
// Requires Playwright, local Chrome and ffmpeg (or set FFMPEG). No private inputs.
const path=require('node:path'),fs=require('node:fs'),{chromium}=require('playwright'),{pathToFileURL}=require('node:url'),{spawn}=require('child_process'),{once}=require('events');
const dir=path.resolve(__dirname,'..'),ff=process.env.FFMPEG||'ffmpeg';
if(!process.argv[2]||process.argv[2].startsWith('--'))throw Error('Choose a new output folder.');
const output=path.resolve(process.argv[2]);fs.mkdirSync(output);
const proof=process.argv.includes('--proof'),segments=process.argv.includes('--segments')||process.argv.includes('--both'),movie=!process.argv.includes('--segments');
const encoders=new Set();
const fps=24,count=10*fps;
function encode(filename){
 const enc=spawn(ff,['-nostdin','-loglevel','error','-n','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-an','-vcodec','libx264','-preset','fast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',path.join(output,filename)],{stdio:['pipe','ignore','inherit'],windowsHide:true});
 encoders.add(enc);
 const closed=once(enc,'close');
 return {
  async put(frame){if(!enc.stdin.write(frame))await once(enc.stdin,'drain')},
  async finish(){enc.stdin.end();const [code]=await closed;encoders.delete(enc);if(code!==0)throw Error('ffmpeg exit '+code)}
 }
}
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{
 const p=await b.newPage({offline:true,viewport:{width:1440,height:1020},reducedMotion:'no-preference'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(pathToFileURL(path.join(dir,'打开工坊.html')).href+'#3');
 await p.waitForSelector('#csTerrain[data-engine=three][data-presentation=follow]',{timeout:11000});
 await p.click('#csDirector');
 await p.evaluate(()=>{
  const viewport=document.getElementById('csView');
  viewport.style.width='1280px';viewport.style.height='720px';
 });
 await p.waitForTimeout(340);
 await p.evaluate(({movie,segments,proof})=>{
  const $=id=>document.getElementById(id),out=document.createElement('canvas');
  out.width=1280;out.height=720;
  const g=out.getContext('2d',{alpha:false}),ink='#102f2b',paper='#fffae9',gold='#f5d18b';
  const rect=(x,y,w,h,c,r=0)=>{g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()};
  const text=(s,x,y,size,c=paper,bold=false,align='left',serif=false)=>{
   g.font=(bold?'bold ':'')+size+'px '+(serif?'"Noto Serif SC",SimSun,serif':'"Microsoft YaHei",sans-serif');g.fillStyle=c;g.textAlign=align;g.fillText(s,x,y)
  };
  function wash(y,h,from,to){
   const l=g.createLinearGradient(0,y,0,y+h);l.addColorStop(0,from);l.addColorStop(1,to);
   g.fillStyle=l;g.fillRect(0,y,1280,h)
  }
  const notes=[
   ['年表列土城、猿猴场。纪念馆报道从前一晚写起。','《中国民族报》纪念馆报道'],
   ['年表记 18 至 21 日，陵园碑记只列 18、19 日。','四渡赤水红军烈士陵园碑记'],
   ['资料提到茅台上、中、下渡口。各处确切路径待考。','文化和旅游部茅台渡口介绍'],
   ['另有记载提到九溪口。“林滩”和“淋滩”暂未合并。','《人民周刊》与陵园碑记']
  ];
  const jpg=()=>out.toDataURL('image/jpeg',.945).split(',')[1];
  const slider=$('csTime'),map=$('csTerrain');
  window.frameAt=(i,t)=>{
   const stage=CrossingRecords.stages[i],source=stage.versions[0],shot=CrossingRecords.shot(i,0);
   // All frames use the same deterministic player and camera as the interactive page.
   slider.value=i*1000+Math.round(t*999);slider.dispatchEvent(new Event('input'));
   if(!shot||map.dataset.area!==shot.anchor||map.dataset.engine!=='three')throw Error('Unexpected chapter or fallback');
   const angle=parseFloat($('csNeedle').style.transform.split('(')[1])*Math.PI/180;
   g.drawImage(map,0,0,1280,720);
   wash(0,192,'#0b2428b5','#0b242800');wash(512,208,'#0b242800','#081f21ef');
   rect(805,28,352,36,'#0a302cde',4);
   text('现代地形　·　队伍仅示方向，未复原路线',981,52,17,paper,true,'center');
   g.save();g.translate(1207,61);g.rotate(angle);
   g.beginPath();g.moveTo(0,-25);g.lineTo(-8,11);g.lineTo(0,6);g.lineTo(8,11);g.closePath();g.fillStyle=paper;g.fill();g.restore();
   text('北',1207,99,16,paper,true,'center');
   const bar=$('csScale'),len=parseFloat(bar.lastElementChild.style.width)*1280/map.clientWidth;
   rect(1035,588,205,66,'#0a302cdb',5);
   text(bar.firstElementChild.textContent,1138,615,17,paper,true,'center');
   rect(1138-len/2,636,len,2,paper);rect(1138-len/2,629,2,8,paper);rect(1138+len/2-2,629,2,8,paper);
   const credits='Mapzen / USGS    ·    Source: EC JRC/Google    ·    GeoNames CC BY 4.0';
   text(credits,1240,695,14,'#e9eddb',false,'right');
   const part=(segments||proof)?jpg():null;
   if(!movie&&!proof)return [null,part];
   rect(40,33,6,94,gold);
   text('四 渡 赤 水     /     1935    '+source.date,65,55,21,paper,true);
   text(stage.name+'  ·  '+shot.caption,64,113,41,paper,true,'left',true);
   const way=stage.dir==='西'?'←  西渡':'东渡  →';
   rect(42,563,124,41,'#eed19d',4);text(way,104,591,22,ink,true,'center');
   text('中央红军',183,592,24,paper,true);
   text(notes[i][0],41,646,26,paper,true);
   text('日期据《中国共产党大事记》　参阅'+notes[i][1],42,695,15,'#e9eddb');
   for(let j=0;j<4;j++){
    const x=43+j*302;
    rect(x,712,292,4,'#eff1e142');if(j<=i)rect(x,712,292*(j===i?t:1),4,gold)
   }
   const fade=Math.max(0,1-Math.min(i===0?1:t,i===3?1:1-t)*24);
   if(fade)rect(0,0,1280,720,'rgba(12,35,34,'+fade+')');
   return [jpg(),part]
  }
 },{movie,segments,proof});
 const whole=movie&&!proof?encode('四渡赤水_分段示意.mp4'):null;
 for(let ix=0;ix<4;ix++){
  const name='chapter-0'+(ix+1),chapter=segments&&!proof?encode(name+'.mp4'):null;
  const frames=proof?[1,40,117,185,238]:Array.from({length:count},(_,i)=>i);
  for(const frame of frames){
   const [m,c]=await p.evaluate(([ix,t])=>window.frameAt(ix,t),[ix,frame/(count-1)]);
   if(errors.length)throw Error(errors.join('\n'));
   if(m&&whole)await whole.put(Buffer.from(m,'base64'));
   if(c&&chapter)await chapter.put(Buffer.from(c,'base64'));
   if(proof||frame===117)fs.writeFileSync(path.join(output,name+(proof?'-'+frame:'')+'.jpg'),Buffer.from(m||c,'base64'));
   if(proof&&frame===117)fs.writeFileSync(path.join(output,name+'-raw.jpg'),Buffer.from(c,'base64'))
  }
  if(chapter)await chapter.finish();console.log('rendered chapter',ix+1)
 }
 if(whole)await whole.finish()
 }finally{await b.close();for(const enc of encoders)if(!enc.stdin.writableEnded)enc.stdin.end()}
})().catch(e=>{console.error(e.stack);process.exitCode=1})

'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const channel=process.argv[2]||'chrome',file=path.join(__dirname,'index.html');
const out=path.join(__dirname,'local','核验');
fs.mkdirSync(out,{recursive:true});
async function main(){
 const b=await chromium.launch({channel});
 const errors=[],net=[],views=[];
 try{
  const p=await b.newPage({offline:true});
  p.setDefaultTimeout(6500);
  p.on('request',r=>{if(/^https?:/.test(r.url()))net.push(r.url())});
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(file).href);
  const data=await p.evaluate(()=>JSON.parse(document.querySelector('#db').textContent));
  assert.equal(data.length,2);
  for(const d of data){
   assert.deepEqual(Object.keys(d).sort(),'box choices crop notes number question source target thumb title url'.split(' '));
   assert.equal(d.notes.length,2);assert.equal(d.choices.length,2);
   for(const k of ['crop','thumb'])assert(d[k].startsWith('data:image/jpeg;base64,'));
  }
  const check=async(name,photo=false)=>{
   const dim=await p.evaluate(async()=>{
    const el=document.querySelector('#painting');await el.decode();
    const a=el.getBoundingClientRect(),z=document.querySelector('#locator'),r=z.getBoundingClientRect();
    return {width:innerWidth,body:document.documentElement.scrollWidth,px:el.naturalWidth,py:el.naturalHeight,draw:a.width,
      aligned:z.hidden||(r.width>0&&r.height>0&&r.top>=a.top&&r.bottom<=a.bottom&&r.left>=a.left&&r.right<=a.right)};
   });
   assert(dim.body<=dim.width+1&&dim.px===512&&dim.py===448&&dim.aligned,name+JSON.stringify(dim));
   if(dim.width<780)assert(dim.draw>=Math.min(620,dim.width*.9),'图像过窄');
   views.push({name,...dim});
   if(photo&&channel==='chrome')await p.screenshot({path:path.join(out,'公开页-'+name+'-'+dim.width+'.png'),fullPage:true});
  };
  const click=(key,val)=>p.locator('[data-'+key+'="'+val+'"]').first().click();
  const has=async(sel,text)=>assert((await p.locator(sel).innerText()).includes(text));
  for(const width of [1440,1280,1024,768,390,320]){
   await p.setViewportSize({width,height:width===1280?720:900});
   await p.reload();await check('开场',width===1440||width===390);
   for(let i=0;i<2;i++){
    const d=data[i],j='AB'.indexOf(d.target);
    await click('month',i);await has('#caption',d.title);assert.equal(await p.locator('.answer').count(),3);
    await click('do','zoom');await check('定位'+i,width===390);await click('do','zoom');
    await click('vote',d.target);await click('do','show');await has('#panel h2',d.choices[j]);
    for(const v of [0,1,2]){
      await click('note',v);if(v)await has('.reading',d.notes[v===1?j:1-j]);
      await check('题'+i+'旁注'+v,v===2&&width===1440);
    }
    await click('do','again');await click('vote','U');await click('do','show');await has('#panel','你选择了 U');
    await click('do','again');
   }
   await click('act','about');await has('#body','CC BY 4.0');await check('说明');await p.keyboard.press('Escape');
   await p.keyboard.press('ArrowLeft');await has('#caption','四月');
   await p.keyboard.press('2');await p.keyboard.press('Enter');await has('#panel','你选择了 B');
  }
  await p.reload();assert.equal(await p.locator('[aria-pressed="true"]').count(),0);
  assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
  const report={channel,version:b.version(),screens:views.length,net,errors,views};
  fs.writeFileSync(path.join(out,'公开页-'+channel+'.json'),JSON.stringify(report,null,2));
  console.log(channel,b.version(),views.length,'views, offline, no page errors');
 }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

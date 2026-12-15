// Run from the project root with Playwright. No internet or account needed.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const cpu=!!process.env.CPU,edge=!!process.env.EDGE,errors=[];
 const b=await chromium.launch({channel:edge?'msedge':'chrome',args:cpu?['--disable-webgl']:[]});
 try{
  const p=await b.newPage({offline:true,viewport:{width:1430,height:960}});
  p.on('dialog',d=>d.accept());p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(7500);
  const get=id=>p.innerText('#'+id),click=id=>p.click('#'+id),tick=i=>p.locator('#cfTicks button').nth(i).click();
  const download=async id=>{
   const [d]=await Promise.all([p.waitForEvent('download'),click(id)]);
   return fs.readFileSync(await d.path())
  };
  const url=pathToFileURL(path.resolve(__dirname,'..','打开工坊.html')).href;
  await p.goto(url+'?view=forces&scene=5&region=1#3');await p.waitForSelector('#csTerrain[data-presentation=forces]');
  assert.match(decodeURI(await p.getAttribute('#csFilm','href')),/双方态势.mp4/);
  assert.match(await get('cfTitle'),/鲁班场/);assert.equal(await p.getAttribute('#csTerrain','data-engine'),cpu?'cpu':'three');
  const counts=[3,3,3,2,2,2,2,5],labels=['红一师受围','围城','黔军','桐梓','鲁班场','茅台','镇龙山','包围未成'];
  async function check(i){
   await tick(i);await p.waitForTimeout(110);
   assert.match(await get('cfTitle'),new RegExp(labels[i]));
   assert.equal(await p.locator('#cfLinks a').count(),[3,4,2,2,3,2,2,3][i]);
   assert.equal(await p.locator('#cfMarks button:visible').count(),counts[i],'missing marker, scene '+(i+1));
   assert(await p.isHidden('#cfOff'));assert(await p.isHidden('#csOriginal'));
   const ok=await p.evaluate(()=>{
    const rr=[...document.querySelectorAll('#cfMarks button,#cfStamp')].map(a=>a.getBoundingClientRect());
    const hit=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
    return !rr.some((a,i)=>rr.slice(i+1).some(b=>hit(a,b)))
   });
   assert(ok,'marker overlap '+p.viewportSize().width+' scene '+(i+1));
   await p.locator('#cfMarks button').last().click();
   assert.equal(await p.locator('#cfMarks button').last().getAttribute('aria-pressed'),'true');
   assert.match(await p.getAttribute('#cfLocation a','href'),/geonames.org\/\d+/)
  }
  for(let i=0;i<8;i++){
   await check(i);
   await click('csForces');assert(await p.isHidden('#cfMarks'));await click('csForces');
   assert.equal(await p.evaluate(()=>Crossings.snapshot().scene),i)
  }
  assert(await p.evaluate(()=>{
   const {story,points}=CrossingFiles.selected([0,0,0,0]);
   return !story.routes.length&&!/双方态势|三面受围|章安平|镇龙山/.test(JSON.stringify(points))
  }));
  assert.match(await get('cfNote'),/不能拼/);assert.match(await get('cfLinks'),/未证实/);
  await click('csFlat');await click('csPlus');await click('cfFit');if(!cpu)await click('cs3d');
  await click('csFull');await p.keyboard.press('Escape');
  await tick(6);await click('cfPlay');
  await p.waitForFunction(()=>Crossings.snapshot().scene===7,null,{timeout:14500});
  await click('cfPlay');await tick(4);await click('cfKeep');assert.match(await get('cfSaved'),/已存入/);
  await click('cfKeep');assert.match(await get('cfSaved'),/已在/);
  const png=await download('csPicture');assert.equal(png.subarray(1,4).toString(),'PNG');assert(png.length>10000);
  const pack=JSON.parse(await download('cfList'));assert.equal(pack.rows.length,21);assert.equal(pack.kind,'sources-v1');
  assert(pack.rows.every(r=>!r.size&&!r.weather&&!r.land&&/^https?:\/\//.test(r.url)&&r.text.includes('查找')));
  const file=await download('saveAll'),data=JSON.parse(file.subarray(12,12+file.readUInt32LE(8))).data;
  assert.equal(data.crossings.scene,4);assert.equal(data.sources.length,3);
  await click('cfReturn');assert(await p.isHidden('#cfPanel'));assert(await p.isHidden('#cfOff'));assert(await p.isHidden('#cfMarks'));
  assert.match(decodeURI(await p.getAttribute('#csFilm','href')),/分段示意.mp4/);
  if(!cpu){await click('csFollow');await click('cfPeek');assert.match(await get('cfTitle'),/鲁班场/);await click('cfReturn')}
  await p.setInputFiles('#openAll',{name:'case.florian',mimeType:'application/octet-stream',buffer:file});
  await p.waitForFunction(()=>document.querySelector('#projectMsg').textContent.includes('已恢复项目'));
  assert.equal(await p.evaluate(()=>Crossings.snapshot().scene),4);assert(await p.isVisible('#cfPanel'));
  assert(await p.evaluate(()=>[0,4.2,20,'4',null].every(scene=>{
   try{Crossings.prepare({...Crossings.snapshot(),scene});return false}catch{return true}
  })));
  await p.setViewportSize({width:390,height:844});await p.waitForTimeout(200);
  for(let i=0;i<8;i++)await check(i);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await click('csForces');assert(await p.isHidden('#cfMarks'));assert(await p.isVisible('#csOriginal'));
  await click('csSteps button:first-child');
  await p.evaluate(()=>{const k=document.querySelector('#csTime');k.value=237;k.dispatchEvent(new Event('input'))});
  await click('csForces');await click('csForces');
  assert.equal(await p.evaluate(()=>Crossings.snapshot().tick),237);
  await p.locator('#csVersions button').nth(1).click();
  assert(await p.isHidden('#cfPeek'));assert.equal(await p.evaluate(()=>Crossings.snapshot().scene),undefined);
  assert.deepEqual(errors,[]);
  console.log('PASS',edge?'Edge':'Chrome',cpu?'CPU':'WebGL','8 scenes, desktop/mobile, playback, layers, sources, save/reopen, invalid records, original view')
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,500));process.exitCode=1});

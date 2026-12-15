// Run with CPU=1 for the plan-view fallback. Only the bundled public example is loaded.
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const entry=pathToFileURL(path.resolve(__dirname,'../打开工坊.html')).href+'?view=local#3',out=process.argv[2],cpu=!!process.env.CPU;
(async()=>{
 const b=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome',args:cpu?['--disable-webgl']:[]});
 try{
  const p=await b.newPage({offline:true,viewport:{width:1440,height:980},acceptDownloads:true,reducedMotion:'no-preference'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())});p.setDefaultTimeout(10000);
  const click=s=>p.locator('#'+s).click(),get=s=>p.locator('#'+s).textContent(),sel=s=>p.locator(s).click();
  const badge=()=>get('csEnvBadge'),snap=()=>p.evaluate(()=>Crossings.snapshot());
  const shot=async n=>{if(out)await p.locator('#csPlayer').screenshot({path:path.join(out,n+'.png')})};
  const stamp=()=>p.evaluate(async()=>{
   const c=document.querySelector('#csTerrain');
   const d=c.getContext('2d').getImageData(0,0,c.width,c.height);
   return [...new Uint8Array(await crypto.subtle.digest('SHA-256',d.data))].join('-')
  });
  async function download(button,name){
   const [d]=await Promise.all([p.waitForEvent('download'),click(button)]);
   if(out)await d.saveAs(path.join(out,name));
   return fs.readFileSync(await d.path())
  }
  await p.goto(entry);await p.waitForSelector('#csTerrain[data-presentation=follow]');
  assert.equal(await p.getAttribute('#csTerrain','data-engine'),cpu?'cpu':'three');
  const spans=[];
  for(const id of ['csValley','csFollow','csBig']){
   await click(id);const w=await p.evaluate(()=>+document.querySelector('#csTerrain').dataset.spanKm);
   const scale=await p.evaluate(()=>{
    const bar=document.querySelector('#csScale');
    return parseFloat(bar.lastElementChild.style.width)/document.querySelector('#csTerrain').clientWidth*1000/parseFloat(bar.textContent.match(/[0-9.]+/)[0])
   });
   assert(Math.abs(w*scale-1)<.002);spans.push(w)
  }
  assert(spans[0]>1&&spans[1]>.1&&spans[1]<.24&&spans[2]<.06);
  const baseline=await stamp(),reader=await snap();
  await click('csDiary');await sel('[data-sky=cloud]');assert.match(await badge(),/陈伯钧记阴/);
  const cloud=await stamp();await sel('[data-sky=sun]');const sun=await stamp();
  assert.match(await badge(),/伍云甫记晴/);assert.equal(new Set([cloud,sun,baseline]).size,3);
  await click('csAB');assert.equal(await stamp(),baseline);
  await click('csAB');assert.equal(await stamp(),sun);
  await click('csWhat');
  const samples=[baseline];
  for(const key of ['rain','night','snow','mist']){
   await sel('[data-sky='+key+']');assert.match(await badge(),/假设/);samples.push(await stamp())
  }
  assert.equal(new Set(samples).size,5);
  await click('csGrove');assert.match(await badge(),/山林/);
  await shot('山林试景');
  await click('csAB');assert.equal(await stamp(),baseline);
  await click('csAB');await click('csEdit');await sel('[data-edit=house]');await click('csCentre');
  assert.match(await badge(),/建筑 ×1/);
  const picture=await download('csPicture','假设导出.png');
  assert.equal(picture.subarray(1,4).toString(),'PNG');
  for(const key of ['up','down']){
   await sel('[data-edit='+key+']');await click('csCentre');
   assert(await p.isDisabled('#csWater'));assert.match(await badge(),/改地形/);
   await click('csUndo');assert(!await p.isDisabled('#csWater'))
  }
  await click('csClear');assert.equal(await stamp(),baseline);
  assert.deepEqual(await snap(),reader);
  await sel('[data-sky=rain]');await click('csVersions button:nth-child(2)');
  assert(await p.isDisabled('#csWhat'));assert(await p.isHidden('#csEnvBadge'));
  assert.equal(await p.getAttribute('#csTerrain','data-span-km'),null);
  await click('csVersions button:first-child');await click('csFollow');
  await click('csReadFacts');await click('csCtxSave');assert.match(await get('csCtxStatus'),/已加入/);
  await click('csCtxSave');assert.match(await get('csCtxStatus'),/已在/);
  const pack=JSON.parse((await download('csCtxDownload','环境回读.json')).toString('utf8'));
  assert.equal(pack.rows.length,18);assert.equal(pack.kind,'sources-v1');
  await click('csWhat');await sel('[data-sky=night]');
  for(let j=1;j<=4;j++){
   if(j>1)await click('csSteps button:nth-child('+j+')');
   assert.equal(await p.locator('#csCards details').count(),[6,5,4,3][j-1]);
   if(j>1){assert(await p.isDisabled('#csDiary'));assert(await p.isHidden('#csEnvBadge'))}
  }
  await click('csReadVersions');await click('csVersions button:nth-child(3)');await click('csFollow');
  await click('csWhat');await sel('[data-sky=rain]');await click('csGrove');
  const saved=await snap(),file=await download('saveAll','环境回读.florian');
  const bundle=JSON.parse(file.subarray(12,12+file.readUInt32LE(8)).toString()).data;
  assert.deepEqual(Object.keys(bundle.crossings).sort(),['kind','sources','stage','tick']);
  assert.deepEqual(bundle.crossings,saved);
  assert(bundle.sources.length>=6);
  await click('csSteps button:first-child');await click('csWhat');await sel('[data-sky=snow]');
  await p.setInputFiles('#openAll',{name:'roundtrip.florian',mimeType:'application/octet-stream',buffer:file});
  await p.waitForFunction(()=>document.querySelector('#projectMsg').textContent.includes('已恢复项目'));
  assert.deepEqual(await snap(),saved);assert(await p.isHidden('#csEnvBadge'));
  const legacy=await p.evaluate(()=>{
   const bad=Crossings.snapshot();bad.sources[0]='unknown';let rejected=false;
   try{Crossings.prepare(bad)}catch{rejected=true}
   Crossings.prepare(undefined)();return rejected&&Crossings.snapshot().stage===0
  });
  assert(legacy);
  await p.setViewportSize({width:390,height:844});await click('csWhat');await click('csGrove');await sel('[data-sky=rain]');await click('csEdit');
  await shot('小屏假设');assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'mobile overflow');
  await click('csFull');await p.keyboard.press('Escape');await click('csHistory');
  assert(await p.isHidden('#csEnvBadge'));assert.deepEqual(errors,[]);
  console.log('PASS',cpu?'CPU':'WebGL','scale, source isolation, weather, grove, edits, PNG, deduplication, roundtrip, mobile')
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,480));process.exitCode=1})

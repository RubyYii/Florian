// Browser regression. No external dependencies at runtime beyond the local Playwright harness.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const {pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const url=pathToFileURL(path.resolve(__dirname,'..','打开工坊.html')).href+'?view=forces&scene=2#3';
 const cpu=!!process.env.CPU;
 const b=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome',args:cpu?['--disable-webgl']:[]});
 try{
  const p=await b.newPage({offline:true,viewport:{width:1392,height:932},reducedMotion:'reduce'});
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&m.text().includes('Shader'))errs.push(m.text())});
  p.setDefaultTimeout(12000);
  const click=id=>p.click('#'+id),view=()=>p.evaluate(()=>Crossings.snapshot());
  const town=()=>p.getAttribute('#csTerrain','data-town'),ready=()=>p.waitForSelector('#csTerrain[data-presentation=forces]');
  const area=async()=>{
   assert.equal(await town(),null);assert.equal(await p.locator('#cfMarks button:visible').count(),3);
   assert.match(await p.innerText('#cfLinks'),/马岭/)
  };
  await p.goto(url);await ready();
  if(cpu){
   await area();assert(await p.isDisabled('#cfTown'));
   assert.equal(await p.locator('#cfStages button:visible').count(),6);
   assert.deepEqual(errs,[]);console.log('PASS CPU fallback preserves sources and regional terrain');return
  }
  assert.equal(await town(),'1');assert.equal((await view()).town,'model');
  assert.match(await p.innerText('#cfTownNote'),/1935 年 6 月/);
  assert.match(await p.getAttribute('#cfTownNote a','href'),/#page=18$/);
  assert.equal(await p.getAttribute('#cfTownNote a[href$=".mp4"]','href'),'示例/叙永城景.mp4');
  const key=p.locator('#cfStages button:visible');assert.equal(await key.count(),6);
  const digest=()=>p.evaluate(()=>{
   const c=document.querySelector('#csTerrain'),data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   let h=0;for(let j=0;j<data.length;j+=412)h=Math.imul(h,31)+data[j]|0;return h
  });
  const first=await digest();
  for(let i=0;i<6;i++){await key.nth(i).click();assert.equal(await town(),String(i+1));assert.equal((await view()).part,i)}
  await key.first().click();await click('cfBanks');assert.notEqual(await digest(),first);
  await click('cfModel');const saved=await view();assert.equal(saved.town,'walls');
  await click('csRiver');assert.equal(await p.getAttribute('#csTerrain','data-rivers'),'');
  await click('csRiver');assert.match(await p.getAttribute('#csTerrain','data-rivers'),/永宁河/);
  await click('csFlat');await click('csPlus');await click('cs3d');await click('cfFit');
  const [png]=await Promise.all([p.waitForEvent('download'),click('csPicture')]);
  assert(fs.statSync(await png.path()).size>30000);
  await click('cfTown');await area();assert.equal((await view()).town,'area');
  await click('cfNext');assert(await p.isHidden('#cfTown'));
  await p.evaluate(s=>Crossings.prepare(s)(),saved);assert.equal((await view()).town,'walls');
  assert(await p.evaluate(s=>[{town:'unknown'},{scene:0},{town:true}].every(d=>{
   try{Crossings.prepare({...s,...d});return false}catch{return true}
  }),saved));
  for(const width of [1060,998,690,390,320]){
   await p.setViewportSize({width,height:844});await p.waitForTimeout(120);
   await key.nth(1).click();assert.equal(await town(),'2');
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+width)
  }
  await click('csForces');assert.equal(await town(),null);
  await p.addInitScript(()=>addEventListener('DOMContentLoaded',()=>{window.TownDEM=null},{once:true}));
  await p.reload();await ready();await area();
  assert.deepEqual(errs,[]);console.log('PASS towngraph: 6 phases, river, orbit preset, isolation, restore, invalid inputs, image, mobile and missing data')
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,600));process.exitCode=1});

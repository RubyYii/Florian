// Run with Playwright from the project root. Uses only the shipped files.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const cpu=!!process.env.CPU,edge=!!process.env.EDGE,errors=[];
 const b=await chromium.launch({channel:edge?'msedge':'chrome',args:cpu?['--disable-webgl']:[]});
 try{
  const p=await b.newPage({offline:true,viewport:{width:1430,height:960}});
  p.setDefaultTimeout(11000);p.on('pageerror',e=>errors.push(e.message));
  const url=pathToFileURL(path.resolve(__dirname,'..','打开工坊.html')).href+'?view=forces&scene=2&region=1&detail=1#3';
  const open=async()=>{await p.goto(url);await p.waitForSelector('#csTerrain[data-presentation=forces]')};
  const rivers=()=>p.getAttribute('#csTerrain','data-rivers'),phase=()=>p.evaluate(()=>Crossings.snapshot().part);
  const keys=p.locator('#cfStages button:visible'),marks=p.locator('#cfMarks button:visible');
  await open();
  assert.equal(await phase(),0);assert.equal(await marks.count(),3);
  assert.deepEqual(await p.locator('#cfKey i').evaluateAll(list=>list.map(x=>getComputedStyle(x).backgroundColor)),
   ['rgb(150, 46, 34)','rgb(23, 73, 120)']);
  assert.match(await rivers(),/永宁河/);
  assert.match(await marks.nth(1).getAttribute('title'),/马岭方向.*4日.*川军/);
  assert.match(await marks.nth(2).getAttribute('title'),/两河方向.*4日.*红二师/);
  for(const type of ['csFlat',...(cpu?[]:['cs3d'])]){
   await p.click('#'+type);await p.click('#csRiver');assert.equal(await rivers(),'');
   await p.click('#csRiver');assert.match(await rivers(),/永宁河/)
  }
  await p.click('#csLayerBtn');await p.uncheck('#csWater');assert.equal(await rivers(),'');
  await p.click('#csRiver');assert(await p.isChecked('#csWater'));assert.match(await rivers(),/永宁河/);
  await p.click('#csLayerBtn');
  for(const [i,count] of [[0,4],[1,6],[4,3],[6,3]]){
   await p.locator('#cfTicks button').nth(i).click();assert.equal(await keys.count(),count);
   if(!i)assert.match(await rivers(),/赤水河/);
   for(let j=0;j<count;j++){
    await keys.nth(j).click();assert.equal(await phase(),j);
    const line=await p.evaluate(([i,j])=>RiverDetail.steps[i].rows[j],[i,j]);
    assert((await p.innerText('#cfEvidence p')).includes(line[1]));
    assert((await p.innerText('#cfEvidence small')).includes(line[4]));
    assert.equal(await keys.nth(j).getAttribute('aria-pressed'),'true');
    if(i===1&&j===4)assert.match(await p.locator('#cfEvidence a').first().getAttribute('href'),/12078431/);
   }
   const saved=await p.evaluate(()=>Crossings.snapshot());
   await p.click('#cfLens');assert.equal(await keys.count(),0);assert.equal(await phase(),undefined);
   await p.evaluate(a=>Crossings.prepare(a)(),saved);
   assert.equal(await phase(),count-1);
   assert(await p.evaluate(s=>[null,'1',-1,s.part+1,1.5].every(part=>{
    try{Crossings.prepare({...s,part});return false}catch{return true}
   }),saved));
  }
  await p.setViewportSize({width:390,height:844});await p.reload();
  await p.waitForSelector('#csTerrain[data-presentation=forces]');
  assert.equal(await keys.count(),6);await keys.last().click();assert.equal(await phase(),5);
  assert.match(await p.innerText('#cfEvidence p'),/上午/);
  await p.click('#cfLens');assert.equal(await marks.count(),3);
  assert.match(await rivers(),/永宁河/);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await marks.first().click();assert.equal(await keys.count(),6);
  assert.deepEqual(errors,[]);
  console.log('PASS',edge?'Edge':'Chrome',cpu?'CPU':'WebGL','16 historical panels, modern rivers, mobile, sources, restore, reject invalid phases')
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,660));process.exitCode=1});

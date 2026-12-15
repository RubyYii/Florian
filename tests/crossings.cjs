// Public fixture only. Usage: node tests/crossings.cjs [optional screenshot folder].
const {chromium}=require('playwright'),path=require('node:path'),os=require('node:os'),fs=require('node:fs'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const dir=path.resolve(__dirname,'..'),out=process.argv[2]||fs.mkdtempSync(path.join(os.tmpdir(),'florian-river-'));
const local=pathToFileURL(path.join(dir,'打开工坊.html')).href+'?view=local#3';
(async()=>{
 const cpu=!!process.env.CPU;
 const b=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome',args:cpu?['--disable-webgl']:[]});
 const p=await b.newPage({offline:true,viewport:{width:1400,height:1020},acceptDownloads:true});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
 p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())});p.setDefaultTimeout(10000);
 const $=x=>p.locator('#'+x),click=x=>$(x).click(),read=x=>$(x).textContent(),slide=n=>p.evaluate(t=>{const s=document.getElementById('csTime');s.value=t;s.dispatchEvent(new Event('input',{bubbles:true}))},n);
 const photo=async name=>p.screenshot({path:path.join(out,(cpu?'cpu-':'')+name+'.png')});
 const keys=()=>p.locator('#csTowns button').allTextContents();
 const dl=async(name,f)=>{const wait=p.waitForEvent('download');await click(name);const d=await wait;await d.saveAs(path.join(out,f))};
 const img=id=>p.evaluate(id=>{const c=document.getElementById(id);return Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data.filter((_,i)=>!(i%2003))).join(',')},id);
 try{
  await p.goto(local);await p.waitForSelector('#csTerrain[data-engine]');assert.equal(await $('csTerrain').getAttribute('data-engine'),cpu?'cpu':'three');
  await p.waitForTimeout(380);assert.deepEqual(await keys(),['土城','元厚']);await photo('river');
  for(let i=0;i<4;i++){
   await p.locator('#csSteps button').nth(i).click();
   const addresses=await p.locator('#csVersions a').evaluateAll(links=>links.map(a=>[a.href,a.target,a.rel]));
   assert.deepEqual(addresses,await p.evaluate(i=>CrossingRecords.stages[i].versions.map(v=>[CrossingRecords.refs[v.ref][2],'_blank','noopener noreferrer']),i));
  }
  await p.locator('#csSteps button').first().click();
  assert.equal(await p.locator('#csMarch').count(),0);assert.equal(await $('csTerrain').getAttribute('data-presentation'),'follow');
  assert.equal(await $('csTerrain').getAttribute('data-area'),'土城');assert.match(await read('csSlate'),/仅示方向/);
  await click('csFull');assert(await p.locator('#csPlayer.largePlayer').count());await p.keyboard.press('Escape');assert(!await p.locator('#csPlayer.largePlayer').count());
  await click('csExport summary');
  for(const [id,file] of [['csStoryFile','story.json'],['csGeoFile','chishui-sites.geojson'],['csDemFile','chishui-dem.asc'],['csWetFile','chishui-water.asc'],['csSrtFile','四渡赤水_分段示意.srt']])await dl(id,file);
  assert.equal(JSON.parse(fs.readFileSync(path.join(out,'story.json'),'utf8')).cards.length,4);
  assert.equal(JSON.parse(fs.readFileSync(path.join(out,'chishui-sites.geojson'),'utf8')).features.length,7);
  assert.match(fs.readFileSync(path.join(out,'四渡赤水_分段示意.srt'),'utf8'),/00:00:40,000/);
  await click('csExport summary');
  await click('csWatch');const before=await img('csTerrain');await p.waitForTimeout(560);
  assert.notEqual(before,await img('csTerrain'));await click('csPlay');const paused=await $('csTime').inputValue();await p.waitForTimeout(250);assert.equal(paused,await $('csTime').inputValue());
  await slide(980);await $('csRate').selectOption('2');await click('csPlay');await p.waitForFunction(()=>document.getElementById('csMeta').textContent.startsWith('二渡'));await click('csPlay');await p.waitForTimeout(1850);
  await slide(1500);assert.equal(await read('csClock'),'0:22 / 1:00');assert.deepEqual(await keys(),['太平','二郎']);
  await click('csVersions button:nth-child(3)');await p.waitForTimeout(1200);assert.deepEqual(await keys(),['太平','九溪口','二郎']);await click('csBig');await photo('river-zoom');assert.equal(await $('csBig').getAttribute('aria-pressed'),'true');await click('csBig');
  await click('csFlat');assert.equal(await $('csTerrain').getAttribute('data-presentation'),'follow');
  if(!cpu)await click('cs3d');
  await click('csAll');assert.equal(await $('csTerrain').getAttribute('data-presentation'),'region');
  await click('csNear');await click('csFollow');assert.equal(await $('csTerrain').getAttribute('data-area'),'太平');
  await click('csTowns button:nth-child(2)');await p.waitForTimeout(1500);assert.match(await read('csPlace'),/6912723/);
  await click('csLayerBtn');const old=await img('csTerrain');await click('csContour');assert.notEqual(old,await img('csTerrain'));
  const h=await img('csTerrain');await click('csWater');assert.notEqual(h,await img('csTerrain'));await click('csWater');
  await click('csFlat');assert(await $('csHeight').isDisabled());
  if(!cpu){await click('cs3d');await $('csHeight').selectOption('1');assert.match(await read('csMapMode'),/×1/)}
  await click('csLayerBtn');await dl('csSave','stage.txt');assert.match(fs.readFileSync(path.join(out,'stage.txt'),'utf8'),/九溪口/);
  await click('csOpenSources');assert.equal(await p.locator('#h-cards article').count(),1);await dl('saveAll','story.florian');
  await p.reload();await $('openAll').setInputFiles(path.join(out,'story.florian'));await p.waitForFunction(()=>document.getElementById('projectMsg').textContent.includes('已恢复'));
  await p.waitForSelector('#csTerrain[data-engine]');await p.evaluate(()=>document.getElementById('sources').open=true);
  await p.getByRole('button',{name:'看本阶段与异文'}).click();assert.match(await read('csMeta'),/2月21日/);assert.equal((await keys()).length,3);
  await slide(2500);assert.deepEqual(await keys(),['茅台']);await slide(3200);assert.match(await read('csDir'),/东/);
  await slide(4000);assert.equal(await read('csClock'),'1:00 / 1:00');
  assert.match(await read('csWatch'),/重播/);
  await click('csSteps button:first-child');assert.doesNotMatch(await read('csPlay'),/重播/);
  await slide(4000);await slide(0);assert.doesNotMatch(await read('csWatch'),/重播/);
  await slide(400);await click('csFollow');await click('csVersions button:nth-child(2)');await p.waitForTimeout(1150);assert.deepEqual(await keys(),[]);assert.equal(await p.locator('#csPins button:visible').count(),0);assert.match(await read('csPlace'),/没有本版/);
  assert(await $('csFollow').isDisabled());assert(await $('csSlate').isHidden());assert.equal(await $('csTerrain').getAttribute('data-presentation'),'region');
  assert.equal(await $('csTerrain').getAttribute('data-count'),null);
  await click('csExport summary');await dl('csStoryFile','other-story.json');await dl('csGeoFile','other-sites.geojson');
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out,'other-story.json'),'utf8')).beats[0].active,[]);
  assert(!JSON.parse(fs.readFileSync(path.join(out,'other-sites.geojson'),'utf8')).features.some(f=>f.properties.chapter===1));
  await click('csExport summary');
  await click('csVersions button:nth-child(1)');
  await p.setViewportSize({width:390,height:844});await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(1450);await photo('river-mobile');
  for(const n of [300,1300,2300,3300]){await slide(n);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))}
  await p.setViewportSize({width:1366,height:935});
  await click('csPlay');await click('tab1');assert.equal(await read('csPlay'),'▶ 连播');await click('tab3');
  await click('chishuiStory button[data-open="mapDesk"]');await click('m3-reset');await click('m3-play');await p.waitForTimeout(650);
  const unit=$('m3-paths g[aria-label] g').first();
  const start=await unit.getAttribute('transform');await p.waitForTimeout(450);assert.notEqual(start,await unit.getAttribute('transform'));
  await p.waitForFunction(()=>document.getElementById('m3-play').textContent==='继续');
  assert.equal(await p.locator('#m3-paths g').count(),0);assert.deepEqual(errors,[]);
  console.log('PASS',cpu?'CPU':'WebGL','timeline and crowd motion, camera, masks, sources, project, missing locations, small screens, practice, offline');
 }catch(err){await photo('problem');throw err}
 finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,780));process.exitCode=1})

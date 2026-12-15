// Run from this project with Playwright and installed Chrome or EDGE=1. No network is needed.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const folder=process.argv[2]?path.resolve(process.argv[2]):'';
if(folder)fs.mkdirSync(folder,{recursive:true});
const root=path.resolve(__dirname,'..'),entry=pathToFileURL(path.join(root,'打开工坊.html')).href;
const channel=process.env.EDGE?'msedge':'chrome';
(async()=>{
 const b=await chromium.launch({channel,args:process.env.CPU?['--disable-webgl']:[]});
 try{
  const p=await b.newPage({offline:true,viewport:{width:1440,height:960},reducedMotion:'reduce'}),errors=[];
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))});
  p.on('dialog',d=>d.accept());p.setDefaultTimeout(10000);
  const loc=s=>p.locator(s),click=s=>loc(s).click(),txt=s=>loc(s).innerText(),step=i=>loc('#cmTicks button').nth(i-1).click();
  async function shot(name,s='#campaign'){
   if(folder)await loc(s).screenshot({path:path.join(folder,name+'.png'),animations:'disabled'})
  }
  async function download(clicker){
   const [d]=await Promise.all([p.waitForEvent('download'),clicker()]);
   return fs.readFileSync(await d.path())
  }
  async function upload(obj){
   await loc('#cmFile').setInputFiles({name:'example.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(obj))})
  }
  await p.goto(pathToFileURL(path.join(root,'03_战役讲解.html')).href);await p.waitForSelector('#cmMap .cmFocus');
  assert.equal(p.url(),entry+'#3');
  await p.waitForFunction(()=>document.querySelector('#cmMap img')?.naturalWidth===3584);
  assert(await loc('#chishuiStory').isHidden());assert.equal(await loc('#cmTicks button').count(),13);
  assert.equal(await loc('#cmChapters button').count(),6);assert.match(await txt('#cmQuestion'),/渡哪条河/);
  await shot('01-全局');
  const report=[];
  for(const width of [1440,1024,961,768,390,320]){
   await p.setViewportSize({width,height:900});
   for(let n=1;n<=13;n++){
    await step(n);
    const row=await p.evaluate(()=>{
     const get=id=>document.getElementById(id),labels=[...get('cmMap').querySelectorAll('.cmLabels>*')].map(a=>a.getBoundingClientRect());
     const expected=CampaignLibrary[0].steps[Campaign.snapshot().index],elem=get('cmMap').getBoundingClientRect();
     const hit=(r,s)=>r.left<s.right-.5&&r.right>s.left+.5&&r.top<s.bottom-.5&&r.bottom>s.top+.5;
     const all=Array.from(get('cmMap').querySelectorAll('[data-site]'),a=>a.dataset.site);
     return {n:Campaign.snapshot().index+1,width:innerWidth,missing:expected.places.filter(name=>!all.includes(name)),
      overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),
      clash:labels.some((r,i)=>labels.slice(i+1).some(s=>hit(r,s))||hit(r,get('cmDate').parentElement.getBoundingClientRect())||hit(r,get('cmCredit').getBoundingClientRect())),
      outside:labels.some(a=>a.left<elem.left-1||a.right>elem.right+1||a.top<elem.top-1||a.bottom>elem.bottom+1),
      focus:get('cmMap').querySelector('.cmFocus')?.textContent===expected.focus,
      title:get('cmQuestion').textContent===expected.question, count:get('cmSides').children.length}
    });
    report.push(row);
    if((width===1440&&[3,4,7,9,10,11,13].includes(n))||(width===390&&[3,4,9].includes(n)))await shot(width+'-'+n);
    if(width===1440){
     await click('.cmRead');assert(await loc('#cmBody .cmCitation a').count()>=2);
     await click('#cmClose')
    }
   }
  }
  if(folder)fs.writeFileSync(path.join(folder,'layout.json'),JSON.stringify(report,null,1));
  const bad=report.filter(x=>x.overflow||x.missing.length||x.clash||x.outside||!x.title||!x.focus||x.count!==2);
  console.log('13 scenes x 6 widths, issues',JSON.stringify(bad).slice(0,1200));
  await p.setViewportSize({width:1380,height:910});await step(3);
  await click('#cmMap .cmFocus');assert.match(await txt('#cmHeading'),/叙永/);
  await shot('叙永史料','#cmModal');
  await click('#cmBody .cmLocal');await p.waitForSelector('#csTerrain[data-presentation=forces]');
  assert.match(await txt('#cfTitle'),/围城/);assert(await loc('#campaign').isHidden());
  await click('#cmBack');assert.match(await txt('#cmQuestion'),/先撤/);
  await step(5);await click('#cmCompare');
  const marker=()=>loc('.cmInset').evaluate(m=>[m.querySelector('.cmFocus').textContent,...['cx','cy'].map(k=>m.querySelector('.cmHalo').getAttribute(k))]);
  const origin=await marker();assert.equal(origin[0],'太平渡');
  await shot('二渡对照','#cmModal');await loc('#cmBody .cmRow button').nth(1).click();
  assert.match(await txt('#cmBody p'),/乌江/);await shot('四渡对照','#cmModal');
  assert.deepEqual(await marker(),origin);
  await click('#cmBody .strong');assert.match(await txt('#cmQuestion'),/又向东渡/);
  await click('.cmRead');await click('#cmBody .cmCross');await p.waitForSelector('#csOriginal:visible');
  assert.match(await txt('#csMeta'),/四渡/);await click('#cmBack');
  assert.match(await txt('#cmCount'),/10/);
  await click('#cmScope');assert.match(await txt('#cmScope'),/回到本幕/);
  await click('#cmOverview');await loc('.cmDirectory button').first().click();
  assert.match(await txt('#cmCount'),/01 /);await click('#cmScope');
  await click('#cmPlay');await p.waitForSelector('#cmCue:visible');
  await click('#tab1');await click('#tab3');assert.equal(await loc('#cmPlay').getAttribute('aria-pressed'),'false');
  await p.selectOption('#cmLibrary','1');assert.equal(await loc('#cmTicks button').count(),4);
  assert.equal(await loc('#cmMap img').count(),0);assert.doesNotMatch(await txt('.cmDisplay'),/赤水|遵义/);
  for(let i=1;i<=4;i++){await step(i);await click('.cmRead');assert(await loc('#cmBody .cmCitation').count()>=1);await p.keyboard.press('Escape')}
  await shot('换例-垓下');
  await click('#cmReuse');
  const mock=JSON.parse(await download(()=>loc('#cmBody .cmRow button').first().click()));
  const old=await txt('#cmTitle'),reject=async obj=>{
   await p.evaluate(()=>document.querySelector('#cmImportMsg').textContent='');
   await upload(obj);await p.waitForFunction(()=>document.querySelector('#cmImportMsg')?.textContent.includes('保留'));
   assert.equal(await txt('#cmTitle'),old)
  };
  await reject({...mock,steps:[]});
  await reject({...mock,sources:{note:['无效链接','javascript:void(0)']}});
  const off=structuredClone(mock);off.steps[0].arrows[0].points[0]=-7;await reject(off);
  const missing=structuredClone(mock);missing.steps[0].focus='缺失地名';await reject(missing);
  const stale=structuredClone(mock);stale.steps[0].refs[0][0]='bad';await reject(stale);
  await upload(mock);await p.waitForSelector('#cmModal',{state:'hidden'});
  assert.equal(await txt('#cmTitle'),mock.title);await shot('虚构测试');
  await click('#cmReuse');const copy=JSON.parse(await download(()=>p.getByText('导出当前战役',{exact:true}).click()));
  assert.deepEqual(copy,mock);await p.keyboard.press('Escape');
  const project=await download(()=>click('#saveAll'));
  await p.reload();await loc('#openAll').setInputFiles({name:'practice.florian',mimeType:'application/octet-stream',buffer:project});
  await p.waitForFunction(()=>document.getElementById('projectMsg').textContent.includes('已恢复'));
  assert.equal(await txt('#cmTitle'),mock.title);
  await click('#cmReuse');await p.getByText('用自己的底图取点',{exact:true}).click();
  const picture=async width=>Buffer.from(await p.evaluate(w=>{
   const canvas=document.createElement('canvas');canvas.width=w;canvas.height=450;
   const ctx=canvas.getContext('2d');ctx.fillStyle='#c1d6ca';ctx.fillRect(0,0,w,450);
   ctx.fillStyle='#337569';ctx.fillRect(w*.48,0,w*.04,450);return canvas.toDataURL().split(',')[1]
  },width),'base64');
  const setMap=buffer=>loc('#cmSheetFile').setInputFiles({name:'map.png',mimeType:'image/png',buffer});
  await setMap(await picture(40));await p.waitForFunction(()=>document.querySelector('#cmSheetStatus').textContent.includes('像素'));
  assert(await loc('#cmSheetBoard').isHidden());
  await setMap(Buffer.alloc(1400000));await p.waitForFunction(()=>document.querySelector('#cmSheetStatus').textContent.includes('MiB'));
  await setMap(await picture(800));await p.waitForSelector('#cmSheetBoard img:visible');
  await loc('#cmSheetTitle').fill('取点练习');await loc('#cmSheetCredit').fill('自绘练习');
  await loc('#cmSheetBoard img').click();await loc('#cmSheetName').fill('渡口');await click('#cmSheetAdd');
  await loc('#cmSheetX').fill('200');await loc('#cmSheetY').fill('310');await loc('#cmSheetName').fill('林地');await click('#cmSheetAdd');
  assert.equal(await loc('#cmSheetBoard b').count(),2);await shot('自备图取点','#cmModal');
  await click('#cmSheetUndo');assert.equal(await loc('#cmSheetBoard b').count(),1);
  const built=JSON.parse(await download(()=>click('#cmSheetExport')));
  assert.equal(built.map.kind,'image');assert.equal(built.map.width,800);
  const [x,y]=built.places['渡口'];assert(Math.abs(x-400)<2&&Math.abs(y-225)<2);
  await p.keyboard.press('Escape');await click('#cmReuse');
  await upload({...built,map:{...built.map,picture:'https://example.org/image.png'}});
  await p.waitForFunction(()=>document.querySelector('#cmImportMsg')?.textContent.includes('保留'));
  assert.equal(await txt('#cmTitle'),mock.title);
  await upload(built);await p.waitForSelector('#cmModal',{state:'hidden'});
  assert.equal(await txt('#cmTitle'),built.title);assert.equal(await txt('#cmMap .cmFocus'),'渡口');
  await p.waitForFunction(()=>document.querySelector('#cmMap img')?.naturalWidth===800);
  const withPicture=await download(()=>click('#saveAll'));await p.reload();
  await loc('#openAll').setInputFiles({name:'picture.florian',mimeType:'application/octet-stream',buffer:withPicture});
  await p.waitForFunction(()=>document.querySelector('#cmMap img')?.naturalWidth===800);
  assert.equal(await txt('#cmTitle'),built.title);
  console.log('PASS PNG point placement, undo, download/import, restore, rejected external, small and large images');
  await p.selectOption('#cmLibrary','0');await step(9);
  const saved=await download(()=>click('#saveAll'));await step(1);
  await loc('#openAll').setInputFiles({name:'s.florian',mimeType:'application/octet-stream',buffer:saved});
  await p.waitForFunction(()=>document.getElementById('cmCount').textContent.startsWith('09'));
  assert(await p.evaluate(()=>{
   const before=Campaign.snapshot();try{Campaign.prepare({...before,index:99})();return false}catch{}
   if(Campaign.snapshot().index!==before.index)return false;
   Campaign.prepare(undefined)();return Campaign.snapshot().sub
  }));
  await click('#cmBack');await p.selectOption('#cmRate','1.6');
  // Accelerate animation timestamps so the real page runs all transitions.
  await p.clock.install();await click('#cmPlay');let seen=[];
  for(let i=0;i<85;i++){
   const pos=await p.evaluate(()=>Campaign.snapshot().index);if(!seen.includes(pos))seen.push(pos);
   if(await loc('#cmPlay').getAttribute('aria-pressed')==='false')break;
   await p.clock.fastForward(4000)
  }
  assert.equal(seen.length,13);assert.match(await txt('#cmPlay'),/重播/);await click('#cmPlay');await click('#cmPlay');
  assert.match(await txt('#cmCount'),/^01/);
  console.log('PASS local detail and return, comparison, play through, restoration, second battle, JSON round trip and five rejected inputs');
  assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
  console.log('PASS '+channel+' '+report.length+' layouts, offline, no script or console errors')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

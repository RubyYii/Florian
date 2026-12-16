'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright'),{create}=require('../tools/assistant.cjs');
const root=path.resolve(__dirname,'..'),dest=process.env.FLORIAN_CHECK||fs.mkdtempSync(path.join(os.tmpdir(),'florian-04-'));
const disk=name=>pathToFileURL(path.join(root,name)).href;
fs.mkdirSync(dest,{recursive:true});
async function run(){
 const browser=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'}),server=create(),base=await server.listen(),errors=[],results=[];
 try{
  for(const web of [false,true]){
   const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
   page.setDefaultTimeout(12000);
   page.on('pageerror',e=>errors.push(e.message));
   page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))errors.push(m.text().slice(0,180))});
   page.on('dialog',d=>d.accept());
   await page.route(/^https?:/,r=>{
    if(web&&r.request().url().startsWith(base))return r.continue();
    errors.push('unexpected request');return r.abort()
   });
   if(web)await page.goto(base+'04_兵棋推演.html');
   else{
    await page.goto(disk('index.html'));
    await page.getByRole('link',{name:'进入兵棋推演'}).click()
   }
   const frame=page.frameLocator('#war-view');
   const getPos=pos=>page.waitForFunction(pos=>window.Wargame?.snapshot()===pos,pos);
   await getPos('1916-07-01/G95');
   assert.equal(await page.locator('#tab4').getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('#guide').getAttribute('href'),'使用帮助.html#part4');
   await page.waitForSelector('#m1-paper canvas',{state:'attached'});
   const title=web?'server':'disk';
   await page.screenshot({path:path.join(dest,title+'.png')});
   const map=()=>page.frames().find(f=>f!==page.mainFrame()&&f.url().includes('141'));
   const stats=await map().evaluate(()=>[D.length,S.length,Z.stats.empty,Z.stats.direct.length,sequences.length,Z.at.length]);
   assert.deepEqual(stats,[141,1885,66,17,23,1885]);
   await frame.locator('#date').click();assert.equal(await frame.locator('#mbody [data-day]').count(),141);
   await frame.locator('#mbody [data-day="45"]').click();await frame.locator('[data-act="atlas"]').click();
   await getPos('1916-08-15/atlas');assert.equal(await frame.locator('.atlasMark').count(),0);
   await frame.locator('[data-act="prev"]').click();assert(await frame.locator('.atlasMark').count()>0);
   await frame.locator('[data-act="hour"]').click();await frame.locator('[data-hour="4"]').click();await getPos('1916-08-14/h4');
   assert(await frame.locator('[data-mapid="K119"]').count()>0);
   await frame.locator('[data-hour="3"]').click();await getPos('1916-08-14/h3');
   assert.equal(await frame.locator('[data-mapid]').count(),0);
   await frame.locator('[data-hour="4"]').click();await getPos('1916-08-14/h4');
   await frame.locator('#play').click();
   assert(await map().evaluate(()=>playing));
   await page.locator('#tab2').click();await map().waitForFunction(()=>!playing);
   for(let i of [3,1,4]){
    await page.locator('#tab'+i).click();assert.equal(await page.locator('#module'+i).isVisible(),true);
   }
   assert.equal(await map().evaluate(()=>hour),4);
   await page.evaluate(()=>{
    Sources.prepare([{source:'自编查证练习',stage:'第一日',place:'练习港',date:'日不详',kind:'手录摘文',text:'项目自编文字 <b>示例</b>',weather:'',land:'',size:'',url:''}])()
   });
   await page.click('#war-library');await page.fill('#war-query','练习港');
   assert.equal(await page.locator('#war-results details').count(),1);
   assert.equal(await page.locator('#war-results b').count(),0);
   await page.click('#war-close');
   await page.evaluate(()=>{
    const reader=Reader.snapshot, shelf=Shelf.snapshot;
    const page={pdf:1,text:'已核读本原文',checked:true,printed:'一'},book={key:'a',sha256:'a',title:'读本',pages:[page,{pdf:2,text:'未核页',checked:false}]};
    Reader.snapshot=()=>({sample:false,book,translations:['译文不可检索']});
    Shelf.snapshot=()=>({pack:false,books:[{key:'b',sha256:'b',title:'书架',pages:[{...page,text:'书架原文'}]}]});
    try{document.getElementById('war-library').click()}finally{Reader.snapshot=reader;Shelf.snapshot=shelf}
   });
   const material=await page.locator('#war-results').textContent();
   assert(material.includes('已核读本原文')&&material.includes('书架原文')&&!material.includes('未核页')&&!material.includes('译文不可检索'));
   await page.click('#war-close');
   const out=path.join(dest,title+'.florian');
   const [file]=await Promise.all([page.waitForEvent('download'),page.click('#saveAll')]);await file.saveAs(out);
   const bytes=fs.readFileSync(out),data=JSON.parse(bytes.subarray(12,12+bytes.readUInt32LE(8))).data;
   assert.equal(data.tab,4);assert.equal(data.somme,'1916-08-14/h4');assert(!JSON.stringify(data).includes('战后图题 · 间接配准'));
   await frame.locator('[data-act="next"]').click();await getPos('1916-08-15/h4');
   await page.click('#tab1');await page.setInputFiles('#openAll',out);
   await page.waitForFunction(()=>document.getElementById('projectMsg').textContent.startsWith('已恢复项目'));
   await getPos('1916-08-14/h4');await frame.locator('[data-card="K119"]').first().waitFor();
   const rejected=await page.evaluate(()=>['../','1916-09-31','1916-11-19/h3','1916-10-23/h24','javascript:alert(1)',null].every(x=>{try{Wargame.prepare(x);return false}catch{return true}}));
   assert(rejected);
   await frame.locator('[data-act="series"]').click();
   await frame.locator('[data-series="22"]').click();await getPos('1916-10-16/K044');
   assert.equal(await map().evaluate(()=>series.steps.length),60);
   for(let width of [1280,1024,820,768,580,390,360,320]){
    await page.setViewportSize({width,height:width>800?780:844});
    await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
    const layout=await page.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,document.getElementById('war-view').clientHeight,document.getElementById('tab4').getBoundingClientRect().right-innerWidth]);
    assert(layout[0]<=1&&layout[1]>400&&layout[2]<=1,JSON.stringify({width,layout}));
    await map().waitForFunction(()=>report.outside===0&&W===$('canvas').clientWidth);
    if([1280,390,320].includes(width))await page.screenshot({path:path.join(dest,title+'-'+width+'.png')})
   }
   if(web){
    const video=await fetch(base+'示例/索姆河1916/索姆河_141天同图回放.mp4',{headers:{Range:'bytes=0-15'}});
    assert.equal(video.status,206);assert.equal((await video.arrayBuffer()).byteLength,16);
    assert.equal((await fetch(base+'示例/索姆河1916/逐日三方补查.csv')).status,200);
    assert.equal((await fetch(base+'示例/索姆河1916/索姆河_141天同图回放.html')).headers.get('x-frame-options'),'SAMEORIGIN');
    assert.equal((await fetch(base+'打开工坊.html')).headers.get('x-frame-options'),'DENY');
    assert.notEqual((await fetch(base+'PROJECT_STATE.md')).status,200)
   }
   results.push([title,stats,data.somme]);await page.close();
  }
  console.log(JSON.stringify({results,errors}));assert.deepEqual(errors,[]);
 }finally{await browser.close();server.server.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});

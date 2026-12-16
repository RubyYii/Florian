'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run(){
 const browser=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(/^https?:/,r=>{errors.push('network request');return r.abort()});
  await page.goto(pathToFileURL(path.join(__dirname,'../打开工坊.html')).href+'#4');
  await page.waitForFunction(()=>window.Wargame?.snapshot()==='1916-07-01/G95');
  const m=page.frames().find(f=>f.url().includes('141')),act=a=>m.locator('[data-act="'+a+'"]:visible').click();
  const tokens=m.locator('.hex-token'),field=m.locator('#hex-field'),first=tokens.first();
  const getShape=()=>m.evaluate(()=>[$('features').innerHTML,$$('.m-label').map(n=>n.innerHTML)]);
  const shape=await getShape();
  assert.equal(await tokens.count(),36);
  assert.equal(await m.locator('.hex-token .rim[points]').count(),36);
  assert(await m.locator('#hex-grid text').count()>12);
  assert.equal(await m.locator('.hex-token[aria-label*="第46师"]').count(),1);
  await first.focus();await first.press('Enter');
  assert.match(await m.locator('#mbody').innerText(),/字位/);
  await m.locator('#mbody [data-source="G95"]').click();
  assert.match(await m.locator('#mbody').innerText(),/文献及原页/);await act('close');
  await field.selectOption('cell');
  const tracked=m.locator('.hex-token[aria-label*="第7师"] text').last();
  const cell=await tracked.textContent();
  assert.match(cell,/^\d+-\d+$/);
  await act('zin');
  assert.equal(await tracked.textContent(),cell);
  await m.evaluate(()=>{cam.x+=20;cam.y-=8;draw()});
  assert.equal(await tracked.textContent(),cell);
  await act('all');await act('paper');
  assert.equal(await tokens.count(),0);assert.equal(await m.locator('#hex-grid path').count(),0);
  assert(await m.locator('.callout').count()>0);assert.deepEqual(await getShape(),shape);
  await act('board');assert.equal(await tokens.count(),36);assert.deepEqual(await getShape(),shape);
  await field.selectOption('people');assert.equal(await first.locator('text').last().textContent(),'—');
  const go=id=>m.evaluate(id=>seek(which[id]),id);
  await act('hexhelp');assert.equal(await m.locator('#mbody [data-person]').count(),19);
  await m.locator('[data-person="H082"]').click();assert.match(await first.textContent(),/援1\+30/);
  await first.click();assert.match(await m.locator('#mbody').innerText(),/1名军官和30人/);await act('close');
  await go('H077');assert.equal(await first.locator('text').last().textContent(),'—'); // captives are not strength
  await go('S0002');assert.equal(await m.locator('.hex-token.hollow').count(),1);
  await m.locator('.tools [data-act="layers"]').click();await m.locator('[data-layer="4"]').uncheck();assert.equal(await tokens.count(),0);
  await m.locator('[data-layer="4"]').check();await m.locator('#layers button').click();
  await field.selectOption('time');assert.match(await first.textContent(),/06:30/);
  await go('K119');await act('hour');
  assert.equal(await tokens.count(),4);assert.match(await first.textContent(),/04:00/);
  await m.locator('[data-hour="3"]').click();
  assert.equal(await tokens.count(),0);assert.equal(await m.locator('[data-mapid]').count(),0);
  assert.match(await m.locator('#records').innerText(),/没有可归入/);
  await go('G95');
  await act('overview');const stack=m.locator('.hex-token.stack').first();
  await stack.click();assert(await m.locator('.hex-list button').count()>=2);
  await m.locator('.hex-list button').first().click();assert.equal(await m.locator('.hex-info').count(),1);await act('close');
  await act('list');
  for(const width of [390,320]){
   await page.setViewportSize({width,height:844});await m.waitForFunction(()=>W===$('canvas').clientWidth&&W===innerWidth&&W<=390);
   assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
   assert(await stack.isVisible());
   await act('roster');assert.equal(await m.locator('.hex-list button').count(),36);await act('close');
  }
  await page.setViewportSize({width:1440,height:900});await m.waitForFunction(()=>W>=990);
  // Traverse the actual renderer at the whole-map scale, without playing the clock.
  const audit=await m.evaluate(()=>{
   const stats={steps:0,dayViews:0,atlasDays:0,noLine:0,people:0,tokens:0,unplaced:0,missing:0};
   const seen=new Set();
   function check(){
    const source=visible(),ts=$$('.hex-token');
    if(!$('hex-grid').childElementCount||report.shown.some(k=>!source.includes(k)))throw Error('wrong frame '+step);
    if(!isAtlas()&&!report.fs&&ts.length)throw Error('invented position '+step);
    if(step>=0&&ts.length===0)stats.missing++;
    if(step>=0&&report.outside)throw Error('offscreen point at '+step);
    if(!isAtlas()&&$$('.m-label').length>0&&ts.length===0)throw Error('missing labels at '+step);
    if(ts.some(el=>el.textContent.includes('undefined')||el.getAttribute('transform').includes('NaN')))throw Error('invalid symbol '+step);
    if(ts.some(el=>!el.classList.contains('stack')&&el.querySelectorAll('text').length!==3))throw Error('incomplete data '+step);
    if(step>=0)ts.forEach(el=>{
     const val=el.querySelector('text:last-child').textContent;
     if(!el.classList.contains('stack')&&val!=='—')seen.add(document.querySelector('[data-feature="'+el.dataset.token+'"]').dataset.mapid);
    });
    stats.tokens+=ts.length;stats.unplaced+=report.rest;
   }
   $('hex-field').value='people';$('hex-field').onchange();
   for(let i=0;i<S.length;i++){
    day=S[i].day;step=i;draw();check();stats.steps++;
   }
   step=-1;
   for(day=0;day<D.length;day++){
    $('run').value='day';draw();check();stats.dayViews++;
    if(!D[day].lines.length){
     if(document.querySelector('.m-line'))throw Error('invented line '+day);
     stats.noLine++;
    }
    $('run').value='atlas';draw();check();
    if(!Z.atlas[day].units.length&&$$('.hex-token').length)throw Error('duplicate map '+day);
    if(Z.atlas[day].units.length)stats.atlasDays++;
   }
   stats.people=seen.size;
   day=0;$('run').value='event';seek(0);return stats;
  });
  console.log(JSON.stringify({audit,errors}));
  assert.equal(audit.steps,1885);assert.equal(audit.dayViews,141);assert.equal(audit.atlasDays,140);
  assert.equal(audit.noLine,66);assert.equal(audit.people,19);assert.equal(audit.unplaced,0);
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});

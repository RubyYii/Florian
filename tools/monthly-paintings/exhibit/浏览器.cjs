'use strict';
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const channel=process.argv[2]||'chrome';
const file=path.resolve(process.argv[3]||path.join(__dirname,'local','月令图·互动展.html'));
const reports=path.join(__dirname,'local','核验');
fs.mkdirSync(reports,{recursive:true});
async function main(){
const b=await chromium.launch({channel,headless:true});
try{
const p=await b.newPage({offline:true,viewport:{width:1440,height:900}});
p.setDefaultTimeout(6000);
const errors=[],net=[],seen=[],ids=new Set();
p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))net.push(r.url())});
await p.goto(pathToFileURL(file).href);
const act=(a,v)=>'[data-act="'+a+'"]'+(v==null?'':'[data-value="'+v+'"]'),click=(a,v)=>p.locator(act(a,v)).first().click();
const nav=tab=>p.click('[data-go="'+tab+'"]'), key=k=>p.keyboard.press(k);
const expectText=async(s,v)=>assert((await p.locator(s).first().innerText()).includes(v),s+' missing '+v);
const check=async(label,shot=false)=>{
 const sizes=await p.evaluate(async()=>{
   await Promise.all([...document.querySelectorAll('img')].map(el=>el.decode()));
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   return {width:innerWidth,body:document.documentElement.scrollWidth,scroll:document.body.scrollHeight,overflow:[...document.querySelectorAll('button,pre,dialog[open],.rawrow,.answer,.tile,.ledger,.opts')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+3).map(el=>el.innerText.slice(0,45)),images:[...document.querySelectorAll('.view img')].every(el=>el.naturalWidth>0&&el.getBoundingClientRect().width>10)};
 });
 assert(sizes.body<=sizes.width+1&&sizes.images&&sizes.overflow.length===0,label+JSON.stringify(sizes));
 seen.push({label,...sizes});
 if(shot&&channel==='chrome')await p.screenshot({path:path.join(reports,label+'.png'),fullPage:true});
};
const close=async()=>{await key('Escape');await p.waitForSelector('dialog',{state:'hidden'})};
await check('01-观画',true);await expectText('h1','人在何处');
assert.equal(await p.locator('.rawrow').count(),0);
assert(!(await p.locator('.strip').innerText()).match(/桥廊|水岸|花枝|多孔石/));
const checkReplay=async condition=>{
  const record=await p.evaluate(c=>{
    const d=JSON.parse(document.getElementById('db').textContent);
    const r=d.rows.find(r=>r.condition===c&&r.work==='T04'&&r.model===d.models[1]);
    return [r.id,r.choice];
  },condition);
  for(const text of record)await expectText('.rawrow:nth-child(2)',text);
  return record[0];
};
await key('2');await key('Enter');await expectText('#aside','你选了 B');await checkReplay('image');
await click('cond','swapped');const activeID=await checkReplay('swapped');await check('02-旁注',true);
await p.locator('.rawrow').nth(1).click();await expectText('#mt',activeID);await check('03-查看原答',true);await close();
await click('inspect');await p.locator('dialog .frame').waitFor();await check('04-全幅定位',true);
await p.click('dialog [data-zoom=focus]');assert.notEqual(await p.locator('dialog .scale').innerText(),'100%');
await p.click('dialog [data-zoom=reset]');await close();
await click('pair');await check('05-对读',true);await click('jump',1);
await expectText('h1','同是四月');await key('ArrowLeft');await expectText('#aside','你选了 B');
await click('again');await click('vote','B');await click('reveal');
await p.click('[data-zoom=up]');await expectText('.scale','150%');
const old=await p.locator('.plate').getAttribute('style'),area=await p.locator('.hero').boundingBox();
await p.mouse.move(area.x+90,area.y+90);await p.mouse.down();await p.mouse.move(area.x+142,area.y+137,{steps:5});await p.mouse.up();assert.notEqual(old,await p.locator('.plate').getAttribute('style'));
await p.click('[data-zoom=reset]');await click('reset');
await click('about');await expectText('#body','未认定');await check('图源与方法');await close();
for(let i=0;i<6;i++){
 await click('scene',i);await click('vote','ABU'[i%3]);await click('reveal');
 for(const c of ['image','aligned','swapped','noimage']){
  await click('cond',c);assert.equal(await p.locator('.rawrow').count(),2);await check('题'+i+c);
  if(c==='noimage')await expectText('.note','仅给文字');
 }
}
await click('reset');
await nav('gallery');
for(let i=0;i<12;i++){
 await click('month',i);for(const j of [0,1]){
 await click('pin',j);await check('月'+i+'-'+j);assert.equal(await p.locator('.mainArt .frame').count(),1);
 }
}
await click('month',0);await check('06-十二月画廊',true);
await nav('archive');await check('07-九条件',true);
async function rawTest(){
 const found=await p.evaluate(()=>{
   const db=JSON.parse(document.getElementById('db').textContent),keys=[];
   for(const button of document.querySelectorAll('main [data-act=raw]')){
    const r=db.rows[+button.dataset.value];button.click();
    const m=document.querySelector('dialog'),[prompt,answer]=[...m.querySelectorAll('pre')].map(e=>e.textContent);
    if(!m.open||!m.querySelector('h2').textContent.includes(r.id)||prompt!==r.prompt||answer!==r.raw)throw Error('raw mismatch '+r.id);
    const img=m.querySelector('img');if((img?.dataset.src||null)!==r.sha)throw Error('image mismatch '+r.id);
    if(r.gold&&!button.innerText.includes(r.choice))throw Error('choice mismatch '+r.id);
    keys.push(r.model+'|'+r.id);m.close();
   }
   return keys;
 });found.forEach(v=>ids.add(v));
}
for(const [i,c] of ['image','aligned','swapped','noimage','flag_absent','flag_present','whole','whole_rev','crop_rev'].entries()){
 await click('log',c);await check('条件'+c);assert.equal(await p.locator('main [data-act=raw]').count(),12);
 const stat=await p.evaluate(([i,c])=>{
  const d=JSON.parse(document.getElementById('db').textContent);
  return d.models.every((m,j)=>document.querySelectorAll('.ledger tbody tr')[i].cells[j+1].innerText.trim()===d.rows.filter(r=>r.model===m&&r.condition===c&&r.ok).length+'/6')
 },[i,c]);assert(stat);await rawTest();
}
await click('archiveMode',1);await check('08-短评初核',true);
for(const i of [0,1])for(const j of [0,1])for(const k of ['neutral','space','life']){
 await click('critic',i);await click('which',j);await click('angle',k);
 await p.click('summary');await check('短评'+i+j+k);assert.equal(await p.locator('mark').count(),1);
 await rawTest();
}
assert.equal(ids.size,120);
for(const width of [1280,1024,768,390,320]){
 await p.setViewportSize({width,height:width>900?720:844});
 await nav('play');await click('reset');await check('观画'+width,width===390||width===1280);
 await click('vote','U');await click('reveal');await click('cond','swapped');await check('结果'+width,width===390);
 await click('pair');await check('并看'+width);await close();
 await click('about');await check('方法'+width);await close();
 await click('toCrit');await check('短评'+width);
 await click('archiveMode',0);await check('档案'+width,width===390);
 await click('raw');await check('原答'+width);await close();
 await nav('gallery');await click('month',10);await check('画廊'+width);
}
await nav('play');await click('reset');await p.reload();await check('刷新');assert.equal(await p.locator('.rawrow').count(),0);
assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
const info={channel,version:b.version(),screens:seen.length,records:ids.size,errors,net,seen};fs.writeFileSync(path.join(reports,channel+'.json'),JSON.stringify(info,null,2));
console.log(channel,b.version(),seen.length,'checks',ids.size,'records, no network, no page errors')
}finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

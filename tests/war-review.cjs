'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),os=require('node:os'),fs=require('node:fs');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),{create}=require('../tools/assistant.cjs');
const dest=process.env.FLORIAN_CHECK||fs.mkdtempSync(path.join(os.tmpdir(),'florian-proof-'));
const root=path.resolve(__dirname,'..');
const url=pathToFileURL(path.join(root,'打开工坊.html')).href+'#4';
fs.mkdirSync(dest,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'}),service=create(),base=await service.listen();
 try{
  for(const web of [false,true]){
   const p=await b.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
   p.setDefaultTimeout(12000);
   const which=(process.env.EDGE?'edge':'chrome')+(web?'-service':'-disk'),errors=[],requests=[];
   const shot=name=>p.screenshot({path:path.join(dest,which+'-'+name+'.png')});
   let agree=true;
   p.on('pageerror',err=>errors.push(err.message));p.on('dialog',d=>agree?d.accept():d.dismiss());
   await p.route(/^https?:/,r=>{
    const u=new URL(r.request().url());
    if(web&&u.href.startsWith(base))return r.continue();
    requests.push(u.href);
    if(u.hostname==='en.wikipedia.org')return r.fulfill({json:{query:{pages:[{ns:0,index:1,lastrevid:12345,title:'Test <b>title</b>',extract:'H014 1916-09-18 10:15'}]}},headers:{'Access-Control-Allow-Origin':'*'}});
    if(u.hostname==='fr.wikipedia.org')return r.fulfill({status:429,body:'',headers:{'Access-Control-Allow-Origin':'*'}});
    errors.push('unexpected network '+u.host);return r.abort();
   });
   await p.goto(web?base+'打开工坊.html#4':url,{waitUntil:'domcontentloaded'});
   const ready=()=>p.frameLocator('#war-view').locator('#records [data-card] .foot button').first().waitFor({state:'attached'});
   await ready();
   const map=()=>p.frames().find(f=>f!==p.mainFrame()&&f.url().includes('141'));
   await map().waitForFunction(()=>!!reviewPort);
   await p.waitForSelector('#m1-paper canvas',{state:'attached'});
   const count=()=>map().evaluate(()=>personal.size);
   const persisted=()=>p.evaluate(()=>WarDesk.snapshot());
   await p.click('#war-review-open');
   assert((await p.locator('#wr-compare').innerText()).includes('2103'));
   await p.click('[data-page="docs"]');
   await p.setInputFiles('#wr-file',{name:'自编练习.txt',mimeType:'text/plain',buffer:Buffer.from('1916年9月18日 H014　05:20，91名补充人员。')});
   await p.waitForFunction(()=>document.getElementById('wr-ref').value==='自编练习.txt');
   await p.fill('#wr-ref','自编对读测试 · 甲本，第 1 页');
   await p.check('#wr-checked');await p.click('#wr-add');
   await p.waitForSelector('#wr-picker');
   assert.equal(await count(),0);assert.equal((await persisted()).log.length,0);
   await p.click('#wr-close');
   await p.evaluate(()=>Sources.prepare([{source:'自编对读测试 · 乙本，第 3 页',stage:'测试',date:'1916-09-18',place:'',kind:'手录摘文',text:'H014 06:15　93名补充人员。<b>测试</b>',url:'',weather:'',land:'',size:''}])());
   await p.click('#war-review-open');await p.check('#wr-conflict');
   assert.equal(await p.locator('#wr-compare article').count(),2);
   assert.equal(await p.locator('#wr-compare .wr-quote b').count(),0);
   await shot('comparison');
   const act=async (s)=>p.locator('#wr-compare').getByText(s,{exact:true}).first().click();
   const apply=async()=>{
    assert(await p.locator('#wr-confirm .strong').isDisabled());await p.check('#wr-confirm input');await p.click('#wr-confirm .strong');
   };
   await act('校订时刻 05:20');await p.getByRole('button',{name:'取消',exact:true}).click();assert.equal(await count(),0);
   await act('校订时刻 05:20');await apply();await map().waitForFunction(()=>personal.get('H014')?.time==='05:20');
   await act('校订人数 91 人');await apply();
   assert.equal((await persisted()).log.length,2);
   await p.getByRole('button',{name:'在图上查看',exact:true}).click();
   await map().waitForFunction(()=>personal.get('H014')?.people==='91'&&visible().includes('H014'));
   assert.equal(await map().evaluate(()=>R.H014.t),'时刻未载');
   assert((await map().locator('#records').innerText()).includes('个人校订'));
   assert((await map().locator('#hex-tokens').textContent()).includes('校05:20'));
   await map().selectOption('#hex-field','people');assert((await map().locator('#hex-tokens').textContent()).includes('校91'));
   await shot('map');
   await map().click('[data-act="hour"]');await map().click('[data-hour="5"]');
   assert(await map().evaluate(()=>visible().includes('H014')));
   await map().locator('[data-card="H014"]').getByText('查看校订').click();
   assert.equal(await p.locator('#wr-picker').inputValue(),'H014');
   await p.click('[data-page=log]');await p.uncheck('#wr-layer');await map().waitForFunction(()=>!visible().includes('H014'));
   await p.check('#wr-layer');await map().waitForFunction(()=>visible().includes('H014'));
   await p.click('#wr-close');
   const target=path.join(dest,which+'.florian');
   const [save]=await Promise.all([p.waitForEvent('download'),p.click('#saveAll')]);await save.saveAs(target);
   await p.click('#war-review-open');await p.click('[data-page=log]');
   agree=false;await p.getByText('撤回此项').first().click();agree=true;assert.equal((await persisted()).log.length,2);
   await p.getByText('撤回此项').first().click();await map().waitForFunction(()=>!personal.get('H014').people);
   await p.getByText('撤回此项').first().click();await map().waitForFunction(()=>!personal.size);
   await p.click('#wr-close');
   await p.setInputFiles('#openAll',target);
   await p.waitForFunction(()=>document.getElementById('projectMsg').textContent.startsWith('已恢复项目'));
   await p.waitForFunction(()=>Wargame.snapshot()==='1916-09-18/h5');
   await p.frameLocator('#war-view').locator('#records [data-card="H014"]').waitFor({state:'attached'});
   await map().waitForFunction(()=>typeof personal!=='undefined'&&personal.get('H014')?.people==='91'&&visible().includes('H014'));
   assert.equal((await persisted()).log.length,2);
   await p.click('#war-review-open');
   await p.click('[data-page=docs]');
   await p.setInputFiles('#wr-file',{name:'自编目录.ris',mimeType:'text/plain',buffer:Buffer.from('TY  - JOUR\nTI  - Test volume\nDO  - 10.9999/abc\nER  -\n')});
   await p.click('#wr-ris button.strong');assert.equal((await persisted()).docs[1].type,'lead');
   assert.deepEqual(requests,[]);
   await p.click('[data-page=online]');await p.fill('#ws-q','Somme 1916');
   await p.locator('#ws-groups').getByText('清空').click();await p.click('#ws-total');
   await p.check('#ws-sources [value="wiki-en"]');await p.check('#ws-sources [value="wiki-fr"]');
   agree=false;await p.click('#ws-run');agree=true;assert.deepEqual(requests,[]);
   await p.click('#ws-run');await p.waitForFunction(()=>document.getElementById('ws-stop').disabled);
   assert.equal(requests.length,2);assert(!requests.join(' ').includes('H014'));assert(!requests.join(' ').includes('05%3A20'));
   assert((await p.locator('#ws-status').innerText()).includes('受限 1'));
   assert.equal(await p.locator('#ws-results article h4 b').count(),0);
   await p.locator('#ws-results').getByText('收为线索').click();
   assert.equal((await persisted()).docs[2].type,'lead');assert.equal((await persisted()).log.length,2);
   await p.click('#wr-close');
   for(const width of [1024,820,580,390,320]){
    await p.setViewportSize({width,height:820});
    const over=await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,document.getElementById('war-view').clientHeight]);
    assert(over[0]<=1&&over[1]>400,JSON.stringify([width,over]));
    await p.click('#war-review-open');
    for(const tab of ['review','docs','online','log']){
     await p.click('[data-page='+tab+']');
     const delta=await p.locator('#war-review .wr-body').evaluate(e=>e.scrollWidth-e.clientWidth);
     assert(delta<=1,JSON.stringify({width,tab,delta}));
     if(width===390&&tab==='review')await shot('mobile');
    }
    await p.click('#wr-close');
   }
   assert.deepEqual(errors,[]);console.log(which,'OK');await p.close();
  }
 }finally{service.server.close();await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

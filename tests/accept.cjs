const testRoot=require('node:path').resolve(__dirname,'..');process.argv[2]=testRoot;const runDir=require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'florian-check-'));process.chdir(runDir);require('node:fs').mkdirSync('evidence');
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict'),{pathToFileURL}=require('url');
const args=process.argv.slice(2);
(async()=>{
const dir=path.resolve(args[0]),chrome=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome',headless:true,args:process.env.CPU?['--disable-webgl']:[]});
const local=file=>pathToFileURL(path.join(dir,file)).href;
const sample=x=>path.join(dir,'示例',x),log=[],errors=[],external=[];
const ok=(v,t)=>{assert.ok(v,t);console.log('ok',t);log.push(t)};
try{
const p=await chrome.newPage({offline:true,acceptDownloads:true,viewport:{width:1410,height:960}});p.setDefaultTimeout(14000);
p.on('dialog',d=>d.accept());p.on('pageerror',e=>{errors.push(e.message);console.log('ERR',e.message.slice(0,130))});
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,135))});p.on("request",r=>{if(/^https?:/.test(r.url()))external.push(r.url())});
const l=x=>p.locator('#'+x),ck=x=>l(x).click(),read=x=>l(x).textContent(),val=x=>l(x).inputValue(),fill=(x,s)=>l(x).fill(s),set=(x,s)=>l(x).setInputFiles(s),ss=async(name,id)=>{if(id)await l(id).scrollIntoViewIfNeeded();await p.screenshot({path:'evidence/'+name+'.png'})},wait=n=>p.waitForTimeout(n),dl=async(id,out)=>{const d=p.waitForEvent('download',{timeout:30000});await ck(id);await(await d).saveAs('evidence/'+out)},check=async(id,text)=>p.waitForFunction(([id,s])=>document.getElementById(id).textContent.includes(s),[id,text]);
await p.goto(local('打开工坊.html'));await p.waitForSelector('#m1-paper canvas');await ss('01-reader');ok((await read('m1-warning')).includes('否定'),'跨页否定提醒');await ck('m1-next');await ck('m1-next');ok(await l('m1-warning').isHidden(),'正常页不误报');await ck('m1-prev');await ck('m1-prev');
await ck('m1-approve');await fill('m1-printed','未标');ok((await read('m1-count')).includes('0 / 3'),'更改撤回核对');
await fill('m1-tr','测试译文 129');await dl('m1-html','read.html');ok(fs.readFileSync('evidence/read.html','utf8').includes('测试译文 129'),'对照 HTML');
await ck('tab2');ok(await p.locator('.hit').count()===2,'示例找到两页');await ck('m2-pin');await p.locator('#m2-hits .hit').nth(1).click();await ck('m2-pin');ok(await p.locator('#m2-cards article').count()===2,'并排对照');await ss('02-pair','m2-pair');
await l('m2-scope').selectOption('B-v1');ok(await p.locator('#m2-cards article').count()===1,'范围限制');
await fill('m2-q','headcount');await l('m2-q').press('Enter');ok(await p.locator('#m2-hits .hit').count()===0,'无依据不返回');
await fill('m2-q','White Elm Ferry');await l('m2-q').press('Enter');await ck('m2-toMap');
for(const k of ['date','actor','place'])await fill('m3-'+k,'虚构测试');
await ck('m3-addEvent');ok((await read('m3-feedback')).includes('尚未定位'),'阻止默认点位');
await ck('m3-reset');await ck('m3-play');await wait(2900);ok(await read('m3-play')==='继续'&&await val('m3-range')==='1','存疑二暂停');await ck('m3-play');await wait(2700);ok(await val('m3-range')==='2'&&await read('m3-play')==='继续','存疑三暂停');await ck('m3-play');await wait(2720);ok(await val('m3-range')==='3','继续到末尾');
await ck('m3-space');await wait(640);await ss('03-terrain','m3-d3');console.log('engine',await read('engine'));ok(await l('m3-view').getAttribute('data-engine')===(process.env.CPU?'cpu':'three'),'3D 引擎');
const hash=()=>p.evaluate(()=>{const v=document.getElementById('m3-view');return v.toDataURL().slice(8000,12500)+v.toDataURL().length});
let h=await hash();await ck('m3-plus');await wait(360);ok(h!==await hash(),'缩放重绘');
await set('m3-basequick',sample('云屿地图.png'));await check('m3-status','0 / 0');await set('m3-height',sample('云屿地图.png'));await check('m3-feedback','灰度');ok(true,'拒绝彩色高度图');
await set('m3-height',sample('云屿高度.png'));await check('m3-feedback','越白');ok(true,'自定义高度图');await ck('m3-plane');await ck('m3-whatif');await l('m3-atlas').click({position:{x:350,y:260}});await ck('m3-house');await l('m3-sky').selectOption('降雪');await ck('m3-space');await wait(520);await check('m3-impact','1 栋');ok(true,'假设建筑与天气');await dl('m3-saveScene','terrain.json');await dl('m3-exportPng','export.png');await set('m3-openScene','evidence/terrain.json');await check('m3-feedback','已恢复');ok(true,'场景重开与 PNG 导出');
await p.locator('#sources summary').first().click();await ck('chishui');ok(await p.locator('#h-cards article').count()===6,'多源六条记录');await ss('04-sources','h-filter');await l('h-filter').selectOption({index:1});ok(await p.locator('#h-cards article').count()===4,'按版本过滤');await p.locator('#sources summary').first().click();
await p.locator('#designer summary').click();await wait(420);await fill('description','西部高山，南方森林，一条河从西向东，北面有两座村庄。');await ck('parseMap');ok(await val('cfg-mountain')==='西'&&await val('cfg-river')==='东西向'&&await val('cfg-count')==='2','中文描述转地形');await ss('05-create','mapPreview');await ck('applyMap');await wait(650);await check('m3-sceneTitle','虚构');await ss('06-generated','m3-d3');ok(true,'虚构地图载入三维');await ck('m3-whatif');await l('m3-sky').selectOption('薄雾');await dl('saveAll','test.florian');
await p.reload();await set('openAll','evidence/test.florian');await check('projectMsg','已恢复');ok(await val('m1-tr')==='测试译文 129'&&await val('m3-sky')==='薄雾'&&await p.locator('#h-cards article').count()===6,'项目恢复译稿、书架、地图、版本');
const bytes=fs.readFileSync('evidence/test.florian');bytes[bytes.length-1]^=1;await set('openAll',{name:'bad.florian',buffer:bytes,mimeType:'application/octet-stream'});await check('projectMsg','有变化');ok(await val('m1-tr')==='测试译文 129','拒绝破损项目并保留工作');
await ck('tab1');await set('m1-direct',sample('A-v1.pdf'));await check('m1-feedback','已打开');ok(!(await val('m1-tr')),'新 PDF 不继承示例译稿');await fill('m1-tr','自有文档译稿');await dl('saveAll','mine.florian');await p.reload();await set('openAll','evidence/mine.florian');await check('projectMsg','已恢复');await p.waitForSelector('#m1-paper canvas');ok(await val('m1-tr')==='自有文档译稿','自有 PDF 和译稿可恢复');
await ck('tab2');await set('m2-load',[sample('A-v1.checked.json'),sample('B-v1.pdf')]);await check('m2-feedback','指纹不符');ok(true,'拒绝不配对原件');await set('m2-load',['A-v1','B-v1'].flatMap(k=>[sample(k+'.checked.json'),sample(k+'.pdf')]));await check('m2-feedback','已加入');ok(true,'核对稿与 PDF 入架');
await p.setViewportSize({width:390,height:844});for(const t of [1,2,3]){await ck('tab'+t);await wait(180);await ss('m'+t);ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'窄屏页签 '+t)}
ok(!errors.length&&!external.length,'无意外联网或脚本错误');fs.writeFileSync('evidence/'+(process.env.CPU?'cpu':'accept')+'.json',JSON.stringify({log,errors,external},null,2))
}catch(e){console.error(e.message.slice(0,450));for(const p of chrome.contexts().flatMap(c=>c.pages())){console.log(await p.evaluate(()=>['projectMsg','m1-feedback','m2-feedback','m3-feedback'].map(k=>document.getElementById(k)?.textContent).join(' ').slice(0,180)));await p.screenshot({path:'evidence/fail.png'})}process.exitCode=1}
finally{await chrome.close()}
})()

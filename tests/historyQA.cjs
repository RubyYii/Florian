const testRoot=require('node:path').resolve(__dirname,'..');process.argv[2]=testRoot;const runDir=require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'florian-check-'));process.chdir(runDir);require('node:fs').mkdirSync('evidence');
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({channel:'chrome'}),dir=path.resolve(process.argv[2]);try{
 const p=await b.newPage({viewport:{width:1340,height:940},offline:true});p.on('pageerror',e=>console.log('err',e.message));p.on('dialog',d=>d.accept());p.setDefaultTimeout(8000);
 const l=x=>p.locator('#'+x),ck=x=>l(x).click(),fill=(x,v)=>l(x).fill(v),ss=name=>p.screenshot({path:'evidence/'+name+'.png'}),url=s=>pathToFileURL(path.join(dir,s)).href,txt=x=>l(x).textContent();
 await p.goto(url('index.html'));await ss('new-home');await p.goto(url('使用帮助.html'));await ss('help');
 await p.goto(url('打开工坊.html')+'#3');await ss('start3');assert(await l('m3-atlas').isHidden());
 await p.locator('#sources>summary').click();await ck('chishui');await p.locator('#h-cards button').nth(1).click();assert((await txt('notice')).includes('底图'));
 await p.locator('#mapDesk>summary').click();
 await l('m3-basequick').setInputFiles(path.join(dir,'示例','云屿地图.png'));await p.waitForFunction(()=>document.querySelector('#m3-status').textContent==='0 / 0');
 await p.locator('#h-cards button').nth(1).click();assert((await txt('notice')).includes('原句'));
 await p.locator('#sourceForm>summary').click();
 for(const [k,v] of Object.entries({place:'地点甲',date:'某年',stage:'记录者甲',source:'虚构测试',text:'某年，记录者甲在地点甲。'}))await fill('h-'+k,v);
 await ck('h-add');await p.locator('#h-cards article').last().getByRole('button',{name:'在自选底图标点'}).click();
 await l('m3-atlas').click({position:{x:380,y:160}});await ck('m3-addEvent');assert((await txt('m3-feedback')).includes('依据'));await fill('m3-basis','虚构资料，仅供本地测试');await ck('m3-verifyMap');await ck('m3-attest');
 await fill('m3-sentence','假引句');await ck('m3-attest');await ck('m3-addEvent');assert((await txt('m3-feedback')).includes('引句不在'));await fill('m3-sentence','某年，记录者甲在地点甲。');await ck('m3-attest');await ck('m3-addEvent');assert.equal(await p.locator('#m3-dots g').count(),1);assert(await l('m3-lines').isDisabled());
 await ck('m3-verifyMap');assert.equal(await p.locator('#m3-dots g').count(),0);await p.locator('#ifNotes summary').click();await fill('ifChange','如果下雨');const dl=p.waitForEvent('download');await ck('saveAll');await(await dl).saveAs('evidence/source.florian');await p.reload();await l('openAll').setInputFiles('evidence/source.florian');await p.waitForFunction(()=>document.getElementById('projectMsg').textContent.includes('已恢复'));assert.equal(await l('ifChange').inputValue(),'如果下雨');assert.equal(await p.locator('#m3-dots g').count(),0);
 await ck('tab1');await fill('m1-text','〔拟补：桥〕');await ck('m1-approve');assert((await txt('m1-feedback')).includes('拟补'));console.log('PASS independent history checks');await p.setViewportSize({width:390,height:844});await ck('tab3');await p.locator('#formation>summary').click();await ck('gx');await l('board').scrollIntoViewIfNeeded();await ss('gx-mobile');console.log('mobile widths',await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]));
}finally{await b.close()}})().catch(e=>{console.error(e.stack.slice(0,310));process.exitCode=1})

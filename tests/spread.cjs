/* 自编横卷与窄长大图，断网 Chrome。设置 FLORIAN_CHECK 可写出样本。 */
const {chromium}=require('playwright'),fs=require('node:fs'),{pathToFileURL}=require('node:url'),path=require('node:path'),a=require('node:assert/strict');
require('../app/edition-core');require('../app/illustration-core');
const dir=process.env.FLORIAN_CHECK,uri=pathToFileURL(path.resolve(__dirname,'../01_史料校译.html')).href;
if(dir)fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
 const desktop={width:1370,height:855},phone={width:360,height:760};
 const p=await browser.newPage({offline:true,acceptDownloads:true,viewport:desktop});
 const bad=[];let accept=true;
 p.setDefaultTimeout(9000);p.on('pageerror',e=>bad.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))bad.push(r.url())});
 p.on('dialog',d=>accept?d.accept():d.dismiss());
 const at=id=>p.locator('#'+id),click=id=>at(id).click(),has=(id,s)=>at(id).filter({hasText:s}).waitFor(),hide=id=>at(id).waitFor({state:'hidden'});
 const loaded=async()=>{
  await p.waitForFunction(()=>document.getElementById('spQuality')?.textContent.includes('原件局部')&&document.querySelector('#spWorld .sp-detail'));
  await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
  await at('spQuality').filter({hasText:'原件局部'}).waitFor({state:'attached'})
 };
 const shot=async n=>{if(dir)await p.screenshot({path:path.join(dir,n+'.png')})};
 const dl=async (id,n)=>{
  const [d]=await Promise.all([p.waitForEvent('download'),click(id)]);
  const data=fs.readFileSync(await d.path());if(n&&dir)fs.writeFileSync(path.join(dir,n),data);return data
 };
 const unpack=buffer=>Edition.unpack(new Blob([buffer]));
 const sample=(name,buffer)=>({name,buffer,mimeType:'application/octet-stream'});
 async function load(f){
  await click('open');await at('sourceFiles').setInputFiles(f);
  await at('modal').getByRole('button',{name:'打开所选',exact:true}).click();await hide('panel')
 }
 async function drag(x1,y1,x2,y2,root='spWorld'){
  const r=await at(root).boundingBox();
  await p.mouse.move(r.x+r.width*x1,r.y+r.height*y1);
  await p.mouse.down();await p.mouse.move(r.x+r.width*x2,r.y+r.height*y2,{steps:7});await p.mouse.up()
 }
 const order=()=>p.locator('.sp-tile').evaluateAll(t=>t.map(v=>+v.dataset.page));
 try{
  await p.goto(uri+'#spread');await loaded();a.deepEqual(await order(),[3,2,1]);
  await shot('desktop');
  const preview=await dl('spExport','溪桥横卷_合看阅览.png');a.equal(preview.readUInt32BE(16),4800);
  a(preview.readUInt32BE(20)>1500);
  await p.locator('.sp-joint').first().click();await loaded();await shot('seam');
  a.equal(await p.locator('.sp-detail').count(),2);
  await click('spSeam');await loaded();a.equal(await p.locator('.sp-seam').count(),0);await click('spSeam');await loaded();
  await p.setViewportSize(phone);await click('spFit');await loaded();await shot('phone');
  a(await at('spreadDesk').evaluate(v=>v.scrollWidth<=v.clientWidth));await p.locator('.sp-joint').nth(1).click();await loaded();
  await shot('phone-seam');await p.setViewportSize(desktop);await click('spFit');await loaded();
  await p.locator('.sp-citation').first().click();await hide('spreadDesk');await has('fiLoc','自编溪桥-4');await shot('text');
  await at('fiContent').getByRole('button',{name:/跨页合看/}).click();await loaded();
  await click('spClose');await click('fiKeep');await hide('figDesk');
  const seed=await dl('save','溪桥横卷_图文.fedit'),v=await unpack(seed);
  a.equal(v.illustration.spreads[0].cuts.length,2);a.equal(v.b.pages.length,4);a.equal(v.illustration.links[0].layouts.length,1);
  console.log('PASS demo three scans RTL, 2 seams, mobile, full-to-detail, page 4 text to seam, 4800px viewing copy');
  await load(sample('合看.fedit',seed));await click('illustrate');await click('fiSpread');await loaded();
  await click('spDraw');await drag(.04,.35,.19,.48);await has('spMsg','只覆盖到一张');a(await at('spArea').isHidden());
  await click('spDraw');await drag(.175,.4,.74,.74);await has('spPieces','3 个原页框');await loaded();
  await at('spAreaName').fill('三张相连');await shot('selection');await click('spLink');await hide('spreadDesk');
  await has('fiFigures','选图 3');await at('fiSourcePage').selectOption('3');await click('fiAll');await click('fiToEdit');
  await at('fibasis').fill('试验框横跨三页，框内包括整座桥。');await at('fiChecked').check();await click('fiRecord');
  const card=(await dl('fiCite','三页局部_引用卡.txt')).toString();a.match(card,/人工合看/);a.match(card,/从右向左/);
  a.equal((card.match(/图框 /g)||[]).length,3);await click('fiKeep');await hide('figDesk');
  const amended=await dl('save','溪桥横卷_含三页局部.fedit'),edit=await unpack(amended);
  a.equal(edit.illustration.links.length,3);a.equal(edit.illustration.spreads[0].cuts.length,3);
  a.deepEqual(edit.b.files,v.b.files);a.deepEqual(edit.b.pages,v.b.pages);
  await load(sample('复开.fedit',amended));await click('illustrate');await click('fiSpread');await loaded();
  await at('spDir').selectOption('ltr');await loaded();a.deepEqual(await order(),[1,2,3]);accept=false;await click('spClose');a(await at('spreadDesk').isVisible());
  accept=true;await click('spClose');await click('fiSpread');await loaded();a.deepEqual(await order(),[3,2,1]);
  await p.locator('#spMembers .sp-member').nth(1).locator('button').first().click();
  await at('spCrop0').fill('94');await at('spCrop0').press('Tab');await has('spMsg','保留原页');a.equal(await at('spCrop0').inputValue(),'5');
  await at('spOffset').fill('3');await at('spOffset').press('Tab');await loaded();await shot('align');
  await click('spSingle');await loaded();a.deepEqual(await order(),[2]);await click('spSingle');await loaded();
  await click('spSave');await hide('spreadDesk');await at('fiScope').selectOption('需复核');a.equal(await p.locator('.fi-entry').count(),3);
  await click('fiUndo');await at('fiScope').selectOption('已确认');a.equal(await p.locator('.fi-entry').count(),3);await click('fiKeep');
  a.deepEqual((await unpack(await dl('save'))).illustration,edit.illustration);
  await click('editorBackup');await at('edition-auto').check();
  const versions=p.locator('#edition-versions .fr-version');await versions.first().waitFor();await click('close');
  await click('illustrate');await p.locator('.fi-joined .danger').click();await click('fiKeep');await hide('figDesk');
  const detached=await unpack(await dl('save'));a.equal(detached.illustration.spreads.length,0);a.equal(detached.illustration.figures.length,7);
  await click('editorBackup');await versions.last().getByText('恢复').click();await has('dirty','从备份恢复');
  const recovered=await unpack(await dl('save'));a.deepEqual(recovered.illustration,edit.illustration);
  console.log('PASS local backup restores the matching spread, cut groups and quotes after layout removal');
  console.log('PASS empty boundary rejection, three-fragment citation, save-reopen, cancel, crop guard, offset, untrimmed page, stale and undo');
  const src=await browser.newPage({offline:true});await src.setContent('<h1>One</h1><p style="break-before:page">Two</p>');
  const pdf=await src.pdf();await src.close();await load(sample('接页.pdf',pdf));await click('illustrate');await click('fiSpread');await loaded();
  await at('spDir').selectOption('ttb');await loaded();await click('spDraw');await drag(.35,.41,.7,.59);await has('spPieces','2 个原页框');await loaded();
  await click('spSave');await hide('spreadDesk');await click('fiKeep');await hide('figDesk');
  const vertical=await dl('save'),two=await unpack(vertical);a.equal(two.illustration.spreads[0].direction,'ttb');a.equal(two.files.length,1);
  await load(sample('复开.fedit',vertical));await click('illustrate');await click('fiSpread');await loaded();
  a.equal(await at('spDir').inputValue(),'ttb');await click('spClose');await click('fiCancel');
  const image=Buffer.from(await p.evaluate(()=>{
   const c=document.createElement('canvas');c.width=8600;c.height=950;
   const t=c.getContext('2d');t.fillStyle='white';t.fillRect(0,0,c.width,c.height);
   t.fillStyle='black';for(let i=0;i<8600;i+=2)t.fillRect(i,0,1,c.height);return c.toDataURL().split(',')[1]
  }),'base64');
  await load(sample('巨幅.png',image));await click('illustrate');await p.locator('#fiSheet canvas').waitFor();
  a.equal(await p.locator('#fiSheet canvas').evaluate(c=>c.width),4600);await click('fiSpread');await loaded();
  for(let i=0;i<6;i++)await click('spMore');await loaded();
  const native=await p.locator('.sp-detail').evaluate(c=>{
   const g=c.getContext('2d'),v=g.getImageData(0,10,c.width,1).data;
   let sharp=0;for(let k=4;k<v.length;k+=4)if(Math.abs(v[k]-v[k-4])>170)sharp++;
   return {sharp,width:c.width,height:c.height,ratio:sharp/(c.width-1)}
  });
  a(native.width<2000&&native.height<2000);a(native.ratio>.95,'original detail lost '+JSON.stringify(native));
  await drag(.65,.57,.35,.43,'spView');await loaded();a(await at('spView').evaluate(v=>v.scrollLeft>10));
  await click('spDraw');await drag(.35,.33,.55,.62,'spView');await loaded();await click('spSave');await hide('spreadDesk');
  await click('fiKeep');await hide('figDesk');const single=await unpack(await dl('save'));
  a.equal(single.illustration.figures.length,1);a.equal(single.illustration.schema,1);
  console.log('PASS vertical PDF and one-copy original, native detail on 8600px source',native,'pan and single crop');
  a.deepEqual(bad,[]);console.log('PASS Chrome '+browser.version()+', 0 HTTP requests/page errors')
 }catch(e){
  console.error(bad,await p.evaluate(()=>['msg','err','spMsg','spQuality','fiMsg','fiContent'].map(id=>document.getElementById(id)?.textContent?.slice(0,165))));
  await shot('troubleshoot');throw e
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

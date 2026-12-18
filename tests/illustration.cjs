/* Chrome 断网测试。设置 FLORIAN_CHECK 才写出截图和自编样本。 */
const {chromium}=require('playwright'),fs=require('node:fs'),{pathToFileURL}=require('node:url'),path=require('node:path'),a=require('node:assert/strict');
require('../app/edition-core');require('../app/illustration-core');
const dir=process.env.FLORIAN_CHECK,uri=pathToFileURL(path.resolve(__dirname,'../01_史料校译.html')).href;
if(dir)fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
 const desktop={width:1250,height:830},phone={width:360,height:760};
 const context=await browser.newContext({offline:true,acceptDownloads:true,viewport:desktop}),p=await context.newPage();
 const bad=[],dialogs=[];let accept=true;
 p.setDefaultTimeout(6500);p.on('pageerror',e=>bad.push(e.message));
 context.on('request',r=>{if(/^https?:/.test(r.url()))bad.push(r.url())});
 p.on('dialog',d=>{dialogs.push(d.message());return accept?d.accept():d.dismiss()});
 const at=id=>p.locator('#'+id),click=id=>at(id).click(),text=id=>at(id).textContent(),wait=(id,s)=>at(id).filter({hasText:s}).waitFor();
 const pick=(id,s)=>at(id).getByRole('button',{name:s,exact:true});
 const file=(name,buffer)=>({name,buffer,mimeType:'application/octet-stream'});
 const snap=async name=>{if(dir)await p.screenshot({path:path.join(dir,name+'.png')})};
 const enter=async hash=>{await p.goto(uri+hash);await p.waitForFunction(()=>!document.getElementById('open').disabled)};
 const sheet=async()=>p.locator('#fiSheet canvas').waitFor();
 const desk=async()=>{await click('illustrate');await sheet()};
 const dl=async (f,name)=>{
  const [d]=await Promise.all([p.waitForEvent('download'),f()]);
  const data=fs.readFileSync(await d.path());if(name&&dir)fs.writeFileSync(path.join(dir,name),data);return data
 };
 const save=()=>dl(()=>click('save')),unpack=bytes=>Edition.unpack(new Blob([bytes]));
 const load=async (items,fail=false)=>{
  await click('open');await at('sourceFiles').setInputFiles(items);
  await pick('modal','打开所选').click();if(!fail)await at('panel').waitFor({state:'hidden'})
 };
 const draw=async (x=.22,y=.28,w=.35,h=.13)=>{
  await sheet();await click('fiDraw');const r=await at('fiSheet').boundingBox();
  await p.mouse.move(r.x+x*r.width,r.y+y*r.height);await p.mouse.down();
  await p.mouse.move(r.x+(x+w)*r.width,r.y+(y+h)*r.height,{steps:5});await p.mouse.up();
  await wait('fiMsg','已圈图')
 };
 const first=()=>p.locator('.fi-entry').first(),clickEntry=async i=>p.locator('.fi-entry').nth(i).click();
 const count=async(n)=>a.equal(await p.locator('.fi-entry').count(),n);
 try{
  await enter('#illustration');await sheet();await count(2);await snap('desk');
  await p.setViewportSize(phone);await snap('phone');
  a(await at('figDesk').evaluate(el=>el.scrollWidth<=el.clientWidth));
  const ratio=()=>p.locator('.fi-rect').first().evaluate(e=>e.getBoundingClientRect().width/e.parentNode.getBoundingClientRect().width);
  const before=await ratio();await click('fiPlus');a(Math.abs(await ratio()-before)<.001);await click('fiNext');await sheet();
  a.equal(await at('fiPage').inputValue(),'1');await click('fiPrev');await sheet();
  await click('fiFigures');await at('fiContent').getByRole('button',{name:/拱桥/}).first().press('Enter');
  await click('fiIndex');await clickEntry(1);await pick('fiContent','第 2 张 · 校读稿　二橋皆以木為之').click();await sheet();
  a.equal(await at('fiPage').inputValue(),'1');a.equal(await at('fiSource').inputValue(),'二橋皆以木為之');
  await snap('quote-phone');await p.setViewportSize(desktop);
  await at('fiContent').getByRole('button',{name:/已确认.*二橋/}).click();await sheet();
  a.equal(await at('fiPage').inputValue(),'0');await snap('cross-page');
  const pending=await dl(()=>click('fiCite'));a(!pending.toString().includes('木制的'));
  await click('fiBack');await at('fiQuery').fill('木制的');await count(0);
  await at('fiScope').selectOption('全部');await count(1);
  await click('fiCancel');a.equal(await text('dirty'),'');
  const seed=await dl(()=>click('save'),'江桥二式_图文.fedit');
  const seedObj=await unpack(seed);a.equal(seedObj.illustration.links.length,2);
  await click('export');await wait('modal','2 幅图框、2 条关联、2 条判断');
  const plain=await dl(()=>pick('modal','导出仅校译副本').click());
  a.equal(plain.subarray(0,8).toString(),'FLED0001');a.deepEqual((await unpack(plain)).b,seedObj.b);
  await load(file('兼容.fedit',plain));await desk();await click('fiCancel');
  a.equal((await save()).subarray(0,8).toString(),'FLED0001');
  await load(file('完整.fedit',seed));
  console.log('PASS mobile, zoom, keyboard, bidirectional cross-page, pending claim excluded, full vs compatible, cancel without conversion');
  await desk();await draw();await click('fiUndo');await count(2);await click('fiFigures');await wait('fiContent','全书图框 · 2');
  await draw();await pick('fiContent','命名与分组').last().click();await at('fiTitle').fill('桥下水纹');await at('fiGroup').fill('局部');await click('fiUpdate');
  await click('fiToText');await at('fiSourcePage').selectOption('1');await sheet();
  await at('fiSource').evaluate(t=>t.setSelectionRange(0,2));await click('fiAdd');
  await at('fiUnit').selectOption({index:2});await click('fiAll');
  await click('fiKeep');await wait('fiMsg','未登记');
  await at('fibasis').fill('仅取首二字与次段对照，自编测试。');await at('fiChecked').check();
  await p.locator('#fiContent summary').click();await at('fistatement').fill('看不出修建年份。');
  await at('fievidence').fill('水纹没有题年');await at('fiApproved').check();await click('fiRecord');
  await wait('fiContent','水纹没有题年');const card=(await dl(()=>click('fiCite'),'局部_引用卡.txt')).toString();
  a(card.includes('原句 · 校读稿 · 已核　二橋\n')&&card.includes('圖中未記其年')&&card.includes('水纹没有题年'));
  await click('fiKeep');await wait('dirty','有未保存');
  let saved=await save(),v=await unpack(saved);a.equal(v.illustration.figures.length,3);a.equal(v.illustration.links[2].anchors.length,2);
  await wait('dirty','下载待核');accept=false;await click('open');await pick('modal','练习用书').click();await click('close');
  accept=true;a.equal(await text('name'),'江桥二式');await click('downloadChecked');await wait('dirty','已人工核对下载');
  if(dir)fs.writeFileSync(path.join(dir,'江桥二式_含局部引用.fedit'),saved);
  for(let j=0;j<2;j++){
   await load(file('复开.fedit',saved));saved=await save();a.deepEqual((await unpack(saved)).illustration,v.illustration)
  }
  const broken=Buffer.from(saved);broken[108]^=1;await load(file('坏.fedit',broken),true);await wait('err','未通过');await click('close');
  a.deepEqual((await unpack(await save())).illustration,v.illustration);
  console.log('PASS actual drag, undo, group, multi-quote ranges, claim confirmation, quote export, reopen twice and rejected replacement');
  const versions=p.locator('#edition-versions .fr-version');
  await click('editorBackup');await at('edition-auto').check();await versions.first().waitFor();await click('close');
  await desk();await click('fiFigures');await pick('fiContent','命名与分组').last().click();
  await at('fiTitle').fill('下方水纹');await click('fiUpdate');await click('fiKeep');
  await p.evaluate(()=>{
   const add=IDBObjectStore.prototype.add;
   IDBObjectStore.prototype.add=function(...args){
    if(this.name==='versions'){IDBObjectStore.prototype.add=add;throw new DOMException('test','QuotaExceededError')}
    return add.apply(this,args)
   }
  });
  await click('editorBackup');await click('edition-now');await wait('editorVersions','空间不足');a.equal(await versions.count(),1);
  await click('close');await wait('dirty','未保存');await desk();await click('fiIndex');await count(2);
  await at('fiScope').selectOption('需复核');await first().click();await wait('fiContent','图框、分组或名称已变');
  await click('fiRevise');await at('fiChecked').check();await at('fiApproved').check();await click('fiRecord');
  await click('fiKeep');await click('editorBackup');await click('edition-now');await versions.nth(1).waitFor();await click('close');
  await at('zh').fill('只改译文');await desk();await count(3);await click('fiCancel');
  await at('text').fill('上圖一拱');await wait('illustrate','待复核');
  await desk();await count(2);await at('fiScope').selectOption('需复核');await count(1);await first().click();
  await wait('fiContent','上圖一拱跨水');a.equal(await at('fiCite').count(),0);await snap('changed');
  await click('fiCancel');await desk();await clickEntry(0);await click('fiWithdraw');await click('fiKeep');
  await click('editorBackup');await click('edition-now');await versions.nth(2).waitFor();
  await versions.last().getByText('恢复').click();await wait('dirty','从备份恢复');
  const restored=await unpack(await save());a.equal(restored.b.pages[0].units[0].text,'上圖一拱跨水');
  a.deepEqual(restored.illustration,v.illustration);
  await click('arrange');accept=false;await pick('modal','移除').first().click();accept=true;a.match(dialogs.at(-1),/撤回 1 条图文关联/);
  await pick('modal','移除').first().click();const removed=await unpack(await save());a.equal(removed.illustration.links.length,2);
  await desk();await click('fiHistory');await wait('fiContent','原段已移除');await click('fiCancel');
  console.log('PASS translated text preserved source links, stale quote suppressed, 3-version restore, cancel deletion and real removal');
  const src=await browser.newPage({offline:true});await src.setContent('<h1>My bridge</h1><p style="break-before:page">Two</p>');
  const pdf=await src.pdf();await src.close();await load(file('两页.pdf',pdf));await desk();await click('fiNext');await sheet();await draw();
  accept=false;await click('fiKeep');a(await at('figDesk').isVisible());accept=true;await click('fiKeep');
  const full=await save(),obj=await unpack(full);a.equal(obj.illustration.links.length,0);a.equal(obj.illustration.figures.length,1);a.equal(obj.files.length,1);
  await load(file('无字图.fedit',full));await desk();await click('fiIndex');await at('fiScope').selectOption('未关联图');await count(1);await first().click();await sheet();
  a.equal(await at('fiPage').inputValue(),'1');await click('fiCancel');
  const jpg=Buffer.from(await p.evaluate(()=>{
   const c=document.createElement('canvas');c.width=4900;c.height=1700;const d=c.getContext('2d');
   d.fillStyle='#fff';d.fillRect(0,0,4900,1700);d.fillStyle='#254';d.fillRect(430,100,3800,870);return c.toDataURL('image/jpeg').split(',')[1]
  }),'base64');
  await load([file('1.jpg',jpg),file('2.jpg',jpg)]);await desk();await draw();await click('fiNext');await sheet();await draw();await click('fiKeep');
  const duplicate=await save(),dup=await unpack(duplicate);
  a.equal(dup.illustration.pages[1].frame[0],4600);
  a.notEqual(dup.illustration.figures[0].pageId,dup.illustration.figures[1].pageId);
  await load(file('双图.fedit',duplicate));
  // 在清单摘要尚未完成时改稿，下载旧快照不能清除新改动。
  await p.evaluate(()=>{
   const pack=Edition.pack;Edition.pack=async(...args)=>{
    const pending=pack(...args);await new Promise(done=>window.releaseSave=done);Edition.pack=pack;return pending
   }
  });
  const pendingSave=p.waitForEvent('download');await click('save');await at('text').fill('保存期间的新文字');await p.evaluate(()=>window.releaseSave());
  await pendingSave;a.match(await text('dirty'),/未保存/);
  await load(file('原样.fedit',seed));
  const library=await p.context().newPage();library.setDefaultTimeout(6500);
  await library.goto(pathToFileURL(path.resolve(__dirname,'../打开工坊.html')).href);
  await library.locator('#kb-open').click();
  await library.locator('#kb-files').setInputFiles(file('自拟.tsv',Buffer.from('人物\tDorn\t多恩\t航海录\t第 6 页\t船长\t\tSchiff|Hafen\t道恩')));
  await library.locator('#kb-confirm').click();await library.locator('#kb-count').filter({hasText:'1 条材料'}).waitFor();
  await library.close();
  await at('text').fill('Dorn am Hafen.');await at('zh').fill('道恩在港口。');
  await p.locator('#kb-editor > details > summary').click();await click('kb-editor-enable');await wait('kb-editor','船长');
  const copied=await unpack(await dl(()=>click('ka-save-book')));
  a.equal(copied.b.pages[0].units[0].zh,'多恩在港口。');a.equal(await at('zh').inputValue(),'道恩在港口。');
  a.equal(copied.illustration.parentRevision.projectId,seedObj.illustration.projectId);
  a.deepEqual(copied.illustration.links.map(l=>l.state),['需复核','已确认']);
  console.log('PASS simulated quota failure and retry, explicit re-confirm, cross-book UI copy with isolated source and parent revision');
  await p.goto('about:blank');await enter('#han');await at('hp-map').waitFor();await click('hp-keep');
  const han0=await save(),orig=await unpack(han0);a(orig.b.pages[0].units[0].han.cells.length);
  await desk();await draw();await click('fiKeep');
  const han1=await save();a.deepEqual((await unpack(han1)).b,orig.b);
  await load(file('共存.fedit',han1));await at('hp-map').waitFor();await click('hp-cancel');await desk();await wait('fiContent','全书图框 · 1');
  a.deepEqual((await unpack(han1)).b.pages[0].units[0].han,orig.b.pages[0].units[0].han);
  console.log('PASS Chinese cell practice, original page overlay, preserved cell records after full project upgrade');
  a.deepEqual(bad,[]);console.log('PASS two-page PDF, declined upgrade, unlinked figure, high-res duplicate JPG, concurrent save, Chrome '+browser.version()+', 0 HTTP requests/page errors')
 }catch(e){
  console.error(await p.evaluate(()=>['msg','err','fiMsg','fiContent'].map(id=>document.getElementById(id)?.textContent?.slice(0,240))));
  await snap('failed');throw e
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

'use strict';
// 全部使用浏览器画出的两张练习页，不接触本机书籍。
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const link=f=>pathToFileURL(path.join(__dirname,'..',f)).href;
const file=(buffer,name='trial.fedit')=>({name,mimeType:'application/octet-stream',buffer});
(async()=>{
 const channel=process.env.EDGE?'msedge':'chrome',browser=await chromium.launch({channel});
 const p=await browser.newPage({offline:true,viewport:{width:1280,height:850},acceptDownloads:true});
 const errors=[],net=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))net.push(r.url())});p.on('dialog',d=>d.accept());
 p.setDefaultTimeout(18000);
 const l=id=>p.locator('#'+id),clk=id=>l(id).click(),fill=(id,v)=>l(id).fill(v);
 const grab=async id=>{const [d]=await Promise.all([p.waitForEvent('download'),clk(id)]);return fs.readFileSync(await d.path())};
 const done=async(timeout=18000)=>{await p.waitForFunction(()=>!document.getElementById('haltReading'),null,{timeout})};
 const open=async arr=>{await clk('open');await l('sourceFiles').setInputFiles(file(arr));await l('modal').getByRole('button',{name:'打开所选'}).click();await p.waitForFunction(()=>!document.getElementById('panel').open)};
 const query=async(q,mode='wrap')=>{await l('m2-match').selectOption(mode);await fill('m2-q',q);await l('m2-q').press('Enter');return p.locator('#m2-hits .hit').count()};
 try{
  await p.goto(link('打开工坊.html'));await clk('tab2');
  const input=await p.evaluate(async()=>{
   const E=Edition,pdf=await PDFLib.PDFDocument.create();
   for(const words of [['IM ALTEN DORF *)','*) VOR DER ALTEN'],['SCHULE','ΑΛΦΑ ΒΗΤΑ']]){
    const c=document.createElement('canvas');c.width=1200;c.height=480;const g=c.getContext('2d');
    g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.font='bold 82px Georgia';g.fillStyle='#111';
    g.fillText(words[0],95,125);g.fillText(words[1],95,353);
    const img=await pdf.embedPng(c.toDataURL());pdf.addPage([600,240]).drawImage(img,{x:0,y:0,width:600,height:240})
   }
   const data=await pdf.save(),blob=new Blob([data]),pages=[1,2].map(n=>({...E.newPage(0,n),label:String(n+7)}));
   const b={v:1,title:'虚构两页',edition:'试验',terms:'',pages,log:[],files:[{type:'pdf',name:'own.pdf',size:blob.size,sha:await E.digest(data)}]};
   const u=Object.assign(pages[0].units[0],{box:[0,0,1,.49],text:'Im alten Dorf *)',checked:true});
   const f=Object.assign(E.unit('原注',[0,.5,1,.5]),{mark:'*)',parent:u.id,text:'*) Vor der alten',checked:true});
   pages[0].units.push(f);
   const e=Object.assign(pages[1].units[0],{kind:'续注',mark:'无号',parent:f.id,text:'Schule. Wort ἄνϑρωπος.',checked:true,zh:'勿外发',approved:true});
   const pack=async()=>Array.from(new Uint8Array(await (await E.pack(b,[blob])).arrayBuffer()));
   const accepted=await pack();
   e.approved=false;e.checked=false;e.parent='';e.mark='**)';
   return [accepted,await pack()]
  });
  await l('m2-edition').setInputFiles(file(Buffer.from(input[0])));
  await p.waitForFunction(()=>Shelf.snapshot().books[0].selection?.type==='segments');
  assert.equal(await query('alten Schule','exact'),0);assert.equal(await query('alten Schule'),1);
  assert.deepEqual(await p.locator('#m2-hits mark').allTextContents(),['alten','Schule']);
  assert.equal(await p.locator('#m2-evi mark').textContent(),'alten');
  await p.locator('#m2-adjacent button').click();assert.equal(await p.locator('#m2-evi mark').textContent(),'Schule');
  await clk('m2-view');await p.waitForSelector('#m2-facsimile canvas');
  const archive=JSON.parse((await grab('m2-pack')).toString());
  assert.equal(archive.items.length,3);assert.ok(!JSON.stringify(archive).includes('勿外发'));
  assert.equal(await query('ανθρωπος'),0);assert.equal(await query('ανθρωπος','greek'),1);
  assert.equal(await p.locator('#m2-evi mark').textContent(),'ἄνϑρωπος');
  const save=await grab('saveAll');await p.reload();await p.waitForSelector('#m1-paper canvas',{state:'attached'});
  await l('openAll').setInputFiles(file(save,'test.florian'));await p.waitForFunction(()=>document.getElementById('projectMsg').textContent.includes('已恢复项目'));
  assert.equal(await l('m2-match').inputValue(),'greek');
  console.log('PASS linked text split into two unchanged source highlights, no joined export, original Greek and project reload');
  await p.goto(link('01_史料校译.html'));await open(Buffer.from(input[1]));await clk('next');
  await p.waitForFunction(()=>document.getElementById('pageNum').textContent.startsWith('2 /'));
  await clk('crossRead');await done();assert.equal(await p.locator('.link-note').count(),0);
  assert.match(await l('modal').innerText(),/异号/);await clk('close');
  await fill('mark','续上页 *)');await clk('crossRead');await done();await p.locator('.link-note').click();
  await clk('crossRead');await done();assert.equal(await p.locator('#modal .cr-facsimile canvas').count(),2);
  const txt=(await grab('exportChain')).toString('utf8');assert.ok(txt.includes('图 1')&&txt.includes('图 2')&&txt.includes('Vor der alten')&&txt.includes('Schule.'));
  await clk('close');await clk('fineRead');await done();
  assert.equal(await l('fineMode').inputValue(),'auto');assert.match(await l('inkAdvice').innerText(),/原图判断/);
  await l('fineMode').selectOption('1');await done();assert.ok(await l('inkBlock').isHidden());
  await l('fineMode').selectOption('auto');await done();
  assert.equal(await p.locator('.cr-preview input:checked').count(),2);
  await clk('runFine');await done();assert.equal(await p.locator('#fineResult .cr-card').count(),2);
  assert.match(await l('fineControl').innerText(),/整段轻减墨/);
  const comparison=await l('fineControl').innerText();
  await clk('close');const old=await l('text').inputValue();await clk('greekRead');await done();
  for(const [id,v] of [[0,0],[1,0],[2,99000],[3,300]])await fill('greek-'+id,String(v));
  assert.ok(await l('runGreek').isDisabled());assert.match(await l('err').innerText(),/整框/);
  const rect=await l('greekImage').boundingBox();
  await p.mouse.move(rect.x+.04*rect.width,rect.y+.53*rect.height);await p.mouse.down();
  await p.mouse.move(rect.x+.65*rect.width,rect.y+.82*rect.height,{steps:5});await p.mouse.up();
  await clk('runGreek');await done();assert.ok(await p.locator('#greekResults .cr-hellenic').count(),await l('err').textContent());
  assert.match(await l('greekResults').innerText(),/12 路/);
  assert.equal(await p.locator('#greekResults button:has-text("仅替换选中文字")').count(),0);await clk('close');
  assert.equal(await l('text').inputValue(),old);
  await clk('choiceRead');await done();
  // 首次逐词比较须从本地磁盘读取历史德语词表，再跑多路识别。其余交互仍用原时限。
  await clk('runChoice');await done(90000);
  assert.ok(await l('choiceAgainst').isVisible(),await l('err').innerText());
  assert.match(await l('wordView').innerText(),/逐词择优/);
  const choice=await l('choiceDiff').innerText();
  assert.match(choice,/逐字对齐/);assert.match(await l('choiceResult').textContent(),/平均字差/);
  await l('choiceAgainst').selectOption('0');
  assert.equal(await p.locator('.cr-candidate').count(),2);
  if(process.env.FLORIAN_CHECK)await p.screenshot({path:path.join(process.env.FLORIAN_CHECK,'choice.png')});
  await clk('runChoice');await clk('haltReading');await done();
  assert.match(await l('err').innerText(),/已停止/);await clk('close');
  assert.equal(await l('text').inputValue(),old);
  const bundle=await grab('save');await open(bundle);await clk('next');
  await p.waitForFunction(()=>document.getElementById('pageNum').textContent.startsWith('2 /'));
  await clk('choiceRead');await done();assert.equal(await l('choiceDiff').innerText(),choice);assert.doesNotMatch(await l('wordView').innerText(),/旧读数/);await clk('close');
  assert.match(await l('greekRead').textContent(),/1/);assert.match(await l('fineRead').textContent(),/2/);
  await clk('fineRead');await done();assert.equal(await l('fineControl').innerText(),comparison);await clk('close');
  await l('text').evaluate(t=>{t.focus();t.setSelectionRange(t.value.indexOf('ἄ'),t.value.length-1)});
  await clk('greekRead');await done();
  assert.match(await l('greekResults').innerText(),/包含护标读数[\s\S]*词形与语境/);
  const picked=await p.locator('#greekResults .cr-hellenic').first().textContent();
  await p.locator('#greekResults button:has-text("仅替换选中文字")').first().click();
  assert.equal(await l('text').inputValue(),'Schule. Wort '+picked+'.');assert.equal(await l('zh').inputValue(),'勿外发');
  for(const id of ['choiceRead','greekRead','fineRead','crossRead']){
   await p.setViewportSize({width:390,height:840});await clk(id);await done();
   for(const width of [390,320]){
    await p.setViewportSize({width,height:830});
    assert.ok(await l('panel').evaluate(e=>e.scrollWidth<=e.clientWidth+1),id+' overflow at '+width)
   }
   await clk('close')
  }
  await clk('choiceRead');await done();
  const proposed=await p.locator('.cr-candidate .cr-original').first().textContent();
  await p.locator('.cr-candidate').first().getByRole('button',{name:'采用此整段'}).click();
  assert.equal(await l('text').inputValue(),proposed);assert.equal(await l('zh').inputValue(),'勿外发');
  assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
  console.log('PASS conflict and explicit connection, TXTs, row and Greek OCR, saved readings, scoped replacement, narrow screens, HTTP 0',channel);
 }catch(e){
  console.log(await p.evaluate(()=>['err','msg','m2-feedback'].map(id=>document.getElementById(id)?.textContent)),errors,net);
  if(process.env.FLORIAN_CHECK)await p.screenshot({path:path.join(process.env.FLORIAN_CHECK,'debug.png')});throw e
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

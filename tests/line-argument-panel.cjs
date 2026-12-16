'use strict';
// 练习材料与 critical-ui.cjs 相同。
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
  await p.goto(link('01_史料校译.html'));await open(Buffer.from(input[1]));await clk('next');
  await p.waitForFunction(()=>document.getElementById('text').value==='Schule. Wort ἄνϑρωπος.');
  const old=await l('text').inputValue();
  await clk('lineCompare');assert.match(await l('modal').innerText(),/先在本段/);await clk('close');
  await clk('choiceRead');await done();await clk('runChoice');await done(90000);await clk('close');
  await clk('lineCompare');await clk('lineRun');await clk('haltReading');await done();assert.match(await l('err').innerText(),/已停止/);
  assert.equal(await l('lineEvidence').innerText(),'');
  await clk('lineRun');await done(90000);assert(await l('lineSave').count(),await l('err').innerText());
  await l('lineEvidence').locator('summary').click();
  const result=JSON.parse((await grab('lineSave')).toString().replace(/^\ufeff/,''));
  assert(result.pack.lines.length>0);assert(result.pack.lines.some(x=>x.reads.some(t=>t.model==='frk')));
  assert.equal(result.data.source.sha,result.sha);assert.equal(result.kind,'florian-lines-review');
  assert(!JSON.stringify(result).includes('勿外发'));
  if(process.env.FLORIAN_CHECK){
   fs.mkdirSync(process.env.FLORIAN_CHECK,{recursive:true});
   await l('panel').screenshot({path:path.join(process.env.FLORIAN_CHECK,'lines.png')})
  }
  for(const width of [390,320]){
   await p.setViewportSize({width,height:960});
   assert(await l('panel').evaluate(e=>e.scrollWidth<=e.clientWidth+2))
  }
  await clk('close');assert.equal(old,await l('text').inputValue());
  assert.deepEqual(net,[]);assert.deepEqual(errors,[]);console.log('PASS local line OCR, evidence download, unchanged text, stop, narrow widths')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

// 在离线的本机浏览器中使用自编样张。不依赖用户文档或远程模型。
const {chromium}=require('playwright'), fs=require('node:fs'), path=require('node:path');
const {pathToFileURL}=require('node:url'),os=require('node:os'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.argv[2]||fs.mkdtempSync(path.join(os.tmpdir(),'print-check-'));
const browser=process.env.EDGE?'msedge':'chrome';
fs.mkdirSync(out,{recursive:true});
const save=n=>path.join(out,browser+'-'+n);
const lines=['7) Der neue Garten.','Am Montag kam der Bote zum Haus.',
 'Wir haben drei Briefe und ein Buch.','Im Zimmer brennt ein helles Licht.',
 'Eine Blume liegt vor dem Fenster.','Der Wind bewegt die hohen Bäume.',
 'Am Abend geht der Mann nach Hause.','Die kleinen Kinder lesen ein Buch.',
 '12) Neue Blätter.','Band 6, 30 — 40.'];
const fold=s=>s.normalize('NFKC').replaceAll('ſ','s').replace(/\s+/gu,' ').trim();
function distance(a,b){
  let row=Array.from({length:b.length+1},(_,i)=>i);
  for(const x of a){
    const next=[row[0]+1];
    for(let j=0;j<b.length;j++)next[j+1]=Math.min(row[j]+(x===b[j]?0:1),row[j+1]+1,next[j]+1);
    row=next;
  }
  return row[b.length];
}
(async()=>{
 const b=await chromium.launch({channel:browser,headless:true});
 const p=await b.newPage({offline:true,acceptDownloads:true,viewport:{width:1400,height:980}});
 const errs=[],web=[],report={browser,err:errs,web,reads:{}};
 const id=k=>p.locator('#'+k), click=k=>id(k).click(), field=k=>id(k).inputValue();
 const draft=()=>p.evaluate(()=>Reader.snapshot().book.pages[0]);
 const wait=()=>p.waitForFunction(()=>!document.getElementById('m1-ocr').disabled&&!!document.querySelector('#m1-paper canvas'),null,{timeout:95000});
 const choose=async s=>{await p.locator('[data-ink='+s+']').click();await wait()};
 const canvasKey=()=>p.evaluate(async()=>digest(await (await new Promise(r=>document.querySelector('#m1-paper canvas').toBlob(r))).arrayBuffer()));
 const readout=async label=>{
    await click('pr-run');await wait();
    assert.match(await id('pr-msg').innerText(),/双读完成/);
    const texts=await id('m1-proof').locator('textarea').evaluateAll(list=>list.map(e=>e.value));
    const ref=fold(lines.join(' ')),errors=texts.map(t=>distance(ref,fold(t)));
    report.reads[label]={ref,errors,length:ref.length,texts};
    console.log(label,'edits',errors,'reference characters',ref.length);
    assert(texts.length===2&&texts.every(t=>t.length>40));
 };
 const download=async key=>{const [d]=await Promise.all([p.waitForEvent('download'),click(key)]);return d.path()};
 let ok=true,dialogs=[];
 p.on('dialog',d=>{dialogs.push(d.message());return ok?d.accept():d.dismiss()});
 p.on('pageerror',e=>{errs.push(e.message);console.log('ERROR',e.stack?.slice(0,220))});
 p.on('request',q=>{if(/^https?:/.test(q.url()))web.push(q.url())});
 p.setDefaultTimeout(18000);
 try{
  await p.goto(pathToFileURL(path.join(root,'打开工坊.html')).href);await wait();
  const sheets=await p.evaluate(async lines=>{
    await document.fonts.load('36px BookFace');
    const data=[];
    for(let k=0;k<2;k++){
      const c=document.createElement('canvas');c.width=850;c.height=760;
      const ctx=c.getContext('2d');
      const bg=ctx.createLinearGradient(0,0,850,300);
      bg.addColorStop(0,'#e0c7a6');bg.addColorStop(1,'#f8eacb');
      ctx.fillStyle=bg;ctx.fillRect(0,0,850,760);
      ctx.font='36px BookFace, serif';
      if(k===0){
        ctx.save();ctx.transform(-1,0,0,1,850,0);ctx.fillStyle='rgba(42,32,15,.34)';
        lines.slice().reverse().forEach((s,i)=>ctx.fillText(s,60,118+i*59));ctx.restore();
      }
      ctx.fillStyle='#251b11';lines.forEach((s,i)=>ctx.fillText(s,75,97+i*59));
      data.push(c.toDataURL().split(',')[1]);
    }
    return data;
  },lines);
  await id('m1-code').evaluate(e=>e.value='INK-DEMO');
  await id('m1-images').setInputFiles(sheets.map((s,i)=>({name:(i+1)+'.png',mimeType:'image/png',buffer:Buffer.from(s,'base64')})));
  await p.waitForFunction(()=>document.getElementById('m1-currentbook').textContent.includes('INK-DEMO'));await wait();
  const hash=await canvasKey(),original=await draft(),bookHash=await p.evaluate(()=>Reader.snapshot().book.sha256);
  const fromPdf=await download('m1-getsource');
  assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(fromPdf)).digest('hex'),bookHash);
  assert.deepEqual(await p.evaluate(()=>PageInk.snapshot().settings),null);
  await readout('showthrough-original');
  await p.locator('#m1-ink > summary').click();
  const screen=async n=>{
   const region=await id('m1-ink').boundingBox(),paper=await id('m1-paper').boundingBox();
   await id('m1-ink').evaluate(e=>e.scrollIntoView({block:'start'}));await p.waitForTimeout(100);
   const r=await id('m1-ink').boundingBox();
   const h=Math.floor(Math.min(p.viewportSize().height-r.y-1,region.height+paper.height));
   await p.screenshot({path:save(n+'.png'),clip:{x:Math.floor(r.x),y:Math.max(0,Math.floor(r.y)),width:Math.floor(r.width),height:h}});
  };
  await screen('before');await choose('normal');await screen('after');
  assert.equal(await id('pr-adopt-0').isDisabled(),true);
  await readout('showthrough-normal');
  assert.deepEqual(await draft(),original);assert.equal(await canvasKey(),hash);
  await click('ink-auto');await wait();
  assert(await p.evaluate(()=>PageInk.snapshot().settings.cropped));
  await click('ink-peek');assert.equal(await id('ink-peek').getAttribute('aria-pressed'),'true');
  assert.equal(await p.locator('.ink-frame').isVisible(),false);
  await click('ink-peek');assert.equal(await p.locator('.ink-region canvas').isVisible(),true);
  await p.locator('#ink-fine > summary').click();
  const previous=await p.evaluate(()=>PageInk.signature());
  await id('ink-l').fill('99');await id('ink-r').fill('3');await click('ink-set');
  assert.match(await id('ink-hint').innerText(),/无效/);assert.equal(await p.evaluate(()=>PageInk.signature()),previous);
  await p.locator('#ink-fine > summary').click();
  await click('ink-draw');await p.keyboard.press('Escape');assert.equal(await p.evaluate(()=>PageInk.signature()),previous);
  await click('ink-draw');await id('m1-paper').evaluate(e=>e.scrollIntoView({block:'center'}));await p.waitForTimeout(150);
  const a=await id('m1-paper').boundingBox();
  await p.mouse.move(a.x+a.width*.95,a.y+a.height*.93);await p.mouse.down();
  await p.mouse.move(a.x+a.width*.025,a.y+a.height*.04,{steps:4});await p.mouse.up();await wait();
  const box=await p.evaluate(()=>PageInk.bounds());assert(box.every((x,i)=>Math.abs(x-[25,40,950,930][i])<=5));
  await id('m1-layout').selectOption('columns');await id('m1-top').evaluate(e=>{e.value=10;e.dispatchEvent(new Event('input'))});
  const rect=await p.locator('#m1-paper i').first().boundingBox();
  assert(Math.abs(rect.width/a.width-(box[2]-box[0])/1000)<.005);
  await id('m1-layout').selectOption('auto');
  await readout('selected-normal');
  await click('pr-digits');assert.equal(await field('pr-kind'),'number');
  assert(await p.locator('.pr-detail .pr-ink').count()>0);
  const data=JSON.parse(fs.readFileSync(await download('pr-export'),'utf8'));
  assert.equal(data.sha256,bookHash);assert.deepEqual(data.settings.ink.region,box);
  const tokens=data.pairs.flatMap(r=>[r.a,r.b]).filter(t=>t?.box);
  assert(tokens.length>15);
  const [cw,ch]=await p.evaluate(()=>{const c=document.querySelector('#m1-paper canvas');return [c.width,c.height]});
  for(const {box:[l,t,r,b]} of tokens){
    assert(l>=cw*box[0]/1000-2&&r<=cw*box[2]/1000+2&&t>=ch*box[1]/1000-2&&b<=ch*box[3]/1000+2&&r>l&&b>t);
  }
  await p.locator('.pr-panel>details>summary').click();
  ok=false;await click('pr-adopt-0');ok=true;assert.match(dialogs.at(-1),/部分原页/);assert.deepEqual(await draft(),original);
  await click('pr-adopt-0');const adopted=await draft();assert.equal(adopted.ocrSource,data.models[0].text);
  assert(!adopted.checked&&adopted.corrections.at(-1).includes('选区'));
  await choose('strong');assert(await id('pr-adopt-0').isDisabled());await choose('normal');assert(!await id('pr-adopt-0').isDisabled());
  await p.evaluate(()=>{document.querySelector('#pr-run').click();document.querySelector('#pr-stop').click()});await wait();
  assert.match(await id('pr-msg').innerText(),/已停止/);assert.deepEqual(await draft(),adopted);
  assert.equal(await id('pr-export').isVisible(),true);
  await click('ink-reset');await wait();assert.equal(await p.evaluate(()=>PageInk.snapshot().settings),null);
  assert.equal(await canvasKey(),hash);assert.deepEqual(await draft(),adopted);
  await choose('light');await id('m1-lang').selectOption('deu_latf');await click('m1-ocr');await wait();
  assert((await field('m1-ocrText')).length>30);
  await choose('normal');assert(await id('m1-ocrApply').isDisabled());await choose('light');assert(!await id('m1-ocrApply').isDisabled());
  await click('m1-ocrApply');assert((await draft()).corrections.some(s=>s.includes('透印轻度')));
  const saved=await draft(),archive=await download('saveAll');
  await p.evaluate(()=>{document.querySelector('#m1-ocr').click();document.querySelector('#m1-next').click()});await wait();
  assert.equal(await p.evaluate(()=>PageInk.snapshot().settings),null);assert(await id('m1-ocrResult').isHidden());assert(await p.locator('.pr-panel').isHidden());
  await readout('clear-original');await choose('normal');await readout('clear-normal');
  assert.equal(await field('m1-text'),'');
  await p.evaluate(()=>{document.querySelector('#pr-run').click();document.querySelector('#m1-prev').click()});await wait();
  assert.equal(await field('m1-text'),saved.text);assert(await p.locator('.pr-panel').isHidden());
  await id('openAll').setInputFiles(archive);
  await p.waitForFunction(()=>document.querySelector('#projectMsg').textContent.includes('已恢复'));await wait();
  assert.deepEqual(await draft(),saved);assert.equal(await canvasKey(),hash);
  assert.equal(await p.evaluate(()=>Reader.snapshot().book.sha256),bookHash);
  await choose('normal');await click('ink-auto');await wait();
  await id('notice').waitFor({state:'hidden'});
  for(const width of [390,320]){
   await p.setViewportSize({width,height:880});await screen('narrow-'+width);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert(await p.evaluate(()=>[...document.querySelectorAll('#m1-ink button,#ink-fine summary')].every(b=>!b.getClientRects().length||b.getBoundingClientRect().height>=44)));
  }
  assert.deepEqual(errs,[]);assert.deepEqual(web,[]);
  fs.writeFileSync(save('ink.json'),JSON.stringify(report,null,2));
  console.log('PASS',browser,'bounds, digit review, original, stale state, cancel, single and paired OCR, project reload, narrow, no external requests');
 }catch(e){await p.screenshot({path:save('ink-failure.png')});throw e}finally{await b.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});

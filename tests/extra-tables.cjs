// Offline character coverage, joining, exact output and narrow layouts on the self-contained table.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dir=process.argv[2]?path.resolve(process.argv[2]):fs.mkdtempSync(path.join(os.tmpdir(),'florian-extra-')),channel=process.env.EDGE?'msedge':'chrome';
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel});
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1360,height:920}});
  p.setDefaultTimeout(6000);
  const errors=[],traffic=[];
  p.on('request',r=>{if(/^https?:/.test(r.url()))traffic.push(r.url())});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'||/font|OTS/i.test(m.text())&&m.type()==='warning')errors.push(m.text().slice(0,220))});
  await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async v=>{window.mockCopied=v}}}));
  const page=pathToFileURL(path.join(root,'字形对照.html')).href;
  await p.goto(page+'#ara');await p.waitForSelector('.gx-joining');
  const totals=await p.evaluate(async()=>{
    const {data,chars,entry,glyphFace,kana,type}=LetterData,coverage={};
    const failures=[];
    for(const [k,row] of Object.entries(data)){
      coverage[k]=[chars(k).length,entry(k).length,row.links.length];
      for(const g of entry(k))for(const f of row.faces){
        const id=glyphFace(g,f);if(!id||!type[id])failures.push([k,f,g])
      }
    }
    for(const name of Object.keys(type))await document.fonts.load('24px '+name);
    return {coverage,failures,loaded:[...document.fonts].filter(f=>f.status==='loaded').length,kana:kana.size};
  });
  console.log(channel,JSON.stringify(totals));assert.equal(Object.keys(totals.coverage).length,17);assert.deepEqual(totals.failures,[]);assert.equal(totals.kana,265);assert.equal(totals.loaded,18);
  const samples={ara:'ك',fas:'ی',ell:'ἄ',chi:'髮',kor:'ㆁ'};
  const set=async code=>p.locator('[data-lang='+code+']').click();
  const search=p.locator('#gx-search');
  for(const [k,g] of Object.entries(samples)){
    await set(k);await p.evaluate(()=>document.fonts.ready);
    if(k==='ara'||k==='fas')assert.equal(await p.locator('.gx-joining>div').count(),4);
    assert(await p.locator('#gx-mode').isHidden());
    await p.evaluate(()=>window.scrollTo(0,0));await p.screenshot({path:path.join(dir,channel+'-extra-'+k+'.png')});
    await search.fill('U+'+g.codePointAt(0).toString(16).toUpperCase().padStart(4,'0'));
    await p.locator('[data-glyph="'+g+'"]').first().click();await p.locator('.gx-action').first().click();
    assert.equal(await p.evaluate(()=>window.mockCopied),g,k);
    if(k==='chi')assert.match(await p.locator('.gx-more').textContent(),/补充字体/);
  }
  await set('fas');await search.fill('U+200C');await p.locator('#insertZwnj').click();
  assert.equal(await p.evaluate(()=>mockCopied),'\u200c');
  await p.locator('[data-group=num]').click();assert.equal(await p.locator('.gx-grid button').count(),30);
  await p.locator('[data-glyph="۴"]').click();assert.equal(await p.locator('.gx-uc').textContent(),'U+06F4');
  await search.fill('U+FFFF');assert.equal(await p.locator('.gx-key').count(),0);assert.equal(await p.locator('.gx-action').count(),0);
  for(const w of [320,390,851]){
   await p.setViewportSize({width:w,height:850});
   const widths=await p.evaluate(async codes=>{
    const r={};
    for(const k of codes){
      document.querySelector('[data-lang='+k+']').click();
      for(const tab of document.querySelectorAll('.gx-tabs button')){
        tab.click();await document.fonts.ready;
        const over=document.documentElement.scrollWidth-innerWidth;
        if(over>0)r[k+'_'+tab.dataset.group]=over
      }
    }return r
   },Object.keys(samples));assert.deepEqual(widths,{},'overflow '+w+' '+JSON.stringify(widths));
   await set('fas');await p.evaluate(()=>window.scrollTo(0,0));await p.screenshot({path:path.join(dir,channel+'-extra-narrow-'+w+'.png')});
  }
  const embedded=await p.evaluate(()=>{
    const host=document.createElement('div');document.body.append(host);const history=[];
    const mini=GlyphView.mount(host,{apply:value=>history.push(value),lang:'fas'});
    for(const [k,ch] of [['ara','ب'],['fas','\u200c'],['chi','發'],['ell','ἅ'],['kor','강']]){
      mini.choose(k);
      host.querySelector('[data-glyph="'+ch+'"]').click();host.querySelector('.gx-action').click();
    }
    return history
  });
  assert.deepEqual(embedded,['ب','\u200c','發','ἅ','강']);assert.deepEqual(errors,[]);assert.deepEqual(traffic,[]);
  console.log('PASS: fonts, direction, ZWNJ, Unicode search, selection, offline, 320/390/851 px');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

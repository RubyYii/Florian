// node tests/rtl.cjs [screenshot directory]. Offline browser, self-written samples only.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib'),{chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),out=process.argv[2],channel=process.env.EDGE?'msedge':'chrome';
global.window={FlorianOCR:{}};
require('../app/vendor/lang/fas.js');
const raw=zlib.gunzipSync(Buffer.from(window.FlorianOCR.fas,'base64'));
assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'db1c0a91208aff00d3cf1ed2c1d23f76419afd5f024688b4f71adc3f2ce4a505');
delete global.window;
const examples={
 ara:['مدينة القاهرة','مكتبة المدينة','مدينة القاهرة عام ٢٠٢٦','مكتبة المدينة عام ١٩٣٥','عام 2026'],
 fas:['شهر تهران','کتاب فارسی','شهر تهران در سال ۱۴۰۵','کتاب فارسی در سال ۱۳۲۰','سال 2026']
};
async function run(){
 const browser=await chromium.launch({channel});
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1390,height:940},acceptDownloads:true}),errors=[];
  p.setDefaultTimeout(12000);
  p.on('dialog',d=>d.accept());p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  const find=s=>p.locator(s),item=id=>find('#m1-'+id),val=id=>item(id).inputValue();
  async function shot(name,selector){
   if(!out)return;
   fs.mkdirSync(out,{recursive:true});
   await find(selector).evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().top-145));
   await p.screenshot({path:path.join(out,channel+'-'+name+'.png')})
  }
  const download=async el=>{
   const [d]=await Promise.all([p.waitForEvent('download'),el.click()]);
   return fs.readFileSync(await d.path())
  };
  const select=(a,b)=>item('text').evaluate((t,[a,b])=>{t.focus();t.setSelectionRange(a,b)},[a,b]);
  const key=g=>find('#arabicBoard [data-char="'+g+'"]').first();
  await p.goto(pathToFileURL(path.join(root,'打开工坊.html')).href+'#1');
  await find('#m1-paper canvas').waitFor();
  for(const [lang,v] of Object.entries(examples)){
   // Two clearly separated columns. Never assert that OCR can recover every digit or font.
   const image=await p.evaluate(v=>{
    const c=document.createElement('canvas');c.width=1440;c.height=655;
    const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);
    g.font='54px Arial';g.direction='rtl';g.textAlign='right';g.fillStyle='black';
    g.fillText(v[0],1400,110);g.fillText(v[1],675,110);
    g.fillText(v[2],1400,260);g.fillText(v[3],675,260);
    g.fillText(v[4],1400,410);g.fillText(v[4],675,410);
    return c.toDataURL().split(',')[1]
   },v);
   await item('images').setInputFiles({name:lang+'.png',mimeType:'image/png',buffer:Buffer.from(image,'base64')});
   await item('sourceLabel').filter({hasText:lang+'.pdf'}).waitFor();
   await find('#m1-paper canvas').waitFor();
   await item('lang').selectOption(lang);await item('layout').selectOption('columns');
   assert.equal(await find('#refLanguage').inputValue(),lang);
   assert.match(await item('cutInfo').innerText(),/先右后左/);
   assert.equal(await item('text').getAttribute('dir'),'rtl');
   await item('ocr').click();await item('ocrText').waitFor({timeout:60000});
   const read=await val('ocrText'),[right,left]=read.split('\n\n');
   console.log(channel,lang,JSON.stringify(read));
   assert.ok(right.includes(v[0])&&left.includes(v[1])&&right.includes('2026')&&left.includes('2026'));
   assert.equal(await item('ocrText').getAttribute('lang'),lang==='ara'?'ar':'fa');
   if(/[0-9][٠-٩]|[٠-٩][0-9]/.test(read))assert.match(await item('ocrMsg').innerText(),/混用/);
   assert.equal(await item('ocrText').getAttribute('dir'),'rtl');
   assert.equal(await val('text'),'');
   await item('ocrApply').click();assert.equal(await val('text'),read);
   assert.equal(await item('first').textContent(),read);
   await shot(lang+'-read','#m1-original');
   await find('#alphabet').evaluate(d=>d.open=true);
   assert.ok(await find('#arabicBoard').isVisible()&&await find('#transcriptBoard').isHidden());
   assert.equal(await find('#scriptSources a').count(),2);
   await shot(lang+'-board','#arabicBoard');
   if(lang==='ara'){
    await item('text').fill('کتاب یوم ۱۲۳');await select(0,1);await key('ك').click();await select(5,6);await key('ي').click();
    assert.equal(await val('text'),'كتاب يوم ۱۲۳');
    await select(9,10);await key('١').click();assert.equal(await val('text'),'كتاب يوم ١۲۳');
   }
  }
  for(const ch of 'پچژگ')assert.ok(await key(ch).isVisible());
  await item('text').fill('مي روم كتاب ۱۴۰۵ 2026');await select(1,2);await key('ی').press('Enter');
  await select(2,3);await find('#insertZwnj').click();await select(7,8);await key('ک').click();
  const expected='می\u200cروم کتاب ۱۴۰۵ 2026';
  assert.equal(await val('text'),expected);
  assert.match(await item('log').textContent(),/U\+200C/);
  await select(0,2);await find('#insertZwnj').click();assert.equal(await val('text'),expected);
  await select(0,0);await key('گ').click();assert.equal(await val('text'),expected);
  await select(13,13);await find('#insertZwnj').click();assert.equal(await val('text'),expected);
  await item('text').fill(expected.replace('\u200c',''));await select(2,2);await find('#insertZwnj').click();
  assert.equal(await val('text'),expected);
  const html=(await download(item('html'))).toString('utf8');
  assert.ok(html.includes('<p dir="auto">'+expected+'</p>'));
  assert.ok((await download(item('txt'))).toString('utf8').includes(expected));
  const bundle=await download(find('#saveAll'));
  await item('lang').selectOption('deu');
  assert.match(await item('cutInfo').innerText(),/先左后右/);
  assert.ok(await find('#arabicBoard').isHidden()&&await find('#transcriptBoard').isVisible());
  await item('text').fill('Neuer Text');assert.equal(await item('text').evaluate(e=>getComputedStyle(e).direction),'ltr');
  await find('#openAll').setInputFiles({name:'rtl.florian',mimeType:'application/octet-stream',buffer:bundle});
  await find('#projectMsg').filter({hasText:'已恢复'}).waitFor();
  assert.equal(await val('text'),expected);
  assert.equal(await item('text').evaluate(t=>getComputedStyle(t).direction),'rtl');
  await item('lang').selectOption('fas');await find('#alphabet').evaluate(d=>d.open=true);
  if(out)await find('#notice').waitFor({state:'hidden'});
  for(const width of [390,320]){
   await p.setViewportSize({width,height:875});
   await shot('board-'+width,'#arabicBoard');
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll('#arabicBoard button')].every(e=>e.getBoundingClientRect().right<=innerWidth+1&&e.getBoundingClientRect().left>=-1)))
  }
  assert.deepEqual(errors,[]);console.log('PASS '+channel+' local OCR, RTL, direction change, digits, replacements, ZWNJ, export, recovery, 390/320 px')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(String(e.stack).slice(0,900));process.exitCode=1});

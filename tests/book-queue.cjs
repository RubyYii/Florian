// 分批识别仅使用自编样本。离线模拟检查进度交接与异常；真实 OCR 结果单独报告。
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),out=process.argv[2]?path.resolve(process.argv[2]):fs.mkdtempSync(path.join(os.tmpdir(),'florian-q-'));
const channel=process.env.EDGE?'msedge':'chrome';
fs.mkdirSync(out,{recursive:true});
const file=s=>path.join(out,channel+'-'+s);
const collapse=s=>s.replace(/\s+/gu,' ').trim(),fold=s=>collapse(s.normalize('NFKC').replaceAll('ſ','s'));
function distance(a,b){
 const x=Array.from(a),y=Array.from(b);let row=Array.from({length:y.length+1},(_,i)=>i);
 for(const g of x){const next=[row[0]+1];for(let i=0;i<y.length;i++)next[i+1]=Math.min(row[i]+(g===y[i]?0:1),row[i+1]+1,next[i]+1);row=next}
 return row.at(-1)
}
(async()=>{
 const browser=await chromium.launch({channel}),p=await browser.newPage({offline:true,viewport:{width:1180,height:780}}),traffic=[],errors=[];
 p.setDefaultTimeout(15000);p.on('dialog',d=>d.accept());p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))traffic.push(r.url())});
 const click=k=>p.locator('#bq-'+k).click(),fill=(k,v)=>p.locator('#bq-'+k).fill(String(v));
 const idle=()=>p.waitForFunction(()=>!driver.busy(),null,{timeout:90000});
 const get=()=>p.evaluate(()=>({queue:data.queue,calls,candidates:Object.keys(candidates),marks:data.queue.marks,manual,visited,errors:data.queue.errors}));
 async function setup(saved){
  await p.goto(pathToFileURL(path.join(root,'使用帮助.html')).href);
  await p.setContent('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><main style="margin:14px auto;max-width:1100px;padding:0 12px"><section id="module1"><div id="testHost"></div><div style="display:flex;flex-wrap:wrap;gap:8px"><button id="m1-ocr">识别本页 OCR</button><button id="pr-run">德文花体双读</button></div></section></main>');
  await p.addStyleTag({content:'body{margin:0;font-family:system-ui;background:#f7f5ed}button,select,input{color:#173c31;border:1px solid #b8c9c4;background:#fff;border-radius:4px}button{min-height:36px}'});
  for(const css of ['app/vendor/glyph-faces.css','app/workbench.css','app/book-queue.css'])await p.addStyleTag({path:path.join(root,css)});
  for(const script of ['app/script-proof.js','app/ocr-engine.js','app/book-queue.js'])await p.addScriptTag({path:path.join(root,script)});
  await p.evaluate(s=>{
   const pages=Array.from({length:500},(_,i)=>({pdf:i+1,text:i===2?'已有转写':'',checked:i===1}));
   window.data={book:{sha256:'a'.repeat(64),pages},index:0,queue:s?.queue||{}};
   window.candidates=s?.candidates||{4:true};window.calls=[];window.manual=0;window.visited=null;window.actual=FrakturEngine;
   for(const id of ['m1-ocr','pr-run'])document.getElementById(id).onclick=()=>manual++;
   window.FrakturEngine={async run(c,{models,signal}){
    const n=c.page;calls.push(n);
    if(n===5&&!window.allow5)await new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('已暂停')), {once:true}));
    if(n===6&&!window.allow6)throw Error('本页读取失败');
    if(n===7&&!window.allow7)return models.map(code=>({code,text:''}));
    if(n===8&&!window.allow8)data.book.pages[7].checked=true;
    return models.map(code=>({code,text:'测试候选 '+n,words:[]}))
   }};
   window.adapter={
    get:()=>data,set:q=>{if(!BookQueue.validate(q,data.book.pages.length))throw Error('进度无效');data.queue=q;window.driver?.refresh()},
    has:n=>!!candidates[n],jump:n=>{visited=n},
    async canvas(n){return {page:n}},
    async result(n,results,settings){
     if(candidates[n]||data.book.pages[n-1].checked)throw Error('覆盖已有结果');
     if(n===9&&!window.allow9)return false;
     candidates[n]={results,settings};return true
    }
   };
   window.driver=BookQueue.mount(document.getElementById('testHost'),adapter);
   document.getElementById('bq-desk').open=true
  },saved);
 }
 try{
  await setup(null);
  const rejected=await p.evaluate(()=>{
   const v={v:1,from:1,to:5,model:'dual',layout:'auto',top:0,mid:50,skip:true,marks:'PPPPP',errors:[]};
   const invalid=[null,[],{bad:true},{...v,to:501},{...v,model:'constructor'},{...v,model:'custom'},{...v,layout:'left'},{...v,marks:'PPPPF'},{...v,marks:'PPPPF',errors:[[5,'错'],[5,'错']]},{...v,marks:'PPPPF',errors:[[1,'错']]},{...v,skip:'false'},{...v,top:Infinity},{...v,marks:'PPPPP\n'}];
   return [BookQueue.validate({},500),BookQueue.validate(v,500),invalid.filter(q=>BookQueue.validate(q,500)).length]
  });assert.deepEqual(rejected,[true,true,0]);
  await click('whole');assert.equal(await p.inputValue('#bq-to'),'500');
  await fill('to',501);await click('start');assert.equal((await get()).calls.length,0);
  await fill('to',10);await p.evaluate(()=>document.getElementById('m1-ocr').disabled=true);
  await click('start');assert.equal((await get()).calls.length,0);
  await p.evaluate(()=>document.getElementById('m1-ocr').disabled=false);
  await click('start');await p.waitForFunction(()=>driver.busy()&&calls.at(-1)===5);
  await p.evaluate(()=>{document.getElementById('m1-ocr').click();document.getElementById('pr-run').click()});
  assert.equal((await get()).manual,0);await click('pause');await idle();
  const stopped=await get();assert.equal(stopped.marks,'DVTC'+'P'.repeat(6));assert.deepEqual(stopped.calls,[1,5]);
  const saved=await p.evaluate(()=>JSON.parse(JSON.stringify({queue:data.queue,candidates})));
  await setup(saved);await p.waitForTimeout(140);assert.deepEqual((await get()).calls,[]);
  await fill('from',6);await p.selectOption('#bq-model','eng');
  await p.evaluate(()=>window.allow5=true);await click('resume');await idle();
  assert.equal(await p.inputValue('#bq-from'),'1');assert.equal(await p.inputValue('#bq-model'),'dual');
  const after=await get();assert.deepEqual(after.calls,[5,6,7,8,9,10]);assert.equal(after.marks,'DVTCDFFVFD');
  assert.deepEqual(after.errors.map(e=>e[0]),[6,7,9]);await click('jump');assert.equal((await get()).visited,6);
  await p.screenshot({path:file('queue.png')});
  for(const width of [390,320]){
   await p.setViewportSize({width,height:840});await p.screenshot({path:file('queue-'+width+'.png'),fullPage:true});
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  await p.evaluate(()=>window.allow6=true);await click('retry');await idle();
  assert.equal((await get()).marks,'DVTCDDFVFD');assert.equal((await get()).calls.at(-1),6);
  await fill('from',1);await fill('to',4);await p.uncheck('#bq-skip');await p.selectOption('#bq-model','deu');await p.selectOption('#bq-layout','columns');await fill('top',8);await fill('mid',47.5);
  await click('start');await idle();assert.equal((await get()).marks,'CVDC');
  assert.deepEqual(await p.evaluate(()=>[data.book.pages[2].text,candidates[3].results.length,candidates[3].results[0].code,candidates[3].settings]),['已有转写',1,'deu',{layout:'columns',top:8,mid:47.5}]);
  await p.evaluate(()=>{document.getElementById('m1-ocr').click();document.getElementById('pr-run').click()});assert.equal((await get()).manual,2);
  await p.evaluate(()=>{window.allow7=true;window.allow8=true;window.allow9=true});
  await click('whole');await click('start');await idle();const many=await get();
  assert.equal(many.marks.length,500);assert.equal(many.marks.slice(0,10),'CVCCCCDVDC');assert.equal(many.marks.slice(10),'D'.repeat(490));
  assert.equal(many.candidates.length,498);
  // 针对刚换书或暂停而未完成的旧渲染，后到画布不能写回。
  await p.evaluate(()=>{
   data.book={sha256:'c'.repeat(64),pages:[{pdf:1,text:'',checked:false}]};data.queue={};window.candidates={};
   driver.refresh();adapter.canvas=()=>new Promise(resolve=>window.finishOld=resolve)
  });
  await click('start');await p.waitForFunction(()=>!!window.finishOld);
  await p.evaluate(()=>{
   driver.cancel();data.book={sha256:'d'.repeat(64),pages:[{pdf:1,text:'',checked:false}]};data.queue={};driver.refresh();
   finishOld({page:1})
  });
  assert.deepEqual((await get()).candidates,[]);assert.deepEqual((await get()).queue,{});
  console.log('PASS simulated 500 pages, pause, JSON reload, explicit resume, skips, failure/retry, immutable drafts, mutual locks and narrow widths');
  const drafts=[
   ['Am Fluß ſtanden drei alte Weiden.','Karl trug den Korb zum kleinen Boot.','Ein weißer Vogel flog nach Norden.','Die Fähre kam erſt am Abend zurück.'],
   ['Der Brief aus Leipzig','Am 17. Juni 1842 traf die Nachricht ein.','Frau Reuter öffnete das blaue Heft.','Sie fand den Namen Müller nicht.'],
   ['Im Garten lag ein rotes Blatt.','Auf der Bank ſaß ein müder Reiſender.','Mit ruhiger Hand ſchrieb er den Ort auf.','Morgen wollte er weiterziehen.']
  ];
  await p.setViewportSize({width:1180,height:780});
  await p.evaluate(async lines=>{
   await document.fonts.load('36px BookFace',lines.flat().join(' '));
   if(!document.fonts.check('36px BookFace'))throw Error('缺字库');
   data.book={sha256:'b'.repeat(64),pages:lines.map((_,i)=>({pdf:i+1,text:'',checked:false}))};data.queue={};
   window.candidates={};driver.refresh();window.FrakturEngine=actual;
   adapter.canvas=async page=>{
    const c=document.createElement('canvas'),ctx=c.getContext('2d');c.width=1060;c.height=340;
    ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='black';ctx.font='36px BookFace';
    lines[page-1].forEach((line,i)=>ctx.fillText(line,34,58+66*i));return c
   }
  },drafts);
  await click('start');await idle();const real=await get();assert.equal(real.marks,'DDD',JSON.stringify(real.errors));
  const outputs=await p.evaluate(()=>candidates);
  const scores=drafts.map((lines,i)=>{
   const orig=lines.join('\n'),reference=collapse(orig),text=fold(orig);
   const readings=outputs[i+1].results.map(({code,text:read,ms})=>({code,read,ms,rawEdits:distance(reference,collapse(read)),edits:distance(text,fold(read))}));
   return {pdf:i+1,reference,chars:Array.from(reference).length,normalizedChars:Array.from(text).length,readings}
  });
  const totals=scores[0].readings.map(({code},k)=>{
   const rawEdits=scores.reduce((s,t)=>s+t.readings[k].rawEdits,0),chars=scores.reduce((s,t)=>s+t.chars,0);
   const edits=scores.reduce((s,t)=>s+t.readings[k].edits,0),normalizedChars=scores.reduce((s,t)=>s+t.normalizedChars,0);
   return {code,rawEdits,chars,rawCER:rawEdits/chars,edits,normalizedChars,normalizedCER:edits/normalizedChars}
  });
  assert.deepEqual(errors,[]);assert.deepEqual(traffic,[]);
  fs.writeFileSync(file('queue.json'),JSON.stringify({simulated:{pages:500,stopped,after,marks:many.marks},scope:'三页自编德文，36px BookFace 清晰印刷体。raw 合并空白，normalized 另加 NFKC 和长 ſ 转 s。仅此样本，不能代表旧书或手稿。',totals,scores,errors,traffic},null,2));
  console.log('PASS real OCR on 3 generated pages',JSON.stringify(totals))
 }catch(e){console.log(errors,traffic);await p.screenshot({path:file('queue-debug.png'),timeout:2000}).catch(()=>{});throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

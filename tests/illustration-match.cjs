/* 本机断网测试，只用自编字句和图。FLORIAN_CHECK 指定可选的输出目录。 */
const a=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
require('../app/edition-core');require('../app/illustration-core');require('../app/illustration-match');
const M=IllustrationMatch,src=pathToFileURL(path.resolve(__dirname,'../01_史料校译.html')).href;
const dir=process.env.FLORIAN_CHECK;
if(dir)fs.mkdirSync(dir,{recursive:true});
function unitTests(){
 const samples=['𠀀\u{e0100}石色白不產山北','或曰白石，色青。','青石相傳生於西原','土產不多','松木未產於此','上圖無足每入水中則止','\r\n甲，乙。','有生產之說','此乃物產之圖'];
 for(const s of samples){
  const rows=M.clauses(s);
  for(const v of rows){
   a.equal(s.slice(v.start,v.end),v.quote);
   const t=new Intl.Segmenter('zh',{granularity:'grapheme'}).segment(s);
   a.equal(t.containing(v.start).index,v.start);
   if(v.end!==s.length)a.equal(t.containing(v.end).index,v.end)
  }
 }
 a.equal(M.clauses(samples[0])[1].quote,'不產山北');
 a.equal(M.clauses('白石未產於此')[1].quote,'未產於此');
 a.equal(M.clauses(samples[7]).length,1);a.equal(M.clauses(samples[8]).length,1);
 a.match(M.cues('不產山北').join(''),/产地/);a.match(M.cues('每入水中則止').join(''),/条件/);
 a.match(M.cues('或曰其葉皆青').join(''),/引述.*范围.*代词.*颜色/);
 const data=new Uint8ClampedArray(512*384*4).fill(255);
 a.deepEqual(M.regions(data,512,384),[]);
 for(let i=0;i<384;i++)for(let j=0;j<512;j++){
  const x=j-186,y=i-124;
  if((x*x/2+y*y)<2200||j>=375&&j<391&&i>70&&i<300&&i%25>4)data.fill(20,(i*512+j)*4,(i*512+j)*4+3)
 }
 const rows=M.regions(data,512,384,[[720000,150000,780000,840000]]);
 a.equal(rows.length,1);a(M.iou(rows[0],[232000,199000,490000,448000])>.65);
 a.equal(M.regions(data,512,384,[[720000,150000,780000,840000],[190000,160000,540000,500000]]).length,0);
 const items=[{n:1,rect:[290000,410000,490000,610000]},{n:2,rect:[550000,310000,750000,570000]}];
 const box=[.47,.17,.03,.13],group=M.block(box,[[[460000,140000,510000,320000],[315000,140000,355000,320000]]]);
 a.equal(M.rank(items,box,1000,800)[0].n,2);a.equal(M.rank(items,box,1000,800,group)[0].n,1);
 a.equal(M.rank(items,[0,0,1,1],1000,800)[0].dist,null);
 console.log('PASS Unicode offsets, negation, speech, blank and excluded regions, group vs distance')
}
async function browserTests(){
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
 const ctx=await b.newContext({offline:true,acceptDownloads:true,viewport:{width:1270,height:840}}),bad=[];
 const p=await ctx.newPage(),at=id=>p.locator('#'+id),click=id=>at(id).click(),wait=id=>at(id).waitFor(),hide=id=>at(id).waitFor({state:'hidden'});
 let accept=true;
 p.on('pageerror',e=>bad.push(e.message));p.on('dialog',d=>accept?d.accept():d.dismiss());
 ctx.on('request',r=>{if(/^https?:/.test(r.url()))bad.push(r.url())});
 p.setDefaultTimeout(16000);
 const snap=async n=>{if(dir){await p.waitForTimeout(100);await p.screenshot({path:path.join(dir,n+'.png')})}};
 const canvas=()=>p.locator('#fiSheet canvas').waitFor(),ready=()=>p.locator('#imDesk[data-ready]').waitFor(),open=async()=>{await canvas();await click('fiMatch');await ready()};
 const dl=async(id,f)=>{const [d]=await Promise.all([p.waitForEvent('download'),click(id)]);const bytes=fs.readFileSync(await d.path());if(f&&dir)fs.writeFileSync(path.join(dir,f),bytes);return bytes};
 const file=buffer=>({name:'自编复验.fedit',mimeType:'application/octet-stream',buffer});
 try{
  await p.goto(src+'#illustration');await canvas();await click('fiMatch');await wait('imClose');
  await p.keyboard.press('Escape');await hide('imDesk');a(await at('figDesk').isVisible());a(await at('fiUndo').isDisabled());
  // 分栏失败仍可选现有框，不能产生臆造框或修改旧判词。
  await p.evaluate(()=>{window.oldFind=HanPicture.find;HanPicture.find=async()=>{throw Error('模拟分栏失败')}});
  await open();a.equal(await p.locator('.im-card').count(),2);a.match(await at('imStatus').textContent(),/未完成/);
  a(await at('imUse').isDisabled());await p.locator('.im-card').first().click();a(await at('imKeep').isDisabled());
  await p.locator('.im-card').last().click();await click('imUse');await hide('imDesk');
  a.match(await at('fiFigures').textContent(),/2/);a(!(await at('fiChecked').isChecked()));a.equal(await at('fistatement').inputValue(),'');
  await at('fibasis').fill('保留这份未登记草稿');await open();await p.locator('.im-card').first().click();accept=false;await click('imUse');await hide('imDesk');
  a.equal(await at('fibasis').inputValue(),'保留这份未登记草稿');accept=true;await click('fiCancel');
  await p.evaluate(()=>{HanPicture.find=window.oldFind});
  // 只载入当前原文。译稿、备注、图框题名和词条不会进入练习。
  await p.evaluate(()=>{
   const c=document.createElement('canvas');c.width=480;c.height=330;
   const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#124230';ctx.fillRect(94,80,157,155);
   window.out=[];
   window.showMatch=(empty=false)=>IllustrationMatch.open({sheet:c,page:1,ref:{sha256:'hash-not-in-exercise',physicalPage:1,occurrence:1},
    units:[{id:'u1',box:[.68,.1,.06,.7],witness:empty?'':'𠮷石甚青不產此地',text:empty?'':'修订稿',zh:'译稿暗记',ready:false}],
    figures:[],save:(v,n)=>window.out.push({v,n})});
   window.showMatch()
  });
  await ready();a.equal(await p.locator('.im-card').count(),1);
  await p.getByRole('button',{name:'不產此地',exact:true}).click();await p.locator('.im-card').click();
  await p.locator('#imStudy summary').click();await at('imCredit').fill('</script><img src=x onerror=alert(9)>');await click('imExport');await click('imKey');
  const [html,key]=await p.evaluate(()=>Promise.all(out.map(({v})=>v.text())));
  a(!html.includes('hash-not-in-exercise'));a(!/修订稿|译稿暗记|<img src=x/.test(html));a.equal(JSON.parse(key).layer,'witness');a.equal(JSON.parse(key).start,5);
  a.equal(JSON.parse(key).quote,'不產此地');a(html.includes(JSON.parse(key).trial));
  await click('imClose');await hide('imDesk');await p.evaluate(()=>{window.showMatch(true)});await ready();
  a(await at('imUnit').isHidden());await click('imDraw');await p.keyboard.press('Escape');a(await at('imDesk').isVisible());
  const mark=async(size)=>{
   await click('imDraw');const r=await at('imPaper').boundingBox();
   await p.mouse.move(r.x+r.width*.4,r.y+r.height*.5);await p.mouse.down();
   await p.mouse.move(r.x+r.width*(.4-size),r.y+r.height*(.5-size),{steps:5});await p.mouse.up()
  };
  await mark(.001);a.match(await at('imStatus').textContent(),/太小/);await mark(.15);await wait('imErase');
  a.equal(await p.locator('.im-manual[aria-pressed="true"]').count(),1);
  await click('imErase');a.equal(await p.locator('.im-manual').count(),0);
  await p.locator('.im-card').first().click();a(await at('imUse').isDisabled());a(await at('imExport').isDisabled());a(await at('imKeep').isEnabled());await click('imClose');
  console.log('PASS escape and retry, model failure, existing frames, unsaved form, witness offsets, escaped credit and no source text');
  await p.goto(src+'?match#spread');await p.locator('#spQuality').filter({hasText:'原件局部'}).waitFor({state:'attached'});
  await click('spClose');await hide('spreadDesk');await at('fiPage').selectOption('3');await open();
  await at('imCut').selectOption('0');await wait('imSwitch');a.equal(await p.locator('.im-seam').count(),1);
  a(await at('imKeep').isDisabled());a(await at('imUse').isEnabled());
  await snap('跨页原句');await click('imSwitch');a.equal(await p.locator('.im-text').count(),1);await click('imSwitch');
  await p.setViewportSize({width:360,height:760});await snap('跨页手机');a(await at('imSide').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  await at('imCut').selectOption('1');await at('imCut').selectOption('');await hide('imSwitch');a(await at('imUse').isDisabled());
  await at('imCut').selectOption('0');await wait('imSwitch');await p.locator('#imStudy summary').click();
  await at('imCredit').fill('自编溪桥横卷 · 练习，非史料。');
  const exercise=await dl('imExport','自编跨页看图前后.html'),index=JSON.parse(await dl('imKey','自编跨页对应表.json'));
  a.equal(index.joined.pieces.length,2);a(exercise.toString().includes(index.trial));a(!exercise.toString().includes('三拱桥'));
  a(!exercise.toString().includes(index.sha256));a.equal(index.quote,'一橋三拱橫溪上');
  const [left,right]=index.joined.pieces.slice().sort((a,b)=>a.pixels[0]-b.pixels[0]);a.equal(left.pixels[2],right.pixels[0]);
  await click('imUse');await hide('imDesk');a.match(await at('fiFigures').textContent(),/2/);a(!(await at('fiChecked').isChecked()));
  await click('fiRecord');a.match(await at('fiMsg').textContent(),/待核/);
  await click('fiKeep');await hide('figDesk');const bytes=await dl('save');
  const saved=await Edition.unpack(new Blob([bytes])),link=saved.illustration.links.at(-1);
  a.equal(link.state,'待核');a.equal(link.claim,null);a.equal(link.layouts.length,1);
  a.deepEqual(link.figureIds,saved.illustration.spreads[0].cuts[0].figureIds);
  a.equal(link.anchors[0].pageId,saved.illustration.pages[3].pageId);a.equal(link.anchors[0].quote,index.quote);
  await click('open');await at('sourceFiles').setInputFiles(file(bytes));await at('modal').getByRole('button',{name:'打开所选',exact:true}).click();await hide('panel');
  await click('illustrate');await canvas();await at('fiScope').selectOption('待核');await p.locator('.fi-entry').first().click();
  a.match(await at('fiContent').innerText(),/跨页合看/);a.match(await at('fiContent').innerText(),/一橋三拱橫溪上/);
  a.deepEqual(bad,[]);console.log('PASS spread pages and distinct text page, key, mobile, pending link, full archive and reopen, '+b.version()+', 0 HTTP requests and errors')
 }finally{await b.close()}
}
unitTests();browserTests().catch(e=>{console.error(e);process.exitCode=1});

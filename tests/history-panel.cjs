'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),a=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),shot=process.env.FLORIAN_CHECK;
(async()=>{
 const b=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 const p=await b.newPage({offline:true,acceptDownloads:true,viewport:{width:1536,height:1320}});
 const l=id=>p.locator('#'+id),clk=id=>l(id).click(),wait=(id,t)=>l(id).filter({hasText:t}).waitFor(),errors=[];
 const goto=f=>p.goto(pathToFileURL(path.join(root,f)).href),fill=(id,v)=>l(id).fill(v);
 const snap=async n=>{if(shot){fs.mkdirSync(shot,{recursive:true});await p.screenshot({path:path.join(shot,n+'.png')})}};
 const file=(name,v)=>({name,buffer:Buffer.isBuffer(v)?v:Buffer.from(v),mimeType:'application/octet-stream'});
 const download=async id=>{const [d]=await Promise.all([p.waitForEvent('download'),clk(id)]);return fs.readFileSync(await d.path())};
 p.setDefaultTimeout(45000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')});
 const table=[
  '人物\tDorn\t多恩\t航海录\t第 6 页\t船长\t\tSchiff|Hafen\t道恩',
  '人物\tDorn\t多恩\t画谱\t第 7 页\t画家\t\tMaler|Gemälde\t道恩',
  '术语\tWegweiser\t路标\t旧地志\t卷一\t\tWegweiſer\t\t指路牌',
  '平行文本\tAm offenen Fenster glänzt ein Spiegel.\t窗边的镜子。\t自拟游记\t第 8 页',
  '人物\tNord\t诺德\t练习簿\t第 4 页\t导师',
  '人物关系\t船长\t导师\t教学年表\t第 8 页\t两人曾合作编写航海练习册',
  '待核旁证\tFrüher. Am offenen Fenster glänzt ein großer silberner Spiegel.\t\t虚构注释 II (1840)\t印页 21\t\t\t\t\t\t注释\t船长',
  '待核旁证\tHeute. Am offenen Fenster glänzt ein großer silberner Spiegel.\t\t虚构作品 I (1852)\t印页 42\t\t\t\t\t\t著作\t导师'
 ].join('\n');
 try{
  await goto('打开工坊.html');await clk('kb-open');await wait('kb-count','0 个项目');
  await p.locator('#kb-refs summary').click();a((await download('kb-template')).toString().includes('参照类别\t作者身份\t大小写\t可保留译法'));
  const upload=x=>l('kb-files').setInputFiles(file('测试参照.tsv',x));
  await upload('术语\t词');await wait('kb-status','第 1 行');await upload(table);await clk('kb-confirm');await wait('kb-count','8 条材料');
  await clk('kb-close');
  await goto('01_史料校译.html');await p.waitForFunction(()=>!document.querySelector('#open').disabled);
  const source='Dorn am Hafen sah den Wegweiser. Nord ging weiter. Am offenen Fenster glänzt ein großer silberner Spiegel.';
  await fill('zh','');await fill('text',source);await fill('zh','道恩在港口看见指路牌。窗边的镜子。');
  await p.locator('#kb-editor > details > summary').click();await clk('kb-editor-enable');await wait('kb-editor','船长');

  await wait('kb-editor','人物关系与出处');
  for(const [term,check,name] of [['人物关系与出处','教学年表','also-rel'],['平行文本与相关线索','虚构注释','also-par']]){
   const g=p.locator('#kb-editor .ka-group > summary').filter({hasText:term});
   await g.click();
   const item=g.locator('..').locator('.ka-block').filter({hasText:check}).first();
   await item.waitFor();await g.evaluate(el=>el.scrollIntoView({block:'start'}));
   if(name==='also-par'){
    a.equal(await g.locator('..').getByText(/同一段文字也见于其他书目/).count(),2);
    a.equal(await g.locator('..').getByText('参照书 · 待核原录',{exact:true}).count(),2);
    await item.getByRole('button',{name:'定位',exact:true}).first().click();
    a.equal(await l('text').evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),'Am offenen Fenster glänzt ein großer silberner Spiegel')
   }
   await snap(name);
   for(const width of [390,320,1536]){
    await p.setViewportSize({width,height:1320});a(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2))
   }
  }
  a.equal(await l('text').inputValue(),source);
  a.deepEqual(errors,[]);console.log('PASS history references, duplicate passages, original selection, no network, mobile widths')
 }finally{await b.close()}
})().catch(e=>{console.error(String(e.stack).slice(-330));process.exitCode=1})

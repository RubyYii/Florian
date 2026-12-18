'use strict';
// 自编接口响应与新浏览器上下文。所有外网请求都被测试替身接管。
const {chromium}=require('playwright'),a=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const {create}=require('../tools/assistant.cjs');
const root=path.resolve(__dirname,'..'),shot=process.env.FLORIAN_CHECK;
const corpus=(n,p,word)=>'<tr><td class="dtaHitContent"><div class="hitBibl"><a href="/book/view/sample_'+n+'/?p='+p+'&amp;hl=ignored"><span class="dtaHitFile">自编练习 · '+n+'</span></a></div>'+
 '<div class="dtaHitContext">Am <span>Hafen</span> stand ein '+word+'.<img src="https://invalid.example/image"><script>window.injected=true</script></div></td></tr>';
const dta='<h2>Treffer 1 - 2 von 2</h2><table>'+corpus('A',12,'Wegweiser')+corpus('B',14,'Wegweiſer')+'</table>';
const tg='<tgs:response xmlns:tgs="urn:local" hits="1"><tgs:result author="Nord"><object><title>Seefahrt</title><textgridUri>textgrid:abc.7</textgridUri><project>自编</project></object><tgs:kwic><tgs:left>Im </tgs:left><tgs:match>Hafen</tgs:match><tgs:right> bei &lt;em&gt;Nacht&lt;/em&gt;.</tgs:right></tgs:kwic></tgs:result></tgs:response>';
const ddb=JSON.stringify({response:{numFound:1,docs:[{label:['自编船舶目录'],provider:['本地示例馆'],id:'A'.repeat(32),view:['Heft','编号 7']}]}}),base='https://api.digitale-sammlungen.de/',id='bsb00012345';
const mdz=JSON.stringify({'@id':base+'iiif/presentation/v2/'+id+'/manifest',label:'自编航海练习',license:'DEMO',sequences:[{canvases:[
 {label:'Vorderdeckel',seeAlso:{'@id':'https://invalid.example/ocr/1'}},
 {label:'Titelblatt',seeAlso:{'@id':base+'ocr/'+id+'/2'},images:[{resource:{service:{'@id':base+'iiif/image/v2/'+id+'_00002'}}}]}]}]});
const csv='\ufeffpassage;volume;Abschnitt;Text\r\nSW I/2, 3,1–2;练习;Einleitung;"Der ""Weg"";\r\nNeue Zeile"';
const ocr='<div class="ocr_page" title="x_source bsb00012345_00002; ppageno 2"><span class="ocr_line"><span class="ocrx_word">Erste</span> Zeile</span><span class="ocr_line">Zweite Zeile</span></div>';
(async()=>{
 const b=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 const p=await b.newPage({viewport:{width:1400,height:900},acceptDownloads:true,offline:true});
 const errors=[],reqs=[],dialogs=[],l=id=>p.locator('#'+id),clk=id=>l(id).click(),fill=(id,t)=>l(id).fill(t);
 const visible=(id,t)=>l(id).filter({hasText:t}).waitFor(),sx=id=>p.locator('[data-site="'+id+'"]').click();
 const snap=async n=>{if(shot){fs.mkdirSync(shot,{recursive:true});await p.screenshot({path:path.join(shot,n+'.png')})}};
 const list=()=>p.evaluate(()=>Knowledge.list()),url=pathToFileURL(path.join(root,'打开工坊.html')).href+'#2';
 let body=dta,accept=true,svc,delay=false;
 p.setDefaultTimeout(8500);p.on('pageerror',e=>errors.push(e.message));
 p.on('dialog',d=>{dialogs.push(d.message());accept?d.accept():d.dismiss()});
 await p.addInitScript(()=>{window.open=(u,target,features)=>{window.opened=[u,target,features]}});
 await p.route(/^https?:/,async route=>{
  const q=route.request(),u=new URL(q.url());
  reqs.push(u.href);
  if(q.resourceType()!=='fetch'||q.headers().cookie||q.headers().referer||u.host==='invalid.example'){errors.push(u.host);return route.abort()}
  if(body===null)return route.abort();
  const raw=body;if(delay)await new Promise(resolve=>setTimeout(resolve,370));
  await route.fulfill({status:200,body:raw,headers:{'access-control-allow-origin':'*'}}).catch(()=>{})
 });
 const preview=()=>p.locator('#sx-results article').first().getByText('预览收录').click();
 const lookup=async(id,t,raw,expect)=>{await sx(id);await fill('sx-q',t);body=raw;await clk('sx-send');await visible('sx-status',expect)};
 const size=()=>p.evaluate(()=>['sx','sx-main'].every(id=>{const e=document.getElementById(id);return e.scrollWidth<=e.clientWidth+1}));
 try{
  await p.goto(url);await snap('after');await fill('m2-q','只留本机');await clk('sx-open');
  await snap('start');a.equal(await l('sx-q').inputValue(),'');await clk('sx-use');a.equal(await l('sx-q').inputValue(),'只留本机');
  await fill('sx-q','Hafen & Küste? #1');accept=false;await clk('sx-send');accept=true;a.equal(reqs.length,0);
  a(dialogs.at(-1).includes('Hafen & Küste? #1'));a(!dialogs.at(-1).includes('只留本机'));
  await clk('sx-send');await visible('sx-status','列出 2 条');a.equal(reqs.length,1);
  a.equal(new URL(reqs[0]).searchParams.get('q'),'Hafen & Küste? #1');
  a.equal(await p.evaluate(()=>window.injected),undefined);a.equal(await p.locator('#sx-results img').count(),0);
  await snap('results');await preview();a.equal(await l('sx-url').inputValue(),'https://www.deutschestextarchiv.de/book/view/sample_A/?p=12');
  a.equal(await l('sx-text').inputValue(),'Am Hafen stand ein Wegweiser.');await snap('review');
  a.deepEqual(await list(),[]);await clk('sx-back');a.deepEqual(await list(),[]);
  await preview();await clk('sx-save');await visible('sx-status','已收录到');await preview();await clk('sx-save');await visible('sx-status','未重复');
  a.equal((await list())[0].rows.length,1);
  await p.locator('#sx-results article').nth(1).getByText('预览收录').click();await clk('sx-save');await visible('sx-status','已收录到');
  const refs=(await list())[0].rows;a.equal(refs.length,2);a(refs.every(x=>x.kind==='待核旁证'&&x.origin==='参照'));
  await p.getByText('去知识库',{exact:true}).click();await visible('kb-summary','2 条匹配');a.equal(await l('kb-type').inputValue(),'待核');
  await l('kb-type').selectOption('docs');await visible('kb-summary','0 条匹配');
  await l('kb-type').selectOption('待核');await visible('kb-summary','2 条匹配');
  await p.locator('#kb-results details summary').first().click();await p.locator('#kb-results a').first().waitFor();
  a.equal(await p.locator('#kb-results a').first().getAttribute('rel'),'noopener noreferrer');
  await p.locator('#kb-results .kb-pin').first().click();await p.locator('#kb-results .kb-pin').last().click();await clk('kb-compare');
  await visible('kb-pair','Wegweiſer');await snap('compare');
  const archive=await p.evaluate(async()=>Knowledge.backup(await Knowledge.list()));
  await clk('kb-external');await lookup('tg','Hafen',tg,'列出 1 条');await preview();
  a.equal(await l('sx-url').inputValue(),'https://textgridrep.org/browse/abc.7');
  a.equal(await l('sx-text').inputValue(),'Im Hafen bei Nacht.');await clk('sx-save');await visible('sx-status','已收录到');
  await clk('sx-close');await visible('kb-summary','3 条匹配');await clk('kb-close');
  await clk('sx-open');await lookup('ddb','Hafen',ddb,'列出 1 条');await preview();
  a.match(await l('sx-text').inputValue(),/^【仅书目】.*本地示例馆/);await clk('sx-back');
  await lookup('mdz','https://www.digitale-sammlungen.de/de/view/bsb00012345?page=2',mdz,'只取了清单');
  a.equal(await p.locator('#sx-page input').inputValue(),'2');body=ocr.replace('_00002','_00003');
  await p.getByText('读本页 OCR',{exact:true}).click();await visible('sx-status','OCR 页号与所选扫描页不符');body=ocr;
  await p.getByText('读本页 OCR',{exact:true}).click();await visible('sx-status','机器 OCR 未校对');
  await preview();a.equal(await l('sx-text').inputValue(),'Erste Zeile\nZweite Zeile');await clk('sx-back');
  const pageNo=async n=>{await p.locator('#sx-page input').fill(String(n));await p.getByText('查看该页',{exact:true}).click()};
  await pageNo(3);await visible('sx-status','共 2 个');a.equal(await l('sx-results').textContent(),'');
  await pageNo(1);await visible('sx-status','未列出');a(!reqs.some(u=>u.includes('invalid.example')));
  const n=reqs.length;await sx('ideal');
  const upload=t=>l('sx-csv').setInputFiles({name:'fake.csv',mimeType:'text/csv',buffer:Buffer.from(t)});
  await upload(csv);await visible('sx-status','本机 CSV');await preview();
  a.equal(await l('sx-text').inputValue(),'Der "Weg";\nNeue Zeile');a.match(await l('sx-loc').inputValue(),/SW I\/2, 3,1–2/);await clk('sx-back');
  await upload('Stelle;Band;Abschnitt;Text\nA1;B1;C1;D1');await visible('sx-status','本机 CSV');
  await upload('Stelle;links;Wort;rechts\nA;B;C;D');await visible('sx-status','请选择');
  await upload(csv.slice(0,-1));await visible('sx-status','请选择');a.equal(reqs.length,n);
  await upload(csv.replace('Einleitung','Hauptteil '.repeat(54)));await visible('sx-status','本机 CSV');await preview();
  a((await l('sx-loc').inputValue()).length>500);
  a(await p.evaluate(()=>ExternalSources.reference('ideal',{title:'Test',text:'Test',loc:document.getElementById('sx-loc').value,url:'https://www.idealismedition.com/search'}).loc.length>500));
  await clk('sx-back');
  for(const [id,q,dest] of [
   ['nietzsche','FW-125','https://www.nietzschesource.org/eKGWB/FW-125'],
   ['arendt','Kant','https://hannah-arendt-edition.net/search?q=Kant&lang=de'],
   ['hume','E 4.1','https://davidhume.org/texts/e/4#1'],
   ['witt','Ms-101,1r','http://www.wittgensteinsource.org/BFE/Ms-101,1r_f'],
   ['thomas','ST II-II q. 48','https://www.corpusthomisticum.org/sth3047.html'],
   ['perseus','Hom. Od. 9.1','https://www.perseus.tufts.edu/hopper/searchresults?q=Hom.+Od.+9.1'],
   ['sep','Kant & 道德','https://plato.stanford.edu/search/searcher.py?query=Kant+%26+%E9%81%93%E5%BE%B7'],
   ['mew','26-2','https://marxengelswerke.de/buecher/band-26-2/'],['mew','Kapital','https://marxengelswerke.de/suche/?query=Kapital'],
   ['ideal','Seyn','https://www.idealismedition.com/search?q=Seyn'],['kant','','https://kantatlas.com/']
  ]){
   await sx(id);if(q)await fill('sx-q',q);await clk('sx-go');
   a.deepEqual(await p.evaluate(()=>window.opened),[dest,'_blank','noopener,noreferrer'])
  }
  a(await l('sx-q').isHidden());await clk('sx-manual');
  await fill('sx-book','自编索引');await fill('sx-text','自编短句');await fill('sx-loc','示例位置');
  for(const bad of ['javascript:alert(0)','https://kantatlas.com.invalid.example/','https://name@kantatlas.com/','https://kantatlas.com:8000/','https://plato.stanford.edu/']){
   await fill('sx-url',bad);await clk('sx-save');await visible('sx-message','原页链接')
  }
  await fill('sx-url','https://kantatlas.com/');await clk('sx-save');await visible('sx-status','已收录到');
  a.equal(reqs.length,n);
  await sx('perseus');await p.locator('#sx-examples button').filter({hasText:'λόγος'}).click();await clk('sx-go');
  a.equal((await p.evaluate(()=>window.opened))[0],'https://www.perseus.tufts.edu/hopper/morph?l=%CE%BB%CF%8C%CE%B3%CE%BF%CF%82&la=greek');
  await snap('perseus');await p.locator('#sx-examples button').filter({hasText:'amor'}).click();await clk('sx-go');
  a.equal((await p.evaluate(()=>window.opened))[0],'https://www.perseus.tufts.edu/hopper/morph?l=amor&la=la');
  await sx('witt');await fill('sx-q','Ms-101,1r');await clk('sx-manual');
  a.equal(await l('sx-url').inputValue(),'http://www.wittgensteinsource.org/BFE/Ms-101,1r_f');await clk('sx-back');
  const rejected=await p.evaluate(()=>[
   ()=>ExternalSources.original('witt','invalid private phrase'),()=>ExternalSources.original('thomas','ST III q. 91'),
   ()=>ExternalSources.original('nietzsche','../other'),()=>ExternalSources.original('hume','T 2.3'),
   ()=>ExternalSources.permalink('witt','http://wrong.example/'),()=>ExternalSources.permalink('dta','http://www.deutschestextarchiv.de/')
  ].every(run=>{try{run();return false}catch{return true}}));a(rejected);
  const mock='<div class="block" id="8"><div class="meta">T 2.3.9.8, SBN 439</div><div class="content paragraph"><p>A <b>sample</b> para<span class="page-break">|</span>graph.</p></div></div>';
  await lookup('hume','T 2.3.9.8',mock,'列出 1 条');await preview();
  a.equal(await l('sx-text').inputValue(),'A sample paragraph.');a.equal(await l('sx-url').inputValue(),'https://davidhume.org/texts/t/2/3/9#8');
  await clk('sx-back');await lookup('hume','T 2.3.9.7',mock,'没有唯一');await lookup('hume','T 2.3.9.8',mock+mock,'没有唯一');
  await lookup('dta','Abs','<h2>Treffer 1 - 0 von 0</h2>','未命中');
  await lookup('dta','Abs','<h2>challenge</h2>','未识别');
  await lookup('dta','Abs',dta.replaceAll('/book/view/','https://invalid.example/book/view/'),'未识别');
  await lookup('tg','Abs','<!DOCTYPE x><response hits="0"/>','未识别');
  await lookup('ddb','Abs',null,'无法读取本站结果');
  await lookup('ddb','Abs','x'.repeat(2100000),'返回内容过大');
  delay=true;body=ddb;await clk('sx-send');await sx('dta');await p.waitForTimeout(520);delay=false;
  a.equal(await l('sx-results').textContent(),'');a.equal(await l('sx-status').textContent(),'');
  await lookup('dta','Hafen',dta,'列出 2 条');
  for(const width of [768,390,320]){
   await p.setViewportSize({width,height:820});a(await size(),'overflow '+width);await snap('narrow-'+width);
   await preview();a(await size(),'review overflow '+width);await snap('note-'+width);await clk('sx-back')
  }
  await l('sx-site').selectOption('mew');a.equal(await l('sx-name').innerText(),'Marx-Engels-Werke');
  await p.setViewportSize({width:1280,height:680});await l('sx-site').selectOption('perseus');a(await size());await snap('laptop');
  await l('sx-q').fill('Hom. Od. 9.1');accept=false;const last=dialogs.length;
  await l('sx-q').dispatchEvent('keydown',{key:'Enter',isComposing:true});a.equal(dialogs.length,last);
  await l('sx-q').press('Enter');a.equal(dialogs.length,last+1);accept=true;
  await clk('sx-close');await p.reload();a.equal((await list()).length,3);
  const check=await p.evaluate(async backup=>{
   const [item]=await Knowledge.fromFile(new File([backup],'test.json'));
   const a=Knowledge.search([item],'','docs','','wrap');
   const b=Knowledge.search([item],'','待核','Wegweiser','wrap');
   return [item.rows,a.length,b.length]
  },archive);
  a.deepEqual(check,[refs,0,2]);
  a.equal(await p.evaluate(()=>Shelf.snapshot().pack),true);
  a.equal((await p.evaluate(()=>Sources.snapshot())).length,0);
  svc=create('',undefined,async()=>{});
  const local=await svc.listen(),lp=await b.newPage();
  lp.on('pageerror',e=>errors.push(e.message));lp.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url().split('/').at(-1))});
  await lp.route(/^https?:/,r=>r.request().url().startsWith(local)?r.continue():(errors.push('unexpected external'),r.abort()));
  await lp.goto(local+'#2');await lp.click('#sx-open');a.equal(await lp.locator('#sx-sites button').count(),14);
  await lp.click('#sx-close');await lp.goto(local+encodeURIComponent('使用帮助.html')+'#external');
  await lp.locator('#external').waitFor();a((await lp.locator('#part2').textContent()).includes('Hom. Od. 9.1'));
  await lp.goto(local+'#2');
  a.equal(await lp.evaluate(()=>typeof ExternalSources),'object');
  a.deepEqual(errors,[]);
  console.log('PASS external references: 14 sites, fixtures, file/local, no automatic queries, URL validation, stale requests, CSV, OCR, library, backup, 320–1400 px')
 }catch(e){await snap('failed');console.error(errors,await p.evaluate(()=>['sx-status','sx-message','kb-status','kb-summary'].map(id=>document.getElementById(id)?.textContent)));throw e}
 finally{await b.close();svc?.server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

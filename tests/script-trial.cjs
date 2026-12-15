// 用自编短句走扫描图导入、双读、留存、完整项目重开。无网络。每张图开头为普通排印，另有不同字体的第二行。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),dir=path.resolve(process.argv[2]||require('fs').mkdtempSync(path.join(require('os').tmpdir(),'multiread-')));
const items=[
 ['dual-fra','La lettre de Noël.','Cœur et lumière.','ItalicBook'],
 ['dual-lat','Liber et memoria.','Vita brevis est.','Antiqua'],
 ['dual-ita','La città e il mare.','Una lettera per Lucia.','ItalicBook'],
 ['dual-rus','Книга на столе.','Письмо из Москвы.','OldRu'],
 ['black-nor','Et brev fra Norge.','En gammel bok.','BookFace'],
 ['dual-nld','Het huis bij de dijk.','Mijn oude boek.','ItalicBook'],
 ['dual-pol','Łódź i Kraków.','Zima nad rzeką.','ItalicBook'],
 ['dual-spa','Carta de España.','Año de la música.','ItalicBook'],
 ['dual-por','Uma carta de São Paulo.','Livro e memória.','ItalicBook'],
 ['dual-jpn','春の花と秋の月','日本の古い手紙','Yu Mincho, SimSun, serif'],
 ['dual-eng','The old library.','A letter to my sister.','PenCall'],
 ['old-grc','Λόγος καὶ χρόνος.','Ἀρχὴ καὶ τέλος.','PenEL'],
 ['dual-ara','كتاب المدينة','رسالة من القاهرة','NaskhAR'],
 ['dual-fas','کتاب و دفتر','نامه‌ای از تهران','NastaliqFA'],
 ['dual-chi_tra','書中有日月','未末己已巳','InkCN'],
 ['dual-kor','한글과 편지','한글 강 길 김','PenKO'],
 ['dual','Ein Brief von Anna.','Zu tröſten beſtimmt.','BookFace']
];
const norm=s=>s.normalize('NFC').trim().replace(/\s+/gu,' '),lev=(a,b)=>{const y=[...b];let v=Array.from({length:y.length+1},(_,i)=>i);for(const c of a){let w=[v[0]+1];for(let i=0;i<y.length;i++)w.push(Math.min(v[i+1]+1,w[i]+1,v[i]+(c!==y[i])));v=w}return v.at(-1)};
(async()=>{
 const channel=process.env.EDGE?'msedge':'chrome',b=await chromium.launch({channel}),p=await b.newPage({viewport:{width:1380,height:950},offline:true,acceptDownloads:true});
 const traffic=[],errors=[],rows=[];
 fs.mkdirSync(dir,{recursive:true});
 const id=k=>p.locator('#'+k),click=k=>id(k).click(),ready=()=>p.waitForSelector('#m1-paper canvas');
 p.on('dialog',d=>d.accept());p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});p.on('request',r=>{if(/^https?:/.test(r.url()))traffic.push(r.url())});
 p.setDefaultTimeout(12000);
 try{
 await p.goto(pathToFileURL(path.join(root,'打开工坊.html')).href);await ready();
 const images=await p.evaluate(async items=>{
   const files=[];
   for(const [key,top,bot,face] of items){
    const code=ScriptProof.pairs[key][0],rtl=ScriptProof.rtl(code),lang=ScriptProof.lang(code);
    const font={ara:'NaskhAR',fas:'NaskhAR',rus:'OldRu',chi:'KaiCN',ell:'PrintEL',jpn:'Yu Mincho, SimSun, serif',kor:'PrintKO'}[lang]||'Antiqua';
    for(const f of [font,face])await document.fonts.load('55px '+f,top+bot);
    const c=document.createElement('canvas'),g=c.getContext('2d');c.width=960;c.height=310;
    g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.fillStyle='#22271f';
    g.direction=rtl?'rtl':'ltr';g.textAlign=rtl?'right':'left';
    const show=(text,font,size,y)=>{
     g.font=size+'px '+font+', "Microsoft YaHei", "Malgun Gothic", serif';
     if(g.measureText(text).width>854)throw Error('too long '+key);
     g.fillText(text,rtl?895:65,y)
    };
    show(top,font,48,98);show(bot,face,55,222);
    files.push({png:c.toDataURL().split(',')[1],lang,title:LetterData.data[lang].name,code})
   }
   return files
 },items);
 await id('m1-code').fill('GLYPH-17');await id('m1-title').fill('多语花体试读 · 自编短句');await id('m1-category').fill('练习');await id('m1-edition').fill('2026.12');
 await id('m1-images').setInputFiles(images.map((z,i)=>({name:String(i+1).padStart(2,'0')+'-'+z.lang+'.png',mimeType:'image/png',buffer:Buffer.from(z.png,'base64')})));
 await p.waitForFunction(()=>Reader.snapshot().book.key==='GLYPH-17');await ready();
 const old=await p.evaluate(()=>Reader.snapshot().book);
 assert.equal(old.pages.length,items.length);
 for(let i=0;i<items.length;i++){
  const [key,top,bot,face]=items[i],img=images[i];
  if(i){await click('m1-next');await ready()}
  await id('pr-pair').selectOption(key);
  assert.equal(await id('m1-lang').inputValue(),img.code,key);
  assert.equal(await id('refLanguage').inputValue(),img.lang,key);
  const ok=await p.evaluate(async i=>Reader.snapshot().index===i,i);
  assert(ok);
  await click('pr-run');
  await p.waitForFunction(()=>document.querySelector('#pr-stop').hidden,null,{timeout:190000});
  const msg=await id('pr-msg').innerText(),scan=await p.evaluate(n=>Reader.review().scans[n],i+1);
  if(!scan){console.log('NO SCAN',key,msg);throw Error('no scan '+key)}
  assert.deepEqual(scan.m.map(o=>o.code),await p.evaluate(k=>ScriptProof.pairs[k],key));
  assert(await p.locator('.pr-panel').isVisible());
  const ref=norm(top+' '+bot),edits=scan.m.map(o=>lev(ref,norm(o.text)));
  const result={page:i+1,lang:img.lang,title:img.title,key,top,bot,face,models:scan.m.map(m=>m.code),text:scan.m.map(m=>m.text),chars:[...ref].length,edits,
     boxes:scan.m.map(m=>m.b.filter(Boolean).length),scores:scan.m.map(m=>m.q?.filter(Number.isFinite).length||0)};
  rows.push(result);console.log(key,edits,result.boxes);
  fs.writeFileSync(path.join(dir,'trial.json'),JSON.stringify(rows,null,2));
  if([0,3,9,13,14].includes(i)){
    await id('m1-proof').scrollIntoViewIfNeeded();await p.waitForTimeout(100);
    await id('m1-proof').screenshot({path:path.join(dir,img.lang+'-trial.png')})
  }
 }
 const loaded=await p.evaluate(()=>Reader.review());
 assert.deepEqual(await p.evaluate(()=>Reader.snapshot().book),old);
 await id('m1-page').selectOption('0');await ready();
 const [dl]=await Promise.all([p.waitForEvent('download'),click('saveAll')]);const dst=path.join(dir,'十七语种试读.florian');await dl.saveAs(dst);
 await id('openAll').setInputFiles(dst);await p.waitForFunction(()=>document.querySelector('#projectMsg').textContent.startsWith('已恢复'));await ready();
 assert.deepEqual(await p.evaluate(()=>Reader.review()),loaded);
 for(let i=0;i<items.length;i++){
   if(i){await click('m1-next');await ready()}
   await p.getByRole('button',{name:'查看本页已存候选'}).click();
   assert.equal(await id('pr-pair').inputValue(),items[i][0]);
   assert.equal(await id('refLanguage').inputValue(),images[i].lang);
   assert.equal(await id('m1-text').inputValue(),'')
 }
 assert.deepEqual(errors,[]);assert.deepEqual(traffic,[]);
 console.log('PASS 17 scans, input isolation, project save/reopen, 17 language menus & saved pairs. HTTP 0.');
 }catch(e){await p.screenshot({path:path.join(dir,'error.png')}).catch(()=>{});throw e}finally{await b.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1})

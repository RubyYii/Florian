// Exercise every available pair against invented text. Run via node tests/script-models.cjs [output folder].
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const dir=path.resolve(process.argv[2]||fs.mkdtempSync(path.join(require('node:os').tmpdir(),'florian-models-')));
fs.mkdirSync(dir,{recursive:true});
const test={
 deu:'Ein Brief aus Berlin.',lat:'Via et vita.',fra:'Un livre bleu.',eng:'One day in May.',spa:'Un día de sol.',por:'Uma casa nova.',ita:'Una luce nel cielo.',nor:'En liten bok.',pol:'List z miasta.',nld:'Een brief uit Delft.',ell:'Μια νέα ημέρα',ara:'هذا كتاب جديد',fas:'این یک کتاب است',chi:'日月星光',jpn:'春の花と秋の月',kor:'한글과 한국'
};
(async()=>{
 const channel=process.env.EDGE?'msedge':'chrome',browser=await chromium.launch({channel}),p=await browser.newPage({offline:true}),requests=[],errors=[],models=new Set(),rows=[];
 try{
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
 await p.goto(pathToFileURL(path.resolve(__dirname,'../打开工坊.html')).href);await p.waitForSelector('#m1-paper canvas');
 const pairs=await p.evaluate(()=>Object.keys(ScriptProof.pairs));
 for(const key of pairs){
   const row=await p.evaluate(async({key,test})=>{
    const S=ScriptProof,models=S.pairs[key],lang=S.lang(models[0]),rtl=S.rtl(models[0]),vert=S.vertical(models[0]);
    const text=test[lang],c=document.createElement('canvas'),g=c.getContext('2d');
    c.width=vert?160:920;c.height=vert?580:220;
    g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.direction=rtl?'rtl':'ltr';
    g.fillStyle='#151515';g.font='52px "Segoe UI", "Microsoft YaHei", "Malgun Gothic", Arial, sans-serif';g.textAlign=vert?'center':rtl?'right':'left';
    if(vert)[...text].forEach((z,i)=>{if(z!==' ')g.fillText(z,80,65+66*i)});else g.fillText(text,rtl?850:70,125);
    const out=await FrakturEngine.run(c,{models}),rows=FrakturProof.align(...out);
    ProofRisk.analyze(rows,c,{},[],lang);S.annotate(rows,lang);
    const store=ReviewLog.fresh('a'.repeat(64));
    if(out.some(v=>v.text.trim())){
      const scan=ReviewLog.pack(store,1,out,{layout:'auto',top:0,mid:50},c);
      const restored=ReviewLog.unpack(scan);ReviewLog.prepare(store,{sha256:store.hash,pages:[{}]});
      const same=JSON.stringify(FrakturProof.align(...out))===JSON.stringify(FrakturProof.align(...restored));
      if(!same)throw Error('token mismatch '+key)
    }
    return {key,lang,text,read:out.map(o=>o.text),codes:out.map(o=>o.code),models,boxes:out.map(o=>o.words.length),diffs:rows.filter(z=>z.diff).length};
   },{key,test});
   assert.deepEqual(row.models,row.codes);row.codes.forEach(v=>models.add(v));
   rows.push(row);console.log(row.key,row.boxes.join('/'),row.read.map(v=>v.trim().length).join('/'));
   fs.writeFileSync(path.join(dir,'models.json'),JSON.stringify(rows,null,2))
 }
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 console.log('PASS',rows.length,'dual pairs;',models.size,'distinct models; both blank:',rows.filter(x=>x.read.every(v=>!v.trim())).map(x=>x.key));
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1})

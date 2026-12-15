const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome',headless:true});try{
 const p=await b.newPage({offline:true,viewport:{width:1440,height:1000}});
 const errors=[],traffic=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',q=>{if(/^https?:/.test(q.url()))traffic.push(q.url())});
 await p.goto(pathToFileURL(path.join(root,'打开工坊.html')).href);
 await p.waitForSelector('#m1-paper canvas',{state:'attached'});
 for(const first of [42,126,1]){
 const trial=await p.evaluate(async first=>{
  const c=document.createElement('canvas');c.width=920;c.height=1150;
  const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
  function draw(t,x,y,size){ctx.font=size+'px "Times New Roman"';ctx.fillStyle='#000';ctx.fillText(t,x,y);return x+ctx.measureText(t).width}
  const n=Array.from({length:5},(_,i)=>String(first+i));
  const title=['Heute lese ich das kleine Buch.','Ein Brief kam am Dienstag an.','Der Weg zum Garten war lang.','Am Abend kam der Gast zu uns.','Das Jahr ging langsam zu Ende.'];
  const notes=['Band eins, Berlin 1820, S. 15.','Brief vom 20. Mai, Seite 123.','Bericht eines alten Freundes.','Tagebuch von Richard, S. 13.','Letzter Brief vom Dezember.'];
  for(let i=0;i<n.length;i++){
   let y=108+110*i,x=draw(title[i],78,y,34);draw(n[i],x+1,y-15,20);
   draw('Im alten Heft steht ein langer Satz zum gleichen Thema.',78,y+48,34);
   draw(n[i],78,822+i*48,17);draw(notes[i],first===126?119:107,834+i*48,27);
  }
  draw('33',455,1105,22);
  const settings={layout:'auto',top:0,mid:50};
  const signal=new AbortController().signal;
  const out=await FrakturEngine.run(c,{...settings,models:['deu'],signal});
  await NoteScan.detect(c,out,{raw:true,signal});
  const state=ReviewLog.fresh('example');
  const saved=ReviewLog.pack(state,1,out,settings,c);
  const data=ReviewLog.unpack(JSON.parse(JSON.stringify(saved)));
  const s=data[0],v=InlineNotes.analyze([s])[0];
  return {title,notes,n,pairs:v.pairs,pending:v.pending,plain:v.plain,saved:JSON.stringify(s.noteHints)===JSON.stringify(out[0].noteHints)};
 },first);
 console.log(JSON.stringify({first,body:trial.plain.split('【注释：').slice(0,-1).map(t=>t.slice(-18)),pairs:trial.pairs.map(x=>[x.id,x.text]),left:trial.pending.length}));
 assert(trial.saved);assert.deepEqual(errors,[]);assert.deepEqual(traffic,[]);
 assert(trial.plain.endsWith('33'));
 const paired=trial.pairs.map(x=>x.id);
 assert.equal(paired.length,new Set(paired).size);
 for(const [i,id] of trial.n.entries()){
   const suffix=trial.notes[i].split(' ').slice(-2).join(' ');
   const matches=trial.pairs.filter(x=>x.id===id);
   if(!matches.length){assert(trial.plain.includes(suffix));assert(trial.pending.length);continue}
   const pair=matches[0];assert(pair.text.includes(suffix),id+' linked to the wrong note');
   assert(!/^[*%?]/.test(pair.text),id+' retained a false marker');
   assert.equal(trial.plain.split(suffix).length,2,'duplicate text for '+id);
 }
 assert(trial.pairs.length>=(first===1?4:5));
 console.log('Paired',trial.pairs.length,'of 5, unmatched material retained in the reading copy');
 }
}finally{await b.close()}})().catch(e=>{console.log(e.stack?.slice(0,600));process.exitCode=1})

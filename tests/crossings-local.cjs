// Local assistant server only. No real model, credentials or external traffic.
const {create}=require('../tools/assistant.cjs'),{chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const b=await chromium.launch({channel:'chrome'}),calls=[],errors=[];
 const svc=create('',async()=>{calls.push(1);throw Error('no model')},async()=>true);
 try{
  const url=await svc.listen(),p=await b.newPage({acceptDownloads:true});
  await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():(errors.push('external request'),r.abort()));
  p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)errors.push(r.status())});
  p.setDefaultTimeout(10000);
  await p.goto(url+'?view=local#3');await p.waitForSelector('#csTerrain[data-engine]');
  await p.waitForSelector('#csTerrain[data-presentation=follow]');
  await p.click('#csWatch');await p.waitForFunction(()=>Number(document.getElementById('csTime').value)>8&&Number(document.getElementById('csTime').value)<410);
  await p.click('#csPlay');
  const film='示例/四渡赤水_分段示意.mp4',zip='示例/四渡赤水_剪辑与地图素材.zip';
  for(const [name,mime,link] of [[film,'video/mp4','#csFilm'],[zip,'application/zip','#csExport a[download]']]){
   const file=fs.readFileSync(path.join(__dirname,'..',name));
   if(name===zip)await p.click('#csExport summary');
   const waiting=p.waitForEvent('download');await p.click(link);const download=await waiting;
   assert(fs.readFileSync(await download.path()).equals(file));
   for(const [range,start,end] of [['bytes=0-79',0,80],['bytes=-15',file.length-15,file.length],['bytes='+(file.length-21)+'-',file.length-21,file.length]]){
    const res=await fetch(url+name,{headers:{range}});
    assert.equal(res.status,206);assert.equal(res.headers.get('Content-Type'),mime);
    assert.equal(res.headers.get('Content-Range'),'bytes '+start+'-'+(end-1)+'/'+file.length);
    assert(Buffer.from(await res.arrayBuffer()).equals(file.subarray(start,end)))
   }
   assert.equal((await fetch(url+name,{headers:{range:'bytes='+file.length+'-'}})).status,416)
  }
  for(const f of ['示例/missing.mp4','其他.zip','个人资料/note.txt','tools/assistant.cjs','app/not-listed.js','backups/foo.html'])
   assert.equal((await fetch(url+f)).status,403);
  assert.deepEqual(calls,[]);assert.deepEqual(errors,[]);
  console.log('PASS local assistant, resources, playback, MP4 and ZIP, range requests, unlisted files blocked, no model calls')
 }finally{svc.server.close();await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,650));process.exitCode=1})

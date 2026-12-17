// 便携项目。12 字节标识和长度，UTF-8 清单，逐件原 PDF。导入校验完成后再整体切换。
(()=>{
 const $=rootEl,enc=new TextEncoder(),max=projectByteLimit;
 let dirty=false,rev=0,working=false;
 const status=(s,bad=false)=>{$('projectMsg').textContent=s;$('projectMsg').classList.toggle('error',bad)};
 window.changed=()=>{dirty=true;rev++;window.ReviewLocal?.schedule();status('有未保存的更改，请保存项目后再关闭。')};
 addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
 document.addEventListener('input',e=>{
  if(e.target.closest('main section')&&!e.target.closest('#transcriptBoard,#m1-notes,#m1-review,#rc-check,#rc-local,#m1-ink,#m1-proof,#designer,#m1-bio,#chishuiStory,#campaign,#m1-curveTools,#m1-batchCurve')&&e.target.type!=='file'&&!['m2-q','m1-lang','m1-layout','m1-top','m1-mid'].includes(e.target.id))changed()
 });
 document.addEventListener('click',e=>{if(e.target.closest('#m1-approve,#m1-send,#m1-reset,#m2-toMap,#m2-reset,#m3-reset,#m3-addEvent,#m3-popEvent,#m3-house,#m3-undoHouse,#m3-clear,#m3-whatif,#m3-baseMode'))changed()});
 function file(b){return originals.get(b.sha256)||((D.books.find(v=>v.sha256===b.sha256&&v.key===b.key))?new Blob([bytes(D.files[b.key])],{type:'application/pdf'}):null)}
 function referenced(d){
  failIf(!d?.reader?.book||!Array.isArray(d?.shelf?.books)||!d.shelf.books.length||!d.atlas,'项目缺少书架、校读原件或地图。');
  const list=[d.reader.book,...d.shelf.books];list.forEach((b,i)=>checkBook(b,i!==0,i!==0));return list
 }
 function validFile(f){return !!f&&Number.isInteger(f.size)&&f.size>0&&f.size<=150*1024**2}
 async function bundle(){
  const data={tab:+location.hash.slice(1)||1,reader:Reader.snapshot(),review:Reader.review(),shelf:Shelf.snapshot(),atlas:Atlas.snapshot(),crossings:Crossings.snapshot(),campaign:Campaign.snapshot(),sources:Sources.snapshot(),formation:Formation.snapshot(),chart:Alphabet.snapshot(),hypothesis:['ifBasis','ifChange','ifUnknown'].map(k=>$(k).value),files:[]},pdfs=[];
  const replay=window.Wargame?.snapshot();if(replay)data.somme=replay;
  const corrections=window.WarDesk?.snapshot();if(corrections)data.sommeReview=corrections;
  const seen=new Set();
  let size=12;
  for(const b of referenced(data)){
   if(seen.has(b.sha256))continue;
   const f=file(b);failIf(!validFile(f),'缺少原件或单份 PDF 超过 150 MiB。');
   seen.add(b.sha256);size+=f.size;
   failIf(size>=max,'项目原件合计过大，无法保存到 320 MiB 的项目中。请分开保存。');
   pdfs.push(f);data.files.push({hash:b.sha256,size:f.size})
  }
  const manifest=enc.encode(JSON.stringify({data,seal:await seal(data)})),head=new Uint8Array(12);
  head.set(enc.encode('FLORIAN2'));new DataView(head.buffer).setUint32(8,manifest.length,true);
  failIf(size+manifest.length>max||manifest.length>110*1024**2,'项目超过 320 MiB 或清单超过 110 MiB，无法保存。请分别导出核对稿、译文与地图档案。');
  return new Blob([head,manifest,...pdfs],{type:'application/octet-stream'})
 }
 // 只读检查封装和所有原件。跨项目收录不能切换编辑器或改动正在使用的书架。
 async function inspect(f){
  failIf(f.size>max||f.size<12,'项目大小无效。请选择 .florian 项目文件。');
  const head=await f.slice(0,12).arrayBuffer(),decoder=new TextDecoder('utf-8',{fatal:true});
  failIf(decoder.decode(head.slice(0,8))!=='FLORIAN2','请选择用“保存项目”得到的 .florian 文件。');
  let offset=new DataView(head).getUint32(8,true)+12;
  failIf(offset>f.size||offset>110*1024**2+12,'项目清单异常。');
  const archive=JSON.parse(decoder.decode(await f.slice(12,offset).arrayBuffer())),d=archive.data;
  failIf(!d||await seal(d)!==archive.seal||!Array.isArray(d.files)||![1,2,3,4].includes(d.tab),'项目内容变化或版本不受支持。');
  const refs=referenced(d);failIf(d.files.length!==new Set(refs.map(b=>b.sha256)).size,'项目记录与原件数量不一致。');
  const map=new Map();
  for(const r of d.files){
   failIf(!validFile(r)||typeof r.hash!=='string'||!/^[0-9a-f]{64}$/.test(r.hash)||offset+r.size>f.size||map.has(r.hash),'原件长度或编号异常。');
   const blob=f.slice(offset,offset+r.size,'application/pdf');offset+=r.size;
   failIf(await digest(await blob.arrayBuffer())!==r.hash,'原 PDF 有变化，停止恢复。');map.set(r.hash,blob)
  }
  failIf(offset!==f.size||refs.some(b=>!map.has(b.sha256)),'原件不全。');
  for(const b of d.shelf.books)await ShelfSource.verify(b,map.get(b.sha256));
  return {d,map}
 }
 window.ProjectArchive=Object.freeze({inspect});
 async function open(f,version){
  const {d,map}=await inspect(f),restoreReplay=Wargame.prepare(d.somme);
  const restoreReview=WarDesk.prepare(d.sommeReview);
  const notes=d.hypothesis||['','',''];failIf(!Array.isArray(notes)||notes.length!==3||notes.some(s=>typeof s!=='string'||s.length>1800),'假设笔记异常。');
  const restoreCrossings=Crossings.prepare(d.crossings),restoreCampaign=Campaign.prepare(d.campaign);
  await CampaignFormat.decode(d.campaign?.custom);
  const shelf=Shelf.prepare(d.shelf),sources=Sources.prepare(d.sources||[]),formation=Formation.prepare(d.formation),alphabet=await Alphabet.prepare(d.chart);
  const atlas=await Atlas.prepare(d.atlas),reader=await Reader.prepare(d.reader,map.get(d.reader.book.sha256),d.review);
  failIf(rev!==version,'载入期间有新修改，请先保存再打开。');
  if(dirty&&!confirm('将用打开的项目替换当前内容。未保存的更改会丢失，确认继续吗？'))return;
  originals.clear();map.forEach((v,k)=>originals.set(k,v));reader();shelf();atlas();sources();formation();alphabet();restoreCrossings();restoreCampaign();['ifBasis','ifChange','ifUnknown'].forEach((k,i)=>$(k).value=notes[i]);restoreReview();restoreReplay();go(d.tab);
  $('m1-code').value='MY-'+String(Date.now()).slice(-6);dirty=false;rev++;status('已恢复项目 · '+f.name);notify('已核对文件完整性。原文和译稿仍需人工复核。')
 }
 async function act(op){
  if(working)return;working=true;$('openAll').disabled=$('saveAll').disabled=true;
  try{await op()}catch(e){const msg=e instanceof SyntaxError||e instanceof TypeError?'项目清单不完整，未更换当前项目。':e.message;notify(msg,true);status(msg,true)}
  finally{working=false;$('openAll').disabled=$('saveAll').disabled=false}
 }
 ReviewLocal.bind({file,version:()=>rev,dirty:()=>dirty});
 $('saveAll').onclick=()=>act(async()=>{
  const at=rev;status('正在打包原件和项目…');const data=await bundle();
  const name='史料工坊-'+new Date().toISOString().slice(0,19).replace(/[T:]/g,'-')+'.florian';
  save(data,name,'application/octet-stream');
  if(at===rev){dirty=false;status('已请求下载，请在下载列表确认 .florian 文件。')}else status('打包期间有新编辑，请再次保存。')
 });
 // 使用与“打开项目”相同的完整性校验、并发与未保存保护。
 $('m1-demo17').onclick=()=>act(async()=>{
  const version=rev;
  if(!window.florianScriptTrial)await new Promise((ok,no)=>{
   const script=document.createElement('script');
   script.src='app/vendor/script-trial.js';script.onload=ok;
   script.onerror=()=>{script.remove();no(Error('未载入样张，请确认 app/vendor/script-trial.js 已完整解压。'))};
   document.head.append(script)
  });
  const sample=new File([bytes(window.florianScriptTrial)],'十七语种试读.florian');
  await open(sample,version)
 });
 $('openAll').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)act(async()=>{status('正在校验项目和原件…');await open(f,rev)})};
})();

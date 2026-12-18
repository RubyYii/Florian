// 便携项目。12 字节标识和长度，UTF-8 清单，逐件原 PDF。导入校验完成后再整体切换。
(()=>{
 const $=rootEl,max=projectByteLimit;
 let center;
 let dirty=false,rev=0,working=false;
 const status=(s,bad=false)=>{$('projectMsg').textContent=s;$('projectMsg').classList.toggle('error',bad)};
 window.changed=()=>{dirty=true;rev++;center?.change();window.ReviewLocal?.schedule();status('有未保存的更改，请保存项目后再关闭。')};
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
 const Files=ProjectFiles;
 function capture(){
  const data={tab:+location.hash.slice(1)||1,reader:Reader.snapshot(),review:Reader.review(),shelf:Shelf.snapshot(),atlas:Atlas.snapshot(),crossings:Crossings.snapshot(),campaign:Campaign.snapshot(),sources:Sources.snapshot(),formation:Formation.snapshot(),chart:Alphabet.snapshot(),hypothesis:['ifBasis','ifChange','ifUnknown'].map(k=>$(k).value)};
  const replay=window.Wargame?.snapshot();if(replay)data.somme=replay;
  const corrections=window.WarDesk?.snapshot();if(corrections)data.sommeReview=corrections;
  return Files.plan(data,file)
 }
 function checked(){
  const current=capture();referenced(current.data);Files.usable(current);return current
 }
 function warning(books){
  const seen=new Set();let size=12;
  for(const b of [Reader.projectSource(),...books]){
   if(seen.has(b.sha256))continue;
   seen.add(b.sha256);size+=file(b)?.size||0
  }
  if(size>=max)return '01 与 02 的原件合计已达 320 MiB，无法整包保存。可用「容量与备份」保存分卷或索引，检索和对读仍可用。';
  return center?.warning(size)
 }
 async function verify({d,map}){
  for(const b of d.shelf.books)await ShelfSource.verify(b,map.get(b.sha256));
  return {d,map}
 }
 // 跨项目收录只读原来的单文件格式，不切换编辑器。
 async function inspect(f){return verify(await Files.inspect(f,referenced))}
 window.ProjectArchive=Object.freeze({inspect,warning});
 async function readSet(list){
  if(list.every(x=>/\.flpart$/i.test(x.name))){
   const {blob,id}=await Files.join(list);
   return verify(await Files.inspect(blob,referenced,id))
  }
  const indices=list.filter(x=>/\.flindex$/i.test(x.name));
  if(indices.length===1&&list.every(x=>/\.(flindex|pdf)$/i.test(x.name)))
   return verify(await Files.relink(indices[0],list,referenced,file,s=>{status(s);center?.note(s)}));
  failIf(indices.length||list.length!==1||list.some(x=>/\.(flpart|pdf)$/i.test(x.name)),'请选一个 .florian、同一组全部分卷或一份索引及对应 PDF。');
  return inspect(list[0])
 }
 async function open(f,version,source,local=false){
  const {d,map}=await (source||inspect(f)),restoreReplay=Wargame.prepare(d.somme);
  const restoreReview=WarDesk.prepare(d.sommeReview);
  const notes=d.hypothesis||['','',''];failIf(!Array.isArray(notes)||notes.length!==3||notes.some(s=>typeof s!=='string'||s.length>1800),'假设笔记异常。');
  const restoreCrossings=Crossings.prepare(d.crossings),restoreCampaign=Campaign.prepare(d.campaign);
  await CampaignFormat.decode(d.campaign?.custom);
  const shelf=Shelf.prepare(d.shelf),sources=Sources.prepare(d.sources||[]),formation=Formation.prepare(d.formation),alphabet=await Alphabet.prepare(d.chart);
  const atlas=await Atlas.prepare(d.atlas),reader=await Reader.prepare(d.reader,map.get(d.reader.book.sha256),d.review);
  failIf(rev!==version,'载入期间有新修改，请先保存再打开。');
  if(dirty&&!confirm('将用打开的项目替换当前内容。未保存的更改会丢失，确认继续吗？'))return;
  center?.reset();
  originals.clear();map.forEach((v,k)=>originals.set(k,v));reader();shelf();atlas();sources();formation();alphabet();restoreCrossings();restoreCampaign();['ifBasis','ifChange','ifUnknown'].forEach((k,i)=>$(k).value=notes[i]);restoreReview();restoreReplay();go(d.tab);
  $('m1-code').value='MY-'+String(Date.now()).slice(-6);dirty=local;rev++;status('已恢复项目 · '+f.name+(local?'，请另存一份。':''));center?.loaded();notify('已核对文件完整性。原文和译稿仍需人工复核。');return true
 }
 async function act(op){
  if(working)return;working=true;center?.busy(true);$('openAll').disabled=$('saveAll').disabled=true;
  try{await op()}catch(e){const msg=['NotAllowedError','SecurityError'].includes(e.name)?'浏览器没有文件夹权限。请允许写入，或改用下载分卷。':e.name==='QuotaExceededError'?'写入空间不足。请检查磁盘或改选文件夹。':e instanceof SyntaxError||e instanceof TypeError?'项目清单不完整，未更换当前项目。':e.message;notify(msg,true);status(msg,true);center?.note(msg,true)}
  finally{working=false;center?.busy(false);$('openAll').disabled=$('saveAll').disabled=false}
 }
 ReviewLocal.bind({file,version:()=>rev,dirty:()=>dirty});
 center=ProjectCenterUI({
  capture,checked,status,version:()=>rev,run:act,
  directorySaved(at){
   if(at===rev){dirty=false;status('已核对文件夹内的项目索引与原件。')}
  },
  openFiles:list=>act(async()=>{
   status('正在校验项目和原件…');center.note('正在校验项目和原件…');
   if(!await open(list[0],rev,readSet(list)))status('已取消打开，当前内容未变。')
  }),
  recover:load=>act(async()=>{
   const at=rev,{record,files,entry}=await load();
   // 备份中每份原件都须通过卷内指纹核对，不用正在编辑的同名原件替代。
   const items=files.map((blob,i)=>new File([blob],entry.hashes[i]+'.pdf'));
   await open({name:entry.title},at,Files.relink(record,items,referenced,()=>null).then(verify),true)
  })
 });
 $('saveAll').onclick=()=>act(async()=>{
  const at=rev;status('正在打包原件和项目…');const plan=capture();referenced(plan.data);center.paint(plan);
  if(plan.over||plan.blocked){
   const msg=plan.blocked?'项目清单超过 110 MiB，请分开整理后保存。':(plan.bytes+12>=max?'项目原件合计过大':'项目含记录超过 320 MiB')+'，无法整包保存。请保存分卷或索引。';
   status(msg,true);center.show();center.note(msg,true);return
  }
  const {full}=await Files.pack(plan);
  const name='史料工坊-'+new Date().toISOString().slice(0,19).replace(/[T:]/g,'-')+'.florian';
  save(full,name,'application/octet-stream');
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
 $('openAll').onchange=e=>{const list=Array.from(e.target.files);e.target.value='';if(list.length)center.openFiles(list)};
})();

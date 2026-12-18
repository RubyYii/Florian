// 绑定主页项目。所有下载都来自按钮动作，不在页面载入时读取目录或保存私人材料。
((g)=>{
'use strict';
const $=id=>document.getElementById(id),F=ProjectFiles;
function button(text,action){
 const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=action;return b
}
async function putNew(dir,name,blob,hash){
 // 只新增文件。若已存同名文件，核对内容后才允许复用。
 let existed;
 try{existed=await dir.getFileHandle(name)}catch(e){if(e.name!=='NotFoundError')throw e}
 if(existed){
  const before=await existed.getFile();
  failIf(before.size!==blob.size||await digest(await before.arrayBuffer())!==hash,'目录内已有同名文件且内容不符。请保留旧文件并另选目录。');
  return false
 }
 const h=await dir.getFileHandle(name,{create:true});
 failIf((await h.getFile()).size,'目录里刚出现同名文件，请重新检查。');
 const stream=await h.createWritable();
 try{await stream.write(blob);await stream.close()}catch(e){await stream.abort().catch(()=>{});throw e}
 const saved=await h.getFile();
 failIf(saved.size!==blob.size||await digest(await saved.arrayBuffer())!==hash,'写入后校验失败，请检查硬盘和可用空间。');
 return true
}
g.ProjectCenterUI=function({capture,checked,status,version,run,openFiles,recover,directorySaved}){
 const dialog=$('storageBox'),center=$('projectCenter');
 let timer,first=0,last=null,work=false,step=256,sources=[];
 const note=(msg,bad=false)=>{if(dialog.open){$('storeStatus').textContent=msg;$('storeStatus').classList.toggle('error',bad)}};
 const busy=v=>{
  work=v;for(const el of dialog.querySelectorAll('button,input,select')){
   if(v){if(!el.disabled){el.dataset.lock='1';el.disabled=true}}
   else if(el.dataset.lock){delete el.dataset.lock;el.disabled=false}
  }
  if(!v&&last)updateControls(last)
 };
 const failed=new Set();
 function report(kind,s,bad){
  if(bad){
   failed.add(kind);status(kind+'备份未完成。'+s,true);note(s,true)
  }else failed.delete(kind);
  center.dataset.backup=failed.size?'failed':recovery.enabled||library.enabled?'on':'off';
  center.title=[recovery.enabled?'主项目备份已开启':'',library.enabled?'知识库备份已开启':'',...Array.from(failed,k=>k+'备份异常')].filter(Boolean).join('，')
 }
 const recovery=FlorianRecovery.create({
  kind:'main',restore:recover,
  async capture(){
   const p=checked(),a=await F.pack(p);
   return {title:p.data.reader.book.title+' · '+p.count+' 份原件',record:a.index,files:p.pdfs.map((blob,i)=>({blob,hash:p.data.files[i].hash}))}
  },report:(s,bad)=>report('主项目',s,bad)
 });
 const library=FlorianRecovery.create({
  kind:'library',action:'下载备份',
  async capture(){
   const rows=await Knowledge.list();
   if(!rows.length)return null;
   return {title:rows.length+' 个知识库项目',record:new Blob([await Knowledge.backup(rows)],{type:'application/json'})}
  },
  async restore(load){
   const {record,entry}=await load();
   save(record,'知识库备份-'+entry.time+'.json');note('已请求下载。到「跨项目知识库」选择导入项目，预览后确认。')
  },
  report:(s,bad)=>report('知识库',s,bad)
 });
 g.addEventListener('florian-library-changed',library.schedule);
 const labelFiles=()=>{
  $('linkCount').textContent=sources.length?'已选 '+sources.length+' 份 PDF':'未选 PDF';
  $('linkRead').disabled=work||!$('linkIndex').files.length
 };
 const clearLink=()=>{sources=[];for(const id of ['linkIndex','linkPDF','linkFolder'])$(id).value='';labelFiles()};
 function reset(){
  if(recovery.enabled)recovery.stop();
  last=null;clearTimeout(timer);first=0;clearParts();clearLink()
 }
 function clearParts(){$('storeParts').replaceChildren();$('storeParts').hidden=true}
 const updateControls=p=>{
  $('storageFull').disabled=work||p.over||p.blocked;
  for(const k of ['storeSplit','storeIndex','storeDirectory'])$(k).disabled=work||p.blocked;
  $('storeSplit').textContent='生成 '+Math.ceil(p.size/(step*1024**2))+' 卷';
  $('storeSplit').classList.toggle('strong',p.over);
  $('storageFull').classList.toggle('strong',!p.over);
  labelFiles()
 };
 function showSourceList(){
  const list=$('storeList');list.replaceChildren();
  if(!$('storeSources').open||!dialog.open||!last)return;
  const p=capture(),byHash=new Map([p.data.reader.book,...p.data.shelf.books].map(b=>[b.sha256,b]));
  for(const [i,r]of p.data.files.entries()){
   const row=document.createElement('div'),name=document.createElement('div');
   row.className='fr-version';
   const b=byHash.get(r.hash);
   name.textContent=b.filename+' · '+F.label(r.size)+' · '+r.hash.slice(0,10);
   row.append(name,button('保存原件',()=>save(p.pdfs[i],b.filename,'application/pdf')));list.append(row)
  }
 }
 function paint(p){
  const {count,size,meta,bytes,blocked,over}=p;
  last={count,size,meta,bytes,blocked,over,at:version()};
  const warn=blocked||over,base=Math.max(size,projectByteLimit);
  $('projectSize').textContent=(warn?'需处理 · ':'')+F.label(size);
  center.classList.toggle('error',warn);
  $('storeTotal').textContent=F.label(size);$('storeBudget').textContent=' / 320 MiB';
  $('storeHealth').textContent=blocked?'清单超限':over?'建议分卷':'可整包保存';
  $('storeHealth').classList.toggle('error',warn);
  $('storePdfs').textContent=count+' 份原件 · '+F.label(bytes);
  $('storeNotes').textContent='文字及记录 · '+F.label(meta+12);
  $('storeSource').style.width=(100*bytes/base)+'%';
  $('storeMeta').style.width=(100*(meta+12)/base)+'%';
  $('storeHint').textContent=blocked?'文字清单超过 110 MiB。请分别导出各册成果再精简项目。':over?'已超出单文件上限 '+F.label(size-projectByteLimit)+'。请分卷保存，或保存索引并保留原件。':'已合并 01 和 02 中内容相同的原件。单份 PDF 限 150 MiB，记录限 110 MiB。';
  $('storeHint').classList.toggle('error',warn);
  if(dialog.open){updateControls(p);showSourceList()}
 }
 function measure(){
  clearTimeout(timer);first=0;
  try{
   const p=capture();paint(p);
   if(location.hash==='#2')Shelf.refresh()
  }catch(e){
   last=null;$('projectSize').textContent='待核对';$('storeTotal').textContent='待核对';
   $('storeHealth').textContent='请检查原件';$('storeHealth').classList.add('error');
   for(const id of ['storePdfs','storeNotes','storeBudget'])$(id).textContent='';
   for(const id of ['storeSource','storeMeta'])$(id).style.width='0';
   for(const id of ['storageFull','storeSplit','storeIndex','storeDirectory'])$(id).disabled=true;
   $('storeHint').textContent=e.message;note(e.message,true)
  }
 }
 function change(){
  clearTimeout(timer);if(!first)first=Date.now();
  timer=setTimeout(measure,Math.max(0,Math.min(450,3000-(Date.now()-first))));
  if(!$('storeParts').hidden){clearParts();note('内容有变化，请重新生成全部分卷。',true)}
  recovery.schedule()
 }
 const setTab=history=>{
  $('storageFiles').setAttribute('aria-pressed',String(!history));
  $('storageHistory').setAttribute('aria-pressed',String(history));
  $('storeHistory').hidden=!history;$('storeActions').hidden=history;
  if(history){
   recovery.mount($('storeAutos'),'为此窗口开启主项目备份');
   library.mount($('storeLibrary'),'为此窗口开启知识库备份')
  }
  dialog.querySelector('.fp-body').scrollTop=0
 };
 function show(){
  if(!dialog.open)dialog.showModal();
  setTab(false);note('项目和索引可能含私人文字。请在自己的设备上保管。');measure()
 }
 dialog.addEventListener('cancel',e=>{if(work)e.preventDefault()});
 dialog.addEventListener('close',()=>{clearLink();clearParts();$('storeList').replaceChildren();$('storeSources').open=false});
 center.onclick=show;
 $('storageClose').onclick=()=>dialog.close();
 $('storageFiles').onclick=()=>setTab(false);
 $('storageHistory').onclick=()=>setTab(true);
 $('storeSources').ontoggle=showSourceList;
 $('storageFull').onclick=()=>{dialog.close();$('saveAll').click()};
 $('storeOpen').onclick=()=>$('openAll').click();
 $('storeKB').onclick=()=>{dialog.close();$('kb-open').click()};
 $('storeStep').onchange=()=>{step=Number($('storeStep').value);clearParts();if(last)updateControls(last)};
 $('storeSplit').onclick=()=>run(async()=>{
  clearParts();
  const rev=version(),p=checked(),a=await F.pack(p),parts=F.split(a,step);
  failIf(rev!==version(),'内容有变化，请重新生成分卷。');
  const box=$('storeParts'),done=new Set(),msg=document.createElement('div');box.append(msg);
  const refresh=()=>{msg.textContent='共 '+parts.length+' 卷，已请求下载 '+done.size+' 卷。'+(done.size===parts.length?'请在下载目录核对文件是否齐全。':'逐个点击下载，全部收齐后再关闭。')};
  parts.forEach(({blob,name},i)=>{
   const b=button('第 '+(i+1)+' 卷 · '+F.label(blob.size),()=>{
    if(version()!==rev){clearParts();note('内容有变化，请重新生成全部分卷。',true);return}
    save(blob,name,'application/octet-stream');done.add(i);b.textContent='重新下载第 '+(i+1)+' 卷';refresh()
   });
   b.title=name;box.append(b)
  });
  refresh();box.hidden=false;note('同组文件名开头相同，带顺序号和总卷数。分卷含原件。');
  box.scrollIntoView({block:'nearest'})
 });
 $('storeIndex').onclick=()=>run(async()=>{
  const rev=version(),a=await F.pack(checked());
  failIf(rev!==version(),'内容有变化，请重试。');
  save(a.index,'工坊-'+a.id.slice(0,12)+'.flindex','application/octet-stream');
  note('已请求下载索引，不含 PDF。请备齐「查看要保留的原件」中的文件。')
 });
 if(typeof g.showDirectoryPicker==='function'){
  $('storeDirectory').hidden=false;
  $('storeDirectory').onclick=()=>run(async()=>{
   let dir;
   try{dir=await g.showDirectoryPicker({mode:'readwrite'})}catch(e){if(e.name==='AbortError'){note('已取消。');return}throw e}
   const rev=version(),p=checked(),a=await F.pack(p);let written=0;
   for(const [i,r]of p.data.files.entries()){
    note('正在核对目录中的原件 '+(i+1)+' / '+p.count+' …');
    if(await putNew(dir,r.hash+'.pdf',p.pdfs[i],r.hash))written++
   }
   failIf(rev!==version(),'打包期间有新编辑，已写原件保留，请重新保存索引。');
   await putNew(dir,'工坊-'+a.id.slice(0,12)+'.flindex',a.index,await digest(await a.index.arrayBuffer()));
   directorySaved(rev);
   note('目录已核验。新增 '+written+' 份原件，复用 '+(p.count-written)+' 份，索引 '+a.id.slice(0,12)+'。'+(rev!==version()?'有新编辑，请再次保存。':''))
  })
 }
 $('linkIndex').onchange=labelFiles;
 for(const k of ['linkPDF','linkFolder'])$(k).onchange=e=>{sources=Array.from(e.target.files).filter(f=>/\.pdf$/i.test(f.name));labelFiles()};
 $('linkRead').onclick=()=>openFiles([$('linkIndex').files[0],...sources]);
 g.addEventListener('DOMContentLoaded',measure);
 return {paint,change,reset,openFiles,show,note,busy,loaded(){dialog.close();measure()},
  warning(n){
   if(last?.at===version()&&n===last.bytes+12&&(last.over||last.blocked))return $('storeHint').textContent+' 无法整包保存。';
   return ''
  }}
}
})(globalThis);

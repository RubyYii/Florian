'use strict';
// 使用一次性浏览器上下文。目录操作指向该上下文的隔离存储，不访问用户文件夹。
const {chromium}=require('playwright'),a=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url'),app=f=>pathToFileURL(path.resolve(__dirname,'..',f)).href;
async function test(){
 const b=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 const srv=require('../tools/assistant.cjs').create('',async()=>{throw Error('model disabled')},async()=>true);
 const local=await srv.listen();
 const p=await b.newPage({acceptDownloads:true,viewport:{width:1320,height:920}});
 const l=id=>p.locator('#'+id),click=id=>l(id).click(),fill=(id,v)=>l(id).fill(v),value=id=>l(id).inputValue();
 const wait=(id,t)=>l(id).filter({hasText:t}).waitFor(),errors=[];
 const versions=kind=>p.locator('#'+kind+'-versions .fr-version');
 const count=async(kind,n)=>{await versions(kind).nth(n-1).waitFor();a.equal(await versions(kind).count(),n)};
 const saved=(kind,s='本机已备份')=>p.locator('#'+kind+'-versions').locator('..').locator('.fr-msg').filter({hasText:s}).waitFor();
 const capture=async name=>{
  if(process.env.FLORIAN_CHECK)await p.screenshot({path:path.join(process.env.FLORIAN_CHECK,name+'.png')})
 };
 const stats=()=>p.evaluate(async()=>{
  const db=await new Promise((ok,no)=>{const r=indexedDB.open('florian-recovery-1');r.onsuccess=()=>ok(r.result);r.onerror=no});
  const data=await Promise.all(['versions','records','originals'].map(k=>new Promise((ok,no)=>{
   const r=db.transaction(k).objectStore(k).getAll();r.onsuccess=()=>ok(r.result);r.onerror=no
  })));
  db.close();
  return {versions:data[0].length,records:data[1].length,originals:data[2].length,
   titles:data[0].map(v=>v.title),times:data[0].map(v=>v.time).sort(),main:data[0].filter(v=>v.kind==='main').length}
 });
 const history=async()=>{await click('projectCenter');await click('storageHistory')};
 const desk=app('打开工坊.html')+'#1';
 p.setDefaultTimeout(11000);let accept=true;
 p.on('dialog',d=>accept?d.accept():d.dismiss());p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 await p.route(/^https?:/,r=>r.request().url().startsWith(local)?r.continue():(errors.push('unexpected network'),r.abort()));
 await p.addInitScript(()=>{window.showDirectoryPicker=async()=>navigator.storage.getDirectory()});
 try{
  await p.goto(local+'#1');await l('m1-tr').waitFor();await fill('m1-tr','第一份草稿');
  a.equal(await p.evaluate(async()=>!(await indexedDB.databases()).some(d=>d.name==='florian-recovery-1')),true);
  await click('projectCenter');await wait('storePdfs','2 份原件');
  const [chooser]=await Promise.all([p.waitForEvent('filechooser'),click('storeOpen')]);a(chooser.isMultiple());
  await click('storeDirectory');await wait('storeStatus','新增 2 份原件');
  await click('storeDirectory');await wait('storeStatus','复用 2 份');
  const inDir=()=>p.evaluate(async()=>{const dir=await navigator.storage.getDirectory(),names=[];for await(const k of dir.keys())names.push(k);return names.sort()});
  const first=await inDir();a.equal(first.length,3);
  await click('storageClose');await fill('m1-tr','目录新稿');await click('projectCenter');
  await click('storeDirectory');await wait('storeStatus','新增 0 份原件');
  const next=await inDir();a(next.length===4&&first.every(s=>next.includes(s)));
  const name=first.find(f=>f.endsWith('.pdf'));
  await p.evaluate(async name=>{
   const dir=await navigator.storage.getDirectory(),w=await (await dir.getFileHandle(name)).createWritable();
   await w.write('unrelated');await w.close()
  },name);
  await click('storeDirectory');await wait('storeStatus','内容不符');
  a.equal(await p.evaluate(async name=>{
   const dir=await navigator.storage.getDirectory();return (await (await dir.getFileHandle(name)).getFile()).text()
  },name),'unrelated');
  console.log('PASS directory: verified writes, reuse, new index, conflict kept');
  await p.context().setOffline(true);await p.goto(desk);
  await fill('m1-tr','本机第一份草稿');await history();
  a(!await l('main-auto').isChecked());a(!await l('library-auto').isChecked());
  await l('main-auto').check();await saved('main');await count('main',1);
  await click('main-now');await saved('main');await count('main',1);
  const before=await stats();a.equal(before.originals,2);
  // 模拟最后一项写入才超配额。验证整笔事务回退，旧版本和“未保存”状态仍可用。
  await p.evaluate(()=>{
   const old=IDBObjectStore.prototype.add;
   IDBObjectStore.prototype.add=function(...args){
    if(this.name==='versions'){
     IDBObjectStore.prototype.add=old;throw new DOMException('test quota','QuotaExceededError')
    }
    return old.apply(this,args)
   }
  });
  await click('storageClose');await fill('m1-tr','不应写入的稿件');await history();await click('main-now');
  await saved('main','空间不足');a.deepEqual(await stats(),before);
  a.equal(await l('projectCenter').getAttribute('data-backup'),'failed');
  console.log('PASS simulated quota failure: old version and counters intact');
  for(let i=2;i<=4;i++){
   await click('storageClose');await fill('m1-tr','第 '+i+' 次编辑');await history();
   if(i>2)await click('main-now');
   await saved('main');await count('main',Math.min(i,3));
  }
  a.equal(await l('projectCenter').getAttribute('data-backup'),'on');
  const after=await stats();a.equal(after.main,3);a.equal(after.records,3);a.equal(after.originals,2);
  a(!after.times.includes(before.times[0]));
  await capture('main-copies');
  await l('main-auto').uncheck();await click('storageClose');await fill('m1-tr','不备份的新稿');
  await history();accept=false;await versions('main').first().getByText('恢复').click();
  await p.waitForFunction(()=>!document.getElementById('saveAll').disabled);
  a.equal(await value('m1-tr'),'不备份的新稿');accept=true;
  await p.reload();await history();a(!await l('main-auto').isChecked());await count('main',3);
  await p.evaluate(async()=>{
   const db=await new Promise((ok,no)=>{const q=indexedDB.open('florian-recovery-1');q.onsuccess=()=>ok(q.result);q.onerror=no});
   await new Promise((ok,no)=>{
    const tx=db.transaction(['versions','records'],'readwrite'),q=tx.objectStore('versions').getAll();
    q.onsuccess=()=>tx.objectStore('records').put(new Blob(['damaged']),q.result.sort((a,b)=>a.time-b.time)[0].key);
    tx.oncomplete=ok;tx.onabort=no
   });db.close()
  });
  const original=await value('m1-tr');
  await versions('main').last().getByText('恢复').click();await wait('storeStatus','备份记录不完整');
  a.equal(await value('m1-tr'),original);
  await versions('main').first().getByText('恢复').click();await wait('projectMsg','已恢复项目');
  a.equal(await value('m1-tr'),'第 4 次编辑');
  await history();await count('main',3);
  for(let i=3;i>0;i--){
   await versions('main').last().getByText('移除').click();await versions('main').nth(i-1).waitFor({state:'detached'});
   a.equal((await stats()).originals,i===1?0:2)
  }
  a.equal(await value('m1-tr'),'第 4 次编辑');
  console.log('PASS main: off by default, timed save, no duplicate, rotation, cancel, reload, restore, prune');
  await l('library-auto').check();await saved('library','知识库为空');
  a.equal((await stats()).versions,0);await click('storeKB');await wait('kb-count','0 个项目');
  const table='术语\tBaum\t树\t自拟词典\t第 1 条';
  await l('kb-files').setInputFiles({name:'练习.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(table)});
  await click('kb-confirm');await wait('kb-count','1 条材料');await click('kb-close');await history();
  await saved('library');await count('library',1);
  await p.reload();await history();await count('library',1);a(!await l('library-auto').isChecked());
  const [d]=await Promise.all([p.waitForEvent('download'),versions('library').first().getByText('下载备份').click()]);
  const raw=fs.readFileSync(await d.path()),data=JSON.parse(raw.toString().replace(/^\uFEFF/,''));
  a.equal(data.kind,'florian-library-v1');a.equal(data.projects.length,1);
  await click('storeKB');await wait('kb-count','1 条材料');
  await l('kb-files').setInputFiles({name:'恢复.json',buffer:raw,mimeType:'application/json'});
  await l('kb-preview').waitFor();await click('kb-cancel');await wait('kb-count','1 条材料');
  await click('kb-close');
  console.log('PASS knowledge: no empty versions, automatic update, backup download, preview without import');
  await p.goto(app('01_史料校译.html'));await wait('name','城中来信');
  await fill('zh','自拟初稿');await click('editorBackup');await l('edition-auto').check();await saved('edition');await count('edition',1);
  await click('close');await fill('zh','自拟修订稿');await click('editorBackup');await count('edition',2);
  await capture('edition-copies');
  const totals=await stats();a.equal(totals.originals,2);a.equal(totals.versions,3);a.equal(totals.records,3);
  await p.reload();await wait('name','城中来信');await click('editorBackup');await count('edition',2);
  a(!await l('edition-auto').isChecked());await versions('edition').first().getByText('恢复').click();
  await wait('dirty','从备份恢复');a.equal(await value('zh'),'自拟修订稿');
  await click('editorBackup');await versions('edition').last().getByText('恢复').click();
  await l('panel').waitFor({state:'hidden'});a.equal(await value('zh'),'自拟初稿');
  console.log('PASS edition: timed save and independent restoration of both versions');
  a.deepEqual(errors,[])
 }catch(e){
  console.error(await p.evaluate(()=>['projectMsg','storeStatus','msg','err','kb-status'].map(id=>document.getElementById(id)?.textContent).concat([...document.querySelectorAll('.fr-msg')].map(el=>el.textContent))));
  await capture('recovery-error');throw e
 }finally{srv.server.close();await b.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});

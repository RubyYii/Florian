const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{chromium}=require('playwright'),assert=require('node:assert/strict');
process.chdir(path.resolve(__dirname,'..'));
const preview=process.argv.includes('--preview');
const {execFileSync}=require('child_process');
const tmp=preview?'核验/首轮预览.tmp.html':'打开两馆对照.html';
async function run(){
 if(preview){
   const read=name=>JSON.parse(fs.readFileSync(name,'utf8'));
   const test=read('记录/题本与核对键.json'),sources=read('材料/来源.json'),more=read('记录/追加题本.json');
   const rows=fs.readFileSync('记录/局部原始回答.jsonl','utf8').trim().split('\n').map(x=>{const r=JSON.parse(x);return {...r.in,model:r.model,raw:r.response.message.content,finish:r.response.done_reason,choice:r.choice,ok:r.choice===r.in.gold}});
   const data={test,sources,more,models:[...new Set(rows.map(r=>r.model))],rows,summary:[],env:{}};
   const payload=[];
   const sharp=require('sharp');
   for(const [k,r] of Object.entries(sources)) payload.push('<script type="text/plain" id="img'+k+'">'+(await sharp('原图/'+k+'.jpg').resize(620).jpeg().toBuffer()).toString('base64')+'</script>');
   for(const x of test.cuts)payload.push('<script type="text/plain" id="img'+x.hash+'">'+fs.readFileSync(x.path).toString('base64')+'</script>');
   let html=fs.readFileSync('脚本/报告模板.html','utf8').replace('/*DATA*/',()=>JSON.stringify(data).replaceAll('<','\\u003c')).replace('<!--PAYLOAD-->',()=>payload.join('\n'));
   fs.writeFileSync(tmp,html);
 }
 const b=await chromium.launch({channel:'chrome',headless:true}); const seen=new Set(),errors=[],net=[];
 try{
 const pg=await b.newPage({offline:true,viewport:{width:1370,height:917}});
 pg.setDefaultTimeout(40000);
 pg.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 pg.on('request',r=>{if(/^https?:/.test(r.url()))net.push(r.url())});
 await pg.goto(pathToFileURL(path.resolve(tmp)).href,{waitUntil:'load'});
 const click=async(a,n)=>pg.locator('[data-a="'+a+'"]'+(n===undefined?'':'[data-n="'+n+'"]')).first().click();
 const chk=async(tag)=>{
  const st=await pg.evaluate(async()=>{await Promise.all([...document.querySelectorAll('main img')].map(t=>t.decode()));return [document.body.scrollWidth,innerWidth,document.querySelector('main').innerText.length]});
  assert(st[0]<=st[1]+1&&st[2]>50,tag+JSON.stringify(st));seen.add(tag)
 };
 const shot=async(name)=>{await chk(name);await pg.screenshot({path:'核验/'+name+'.png',fullPage:true})};
 await shot(preview?'对读初检':'两馆对读');await pg.setViewportSize({width:375,height:812});await shot(preview?'窄屏初检':'窄屏对读');if(preview)return;
 for(const w of [1440,360]){
   await pg.setViewportSize({width:w,height:920});await click('page',0);
   for(let j=0;j<3;j++){await click('scene',j);for(const k of ['image','aligned','swapped','noimage']){await click('cond',k);await chk([w,j,k].join('/'));assert.equal(await pg.locator('.resp').count(),4)}}
   await click('scene',2);await click('cond','swapped');await pg.locator('.resp button').nth(3).click();assert(await pg.locator('#detail').isVisible());assert((await pg.locator('#dtitle').innerText()).includes('V07'));
   await pg.locator('#detail img').click();await click('size');await pg.keyboard.press('Escape');await pg.keyboard.press('Escape');await click('full');await pg.keyboard.press('Escape');
   await click('page',1);for(const m of [0,1]){await click('model',m);for(const g of [0,1,2]){await click('group',g);await chk('res'+w+m+g);assert.equal(await pg.locator('.tablewrap tbody tr').count(),6);assert.match(await pg.locator('#findings').innerText(),/对回答中/)}}
   await click('group',0);if(w>1000)await shot('逐题试测');
   await click('page',2);for(const m of [0,1]){await click('model',m);await chk('roles'+w+m);assert.equal(await pg.locator('.snippets').count(),6)}
   if(w>1000){await click('model',0);await shot('视角短评')}
   await click('page',3);await chk('source'+w)
 }
 assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
 const check={views:[...seen],errors,net};fs.writeFileSync('核验/浏览实测.json',JSON.stringify(check,null,2));console.log('离线实开',seen.size,'项，无页面异常及外部请求。')
 } finally{await b.close();if(preview&&tmp==='核验/首轮预览.tmp.html')fs.unlinkSync(tmp)}
}
run().catch(e=>{console.error(e);process.exitCode=1});

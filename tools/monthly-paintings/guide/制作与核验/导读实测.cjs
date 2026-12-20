const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict'),fs=require('fs');
process.chdir(path.resolve(__dirname,'..'));
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const checks=[],errors=[],requests=[];
 try{
 const p=await browser.newPage({viewport:{width:1440,height:925},offline:true});
 p.on('pageerror',err=>errors.push(err.message));p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
 p.setDefaultTimeout(6000);
 await p.goto(pathToFileURL(path.resolve('打开十二月对读.html')).href);
 const shot=async(name)=>{await p.screenshot({path:'制作与核验/'+name+'.png',fullPage:true})};
 const test=async(desc)=>{await p.evaluate(async()=>{await Promise.all([...document.querySelectorAll('main img')].map(el=>el.decode()));await new Promise(r=>requestAnimationFrame(()=>r()))});
 const facts=await p.evaluate(()=>({title:document.querySelector('main h2').textContent,body:document.body.scrollWidth,w:window.innerWidth,images:[...document.querySelectorAll('main img')].map(el=>[el.naturalWidth,el.naturalHeight]),maps:[...document.querySelectorAll('.zoom')].map(e=>{const p=e.getBoundingClientRect(),c=e.querySelector('img').getBoundingClientRect();return p.width>100&&p.height>100&&p.left+1>=c.left&&p.top+1>=c.top&&p.bottom<c.bottom+1&&p.right<c.right+1})}));
 assert(facts.w>=facts.body-1,desc+' overflow '+JSON.stringify(facts));assert(facts.images.every(r=>r[0]>=1500&&r[1]>2600));assert(facts.maps.every(Boolean),desc+' invalid crop '+JSON.stringify(facts));checks.push(desc)};
 const go=async(k,n=0)=>p.locator('[data-act="'+k+'"]').nth(n).click();
 await test('电脑默认');await shot('并排对读');
 await go('focus-view');await p.locator('#large').evaluate(im=>im.decode());await go('native');assert(await p.locator('#large').evaluate(im=>im.width===im.naturalWidth));await go('plus');await go('minus');await go('fit');await go('focus');await p.keyboard.press('Escape');
 await go('spot',1);await test('第二处');await go('all');await test('双全图');
 for(let i=0;i<6;i++){await p.locator('#compare').selectOption(String(i));await test('组'+i);await go('spot',1);await test('组'+i+'第二处')}
 for(let i=0;i<12;i++){
 await p.locator('nav button').nth(i).click();await test('单轴'+i);if(i===4)await shot('五月');
 await go('spot',1);await test('单轴'+i+'第二处');}
 await go('pair');await test('转并排');await go('prev');await go('next');await go('refs');assert(await p.locator('#refs').isVisible());await p.keyboard.press('Escape');
 await p.setViewportSize({width:390,height:844});await p.locator('#compare').selectOption('0');await test('手机并排');await shot('窄屏对读');
 await go('focus-view',1);await go('native');await go('fit');await go('close',1);await p.locator('nav button').nth(3).click();await test('手机单图');await shot('窄屏四月');
 await p.setViewportSize({width:320,height:730});await go('pair');await test('极窄屏并排');
 assert.equal(errors.length,0);assert.equal(requests.length,0);console.log('通过',checks.length,'项，无页面异常/在线请求');fs.writeFileSync('制作与核验/导读测试.json',JSON.stringify({checks,errors,requests},null,2));
 }catch(e){console.log(errors);throw e}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

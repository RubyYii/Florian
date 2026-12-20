const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
process.chdir(path.resolve(__dirname,'..'));
(async()=>{
const chrome=await chromium.launch({channel:'chrome',headless:true});
try{
 const p=await chrome.newPage({viewport:{width:1480,height:950},offline:true});
 p.setDefaultTimeout(40000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(pathToFileURL(path.resolve('../../../01_史料校译.html')).href);
 await p.locator('#open').click();
 await p.locator('#sourceFiles').setInputFiles(path.resolve('两馆月令图·五轴对照.fedit'));
 await p.getByRole('button',{name:'打开所选',exact:true}).click();
 await p.waitForFunction(()=>document.querySelector('#name').textContent.includes('两馆月令图'),null,{timeout:60000}).catch(async e=>{console.log((await p.locator('body').innerText()).slice(-290));throw e});
 const titles=await p.locator('#pages').innerText();console.log(titles.replace(/\s+/g,' ').slice(0,265));assert(titles.includes('三月赏桃')&&titles.includes('台北')&&titles.includes('四月流觞'));
 assert((await p.locator('#memo').inputValue()).includes('秋千'));
 await p.locator('#illustrate').click();await p.waitForTimeout(640);
 console.log('图文互证',(await p.locator('body').innerText()).slice(-450));await p.screenshot({path:'核验/工坊实开.png'});
 assert.equal(errors.length,0);console.log('本地离线实开通过')
}finally{await chrome.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

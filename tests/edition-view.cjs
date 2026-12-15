const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const dir=process.env.FLORIAN_CHECK||fs.mkdtempSync(path.join(require('node:os').tmpdir(),'edition-shots-'));
fs.mkdirSync(dir,{recursive:true});
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1420,height:910}});p.on('pageerror',e=>console.log('ERROR',e.message));p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,145))});p.on('dialog',d=>d.accept());await p.goto(pathToFileURL(path.resolve(__dirname,'..','01_史料校译.html')).href);await p.waitForFunction(()=>!document.querySelector('#open').disabled,null,{timeout:12000});
console.log(await p.locator('body').innerText().then(t=>t.slice(0,420)));await p.screenshot({path:path.join(dir,'desk.png')});
await p.click('#next');await p.click('#segments button:last-child');await p.screenshot({path:path.join(dir,'notes.png')});
await p.setViewportSize({width:390,height:840});await p.screenshot({path:path.join(dir,'phone.png'),fullPage:true});
}finally{await b.close()}})().catch(e=>{console.log(e.stack.slice(0,500));process.exitCode=1})

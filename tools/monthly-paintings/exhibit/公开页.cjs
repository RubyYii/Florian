'use strict';
// 公开页只允许两张已经核定来源的局部和缩图。没有原图、模型回答或工作目录。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const folder=path.resolve(process.argv[2]||path.join(__dirname,'../pilot'));
const here=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const load=name=>JSON.parse(fs.readFileSync(path.join(folder,name),'utf8'));
const source=load('材料/来源.json'),test=load('记录/题本与核对键.json');
const allow={
  T04:['4b8137dc61caa6616677fdd94faf80fd69b2617fd83cc1e648143bd4ee14c84a','886d4ce080019785930b38f43a2c07a2be29ca74afbf8b8912a59afbdd12c9cd'],
  T03:['8211a147a495c7b19dba2a47e388322ec35485227ab53516eec599ece65d1456','a7a08126dde91add354c819b3785ae1f228efab6a9cb4d1f89b78694e5144c72']
};
function image(hash){
 const bytes=fs.readFileSync(path.join(folder,'材料',hash.slice(0,16)+'.jpg'));
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),hash);
 return 'data:image/jpeg;base64,'+bytes.toString('base64');
}
function checkedURL(url,host){
 const u=new URL(url);
 assert.equal(u.protocol,'https:');assert.equal(u.hostname,host);assert(!u.username&&!u.password);
 return u.href;
}
const exhibits=Object.keys(allow).map(k=>{
 const [cut,full]=allow[k],f=test.cuts.find(f=>f.work===k),s=source[k];
 assert.equal(cut,f.hash);
 assert.equal(full,load('记录/追加题本.json').full[k]);
 const q=test.questions.find(v=>v.key===f.question);
 const size=test.sources[k].size;
 const scale=Math.min(512/size[0],448/size[1]),w=Math.round(scale*size[0]),h=Math.round(scale*size[1]);
 const box=f.box.map((v,i)=>i%2?(v*h/size[1]+(448-h)/2)/4.48:(v*w/size[0]+(512-w)/2)/5.12);
 const item={title:s.title,number:s.num,question:q.question,choices:q.choices,notes:q.notes,target:f.target,
    box,url:checkedURL(s.url,'digitalarchive.npm.gov.tw'),source:checkedURL(s.dir,'commons.wikimedia.org'),
    crop:image(cut),thumb:image(full)};
 assert.equal(item.choices.length,2);assert.equal(item.notes.length,2);
 return item;
});
const template=here('展页.html');
const shell=template.replace(/<nav [\s\S]*?<\/nav>/,'<nav aria-label="选择月份"><button data-month="0">四月 · 人物</button><button data-month="1">三月 · 楼阁</button></nav>')
 .replace('/*STYLE*/',()=>here('展页.css')+here('公开页.css'))
 .replace('/*SCRIPT*/',()=>here('公开页.js'))
 .replace('/*DB*/',()=>JSON.stringify(exhibits).replaceAll('<','\\u003c'))
 .replace('<!--MEDIA-->','').replace('<title>月令图对读','<title>月令图对读 · 公开体验');
assert(!shell.includes('/*DB*/'));assert(shell.length<1000000);
const out=path.join(__dirname,'index.html');
fs.writeFileSync(out,shell);
console.log('四月与三月，局部及定位缩图共四张。',fs.statSync(out).size,'bytes');

'use strict';
// 自编重叠扫描，整页与底部干扰、错位、取消、重新定位和按原页还原。
const {chromium}=require('playwright'),a=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
require('../app/edition-core');require('../app/illustration-core');require('../app/spread-align');
const I=Illustration,E=Edition,S=SpreadAlign;
function falseMatches(){
 const A=S.band([800,1200],I.part('A'),false,true),B=S.band([800,1200],I.part('B'),false,false);
 function strip(q,kind){
  const data=new Uint8ClampedArray(q.width*q.height*4).fill(255);
  for(let y=0;y<q.height;y++)for(let x=0;x<q.width;x++){
   const i=(y*q.width+x)*4,k=q===A?q.x+x:600+x;
   const ink=kind==='repeat'?(y%36<16&&k%40<8):(kind==='ruler'&&y>1080||kind==='local'&&y>510&&y<585)&&((k*37+y*7)^(k*y*13))%100<50;
   if(ink)data.fill(20,i,i+3)
  }
  return data
 }
 for(const kind of ['blank','ruler','local','repeat'])a(!S.estimate(A,B,strip(A,kind),strip(B,kind)).ok,kind);
}
falseMatches();
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'}),p=await browser.newPage({offline:true,viewport:{width:1350,height:880}}),errors=[];
 const at=id=>p.locator('#'+id),click=id=>at(id).click(),ready=()=>p.waitForFunction(()=>document.querySelector('#spAlign:enabled'));
 const apply=p.locator('#spCompare .solid'),good=()=>p.locator('#spCompare .solid:enabled').waitFor();
 const isRejected=async()=>{await p.locator('#spCompare .sa-state').filter({hasNotText:'正在本机'}).waitFor();a(await apply.isDisabled())};
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 p.on('dialog',d=>d.accept());p.setDefaultTimeout(12000);
 try{
  const url=pathToFileURL(path.resolve(__dirname,'../01_史料校译.html')).href;
  for(const dir of ['rtl','ltr','ttb']){
   await p.goto('about:blank');await p.goto(url+'#spread');await ready();await click('spClose');await click('fiKeep');
   const vertical=dir==='ttb',images=await p.evaluate(tall=>{
    const src=document.createElement('canvas');src.width=1440;src.height=1000;
    const ctx=src.getContext('2d');ctx.fillStyle='#f2e6ce';ctx.fillRect(0,0,1440,1000);
    let seed=132;const random=()=>((seed=seed*16807%2147483647)/2147483647);
    for(let i=0;i<1150;i++){
     const x=20+random()*1400,y=20+random()*960;
     ctx.fillStyle=i%2?'#403124':'#a3401e';
     ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=1.5+random()*3;ctx.beginPath();ctx.moveTo(x,y);
     for(let j=0;j<5;j++)ctx.lineTo(x+random()*32-16,y+random()*30-15);ctx.stroke()
    }
    return [[0,0,860,1000],[620,35,820,920],[0,0,780,1000]].map(([x,y,w,h],i)=>{
     const v=document.createElement('canvas');v.width=tall?h:w;v.height=tall?w:h;
     const dc=v.getContext('2d');if(tall)dc.setTransform(0,1,1,0,0,0);
     if(i===2){dc.fillStyle='#eee';dc.fillRect(0,0,w,h)}else dc.drawImage(src,x,y,w,h,0,0,w,h);
     return {bytes:v.toDataURL().split(',')[1],frame:[v.width,v.height]}
    })
   },vertical);
   const b={v:1,title:'自编重叠练习',edition:'',terms:'',pages:[],log:[],files:[]},files=[];
   for(const [i,img] of images.entries()){
    const png=Buffer.from(img.bytes,'base64');files.push(new Blob([png],{type:'image/png'}));
    b.pages.push(E.newPage(i));b.files.push({name:i+'.png',type:'png',size:png.length,sha:await E.digest(png)})
   }
   const g=I.create(b),frames=new Map(g.pages.map((s,i)=>[s.pageId,images[i].frame])),parts=g.pages.map(q=>I.part(q.pageId));
   // 已裁去两侧少量边框，第一片下移。验证差量叠加，第二片不得吃回已裁区域。
   parts[0].offset=12;parts[0].trim[vertical?3:2]=140;parts[1].trim[vertical?1:0]=80;
   if(dir==='rtl')parts.reverse();
   const draft={parts,direction:dir,name:'自编三片',note:''};
   I.setSpread(b,g,draft,frames,[]);
   const buffer=Buffer.from(await (await E.pack(b,files,g)).arrayBuffer());
   await click('open');await at('sourceFiles').setInputFiles({name:'自编.fedit',mimeType:'application/octet-stream',buffer});
   await at('modal').getByRole('button',{name:'打开所选',exact:true}).click();await at('panel').waitFor({state:'hidden'});
   await click('illustrate');await click('fiSpread');await ready();
   await click('spAlign');await p.locator('#spCompare select').selectOption('0');await good();
   await p.locator('#spCompare select').selectOption('1');await isRejected();await p.keyboard.press('Escape');
   await ready();a(await at('spUndoAlign').isHidden());
   await click('spAlign');await p.locator('#spCompare select').selectOption('0');await good();
   await apply.click();await ready();await click('spUndoAlign');await ready();a(await at('spUndoAlign').isHidden());
   await click('spAlign');await p.locator('#spCompare select').selectOption('0');await good();await apply.click();await ready();
   await click('spSave');await click('fiKeep');const [d]=await Promise.all([p.waitForEvent('download'),click('save')]);
   const out=await E.unpack(new Blob([fs.readFileSync(await d.path())]));
   a.deepEqual(out.b.pages,b.pages);a.deepEqual(out.b.files,b.files);
   const after=out.illustration.spreads[0].parts;if(dir==='rtl')after.reverse();
   const [left,right,blank]=after;a(Math.abs(right.scale-920)<=2);a(Math.abs(right.offset-47)<=2);
   a(Math.abs(860*(1-left.trim[vertical?3:2]/10000)-820*right.trim[vertical?1:0]/10000-620)<2);
   a.deepEqual(blank,parts[dir==='rtl'?0:2]);a.equal(left.offset,12);a.equal(out.illustration.spreads[0].revision,2);
   if(dir==='ltr'){
    const boundary=860*(1-.014);
    I.setSpread(b,g,{...draft,id:g.spreads[0].id},frames,[{name:'保护用例',bounds:[boundary-28,270,boundary+28,440]}]);
    const guarded=Buffer.from(await (await E.pack(b,files,g)).arrayBuffer());
    await click('open');await at('sourceFiles').setInputFiles({name:'已有局部.fedit',mimeType:'application/octet-stream',buffer:guarded});
    await at('modal').getByRole('button',{name:'打开所选',exact:true}).click();await at('panel').waitFor({state:'hidden'});
    await click('illustrate');await click('fiSpread');await ready();await click('spAlign');await good();await apply.click();
    await at('spMsg').filter({hasText:'保护用例'}).waitFor();a(await at('spUndoAlign').isHidden())
   }
   console.log('PASS',dir,right.scale,right.offset)
  }
  a.deepEqual(errors,[]);console.log('PASS 三向扫描、三页换缝、撤回、空白、标尺、局部、重复图案、已有裁边、保存重开及来源保护')
 }catch(err){console.log(errors,await p.locator('#spCompare .sa-state').textContent({timeout:300}).catch(()=>''));throw err}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

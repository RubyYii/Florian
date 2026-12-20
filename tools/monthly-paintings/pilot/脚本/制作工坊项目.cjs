const fs=require('fs'),assert=require('node:assert/strict'),path=require('path'),crypto=require('crypto'),sharp=require('sharp');
const base=path.resolve(__dirname,'..');process.chdir(base);
require('../../../../app/edition-core.js');require('../../../../app/illustration-core.js');
const E=Edition,I=Illustration;
const src=JSON.parse(fs.readFileSync('材料/来源.json','utf8'));
const {cuts,questions,sources}=JSON.parse(fs.readFileSync('记录/题本与核对键.json','utf8'));
const keys=Object.keys(src),pages=keys.map((k,i)=>E.newPage(i)),files=[];
const b={v:1,title:'两馆月令图 · 三组对读',edition:'本地研究样例 · 清宫两套画五轴 · 只保留读图线索',terms:'地域名是馆藏地。北京题名按故宫博物院总目，台北用國立故宮博物院所列月份。传称、推断、实验旁注均不作画上文字。',pages,files:[],log:[]};
(async()=>{
 const size={};
 for (const [i,k] of keys.entries()){
    const d=src[k],a=fs.readFileSync('原图/'+k+'.jpg'),file=new Blob([a],{type:'image/jpeg'}),sha=await E.digest(await file.arrayBuffer());
    const {width,height}=await sharp(a).metadata(),factor=Math.min(1,4600/Math.max(width,height));
    size[k]=[Math.ceil(width*factor),Math.ceil(height*factor)];
    assert.equal(sha,d.digest);assert.deepEqual([width,height],sources[k].size);files.push(file);
    const page=b.pages[i];page.label=(k.startsWith('T')?'台北':'北京')+' · '+d.title;
    const targets=cuts.filter(f=>f.work===k).map(f=>questions.find(q=>q.key===f.question));
    page.units[0].memo=['【观察题 · 待复核】',...targets.map(q=>q.question),d.institution+'《'+d.name+'》 '+d.num,d.url,d.ref+' '+d.dir,d.rights,'无原实验输入文件号佐证。题名与问题记在校记内，不用作原句或译文。'].join('\n');
    b.files.push({name:page.label+'.jpg',type:'jpg',sha,size:file.size})
 }
 const art=I.create(b),pageId=k=>art.pages[keys.indexOf(k)].pageId;
 const frames=new Map(keys.map(k=>[pageId(k),size[k]]));
 for(const f of cuts){
   const m=questions.find(q=>q.key===f.question),dims=sources[f.work].size;
   const r=f.box.map((u,j)=>Math.round(u*1e6/dims[j%2]));
   I.setFigure(b,art,pageId(f.work),size[f.work],r,m.title,f.question+' · '+m.title,'局部')
 }
 for (const q of questions){
   const parts=q.parts.map(([k])=>I.part(pageId(k)));
   I.setSpread(b,art,{id:crypto.randomUUID(),name:q.key+' · '+q.title,note:q.question+' 两幅分别保留各自的馆藏归属。',revision:1,direction:'ltr',parts},frames,[])
 }
 const data=await E.pack(b,files,art),output='两馆月令图·五轴对照.fedit';
 fs.writeFileSync(output,Buffer.from(await data.arrayBuffer()));
 const check=await E.unpack(new Blob([fs.readFileSync(output)]));
 assert.equal(check.files.length,5);assert.equal(check.illustration.figures.length,6);assert.equal(check.illustration.spreads.length,3);assert.equal(check.illustration.links.length,0);
 assert(check.b.pages.every(p=>p.units.every(u=>!u.text&&!u.zh&&!u.checked)));
 console.log('5 幅原件、6 处定位、3 组合看、0 条伪造原文链接，项目回读通过。')
})().catch(e=>{console.error(e);process.exitCode=1});

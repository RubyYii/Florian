'use strict';
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),sharp=require('sharp');
const {months,pairs}=require('./逐月注释.cjs');
const {references:R,catalogue}=require('./图源记录.json');
process.chdir(path.resolve(__dirname,'..'));
require('../../../../app/edition-core.js');
require('../../../../app/illustration-core.js');
const E=global.Edition,I=global.Illustration;
const bookTitle='雍正十二月行乐图';
const txt=i=>String(i+1).padStart(2,'0');
const output='打开十二月对读.html';
const b={v:1,title:bookTitle,edition:'北京故宫藏 · 故00006441｜书格分月图版 · 读图标记待核',terms:'清，佚名。郎世宁为待考的传称。月份沿用故宫总目。每页校记是本次导读，原文和译文字段有意留空。',log:[],pages:[],files:[]};
(async()=>{
 const files=[],frames=new Map(),uris=[],figs=[],digests=new Set();
 for(let i=0;i<months.length;i++){
  const [m,t,z,a,c,n,r]=months[i],q=catalogue[i],imgPath='图源/'+txt(i)+'-sg.jpg',data=fs.readFileSync(imgPath);
  assert.equal(m+t,q.title);assert.equal(q.topIndex,i+1);assert(q.own>q.second);
  const {width:w,height:h,format}=await sharp(data).metadata();assert.equal(format,'jpeg');
  const blob=new Blob([data],{type:'image/jpeg'});files.push(blob);
  q.width=w;q.height=h;q.path=imgPath;assert.equal(await E.digest(await blob.arrayBuffer()),q.sha256,'图源版本不符 '+imgPath);digests.add(q.sha256);
  q.bytes=blob.size;uris.push('<script type="text/plain" id="pic'+i+'">'+data.toString('base64')+'</script>');
  b.files.push({name:txt(i)+'_'+m+t+'.jpg',type:'jpg',sha:q.sha256,size:blob.size});
  const p=E.newPage(i);p.label=m+t;
  p.units[0].memo=['【读图提示，待核】'+z,'① '+a[0]+'　'+a[5],'② '+c[0]+'　'+c[5],n,'月份按故宫总目，题名未当作画上原文。郎世宁为待考归属。',...[...new Set(['catalog',r,...(r==='lnt'?['lnt2']:[]),'shuge','jpg'])].map(k=>R[k].join(' '))].join('\n');
  b.pages.push(p);
 }
 assert.equal(digests.size,12);
 const art=I.create(b);
 for(let i=0;i<12;i++){
  const q=catalogue[i],pageId=art.pages[i].pageId,k=Math.min(1,4600/Math.max(q.width,q.height)),frame=[Math.ceil(q.width*k),Math.ceil(q.height*k)];frames.set(pageId,frame);
  for(const [name,x,y,w,h,obs] of months[i].slice(3,5)){
   const rect=[x,y,x+w,y+h].map(n=>n*1000);
   I.setFigure(b,art,pageId,frame,rect,name,q.title,'局部');
   figs.push({month:i+1,title:q.title,name,rect,note:obs});
  }
 }
 for (const [l,r,li,ri,title,note] of pairs){
  const parts=[l-1,r-1].map(i=>I.part(art.pages[i].pageId));
  I.setSpread(b,art,{id:crypto.randomUUID(),name:months[l-1][0]+'与'+months[r-1][0]+' · '+title,note:'仅作两幅独立画轴的并置比较。'+note,revision:1,direction:'ltr',parts},frames,[]);
 }
 const file=await E.pack(b,files,art);
 const pkg=bookTitle+'·十二轴对读.fedit';fs.writeFileSync(pkg,Buffer.from(await file.arrayBuffer()));
 const u=await E.unpack(new Blob([fs.readFileSync(pkg)]));assert.equal(u.b.pages.length,12);assert.equal(u.files.length,12);
 assert.equal(u.illustration.figures.length,24);assert.equal(u.illustration.spreads.length,6);assert.equal(u.illustration.links.length,0);
 assert(u.b.pages.every(p=>!p.units[0].text&&!p.units[0].zh&&!p.units[0].checked));
 fs.writeFileSync('图源与定位.json', JSON.stringify({title:bookTitle,museum:'故宫博物院',id:'故00006441',attribution:'清代佚名，无款印。书格列郎世宁为可能作者，未定。',source:'本地画幅均取书格镜像目录，实测尺寸以每个文件为准。与故宫公开列表预览比对，无原作鉴定含义。未使用其他版本填补。',comparison:'按整幅转为24×42灰度，逐张与所有候选作皮尔逊相关比较。own 为同月相关，topIndex 为最相近的候选月份，second 为第二高分。仅作构图及月序排查。',coordinates:'rect 存左、上、右、下，单位为原图宽高的百万分之一，原点为左上角。导读与标记未作独立学术复核。',references:R,images:catalogue,figures:figs,pairs,additionalChecks:["https://commons.wikimedia.org/wiki/File:%E9%9B%8D%E6%AD%A3%E5%8D%81%E4%BA%8C%E6%9C%88%E8%A1%8C%E4%B9%90%E5%9B%BE%E8%BD%B4%E4%B9%8B%E6%AD%A3%E6%9C%88%E8%A7%82%E7%81%AF.png","https://commons.wikimedia.org/wiki/File:%E9%9B%8D%E6%AD%A3%E5%8D%81%E4%BA%8C%E6%9C%88%E8%A1%8C%E4%B9%90%E5%9B%BE%E8%BD%B4%E4%B9%8B%E4%BA%94%E6%9C%88%E7%AB%9E%E8%88%9F.jpg"]},null,2));
 console.log('重读校验通过',file.size,'bytes',u.files.length,'轴',u.illustration.figures.length,'局部',u.illustration.spreads.length,'合看',u.illustration.links.length,'原文链接');
 if(!fs.existsSync('制作与核验/导读模板.html'))return;
 const template=fs.readFileSync('制作与核验/导读模板.html','utf8');
 const html=template.replace('/*__DATA__*/',()=>JSON.stringify({months,pairs,R,catalogue})).replace('<!--ORIGINALS-->',()=>uris.join('\n'));
 fs.writeFileSync(output,html);console.log(output,fs.statSync(output).size);
})().catch(e=>{console.error(e);process.exitCode=1});

/* 离线自编练习。全部线条与文字在本机生成，无历史出处。 */
((g)=>{
'use strict';
const I=g.Illustration,E=g.Edition;
function draw(i){
 const c=document.createElement('canvas');c.width=1240;c.height=1500;
 const d=c.getContext('2d'),ink='#303d38',light='#64746b',red='#ac4b36',paper='#fcf6e5';
 d.fillStyle=paper;d.fillRect(0,0,1240,1500);d.lineCap='round';d.lineJoin='round';
 const path=(p,w=3,color=ink,fill='')=>{
  const s=new Path2D(p);if(fill){d.fillStyle=fill;d.fill(s)}
  d.strokeStyle=color;d.lineWidth=w;d.stroke(s)
 };
 const line=(x,y,X,Y,w,color)=>path('M'+x+' '+y+' L'+X+' '+Y,w,color);
 function vertical(s,x,y,size,color=ink){
  d.font=size+'px KaiTi, STKaiti, SimSun, serif';d.fillStyle=color;d.textAlign='center';
  [...s].forEach((ch,n)=>d.fillText(ch,x,y+n*size*1.17))
 }
 d.strokeStyle=ink;d.lineWidth=6;d.strokeRect(53,52,1134,1396);d.lineWidth=1.8;d.strokeRect(65,64,1110,1372);
 line(1020,65,1020,1436);vertical(i?'橋說續記':'江橋二式',1100,178,82);
 vertical('自編習圖',1096,1050,48,red);
 d.strokeStyle=red;d.lineWidth=4;d.strokeRect(1052,987,90,260);
 vertical(i?'二':'一',1098,1376,46);
 function river(y,arched){
  d.save();d.translate(84,y);
  for(let j=0;j<4;j++)path('M115 '+(200+j*6)+' Q227 '+(60+j*7)+' 304 '+(140+j*5)+' Q465 '+(12+j*6)+' 590 '+(170+j*2),1.8,'#b0b09b');
  for(let k=0;k<6;k++){
   const x=440+k*35,h=125+18*Math.cos(k*2);
   path('M'+x+' '+h+' q12 -2 18 6 q2 -7 15 -12',2,light)
  }
  for(let n=0;n<60;n++){
   let x=50+n*179%552,h=385+n*93%120;
   path('M'+x+' '+h+' q35 3 66 -1 t'+(35+n%5*6)+' 0',n%4?1.5:2.4,'#758980')
  }
  const bank='M16 278 Q65 232 169 306 L225 370 Q202 394 134 390 L89 412 18 411';
  for(let j=0;j<2;j++){
   d.save();if(j){d.translate(780,0);d.scale(-1,1)}
   path(bank,4,ink,'#f0edda');
   for(let k=0;k<12;k++)path('M'+(18+k*9)+' '+(294+k*4)+' l32 -4 l35 22 l-20 23',1.8,light);
   d.restore()
  }
  if(arched){
   path('M156 326 Q390 -5 624 326 L614 378 Q390 56 166 378 Z',5,ink,'#e6e3cb');
   path('M156 337 Q390 9 624 337',2);
   for(let k=1;k<12;k++){
    const t=k/12,x=156+468*t,h=326-662*t*(1-t);
    line(x,h+7,x+20*(.5-t),h+45,2.4)
   }
  }else{
   for(let x of [249,505]){
    path('M'+x+' 290 h36 l8 120 h-50 Z',4,ink,'#f0ebd5');
    line(x+15,312,x+15,407,2)
   }
   path('M147 261 h486 v43 H147 Z',5,ink,'#ede8cf');line(149,287,630,287)
  }
  let prev=null;
  for(let k=0;k<=12;k++){
   const t=k/12,x=156+468*t,h=arched?326-662*t*(1-t):261;
   line(x,h-51,x,h,6);
   if(prev){line(...prev,x,h-39,4);line(prev[0],prev[1]+17,x,h-22,2)}
   prev=[x,h-39]
  }
  for(let j=0;j<2;j++){
   d.save();d.translate(j?705:70,j?250:233);if(j)d.scale(-.72,.82);
   path('M-16 42 Q8 -23 2 -110 M-1 -34 L-26 -84 M1 -62 L35 -98',6);
   for(let k=0;k<24;k++){
    const x=(k*31)%90-42,h=-74-(k*17)%46;
    path('M'+x+' '+h+' q12 -15 23 1 q-11 7 -23 -1',2.3,ink,'#8b9e86')
   }d.restore()
  }
  d.restore()
 }
 if(!i){
  river(140,true);river(805,false);line(66,750,1020,750);line(878,65,878,1436);
  vertical('上圖一拱跨水',949,190,60);vertical('下圖平梁雙墩',949,883,60)
 }else{
  for(let x=899;x>100;x-=138)line(x,66,x,1436,1.5,'#a39d85');
  vertical('二橋皆以木為之',960,189,72);
  vertical('或言每歲一葺',825,189,72);
  vertical('圖中未記其年',687,189,72);
  vertical('觀形可以知異',543,189,72);
  vertical('究其材則尚待考',407,189,72);
  vertical('練習用文',248,1090,42,red)
 }
 return c
}
g.IllustrationDemo=async()=>{
 const texts=[['上圖一拱跨水','下圖平梁雙墩'],['二橋皆以木為之','或言每歲一葺','圖中未記其年','觀形可以知異','究其材則尚待考']];
 const b={v:1,title:'江桥二式',edition:'自编练习，非史料',terms:'',pages:[],files:[],log:[]},files=[];
 for(const [i,lines] of texts.entries()){
  const blob=await new Promise(r=>draw(i).toBlob(r));files.push(blob);
  b.files.push({name:'自编桥图-'+(i+1)+'.png',size:blob.size,type:'png',sha:await E.digest(await blob.arrayBuffer())});
  const p=E.newPage(i);b.pages.push(p);p.label=i?'二':'一';
  p.units=lines.map((text,j)=>({...E.unit('正文',i?[.728-.112*j,.079,.089,.51]:[.72,.068+j*.458,.09,.387]),text}));
  for(const u of p.units)E.manual(b,p,u,'核原文')
 }
 const a=I.create(b),mk=(r,name)=>I.setFigure(b,a,a.pages[0].pageId,[1240,1500],r,name,'江桥二式');
 const f=mk([83000,115000,677000,441000],'拱桥'),h=mk([83000,562000,677000,888000],'平梁桥');
 const x=I.index(b,a),quote=(i,j)=>{const u=b.pages[i].units[j];return I.anchor(x,u.id,'text',0,u.text.length)};
 I.link(b,a,{figureIds:[f.id],anchors:[quote(0,0)],relation:'说明',basis:'题字在上图右侧，所写一拱与图形相合。',confirmed:true,
  claim:{statement:'上图画了一道桥拱。',stance:'支持',evidence:'桥面下只画出一个连续的拱形。',scope:'仅讨论上图形状',alternatives:'',state:'已确认'}});
 I.link(b,a,{figureIds:[f.id,h.id],anchors:[quote(1,0)],relation:'说明',basis:'下页首句以二橋回指前页两图。',confirmed:true,
  claim:{statement:'两座桥都是木制的。',stance:'无法判断',evidence:'桥身线条不足以区分木料与石料。',scope:'续记中的说法',alternatives:'查找用料记载。',state:'待核'}});
 return {b,files,illustration:a}
};
/* 横卷练习。三张独立原件，各有两侧书口。为检查尺幅和页缝，按同一虚构图景分段绘制。 */
function riverPage(part){
 const c=document.createElement('canvas');c.width=c.height=2400;
 const d=c.getContext('2d');d.scale(2.4,2.4);d.lineCap='round';d.lineJoin='round';
 const ink='#243e3d',paper='#f8f1dd',red='#af5034';
 const shape=(s,paint='',pen=ink,w=2)=>{
  const p=new Path2D(s);if(paint){d.fillStyle=paint;d.fill(p)}
  if(pen){d.strokeStyle=pen;d.lineWidth=w;d.stroke(p)}
 };
 const line=(x,y,X,Y,pen=ink,w=2)=>shape('M'+x+' '+y+'L'+X+' '+Y,'',pen,w);
 const disk=(x,y,r,paint)=>{d.fillStyle=paint;d.beginPath();d.arc(x,y,r,0,Math.PI*2);d.fill()};
 let seed=493;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 d.fillStyle=paper;d.fillRect(0,0,1000,1000);
 const vertical=(s,x,y,size,color=ink)=>{
  d.fillStyle=color;d.font=size+'px KaiTi, STKaiti, SimSun, serif';d.textAlign='center';
  [...s].forEach((v,i)=>d.fillText(v,x,y+i*size*1.18))
 };
 if(part===3){
  for(let x=100;x<=900;x+=135)line(x,55,x,945,'#bfb399',1);
  vertical('溪橋橫卷記',840,147,68);vertical('一橋三拱橫溪上',705,147,59);
  vertical('舟行塔影之西',570,147,59);vertical('或曰此舟載米',435,147,59);
  vertical('其所載則不可辨',300,147,59);vertical('自編習文',162,704,42,red);
  return c
 }
 d.save();d.beginPath();d.rect(50,0,900,1000);d.clip();d.translate(50-(2-part)*900,0);
 disk(2040,214,78,'#d88760');
 for(let j=0;j<4;j++){
  const pts=[],shade=['#e3e2cb','#c7d4c0','#adc5b7','#84aca1'][j];
  for(let x=-10;x<=2740;x+=9){
   const y=305+92*j-86*Math.cos(x/173+j*1.83)-60*Math.sin(x/89+j*6)-11*rand()-19*Math.sin(x/21+j);
   pts.push([x,y])
  }
  const ridge='M'+pts.map(p=>p.join(' ')).join(' L');
  shape(ridge+' L2740 655 L-10 655Z',shade,'');shape(ridge,'','#597b71',1.6);
  for(const [x,y] of pts)for(let k=0;k<2;k++){
   const dx=rand()*35,dy=12+rand()*55;
   shape('M'+x+' '+(y+3)+' q'+dx+' '+dy*.4+' '+(dx-8)+' '+dy,'','#46645e44',1.6)
  }
 }
 shape('M0 584 Q416 627 780 589 T1510 610 T2050 581 T2700 566 V1000 H0Z','#e7e9d6','#657e72',3);
 for(let i=0;i<480;i++){
  const x=rand()*2720,y=624+345*rand();
  shape('M'+x+' '+y+' q20 3 46 0 t'+(20+rand()*50)+' 1','',i%4?'#7f99903d':'#7f999093',1+1.5*rand())
 }
 for(let k=0;k<9;k++){
  const x=1100+48*k,y=195+Math.sin(k)*21+k*6;
  shape('M'+x+' '+y+' q14 -8 24 3 q8 -15 22 -11','',ink,2.5)
 }
 function pine(x,y,k){
  d.save();d.translate(x,y);d.scale(k,k);
  shape('M-10 13 Q24 -128 -14 -218 L-6 -217 Q27 -140 5 9Z','#63523c',ink,3);
  for(let j=0;j<5;j++){
   const X=(j%2?1:-1)*(85-j*16),Y=-98-j*37;
   shape('M0 '+(Y+49)+' Q'+X+' '+(Y+39)+' '+X+' '+Y,'',ink,6);
   for(let t=0;t<53;t++){
    const u=X+rand()*100-50,v=Y+rand()*31;
    disk(u,v,3+rand()*9,t%4?'#365b4e':'#79927a');line(u,v,u+rand()*17-9,v-rand()*17,ink,1.5)
   }
  }d.restore()
 }
 shape('M0 475Q209 473 352 545L568 598L674 697L460 728L244 692L0 737Z','#618a77',ink,3);
 shape('M1130 687L1220 596L1320 586L1510 637L1390 682Z','#789883',ink,3);
 for(let k=0;k<14;k++)pine(k*36,506+k*6,.26+rand()*.56);
 // 三个独立拱洞，中拱跨过原页分界。
 shape('M520 602 Q900 378 1280 602 L1280 684 L1235 684 Q1130 471 1025 684 L1010 684 Q900 414 790 684 L775 684 Q670 471 565 684 L520 684Z','#f5e6c9',ink,5);
 for(let i=0;i<3;i++){
  const x=670+i*230;
  shape('M'+(x-106)+' 674 Q'+x+' '+(i===1?376:440)+' '+(x+106)+' 674','',ink,2.8)
 }
 for(let k=0;k<=32;k++){
  const t=k/32,x=520+t*760,y=602-448*t*(1-t);
  line(x,y-41,x,y,ink,5);disk(x,y-41,4,ink)
 }
 for(const h of [0,10,30])shape('M520 '+(602-h)+' Q900 '+(378-h)+' 1280 '+(602-h),'',ink,4);
 for(let k=0;k<45;k++){
  const x=540+rand()*730,y=696+rand()*63;line(x,y,x+20+rand()*44,y+2,'#688879',2)
 }
 shape('M1660 701Q1818 728 1935 693L1885 742H1723Z','#714435',ink,5);
 line(1805,710,1805,435,ink,8);
 shape('M1799 459 Q1680 604 1695 671 L1799 650Z','#f6ead2',ink,4);
 shape('M1814 490 L1906 649 L1814 662Z','#dbb888',ink,4);
 for(let k=0;k<5;k++)line(1738-k*8,560+k*23,1797,555+k*23,'#8e6f52',2);
 shape('M2030 630 L2170 542 L2350 524 L2550 429 L2700 407 V969 Q2503 849 2339 760Z','#648976',ink,4);
 for(let i=0;i<10;i++)pine(2210+i*56,576-i*12,.56+rand()*.61);
 for(let k=0;k<5;k++){
  const x=2265,y=545-k*63,w=91-k*10;
  d.fillStyle='#f4e7c8';d.fillRect(x-w*.58,y-52,w*1.16,55);
  for(let i=-2;i<=2;i++)line(x+i*w*.28,y,x+i*w*.28,y-49,ink,6);
  shape('M'+(x-w)+' '+(y-52)+' q'+w*.57+' 7 '+w+' -41 q'+w*.55+' 49 '+w+' 41 q-'+w+' 42 -'+(w*2)+' 0Z','#365650',ink,3)
 }
 line(2265,192,2265,228,ink,5);disk(2265,189,7,ink);
 shape('M0 806L151 727L258 810L378 852L527 887L635 1000H0Z','#385d54',ink,4);
 pine(114,822,1.45);pine(276,858,.92);
 vertical('溪橋橫卷',2560,63,42);vertical('自編習圖',2509,117,23,red);
 d.restore();line(34,31,34,970,'#85765a',2);line(966,31,966,970,'#85765a',2);
 vertical('甲乙丙'[part],19,545,24,red);return c
}
g.SpreadDemo=async()=>{
 const b={v:1,title:'溪桥横卷',edition:'自编跨页练习，非史料',terms:'',pages:[],files:[],log:[]},files=[];
 for(let i=0;i<4;i++){
  const canvas=riverPage(i),blob=await new Promise(done=>canvas.toBlob(done));canvas.width=canvas.height=0;files.push(blob);
  b.files.push({name:'自编溪桥-'+(i+1)+'.png',size:blob.size,type:'png',sha:await E.digest(await blob.arrayBuffer())});
  const p=E.newPage(i);b.pages.push(p);p.label='甲乙丙丁'[i];
  if(i===3){
   p.units=['一橋三拱橫溪上','舟行塔影之西','或曰此舟載米','其所載則不可辨'].map((text,j)=>({...E.unit('正文',[.645-j*.135,.08,.12,.56]),text}));
   for(const u of p.units)E.manual(b,p,u,'核原文')
  }
 }
 const a=I.create(b),parts=a.pages.slice(0,3).map(p=>({...I.part(p.pageId),trim:[500,0,500,0]}));
 const spread=I.setSpread(b,a,{name:'溪桥横卷 · 三页',note:'按甲、乙、丙自右向左排列，左右各去 5% 练习页边。',direction:'rtl',parts},
  new Map(parts.map(p=>[p.pageId,[2400,2400]])),[{name:'三拱桥',bounds:[510,420,1290,705]},{name:'帆舟',bounds:[1630,405,1975,767]}]);
 for(const [i,c] of spread.cuts.entries()){
  const u=b.pages[3].units[i];
  I.link(b,a,{figureIds:c.figureIds,anchors:[I.anchor(I.index(b,a),u.id,'text',0,u.text.length)],relation:'说明',confirmed:true,
   basis:i?'帆舟横跨甲乙两张，对照题记的舟字。':'乙丙两张各见桥身一部，合看后与三拱对应。',
   claim:i?null:{state:'已确认',statement:'图中画了三个桥拱。',stance:'支持',scope:'自编图中的轮廓',evidence:'中拱分属两页，合看时只计一次。',alternatives:'检查实际书缝有无重影。'}})
 }
 return {b,files,illustration:a}
};
})(globalThis);

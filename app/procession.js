// A non-geographic illustration. All groups use the SAME vignette, never a troop count or an inferred track.
function crossingIllustration(canvas){
 const WIDTH=1500,HEIGHT=300,tau=2*Math.PI;
 canvas.width=WIDTH;canvas.height=HEIGHT;
 const ctx=canvas.getContext('2d'),paper=document.createElement('canvas');
 paper.width=WIDTH;paper.height=HEIGHT;let g=paper.getContext('2d');
 const mix=(a,b,t)=>a+(b-a)*t;
 let seed=1935;
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 function shape(points,fill,line=null,width=1){
  g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
  if(fill){g.fillStyle=fill;g.closePath();g.fill()}
  if(line){g.strokeStyle=line;g.lineWidth=width;g.stroke()}
 }
 function dot(x,y,rx,ry,color,a=0){
  g.beginPath();g.ellipse(x,y,rx,ry,a,0,tau);g.fillStyle=color;g.fill()
 }
 const center=y=>765+Math.cos(y*.017)*28-42*Math.sin(y*.027)+.21*y;
 const bank=(y,sgn)=>center(y)+sgn*(117+.65*y+8*Math.sin(y*.044)+4*Math.sin(y*.088));
 function track(x){return 145-29*Math.sin((x-590)/224)-.055*(x-750)+7*Math.sin(x/107)}
 const riverPolygon=[];for(const s of [-1,1])for(let j=0;j<=100;j++){const y=s<0?j*3:300-j*3;riverPolygon.push([bank(y,s),y])}
 const bg=g.createLinearGradient(0,0,0,300);
 bg.addColorStop(0,'#acb792');bg.addColorStop(.7,'#d8c696');bg.addColorStop(1,'#b4a979');
 g.fillStyle=bg;g.fillRect(0,0,WIDTH,HEIGHT);
 for(let i=0;i<6000;i++){
  const x=rand()*WIDTH,y=rand()*300;
  dot(x,y,rand()*14+1,rand()*3+.2,rand()<.5?'#e6d4a240':'#7a864a21',-.23)
 }
 for(let i=0;i<44;i++){
  const x=rand()*WIDTH,y=rand()*294;
  shape(Array.from({length:13},(_,j)=>[x+j*7,y+Math.sin(j*.25)*7-j*.8]),null,'#74653738',1)
 }
 function tree(x,y,s){
  dot(x-5*s,y+3*s,s*11,s*3,'#37422f50',-.27);
  g.fillStyle='#5f533c';g.fillRect(x-1*s,y-s*16,s*2.4,s*16);
  const c=['#3e6654','#4b715b','#325e54','#638058'][Math.floor(rand()*4)];
  for(let i=0;i<3;i++){
   const k=(10-i*2)*s,v=y-(5+i*7)*s;
   shape([[x-k,v],[x,v-16*s],[x+k,v],[x,v+2*s]],c);
   shape([[x+1,v],[x,v-16*s],[x+k,v]],'#c2c97e42')
  }
 }
 const trees=[];
 for(let i=0;i<450;i++){
  const x=rand()*WIDTH,y=rand()*320-10;
  if((x<bank(y,-1)-12||x>bank(y,1)+12)&&Math.abs(y-track(x))>96&&Math.sin(x*.022+y*.011)+rand()>.12)trees.push([x,y,.55+rand()*.75+y*.0015])
 }
 trees.sort((a,b)=>a[1]-b[1]).forEach(t=>tree(...t));
 const color=g.createLinearGradient(0,0,0,300);
 color.addColorStop(0,'#76a69a');color.addColorStop(.57,'#447f80');color.addColorStop(1,'#325d68');
 shape(riverPolygon,color,'#e1d8ad',8);
 for(let i=0;i<360;i++){
  const y=rand()*HEIGHT,side=rand()<.5?-1:1;
  const x=bank(y,side)+side*(rand()*15-6),r=rand()*5+1;
  dot(x-1,y+3,r*1.4,r*.66,'#35372d55');dot(x,y,r,r*.68,['#c8ba97','#b0a47b','#7e856c','#e3d3a6'][i%4],rand()-.5)
 }
 const path=(x,dy)=>track(x)+dy*(.75+.25*Math.abs((x-750)/750));
 function ribbon(x0,x1,w,c){
  const pts=[];
  for(let x=x0;x<=x1;x+=4)pts.push([x,path(x,-w)]);
  for(let x=x1;x>=x0;x-=4)pts.push([x,path(x,w)]);
  shape(pts,c)
 }
 ribbon(0,1500,51,'#725f4455');ribbon(0,1500,48,'#d7bb8f');
 for(let j=0;j<2100;j++){const x=rand()*WIDTH;dot(x,path(x,(rand()-.5)*92),rand()*6,.7,rand()>.5?'#84663b4a':'#fff6cd66')}
 // One symbolic crossing band. Its shape is independent of the historical sites.
 ribbon(524,1024,48,'#8c7354');ribbon(524,1024,44,'#c4a27a');
 for(let x=524;x<1024;x+=12){
  shape([[x,path(x,-44)],[x+10,path(x+10,-44)],[x+10,path(x+10,44)],[x,path(x,44)]],['#d1b084','#c5a27a','#cfb68c','#bfa178'][Math.floor(rand()*4)])
 }
 const ripples=Array.from({length:205},()=>[rand(),rand(),rand()]);
 // A gait cycle advances independently for each figure, with depth sorting, opposite arm swing and foot contact.
 const walkers=[];
 for(let row=0;row<5;row++)for(let k=0;k<46;k++){
  const offset=k*29+Math.floor(k/10)*38+row*7+rand()*10,dy=(row-2)*16+(rand()-.5)*8;
  walkers.push({offset,dy,seed:rand()*tau,scale:.78+rand()*.17+row*.043,
   cloth:['#4b635d','#445664','#40565a','#687677','#535967','#50575a'][Math.floor(rand()*6)],
   pack:rand()>.23,cap:rand()>.14})
 }
 const sorted=walkers.sort((a,b)=>a.dy-b.dy);
 function person(x,y,dir,w,phase){
  const stride=Math.sin(phase),bounce=1.35*Math.abs(stride),tilt=Math.cos(phase);
  g.save();g.translate(x,y);g.scale(dir*w.scale,w.scale);
  dot(-4,0,10,2.6,'#39332159',-.19);
  for(const sign of [-1,1]){
   const foot=sign*stride*6.5,lift=Math.max(0,sign*tilt)*3.8;
   const knee=foot*.44+1+lift*.63;
   shape([[0,-12-bounce],[knee,-6-lift*.43],[foot,-1-lift]],null,sign===-1?'#273739':'#364543',3.65);
   shape([[foot-1,-1-lift],[foot+2.5,-1-lift]],null,'#252c2b',2.2)
  }
  g.translate(0,-bounce);
  shape([[-4,-11],[-3,-21],[0,-24],[4,-22],[5,-12]],w.cloth,'#364340',.9);
  if(w.pack){
   g.fillStyle='#705544';g.fillRect(-6,-22,4.5,8.5);dot(-4.3,-22,3.6,1.6,'#a49473')
  }
  shape([[-3,-14],[4,-14]],null,'#493c32',1.6);
  const a=-stride*5;
  shape([[0,-21],[a*.62,-16.8],[a+1.8,-13.5-Math.abs(a)*.44]],null,'#2f4247',3.2);
  dot(a+2.3,-13.5-Math.abs(a)*.44,1.4,1.3,'#c59772');
  dot(2,-24.5,3.35,3.85,'#bd8a62');
  dot(.8,-26.3,3.56,2.6,w.cap?'#303f42':'#373932');
  if(w.cap){
   shape([[-2.9,-26.5],[0,-29.8],[4.7,-28.7],[5,-26]],'#4a605c');
   shape([[2,-26.7],[6,-26.1]],null,'#303839',1.3)
  }
  g.restore()
 }
 const ease=t=>Math.min(1,Math.max(0,t));
 return function draw(t,dir,transition=1){
  g=ctx;g.drawImage(paper,0,0);
  for(const [a,b,c] of ripples){
   const y=(b+t*(.75+c*.3))%1*HEIGHT;
   if(Math.abs(y-track(center(y)))<58)continue;
   const x=mix(bank(y,-1)+22,bank(y,1)-22,a);
   if(Math.abs(y-track(x))<49)continue;
   shape([[x-3,y],[x+3,y+1],[x+14*c,y]],null,'#d4efe6a6',1.3)
  }
  g.lineJoin='round';g.lineCap='round';
  for(const w of sorted){
   const dist=t*2510+180-w.offset+2*Math.sin(t*23+w.seed);
   const x=dir>0?dist:WIDTH-dist;
   if(x< -16||x>WIDTH+16)continue;
   const y=path(x,w.dy)+1.3*Math.cos(t*34+w.seed);
   person(x,y,dir,w,t*tau*32+w.seed)
  }
  if(transition<1){g.fillStyle='rgba(244,239,224,'+(1-ease(transition))+')';g.fillRect(0,0,WIDTH,HEIGHT)}
 }
}

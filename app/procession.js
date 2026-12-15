// Local rendering uses km on all three axes. Camera cuts never resize a person.
// This crowd is illustrative. Its spacing, motion and size are not historical measurements.
function riverFigures(){
 let seed=1935;
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const bodies=[];
 for(let i=0;i<46;i++)for(let lane=0;lane<5;lane++){
  const gap=.00089*Math.sin(i*.34+lane*.73)+.00038*Math.cos(i*.77-lane*.51);
  bodies.push({along:(i-22.5)*.00226+gap+(rand()-.5)*.00074+(lane%2)*.00056+(i>30?.0038:i<14?-.0038:0),
   across:(lane-2)*(.00178+.00042*Math.sin(i*.34))+(rand()-.5)*.00084,pace:rand(),seed:rand()*Math.PI*2,
   size:(1.62+rand()*.16)/1840,coat:Math.floor(rand()*5),roll:rand()>.27,gear:rand(),lean:rand()*.06})
 }
 return bodies
}
const riverPeople=riverFigures(),riverWalkKm=.0195;
function riverPose(b,t,dir){
 return {x:dir*(b.along+Math.sin(t*8+b.seed)*.00016),
  z:b.across+.00164*Math.sin(b.along*64+t*1.19)+.00074*Math.sin(180*b.along+t*3.3)}
}
function crossingCompany(T,scene){
 const bodies=riverPeople;
 const N=bodies.length,parts=[],coats=['#496679','#526876','#477079','#596b72','#374d65'];
 const box=new T.BoxGeometry(1,1,1),taper=new T.CylinderGeometry(.44,.52,1,8);
 const drum=new T.CylinderGeometry(.5,.5,1,10),head=new T.IcosahedronGeometry(.50,1);
 const m=new T.Matrix4();
 function part(geo,color,repeat=1,cast=false){
  const mat=new T.MeshLambertMaterial({color:typeof color==='string'?color:0xffffff,flatShading:true});
  const p=new T.InstancedMesh(geo,mat,N*repeat);
  if(typeof color!=='string')bodies.forEach((b,i)=>{
   const c=new T.Color(color[b.coat]);for(let r=0;r<repeat;r++)p.setColorAt(i*repeat+r,c)
  });
  p.instanceMatrix.setUsage(T.DynamicDrawUsage);p.frustumCulled=false;
  p.castShadow=cast;p.receiveShadow=true;
  parts.push(p);scene.add(p);return p
 }
 const legs=part(taper,'#293847',4,true);
 // A fading contact under the feet follows the tangent plane, without a solid stand.
 const tex=document.createElement('canvas');tex.width=tex.height=64;
 const brush=tex.getContext('2d'),falloff=brush.createRadialGradient(32,32,1,32,32,32);
 falloff.addColorStop(0,'#061b20ad');falloff.addColorStop(.45,'#0d1a204f');falloff.addColorStop(1,'#19211700');
 brush.fillStyle=falloff;brush.fillRect(0,0,64,64);
 const footprint=new T.PlaneGeometry(1,1);footprint.rotateX(-Math.PI/2);footprint.translate(0,.000016,0);
 const contact=new T.InstancedMesh(footprint,new T.MeshBasicMaterial({map:new T.CanvasTexture(tex),transparent:true,depthWrite:false,side:T.DoubleSide}),N);
 contact.instanceMatrix.setUsage(T.DynamicDrawUsage);contact.frustumCulled=false;scene.add(contact);parts.push(contact);contact.name='contact';
 const boot=part(taper,'#2b2020',2),sole=part(box,'#1c2120',2);
 const shin=part(taper,'#75685a',2),cuff=part(drum,'#414d52',2);
 const jacket=part(new T.CylinderGeometry(.53,.415,1,9),coats,1,true);
 const hem=part(taper,coats),belt=part(drum,'#493025'),buckle=part(box,'#c8a261'),collar=part(drum,'#ad3628');
 const pack=part(taper,['#685138','#84623c','#725339','#63533e','#866f59'],1,true);
 const flap=part(box,'#a07548'),roll=part(drum.clone().rotateX(Math.PI/2),'#c7ac7a',1,true);
 const strap=part(box,'#bda475',2),tie=part(drum.clone().rotateX(Math.PI/2),'#513526',2);
 const face=part(head,'#cd9162',1,true),hair=part(head,'#35271f'),eye=part(box,'#37241f',2);
 const cap=part(taper,coats,1,true),brim=part(taper,'#263f52'),band=part(drum,'#263c4e'),pin=part(head,'#cc452c');
 const sleeves=part(taper,coats,4,true),hands=part(head,'#dba370',2);
 cap.name='cap';sole.name='sole';
 let x,y,z,s,d,cs,sn;
 function put(part,i,u,v,w,a,b,c,angle=0){
  const A=Math.cos(angle)*s,B=Math.sin(angle)*s;
  m.set(cs*a*A,-cs*b*B,-sn*c*s,x+s*(cs*u-sn*w),
        a*B,b*A,0,y+s*v,
        sn*a*A,-sn*b*B,cs*c*s,z+s*(sn*u+cs*w),0,0,0,1);
  part.setMatrixAt(i,m)
 }
 function bone(p,i,ax,ay,bx,by,w,r){
  put(p,i,(ax+bx)*.5,(ay+by)*.5,w,r,Math.hypot(bx-ax,by-ay)+.028,r,Math.atan2(ax-bx,by-ay))
 }
 function update(t,dir,at,ground){
  d=dir;
  for(let i=0;i<N;i++){
   const b=bodies[i],cycles=t*(13.6+b.pace*1.21)+b.seed;
   const pos=riverPose(b,t,d);
   x=at.x+pos.x;z=at.z+pos.z;
   const bearing=.104*Math.cos(b.along*64+t*1.19)+.086*Math.cos(b.seed);
   cs=d*Math.cos(bearing);sn=d*Math.sin(bearing);
   s=b.size;
   const h=ground(x,z),gx=(ground(x+.00035,z)-ground(x-.00035,z))/.0007,gz=(ground(x,z+.00035)-ground(x,z-.00035))/.0007;
   y=h;
   m.set(s*.98,0,0,x,s*.98*gx,1,s*.69*gz,h,0,0,s*.69,z,0,0,0,1);
   contact.setMatrixAt(i,m);
   const hip=.807+.021*Math.cos(4*Math.PI*cycles),lean=.05+b.lean+Math.min(.092,Math.max(-.041,(gx*cs+gz*sn)*.17));
   put(hem,i,.012,hip+.065,0,.324,.196,.459,-.035);
   put(jacket,i,.026+lean*.19,hip+.385,0,.319,.482,.476,-lean);
   put(belt,i,.021,hip+.171,0,.329,.069,.463,-lean);
   put(buckle,i,.19,hip+.175,0,.021,.063,.098,-lean);
   put(collar,i,.048+lean*.4,hip+.62,0,.234,.075,.295);
   put(pack,i,-.21,hip+.343,0,.224,.389,.421,-.15);
   put(flap,i,-.22,hip+.449,0,.248,.089,.402,-.15);
   const r=b.roll?.164:.116,wide=b.roll?.57:.46;
   put(roll,i,-.214,hip+.568,0,r,r,wide);
   const neck=.047+lean*.51;
   put(face,i,neck,hip+.758,0,.242,.311,.235);
   put(hair,i,neck-.066,hip+.79,0,.194,.283,.243);
   put(cap,i,neck-.006,hip+.936,0,.317,.144+b.gear*.048,.322,.052);
   put(band,i,neck,hip+.875,0,.31,.042,.307);
   put(brim,i,neck+.135,hip+.866,0,.226,.034,.267,-.083);
   put(pin,i,neck+.151,hip+.935,0,.033,.054,.057);
   for(let a=0;a<2;a++){
    const side=a*2-1,p=i*2+a,f=(cycles+a*.5)%1;
    // Planted foot moves back at the rate of the torso. The other swings up and forward.
    const sw=f<.5?1-f*4:-Math.cos(Math.PI*(f*2-1)),up=f<.5?0:Math.sin(Math.PI*(f*2-1));
    const heel=sw*riverWalkKm/((13.6+b.pace*1.21)*4*s)-.035,off=side*.103;
    const step=ground(x+s*(cs*heel-sn*off),z+s*(sn*heel+cs*off));
    const ankle=.103+.145*up+(step-h)/s;
    const knee=.51*heel+.071+.102*up,ky=(hip+ankle)*.5+.035;
    bone(legs,p*2,0,hip,knee,ky,off,.186);
    bone(legs,p*2+1,knee,ky,heel,ankle,off,.124);
    bone(shin,p,heel,ankle,heel*.39+knee*.61,ankle*.39+ky*.61,off,.137);
    put(boot,p,heel+.053,ankle-.033,off,.25,.115,.141,-.17*up);
    put(sole,p,heel+.055,ankle-.084,off,.242,.036,.128,-.17*up);
    const elbow=.035-.204*sw,hand=elbow+.18-.067*sw;
    put(strap,p,.184,hip+.405,side*.146,.036,.42,.039,-lean);
    put(tie,p,-.214,hip+.568,side*.141,r+.007,r+.007,.041);
    put(eye,p,neck+.102,hip+.785,side*.056,.029,.022,.021);
    bone(sleeves,p*2,.048,hip+.555,elbow,hip+.299,side*.251,.161);
    bone(sleeves,p*2+1,elbow,hip+.299,hand,hip+.093-.112*sw,side*.255,.127);
    put(cuff,p,hand,hip+.102-.112*sw,side*.254,.128,.072,.128,-.13);
    put(hands,p,hand+.042,hip+.04-.112*sw,side*.254,.112,.136,.118)
   }
  }
  for(const part of parts)part.instanceMatrix.needsUpdate=true
 }
 return {update,count:N}
}

// Physical footprint only. At valley scale an independent text annotation carries direction.
function crossingPlan(ctx,px,py,k,dir,t){
 ctx.save();ctx.translate(px,py);
 for(const b of riverPeople){
  const pos=riverPose(b,t,dir),x=pos.x*k,y=pos.z*k,w=k*b.size;
  ctx.fillStyle='#232e34';ctx.fillRect(x-w*.22,y-w*.35,w*.45,w*.70);
  if(w<1)continue;
  ctx.fillStyle='#956a3a';ctx.fillRect(x-dir*w*.22-w*.118,y-w*.26,w*.236,w*.52);
  ctx.fillStyle='#526679';ctx.beginPath();ctx.arc(x+dir*w*.08,y,w*.17,0,Math.PI*2);ctx.fill()
 }
 ctx.restore()
}

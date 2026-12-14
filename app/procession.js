// One moving map symbol. All dimensions, ranks and poses are graphic choices.
// Never consume dates, troop strengths, saved events, waypoints or user materials.
function crossingCompany(T,scene){
 let seed=1935;
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const bodies=[];
 for(let i=0;i<46;i++)for(let lane=0;lane<5;lane++){
  const gap=.07*Math.sin(i*.39+lane*.63)+.024*Math.cos(i*.81-lane*.48);
  bodies.push({along:(i-22.5)*.083+gap+(rand()-.5)*.024+Math.abs(lane-2)*.04,
   across:(lane-2)*(.11+.012*Math.sin(i*.34))+(rand()-.5)*.047,pace:rand(),seed:rand()*Math.PI*2,
   size:.067+rand()*.008,coat:Math.floor(rand()*4),roll:rand()>.21,hat:rand()>.14})
 }
 // One instance buffer per part. Geometry and materials are shared by all 230 figures.
 const N=bodies.length,parts=[],coats=['#3c5262','#43545c','#52677a','#495e71'];
 const box=new T.BoxGeometry(1,1,1),side=new T.CylinderGeometry(.44,.52,1,6);
 const drum=new T.CylinderGeometry(.5,.5,1,8),head=new T.IcosahedronGeometry(.51,0);
 const m=new T.Matrix4();
 function part(geo,color,repeat=1,options={}){
  const mat=new T.MeshLambertMaterial({color:typeof color==='string'?color:0xffffff,flatShading:true,...options});
  const p=new T.InstancedMesh(geo,mat,N*repeat);
  if(typeof color!=='string')bodies.forEach((b,i)=>{
   const c=new T.Color(color[b.coat]);for(let r=0;r<repeat;r++)p.setColorAt(i*repeat+r,c)
  });
  p.instanceMatrix.setUsage(T.DynamicDrawUsage);p.frustumCulled=false;
  parts.push(p);scene.add(p);return p
 }
 const shadow=part(drum,'#172525',1,{transparent:true,opacity:.33,depthWrite:false});
 const plinth=part(drum,'#3e4036'),legs=part(side,'#273746',4),boots=part(box,'#251f1c',2);
 const jacket=part(side,coats),belt=part(drum,'#38291f'),collar=part(drum,'#a33e32');
 const pack=part(box,'#725339'),roll=part(drum,'#b29b6f'),strap=part(box,'#c4ac81',2);
 const face=part(head,'#d39b70'),cap=part(drum,coats),brim=part(box,'#243748');
 const sleeves=part(side,coats,4),hands=part(head,'#bd8359',2);
 let x,y,z,s,d;
 // Object coordinates: +x forward, +y up, +z to the side.
 function put(part,i,u,v,w,a,b,c,angle=0){
  const A=Math.cos(angle)*s,B=Math.sin(angle)*s;
  m.set(d*a*A,-d*b*B,0,x+d*s*u, a*B,b*A,0,y+s*v, 0,0,d*c*s,z+d*s*w,0,0,0,1);
  part.setMatrixAt(i,m)
 }
 function bone(p,i,ax,ay,bx,by,z,r){
  put(p,i,(ax+bx)*.5,(ay+by)*.5,z,r,Math.hypot(bx-ax,by-ay)+.035,r,Math.atan2(ax-bx,by-ay))
 }
 function update(t,dir,at,ground){
  d=dir;
  for(let i=0;i<N;i++){
   const b=bodies[i],phase=t*(19+b.pace*.7)*Math.PI*2+b.seed;
   const stride=Math.sin(phase),bob=.036*Math.abs(Math.cos(phase));
   x=at.x+dir*(b.along+Math.sin(t*8+b.seed)*.009);
   z=at.z+b.across+Math.sin(b.along*3.4+1.2*t)*.064+.004*Math.cos(phase);
   s=b.size;
   const h=ground(x,z),ex=ground(x+.021,z),wx=ground(x-.021,z);
   const sz=ground(x,z+.021),nz=ground(x,z-.021);
   y=h+.004;
   // A low oval base distinguishes a map miniature from a life-size historical reconstruction.
   m.set(s*1.03,0,0,x-.011,s*1.03*(ex-wx)/.042,.002,s*.71*(sz-nz)/.042,h+.0025,0,0,s*.71,z+.009,0,0,0,1);
   shadow.setMatrixAt(i,m);
   m.set(s*.80,0,0,x,0,.012,0,h,0,0,s*.63,z,0,0,0,1);
   plinth.setMatrixAt(i,m);
   const hip=.76+bob;
   put(jacket,i,.044,hip+.318,0,.424,.695,.555,-.12);
   put(belt,i,.02,hip+.133,0,.443,.088,.555,-.12);
   put(collar,i,.09,hip+.62,0,.332,.1,.39);
   put(pack,i,-.23,hip+.368,0,.27,.416,.481,-.15);
   put(roll,i,-.248,hip+.603,0,.18,b.roll?.595:.345,.185,Math.PI*.5);
   put(face,i,.126,hip+.793,0,.334,.397,.323);
   put(cap,i,.107,hip+.961,0,.402,b.hat?.171:.116,.392,.04);
   put(brim,i,.304,hip+.902,0,.223,.048,.313,-.095);
   for(let a=0;a<2;a++){
    const side=a*2-1,p=i*2+a,sw=side*stride,up=Math.max(0,side*Math.cos(phase));
    const heel=.324*sw-.025,ankle=.127+.115*up;
    const knee=heel*.57+.081+.068*up;
    bone(legs,p*2,0,hip,knee,.428+.072*up,side*.122,.211);
    bone(legs,p*2+1,knee,.428+.072*up,heel,ankle,side*.122,.15);
    put(boots,p,heel+.063,ankle-.044,side*.122,.286,.139,.169,-.15*up);
    const elbow=.051-.207*sw,hand=elbow+.141-.067*sw;
    put(strap,p,.212,hip+.408,side*.16,.048,.381,.053,-.137);
    bone(sleeves,p*2,.067,hip+.534,elbow,hip+.255,side*.284,.173);
    bone(sleeves,p*2+1,elbow,hip+.255,hand,hip+.036-.114*sw,side*.288,.14);
    put(hands,p,hand,hip-.013-.114*sw,side*.29,.15,.184,.145)
   }
  }
  for(const part of parts)part.instanceMatrix.needsUpdate=true
 }
 return {update,count:N}
}

// WebGL unavailable: keep the same symbolic layer on the modern map, seen from above.
function crossingPlan(ctx,px,py,k,dir,t){
 ctx.save();ctx.translate(px,py);ctx.scale(dir,1);
 const w=Math.max(3,k*.032);
 for(let i=0;i<46;i++)for(let j=0;j<5;j++){
  const x=k*((i-22.5)*.083+.07*Math.sin(i*.39+j*.63)+Math.abs(j-2)*.04+.008*Math.sin(i+j+t*8));
  const y=k*((j-2)*.108+.065*Math.sin(i*.29+t)+.009*Math.sin(j*4+i*7));
  const a=Math.sin(i*752+j*3+t*106)*w*.43;
  ctx.fillStyle='#1b2b2e66';ctx.fillRect(x-w*.67,y-w*.64,w*1.4,w*1.8);
  ctx.fillStyle='#18282b';ctx.fillRect(x-a,y-w*.49,w*.43,w*.47);ctx.fillRect(x+a,y+w*.19,w*.43,w*.47);
  ctx.fillStyle='#304b5e';ctx.fillRect(x-w*.47,y-w*.72,w*.99,w*1.44);
  ctx.fillStyle='#8e6944';ctx.fillRect(x-w*.77,y-w*.65,w*.47,w*1.3);
  ctx.fillStyle='#edd9af';ctx.beginPath();ctx.arc(x+w*.22,y,w*.32,0,Math.PI*2);ctx.fill()
 }
 ctx.restore()
}

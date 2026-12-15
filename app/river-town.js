// Xuyong, surveyed context and an interpretive model. Read the source note in THIRD_PARTY.md.
// Control points read manually from the county gazetteer, volume 1, scan 18,
// rendered 1820 pixels across. No image, tile server, route or unit coordinates.
window.XuyongTown=(()=>{
 const west=[[789,1288],[741,1288],[653,1260],[589,1230],[506,1152],[453,1086],[436,1010],[444,952],[467,909],[526,876],[517,852],[467,821],[461,799],[494,777],[527,769],[523,732],[471,697],[468,659],[510,644],[560,637],[593,610],[686,565],[791,545],[886,535],[993,522],[1056,544],[1074,584],[1021,656],[963,726],[936,811],[894,975],[858,1176],[825,1241]];
 const east=[[1182,618],[1253,621],[1344,681],[1397,757],[1436,847],[1444,946],[1419,1043],[1388,1110],[1320,1201],[1223,1272],[1118,1317],[1025,1300],[946,1273],[910,1208],[915,1143],[965,998],[1032,833],[1105,701],[1140,652]];
 const streets=[
  [[762,1272],[774,1165],[778,1076],[794,959],[812,889],[847,802],[892,739],[940,707],[978,592],[1012,531]],
  [[572,623],[669,637],[721,639],[779,664],[890,739]],
  [[624,630],[674,591],[737,566],[829,562],[952,565],[978,592]],
  [[719,639],[746,710],[761,763],[743,819],[749,878],[722,926],[665,945]],
  [[470,922],[574,956],[657,945],[697,930],[733,917],[812,889],[897,889]],
  [[494,1006],[573,1001],[574,956],[663,945],[718,959],[761,927],[800,919]],
  [[659,945],[610,998],[566,1135]],[[795,959],[835,971],[891,978]],[[888,740],[939,709],[960,634],[1021,656]],
  [[1105,701],[1135,789],[1114,864],[1090,920],[1000,1004],[964,998]],
  [[1090,920],[1185,953],[1275,1008],[1352,1020],[1419,1043]],[[1320,1201],[1263,1141],[1275,1008]],
  [[1110,703],[1198,752],[1185,830],[1114,864],[1067,957]],[[1198,752],[1260,719],[1338,756],[1381,858],[1371,951],[1244,958],[1185,953]],
  [[1133,809],[1255,865],[1363,942]],[[1112,1305],[1162,1218],[1263,1141]],
  [[1086,921],[1040,1175],[959,1197]],[[1032,1250],[1123,1200],[1175,1093],[1185,953]]
 ];
 const bridges=[[[887,979],[964,998]],[[1021,656],[1105,701]]];
 // Registration follows the confluence and northern bend. Schematic bridge spans.
 function local([x,y]){
  const t=Math.min(1,Math.max(0,(1236-y)/245)),f=Math.min(1,Math.max(0,(y-558)/148));
  return [x-875-35*t*f+50*clamp(1-Math.abs(y-685)/173,0,1)*clamp((x-850)/130,0,1),(y-1236)*1.02]
 }
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t;
 const walls=[west.map(local),east.map(local)],roads=streets.map(r=>r.map(local));
 function inside(x,z,ring){
  let ok=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const [a,b]=ring[i],[c,d]=ring[j];
   if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)ok=!ok
  }
  return ok
 }
 function dist(x,z,a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1],u=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
  return Math.hypot(a[0]+u*dx-x,a[1]+u*dz-z)
 }
 function lines(rings,closed=false){
  const spans=[];
  for(const r of rings)for(let i=closed?0:1;i<r.length;i++)spans.push([r[(i+r.length-1)%r.length],r[i]]);
  return spans
 }
 function make(T){
  const dem=window.TownDEM,hydro=window.ChishuiRivers;
  if(!T||!dem||!hydro)throw Error('缺少城景资料');
  const rivers=hydro.lines.filter(r=>[84092597,375341398,375366399].includes(r[0])).map(r=>{
   const path=[];
   for(let i=0;i<r[2].length;i+=2){
    const x=(r[2][i]/1e5-105.43754)*98000,z=(28.16689-r[2][i+1]/1e5)*111200;
    if(Math.abs(x)<4600&&Math.abs(z)<4700)path.push([x,z])
   }
   return path
  });
  if(rivers.length!==3)throw Error('河线资料缺失');
  const n=dem.n*2+1,dx=98000/3600,dz=111200/3600;
  const elev=new Int16Array(bytes(dem.raw).buffer);
  if(elev.length!==n*n)throw Error('城景高程无效');
  for(let i=0;i<elev.length;i++)if(i%n)elev[i]+=elev[i-1];
  const x0=(dem.west-105.43754)*98000,z0=(28.16689-dem.north)*111200;
  function ground(x,z){
   const a=clamp((x-x0)/dx,0,n-1.001),b=clamp((z-z0)/dz,0,n-1.001),i=Math.floor(a),j=Math.floor(b),k=i+j*n;
   return mix(mix(elev[k],elev[k+1],a-i),mix(elev[k+n],elev[k+n+1],a-i),b-j)
  }
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(37,1,4,13500);
  scene.background=new T.Color('#e9e5cb');scene.fog=new T.FogExp2(0xdce2ce,.000172);
  const sun=new T.DirectionalLight(0xffe3b2,2.05),hemi=new T.HemisphereLight(0xffffee,0xc3b49f,1.72);
  sun.position.set(-550,850,430);scene.add(hemi,sun);
  sun.target.position.set(0,350,-310);scene.add(sun.target);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-880,right:880,top:870,bottom:-870,near:30,far:3100});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00023;sun.shadow.normalBias=.52;
  sun.shadow.autoUpdate=false;
  let lastLight=-1,lastModel;
  function group(){
   const meshes=[];
   return {add(obj){meshes.push(obj);scene.add(obj)},set visible(value){for(const mesh of meshes)mesh.visible=value}}
  }
  const fabric=group(),forms=group(),streams=group();
  let seed=195731;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const colors=new Map(),pick=str=>{
   if(!colors.has(str))colors.set(str,new T.Color(str));
   return colors.get(str)
  };
  // Merged triangles keep the draw-call count independent of the number of roofs.
  function batch(){
   const v=[],rgb=[];
   function tri(a,b,c,col,s=1){
    v.push(...a,...b,...c);const C=pick(col);
    for(let i=0;i<3;i++)rgb.push(C.r*s,C.g*s,C.b*s)
   }
   function quad(a,b,c,d,col,s=1){tri(a,b,d,col,s);tri(b,c,d,col,s)}
   function finish(group,lit=true){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    if(lit)geo.computeVertexNormals();
    const Mat=lit?T.MeshLambertMaterial:T.MeshBasicMaterial;
    const mesh=new T.Mesh(geo,new Mat({vertexColors:true,side:T.DoubleSide}));
    group.add(mesh);return mesh
   }
   return {tri,quad,finish}
  }
  const terrain=new T.PlaneGeometry((n-1)*dx,(n-1)*dz,n-1,n-1);
  terrain.rotateX(-Math.PI/2);
  const vert=terrain.attributes.position,colorsDEM=[];
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++){
   const x=x0+i*dx,z=z0+j*dz,h=elev[k];
   vert.setXYZ(k,x,h,z);
   const edge=clamp((h-346)/118,0,1);
   const c=pick('#a5a372').clone().lerp(pick('#526c46'),edge).lerp(pick('#889069'),clamp((h-660)/410,0,1));
   const tint=.91+rand()*.13+.06*Math.sin(x*.013+Math.sin(z*.034)*.9);
   colorsDEM.push(c.r*tint,c.g*tint,c.b*tint)
  }
  terrain.setAttribute('color',new T.Float32BufferAttribute(colorsDEM,3));terrain.computeVertexNormals();
  const land=new T.Mesh(terrain,new T.MeshLambertMaterial({vertexColors:true}));
  land.receiveShadow=true;scene.add(land);
  // Texture is stylisation, not a historical land-cover layer.
  function enamel(mat,fx,uniforms={}){
   mat.customProgramCacheKey=()=>fx;
   mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='varying vec3 vTownP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vTownP=position;');
    shader.fragmentShader='varying vec3 vTownP;\nuniform float uBeat;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+fx);
   }
  }
  enamel(land.material,`
   vec2 pTown=vTownP.xz;
   float grain=fract(sin(dot(floor(pTown*.42),vec2(25.23,103.41)))*43758.54);
   float patchTown=sin(pTown.x*.047+sin(pTown.y*.094))*sin(pTown.y*.047+.6*sin(pTown.x*.026));
   float field=cos(pTown.y*.137+.36*sin(pTown.x*.26)+pTown.x*.061);
   diffuseColor.rgb*=vec3(.92,1.04,.98)*(.93+.11*patchTown+grain*.125+.046*field);`);
  const channel=lines(rivers),border=lines(walls,true),paths=lines(roads);
  const shore=batch(),water=batch(),houses=batch(),shadows=batch(),structures=batch(),leaves=batch();
  // Subdivide to drape strokes over the same elevation grid, with depth separation for legibility.
  const top=(x,z)=>{const a=(x-x0)/dx,b=(z-z0)/dz,k=Math.floor(a)+n*Math.floor(b),u=a%1,v=b%1;
   return u+v<1?elev[k]*(1-u-v)+elev[k+1]*u+elev[k+n]*v:elev[k+n+1]*(u+v-1)+elev[k+1]*(1-v)+elev[k+n]*(1-u)
  };
  function ribbon(path,radius,col,buf,lift,shine=0){
   const points=[];
   for(const [a,b] of lines([path])){
    const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/7));
    for(let i=points.length?1:0;i<=n;i++)points.push(new T.Vector3(mix(a[0],b[0],i/n),0,mix(a[1],b[1],i/n)))
   }
   const len=points.length-1;
   let last;
   for(let i=0;i<=len;i++){
    const p=points[i],t=points[Math.min(len,i+1)].clone().sub(points[Math.max(i-1,0)]).normalize();
    const row=[];
    for(let j=0;j<=8;j++){
     const d=(j/4-1)*radius,a=p.x+t.z*d,b=p.z-t.x*d;
     row.push([a,top(a,b)+lift,b]);
     if(i&&j)buf.quad(last[j-1],row[j-1],row[j],last[j],col,1+shine*(Math.cos(i*.3+j*.4)*.09+Math.abs(j-4)*.074))
    }
    last=row
   }
  }
  for(const ps of rivers){
   ribbon(ps,34,'#cbb78a',shore,1.1);
   ribbon(ps,30,'#57bfc4',water,2.05);
   ribbon(ps,26,'#14869d',water,2.7,1)
  }
  shore.finish(streams,false);
  const liquid=water.finish(streams,false),beat={value:0};
  enamel(liquid.material,`
   vec2 wv=vTownP.xz;
   float ripple=.48*sin(wv.y*.76+sin(wv.x*.42+uBeat)+uBeat)+.52*sin(wv.x*.31+wv.y*.68+sin(wv.y*.72)+uBeat*.77);
   float sparkle=smoothstep(.81,.98,ripple);
   float shineTown=.85+.14*sin(wv.y*.056)*cos(wv.x*.07+wv.y*.025)+.075*ripple;
   diffuseColor.rgb=diffuseColor.rgb*shineTown+vec3(.14,.24,.22)*sparkle;`,{uBeat:beat});
  for(const r of roads)ribbon(r,5.1,'#d2b792',houses,.95);
  const shadow=(x,z,a,b)=>{
   const pts=[[-a,-b],[a,-b],[a,b],[-a,b]].map(([u,v])=>[x+u,top(x+u,z+v)+.7,z+v]);
   shadows.quad(...pts,'#191b15')
  };
  // Architecture is a switchable illustration, not a census of buildings.
  const roofTones=['#535352','#393f40','#646464','#494743','#797067','#50555b'];
  function house(x,z,y,angle,w,h,r,g=houses,tone=null){
   const c=Math.cos(angle),s=Math.sin(angle);
   const p=(a,b,f)=>[x+a*c-f*s,y+b,z+f*c+a*s];
   const e=w*.5,d=h*.5,high=r+Math.min(4,h*.32);
   const body=[p(-e,r,-d),p(e,r,-d),p(e,r,d),p(-e,r,d)],roof=[p(-e-1,r,-d-1),p(e+1,r,-d-1),p(e+1,r,d+1),p(-e-1,r,d+1)];
   const pitch=tone||roofTones[Math.floor(rand()*roofTones.length)];
   for(let i=0;i<4;i++){
    const j=(i+1)%4,a=body[i],b=body[j];
    g.quad(a,b,[b[0],y-8,b[2]],[a[0],y-8,a[2]],i%2?'#e6c99a':'#f3e3c5');
   }
   // Dark timber and recessed openings belong only to the optional model.
   for(const side of [-1,1]){
    const f=side*(d+.11);
    g.quad(p(-e,r-.8,f),p(e,r-.8,f),p(e,r,f),p(-e,r,f),'#66422d');
    for(const u of [-.55,0,.55]){
     const base=u===0?-.3:r-3.8;
     g.quad(p(e*u-1,base,f),p(e*u+1,base,f),p(e*u+1,r-1.6,f),p(e*u-1,r-1.6,f),'#4f4434')
    }
   }
   const l=p(-e+.65,high,0),rgt=p(e-.65,high,0);
   g.quad(roof[0],roof[1],rgt,l,pitch);g.quad(l,rgt,roof[2],roof[3],pitch);
   g.tri(roof[1],roof[2],rgt,pitch,.85);g.tri(roof[3],roof[0],l,pitch,.85);
   g.quad(l,rgt,p(e-1,high-.06,.8),p(-e+1,high-.06,.8),'#b3a28e');
   shadow(x+2,z-2,e+2,d+1)
  }
  function tree(x,z,r){
   const y=ground(x,z),tints=['#4c663a','#536535','#818242','#264e34','#405e35','#7e8047','#425f3f'];
   const tone=tints[Math.floor(rand()*tints.length)];
   const circle=(a,h)=>Array.from({length:5},(_,j)=>[x+Math.cos(j*1.257)*r*a,y+h*r,z+Math.sin(j*1.257)*r*a]);
   const b=circle(.68,.14),m=circle(1,1.24),t=[x+r*.15,y+r*(2.05+rand()*.55),z-r*.1];
   for(let j=0;j<5;j++){
    const k=(j+1)%5;
    leaves.quad(b[j],b[k],m[k],m[j],tone,.78);leaves.tri(m[j],m[k],t,tone,1.16)
   }
   if(r<7)shadow(x+r*.32,z-r*.28,r,r*.8)
  }
  function rampart(a,b,stone){
   const len=Math.hypot(b[0]-a[0],b[1]-a[1]),m=Math.ceil(len/9),nx=(a[1]-b[1])/len,nz=(b[0]-a[0])/len;
   const thick=stone?4.6:3.9,h=stone?11.6:8.6;
   const strip=j=>{
    const x=mix(a[0],b[0],j/m),z=mix(a[1],b[1],j/m),y=ground(x,z);
    return [[-1.1,-7],[-.77,h],[.77,h],[1.1,-7]].map(([f,v])=>[x+nx*thick*f,y+v,z+nz*thick*f])
   };
   let last=strip(0);
   for(let j=1;j<=m;j++){
    const row=strip(j);
    for(let i=0;i<3;i++)structures.quad(last[i],last[i+1],row[i+1],row[i],i===1?(stone?'#eee6d1':'#f1c782'):(stone?'#aca495':'#c18e54'),.93+rand()*.15);
    const cap=(p,q,t,h)=>[mix(p[0],q[0],t),mix(p[1],q[1],t)+h,mix(p[2],q[2],t)];
    for(let i=1;i<=2;i++){
     const p=last[i],q=row[i];
     structures.quad(p,cap(p,q,.66,0),cap(p,q,.66,1.65),cap(p,q,0,1.65),stone?'#dbd7c8':'#efd498')
    }
    last=row
   }
  }
  for(const [i,poly] of walls.entries()){
   for(let j=0;j<poly.length;j++)rampart(poly[j],poly[(j+1)%poly.length],!i)
  }
  for(const ends of bridges){
   const [a,b]=ends.map(local),vx=b[0]-a[0],vz=b[1]-a[1],len=Math.hypot(vx,vz);
   const y=Math.max(...Array.from({length:12},(_,i)=>top(a[0]+vx*i/11,a[1]+vz*i/11)))+5;
   const p=(u,v,w)=>[a[0]+vx*u-vz*w/len,y+v,a[1]+vz*u+vx*w/len];
   for(let i=0;i<40;i++){
    const t=i/40,s=(i+1)/40,arch=u=>-12+Math.sqrt(Math.max(0,1-(u*8%2-1)**2))*10;
    structures.quad(p(t,0,-6),p(t,0,6),p(s,0,6),p(s,0,-6),'#f5d8ab');
    for(let h of [-6,6]){
     structures.quad(p(t,1,h),p(s,1,h),p(s,arch(s),h),p(t,arch(t),h),'#c9bd9f');
     structures.quad(p(t,1,h),p(t,1,h*.83),p(s,1,h*.83),p(s,1,h),'#fff8dd')
    }
   }
  }
  // Gate symbols transcribed from the plan. Roofs are generic and disappear in the evidence view.
  for(const [u,v,angle] of [[470,921,1.9],[799,545,0],[765,1285,.16],[1021,656,-.88],[887,979,-1.42],
   [1105,701,-1.08],[964,998,-1.28],[1418,1040,-1.23],[1319,1201,-.75],[1118,1315,.04],[1182,618,-.32]]){
   const [x,z]=local([u,v]),y=ground(x,z);
   house(x,z,y,angle,20,12,13.6,houses,'#384041');house(x,z,y+8,angle,14,9,10,houses,'#394447')
  }
  const away=(x,z,r,segs)=>!segs.some(([a,b])=>x>=Math.min(a[0],b[0])-r&&x<=Math.max(a[0],b[0])+r&&
   z>=Math.min(a[1],b[1])-r&&z<=Math.max(a[1],b[1])+r&&dist(x,z,a,b)<r);
  const lots=new Set();
  let dwellings=0;
  // Denser frontage follows only streets identifiable on the printed plan.
  for(const [a,b] of paths){
   const len=Math.hypot(b[0]-a[0],b[1]-a[1]),sx=(b[0]-a[0])/len,sz=(b[1]-a[1])/len;
   for(const sign of [-1,1])for(let j=0;j<4;j++)for(let i=10+rand()*4;i<len;i+=14+rand()*4){
    const offset=sign*(13+j*14+rand()*2);
    const x=a[0]+sx*i-offset*sz,z=a[1]+sz*i+offset*sx;
    if(rand()<.06+j*.15||!walls.some(r=>inside(x,z,r))||!away(x,z,13,border)||!away(x,z,11,paths)||!away(x,z,40,channel))continue;
    const key=Math.floor(x/13)*1000+Math.floor(z/13);
    if(lots.has(key))continue;
    lots.add(key);
    if(rand()<.15){tree(x,z,3+rand()*3);continue}
    house(x,z,ground(x,z),Math.atan2(sz,sx),10+rand()*4,8+rand()*2,5.2+rand()*3.2);dwellings++
   }
  }
  for(let j=0;j<7700;j++){
   const x=(rand()-.5)*3550,z=(rand()-.56)*3350;
   if(!away(x,z,37,channel)||!away(x,z,10,border)||!away(x,z,9,paths))continue;
   const urban=walls.some(r=>inside(x,z,r));
   if(urban&&lots.has(Math.floor(x/13)*1000+Math.floor(z/13)))continue;
   if(!urban&&Math.sin(x*.018+z*.012)+Math.sin(x*.014-z*.011)<-.27)continue;
   tree(x,z,urban?3+rand()*3:4+rand()*5)
  }
  const stonework=structures.finish(forms);
  for(const obj of [houses.finish(fabric),leaves.finish(fabric),stonework]){
   obj.castShadow=true;obj.receiveShadow=true
  }
  enamel(stonework.material,`
   float regular=floor(vTownP.y*1.15);
   vec2 grainCoord=vec2((vTownP.x+vTownP.z)*.55+.5*mod(regular,2.),vTownP.y*1.15);
   vec2 tileLine=smoothstep(vec2(.035),vec2(.13),fract(grainCoord));
   float fade=1.-smoothstep(.25,1.6,fwidth(grainCoord.y));
   diffuseColor.rgb*=1.-.32*(1.-tileLine.x*tileLine.y)*fade;`);
  const shade=shadows.finish(fabric,false);shade.material.transparent=true;shade.material.opacity=.26;shade.material.depthWrite=false;
  // A soft blue and a warm palette light the same model. No simulated weather.
  const settings=[
   [25,-185,-.11,.48,1.03,.33],[54,-317,.08,.71,.92,1], [106,-257,.20,.53,.91,.035],
   [1,-238,.055,.73,1.12,.76],[2,-193,-.12,.55,1.24,.91],[22,-240,-.06,.86,1.11,.87]
  ];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let phase=-1,from,pose,goal,begun=0,yaw=0,pitch=0,zoom=1,near=false;
  function turn(x,y){yaw+=x;pitch=clamp(pitch+y,-.38,.6)}
  function reset(){yaw=pitch=0;zoom=1;phase=-1}
  function mag(a){zoom=clamp(zoom*a,.38,1.9)}
  function animate(now,idx,close){
   if(near!==close)yaw=pitch=0,zoom=1;
   if(idx!==phase||near!==close){
    near=close;from=pose||settings[idx];goal=close?[25,-241,-.16,.248,.36,Math.max(.13,settings[idx][5])]:settings[idx];begun=now;phase=idx;
    if(!pose&&!reduced){from=goal.slice();from[4]*=1.75;from[3]=1.10}
   }
   const v=reduced?1:clamp((now-begun)/1450,0,1);
   pose=goal.map((t,i)=>mix(from[i],t,v*v*(3-2*v)));
   return v<1
  }
  const pt=new T.Vector3(),one=new T.Color(),two=new T.Color();
  function render(ctx,gl,w,h,{index,show,waterOn,flat,close,play}){
   const now=performance.now(),moving=animate(now,index,close);
   const [tx,tz,az,tilt,zf,light]=pose,small=w<540;
   const angle=flat?0:yaw+az,alt=flat?Math.PI/2:clamp(tilt+pitch,.19,1.42);
   const span=zf*zoom*Math.max(small?1650:1570,(flat?1530:1300)*w/h*Math.sin(alt)+130);
   cam.aspect=w/h;cam.fov=flat?8:36;
   const radius=span/(2*cam.aspect*Math.tan(cam.fov*Math.PI/360));
   cam.far=Math.max(14800,radius+8200);cam.near=flat?Math.max(4,radius-1800):12;
   const sy=radius*Math.cos(alt),targetY=352;
   cam.position.set(tx+Math.sin(angle)*sy,targetY+radius*Math.sin(alt),tz+Math.cos(angle)*sy);
   cam.up.set(-Math.sin(angle)*Math.sin(alt),Math.cos(alt),-Math.cos(angle)*Math.sin(alt));
   cam.lookAt(tx,targetY,tz);cam.updateProjectionMatrix();
   fabric.visible=show;streams.visible=waterOn;
   const value=flat?.9:light;
   sun.color.copy(one.set('#f49c66').lerp(two.set('#fff3d6'),value));
   sun.intensity=.39+1.56*value+1.67*Math.sin(value*Math.PI);
   sun.position.set(-820+value*440,680+value*810,170);
   if(Math.abs(value-lastLight)>.26||show!==lastModel||!moving&&lastLight!==value){
    sun.shadow.needsUpdate=true;lastLight=value;lastModel=show
   }
   hemi.color.copy(one.set('#819bdb').lerp(two.set('#ffffef'),value));
   hemi.intensity=1.47+.62*value;scene.fog.density=flat?.000011:Math.min(.000192,.27/radius);
   scene.fog.color.copy(one.set('#506488').lerp(two.set('#ece9d3'),Math.sqrt(value)));
   beat.value=reduced?0:now*.00135;liquid.material.color.setRGB(.56+.44*value,.64+.36*value,.75+.25*value);
   const prev=gl.shadowMap.enabled;
   gl.shadowMap.enabled=true;
   try{gl.render(scene,cam)}finally{gl.shadowMap.enabled=prev}
   ctx.drawImage(gl.domElement,0,0,w,h);
   const project=(x,z)=>{
    pt.set(x,ground(x,z)+13,z).project(cam);
    return [(pt.x+1)*w/2,(1-pt.y)*h/2,pt.z]
   };
   const collide=[];
   const tag=(s,x,z,dy,color,font=small?12:14)=>{
    const [u,v,dep]=project(x,z);
    if(u<3||u>w-3||v<8||v>h-18||dep>1||dep<0)return;
    ctx.font='bold '+font+'px "Microsoft YaHei",sans-serif';
    const bw=Math.ceil(ctx.measureText(s).width)+16,bh=font+10;
    const left=clamp(Math.round(u-bw/2),4,w-bw-4);
    for(const offset of [dy,-dy,dy*1.8,-dy*1.8,dy*2.6]){
     const y=clamp(Math.round(v+offset),small?40:51,h-78),l=left,t=y-bh/2;
     const box={l,t,w:bw,h:bh};
     if(collide.some(b=>RiverDetail.hit(b,box)))continue;
     collide.push(box);
     ctx.lineWidth=1.4;ctx.strokeStyle='#fff4d9';ctx.beginPath();ctx.moveTo(u,v);ctx.lineTo(l+bw/2,y);ctx.stroke();
     ctx.fillStyle='#ffedb8';ctx.beginPath();ctx.arc(u,v,3,0,Math.PI*2);ctx.fill();
     ctx.beginPath();ctx.roundRect(l,t,bw,bh,4);ctx.fillStyle=color;ctx.fill();ctx.lineWidth=1;ctx.stroke();
     ctx.fillStyle='#fffbee';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(s,l+bw/2,y+.5);
     break
    }
   };
   ctx.save();
   const short=w<780||near||zoom<.8;
   tag(short?'西城 · 石城':'西城 · 石墙  |  川军与民团',near?-105:-196,-354,-42,'#163f60f2');
   tag(short?'东城 · 土城':'东城 · 土墙  |  川军与民团',near?177:304,-322,-38,'#193f60f2');
   if(waterOn)tag('永宁河',61,-371,near?-52:-33,'#046c8fee',12);
   if(!small&&h>320){
    tag('下桥',194,-564,-20,'#253d32de',12);
    tag('上桥',17,-242,32,'#253d32de',12)
   }
   const stamp=['2 日拂晓  ·  红二师围东城','午后  ·  东西两城隔开','入夜  ·  东城未下','3 日  ·  围而不打','4–5 日  ·  陆续撤离','异文  ·  上午已围两城'][index];
   const bar=(x,y,width,str,bg,fg,size)=>{
    ctx.fillStyle=bg;ctx.beginPath();ctx.roundRect(x,y,width,24,4);ctx.fill();
    ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+size+'px "Microsoft YaHei",sans-serif';
    ctx.fillText(str,x+width/2,y+12,width-6)
   };
   const bw=Math.min(w-52,small?196:232);
   bar((w-bw)/2,8,bw,stamp,'#661d13e8','#fff6e6',small?12:14);
   if(!small)bar(9,8,Math.min(140,(w-bw)/2-16),'叙永  ·  1935 年 2 月','#112f30e0','#fff3d1',13);
   const caption=show?'县志图约对今地  ·  屋舍与光影为场景设想':'县志图约对今地  ·  仅显示城垣与桥';
   const sw=Math.min(w-20,small?258:298);
   bar((w-sw)/2,h-65,sw,caption,'#102926e6','#fff0cb',small?11:12);
   ctx.restore();
   return {moving:moving||!!(play&&!reduced&&waterOn),angle,dwellings}
  }
  return {render,turn,reset,mag}
 }
 return {make}
})();

// WebGL2 地形层与兼容绘制共用 800 × 380 图面、同一高度函数和正交投影。
function createSurface(W,H,N,M){
 const T=window.THREE,canvas=document.createElement('canvas');
 const gl=T&&canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
 if(!gl)return null;
 const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true,preserveDrawingBuffer:true});
 renderer.setSize(W,H,false);renderer.setClearColor(0,0);
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,1,4000);
 const sun=new T.DirectionalLight(0xfff8eb,1.95);sun.position.set(-.48,.83,-.38);
 scene.add(sun,new T.HemisphereLight(0xfffcf4,0x888372,1.93));
 const geom=new T.PlaneGeometry(800,380,N,M);geom.rotateX(-Math.PI/2);
 const pos=geom.getAttribute('position'),colors=new T.Float32BufferAttribute(new Float32Array(pos.count*3),3);
 geom.setAttribute('color',colors);
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 const land=new T.Mesh(geom,mat);land.frustumCulled=false;scene.add(land);
 const clay=new T.BufferGeometry(),sand=new T.MeshLambertMaterial({color:0xb69970,side:T.DoubleSide});
 const sides=new T.Mesh(clay,sand);sides.frustumCulled=false;scene.add(sides);
 const edge=[];
 for(let i=0;i<N;i++)edge.push(i);
 for(let j=0;j<M;j++)edge.push(j*(N+1)+N);
 for(let i=N;i>0;i--)edge.push(M*(N+1)+i);
 for(let j=M;j>0;j--)edge.push(j*(N+1));
 const strip=new T.Float32BufferAttribute(new Float32Array(edge.length*18),3);clay.setAttribute('position',strip);
 const col=new T.Color();let last,mask,cache='',tex;
 return function({ctx,s,grid,texture,river,A,B,C,D,scale}){
  if(gl.isContextLost())throw Error('WebGL context lost');
  cam.position.set(B*C*1800,D*1800,A*C*1800);cam.lookAt(0,0,0);
  cam.left=-W/2/scale;cam.right=-cam.left;cam.top=H*.544/scale;cam.bottom=-H*.456/scale;cam.updateProjectionMatrix();
  const key=[s.demo,s.alt,s.rise,s.water,...s.pos].join(',');
  if(last!==s.img||mask!==s.hm||key!==cache){
   if(last!==s.img){
    tex?.dispose();tex=null;
    if(s.img){tex=new T.CanvasTexture(texture);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())}
    mat.map=tex;mat.needsUpdate=true
   }
   for(let j=0,k=0;j<=M;j++)for(let i=0;i<=N;i++,k++){
    const [,,,x,y,h]=grid[j][i];pos.setY(k,h);
    const t=Math.min(1,Math.max(0,h/95));
    if(s.img)col.set(0xffffff);
    else if(s.demo&&Math.abs(x-river(y))<7)col.set(0x5d9db0);
    else if(h>114)col.set(0xebe5d2);
    else col.setRGB(.69-t*.46,.74-t*.37,.45-t*.21);
    if(s.alt&&s.water&&h<=s.water)col.set(0x5ba9ce);
    colors.setXYZ(k,col.r,col.g,col.b)
   }
   edge.forEach((a,i)=>{
    const b=edge[(i+1)%edge.length];
    [a,b,b,a,b,a].forEach((v,j)=>strip.setXYZ(i*6+j,pos.getX(v),[2,4,5].includes(j)?-58:pos.getY(v),pos.getZ(v)))
   });
   strip.needsUpdate=pos.needsUpdate=colors.needsUpdate=true;geom.computeVertexNormals();clay.computeVertexNormals();
   last=s.img;mask=s.hm;cache=key
  }
  renderer.render(scene,cam);
  if(!renderer.info.render.calls)throw Error('未绘制三维场景');
  ctx.drawImage(canvas,0,0);
 }
}

// Inspect actual Three.js poses, camera matrices and visibility in the offline viewer.
const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const entry=pathToFileURL(path.resolve(__dirname,'../打开工坊.html')).href;
(async()=>{
 const b=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 try{
  const p=await b.newPage({offline:true,viewport:{width:1366,height:870},reducedMotion:'no-preference'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(13000);
  await p.goto(entry+'#1');
  await p.evaluate(()=>{
   const saved=THREE.Scene.prototype.onBeforeRender;
   THREE.Scene.prototype.onBeforeRender=function(...args){
    const cam=args[2];
    if(cam?.isPerspectiveCamera&&this.children.some(c=>c.isInstancedMesh))window.observed={scene:this,cam};
    if(saved)return saved.apply(this,args)
   }
  });
  await p.click('#tab3');await p.waitForSelector('#csTerrain[data-presentation=follow]');
  const pose=async n=>p.evaluate(n=>{
   const e=document.getElementById('csTime');e.value=n;e.dispatchEvent(new Event('input'));
   const {scene,cam}=window.observed;
   const base=scene.children.filter(m=>m.isInstancedMesh)[1];
   const positions=scene.children.find(m=>m.isMesh&&!m.isInstancedMesh).geometry.getAttribute('position');
   const mat=new THREE.Matrix4(),loc=new THREE.Vector3(),centre=new THREE.Vector3();
   let onScreen=0,error=0;
   for(let i=0;i<base.count;i++){
    base.getMatrixAt(i,mat);loc.setFromMatrixPosition(mat);centre.add(loc);
    const x=150+150*loc.x/positions.getX(300),z=150+150*loc.z/positions.getZ(301*300);
    const a=x%1,b=z%1,k=Math.floor(z)*301+Math.floor(x);
    const [h,l,r,s]=[k,k+1,k+301,k+302].map(j=>positions.getY(j));
    const ground=a+b<=1?h+(l-h)*a+(r-h)*b:s+(r-s)*(1-a)+(l-s)*(1-b);
    error=Math.max(error,Math.abs(ground-loc.y));
    loc.project(cam);
    if(Math.abs(loc.x)<1&&Math.abs(loc.y)<1&&Math.abs(loc.z)<1)onScreen++
   }
   centre.divideScalar(base.count);
   return {name:document.getElementById('csTerrain').dataset.area,count:base.count,world:centre.x,
    screen:centre.project(cam).toArray(),onScreen,error,cam:cam.position.toArray(),matrix:cam.matrixWorld.elements.slice()}
  },n);
  for(let i=0;i<4;i++){
   const frames=[];
   for(const t of [10,180,350,500,650,820,990])frames.push(await pose(1000*i+t));
   for(const s of frames){
    assert.equal(s.name,['土城','太平','茅台','二郎'][i]);assert.equal(s.count,230);
    assert(s.error<.000005,'miniatures not seated on terrain '+s.error);
    assert(Math.abs(s.screen[0])<.3&&Math.abs(s.screen[1])<.3,'lost camera subject '+s.screen);
    assert(s.onScreen>=195,'off screen '+s.onScreen)
   }
   assert((frames.at(-1).world-frames[0].world)*(i%2?1:-1)>1.8);
   assert.notDeepEqual(frames[0].matrix,frames[6].matrix);
   assert.deepEqual(await pose(1000*i+500),frames[3]);
   console.log('PASS',frames[0].name,'tracking, repeatable seek, minimum visible bases',Math.min(...frames.map(f=>f.onScreen)))
  }
  const scenarios=await p.evaluate(()=>{
   const list=[];
   for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    document.querySelectorAll('#csSteps button')[i].click();
    document.querySelectorAll('#csVersions button')[j].click();
    const {presentation,area}=document.querySelector('#csTerrain').dataset;
    list.push([i,j,presentation,area,document.getElementById('csFollow').disabled,document.getElementById('csSlate').hidden]);
   }
   return list
  });
  for(const [i,j,mode,area,disabled,hidden] of scenarios){
   const unknown=i===0&&j===1;
   assert.deepEqual([mode,area,disabled,hidden],unknown?['region','',true,true]:['follow',['土城','太平','茅台','二郎'][i],false,false])
  }
  assert.deepEqual(errors,[]);console.log('PASS 16 source states, no inherited marker');
  await p.emulateMedia({reducedMotion:'reduce'});await p.reload();await p.waitForSelector('#csTerrain[data-engine]');
  assert.equal(await p.getAttribute('#csTerrain','data-presentation'),'region');
  await p.click('#csFollow');assert.equal(await p.getAttribute('#csTerrain','data-presentation'),'follow');
  console.log('PASS reduced motion starts with static area');
  await p.emulateMedia({reducedMotion:'no-preference'});
  await p.addInitScript(()=>{window.RiverWindows={}});
  await p.reload();await p.waitForSelector('#csTerrain[data-engine]');
  for(let i=0;i<4;i++){
   await p.locator('#csSteps button').nth(i).click();
   assert.equal(await p.getAttribute('#csTerrain','data-presentation'),'region');
   assert.equal(await p.getAttribute('#csTerrain','data-count'),null);
   assert(await p.isDisabled('#csFollow')&&await p.isHidden('#csSlate'));
   assert.match(await p.innerText('#csFoot'),/跟拍数据暂不可用/)
  }
  assert.deepEqual(errors,[]);
  console.log('PASS incomplete local terrain keeps regional geography without invented fallback')
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,800));process.exitCode=1})

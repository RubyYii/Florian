// Inspect actual Three.js poses, camera matrices and visibility in the offline viewer.
const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const entry=pathToFileURL(path.resolve(__dirname,'../打开工坊.html')).href;
(async()=>{
 const b=await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
 try{
  const p=await b.newPage({offline:true,viewport:{width:1366,height:870},reducedMotion:'no-preference'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(13000);
  await p.goto(entry+'?view=local#1');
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
   const base=scene.getObjectByName('contact'),cap=scene.getObjectByName('cap'),sole=scene.getObjectByName('sole');
   const positions=scene.children.find(m=>m.isMesh&&!m.isInstancedMesh).geometry.getAttribute('position');
   const mat=new THREE.Matrix4(),loc=new THREE.Vector3(),centre=new THREE.Vector3();
   let onScreen=0,error=0,low=Infinity,high=0,shoeError=0;
   const gridHeight=(x,z)=>{
    const u=150+150*x/positions.getX(300),v=150+150*z/positions.getZ(301*300),a=u%1,b=v%1,k=Math.floor(v)*301+Math.floor(u);
    const [h,l,r,s]=[k,k+1,k+301,k+302].map(j=>positions.getY(j));
    return a+b<=1?h+(l-h)*a+(r-h)*b:s+(r-s)*(1-a)+(l-s)*(1-b)
   };
   for(let i=0;i<base.count;i++){
    base.getMatrixAt(i,mat);loc.setFromMatrixPosition(mat);centre.add(loc);
    const ground=gridHeight(loc.x,loc.z);
    error=Math.max(error,Math.abs(ground-loc.y));
    cap.getMatrixAt(i,mat);
    const e=mat.elements,metres=1000*(e[13]+.5*Math.abs(e[5])+.44*Math.abs(e[1])-ground);
    low=Math.min(low,metres);high=Math.max(high,metres);
    let planted=Infinity;
    for(let j=0;j<2;j++){
     sole.getMatrixAt(i*2+j,mat);
     planted=Math.min(planted,Math.abs(e[13]-.5*Math.abs(e[5])-gridHeight(e[12],e[14])))
    }
    shoeError=Math.max(shoeError,planted);
    loc.project(cam);
    if(Math.abs(loc.x)<1&&Math.abs(loc.y)<1&&Math.abs(loc.z)<1)onScreen++
   }
   centre.divideScalar(base.count);
   // Independent projection: one metre across the image, at the depth of the group.
   // The group need not lie exactly in the scale plane (perspective lead and relief).
   const metre=new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld,0).multiplyScalar(.001);
   const nx=centre.clone().add(metre).project(cam).x-centre.clone().project(cam).x;
   const perceived=nx*.5*1000*Number(document.getElementById('csTerrain').dataset.spanKm);
   return {name:document.getElementById('csTerrain').dataset.area,count:base.count,world:centre.x,
    screen:centre.project(cam).toArray(),onScreen,error,low,high,shoeError,perceived,cam:cam.position.toArray(),matrix:cam.matrixWorld.elements.slice()}
  },n);
  for(let i=0;i<4;i++){
   const frames=[];
   for(const t of [10,180,350,500,650,820,990])frames.push(await pose(1000*i+t));
   for(const s of frames){
    assert.equal(s.name,['土城','太平','茅台','二郎'][i]);assert.equal(s.count,230);
    assert(s.error<.000005,'miniatures not seated on terrain '+s.error);
    assert(Math.abs(s.perceived-1)<.06,'projection at group depth (m) '+s.perceived);
    assert(s.low>=1.55&&s.high<=1.83,'height in metres '+[s.low,s.high]);
    assert(s.shoeError<.00005,'no planted sole within 5 cm of terrain '+s.shoeError);
    assert(Math.abs(s.screen[0])<.3&&Math.abs(s.screen[1])<.3,'lost camera subject '+s.screen);
    assert(s.onScreen>=195,'off screen '+s.onScreen)
   }
   const travel=(frames.at(-1).world-frames[0].world)*(i%2?1:-1)*1000;
   assert(travel>18.5&&travel<20.5,'travel in metres '+travel);
   console.log('range (m)',Math.min(...frames.map(f=>f.low)).toFixed(3),Math.max(...frames.map(f=>f.high)).toFixed(3),'ground error (mm)',(1e6*Math.max(...frames.map(f=>f.shoeError))).toFixed(1));
   for(const button of ['csValley','csBig','csDirector','csFollow']){
    await p.click('#'+button);
    const s=await pose(i*1000+500);
    assert(Math.abs(s.perceived-1)<.08,'lens projection at group depth (m) '+s.perceived);
    assert.deepEqual([s.low,s.high,s.world],[frames[3].low,frames[3].high,frames[3].world],'camera must not resize or move figures')
   }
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

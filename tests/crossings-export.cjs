// node tests/crossings-export.cjs [optional output path for schema cross-check]
const assert=require('node:assert/strict');
global.window=global;
global.MapStageCore=require('../app/vendor/mapstage-story-core.js');
require('../app/crossings-data.js');
require('../app/chishui-data.js');
require('../app/crossing-export.js');
const {stages,refs}=CrossingRecords;
const stories=[];
function check(indices){
 const {story,points}=CrossingFiles.selected(indices);
 assert.equal(MapStageCore.validateStory(story).ok,true);
 assert.deepEqual(story.routes,[]);
 assert(story.sites.every(s=>s.approx&&s.source.includes('GeoNames')));
 assert.equal(new Set(points.features.map(f=>f.id)).size,points.features.length);
 stages.forEach((s,i)=>{
  const v=s.versions[indices[i]],c=story.cards[i];
  assert(c.text.includes(v.date)&&c.sub.includes(v.sites));
  assert.equal(c.source,refs[v.ref][2]);
  assert.equal(c.t0,i*10);assert.equal(c.t1,i*10+10);
  const rows=points.features.filter(p=>p.properties.chapter===i+1);
  assert.deepEqual(rows.map(f=>f.properties.modern),v.keys);
  rows.forEach(f=>{
   assert.equal(f.geometry.type,'Point');
   assert.deepEqual(f.geometry.coordinates,ChishuiGrid.loc[f.properties.modern].slice(1,3));
   assert.equal(f.properties.source,c.source)
  });
  const active=new Set();
  for(const t of [i*10+.25,i*10+5.25]){
   const states=MapStageCore.labelStates(story,t);
   const onscreen=Object.keys(states).filter(id=>states[id]==='active');
   assert(onscreen.length<=2);onscreen.forEach(id=>active.add(id));
   const cam=MapStageCore.cameraAt(story.shots,t);
   assert([cam.zoom,...cam.center].every(Number.isFinite))
  }
  assert.deepEqual([...active].sort(),v.keys.map(k=>'gn'+ChishuiGrid.loc[k][0]).sort());
 });
 stories.push(story)
}
function visit(a){if(a.length===stages.length)return check(a);stages[a.length].versions.forEach((_,i)=>visit([...a,i]))}
visit([]);
assert.equal(stories.length,256);
assert.throws(()=>CrossingFiles.selected([0,0,0,99]));
assert.throws(()=>MapStageCore.validateStory({...stories[0],beats:[{t:0,active:['missing-place']}]}),/missing-place/);
assert.equal(CrossingFiles.subtitles().match(/-->/g).length,8);
if(process.argv[2])require('node:fs').writeFileSync(process.argv[2],JSON.stringify(stories));
console.log('PASS '+stories.length+' accounts, MapStage, GeoJSON, SRT and rejected invalid inputs');

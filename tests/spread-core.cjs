/* 自编数据。检查横排、竖排和方向改变时局部仍绑定原页。 */
const assert=require('node:assert/strict'),path=require('node:path');
require('../app/edition-core');require('../app/illustration-core');
const E=Edition,I=Illustration;
(async()=>{
 const f=new Blob(['test']),sha=await E.digest(await f.arrayBuffer()),files=[f,f,f,f];
 const b={v:1,title:'自拟',edition:'',terms:'',log:[],pages:files.map((_,i)=>E.newPage(i)),files:files.map(()=>({name:'同图.png',type:'png',size:f.size,sha}))};
 const p=b.pages[3],u=p.units[0];u.text='江中有舟';p.label='四';E.manual(b,p,u,'核原文');
 const a=I.create(b),parts=a.pages.slice(0,3).map(p=>I.part(p.pageId)),frames=new Map(parts.map(p=>[p.pageId,[2200,2200]]));
 const pages=a.pages.map(p=>({...p,frame:frames.get(p.pageId)}));
 const d={id:crypto.randomUUID(),name:'横卷',note:'左低右高',revision:1,parts,direction:'rtl'};
 const ids=parts.map(p=>p.pageId);
 for(const direction of ['rtl','ltr','ttb']){
  const plan=structuredClone({...d,direction});
  plan.parts[1].trim=[860,130,587,320];plan.parts[1].offset=-43;plan.parts[2].scale=1247;
  const scene=I.compose(pages,plan);assert.deepEqual(scene.boxes.map(q=>q.pageId),direction==='rtl'?ids.slice().reverse():ids);
  for(const q of scene.boxes){
   const f=[125002,265280,823913,704242],r=I.project(q,f),s=I.split(scene,r);
   assert.equal(s.length,1);assert.equal(s[0].pageId,q.pageId);assert.deepEqual(s[0].rect,f);
   const full=I.split(scene,[q.x,q.y,q.x+q.w,q.y+q.h]);assert.equal(full.length,1);
   if(q.pageId===ids[1])assert.deepEqual(full[0].rect,[86000,13000,941300,968000])
  }
 }
 const scene=I.compose(pages,d),pieces=I.split(scene,[830,400,2170,800]);
 assert.equal(pieces.length,3);
 assert.deepEqual(pieces.map(p=>p.rect),[[830000,400000,1000000,800000],[0,400000,1000000,800000],[0,400000,170000,800000]]);
 assert.equal(I.split(scene,[800,50,1000,550]).length,1);
 assert.throws(()=>I.split(scene,[3000,100,4000,300]));
 const off=structuredClone(d);off.parts[1].offset=-500;
 assert.throws(()=>I.split(I.compose(pages,off),[400,0,600,400]));
 console.log('PASS three directions, asymmetric crop, shift and scale, exact round trip, half-open edge, gap rejected');
 const oldPlain=await E.pack(b,files,a);
 const s=I.setSpread(b,a,d,frames,[{name:'船身',bounds:[600,475,1175,900]}]);
 assert.equal(s.cuts[0].figureIds.length,2);assert.equal(a.figures.length,2);
 const t=I.anchor(I.index(b,a),u.id,'text',0,4),info={anchors:[t],relation:'说明',basis:'自拟',confirmed:true};
 const l=I.link(b,a,{...info,figureIds:s.cuts[0].figureIds}),m=I.link(b,a,{...info,figureIds:[a.figures[0].id]});
 assert.equal(I.owners(a,l.figureIds).length,1);assert(!m.layouts);
 assert.equal(I.search(b,a,'横卷').length,1);assert.match(I.cite(b,a,l),/从右向左/);
 const full=await E.pack(b,files,a);
 assert.equal(full.size,82+Number(await full.slice(8,18).text())+4*f.size);
 const v=await E.unpack(full);assert.deepEqual(v.illustration,a);
 assert.deepEqual((await E.unpack(await E.pack(v.b,v.files,v.illustration))).illustration,a);
 if(process.env.FLORIAN_PRE_SPREAD){
  require(path.resolve(process.env.FLORIAN_PRE_SPREAD));
  try{assert.equal((await E.unpack(oldPlain)).illustration.schema,1);await assert.rejects(E.unpack(full))}
  finally{globalThis.Illustration=I}
  console.log('PASS earlier graph reader accepts prior records and rejects spread extension')
 }
 const copy=structuredClone(a);
 for(const change of [
  g=>g.spreads[0].parts[0].trim=[10000,0,0,0],g=>g.spreads[0].parts[0].scale=2001,
  g=>g.spreads[0].parts[0].offset=-1001,g=>g.spreads[0].parts[0]=g.spreads[0].parts[1],
  g=>g.spreads[0].parts[0].pageId=crypto.randomUUID(),g=>g.spreads[0].direction='bad',
  g=>g.spreads[0].cuts[0].figureIds[0]=crypto.randomUUID(),g=>g.spreads[0].cuts[0].figureIds.length=0,
  g=>g.spreads[0].id=g.pages[0].pageId,g=>g.links[0].layouts=[],g=>g.schema=1,
  g=>g.links[0].layouts[0].id=crypto.randomUUID()
 ]){
  const bad=structuredClone(a);change(bad);await assert.rejects(E.pack(b,files,bad))
 }
 const outside=structuredClone(s);outside.parts.pop();assert.throws(()=>I.setSpread(b,a,outside,frames));assert.deepEqual(a,copy);
 const moved=structuredClone(s);moved.parts[0].offset=50;
 const edited=I.setSpread(b,a,moved,frames);
 assert.equal(l.state,'需复核');assert.equal(m.state,'已确认');assert.throws(()=>I.cite(b,a,l));
 I.removeSpread(a,edited);I.validate(b,a);assert.equal(a.figures.length,2);assert.equal(a.links.length,2);
 I.removeFigure(copy,copy.figures[0]);I.validate(b,copy);assert.equal(copy.spreads[0].cuts.length,0);
 assert.equal(I.fork(v.illustration).spreads.length,1);
 console.log('PASS links only with complete assemblies, archive round trip, 12 malformed graphs, targeted recheck and deletion')
})().catch(e=>{console.error(e);process.exitCode=1});

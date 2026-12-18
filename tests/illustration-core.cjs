/* 仅自编内容，无网络。可通过 FLORIAN_LEGACY 指向开发前的 edition-core.js。 */
const assert=require('node:assert/strict'),path=require('node:path');
require('../app/edition-core');require('../app/illustration-core');
const I=Illustration,E=Edition,clone=structuredClone;
(async()=>{
 const f=new Blob(['synthetic']),sha=await E.digest(await f.arrayBuffer()),files=[f,f];
 const b={v:1,title:'自拟册',edition:'试本',terms:'',log:[],pages:[E.newPage(0),E.newPage(1)],
  files:files.map(()=>({name:'同图.png',type:'png',sha,size:f.size}))};
 const [p,q]=b.pages,u=p.units[0],v=q.units[0];p.label=q.label='甲';
 u.text='甲𠀀邊\u{E0100}e\u0301甲𠀀';v.text='水深';u.zh='甲';v.witness='水深';
 for(const page of b.pages)E.manual(b,page,page.units[0],'核原文');
 const plain=await E.pack(b,files);
 assert.equal(await plain.slice(0,8).text(),'FLED0001');
 assert.deepEqual((await E.unpack(plain)).b,b);
 const a=I.create(b),[one,two]=a.pages;
 assert.equal(two.occurrence,2);assert.notEqual(one.pageId,two.pageId);
 const draw=(page,r,t)=>I.setFigure(b,a,page.pageId,[1400,1900],r,t,'甲组');
 const A=draw(one,[0,0,999999,999999],'上图'),B=draw(two,[5,8,80000,400000],'下图'),C=draw(one,[0,0,70000,90000],'');
 b.pages.reverse();I.validate(b,a);assert.equal(I.index(b,a).byId.get(one.pageId).i,1);b.pages.reverse();
 const x=I.index(b,a),quote=(l,r)=>I.anchor(x,u.id,'text',l,r);
 for(const [l,r] of [[1,2],[2,3],[3,4],[6,7],[1,1],[0,111]])assert.throws(()=>quote(l,r));
 const t1=quote(0,3),t2=quote(8,11),t3=I.anchor(x,v.id,'witness',0,2);
 assert.equal(t1.quote,t2.quote);assert.notEqual(t1.start,t2.start);
 const base={figureIds:[A.id,B.id],anchors:[t1,t2,t3],relation:'说明',basis:'右侧小字',confirmed:true};
 const claim={statement:'试释词',stance:'无法判断',scope:'自编',alternatives:'待考',evidence:'图未载',state:'待核'};
 const l=I.link(b,a,{...base,claim});
 const m=I.link(b,a,{...base,figureIds:[B.id],anchors:[t3]});
 const tr=I.anchor(x,u.id,'zh',0,1);
 assert.throws(()=>I.link(b,a,{...base,anchors:[tr]}));
 assert.throws(()=>I.link(b,a,{...base,anchors:[I.anchor(x,v.id,'text',0,1)]}));
 assert.throws(()=>I.link(b,a,{...base,relation:'指向未明'}));
 I.link(b,a,{...base,anchors:[tr],relation:'指向未明',confirmed:false});
 assert.equal(I.search(b,a,'试释词').length,0);assert.equal(I.search(b,a,'试释词','全部').length,1);
 assert.equal(I.search(b,a,'甲组').length,2);assert.deepEqual(I.search(b,a,'','未关联图'),[C]);
 const card=I.cite(b,a,l);assert(!card.includes('试释词'));assert(card.includes('[8, 11)')&&card.includes(sha));
 const full=await E.pack(b,files,a);
 assert.equal(await full.slice(0,8).text(),'FLED0002');
 assert.equal(full.size,82+Number(await full.slice(8,18).text())+2*f.size);
 const back=await E.unpack(full),again=await E.unpack(await E.pack(back.b,back.files,back.illustration));
 assert.deepEqual(again.b,b);assert.deepEqual(again.illustration,a);
 if(process.env.FLORIAN_LEGACY){
  require(path.resolve(process.env.FLORIAN_LEGACY));const prev=globalThis.Edition;globalThis.Edition=E;
  assert.deepEqual((await prev.unpack(plain)).b,b);
  await assert.rejects(prev.unpack(full),/fedit/);console.log('PASS original v1 reader accepts plain and refuses v2')
 }
 console.log('PASS duplicate sources, reading order, 3 regions, many-to-many, Unicode ranges, repeated quote, plain and two full round trips');
 const tamper=async fn=>{
  const bad=clone(a);fn(bad);
  const data=new TextEncoder().encode(JSON.stringify({v:2,edition:b,illustration:bad}));
  return E.unpack(new Blob(['FLED0002',String(data.length).padStart(10,'0'),await E.digest(data),data,...files]))
 };
 for(const modify of [
  r=>r.figures[1].id=A.id,r=>r.figures[0].rect[2]=1000001,r=>r.figures[0].rect[2]=0,r=>r.links[0].figureIds=[],
  r=>r.links[0].anchors=[],r=>r.links[0].anchors[0].unitId='u45',r=>r.links[0].anchors[0].end=2,
  r=>r.links[0].anchors[0].quote='乙',r=>r.links[0].anchors[0].pageId=two.pageId,
  r=>r.links[0].anchors[0].layer='machine',r=>r.pages[0].sha256='1'.repeat(64),r=>r.pages[0].occurrence=2,
  r=>r.links[0].figureIds[0]=crypto.randomUUID(),r=>r.links[0].claim.state='x',r=>r.history[0].previousRevision=100,
  r=>r.groups=[{id:1,parent:1}],r=>r.schema=2,r=>r.projectId='x'
 ])await assert.rejects(tamper(modify));
 for(const z of [full.slice(0,93),new Blob(['FLED0003',full.slice(8)]),new Blob([full.slice(0,-1),'X']),new Blob([full,'X']),new Blob([full.slice(0,82),'x',full.slice(83)])])await assert.rejects(E.unpack(z));
 const stale=await tamper(r=>r.links[0].anchors[0].source+='尾');
 assert.equal(stale.illustration.links[0].state,'需复核');assert.equal(stale.invalidated,1);
 console.log('PASS 18 invalid manifests, 5 damaged archives and changed source on open');
 const fork=I.fork(a);assert.notEqual(fork.projectId,a.projectId);assert.equal(fork.parentRevision.revision,a.revision);
 const newBook=clone(b);E.changed(newBook,newBook.pages[0].units[0],'zh','另译');await E.pack(newBook,files,fork);
 assert.deepEqual(fork.links.map(t=>t.state),['已确认','已确认','需复核']);assert.equal(a.links[2].state,'待核');
 const edited=clone(b);E.changed(edited,edited.pages[0].units[0],'text','乙'+u.text.slice(1));
 const a2=clone(a);I.sync(edited,a2);assert.equal(a2.links[0].state,'需复核');assert.equal(a2.links[0].claim.state,'需复核');
 assert.equal(a2.links[0].anchors[0].quote,t1.quote);assert.deepEqual(I.search(edited,a2),[a2.links[1]]);
 assert.throws(()=>I.cite(edited,a2,a2.links[0]));
 I.setFigure(b,a,one.pageId,one.frame,[111,200,300,500],'局部','甲组','局部',A);
 assert.equal(l.state,'需复核');assert.equal(m.state,'已确认');
 I.removeFigure(a,B);I.validate(b,a);assert.equal(a.links.length,0);assert.equal(a.history.filter(h=>h.action==='撤回关联').length,3);
 p.units=[E.unit()];I.sync(b,back.illustration);I.validate(b,back.illustration);assert.equal(back.illustration.links.length,1);
 console.log('PASS separate fork, translation-only change, changed source and figure, deletion history and citation exclusion')
})().catch(e=>{console.error(e);process.exitCode=1});

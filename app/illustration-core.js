/* 图文对象只引用校译页和段。图框以正向整页的百万分比存四边，段框仍用左、上、宽、高。 */
((g)=>{
'use strict';
const E=g.Edition,{need,clean}=E,M=1000000;
const id=()=>crypto.randomUUID(),key=v=>typeof v==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const relations=['说明','题名','局部标记','步骤','题咏','异本参照','指向未明'];
const stances=['支持','相容但未画出','局部相反','无法判断'];
const layers={witness:'忠实转写',text:'校读稿',zh:'译稿'};
const role=['整幅','局部','图中标记'];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const rect=r=>Array.isArray(r)&&r.length===4&&r.every(x=>integer(x)&&x<=M)&&r[0]<r[2]&&r[1]<r[3];
const boxOK=r=>Array.isArray(r)&&r.length===4&&r.every(x=>Number.isFinite(x)&&x>=0&&x<=1)&&r[2]>0&&r[3]>0&&r[0]+r[2]<=1.00001&&r[1]+r[3]<=1.00001;
function refs(b){
 const seen=new Map(),order=b.files.map(f=>{const n=(seen.get(f.sha)||0)+1;seen.set(f.sha,n);return n});
 return b.pages.map(p=>({fileIndex:p.file,sha256:b.files[p.file].sha,physicalPage:p.n,occurrence:order[p.file]}))
}
function create(b){
 return {schema:1,projectId:id(),revision:0,parentRevision:null,
  pages:refs(b).map(p=>({...p,pageId:id(),frame:null})),figures:[],links:[],history:[]}
}
function event(a,action,before,reason=''){
 a.history.push({changeId:id(),time:new Date().toISOString(),action,previousRevision:a.revision++,before:structuredClone(before),reason})
}
function fork(a){
 if(!a)return null;
 const copy=structuredClone(a);copy.parentRevision={projectId:a.projectId,revision:a.revision};copy.projectId=id();
 event(copy,'另存参校副本',null);return copy
}
const pageKey=p=>p.fileIndex+'/'+p.physicalPage;
function index(b,a){
 const pages=new Map(a.pages.map(p=>[pageKey(p),p]));
 const byId=new Map(),units=new Map(),figures=new Map(a.figures.map(f=>[f.id,f]));
 for(const [i,r] of refs(b).entries()){
  const p=b.pages[i],page=pages.get(pageKey(r));
  need(page&&page.sha256===r.sha256&&page.occurrence===r.occurrence&&!byId.has(page.pageId),'图文页与原件指纹、页序或出现位置不符');
  byId.set(page.pageId,{p,i,page});
  for(const u of p.units)units.set(u.id,{u,p,i,page})
 }
 return {byId,units,figures,spreads:a.spreads||[],at:p=>pages.get(p.file+'/'+p.n)}
}
function ready(x,u){
 const seen=new Set();
 while(u){
  if(seen.has(u)||!u.checked||u.kind==='空白'||/〔(?:拟补|推读|缺)|[⟦⟧□�]/u.test(u.witness??u.text)||
    u.text.includes('〔拟补')||E.layerConflict(u)||u.doubt.trim()&&!u.decision.trim())return false;
  seen.add(u);
  if(!u.parent||u.parent==='outside')return !E.needsParent(u)||u.parent==='outside'&&!!u.memo.trim();
  u=x.units.get(u.parent)?.u
 }
 return false
}
const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh',{granularity:'grapheme'}):null;
function range(s,l,r){
 need(clean(s)&&integer(l)&&integer(r)&&l<r&&r<=s.length&&s.slice(l,r).trim(),'原句范围无效，请选择有字的范围');
 need(segmenter,'当前浏览器缺少字形分段支持，请换用新版浏览器');
 const glyphs=segmenter.segment(s);
 need(glyphs.containing(l).index===l&&(r===s.length||glyphs.containing(r).index===r),'请完整选择字形，不能切断生僻字、组合字或异体选择符')
}
function anchor(x,uid,layer,l,r){
 const {u,page}=x.units.get(uid)||{};
 need(u&&u.kind!=='空白'&&Object.hasOwn(layers,layer),'请选择有文字的段');
 const source=u[layer];range(source,l,r);
 return {id:id(),pageId:page.pageId,unitId:uid,layer,start:l,end:r,quote:source.slice(l,r),source,unitBox:u.box.slice(),
  kind:u.kind,parent:u.parent,checked:ready(x,u)&&layer===(u.witness!=null?'witness':'text')}
}
function reason(x,t){
 const row=x.units.get(t.unitId);if(!row)return '原段已移除';
 const {u,page}=row;
 if(t.pageId!==page.pageId||!same(t.unitBox,u.box)||t.kind!==u.kind||t.parent!==u.parent)return '原段位置、类别或归属已变';
 if(u[t.layer]!==t.source)return layers[t.layer]+'内容已变';
 if(t.checked&&(!ready(x,u)||t.layer!==(u.witness!=null?'witness':'text')))return '原文核验已变';
 return ''
}
const affected=(a,uid)=>a?.links.filter(l=>l.anchors.some(t=>t.unitId===uid)).length||0;
const depends=(a,fid)=>a.links.filter(l=>l.figureIds.includes(fid));
function mismatch(x,l){
 if(l.layouts?.some(v=>!same(v,layout(x.spreads.find(s=>s.id===v.id)))))return '跨页排法或依据已变';
 for(const t of l.anchors){const why=reason(x,t);if(why)return why}
 if(l.figures.some(f=>{
  const current=x.figures.get(f.id);
  return !current||!same(f.rect,current.rect)||['pageId','revision','name','group','role'].some(k=>current[k]!==f[k])
 }))return '图框、分组或名称已变';
 if(l.state==='已确认'&&l.anchors.some(t=>!t.checked))return '非已核原文';
 return ''
}
function sync(b,a){
 if(!a?.links.length)return 0;
 const x=index(b,a);let changed=0;
 for(const l of [...a.links]){
  if(l.anchors.some(t=>!x.units.has(t.unitId))){withdraw(a,l,'原段已移除');changed++;continue}
  if(l.state==='需复核')continue;
  const why=mismatch(x,l);
  if(why){
   event(a,'转需复核',l,why);l.state='需复核';l.reason=why;if(l.claim)l.claim.state='需复核';changed++
  }
 }
 return changed
}
function withdraw(a,l,why='人工撤回'){
 need(a.links.includes(l),'没有可撤回的关联');
 event(a,'撤回关联',l,why);a.links.splice(a.links.indexOf(l),1)
}
function removeFigure(a,f){
 need(a.figures.includes(f),'图框不存在');
 for(const l of depends(a,f.id))withdraw(a,l,'图框已移除');
 for(const s of a.spreads||[])if(s.cuts.some(c=>c.figureIds.includes(f.id))){
  event(a,'改订合看',s,'移除局部图框');s.cuts=s.cuts.filter(c=>!c.figureIds.includes(f.id))
 }
 event(a,'移除图框',f);a.figures.splice(a.figures.indexOf(f),1)
}
function setFigure(b,a,pageId,frame,coords,name,group='',type='整幅',old=null){
 const p=a.pages.find(q=>q.pageId===pageId);
 need(p&&validFrame(frame)&&(!p.frame||same(p.frame,frame)),'原页显示尺寸不符，请核对原件');
 need(!old||a.figures.includes(old)&&old.pageId===pageId,'只能在原页重画');
 const f={id:old?.id||id(),pageId,rect:coords.slice(),name,group,role:type,revision:(old?.revision||0)+1};
 checkFigure(f);p.frame=frame.slice();
 event(a,old?'修改图框':'新增图框',old||f);
 if(old)a.figures[a.figures.indexOf(old)]=f;else a.figures.push(f);
 sync(b,a);return f
}
function link(b,a,{figureIds,anchors,relation,basis='',confirmed=false,claim=null},old=null){
 const x=index(b,a);
 need(!old||a.links.includes(old),'原关联已撤回');
 need(figureIds.length&&anchors.length,'至少选一幅图、一条原句');
 need(anchors.every(t=>!reason(x,t)),'引文已变化，请重新选句');
 need(!confirmed||anchors.every(t=>t.checked)&&basis.trim()&&relation!=='指向未明','需选已核原文，写明关联依据并明确指向。也可先存待核');
 const l={id:old?.id||id(),figureIds:figureIds.slice(),figures:figureIds.map(k=>structuredClone(x.figures.get(k))),
  anchors:anchors.map(t=>({...structuredClone(t),id:id()})),relation,basis,origin:'人工',state:confirmed?'已确认':'待核',reason:'',
  claim:claim?{...claim,id:old?.claim?.id||id()}:null};
 const joined=owners(a,l.figureIds);
 if(joined.length)l.layouts=joined.map(layout);
 checkLink(l,x);
 event(a,old?'改订关联':'新增关联',old||l);
 if(old)a.links[a.links.indexOf(old)]=l;else a.links.push(l);
 return l
}
const validFrame=f=>Array.isArray(f)&&f.length===2&&f.every(x=>integer(x)&&x>0&&x<=100000);
function checkFigure(f){
 need(f&&key(f.id)&&key(f.pageId)&&rect(f.rect)&&integer(f.revision)&&f.revision>0&&clean(f.name,120)&&
  clean(f.group,80)&&role.includes(f.role),'图框范围、名称或分组无效')
}
function checkLink(l,x){
 if(l?.layouts!==undefined){
  need(Array.isArray(l.layouts),'跨页引用格式错误');
  for(const v of l.layouts)checkLayout(v)
 }
 need(l&&key(l.id)&&Array.isArray(l.figureIds)&&l.figureIds.length>0&&l.figureIds.length<=100&&new Set(l.figureIds).size===l.figureIds.length&&
  Array.isArray(l.figures)&&l.figures.length===l.figureIds.length&&Array.isArray(l.anchors)&&l.anchors.length>0&&l.anchors.length<=100,
  '关联须有图和原句，每端最多 100 项，图框不能重复');
 need(relations.includes(l.relation)&&clean(l.basis,2000)&&l.origin==='人工'&&['待核','已确认','需复核'].includes(l.state)&&clean(l.reason,150)&&
  (l.state==='需复核')===!!l.reason&&(l.state!=='已确认'||l.basis.trim()&&l.relation!=='指向未明'),'关联类型、核验状态或依据不符');
 l.figures.forEach((f,i)=>{
  checkFigure(f);
  need(f.id===l.figureIds[i]&&(!x||x.figures.get(f.id)?.pageId===f.pageId),'关联指向未知图框')
 });
 const seen=new Set();
 for(const t of l.anchors){
  need(t&&key(t.id)&&key(t.pageId)&&/^u[a-f0-9]+$/.test(t.unitId)&&Object.hasOwn(layers,t.layer)&&typeof t.checked==='boolean'&&
   boxOK(t.unitBox)&&E.kinds.includes(t.kind)&&clean(t.parent)&&(!x||x.units.get(t.unitId)?.page.pageId===t.pageId),'关联指向未知原段或层次');
  range(t.source,t.start,t.end);
  const k=[t.unitId,t.layer,t.start,t.end].join('/');
  need(t.source.slice(t.start,t.end)===t.quote&&!seen.has(k),'原句与快照不符或选句重复');seen.add(k);
  need(l.state!=='已确认'||t.checked&&t.layer!=='zh','核验状态与引文不符')
 }
 const c=l.claim;
 if(c!==null)need(c&&key(c.id)&&['statement','evidence','scope','alternatives'].every(k=>clean(c[k],2000))&&c.statement.trim()&&
  stances.includes(c.stance)&&['待核','已确认','需复核'].includes(c.state)&&(l.state==='需复核')===(c.state==='需复核')&&
  (c.state!=='已确认'||l.state==='已确认'&&c.evidence.trim()),'请填写判断，确认判断还须确认关联并写明图中依据或不足')
}
// 跨页视图只记录排法。图框仍一律绑定未裁切的原页，图与图之间不生成像素。
const directions={rtl:'从右向左',ltr:'从左向右',ttb:'从上向下'};
const part=pageId=>({pageId,trim:[0,0,0,0],scale:1000,offset:0});
const layout=s=>({id:s.id,revision:s.revision,name:s.name,note:s.note,direction:s.direction,parts:structuredClone(s.parts)});
function checkLayout(s,min=2){
 need(s&&key(s.id)&&integer(s.revision)&&s.revision>0&&clean(s.name,120)&&s.name.trim()&&clean(s.note,1200)&&
  Object.hasOwn(directions,s.direction)&&Array.isArray(s.parts)&&s.parts.length>=min&&s.parts.length<=12,'合看需要 2 至 12 张不同原页、名称和有效方向');
 const used=new Set();
 for(const p of s.parts){
  need(p&&key(p.pageId)&&!used.has(p.pageId),'跨页成员重复或无效');used.add(p.pageId);
  const t=p.trim;
  need(Array.isArray(t)&&t.length===4&&t.every(n=>integer(n)&&n<=9500)&&t[0]+t[2]<=9500&&t[1]+t[3]<=9500,
   '每一边至少保留原页的 5%，请减小裁边');
  need(integer(p.scale)&&p.scale>=500&&p.scale<=2000&&Number.isInteger(p.offset)&&Math.abs(p.offset)<=1000,'跨页比例或错位超出范围')
 }
}
function compose(pages,s){
 checkLayout(s,1);
 const tall=s.direction==='ttb',by=new Map(pages.map(p=>[p.pageId,p.frame]));
 const order=s.direction==='rtl'?s.parts.slice().reverse():s.parts;
 let end=0,min=Infinity,max=-Infinity;
 const boxes=order.map(p=>{
  const frame=by.get(p.pageId);need(validFrame(frame),'跨页原图不存在或尚无尺寸');
  const [l,t,r,b]=p.trim.map(n=>n/10000),k=p.scale/frame[tall?0:1];
  const fw=frame[0]*k,fh=frame[1]*k,w=fw*(1-l-r),h=fh*(1-t-b);
  const x=tall?p.offset:end,y=tall?end:p.offset;
  end+=tall?h:w;min=Math.min(min,p.offset);max=Math.max(max,p.offset+(tall?w:h));
  return {pageId:p.pageId,x,y,w,h,l,t,fw,fh}
 });
 for(const q of boxes)if(tall)q.x-=min;else q.y-=min;
 return {width:tall?max-min:end,height:tall?end:max-min,tall,boxes}
}
// 两个坐标系可逆。前向映射只取仍在展示范围内的部分，反向映射向外取整。
function clip(q,r){
 const v=[Math.max(q.x,r[0]),Math.max(q.y,r[1]),Math.min(q.x+q.w,r[2]),Math.min(q.y+q.h,r[3])];
 return v[2]-v[0]>1e-7&&v[3]-v[1]>1e-7?v:null
}
function project(q,r){
 return clip(q,r.map((n,i)=>i%2?q.y+(n/M-q.t)*q.fh:q.x+(n/M-q.l)*q.fw))
}
function split(scene,r){
 need(Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[0]<r[2]&&r[1]<r[3],'请框出有面积的局部');
 const out=[];
 for(const q of scene.boxes){
  const v=clip(q,r);if(!v)continue;
  const coords=v.map((n,i)=>{
   const u=i%2?q.t+(n-q.y)/q.fh:q.l+(n-q.x)/q.fw;
   return Math.min(M,Math.max(0,i<2?Math.floor(u*M+1e-7):Math.ceil(u*M-1e-7)))
  });
  if(rect(coords))out.push({pageId:q.pageId,rect:coords})
 }
 need(out.length,'所选位置没有原图，空隙不会生成图框');return out
}
function owners(a,ids){
 const set=new Set(ids);
 return (a.spreads||[]).filter(s=>s.cuts.some(c=>c.figureIds.every(k=>set.has(k))))
}
function checkSpread(s,x,register){
 checkLayout(s);need(Array.isArray(s.cuts),'合看缺少局部记录');
 if(x){
  register(s.id);
  for(const p of s.parts)need(x.byId.get(p.pageId)?.page.frame,'合看缺少对应原页或参考尺寸')
 }
 for(const c of s.cuts){
  need(c&&key(c.id)&&clean(c.name,120)&&c.name.trim()&&Array.isArray(c.figureIds)&&c.figureIds.length>=2&&c.figureIds.length<=s.parts.length&&c.figureIds.every(key),'跨页局部记录不完整');
  if(x){
   register(c.id);const pages=c.figureIds.map(k=>x.figures.get(k)?.pageId);
   need(new Set(pages).size===pages.length&&pages.every(k=>s.parts.some(p=>p.pageId===k)),'跨页局部须分别指向组内不同原页，不能移走已有局部的页面')
  }
 }
}
function setSpread(b,a,draft,frames,areas=[]){
 const old=a.spreads?.find(s=>s.id===draft.id);
 const s=layout({...draft,id:old?.id||id(),revision:old?.revision||1});
 checkLayout(s);
 s.cuts=structuredClone(old?.cuts||[]);
 const changed=old&&!same(layout(old),layout(s));
 if(changed)s.revision++;
 const pages=a.pages.map(p=>{
  if(!s.parts.some(t=>t.pageId===p.pageId))return p;
  const frame=frames.get(p.pageId);
  need(validFrame(frame)&&(!p.frame||same(p.frame,frame)),'跨页参考尺寸与原件不符');
  return {...p,frame:frame.slice()}
 });
 const scene=compose(pages,s);
 const x=index(b,a);
 for(const c of s.cuts)for(const fid of c.figureIds){
  const f=x.figures.get(fid),q=scene.boxes.find(v=>v.pageId===f.pageId);
  need(q&&project(q,f.rect),'已有跨页局部的页面不能移除或完全裁掉。可另建组合')
 }
 const plan=areas.map(v=>{
  need(clean(v.name,120)&&v.name.trim(),'请填写局部名');
  const parts=split(scene,v.bounds);
  need(parts.length>=2,'跨页框必须覆盖至少两张原页，请越过页缝拖动');
  return {name:v.name,parts}
 });
 a.schema=2;a.spreads??=[];a.pages=pages;
 for(const v of plan){
  const fids=v.parts.map(t=>setFigure(b,a,t.pageId,frames.get(t.pageId),t.rect,v.name,'','局部').id);
  s.cuts.push({id:id(),name:v.name,figureIds:fids})
 }
 if(old)a.spreads[a.spreads.indexOf(old)]=s;else a.spreads.push(s);
 event(a,old?'改订合看':'新增合看',old||s);sync(b,a);return s
}
function removeSpread(a,s){
 need(a.spreads?.includes(s),'合看记录已移除');
 event(a,'移除合看',s);a.spreads.splice(a.spreads.indexOf(s),1);
 for(const l of a.links)if(l.layouts?.some(v=>v.id===s.id)){
  event(a,'转需复核',l,'合看已移除');l.layouts=l.layouts.filter(v=>v.id!==s.id);
  l.state='需复核';l.reason='合看已移除';if(l.claim)l.claim.state='需复核'
 }
}
function validate(b,a){
 const pr=a?.parentRevision;
 need(a&&(a.schema===1&&!Object.hasOwn(a,'spreads')||a.schema===2&&Array.isArray(a.spreads))&&key(a.projectId)&&integer(a.revision)&&
  (pr===null||pr&&key(pr.projectId)&&integer(pr.revision)&&pr.projectId!==a.projectId)&&
  ['pages','figures','links','history'].every(k=>Array.isArray(a[k]))&&a.pages.length===b.pages.length&&
  a.history.length===a.revision&&!Object.hasOwn(a,'groups'),'图文项目版本、历史或页数无效，组名只允许平级');
 const ids=new Set([a.projectId]);
 const register=k=>{need(key(k)&&!ids.has(k),'图文编号重复或无效');ids.add(k)};
 for(const p of a.pages){
  need(p&&integer(p.fileIndex)&&integer(p.physicalPage)&&(p.frame===null||validFrame(p.frame)),'图文页或尺寸无效');register(p.pageId)
 }
 const x=index(b,a);
 for(const f of a.figures){checkFigure(f);register(f.id);need(x.byId.get(f.pageId)?.page.frame,'图框缺少原页或参考尺寸')}
 const cuts=new Set();
 for(const s of a.spreads||[]){
  checkSpread(s,x,register);
  const scene=compose(s.parts.map(p=>x.byId.get(p.pageId).page),s);
  for(const c of s.cuts)for(const k of c.figureIds){
   need(!cuts.has(k),'跨页局部重复使用同一图框');cuts.add(k);
   const f=x.figures.get(k);
   need(project(scene.boxes.find(q=>q.pageId===f.pageId),f.rect),'跨页局部被完全裁掉，请还原裁边后再调整')
  }
 }
 for(const l of a.links){
  checkLink(l,x);register(l.id);for(const t of l.anchors)register(t.id);if(l.claim)register(l.claim.id)
  const expected=owners(a,l.figureIds),actual=l.layouts||[];
  need(expected.length===actual.length&&expected.every(s=>actual.some(t=>t.id===s.id)),'关联缺少对应跨页组合，或指向其他组合')
 }
 for(const [i,h] of a.history.entries()){
  need(h&&h.previousRevision===i&&clean(h.time,40)&&Number.isFinite(Date.parse(h.time))&&clean(h.reason,150)&&
   ['撤回关联','转需复核','改订关联','新增关联','新增图框','修改图框','移除图框','另存参校副本','改订合看','新增合看','移除合看'].includes(h.action),'变更记录无效');register(h.changeId);
  if(h.action.endsWith('合看')){need(a.schema===2,'跨页记录版本错误');checkSpread(h.before);continue}
  if(h.action==='另存参校副本')need(h.before===null,'副本记录无效');
  else if(h.action.endsWith('图框'))checkFigure(h.before);
  else checkLink(h.before,null)
 }
 // 先拒绝结构损坏，再处理仍可溯源的过期快照。绝不按同名字句替换外键。
 return sync(b,a)
}
const title=f=>f.name||'无题图';
function search(b,a,query='',scope='已确认'){
 sync(b,a);
 const q=E.norm(query).toLowerCase(),hit=words=>words.some(w=>E.norm(w).toLowerCase().includes(q));
 if(scope==='未关联图')return a.figures.filter(f=>!depends(a,f.id).length&&hit([title(f),f.role,f.group]));
 return a.links.filter(l=>{
  if(scope!=='全部'&&scope!==l.state)return false;
  const words=[l.relation,...(l.layouts||[]).map(s=>s.name),...l.figures.flatMap(f=>[title(f),f.group,f.role]),...l.anchors.map(t=>t.quote)];
  if(scope!=='已确认')words.push(l.basis,l.reason,l.claim?.statement||'',l.claim?.evidence||'',l.claim?.stance||'');
  return hit(words)
 })
}
function cite(b,a,l){
 validate(b,a);need(a.links.includes(l)&&l.state==='已确认','只能导出当前已确认关联');
 const x=index(b,a),loc=pid=>{
  const {p,i,page}=x.byId.get(pid);
  return [b.files[p.file].name,'原件第 '+p.n+' 张','工作区第 '+(i+1)+' 张','印页 '+(p.label||'未标'),'出现次序 '+page.occurrence,'页 ID '+pid,'SHA-256 '+page.sha256].join('　')
 };
 const lines=[b.title+'　'+(b.edition||'版本未标'),'图文项目 '+a.projectId+'　修订 '+a.revision,'关联 '+l.id+'　'+l.relation+' · 人工已确认'];
 for(const f of l.figures)lines.push('','图　'+title(f)+'　'+f.role+'　'+f.group,loc(f.pageId),'图框 '+f.id+'　整页百万分比 [左,上,右,下)　'+f.rect.join(' '));
 for(const t of l.anchors)lines.push('','原句 · '+layers[t.layer]+' · 已核　'+t.quote,loc(t.pageId),
  '段 '+t.unitId+'　UTF-16 ['+t.start+', '+t.end+')　段框比例 [左,上,宽,高]　'+t.unitBox.join(' '));
 lines.push('','人工关联依据　'+l.basis);
 for(const s of l.layouts||[]){
  lines.push('','人工合看　'+s.name+'　'+s.id+'　修订 '+s.revision+'　'+directions[s.direction],
   '仅供对照，拼接顺序与缺失部分须核原件。排法依据　'+(s.note||'未记'));
  for(const [i,p] of s.parts.entries())lines.push((i+1)+'　'+loc(p.pageId)+'　裁边 [左 上 右 下] 万分比 '+p.trim.join(' ')+'　比例与横向或纵向错位（千分比） '+p.scale+' '+p.offset)
 }
 const c=l.claim;
 if(c?.state==='已确认')lines.push('研究者判断 · '+c.stance+'　'+c.statement,'可见依据或不足　'+c.evidence,'范围与归属　'+(c.scope||'未记'),'其他解释　'+(c.alternatives||'未记'));
 else if(c)lines.push('另有待核判断，已略去。');
 return lines.join('\n')
}
g.Illustration={create,fork,index,ready,anchor,reason,sync,validate,affected,depends,withdraw,removeFigure,setFigure,link,search,cite,title,relations,stances,layers,role,M};
Object.assign(g.Illustration,{part,compose,split,project,clip,owners,layout,directions,setSpread,removeSpread});
})(globalThis);

'use strict';
// Shared by the catalogue builder and the offline reader. No executable content in a plate.
const Plates=(()=>{
 const must=(b,s='图版结构不符合要求。')=>{if(!b)throw Error(s)};
 const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 const seal=x=>hash(new TextEncoder().encode(JSON.stringify(x)));
 const text=(s,m=1000)=>typeof s==='string'&&s.trim()&&s.length<=m&&!/[\u0000-\u0008\u202a-\u202e\u2066-\u2069]/.test(s);
 const id=s=>text(s,88)&&/^[A-Za-z0-9_-]+$/.test(s);
 const list=(a,n)=>Array.isArray(a)&&a.length&&a.length<=n;
 const point=(a,n=2)=>Array.isArray(a)&&a.length===n&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<2e4);
 function assertMeta(d){
  must(d?.schema===1&&id(d.campaign)&&id(d.issue)&&text(d.name,120)&&text(d.title,80)&&text(d.subtitle)&&text(d.note)&&text(d.date)&&text(d.described));
  must(list(d.sourceIds,24)&&d.sourceIds.every(id)&&new Set(d.sourceIds).size===d.sourceIds.length);
  must(point(d.size)&&d.size.every(x=>Number.isInteger(x)&&x>=48&&x<=8192)&&d.size[0]*d.size[1]<=24e6,'图片尺寸不在支持范围内。');
  const [w,h]=d.size;
  const rect=r=>point(r,4)&&r[0]>=0&&r[1]>=0&&r[2]>0&&r[3]>0&&r[0]+r[2]<=w+1&&r[1]+r[3]<=h+1;
  must(rect(d.bounds)&&(!d.dateBox||rect(d.dateBox))&&list(d.features,60));
  const ids=new Set(['base']);
  for(const f of d.features){
   must(id(f.id)&&!ids.has(f.id)&&text(f.title,64)&&text(f.tag,40)&&text(f.shown,1500)&&text(f.limit,1500)&&text(f.loc,800)&&text(f.anchor,120));
   must(rect(f.box)&&point(f.at)&&f.at[0]>=0&&f.at[0]<=w&&f.at[1]>=0&&f.at[1]<=h&&point(f.offset));
   ids.add(f.id)
  }
  if(d.condition){const r=d.condition;must(list(r.members,16)&&r.members.every(x=>ids.has(x)&&x!=='base')&&r.members.length===new Set(r.members).size&&text(r.term,90)&&text(r.noun,32)&&text(r.caveat))}
  return ids
 }
 function ensureGeometry(d,ids){
  must(Array.isArray(d.areas)&&Array.isArray(d.paths)&&d.areas.length+d.paths.length<=70,'图形组数超限或不存在。');
  const [w,h]=d.size,done=new Set(['base']),links=[];let total=0;
  const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const intersect=(a,b,c,d)=> Math.max(a[0],b[0])>=Math.min(c[0],d[0])&&Math.max(c[0],d[0])>=Math.min(a[0],b[0])&&Math.max(a[1],b[1])>=Math.min(c[1],d[1])&&Math.max(c[1],d[1])>=Math.min(a[1],b[1])&&orient(a,b,c)*orient(a,b,d)<=0&&orient(c,d,a)*orient(c,d,b)<=0;
  for(const g of [...d.areas,...d.paths]){
   must(ids.has(g.id)&&!done.has(g.id),'图面标记与几何对象没有一一对应。');done.add(g.id);
   const closed=d.areas.includes(g);if(g.kind==='link')links.push(g.id);
   must(closed?['land','water'].includes(g.kind):['line','link','symbol'].includes(g.kind)&&list(g.paths,250));
   for(const path of closed?[g.points]:g.paths){
    must(list(path,1500)&&path.length>=(closed?3:2)&&path.every(p=>point(p)&&p[0]>=0&&p[0]<=w&&p[1]>=0&&p[1]<=h),'点数不足、坐标越界或单线超过 1500 个点。');
    total+=path.length;must(total<=10000,'图面过于复杂，请按页分存。');
    must(new Set(path.map(p=>p.join('/'))).size===path.length,'同一线段上有重复点。');
    if(closed){
     const n=path.length;
     must(Math.abs(path.reduce((z,p,j)=>z+orient([0,0],p,path[(j+1)%n]),0))>1,'轮廓面积为零，请重画。');
     for(let i=0;i<n;i++)for(let j=i+2;j<n&&(i>0||j!==n-1);j++){
      must(!intersect(path[i],path[i+1],path[j],path[(j+1)%n]),'轮廓存在自交，请移除并重画。')
     }
    }
   }
  }
  must(ids.size===done.size,'有标记尚未摹线。');
  must((!links.length&&!d.condition)||(links.length===d.condition?.members.length&&links.every(k=>d.condition.members.includes(k))),'IF 只适用于已声明的连接。')
 }
 async function drawing(p){
  must(p?.format==='drawing-1'&&/^[a-f0-9]{64}$/.test(p.binding),'制图请求缺少来源绑定。');
  const d=p.d;ensureGeometry(d,assertMeta(d));
  const o=dimensions(p.pic);must(o.x===d.size[0]&&o.y===d.size[1]&&await hash(o.a)===d.imageHash,'原图与图面指纹不符。')
 }
 function meshOK(d,m,ids){
  if(!m){must(!d.condition,'没有图形依据，不能使用连接假设。');return}
  ensureGeometry(d,ids);must(m.hash===d.imageHash&&list(m.parts,180)&&text(m.version,40));
  const hit=new Set();let count=0;
  for(const g of m.parts){
   must(ids.has(g.id)&&text(g.title,120)&&list(g.v,180000)&&g.v.length%3===0&&g.v.every(Number.isFinite)&&g.v.every(x=>Math.abs(x)<20000));
   must(Array.isArray(g.i)&&g.i.length===2&&g.i.every(a=>Array.isArray(a)&&a.length%3===0&&a.every(j=>Number.isInteger(j)&&j>=0&&j<g.v.length/3)));
   count+=g.i[0].length+g.i[1].length;
   must(count<=750000&&Array.isArray(g.roles)&&g.roles.length===2&&g.roles.every(k=>['edge','back','sheet','water','shore','land','cut','rim','road','bridge','top','rimtop'].includes(k)));
   hit.add(g.id)
  }
  must(ids.size===hit.size&&count>0,'有对象没有网格。')
 }
 function dimensions(src){
  must(typeof src==='string'&&src.length<=16*1024*1024&&/^data:image\/(png|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(src),'请选择 12 MiB 内的 PNG 或 JPEG。');
  const raw=atob(src.slice(src.indexOf(',')+1)),a=Uint8Array.from(raw,c=>c.charCodeAt(0)),v=new DataView(a.buffer);
  let x=0,y=0;
  if(a.length>24&&v.getUint32(0)===0x89504e47&&src.startsWith('data:image/png;')){x=v.getUint32(16);y=v.getUint32(20)}
  else if(a.length>12&&v.getUint16(0)===0xffd8&&src.startsWith('data:image/jpeg;')){
   let o=2;while(o+10<a.length&&a[o]===255){const code=a[o+1];if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(code)){x=v.getUint16(o+7);y=v.getUint16(o+5);break}
    if(code===218)break;const len=v.getUint16(o+2);if(len<2)break;o+=len+2}
  }
  must(x>=48&&y>=48&&x<=8192&&y<=8192&&x*y<=24e6,'不支持的图片或分辨率过高，建议边长 48 至 8192 像素、总计 2400 万像素内的 PNG。');
  return {a,x,y}
 }
 function basis(c,d){
  must(c.id===d.campaign&&c.name===d.name,'这份图版与战役不匹配。');
  const q=c.issues.find(q=>q.id===d.issue);must(q,'图版所引问题已移除。');
  const linked=d.sourceIds.map(sid=>{
   const s=c.sources.find(x=>x.id===sid),r=q.links.find(x=>x.sid===sid);
   must(s&&r&&s.review!=='待核','关联原文已移除、解除关联或改为待核。');
   return [s.id,s.title,s.edition,s.type,s.url,s.loc,s.raw,s.quote,s.review,s.scope,s.family,s.origin,s.prior,r.role,r.note]
  });
  return [c.id,c.name,c.period,q.id,q.title,linked]
 }
 async function checked(d,pic,mesh){
  const ids=assertMeta(d);meshOK(d,mesh,ids);
  const x=dimensions(pic);must(x.x===d.size[0]&&x.y===d.size[1]&&await hash(x.a)===d.imageHash,'原图尺寸或指纹不符。')
 }
 async function create(c,d,pic,mesh=null){
  await checked(d,pic,mesh);
  const body={format:'plate-1',d,pic,mesh,binding:await seal(basis(c,d))};
  return {...body,sha256:await seal(body)}
 }
 const cache=new WeakSet();
 async function verify(c,p){
  must(p?.format==='plate-1','文件不是可用的图版。');
  if(!cache.has(p)){
   const {sha256,...body}=p;
   must(sha256===await seal(body),'图版校验不符。');
   await checked(p.d,p.pic,p.mesh);cache.add(p)
  }
  must(p.binding===await seal(basis(c,p.d)),'版本、材料或说明有改动，请重核后再配图。');return p
 }
 return {must,create,verify,seal,hash,dimensions,basis,drawing,inspect:checked}
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Plates;

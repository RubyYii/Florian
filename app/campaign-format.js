// No imported HTML, scripts, remote images or file paths. The same validation runs on project restore.
window.CampaignFormat=(()=>{
 const check=(test,msg)=>{if(!test)throw Error('战役讲解 · '+msg)};
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const list=(x,min,max)=>Array.isArray(x)&&x.length>=min&&x.length<=max;
 const str=(x,max=160)=>typeof x==='string'&&x.length<=max&&!!x.trim()&&!/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(x);
 const link=u=>{try{const t=new URL(u);return str(u,1800)&&t.protocol==='https:'&&!t.username&&!t.password}catch{return false}};
 function picture(uri){
  check(typeof uri==='string'&&uri.length<1880000&&/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(uri),'请选择 1.3 MiB 以内的 PNG');
  const bytes=atob(uri.split(',')[1]);
  check(bytes.length<=1.3*1024*1024,'图片大于 1.3 MiB');
  const num=i=>bytes.charCodeAt(i)*16777216+bytes.charCodeAt(i+1)*65536+bytes.charCodeAt(i+2)*256+bytes.charCodeAt(i+3);
  const width=num(16),height=num(20);
  check(bytes.slice(12,16)==='IHDR'&&bytes.slice(-8,-4)==='IEND'&&width>=100&&height>=100&&width<=5000&&height<=5000&&width*height<=16000000,'底图需要完整的 PNG，宽高各 100 至 5000 像素，总计不超过 1600 万像素');
  return {width,height}
 }
 async function decode(d){
  if(d?.map?.kind!=='image')return;
  const photo=new Image();photo.src=d.map.picture;
  try{await photo.decode()}catch{throw Error('战役底图无法读取。')}
  check(photo.naturalWidth===d.map.width&&photo.naturalHeight===d.map.height,'图片与图上尺寸不符')
 }
 const subset=(x,o)=>list(x,1,16)&&x.every(k=>str(k,24)&&Object.hasOwn(o,k))&&new Set(x).size===x.length;
 function validate(d){
  check(obj(d)&&d.schema==='campaign-1'&&str(d.title,36)&&str(d.period,68),'标题、年代或格式不对');
  check(list(d.sides,2,2)&&d.sides.every(v=>str(v,14))&&d.sides[0]!==d.sides[1],'请写明双方名称');
  check(obj(d.map)&&['chishui','diagram','image'].includes(d.map.kind)&&str(d.map.credit,230),'底图说明不完整');
  const {width:w,height:h,kind}=d.map;
  if(kind==='image'){
   const photo=picture(d.map.picture);
   check(photo.width===w&&photo.height===h,'图片尺寸或坐标范围错误')
  }
  check([w,h].every(v=>Number.isInteger(v)&&v>=100&&v<=16000)&&(kind!=='chishui'||w===3584&&h===2560),'底图尺寸不匹配');
  const points=p=>p.every((n,i)=>Number.isFinite(n)&&n>=0&&n<=(i%2?h:w));
  const frame=p=>list(p,4,4)&&points(p)&&p[2]-p[0]>=20&&p[3]-p[1]>=20;
  check(obj(d.places)&&Object.keys(d.places).length<=500,'地点表不对');
  for(const [k,p] of Object.entries(d.places)){
   check(str(k,14)&&list(p,3,4)&&points(p.slice(0,2))&&str(p[2],500)&&(p.length===3||Number.isSafeInteger(p[3])&&p[3]>0),'地点说明或位置无效，请检查 '+k.slice(0,20))
  }
  check(obj(d.sources)&&Object.keys(d.sources).length<=300,'出处表不对');
  for(const [k,s] of Object.entries(d.sources))check(str(k,24)&&list(s,2,2)&&str(s[0],210)&&(s[1]===''||link(s[1])),'出处请用 HTTPS 或留空');
  const arrow=a=>obj(a)&&[0,1].includes(a.side)&&['move','prior','plan'].includes(a.kind)&&(a.label===''||str(a.label,14))&&list(a.points,4,60)&&a.points.length%2===0&&points(a.points);
  check(list(d.steps,1,100),'需要 1 至 100 幕');
  d.steps.forEach((s,i)=>{
   const t='第 '+(i+1)+' 幕的';
   check(s?.chapterNote===undefined||str(s.chapterNote,16),t+'章节副题无效');
   check(obj(s)&&str(s.chapter,14)&&str(s.label,20)&&str(s.date,50)&&str(s.question,90)&&str(s.turn,280)&&str(s.detail,1600),t+'讲解不完整');
   check(list(s.accounts,2,2)&&s.accounts.every(a=>list(a,2,2)&&str(a[0],50)&&str(a[1],280))&&[0,1,undefined].includes(s.first),t+'双方叙述不完整');
   check(frame(s.view)&&subset(s.places,d.places)&&s.places.includes(s.focus),t+'视野或地名引用无效');
   check(list(s.arrows,0,20)&&s.arrows.every(arrow),t+'箭头无效');
   check(list(s.refs,1,12)&&s.refs.every(a=>list(a,2,2)&&str(a[0],24)&&Object.hasOwn(d.sources,a[0])&&str(a[1],100)),t+'出处或查找词无效');
   for(const k of ['cross','scene'])check(s[k]===undefined||kind==='chishui'&&Number.isInteger(s[k])&&s[k]>=1&&s[k]<=(k==='cross'?4:8),t+'局部编号无效')
  });
  const c=d.comparison;
  if(c!==undefined){
   check(obj(c)&&str(c.label,20)&&frame(c.view)&&subset(c.places,d.places)&&list(c.steps,2,2)&&c.steps[0]!==c.steps[1]&&c.steps.every(n=>Number.isInteger(n)&&d.steps[n]&&c.places.includes(d.steps[n].focus))&&list(c.captions,2,2)&&c.captions.every(t=>str(t,32))&&list(c.notes,2,2)&&c.notes.every(t=>str(t,240))&&list(c.arrows,2,2)&&c.arrows.every(arrow),'对照视图或关联幕无效')
  }
  return d
 }
 // A minimal example is also the starter file exported by the reader.
 const sample={schema:'campaign-1',title:'云川会合（虚构练习）',period:'自编示例',sides:['云川队','柳城队'],
  map:{kind:'diagram',width:1000,height:600,credit:'自编关系图 · 无地理含义'},
  places:{渡口:[510,290,'约定的会面地点。'],云川:[180,440,'云川队的起点。'],柳城:[810,148,'柳城队的起点。']},
  sources:{note:['自编故事 · 第一段','']},
  steps:[{chapter:'约定',label:'相约渡口',date:'第一天',question:'双方约在哪里见面？',
   accounts:[['去渡口等候','云川队已经到达渡口。'],['到渡口会合','柳城队只送来消息，尚未见到人。']],
   turn:'约好会合与已经到齐，是两件事。',view:[0,0,1000,600],places:['渡口','云川','柳城'],focus:'渡口',
   arrows:[{side:0,kind:'move',label:'已到',points:[180,440,510,290]},{side:1,kind:'plan',label:'约定',points:[810,148,510,290]}],
   detail:'本例纯属虚构。换例时先改标题、双方、地点和出处，再按顺序填写各幕。',refs:[['note','第一段']]}]};
 return {validate,sample,picture,decode}
})();

// A separate, dated reading of the two parties. Each pin is a modern name anchor.
// No station, perimeter, route, physical fort location or number of soldiers is encoded.
window.RiverSides=(()=>{
 const $=rootEl;
 const atlas={
  复兴:[1810858,105.73833,28.51806,'今复兴镇，取作复兴场一带的地名参照。'],
  天台:[1552123,105.74667,28.57833,'据遗址介绍，黄陂洞在天台镇星光村。圆点仅指天台镇，不能定位战斗地段。'],
  叙永:[1787828,105.43452,28.16992,'今叙永县城，未分绘旧城垣和红岩嘴。'],
  马岭:[1801346,105.3683,28.37566,'今马岭镇。4 日川军从马岭方向来援，报道记交战在叙永城西郊漏风桠一带。未标军位。'],
  两河:[1804061,105.37782,28.09272,'今两河镇。人民网记红二师向两河方向撤出，另文记主力向大坝。两河不作到达地。'],
  桐梓:[1792516,106.822,28.1368,'今桐梓县城记录，勿与娄山关关口混同。'],
  古蔺:[1809408,105.81038,28.04223,'今古蔺县城，不据地名推定部队抵达。'],
  鲁班:[8696466,106.302,27.7187,'用 GeoNames 鲁班镇行政区代表点参照仁怀城南。旧场址与工事均未定位。'],
  枫香:[1811197,106.52917,27.61333,'今枫香的异名含 Fengxiangba，仅对照枫香坝地名。'],
  龙山:[1802444,105.93617,27.97282,'镇龙山据纪念馆对应古蔺县龙山镇，不标围攻范围。'],
  赤水:[1814965,105.70667,28.57222,'贵州赤水城区参照，文献所指地区可能更广。']
 };
 const refs={
  song:['宋任穷《忆长征中的红军干部团》','https://www.sdcs1935.com/html/yanjiu/sdcsqlj/201701/c6617ec5e144c09e.shtml','枫村坝'],
  town:['四渡赤水纪念馆《土城之战》','https://www.sdcs1935.com/html/yanjiu/sdcs/202103/3cb9794cda3e6263.shtml','旺龙场'],
  hollow:['四渡赤水纪念馆《黄陂洞战斗遗址》','https://www.sdcs1935.com/html/yanjiu/sdcsyz/202011/05703a163b2ba64f.shtml','天台镇星光村'],
  city:['四渡赤水纪念馆《叙永战斗遗址》','https://www.sdcs1935.com/html/yanjiu/sdcsyz/202009/b79f815fcc528396.shtml','叙永东城'],
  south:['人民网党史频道《1935年红军四渡赤水转战川南》','http://dangshi.people.com.cn/n/2015/0212/c85037-26555356.html','向叙永合围'],
  county:['《红军长征过叙永：叙永攻城战》· 澎湃号政务','https://www.thepaper.cn/newsDetail_forward_12078431','主力撤出阵地'],
  essay:['《四渡赤水出奇兵》· 中国网信网','https://www.cac.gov.cn/2016-08/22/c_1119430867.htm','二渡赤水'],
  second:['四渡赤水纪念馆《二渡赤水巧用兵》','https://www.sdcs1935.com/html/yanjiu/sdcs/202007/e3dd4b9a835af3c7.shtml','2月23日'],
  fort:['四渡赤水纪念馆《鲁班场战斗遗址》','https://www.sdcs1935.com/html/yanjiu/sdcsyz/202011/24ab98652d174792.shtml','周浑元纵队'],
  review:['《毛泽东在四渡赤水战役指挥中的关键作用》· 福建省交通运输厅转载','https://jtyst.fj.gov.cn/ztzl/dsxxjyzl/202211/t20221124_6061358.htm','鲁班场'],
  hill:['四渡赤水纪念馆《镇龙山战斗遗址》','https://www.sdcs1935.com/html/yanjiu/sdcsyz/202009/6c18326412ed054c.shtml','魏楷部'],
  plan:['四渡赤水纪念馆《无线电技术助力中央红军长征》','https://www.sdcs1935.com/html/yanjiu/sdcs/202105/060373aa5694ca96.shtml','3月19日'],
  open:['四渡赤水纪念馆《四渡赤水 用兵如神》','https://www.sdcs1935.com/html/yanjiu/sdcs/202102/592d396277a42669.shtml','尚未形成']
 };
 // Rows represent sources, not independent confirmations. Plan badges never denote arrival.
 const pin=(place,name,red,blue,tag='',kind='record',note='')=>({place,name,red,blue,tag,kind,note});
 const report=(ref,place,text,find)=>({ref,place,text,find:find||refs[ref][2]});
 const scenes=[
  {date:'1月26–28日',short:'黄陂洞与青杠坡',title:'红一师受围，青杠坡另有工事',status:'三面受围 · 两处战事',hint:'川军三面包围 · 青杠坡工事',min:35,
   note:'赤水城附近，红一师在黄陂洞遭川军三面包围。宋任穷回忆中的川军工事在土城以东的另一处战场。',pins:[
    pin('天台','天台镇 · 黄陂洞','红一军团红一师','川军 · 章安平旅等','三面受围','siege'),
    pin('土城','土城以东 · 青杠坡','红三、五军团等','川军 · 郭勋祺、潘佐部','工事','fort','锚点是土城。青杠坡在土城以东，图标不落到具体山头。'),
    pin('复兴','复兴场一带','红一军团红二师','川军 · 达旅')],
   records:[report('town','黄皮洞、复兴场','该文写作“黄皮洞”，记红一师与章安平旅遭遇，受三面包围。红二师则在复兴场一带与川军达旅交战。','三面包围'),
    report('hollow','天台镇星光村、黄陂洞','遗址介绍写作“黄陂洞”，记 26 日红一师与章安平旅交战，川军另有增援。地点只标到镇。'),
    report('song','枫村坝、青杠坡','宋任穷回忆，28 日红三、五军团先参战，干部团随后增援。对方为郭勋祺、潘佐所部，文中提及川军依托工事。')]},
  {date:'2月2–5日',short:'叙永',title:'围城与外围合围',status:'红军围城',hint:'叙永守军 · 城垣与石碉',min:17,
   note:'2 日红军围城。3 日晚另记国民党军正向叙永合围，未见闭合边界。虚框是 4 日的两个方向，不能当作当日军位。',pins:[
    pin('叙永','叙永城 · 红军围城','红一军团红二师','川军与民团','城垣、石碉','fort'),
    pin('马岭','马岭方向 · 4日','','川军来援','','intent'),
    pin('两河','两河方向 · 4日','红二师撤出','','','intent')],
   records:[report('city','叙永东城、红岩嘴','馆文记 2 日拂晓红二师包围东城，午后隔开东西两城，夜间夺取红岩嘴石碉，未攻下东城。'),
    report('south','叙永东西两城及外围','另一记述称 2 日上午已围东西两城。3 日晚军委考虑各路敌军正向叙永合围。两文时间和范围分别保留。'),
    report('south','马岭、两河方向与漏风桠','4 日红二师向两河方向撤出，一团往大坝方向。叙永城西郊漏风桠一带有后卫部队与马岭方向来援川军交战的记载。','马岭方向'),
    report('county','东西两城守军与大坝方向','另文记东城由刘连等、西城由龚营附部等及民团守卫。4 日红二师主力向大坝方向撤出，5 日全部撤离。各文所指部队不尽相同。')]},
  {date:'2月18–21日及渡后',short:'东渡与增援',title:'二渡后黔军增援',status:'先后发生',hint:'渡后 · 黔军增援桐梓方向',min:48,
   note:'红色表示渡河地点，蓝色虚框表示随后增援的方向。两份材料把东渡截止日分别记作 21 日和 20 日。',pins:[
    pin('太平','太平渡','中央红军 · 东渡',''),pin('二郎','二郎滩','中央红军 · 东渡',''),
    pin('桐梓','桐梓方向','','黔军 · 渡后增援','未核抵达','intent')],
   records:[report('essay','太平渡、二郎滩、桐梓方向','网信网所载战史将东渡记到 21 日，黔军随后从遵义及附近向桐梓、娄山关增援。文中另述围歼意图。','向娄山关、桐梓增援'),
    report('second','太平渡、二郎滩','馆文将东渡时段写作 18 至 20 日。这里未把不同的截止日统一。','2月18日至20日')]},
  {date:'2月23–24日',short:'古蔺与桐梓',title:'追击命令与桐梓易手',status:'命令与行动',hint:'川军受命 · 黔军退守',min:49,
   note:'古蔺是命令中提到的出发地。桐梓的交战另有记载。不能把两处连成川军的实走路线。',pins:[
    pin('古蔺','古蔺 · 23日','','川军 · 郭勋祺部','受命追击','intent'),
    pin('桐梓','桐梓 · 24日','红一军团','黔军 · 退守')],
   records:[report('second','古蔺、土城方向、桐梓','馆文记 23 日郭勋祺部奉命从古蔺向土城方向追击。24 日另记红一军团攻占桐梓，黔军离城。'),
    report('essay','桐梓','另一战史也把红一军团先头部队占领桐梓记在 24 日，记守方退往娄山关。','攻占桐梓')]},
  {date:'3月15日',short:'鲁班场',title:'鲁班场的工事与援军',status:'工事有记载',hint:'周浑元部 · 鲁班场工事',min:30,
   note:'据守鲁班场和增援枫香坝分开显示。白家坳、营盘寺等是馆文列出的战场地名，没有逐座工事位置。',pins:[
    pin('鲁班','鲁班场一带','红一、三、五军团','中央军 · 周浑元部','碉堡工事','fort'),
    pin('枫香','枫香坝一带','','第一纵队 · 增援')],
   records:[report('fort','仁怀城南鲁班场','纪念馆记述红一、三、五军团与据守鲁班场的周浑元纵队交战，并明确提到碉堡工事。'),
    report('essay','鲁班场、枫香坝','该文将守方称为第二纵队，并记增援的第一纵队已到枫香坝一带。','枫香坝'),
    report('review','鲁班场外围','文章另述川军与吴奇伟部企图夹击。这里不把夹击意图画成已完成的包围。','夹击')]},
  {date:'3月16–17日',short:'茅台西渡',title:'茅台渡河与鲁班场',status:'两处地点',hint:'鲁班场 · 周浑元部',min:27,
   note:'红军在茅台一带渡河。文献把周浑元部和工事记在鲁班场，未给出茅台渡口的守军位置。',pins:[
    pin('茅台','茅台一带','中央红军 · 西渡',''),
    pin('鲁班','鲁班场一带','','中央军 · 周浑元部','碉堡工事','fort')],
   records:[report('review','茅台、鲁班场','该文记红军于 16、17 日从茅台一带西渡，并称三渡时周浑元部仍在鲁班场工事内。此处保留为该文说法。'),
    report('fort','鲁班场','遗址介绍支持 15 日交战和工事的记载，不能单凭该文推定此后各部逐日位置。')]},
  {date:'3月19日',short:'镇龙山',title:'镇龙山谁包围了谁',status:'红军包围',hint:'镇龙山 · 川军魏楷部',min:26,
   note:'包围镇龙山的是红军，守方是川军。古蔺城防与镇龙山守军分开读。馆文记述了先后变化，未给出闭合边界。',pins:[
    pin('龙山','镇龙山 · 红军包围','红军一部','川军 · 魏楷部顾团','围攻','siege'),
    pin('古蔺','古蔺县城','','川军 · 魏楷部城防')],
   records:[report('hill','镇龙山、古蔺','馆文记红军一部于 19 日分路包围镇龙山，川军魏楷部顾团撤走。该文又提到魏楷部负责古蔺城防。'),
    report('essay','镇龙山、古蔺方向','另一叙述记三渡后红军攻占镇龙山，另把向古蔺方向的行动记在 20 日。两处记载的行动范围未强行合并。','镇龙山')]},
  {date:'3月19–22日',short:'拟合围',title:'计划截击，包围未成',status:'未形成合围',hint:'赤水、叙永、古蔺 · 拟截击',min:58,
   note:'蓝色虚线是 19 日所述计划涉及的地名。红色是 21 日晚至 22 日的渡河记录。不同日期不能拼成同一时刻的封锁线。',pins:[
    ...['赤水','叙永','古蔺'].map(k=>pin(k,k+'一带','','国民党军','拟截击','intent')),
    pin('太平','太平渡','中央红军 · 东渡',''),pin('二郎','二郎滩','中央红军 · 东渡','')],
   records:[report('plan','赤水、叙永、古蔺','馆文记 19 日获悉国民党方面拟在三地一带截击。地名指计划涉及的地区，未证实各部抵达。'),
    report('open','太平渡、二郎滩、九溪口','纪念馆另一篇文章称 21 日晚合围尚未完成，记有太平渡、二郎滩和九溪口等处。'),
    report('essay','二郎滩、太平渡等','本图按这篇叙述取两处东渡地名，时间为 21 日晚至 22 日。','21日晚至22日')]}
 ];
 function cards(i){
  const s=scenes[i];
  return s.records.map(r=>({kind:'整理摘要',source:refs[r.ref][0],url:refs[r.ref][1],stage:CrossingRecords.stages[i>>1].name+' · 双方态势 · '+s.short,date:'1935年'+s.date,place:r.place,
   text:r.text+'　查找「'+r.find+'」',weather:'',land:'',size:''}))
 }
 function match(row){
  return scenes.findIndex((_,i)=>cards(i).some(c=>Object.keys(c).every(k=>row[k]===c[k])))
 }
 function anchor(k){
  const a=atlas[k]||window.ChishuiGrid?.loc[k];
  if(!a)throw Error('未找到地名参照');
  return a.slice(0,3)
 }
 // Pictograms are screen-space unit labels. Their count, offset and size carry no physical meaning.
 function draw(ctx,X,Y,project,active,choice,slot){
  const s=scenes[active],small=X<560,tiny=Y<285;
  const pts=s.pins.map((p,i)=>{
   const [,lon,lat]=anchor(p.place),[x,y]=project(lon,lat);
   return {...p,x,y,i}
  });
  const dims=[],points=pts.filter(p=>p.x>=3&&p.x<=X-3&&p.y>=4&&p.y<=Y-4);
  ctx.save();ctx.fillStyle='#09263320';ctx.fillRect(0,0,X,Y);
  const blue='#174978',red='#992f21',gold='#ffda91',paper='#fff9e9',ink='#163632';
  const rounded=(x,y,w,h,r,c,stroke='',size=1)=>{
   ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=c;ctx.fill();
   if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=size;ctx.stroke()}
  };
  const line=(x,y,u,v,c,w)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke()};
  const write=(v,x,y,size,c=ink,max=1000)=>{
   ctx.fillStyle=c;ctx.font='bold '+size+'px "Microsoft YaHei",sans-serif';ctx.textBaseline='middle';ctx.fillText(v,x,y,max)
  };
  const rank=(x,y,c)=>{
   ctx.save();ctx.translate(x,y);ctx.fillStyle=c;
   // The banner and figures are one unit glyph, unrelated to actual strength.
   ctx.fillRect(-12,-8,1.35,15);ctx.beginPath();ctx.moveTo(-11,-8);ctx.lineTo(-3,-6);ctx.lineTo(-11,-3);ctx.fill();
   for(const dx of [-6,1,8]){
    ctx.beginPath();ctx.arc(dx,-4,2.1,0,Math.PI*2);ctx.fill();
    rounded(dx-2.5,-1.4,5,6,[1,1,0,0],c);
    ctx.fillRect(dx-2,4,1.45,3.25);ctx.fillRect(dx+.55,4,1.45,3.25)
   }
   ctx.restore()
  };
  function battlement(x,y){
   ctx.fillStyle=gold;
   ctx.fillRect(x,y-1,15,6);for(let k=0;k<3;k++)ctx.fillRect(x+6*k,y-5,3,5);
   ctx.fillStyle=ink;ctx.fillRect(x+6,y+1,3,3)
  }
  const q=tiny?.74:small?.84:X<790?.92:slot?1:1.055;
  const limit=slot?slot.l-10:X;
  // Choose label positions in screen space. A point stays on its name anchor even when labels move.
  const sorted=[...points].sort((a,b)=>Number(!!b.red&&!!b.blue)-Number(!!a.red&&!!a.blue)||a.x-b.x);
  for(const p of sorted){
   const {x,y}=p;
   const rows=[p.red,p.blue].filter(Boolean),longest=Math.max(...rows.map(v=>v.length));
   const w=Math.ceil(q*Math.max(110,longest*13+46,p.name.length*13.5+16+(p.kind==='fort'?50:p.tag?42:0))),h=Math.ceil(q*(27+rows.length*24));
   const edge=5,top=small?36:44,bot=small?28:34;
   let candidate,best=Infinity;
   for(const gap of [17,39,71,103,144,181]){
    for(const [a,b] of [[0,-1],[0,1],[1,0],[-1,0],[1,-1],[-1,1],[1,1],[-1,-1]]){
     const l=Math.min(limit-w-edge,Math.max(edge,Math.round(x+a*(w/2+gap)-w/2)));
     const t=Math.min(Y-h-bot,Math.max(top,Math.round(y+b*(h/2+gap)-h/2)));
     const x1=Math.min(l+w-5,Math.max(l+5,x)),y1=Math.min(t+h-5,Math.max(t+5,y));
     let cost=Math.hypot(x-x1,y-y1)+Math.hypot(x-l-w/2,y-t-h/2)*.24;
     for(const d of dims){
      const overlap=Math.max(0,Math.min(l+w,d.l+d.w)-Math.max(l,d.l)+6)*Math.max(0,Math.min(t+h,d.t+d.h)-Math.max(t,d.t)+6);
      cost+=overlap*80;
      for(const m of [.25,.5,.75]){
       const sx=x+(x1-x)*m,sy=y+(y1-y)*m;
       if(sx>d.l&&sx<d.l+d.w&&sy>d.t&&sy<d.t+d.h)cost+=170
      }
     }
     for(const a of points)if(a.x>l-10&&a.x<l+w+10&&a.y>t-10&&a.y<t+h+10)cost+=900;
     if(cost<best){best=cost;candidate={p,l,t,w,h,x1,y1}}
    }
   }
   dims.push(candidate)
  }
  ctx.lineCap='round';
  for(const {p,x1,y1} of dims){
   const {x,y}=p,color=p.blue?blue:red,plan=p.kind==='intent';
   ctx.save();if(plan)ctx.setLineDash([5,4]);
   line(x,y,x1,y1,paper,4);line(x,y,x1,y1,color,1.7);ctx.restore();
   const circle=(r,c,a=0,b=2*Math.PI)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.arc(x,y,r,a,b);ctx.fillStyle=c;ctx.fill()};
   if(choice===p.i){ctx.beginPath();ctx.arc(x,y,13,0,2*Math.PI);ctx.strokeStyle=paper;ctx.lineWidth=1.6;ctx.stroke()}
   circle(9,'#0d253969');circle(7.7,paper);circle(5.9,color);
   if(plan)circle(3.2,paper);
   if(p.red&&p.blue)circle(5.9,red,Math.PI/2,Math.PI*1.5)
  }
  for(const {p,l,t,w,h} of dims){
   const plan=p.kind==='intent',flag=p.kind==='fort',selected=p.i===choice;
   ctx.save();ctx.translate(l,t);ctx.scale(q,q);
   const width=w/q,height=h/q;
   ctx.shadowBlur=8;ctx.shadowColor='#0d211b80';ctx.shadowOffsetY=2;
   rounded(0,0,width,height,6,paper);ctx.shadowColor='transparent';
   if(selected)rounded(-2,-2,width+4,height+4,7,paper,'#d9a048',2.2);
   rounded(0,0,width,26,[5,5,0,0],ink);
   write(p.name,8,14,13.5,paper,width-(flag?57:p.tag?48:15));
   if(flag){battlement(width-48,13);write('工事',width-28,14,11.5,gold,25)}
   else if(p.tag)write(p.tag,width-39,14,11.2,gold,34);
   let row=25;
   for(const [name,color] of [[p.red,red],[p.blue,blue]]){
    if(!name)continue;
    const hollow=plan;
    if(hollow)ctx.setLineDash([4,3]);
    rounded(1,row,width-2,23,row===25&&p.red&&p.blue?0:[0,0,4,4],hollow?'#f0f6fc':color,hollow?color:'',1.7);
    ctx.setLineDash([]);const c=hollow?color:paper;
    rank(17,row+11,c);write(name,32,row+12,13,c,width-38);row+=24
   }
   ctx.restore()
  }
  // Relationship symbols belong inside a separate key, never a ring on the terrain.
  const card=({
   0:['红一师遭川军三面包围','黄陂洞，另写作黄皮洞。','蓝弧代表川军，红色是红一师。','地图仅用天台镇作参照。'],
   1:['红二师围攻叙永守军','2日拂晓，馆文记围东城。','另一记述称上午已围东西两城。','3日，国民党各部向叙永合围。'],
   6:['红军一部包围川军顾团','守方向古蔺撤退。','古蔺另有城防记载。','没有可核定的包围边界。']
  })[active];
  if(card&&!slot&&dims.length){
   let W=small?246:296,H=small?72:127;
   const locate=()=>[[X-W-15,Y-H-52],[X-W-15,51],[15,Y-H-52],[15,51]].find(([l,t])=>l>=5&&t>=31&&t+H<=Y-29&&
    !dims.some(d=>l<d.l+d.w+12&&l+W>d.l-12&&t<d.t+d.h+10&&t+H>d.t-10)&&
    !points.some(p=>p.x>l-9&&p.x<l+W+9&&p.y>t-9&&p.y<t+H+9));
   let spot=locate(),compact=false;
   if(!spot){compact=true;W=84;H=81;spot=locate()}
   if(spot){
    dims.push({l:spot[0],t:spot[1],w:W,h:H,p:{i:-1}});
    ctx.save();ctx.translate(...spot);rounded(0,0,W,H,6,'#fffceff7','#7c7053',1);
    ctx.save();ctx.translate(compact?42:small?34:50,compact?33:H/2);if(small||compact)ctx.scale(.72,.72);
    ctx.beginPath();ctx.arc(0,0,20,0,Math.PI*2);ctx.fillStyle=active===0?red:blue;ctx.fill();rank(1,0,paper);
    for(let j=0;j<(active===0?3:4);j++){
     const a=j*1.57+.19;ctx.beginPath();ctx.arc(0,0,31,a,a+1.18);ctx.strokeStyle=active===0?blue:red;ctx.lineWidth=8;ctx.stroke()
    }
    ctx.restore();
    if(compact)write('关系示意',18,68,12,ink);
    else{
    const left=small?67:100;
    write(card[0],left,small?24:22,14,active===0?blue:red);
    if(!small)for(let j=1;j<4;j++)write(card[j],left,25+19*j,12,ink,W-left-9);
    write('包围关系图 · 不表示方位',left,small?48:106,12,'#696556');
    }
    ctx.restore()
   }
  }
  ctx.restore();return dims
 }
 function mount({stop,open,leave,playing}){
  let selected=0,focus=0,live=false,last=-1;
  let part=0,manual,visible=false,activeSince=-1;
  const startRegional=new URLSearchParams(location.search).get('region')==='1';
  let inTown=false,houses=true,close=false;
  const cityNote=$('cfTownNote'),switchTown=$('cfTown'),model=$('cfModel');
  cityNote.append(el('b','城从哪里来？'));
  const source=el('a','《叙永县志》卷一 · 扫描第 18、19 页 ↗');
  source.target='_blank';source.rel='noopener noreferrer';
  source.href='https://upload.wikimedia.org/wikipedia/commons/e/e0/NLC403-311998005497-43919_敘永縣誌_民國22-24年(1933-1935)_卷一.pdf#page=18';
  cityNote.append(el('p','城区街道图绘于 1933 年 5 月，1935 年 6 月改正，晚于 2 月围城。按图摹绘两城、上桥、下桥和部分街道，借河口和北侧河弯与现代地形近似对照。'),source,
   el('p','据馆文区分西城石墙和东城土墙。房屋、树木、墙高、桥形、河宽、日夜光线均为展示设想。镜头按记述转场，不能由此推算兵力、军位或战果。'));
  const video=el('a','观看 18 秒城景短片 ↗');
  video.href='示例/叙永城景.mp4';video.target='_blank';video.rel='noopener noreferrer';
  cityNote.append(video);
  const guide='拖动转动视角，滚轮缩放。可隐藏屋舍，或切回区域查两河、马岭和双方记述。';
  function townTabs(){
   for(const [i,b] of [...$('cfStages').children].entries()){
    b.textContent=inTown?book().rows[i][0]:'';
    if(inTown){b.hidden=false;b.removeAttribute('style');b.setAttribute('aria-pressed',String(i===part))}
   }
  }
  function townUI(){
   const supported=selected===1&&live?.canTown;
   if(!supported)inTown=false;
   root.classList.toggle('townOn',inTown);
   switchTown.hidden=selected!==1;switchTown.disabled=!supported;
   switchTown.textContent=!supported?'立体城景不可用':inTown?'区域态势':'立体城景';
   switchTown.title=supported?'切换叙永旧城与区域地名':'请检查 WebGL 2 和城景文件。当前保留区域图与文献。';
   switchTown.setAttribute('aria-pressed',String(inTown));
   $('cfLens').hidden=inTown||!book();cityNote.hidden=selected!==1;
   $('cfBanks').hidden=!inTown;$('cfBanks').textContent=close?'俯瞰两城':'沿河近看';$('cfBanks').setAttribute('aria-pressed',String(close));
   model.hidden=!inTown;model.textContent=houses?'隐去屋舍':'显示屋舍';model.setAttribute('aria-pressed',String(houses));
   $('cfFit').textContent=inTown?'复位':'看全图';
   $('cfBrief').textContent=inTown?guide:scenes[selected].note;
   $('csFoot').textContent=inTown?'2 日围城与 3 日外围合围分开看。上桥、下桥据县志图。切回区域态势查相关地名。':'图标指向今地参照。点击标记可核对地点，连看按史料换幕，不推演路径。';
   $('cfNote').textContent=inTown?'永宁河分隔东西两城。选下方各时段，观察叙述的对象和地点变化。两处石碉未精确定位。':scenes[selected].note;
   $('csTerrain').setAttribute('aria-label',inTown?'叙永立体城景，拖动旋转，滚轮缩放。按县志图约对现代地形。':'双方态势 · '+scenes[selected].title);
   if(inTown){visible=true;$('cfOff').hidden=true}
   townTabs()
  }
  switchTown.onclick=()=>{stop();inTown=!inTown;manual=false;paint()};
  $('cfBanks').onclick=()=>{stop();close=!close;townUI();live.layer('flat',false)};
  model.onclick=()=>{stop();houses=!houses;townUI();live.draw()};
  const book=()=>RiverDetail.steps[selected];
  const frame=(w,h)=>RiverDetail.frame(selected,manual,w,h);
  const available=j=>Number.isInteger(j)&&!!book()?.rows[j];
  function position(){return {...(visible&&book()?{part}:{}),...(selected===1?{town:!inTown?'area':houses?'model':'walls'}:{})}}
  function select(i,j,auto=false,reset=false,town){
   const change=selected!==i||reset;
   selected=i;
   if(change||activeSince<0||auto||town){
    inTown=i===1&&(town?town!=='area':!startRegional);
    houses=town!=='walls';
    close=inTown&&!town&&activeSince<0&&new URLSearchParams(location.search).get('bank')==='1'
   }
   if(change||activeSince<0||auto){
    activeSince=i;manual=auto?true:undefined;part=auto?0:book()?.initial||0
   }
   if(available(j)){part=j;manual=true}
  }
  function updateText(){
   const d=book(),holder=$('cfEvidence');
   holder.replaceChildren();holder.hidden=!d;
   if(!d)return;
   const row=d.rows[part],ref=refs[row[3]];
   const a=el('a',ref[0]+(ref[1].startsWith('http:')?' (HTTP) ↗':' ↗'));
   a.href=ref[1];a.target='_blank';a.rel='noopener noreferrer';a.onclick=stop;
   const controls=el('div');controls.className='cfTextKeys';
   d.rows.forEach(([title],i)=>{
    const b=el('button',title);b.setAttribute('aria-pressed',String(i===part));
    b.onclick=()=>pickPart(i,true);controls.append(b)
   });
   const para=el('p',row[1]+row[2]);para.setAttribute('aria-live','polite');
   holder.append(el('b',d.title),controls,para,a,el('small','　查找「'+row[4]+'」'));
   if(selected===1){
    const q=el('a','查看馆文所附叙永攻城战斗要图 ↗');
    q.href=refs.city[1];q.target='_blank';q.rel='noreferrer noopener';q.className='cfMapRef';q.onclick=stop;
    holder.append(q)
   }
  }
  function pickPart(j,show=false,auto=false){
   if(!available(j))return;
   if(!auto)stop();
   part=j;updateText();if(inTown)townTabs();
   if(show&&!visible){manual=true;paint()}else if(live)live.draw()
  }
  function makeKeys(){
   const area=$('cfStages');area.replaceChildren();
   $('cfLens').hidden=!book();
   if(book())book().rows.forEach(([name],i)=>{
    const b=el('button');b.setAttribute('aria-label',book().title+' · '+name);
    b.onclick=()=>pickPart(i);area.append(b)
   });
   updateText()
  }
  $('cfLens').onclick=()=>{
   if(!book())return;
   stop();manual=!visible;paint()
  };
  function start(){
   if(!book())return;
   manual=true;part=0;updateText();paint()
  }
  const duration=()=>inTown?5100:book()&&visible?3400:7500;
  function advance(){
   if(!visible||!available(part+1))return false;
   pickPart(part+1,false,true);return true
  }

  const root=$('chishuiStory'),layer=$('cfMarks');
  const name=i=>CrossingRecords.stages[i>>1].name;
  const make=(id,tag,text,cls)=>{const item=el(tag,text,cls);$(id).append(item);return item};
  function geo(p){
   const [id]=anchor(p.place),place=CrossingRecords.places[p.place];
   return {id,note:p.note||atlas[p.place]?.[3]||place?.[1]||'今地参照'}
  }
  function selectPin(i){
   const p=scenes[selected].pins[i],g=geo(p);
   focus=i;
   $('cfLocation').textContent=p.name+'　'+g.note+' ';
   const a=make('cfLocation','a','GeoNames ↗');a.target='_blank';a.rel='noopener noreferrer';a.href='https://www.geonames.org/'+g.id+'/';
   for(const b of layer.children)b.setAttribute('aria-pressed',String(+b.dataset.place===focus))
  }
  function render(){
   const s=scenes[selected];
   $('cfStatus').textContent=s.status;
   $('cfTitle').textContent=s.title;
   $('cfDate').textContent='1935年'+s.date+'　/　'+name(selected)+'前后';
   $('cfNote').textContent=s.note;
   $('cfPager').textContent=String(selected+1).padStart(2,'0')+' / 08';
   $('cfPrev').disabled=!selected;$('cfNext').disabled=selected===scenes.length-1;
   $('cfSaved').textContent='';
   $('cfLinks').replaceChildren();
   for(const r of s.records){
    const item=make('cfLinks','div',null,'cfCitation');
    const a=el('a',refs[r.ref][0]+(refs[r.ref][1].startsWith('http:')?' (HTTP) ↗':' ↗'));a.target='_blank';a.rel='noopener noreferrer';a.href=refs[r.ref][1];a.onclick=stop;
    item.append(el('p',r.text),a,el('small','查找「'+r.find+'」'))
   }
   for(const [j,b] of [...$('cfScenes').children].entries()){
    const i=(selected&~1)+j;
    b.textContent=scenes[i].date+'　'+scenes[i].short;
    b.setAttribute('aria-pressed',String(i===selected));b.onclick=()=>open(i)
   }
   for(const [j,b] of [...$('cfTicks').children].entries())b.setAttribute('aria-pressed',String(j===selected));
   layer.replaceChildren();
   for(const [i,p] of s.pins.entries()){
    const b=el('button');b.dataset.place=i;b.hidden=true;
    b.title=[p.name,p.red,p.blue,p.tag].filter(Boolean).join(' · ')+'　查地名依据';
    b.setAttribute('aria-label',b.title);
    b.onclick=()=>{
     stop();selectPin(i);
     if(i===0&&book()&&!visible){manual=true;paint()}
     else if(live)live.draw()
    };
    layer.append(b)
   }
   selectPin(0);makeKeys();
   $('cfSource').textContent='本幕出处　·　'+s.records.length+' 条';
   $('cfBrief').textContent=s.note+([0,1,6].includes(selected)?' 圆弧只说明包围关系，不表示方位。':'');
   $('cfStamp').textContent=s.date+'　'+s.short;
  }
  function overlay(ctx,w,h,project){
   const slot=frame(w,h),expanded=slot&&!slot.roomy;
   visible=!!slot;
   const boxes=expanded?[]:draw(ctx,w,h,project,selected,focus,slot);
   function place(b,r){
    b.hidden=!r;
    if(r)Object.assign(b.style,{left:r.l+'px',top:r.t+'px',width:r.w+'px',height:r.h+'px'})
   }
   for(const [i,b] of [...layer.children].entries())place(b,boxes.find(d=>d.p.i===i));
   $('cfOff').hidden=!!expanded||boxes.filter(r=>r.p.i>=0).length===scenes[selected].pins.length;
   if(book()){
    const lens=$('cfLens');lens.textContent=visible?'收起详图':book().button;
    lens.setAttribute('aria-expanded',String(visible));
    if(expanded){ctx.fillStyle='#112f3480';ctx.fillRect(0,0,w,h)}
    const buttons=slot?RiverDetail.drawSheet(ctx,slot,selected,part):[];
    for(const [i,b] of [...$('cfStages').children].entries()){
     place(b,buttons[i]);b.setAttribute('aria-pressed',String(i===part))
    }
    if(slot)boxes.push(slot)
   }
   if(expanded)return [{l:0,t:0,w,h}];
   const anchors=boxes.filter(b=>b.p?.i>=0).map(({p})=>({l:p.x-14,t:p.y-14,w:28,h:28}));
   return boxes.concat(anchors)
  }
  function sync(ix,inView,relief,tracking,hasPoint){
   const i=(selected>>1)===ix?selected:ix*2;
   root.classList.toggle('cfOn',inView);
   $('csFilm').href=inView?'示例/四渡赤水_双方态势.mp4?v=water':'示例/四渡赤水_分段示意.mp4';
   $('csFilm').textContent=inView?'下载态势短片':'下载短片';
   $('csForces').disabled=!relief;
   $('csForces').setAttribute('aria-pressed',String(inView));
   $('cfPeek').hidden=!tracking||!hasPoint;
   $('cfPeek').textContent=scenes[i].date+'　'+scenes[i].hint+'　›';
   $('cfPeek').onclick=()=>open(i);
   if(!inView){root.classList.remove('townOn');$('cfOff').hidden=true;visible=false;live=false;last=-1;return}
   if((selected>>1)!==ix)select(i);
   if(last!==selected){last=selected;render()}
   setPlaying(playing());
   live=relief
  }
  function paint(){
   if(!live)return;
   const s=scenes[selected];
   townUI();
   live.situation({pins:s.pins.map(p=>anchor(p.place)),min:s.min,draw:overlay,frame,
    town:inTown?()=>({index:part,show:houses,close,play:playing()}):null,fallback(){inTown=false;townUI()}})
  }
  function setPlaying(on){
   if(inTown&&on&&live)live.draw();
   $('cfPlay').textContent=on?'Ⅱ 暂停':selected===7?'↺ 重播':'▶ 连看'
  }
  for(let j=0;j<scenes.length;j++){
   const b=make('cfTicks','button',String(j+1));
   b.title=b.ariaLabel=name(j)+'前后 · '+scenes[j].date+' '+scenes[j].short;b.onclick=()=>open(j)
  }
  $('cfPrev').onclick=()=>open(selected-1);$('cfNext').onclick=()=>open(selected+1);
  $('cfFit').onclick=$('cfOff').onclick=()=>{stop();if(inTown){close=false;townUI();live.resetTown()}else paint()};
  $('cfReturn').onclick=leave;
  $('cfKeep').onclick=()=>{
   stop();
   try{
    const n=Sources.addSides(selected);
    $('cfSaved').textContent=n?'已存入「我的史料」，保存项目后可带走。':'这些材料已在「我的史料」。'
   }catch(e){$('cfSaved').textContent=e.message}
  };
  $('cfList').onclick=async()=>{
   stop();const rows=scenes.flatMap((s,i)=>cards(i));
   try{saveJSON({kind:'sources-v1',rows,seal:await seal(rows)},'四渡赤水_双方态势资料.json')}
   catch{$('cfSaved').textContent='导出未完成，请重试。'}
  };
  function picture(){
   const src=$('csTerrain'),s=scenes[selected],out=el('canvas'),g=out.getContext('2d');
   const w=out.width=Math.max(1100,src.width),h=Math.round(w*src.height/src.width);
   out.height=h+103+s.records.length*29+134;
   g.fillStyle='#0d352e';g.fillRect(0,0,w,out.height);
   const text=(str,y,size,color='#fffdf3')=>{g.fillStyle=color;g.font='600 '+size+'px "Microsoft YaHei",sans-serif';g.fillText(str,23,y,w-46)};
   text('四渡赤水　/　1935年'+s.date+'　　'+s.title,37,25,'#ffe5ab');
   text(inTown?'《叙永县志》卷一 · 扫描第 18 页　/　1933 年绘，1935 年 6 月改正　/　城址为约位，屋舍与光照属设想':'红　中央红军　　 蓝　国民党军　　 虚线框　计划或方向　　 城垛　工事记载　　 上北 · 现代地名参照',73,18);
   g.drawImage(src,0,91,w,h);
   text(inTown?book().rows[part][1]+book().rows[part][2]:'地名标记不代表精确军位、人数、工事位置或合围边界。'+s.note,h+120,17,'#ffe5ab');
   for(const [i,r] of s.records.entries())text((i+1)+'　'+refs[r.ref][0]+'　/　查找「'+r.find+'」',h+155+29*i,16);
   text('蓝线为现代河道，示意线宽。  © OpenStreetMap contributors · www.openstreetmap.org/copyright  ·  ODbL 1.0',out.height-45,15,'#9de9ff');
   text($('csMapMode').textContent+'　·　Mapzen / USGS　·　Source: EC JRC/Google　·　GeoNames CC BY 4.0　·　rubyyii.github.io/Florian',out.height-17,15,'#c2dfd4');
   out.toBlob(b=>b?save(b,'四渡赤水_双方态势_'+(selected+1)+'_'+s.short+'.png','image/png'):notify('导出失败',true),'image/png')
  }
  return {sync,paint,picture,setPlaying,select,position,start,advance,duration,get index(){return selected}}
 }
 return {scenes,cards,match,mount}
})();

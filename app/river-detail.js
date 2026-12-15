// Historical details are drawn on their own unscaled sheet. Only the named
// modern rivers and the gazetteer points go through the relief projection.
window.RiverDetail=(()=>{
 const lim=(x,a,b)=>Math.min(b,Math.max(a,x));
 const hit=(a,b,pad=5)=>a.l<b.l+b.w+pad&&a.l+a.w+pad>b.l&&a.t<b.t+b.h+pad&&a.t+a.h+pad>b.t;
 function network(pin){
  const weights={赤水河:3,永宁河:3,习水河:2,桐梓河:2,古蔺河:2,两河:2,清溪河:1,大同河:1,水尾河:1};
  const rows=(window.ChishuiRivers?.lines||[]).map(([,name,a])=>{
   // Subdivision follows the same source segment. Never bridge gaps between ways.
   const points=[];
   for(let i=0;i<a.length;i+=2){
    const u=a[i],v=a[i+1],x=i?a[i-2]:u,y=i?a[i-1]:v;
    const n=Math.max(1,Math.ceil(Math.hypot(x-u,y-v)/230));
    for(let j=1;j<=n;j++)points.push(pin((x+(u-x)*j/n)/1e5,(y+(v-y)*j/n)/1e5))
   }
   const width=weights[name]??(name?1:0);
   const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
   return {name,width,points,x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)}
  });
  function paint(ctx,w,h,camera,project,small=false){
   const paths=Array.from({length:4},()=>new Path2D()),candidates=new Map();
   const scale=w/camera.width,dy=1.05*h/scale+12;
   for(const row of rows){
    if(row.x0>camera.x+camera.width*.51||row.x1<camera.x-camera.width*.51||row.y1<camera.y-dy||row.y0>camera.y+dy)continue;
    if(small&&row.width<2)continue;
    const path=paths[row.width];
    let first=true,prevX,prevY;
    for(const p of row.points){
     const [x,y]=project(p);
     if(first){path.moveTo(x,y);first=false}else{
      path.lineTo(x,y);
      if(!small&&row.name in weights&&x>=12&&x<w-10&&y>=44&&y<h-36){
       let group=candidates.get(row.name);
       if(!group){group={name:row.name,width:row.width,span:0,places:[]};candidates.set(row.name,group)}
       group.span+=Math.min(24,Math.hypot(x-prevX,y-prevY));group.places.push([x,y])
      }
     }
     prevX=x;prevY=y
    }
   }
   ctx.save();ctx.lineCap=ctx.lineJoin='round';
   const k=small?.31:lim((w<490?.79:.96)+Math.log2(Math.max(scale,2)/12)*.095,.75,1.48);
   // Screen widths are categorical and remain readable when zoomed out.
   for(let i=0;i<4;i++){
    const stroke=(c,l)=>{ctx.strokeStyle=c;ctx.lineWidth=l*k;ctx.stroke(paths[i])};
    if(i===0){stroke('#1a7293a6',1.08);continue}
    const line=[0,1.52,2.75,5.85][i];
    if(!small)stroke(i>1?'#f7ffefd9':'#f4f6e099',line+2.25);
    stroke('#03567f',line+.5);stroke(i===3?'#0ca0ce':'#36abca',line-.7);
    if(i===3&&!small)stroke('#80e8f1',1.18)
   }
   ctx.restore();
   return (blocked=[])=>{
    const boxes=blocked.slice(),names=[],tiny=w<510;
    const groups=[...candidates.values()].sort((a,b)=>b.width-a.width||b.span-a.span);
    ctx.save();
    for(const g of groups){
     if(names.length>=(tiny?2:4)||g.span<(g.width===3?32:tiny?78:107))continue;
     const rw=(tiny?12:13.5)*g.name.length+14,rh=tiny?20:23;
     let best=Infinity,slot;
     for(let i=0;i<g.places.length;i+=Math.max(1,Math.floor(g.places.length/115))){
      const [x,y]=g.places[i];
      if(boxes.some(d=>hit({l:x,t:y,w:1,h:1},d,2)))continue;
      for(const [offX,offY] of [[0,-20],[0,20],[rw/2+10,0],[-rw/2-10,0],[0,34],[0,-34]]){
       const b={l:Math.round(x+offX-rw/2),t:Math.round(y+offY-rh/2),w:rw,h:rh};
       if(b.l<6||b.l+rw>w-6||b.t<46||b.t+rh>h-35||boxes.some(d=>hit(b,d)))continue;
       const score=Math.hypot(offX,offY)+Math.hypot((x-w*.42)*.06,(y-h*.49)*.1)+Math.abs(i/g.places.length-.46)*12;
       if(score<best){best=score;slot={b,x,y}}
      }
     }
     if(!slot)continue;
     const {b,x,y}=slot,cx=b.l+rw/2,cy=b.t+rh/2;
     ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(cx,cy);ctx.strokeStyle='#f3ffff';ctx.lineWidth=3;ctx.stroke();ctx.strokeStyle='#00668f';ctx.lineWidth=1.4;ctx.stroke();
     ctx.beginPath();ctx.roundRect(b.l,b.t,rw,rh,9);ctx.fillStyle='#e4fdfff5';ctx.fill();ctx.strokeStyle='#037ba2';ctx.lineWidth=1.3;ctx.stroke();
     ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='700 '+(tiny?12:13.5)+'px "Microsoft YaHei",sans-serif';ctx.fillStyle='#00486f';ctx.fillText(g.name,cx,cy+.4);
     names.push(g.name);boxes.push({...b,l:b.l-23,t:b.t-21,w:rw+46,h:rh+42})
    }
    ctx.restore();return names
   }
  }
  return paint
 }

 // Rows contain a source key and a short phrase which can be found on the linked page.
 const steps={
  0:{title:'黄陂洞 · 红一师受围',button:'看围困',initial:1,rows:[
   ['26 日遭遇','红一师与川军章安平旅在黄陂洞附近相遇。','馆文还提到七里坎和鸡公岩。','hollow','章安平旅'],
   ['三面受围','川军围住红一师的三面。蓝弧只表示三面。','《土城之战》写作黄皮洞，未交代三面的方位。','town','三面包围'],
   ['增援相持','遗址介绍另记川军增援，双方一度相持。','三块石、月亮田见于文中，未核定坐标。','hollow','月亮田'],
   ['傍晚撤离','遗址介绍记红一师傍晚向旺隆方向撤离。','只保留去向，未推算途经地点与路线。','hollow','旺隆方向']
  ]},
  1:{title:'叙永 · 一河分两城',button:'看围城',initial:0,rows:[
   ['拂晓','2 日拂晓，馆文记红二师包围东城。','永宁河穿城，西城多石砌，东城多土筑。','city','包围叙永东城'],
   ['午后','2 日午后两点，馆文记东、西两城被隔开。','两城均未攻下。','city','完全隔离'],
   ['入夜','2 日入夜，红军夺取红岩嘴的两座石碉。','东城仍未攻下。石碉只记数量，未定位。','city','红岩嘴'],
   ['3 日','3 日晚，军委获悉各路国民党军向叙永合围。','馆文另记红二师围而不打。外围未画闭合线。','south','向叙永合围'],
   ['4–5日','4 日主力撤出，5 日全部撤离。','此文记主力向大坝，人民网另记红二师向两河。','county','主力撤出阵地'],
   ['异文','另一记述称 2 日上午已包围东、西两城。','与拂晓围东城的记载并读，时间与范围各自保留。','south','东、西两城的包围']
  ]},
  4:{title:'鲁班场 · 战场地名',button:'看方位',initial:0,rows:[
   ['四面地名','3 月 15 日，红一、三、五军团与周浑元部交战。','馆文给出四面地名。未记载每座工事的具体位置。','fort','白家坳'],
   ['援军','另一记述提到第一纵队已进至枫香坝地区。','枫香坝另标在地形图上，不能与场内守军合并。','essay','枫香坝'],
   ['夹击意图','有文章记述川军和吴奇伟部企图夹击。','这是意图，不能画成已完成的包围。','review','夹击']
  ]},
  6:{title:'镇龙山 · 包围与撤离',button:'看围困',initial:1,rows:[
   ['太和栈','19 日下午，馆文先记红军一部到太和栈。','原文作镇龙山前三里路，未把里数换算成坐标。','hill','太和栈'],
   ['包围','红军分路包围镇龙山。守方为川军魏楷部顾团。','记载没有给出包围线和分路数目。','hill','包围镇龙山'],
   ['后续','顾团向古蔺方向溃散，红军占领镇龙山。','后文另记明科岭一带和古蔺城防。线索按先后排。','hill','明科岭']
  ]}
 };
 function frame(index,show,w,h){
  const d=steps[index];
  if(!d)return null;
  const roomy=w>=660&&h>=306;
  if(!(show??roomy))return null;
  const k=Math.min((w-(roomy?32:12))/460,(h-(h<300?57:90))/344,roomy?w*.465/460:1.1,1.17);
  const width=460*k,height=344*k;
  return {l:Math.round(roomy?w-width-14:(w-width)/2),t:Math.round((h-height)/2+1),w:width,h:height,roomy,k}
 }

 // The diagram is bounded by a paper frame. Its emblems never use map coordinates.
 function drawSheet(ctx,rect,index,phase){
  const d=steps[index],{l,t,k}=rect,row=d.rows[phase];
  const ink='#173c38',warm='#fdf7e8',tan='#bc985c',red='#aa3327',blue='#174e83',dull='#71664d';
  ctx.save();ctx.translate(l,t);ctx.scale(k,k);ctx.lineJoin=ctx.lineCap='round';
  const box=(x,y,w,h,c,r=0,s='',lw=1)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=c;ctx.fill();if(s){ctx.lineWidth=lw;ctx.strokeStyle=s;ctx.stroke()}};
  const line=(pts,c,l=1)=>{ctx.beginPath();for(const [x,y] of pts)ctx.lineTo(x,y);ctx.strokeStyle=c;ctx.lineWidth=l;ctx.stroke()};
  const face=(pts,c)=>{ctx.beginPath();for(const [x,y] of pts)ctx.lineTo(x,y);ctx.closePath();ctx.fillStyle=c;ctx.fill()};
  const text=(s,x,y,size,c=ink,max=434,align='center',weight=700)=>{
   ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=c;ctx.font=weight+' '+size+'px "Microsoft YaHei",sans-serif';ctx.fillText(s,x,y,max)
  };
  const label=(s,x,y,c,width=s.length*16+17,h=24)=>{box(x-width/2,y-h/2,width,h,c,4,warm,1.6);text(s,x,y+.5,15,warm,width-8)};
  function banner(x,y,c){
   line([[x,y],[x,y-25]],'#433927',2);
   face([[x+1,y-25],[x+24,y-22],[x+18,y-17],[x+23,y-12],[x+1,y-14]],c);
   line([[x+2,y-23],[x+16,y-21]],'#ffffff77')
  }
  function roof(x,y,size=1){
   ctx.save();ctx.translate(x,y);ctx.scale(size,size);box(-8,-5,15,8,'#efd3a4');
   box(4,-5,4,8,'#a68868');box(-3,-2,3,5,'#856748');
   face([[-12,-4],[-6,-11],[5,-11],[12,-4]],'#504d48');line([[-11,-5],[10,-5]],'#87766a',1);
   ctx.restore()
  }
  function town(x,y,stone){
   const c=stone?'#686d6b':'#a77a45',top=stone?'#c2c7bf':'#d9b784';
   const pts=[[-69,-24],[-41,-37],[44,-37],[69,-20],[69,23],[44,37],[-43,37],[-69,20],[-69,-24]];
   ctx.save();ctx.translate(x,y);
   face(pts,'#e6d6ae');line(pts.map(([a,b])=>[a,b+5]),'#665338',6);
   line(pts,c,7);line(pts.map(([a,b])=>[a,b-3]),top,3);
   for(const [a,b] of pts.slice(1)){
    box(a-5,b-6,10,13,c,1);box(a-6,b-7,12,4,top)
   }
   for(let j=0;j<5;j++){roof(-43+j*21,-14+(j%2)*4,.8);roof(-39+j*18,26,.65)}
   ctx.restore()
  }
  function rankLine(x,y,left,right,c){
   ctx.save();ctx.translate(x,y);
   line([[left,0],[right,0]],warm,15);line([[left,0],[right,0]],c,10);
   for(let i=left+3;i<right;i+=8)box(i-2,-2.5,4,5,'#fff2d6',1);ctx.restore()
  }
  function bow(x,y,rx,ry,start,end,c){
   const pts=[];
   for(let j=0;j<=55;j++){const a=start+(end-start)*j/55;pts.push([x+Math.cos(a)*rx,y+Math.sin(a)*ry])}
   line(pts,warm,17);line(pts,c,12);
   for(let i=2;i<=53;i+=3){
    const [a,b]=pts[i];ctx.save();ctx.translate(a,b);ctx.rotate(Math.atan2(pts[i+1][1]-b,pts[i+1][0]-a));box(-1.6,-3.3,3.2,6.6,'#ffffec',.7);ctx.restore()
   }
  }
  function hill(x,y,scale=1){
   ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
   for(let j=0;j<4;j++){
    const pts=[];for(let i=0;i<=42;i++){
     const a=i*Math.PI/21,r=1+.07*Math.cos(a*5)+.1*Math.sin(3*a);
     pts.push([Math.cos(a)*r*(47-j*9),Math.sin(a)*r*(23-j*4)-j*2])
    }
    face(pts,['#d8d8b5','#c7d1ad','#b7c79e','#a7ba94'][j]);line(pts,'#85997494',.9)
   }
   ctx.restore()
  }
  ctx.shadowColor='#082b2b77';ctx.shadowBlur=13;ctx.shadowOffsetY=3;
  box(0,0,460,344,warm,10,'#c9a86c',2);
  ctx.shadowColor='transparent';ctx.shadowBlur=0;ctx.shadowOffsetY=0;
  box(0,0,460,37,ink,[10,10,0,0]);text(d.title,14,19,19,warm,238,'left');
  text('关系示意   /   非实测阵位',446,19,14,'#ffe0a0',184,'right');
  ctx.save();ctx.beginPath();ctx.rect(1,37,458,191);ctx.clip();
  for(let y=46;y<228;y+=13){
   const linePts=[];for(let x=-10;x<=475;x+=6)linePts.push([x,y+2*Math.sin(x*.031+y*.04)]);
   line(linePts,'#c5b48738',.9)
  }
  if(index===0){
   hill(219,137,1.4);
   if(phase===0){
    rankLine(114,119,-59,59,red);rankLine(307,119,-59,59,blue);
    label('红一师',114,150,red);label('川军章安平旅',307,150,blue);banner(92,108,red);banner(287,108,blue);
    text('黄陂洞附近',213,67,17);text('交战双方分列，左右不表方位',230,200,15,dull)
   }else if(phase===3){
    label('红一师',95,122,red);banner(88,99,red);
    text('撤离',219,123,19,dull);text('旺隆方向',346,122,20);
    text('黄陂洞',95,152,16);text('只知去向  ·  不连路线',230,201,15,dull)
   }else{
    // Three separate sides, without a guessed compass orientation.
    bow(207,136,119,70,3.96,5.45,blue);
    bow(207,136,119,70,2.14,3.65,blue);
    bow(207,136,119,70,-.51,1.01,blue);
    rankLine(205,116,-37,37,red);label('红一师',205,139,red,90);
    text('黄陂洞',205,166,15);
    label('川军',52,82,blue,65);text('三面受围',205,209,16,blue);
    banner(74,138,blue);banner(327,143,blue);banner(216,63,blue);
    if(phase===2){
     label('川军增援',390,77,blue,89);
     text('相持',391,151,17);
     text('地名见下',391,176,13,dull)
    }else{
     text('三段蓝弧',391,96,15,blue);text('不表方向',391,120,15,dull);
     text('亦作',392,170,13,dull);text('黄皮洞',392,190,15)
    }
   }
  }else if(index===1&&phase===4){
   // The accounts describe different units. Do not trace a route between the named places.
   label('4 日 · 方向对读',230,57,ink,148);
   label('人民网',72,100,ink,90);text('红二师往两河方向，一团往大坝方向',275,101,16,red,292);
   text('川军从马岭方向来援',275,129,16,blue);
   line([[29,149],[431,149]],tan);
   label('地方记述',72,178,ink,90);text('红二师主力往大坝方向',275,179,16,red);
   text('两篇所指部队有别，未连成行军路线',230,211,14,dull);
  }else if(index===1){
   const stream=[];
   for(let i=30;i<=236;i++)stream.push([217+Math.sin(i*.036)*9+Math.sin(i*.07)*3,i]);
   line(stream,'#a3cfcd',22);line(stream,'#066f97',17);line(stream,'#33b3d5',12);line(stream,'#a6f4fc',2);
   town(108,135,true);town(335,135,false);
   label('西城 · 石城',108,137,blue,110);label('东城 · 土城',335,137,blue,110);
   box(185,45,65,23,'#d4f4f5',4);text('永宁河',217,57,15,'#04557a');
   const surround=x=>bow(x,135,91,60,Math.PI*.81,Math.PI*2.19,red);
   if(phase===5){surround(108);surround(335)}
   else if(phase===3)label('围而不打',108,57,red,106);
   else if(phase===1){
    surround(335);ctx.save();ctx.setLineDash([6,5]);line([[231,76],[231,192]],red,3);ctx.restore();
    label('隔开两城',223,196,red,93)
   }else surround(335);
   label('红二师',338,57,red,80);
   if(phase===2)text('另记红岩嘴石碉两座，位置未标',225,208,15,red);
   else if(phase===3)label('国民党军向叙永合围  ·  范围不详',226,209,blue,260);
   else if(phase===5)text('另一记述  ·  上午已围两城',225,209,16,red);
   else if(phase===0)text('拂晓围东城',335,202,17,red)
  }else if(index===4){
   if(!phase){
    hill(226,137,1.56);
    label('鲁班场',230,122,blue,108);text('周浑元部',230,151,15,blue);
    text('北  王家坟 · 李村沟',230,59,16);text('南  小山',230,204,16);
    text('西  营盘寺',84,105,16);text('团标寺 · 陶家寨',84,131,15);
    text('东  白家坳',368,121,16);text('仅据文献方位',367,180,13,dull);
    for(const [x,y,u,v] of [[230,74,230,96],[230,166,230,183],[295,120,311,120],[147,120,163,120]])line([[x,y],[u,v]],tan,2)
   }else{
    hill(118,136);hill(345,136);label('周浑元部',112,126,blue);
    label(phase===1?'第一纵队':'川军、吴奇伟部',339,126,blue);
    text('鲁班场',112,159,17);text(phase===1?'枫香坝一带':'夹击意图',339,159,17);
    text(phase===1?'据守与增援分列':'未据此绘制包围线',230,66,17,dull);line([[220,88],[220,180]],tan)
   }
  }else{
   if(phase===1){
    hill(219,142,1.5);
    bow(222,138,126,66,.76,5.73,red);banner(125,93,red);
    label('红军一部',228,64,red);label('川军顾团',223,134,blue);text('镇龙山',224,159,16);
    text('分路包围',390,99,15,red);text('路数未明',390,121,14,dull)
   }else{
    const nodes=phase===0?['太和栈','镇龙山']:['镇龙山','明科岭','古蔺方向'];
    text('事件先后  ·  不表示地理方向',230,63,15,dull);
    nodes.forEach((s,i)=>{
     const x=(i+.5)*460/nodes.length;hill(x,148,.96);
     text(String(i+1).padStart(2,'0'),x,99,17,dull);text(s,x,145,18)
    });
    text(phase===0?'文中称相距三里路':'守方撤离，红军占领镇龙山',230,199,16,ink)
   }
  }
  ctx.restore();
  const keys=d.rows.map(([name],i)=>{
   const width=438/d.rows.length,x=11+width*i,y=231;
   box(x+2,y,width-4,35,phase===i?ink:'#eee7d6',5,phase===i?ink:'#b6af98');
   text(name,x+width/2,y+18,16,phase===i?warm:ink,width-9);
   return {l:l+(x+2)*k,t:t+y*k,w:(width-4)*k,h:35*k}
  });
  text(row[1],15,285,16,ink,430,'left');text(row[2],15,309,15,dull,430,'left',500);
  text('本幕出处  ·  查找「'+row[4]+'」',15,330,13,'#47665c',429,'left',500);
  ctx.restore();return keys
 }
 return {network,steps,frame,drawSheet,hit}
})();

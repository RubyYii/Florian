// Four chapters, ten seconds each in the downloadable short. The interactive viewer is slower.
window.CrossingFiles=(()=>{
 const {refs,places,stages}=CrossingRecords;
 const credit='GeoNames · CC BY 4.0 · https://www.geonames.org/export/';
 const warning='今地参照，不能据此确定 1935 年渡口或行动路线。镜头与轮换标签仅供读图。';
 const geoLink=id=>'https://www.geonames.org/'+id+'/';
 function selected(indices){
  if(!Array.isArray(indices)||indices.length!==stages.length)throw Error('请为四个阶段各选一份记载');
  const story={version:1,id:'florian-chishui-1935',duration:40,fps:24,sites:[],routes:[],beats:[],shots:[],cards:[],note:warning,credit};
  const points={type:'FeatureCollection',name:'赤水河沿岸现代聚落参照',credit,note:warning,features:[]};
  const byId=new Map();
  stages.forEach((stage,i)=>{
   const v=stage.versions[indices[i]];
   if(!Number.isInteger(indices[i])||!v)throw Error('无法识别所选记载');
   const [title,,url]=refs[v.ref],t=i*10;
   const sites=v.keys.map(name=>{
    const [num,x,y,updated]=ChishuiGrid.loc[name],id='gn'+num;
    if(!byId.has(id)){
     const site={id,name:'今'+name,lngLat:[x,y],tier:'small',approx:true,source:geoLink(num)+' · '+credit+' · '+warning};
     story.sites.push(site);byId.set(id,site);
    }
    const [area,note,ref]=places[name];
    points.features.push({type:'Feature',id:(i+1)+'-'+id,geometry:{type:'Point',coordinates:[x,y]},
     properties:{chapter:i+1,stage:stage.name,date:v.date,account:title,source:url,wording:v.sites,
      modern:name,area,note,place_evidence:refs[ref][2],geonames:geoLink(num),updated,credit}});
    return byId.get(id)
   });
   // At most two active labels. Alternating labels do not assert an order of events.
   const ids=sites.map(s=>s.id);
   story.beats.push({t,active:ids.slice(0,2)});
   if(ids.length>2)story.beats.push({t:t+5,active:ids.slice(2)});
   const center=sites.length?[0,1].map(a=>sites.reduce((sum,s)=>sum+s.lngLat[a],0)/sites.length):[106.1625,28.125];
   story.shots.push({t:t+(i?1.6:0),move:1.6,center,zoom:sites.length?9:8.2,pitch:35,bearing:0});
   story.cards.push({kind:'place',t0:t,t1:t+10,text:stage.name+' · '+v.date,
    sub:v.sites+(sites.length?'　图标仅指今地':'　无事件定位'),source:url,account:title})
  });
  MapStageCore.validateStory(story);
  return {story,points}
 }
 // A separate fixed track. Changing the reading in the website does not rewrite the published film.
 function subtitles(){
  const at=t=>'00:00:'+String(t).padStart(2,'0')+',000';
  return stages.flatMap((s,i)=>{
   const v=s.versions[0];
   return ['1935 年 '+v.date+'　'+s.name+'赤水',v.sites+'　向'+s.dir+'渡河'].map((line,j)=>{
    const n=i*2+j;
    return (n+1)+'\r\n'+at(n*5)+' --> '+at(n*5+5)+'\r\n'+line+'\r\n'
   })
  }).join('\r\n')
 }
 // ESRI ASCII grid, WGS84. North row first, coordinates are sample centres.
 function grid(key,z,wet){
  if(!['dem','water'].includes(key))throw Error('未知图层');
  const {w,h,west,north,step}=ChishuiGrid;
  const lines=['ncols '+w,'nrows '+h,'xllcenter '+west,'yllcenter '+(north-(h-1)*step),'cellsize '+step,'NODATA_value -9999'];
  for(let y=0;y<h;y++){
   const row=z.subarray(y*w,(y+1)*w);
   lines.push((key==='dem'?row:row.map((_,x)=>wet(y*w+x))).join(' '))
  }
  return lines.join('\n')+'\n'
 }
 return {selected,subtitles,grid}
})();

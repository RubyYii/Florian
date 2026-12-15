// A private local PNG can seed a new edition. Only an explicit export includes the original image bytes.
window.createCampaignSheet=body=>{
 body.innerHTML=`
  <p>选一张有权使用的 PNG，再依次点图、填地名。下载的 JSON 含原图和点位，未填写的战役内容会标为待补。原图和旧战役保持不变。</p>
  <div class="cmFields">
    <label>战役名<input id="cmSheetTitle" maxlength="32" placeholder="为新战役命名"></label>
    <label>地图出处<input id="cmSheetCredit" maxlength="200" placeholder="图名、版本或自绘说明"></label>
  </div>
  <label class="choose">选本地 PNG<input type="file" id="cmSheetFile" accept="image/png"></label>
  <small>上限 1.3 MiB，仅在本机读取。</small>
  <div id="cmSheetBoard" hidden><img alt="点一下图中位置，再填写名称" draggable="false"><div></div></div>
  <div id="cmSheetForm" hidden>
   <div class="cmFields">
    <label>地名或节点<input id="cmSheetName" maxlength="14" placeholder="例如  渡口"></label>
    <label>定位依据<input id="cmSheetNote" maxlength="300" placeholder="图中题名或文字依据"></label>
    <label>横坐标 X<input id="cmSheetX" type="number" min="0"></label>
    <label>纵坐标 Y<input id="cmSheetY" type="number" min="0"></label>
   </div>
   <div class="cmRow"><button id="cmSheetAdd">记下这个点</button><button id="cmSheetUndo">撤回上一点</button></div>
   <p id="cmSheetPoints"></p>
   <div class="cmRow"><button id="cmSheetExport" class="strong">下载带图模板</button><small>第一处为本幕焦点。文件包含原图，分享前请核对。</small></div>
  </div>
  <p id="cmSheetStatus" role="status"></p>`;
 const $=id=>body.querySelector('#cmSheet'+id);
 const board=$('Board'),img=board.querySelector('img'),pins=board.querySelector('div');
 const say=text=>$('Status').textContent=text;
 const val=k=>$(k).value.trim();
 let map,entries=[];
 function refresh(){
  pins.replaceChildren();
  entries.forEach(([name,[x,y]],i)=>{
   const node=el('b',String(i+1));node.title=name;
   node.style.left=x*100/map.width+'%';node.style.top=y*100/map.height+'%';pins.append(node)
  });
  $('Points').textContent=entries.map(([n,[x,y]],i)=>(i+1)+' · '+n+' ('+x+', '+y+')').join('　');
  $('Undo').disabled=$('Export').disabled=!entries.length
 }
 $('File').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{
   if(f.size>1.3*1024*1024)throw Error('请选 1.3 MiB 以内的 PNG。');
   const picture=await new Promise((ok,no)=>{
    const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=()=>no(Error('图片读取失败。'));reader.readAsDataURL(f)
   });
   const next={kind:'image',...CampaignFormat.picture(picture),picture};
   await CampaignFormat.decode({map:next});
   if(!body.contains(board))return;
   if(entries.length&&!confirm('更换图片将清空本次未导出的点位。继续更换吗？'))return;
   map=next;entries=[];img.src=picture;board.hidden=$('Form').hidden=false;
   for(const k of ['X','Y','Name','Note'])$(k).value='';
   refresh();say(map.width+' × '+map.height+' 像素。点图取位置，或直接输入坐标。')
  }catch(err){if(body.contains(board))say(err.message)}
 };
 img.onclick=e=>{
  const r=img.getBoundingClientRect();
  $('X').value=Math.round((e.clientX-r.left)/r.width*map.width);
  $('Y').value=Math.round((e.clientY-r.top)/r.height*map.height);
  $('Name').focus()
 };
 $('Add').onclick=()=>{
  const x=+$('X').value,y=+$('Y').value,n=val('Name');
  if(!val('X')||!val('Y')||!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>map.width||y>map.height)return say('位置要在图内，请重新点图。');
  if(!n||entries.some(([k])=>n===k))return say('请输入一个未重复的名字。');
  if(entries.length===16)return say('本幕最多显示 16 个地点。');
  entries.push([n,[x,y,val('Note')||'定位依据待补']]);
  for(const k of ['X','Y','Name','Note'])$(k).value='';
  refresh();say('已记录 '+n+'。可继续点图。')
 };
 $('Undo').onclick=()=>{entries.pop();refresh();say('已撤回。')};
 $('Export').onclick=()=>{
  try{
   const places=entries.map(([n])=>n);
   const d={schema:'campaign-1',title:val('Title')||'新战役（待补）',period:'年代待补',sides:['甲方','乙方'],
    map:{...map,credit:val('Credit')||'自备底图，出处待补'},places:Object.fromEntries(entries),
    sources:{map:[val('Credit')||'自备图，待核','']},steps:[{
     chapter:'第一阶段',label:'本幕待补',date:'日期待核',question:'双方各自打算做什么？',
     accounts:[['甲方意图待核','行动待补'],['乙方意图待核','行动待补']],turn:'待对照双方材料。',
     view:[0,0,map.width,map.height],focus:places[0],places,arrows:[],detail:'请按所据材料填写，不凭地名推定部队位置。',refs:[['map',places[0]]]
    }]};
   CampaignFormat.validate(d);saveJSON(d,'战役讲解_带图模板.json');say('已请求下载。关闭此窗后，从「换资料」导入 JSON 试读。')
  }catch(err){say(err.message)}
 }
};

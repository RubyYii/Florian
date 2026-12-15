// Date ranges and place names belong to the cited accounts. Geographic references are modern settlements only.
// Each account explicitly lists its matched places. No fuzzy matching from user-entered cards.
window.CrossingRecords=(()=>{
 const refs={
  accountA:['四渡赤水纪念馆 · 四渡赤水中的无线电技术侦察','仅取文中回顾渡河地名与东西方向的记载','https://www.sdcs1935.com/html/yanjiu/sdcs/201901/0f99e5cb8040ad58.shtml'],
  accountB:['四渡赤水纪念馆 · 四渡赤水 峰回路转','四渡赤水河一节，关于二郎滩、太平渡地区东渡的回顾','https://www.sdcs1935.com/html/yanjiu/sdcs/202009/eb588602429f2381.shtml'],
  year:['《中国共产党大事记》1935 年','1 月 19 日条，按日期查找','https://cpc.people.com.cn/GB/64162/64164/4415983.html'],
  museum:['《中国民族报》纪念馆报道','国家民委转载，2026 年 10 月 23 日','https://www.neac.gov.cn/seac/xwzx/202610/1196184.shtml'],
  stone:['四渡赤水红军烈士陵园碑记','泰州市政府网站所载碑记全文','https://szb.taizhou.gov.cn/sycx/llyj/art/2020/art_a68ee11aaf5e4aafac0e8fe8aba16b09.html'],
  sports:['《四渡赤水：中外战争史上的奇观》','国家体育总局网站，各渡分节','https://www.sport.gov.cn/n4/n264/n15337/c28471792/content.html'],
  culture:['文化和旅游部 · 茅台渡口','文中关于渡口位置和临时浮桥的段落','https://www.mct.gov.cn/wlbphone/wlbydd/xxfb/qglb/gz/202610/t20261012_967340.html'],
  people:['《与人民相依 树长征精神》','《人民周刊》2024 年 3 月 29 日，检索“九溪口”','https://paper.people.com.cn/rmzk/html/2024-03/29/content_26050528.htm'],
  local:['《有一种七月红，叫泸州红》','人民网四川频道，2022 年 7 月 24 日，检索“中央纵队”。旧站 HTTP 页面','http://sc.people.com.cn/n2/2022/0724/c345458-40051508.html'],
  start:['《拉开四渡赤水的序幕》','中国共产党新闻网，检索“猿猴场”','https://cpc.people.com.cn/n1/2026/0201/c443712-40657080.html'],
  gazette:['中央纪委网站 · 四渡赤水出奇兵','土城、元厚渡河地点','https://m.ccdi.gov.cn/content/99/2d/12373.html'],
  town:['四川统一战线 · 古蔺县太平镇','镇与渡口的地名关系','https://www.sctyzx.gov.cn/lz/202506/54316288.html'],
  late:['党史频道 · 四渡赤水（下）','3 月 21 日晚至 22 日段。旧站 HTTP 页面','http://dangshi.people.com.cn/n1/2016/0814/c406330-28634785.html']
 };
 const places={
  '土城':['贵州 · 习水','取习水土城镇的地名点。浑溪口、蔡家沱等具体渡口未逐一定位。','gazette'],
  '元厚':['贵州 · 赤水','年表注明猿猴场今称元厚。图标定位到今元厚聚落，无法据此确定当年的上岸处。','year'],
  '太平':['四川 · 古蔺','太平渡在太平古镇旁。图标采用镇的地名记录，与渡口有距离。','town'],
  '二郎':['四川 · 古蔺','按古蔺县一侧的二郎聚落参照二郎滩。另有同名聚落，未将镇中心认定为渡口。','people'],
  '茅台':['贵州 · 仁怀','资料提到上、中、下渡口。保留一个聚落参照，不把三个渡口虚构成三个坐标。','culture'],
  '九溪口':['四川 · 古蔺','按古蔺县同名聚落作参照。缺渡口旧址实测位置。','people']
 };
 const v=(ref,date,sites,keys,note)=>({ref,date,sites,keys:keys?keys.split(' '):[],note});
 const stages=[
  {name:'一渡',dir:'西',brief:'土城与猿猴场',compare:'跨夜记载和单日记载可能取了不同的时间界限。另有材料列出太平渡，分开显示。',context:'年表把猿猴场对应到今天的元厚。《拉开四渡赤水的序幕》记述三路西渡，未据此分配各路人数。',more:'start',
   versions:[
    v('year','1 月 29 日','土城、猿猴场','土城 元厚','正文从离开遵义写起，记两处渡河地及进入川南。'),
    v('museum','1 月 28 日晚至 29 日凌晨','本段未列渡口','','这段报道给出跨夜时段。保留文字，不从其他版本借入点位。'),
    v('sports','1 月 29 日','土城、猿猴场、太平渡等','土城 元厚 太平','此处比年表多提太平渡。暂存为该文说法。'),
    v('stone','1 月 29 日','土城、元厚','土城 元厚','碑记采用元厚这一名称。')
   ]},
  {name:'二渡',dir:'东',brief:'太平渡与二郎滩',compare:'年表跨度四天，碑记写两天。另有按部队单独叙述的日期，不把其中一天当成全程。',context:'地方报道分写中央纵队及红一、五军团与红三军团，后者的叙述提到二郎滩。资料未给各渡口完整时刻表。',more:'local',
   versions:[
    v('year','2 月 18 至 21 日','太平渡、二郎滩','太平 二郎','年表把东返和随后的遵义事件接续记载。'),
    v('stone','2 月 18、19 日','太平渡、二郎滩','太平 二郎','碑记所列时间较短，所列两处地名相同。'),
    v('local','2 月 21 日','太平渡、老鸽沱、九溪口、二郎滩','太平 九溪口 二郎','这是部分部队的记录。老鸽沱没有核准的地名点，保留原称。'),
    v('sports','2 月 18 日','太平渡、二郎滩等','太平 二郎','本文记东渡，不能仅凭这个日期推定全部结束时间。')
   ]},
  {name:'三渡',dir:'西',brief:'茅台及附近',compare:'同一地区有多个渡口。某一篇文章只写 16 日，年表和遗址介绍都覆盖两天。',context:'文旅部资料写到茅台上、中、下渡口和临时浮桥。该文称原桥后来拆除，现代桥梁无法直接代替当年场景。',more:'culture',
   versions:[
    v('year','3 月 16 至 17 日','茅台及附近地区','茅台','以茅台作为区域参照。年表没有逐一列出附近渡口。'),
    v('culture','3 月 16 至 17 日','茅台上、中、下渡口','茅台','遗址介绍提到数万红军。此为概数，无法拆为各处人数。'),
    v('sports','3 月 16 日','茅台地区','茅台','此文记有白天西渡，不推定每支队伍都在同一时段。'),
    v('stone','3 月 16、17 日','茅台','茅台','碑记将目的地写为四川古蔺县境。')
   ]},
  {name:'四渡',dir:'东',brief:'再经太平渡与二郎滩',compare:'不同记载列出的渡口不尽相同。林滩与淋滩的字形有出入，本图不据同音合并或落点。',context:'党史频道把 3 月 20 日的命令和 21 日晚以后的行动分开写。这里只演示渡河方向，不从命令反推各部实际路径。',more:'late',
   versions:[
    v('year','3 月 21 至 22 日','太平渡、二郎滩等','太平 二郎','年表中的“等”表示列举未尽。两处参照不能代表所有渡口。'),
    v('late','3 月 21 日晚至 22 日','二郎滩、太平渡等','二郎 太平','此文将开始时段写到夜间。'),
    v('stone','3 月 21 日','二郎滩、太平渡、九溪口、淋滩等','二郎 太平 九溪口','碑记作淋滩，另列九溪口。保留淋滩文字。'),
    v('people','本段未单列日期','二郎滩、太平渡、林滩、九溪口等','二郎 太平 九溪口','这篇报道作林滩。没有用别篇的日期或地名替换。')
   ]}
 ];
 // Exactly one illustrative area per chapter. A selected account must mention the area.
 // The directional reference is separate from the dates. This is not a sequence of geolocated events.
 const shots=[
  ['土城','土城一带','西','accountA'],['太平','太平渡一带','东','accountA'],
  ['茅台','茅台一带','西','accountA'],['二郎','二郎滩一带','东','accountB']
 ];
 function shot(i,j){
  const a=stages[i],v=a?.versions[j],f=shots[i];
  if(!f||!v||a.dir!==f[2]||!refs[f[3]]||!v.keys.includes(f[0]))return null;
  return {anchor:f[0],caption:f[1],dir:f[2]==='西'?-1:1,ref:f[3]}
 }
 return {refs,places,stages,shot}
})();

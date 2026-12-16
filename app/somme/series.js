// 固定一扇视野对读同一地段。切换时仍取主表的步骤，未创建假定的中间位置。
const sequences=[
 ['隆格瓦勒 · 营报告与壕段','7 月 27 日 07:30 至 09:30，据营行动报告和附图。只标出可识别的地段与原图目标点。','H074 H076 H078 H082'],
 ['布沙韦讷 · 法第7军','9 月 14 日 12 时同图，按部队分三组显示。各组同时，亦可点“按小时”同时查看全部。','J001 J004 J007'],
 ['穆凯农场 · 报告与略图','8 月 14 至 27 日。附图和后出的官史分别保留日期。每幅可核对图线与实报格点。','W005 W008 A031 V001 V002 V003'],
 ['格德壕 · 实报与官史','11 月 5 日与 14 日，原报格点和战后略图分别显示。未依据报时替略图定时。','A045 V004 A049 V005'],
 ['波济耶尔 · 澳第1师交接','7 月 21 至 27 日，原图有交接时刻和午夜，23、25 日可见澳方记录的德军线。','A059 A060 A061 A063 A064 A066'],
 ['波济耶尔 · 晨间态势','澳第4师日记附录 35 的 12 个早晨。没有写出整点，图与图之间可能隔了数日。','A067 A068 A069 A070 A071 A072 A073 A074 A075 A076 A077 A078'],
 ['波济耶尔 · 德军各连阵位','预备步兵第 84 团，7 月 25 日 04:30 至 8 月 5 日 18:00。每条粗虚线仅代表所录阵位。','D020 D021 D022 D023'],
 ['波济耶尔至穆凯农场 · 有钟点的日记图','8 月 4 日 18:00 至 23 日 09:00。相邻记录按原载时刻显示，允许固定其中一条对照。','A004 A006 A014 A015 A016 A017 A019 A082 A022 A024 A025 A032'],
 ['穆凯农场 · 地图与缺口','8 月 19 日至 9 月 5 日。先看阵线点和缺口，再读军团附图及师部材料。不同图源不能精测位移。','A026 A027 A029 A030 A031 A084 A033 A038 A080 A042 A044 A079 A081'],
 ['莫尔帕 · 法第9祖阿夫团','7 月 11 日至 8 月 18 日，四个确日的部队史研究示意，无钟点。','F011 F013 F018 F021'],
 ['贝尔尼 · 9 月 4 日','德军第 31 步兵团战史附图中的双方壕段和图符。前后另有战报，傍晚图不能套用到当日其他时刻。','D030 D031 D035'],
 ['库尔斯莱特至里贾纳壕 · 加军战史','9 月 9 日至 11 月 18 日。部署与箭头取自同套战史各幅图，不把出发方向当作到达位置。','BX010 BX012 P17U C27 C28 P20U BX011 BX013 P23U BX002 BX001 BU001 BX003 BX005 BU002 BX006 BX007 BU003 P26U'],
 ['萨伊与普雷苏瓦尔 · 法德材料','10 月的法方部署范围及德方所记进攻、反击、撤出。林缘和壕名仅供定位。','FX004 D100 D101 D102 D103 D104 D105 D106 D107 D108 FX005'],
 ['格德壕 · 日记所报位置','11 月 5 至 17 日。日记点分属不同报告，时间栏中的“报”与“收报”只描述报告时刻。','A045 A047 A048 A049 A052 A053 A054 A055 A056 A058'],
 ['萨伊 · 德第29团逐图对照','10 月 8 至 25 日。图 38 至 49、51 依据固定地物配准，合图只在末日列一次，最后两幅仅标独立点。','K113 K160 K161 K162 K163 K164 K165 K166 K167 K168 K169 K170 K171'],
 ['穆凯农场 · 澳第4旅日记','8 月 27 至 30 日。交界点、进攻目标、反击后的留守点与撤退分别列出。','W022 W023 W024 W025 W026 W027 W028 W030'],
 ['波济耶尔 · 团营位置与撤离','7 月 21 至 27 日。第2旅逐时营部与报告地段，格点不作行军方向。','W049 W053 W055 W056 A064 W060 W062 W064 W066 A066'],
 ['穆凯农场 · 攻占、反击和撤离','9 月 2 至 5 日。第13旅日记的换防、入场报告、德军反击、撤出及加军接替。报时与事件时刻可能不同。','W078 W081 W082 W083 W084 W085 W086 W087 W088 W089 W091 W092 W093 W094 W095 W096 W097'],
 ['穆凯农场南面 · 德军第29团','8 月 10 至 18 日。11 日有下午和约21时两幅，14 日有04、07、22时三幅。合图不拆，测绘误差未独立验证。','K004 U001 K118 U002 K119 K120 K121 U003 K122'],
 ['全战区 · 英军指南分期图','同一幅战役总图的 7 个明确日期。英法地段保留各自的缺口。','B001 B015 B054 B072 B104 B132 B146'],
 ['澳方战时日记附图 · 只看图线','7 月 21 日至 9 月 5 日，有 30 个日期的局部线出自澳大利亚战争纪念馆 AWM4 日记附图。只串读原册所载日期，按当日先列有钟点项、再列时段和未定时项。','A059 A060 A061 A062 A063 A067 A064 A065 W002 A066 A068 W004 A069 A070 A071 A072 A073 A004 A074 A006 A075 A010 A014 A015 A076 A016 A077 A017 A019 W005 W006 A078 A082 A022 A024 A025 W008 A032 A033 A034 A084 A038 A039 A080 A079 A081'],
 ['穆凯农场 · 澳德两方图线','8 月 10 至 19 日。澳方战时日记附图与德军第29团战后团史对读。各用原时制。晨间图只知时段，单列在当日钟点记录外。','A076 A015 K004 A016 A077 U001 K118 A017 A019 U002 K119 K120 K121 W005 A078 A082 A022 U003 K122 A024 A025 W008'],
 ['萨伊 · 法德逐时对读','10 月 16 至 23 日。法第41猎兵营战史摘编与德第29团团史。各国时制未换算，同名地段并不证明两条记载说的是同一次交战。晚报和合图不能用来确定白天的线位。','K044 K045 J044 J045 J046 J047 K046 K047 K048 K049 J048 K164 J049 K050 J050 J051 J052 K051 J053 J054 J055 J056 K052 K165 K127 K053 J057 K054 K055 J058 J059 K056 K166 K057 J060 J061 J062 K058 J063 K167 K128 K059 K060 J064 J065 J066 K061 J067 K062 K063 K168 K129 K064 K065 K066 K067 K068 K069 K169 K130']
].map(([name,note,raw])=>({name,note,ids:raw.split(' '),steps:unq(raw.split(' ').map(id=>which[id]))}));
let series=null;
function catalogue(){
 modal('按地段连看',`<p>选一组记录，地图会固定在该组共同的视野。可以前后分步或播放，只读列出的日期。回到全程请点“退出连看”。</p><p class="tn">点击“固定图线”后，旧线以赭色虚线保留，时间标在地图左上。没有资料的时间段不补线。</p>`+sequences.map((s,i)=>`<article><button data-series="${i}" class="rowlink">${i+1}.　${esc(s.name)}　·　${s.steps.length} 步</button><p>${esc(s.note)}</p></article>`).join(''));
}
function beginSeries(index,at=0){
 stop();$('modal').close();follow=false;pins=null;series=sequences[index];
 enabled=labels.map(()=>true);$$('#layers input').forEach(i=>i.checked=true);
 $('run').value='event';$('strip').hidden=false;
 fitSeries();seek(series.steps[at]);
}
function fitSeries(){
 W=$('canvas').clientWidth;H=$('canvas').clientHeight;
 let all=series.steps.flatMap(n=>S[n].ids).flatMap(k=>R[k].features).flatMap(flatten);
 let [l,t,r,b]=bbox(all);
 cam={x:(l+r)/2,y:(t+b)/2,s:minmax(Math.min((H-162)/(b-t+16),W*.54/(r-l+22)),homeScale(),homeScale()*19)};
}
function leaveSeries(refresh=true){
 if(!series)return;
 stop();series=null;cam=null;pins=null;follow=false;$('strip').hidden=true;if(refresh)update()
}
function seriesBar(){
 $('strip').hidden=!series;if(!series)return;
 let n=series.steps.indexOf(step);
 const info=$('records').querySelector('.desc');
 if(info)info.textContent='连看 '+(n+1)+' / '+series.steps.length+'　·　'+S[step].tag+'　·　原时制，未换算'+(visible().every(id=>hourOf(R[id])<0)?'　·　时序未定':'');
 $('strip').innerHTML=`<button data-act="series">换地段</button><span>${esc(series.name)}　<em>${n+1} / ${series.steps.length}</em></span><button data-act="leave">退出连看</button>`;
 $('tracklabel').textContent=`地段连看　${n+1} / ${series.steps.length} 步　·　仅所列日期`;
 $('clips').hidden=false;
 $('clips').innerHTML=series.steps.map((ix,i)=>`<button class="${ix===step?'on':''}" data-seriesstep="${ix}">${D[S[ix].day].d.slice(5)} ${S[ix].t==='时刻未载'?'':esc(S[ix].t)}</button>`).join('');
 let cur=$('clips').querySelector('.on');if(cur)$('clips').scrollLeft=cur.offsetLeft-$('clips').clientWidth*.3;
}
document.addEventListener('click',e=>{
 let m=e.target.closest('[data-series],[data-seriesstep]');if(!m)return;
 if(m.dataset.series!=null)beginSeries(+m.dataset.series);else{stop();seek(+m.dataset.seriesstep)}
});

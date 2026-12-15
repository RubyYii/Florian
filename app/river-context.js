// Supplemental accounts, never coordinates or assertions about the selected edition.
// Keep the sources-v1 representation compatible with the standalone diary reader.
window.RiverContext=(()=>{
 const refs={
  diary:["吴林侠《一封迟了的电报——军委纵队土城一渡赤水考》","https://www.sdcs1935.com/html/yanjiu/sdcs/202011/8237be70a5a82828.shtml","四渡赤水纪念馆 · 转引日记"],
  town:["苑弶《土城之战》","https://www.sdcs1935.com/html/yanjiu/sdcs/202103/3cb9794cda3e6263.shtml","四渡赤水纪念馆 · 研究叙述"],
  policy:["黄先荣《四渡赤水中的群众路线》","https://www.sdcs1935.com/html/yanjiu/sdcs/201801/e8f8767a60423e7d.shtml","四渡赤水纪念馆 · 研究叙述"],
  home:["四川在线《泸州古蔺太平镇①》","https://sichuan.scol.com.cn/ggxw/202101/58038716.html","地方采访 · 回忆与报道"],
  mao:["文化和旅游部《茅台渡口》","https://www.mct.gov.cn/wlbphone/wlbydd/xxfb/qglb/gz/202610/t20261012_967340.html","遗址介绍 · 事后记述"],
  road:["《回忆两渡赤水和遵义大捷》","https://www.sdcs1935.com/html/yanjiu/sdcsqlj/201801/482c817da3ae958a.shtml","四渡赤水纪念馆 · 亲历回忆"],
  pass:["成仿吾《四渡赤水》节录","https://www.sdcs1935.com/html/yanjiu/sdcsqlj/202102/95a4f407fb33f491.shtml","四渡赤水纪念馆 · 亲历回忆"],
  story:["《四渡赤水 峰回路转》","https://www.sdcs1935.com/html/yanjiu/sdcs/202009/eb588602429f2381.shtml","四渡赤水纪念馆 · 历史回顾"],
  year:["《中国共产党大事记》1935 年","https://cpc.people.com.cn/GB/64162/64164/4415983.html","年表 · 1 月 19 日条"]
 };
 // chapter (0..3), subject, title, place, scope, summary, limitation, reference, locator, sky?, count?
 const notes=[
  [0,"天气","陈伯钧日记","土城出发的行程","1935-01-29","日记记“阴”，另记约凌晨三时从土城出发。","没有标明天气观测时刻，不等于三时渡口实况。","diary","陈伯钧的长征日记","阴"],
  [0,"天气","伍云甫日记","土城出发的行程","1935-01-29","日记记“晴”，另记零时三十分从土城出发。","同日另有“阴”的记载。两条都保留，不能据此编排晴阴转换。","diary","伍云甫","晴"],
  [0,"指挥与救护","撤离前的分工","土城","一渡准备期间","文中分述周恩来负责浮桥、陈云安置伤员，朱德、刘伯承留在前线指挥。","职责可查。没有把这些人放到镜头中的具体位置，也不据此指定医疗点。","town","撤退准备工作"],
  [0,"后勤与损毁","撤离时的物资处置","土城一带","一渡准备期间","该文记中央纵队为减轻负担，将机器等笨重物资沉入河中。","没有同口径清单和价格。主动弃置与战斗造成的毁损分开看。","town","笨重物资"],
  [0,"民生与经济","粮盐分配","土城、元厚","红军在两地期间","文章记述当地有粮食和盐分给居民。","没有逐户清册。不能据此估算税负或整个地区的经济得失。","policy","在土城、元厚两地时"],
  [0,"范围辨析","雨出现在另一段路上","西渡后赶往大坝途中","一渡之后，未核日时","红四团的回忆提到西渡后冒雨赶往大坝。","这是后续路程的天气，不能改写土城渡河当天的两则日记。","road","大坝"],
  [1,"建筑与宿营","太平镇的民居","太平镇","二渡期间","报道中冯开珠回忆，红军曾在自家堂屋借宿一夜。","口述能说明一次借宿经历，不能确定房屋坐标、外观和全军的住宿情况。","home","冯开珠"],
  [1,"后勤与经济","船只与租费","二渡，未细分渡口","二渡期间","纪念馆刊文叙述搭桥用船与向当地人付租的情况。","未核到租船清册、船数和船主名单，不能拆给各个渡口。","policy","租用老百姓的船"],
  [1,"指挥与时间","日期口径不同","太平渡、二郎滩等","1935-02-18","纪念馆回顾将二渡记在 2 月 18 日，提及毛泽东、周恩来等。","年表覆盖 18 至 21 日。一天的叙述不决定全程结束时间。","story","2月18日"],
  [1,"政策与舆论","另一方的纪律要求","跨区政策背景","1935-02-22，年表二渡时段之后","文章转引蒋介石对部下的纪律要求，涉及征派、民房和粮秣。","这是政策文本，不能替代地方执行记录、实征税额或民意调查。","policy","1935年2月22日"],
  [1,"范围辨析","雾出现在娄山关段","娄山关","二渡后的叙述","成仿吾回忆娄山关一段时写到清晨大雾。","时间和地点与二渡渡口不同，不把它当作太平渡天气。","pass","大雾"],
  [2,"工程与技术","盐船、门板和临时浮桥","茅台上、中、下渡口","1935-03-16 至 17","文旅部的遗址介绍列出三个渡口，记有用盐船和门板搭建的临时浮桥，后来拆除。","可知材料与用途，缺少逐桥测绘。不能从现代水面推回桥位和跨度。","mao","临时浮桥"],
  [2,"建筑年代","后来复建的红军桥","茅台古渡口原址附近","2015 年，后世参照","遗址资料把原来的临时设施和 2015 年复建的桥分开叙述。","这座复建桥不放入 1935 年的镜头。","mao","2015年"],
  [2,"兵力口径","地区概数","茅台及附近","1935-03-16 至 17","文旅部遗址介绍以“数万”概述渡河人数。","没有各处各时的分配依据。画面中的人物没有人数换算关系。","mao","数万红军","","数万，遗址介绍概数，未按时段与渡口拆分"],
  [2,"民生与经济","分盐的记述","茅台","三渡期间","纪念馆刊文提到在茅台开盐仓分盐。","只列生活物资背景，未核数量、价值及收付双方完整账目。","policy","三渡赤水在茅台"],
  [3,"地点与时段","同一阶段有多处渡口","二郎滩、太平渡等","1935-03-21 至 22","年表将太平渡和二郎滩等地并列。","两地都在该阶段记录内。镜头的起止、幅度和所在山坡均无逐时记录。","year","３月２１日至２２日"],
  [3,"后勤与民生","居民提供食宿","太平镇，非镜头中的二郎滩","四渡期间","四川在线的采访报道记载太平镇居民在四渡时为红军提供住房和粮食。","不能据此推断二郎滩的住宿地点、粮食来源和库存。","home","第四次渡赤水时"],
  [3,"工程与建筑","借用木板","太平镇，非镜头中的二郎滩","四渡期间","报道提到当地居民提供门板、楼板等木料搭桥。","没有历史桥位坐标，拆借木板不能直接计作毁房。","home","门板、楼板"]
 ];
 const all=notes.map(([chapter,subject,title,place,date,summary,limit,key,find,weather='',size=''],id)=>{
  const [label,url,type]=refs[key];
  const card={source:(weather?title+' · 转引自':'')+label,url,stage:CrossingRecords.stages[chapter].name+' · '+subject,date,place,
   text:summary+limit+'　查找「'+find+'」',weather,land:'',size,kind:'整理摘要'};
  return {chapter,subject,title,summary,limit,type,label,find,id,card}
 });
 const list=i=>all.filter(r=>i===undefined||r.chapter===i);
 const cards=i=>list(i).map(r=>({...r.card}));
 const match=card=>all.find(r=>Object.keys(r.card).every(k=>card[k]===r.card[k]));
 const issues=[
  '陈伯钧记阴，伍云甫记晴。两则日记由同一篇文章转引，未核原页。出发时间不代表天气观测时间。',
  '娄山关的晨雾不能移到太平渡。2 月 22 日的政策材料另列为背景。',
  '现有材料未核定茅台渡口的逐日天气。临时浮桥已拆除，2015 年复建的桥不能代用。',
  '二郎滩天气待核。借木板和供粮的记述指太平镇，不能移到二郎滩。'
 ];
 const hint=['两份日记，一阴一晴','渡口天气待核','渡口天气待核','渡口天气待核'];
 const source=(row,label)=>{
  const a=el('a',(label||row.label)+' ↗');a.target='_blank';a.rel='noopener noreferrer';a.href=row.card.url;return a
 };
 function mount(stop){
  const $=rootEl;
  let stage=-1,active=false,selected=-1;
  const stack=$('csCards'),panel=$('csBackground'),versions=$('csAccounts');
  function apply(){
   panel.hidden=!active;versions.hidden=active;
   $('csReadVersions').setAttribute('aria-pressed',String(!active));$('csReadFacts').setAttribute('aria-pressed',String(active));
  }
  function focusRow(id){
   const nodes=stack.querySelectorAll('details');
   const chosen=stack.querySelector('[data-card="'+id+'"]')||nodes[0];
   for(const n of nodes)n.open=n===chosen;
   stack.scrollTop=0;
   if(chosen&&chosen!==nodes[0])stack.scrollTop=chosen.offsetTop
  }
  function draw(){
   const group=list(stage);
   $('csReadFacts').textContent='现场与背景 · '+group.length;
   $('csCtxNote').textContent=issues[stage];
   $('csCtxSave').textContent='存本渡 '+group.length+' 条';
   $('csCtxStatus').textContent='';
   stack.replaceChildren();
   for(const r of group){
    const box=el('details'),label=el('summary'),text=el('div',null,'csDetail');
    box.dataset.card=r.id;
    label.append(el('small',r.subject),el('b',r.title));
    text.append(el('b',r.card.place+' · '+r.card.date),el('p',r.summary),el('p',r.limit,'csLimit'),source(r),el('small',r.type+' · 查找「'+r.find+'」'));
    box.append(label,text);stack.append(box);
    label.onclick=()=>{stop();selected=r.id}
   }
   focusRow(selected)
  }
  function show(on,id=-1){
   stop();active=on;apply();
   if(on&&id>=0){selected=id;focusRow(id)}
  }
  $('csReadVersions').onclick=()=>show(false);
  $('csReadFacts').onclick=()=>show(true);
  $('csCtxSave').onclick=()=>{
   stop();
   try{
    const count=Sources.addContext(stage);
    $('csCtxStatus').textContent=count?'已加入「我的史料」。保存项目后可带走。':'本渡资料已在「我的史料」中。'
   }catch(e){$('csCtxStatus').textContent=e.message}
  };
  $('csCtxDownload').onclick=async()=>{
   stop();
   try{
    const rows=cards();
    saveJSON({kind:'sources-v1',rows,seal:await seal(rows)},'四渡赤水_环境与背景资料卡.json')
   }catch(e){$('csCtxStatus').textContent='无法生成资料卡。'+e.message}
  };
  return {sync(i){
   if(stage!==i){stage=i;selected=-1;draw()}
   apply()
  },show}
 }
 return {mount,issues,hint,cards,match,source,list}
})();

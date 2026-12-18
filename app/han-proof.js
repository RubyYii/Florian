/* 中文古籍、碑帖逐字校读。原图只读，保存时才替换这一个段的字格草稿。 */
(()=>{
'use strict';
const C=Edition,G=HanGrid,{need}=C;
const make=(tag,s,cls)=>{const el=document.createElement(tag);if(s!=null)el.textContent=s;if(cls)el.className=cls;return el};
function canvas(w,h){const cv=make('canvas');cv.width=w;cv.height=h;return cv}
function cut(image,[l,t,r,b],scale=1){
 const c=canvas(Math.max(1,Math.round((r-l)*scale)),Math.max(1,Math.round((b-t)*scale)));
 const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
 ctx.drawImage(image,l,t,r-l,b-t,0,0,c.width,c.height);return c
}
function crop(image,u){
 const [l,t,w,h]=G.clip(u,image.width,image.height);return cut(image,[l,t,l+w,t+h])
}
function forOCR(cv,tone){
 if(tone!=='white')return cv;
 const c=canvas(cv.width,cv.height),ctx=c.getContext('2d');
 ctx.filter='invert(1)';ctx.drawImage(cv,0,0);return c
}
function picture(cv,b,n=88){
 const scale=Math.min(n/(b[2]-b[0]),n/(b[3]-b[1]));
 const c=cut(cv,b,scale);c.style.aspectRatio=c.width+'/'+c.height;return c
}
function place(h,k){if(h.ends){const [col,row]=G.position(h,k);return '第 '+col+' 列 · '+row+' 字'}return h.free?'手框 '+(k+1):'第 '+(Math.floor(k/h.rows)+1)+(h.dir==='v'?' 列':' 行')+' · '+(1+k%h.rows)+' 字'}
// 字模库只含本机渲染的字，不含用户图像。换字体时释放上一套。
let cachedFont;
async function fontMatch(target,face,progress){
 need(target,'未检测到可比较的墨迹，请检查字框或拓片底色。');
 if(cachedFont?.face!==face){
  cachedFont=null;
  const atlas=canvas(896,896),ctx=atlas.getContext('2d',{willReadFrequently:true});
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='26px "'+face+'",serif';
  const samples=[],frequencies=new Map();
  for(let start=0x4e00;start<0xa000;start+=1024){
   progress('正在本机生成字模 '+Math.floor((start-0x4e00)*100/0x5200)+'%　仅首次或换字体时需要。');
   await new Promise(resolve=>setTimeout(resolve,0));
   ctx.fillStyle='#fff';ctx.fillRect(0,0,896,896);ctx.fillStyle='#000';
   for(let k=0;k<1024;k++)ctx.fillText(String.fromCodePoint(start+k),28*(k%32)+14,28*(k>>5)+15);
   const data=G.scan(atlas,'ink');
   for(let k=0;k<1024&&start+k<0xa000;k++){
    const x=28*(k%32),y=28*(k>>5),f=G.feature(data,[x,y,x+28,y+28]);
    if(!f)continue;
    // 排除相同的缺字方框。
    let sig=0;for(const v of f)sig=(Math.imul(sig,31)+Math.round(v*2048))|0;
    frequencies.set(sig,(frequencies.get(sig)||0)+1);
    samples.push({f,ch:String.fromCodePoint(start+k),sig})
   }
  }
  atlas.width=0;
  cachedFont={face,pool:samples.filter(a=>frequencies.get(a.sig)<5)}
 }
 const rough=cachedFont.pool.map(a=>{
  let score=0;for(let k=0;k<target.length;k++)score+=target[k]*a.f[k];
  return {f:a.f,ch:a.ch,score}
 }).sort((a,b)=>b.score-a.score).slice(0,400);
 return G.shape(target,rough,6).map(a=>a.ch).join('')
}
const template=`
<div class="hp-head"><div><h2 id="hp-title">中文逐字校读</h2><small id="hp-source"></small></div>
 <div class="hp-fill"></div><button id="hp-open">打开扫描件</button><button id="hp-cancel">关闭</button><button id="hp-keep" class="solid">保留字格并返回</button></div>
<div class="hp-body" id="hp-body">
 <div class="hp-left">
  <div class="hp-bar">
   <select id="hp-dir" aria-label="原件版式"><option value="v">古籍竖排 · 右起</option><option value="h">中文横排 · 左起</option></select>
   <select id="hp-lang" aria-label="识别字形"><option value="tra">繁体</option><option value="sim">简体</option></select>
   <select id="hp-tone" aria-label="纸墨明暗"><option value="ink">浅底深字</option><option value="white">拓片 · 黑底白字</option></select>
   <button id="hp-page" class="solid" title="自动找竖排列和字框，按右起列序识别。重建本段字格，原图和正文不变。">竖排整页</button>
   <button id="hp-picture" title="先预览浅色纸上的竖排题跋，选定区域或补列后再识读">图谱分栏</button>
   <button id="hp-cursive" title="重新按整页分列，比较合并、拆字、移界和本机列读。整列结果只供试读。">草书整列</button>
   <select id="hp-grade" aria-label="整页和增强识别速度" title="自动模式在竖排分列后不超过 120 格时精读，其余快速。精读耗时较长，识别中可以停止。"><option value="auto">自动选速</option><option value="fast">快速</option><option value="fine">精读</option></select>
   <button id="hp-layout">调整切格</button><button id="hp-free">书法手框</button>
  </div>
  <div id="hp-setup" hidden>
   <div class="hp-bar"><label><span id="hp-names">列</span>数 <input id="hp-cols" type="number" min="1" max="5000"></label>
   <label>每<span id="hp-each">列</span> <input id="hp-rows" type="number" min="1" max="5000"> 字</label>
   <label><input type="checkbox" id="hp-fit" checked>贴合字缝</label><button id="hp-reset">按数量重切</button><button id="hp-auto">自动估算</button></div>
   <button id="hp-plain" title="仅使用原有的竖排分栏，不自动查找图谱题跋">普通分栏识读</button>
   <small>重切会重建本段字格。夹注、界栏或大小字混排可先分段。匾额、行草可按阅读顺序逐个手框。</small>
  </div>
  <div class="hp-tools"><strong id="hp-size"></strong><div class="hp-fill"></div>
   <button id="hp-frame">改本格</button><button id="hp-line">改本列</button><button id="hp-add" hidden>追加字框</button><button id="hp-pop" hidden>删末框</button>
   <button id="hp-minus" aria-label="缩小">−</button><button id="hp-zoom">适宽</button><button id="hp-plus" aria-label="放大">＋</button>
  </div>
  <div id="hp-stage"><div id="hp-paper"><canvas id="hp-map" tabindex="0" aria-label="点选原图字格，方向键移到相邻字"></canvas><div id="hp-mark" hidden></div></div></div>
  <div class="hp-tools"><button id="hp-prev" aria-label="上一字">←</button><strong id="hp-place"></strong><button id="hp-next" aria-label="下一字">→</button>
   <button id="hp-doubt">下一疑字</button><button id="hp-alternate" hidden title="逐个核对没有弱读提示、仍有备选的未核字">下一备选</button><div class="hp-fill"></div><button id="hp-strip">逐字表</button><button id="hp-ref">对照稿</button></div>
  <div id="hp-list" hidden></div>
  <div id="hp-import" hidden><small id="hp-spec"></small><textarea id="hp-input" rows="3" maxlength="15000" aria-label="按字格对位的对照稿"></textarea>
   <div class="hp-tools"><button id="hp-apply">对位到字格</button><button id="hp-hide">取消</button><small>只作参考，不进入忠实稿。</small></div></div>
 </div>
 <div class="hp-right">
  <div class="hp-focus"><div id="hp-glyph"></div><div class="hp-fill"><div class="hp-tools"><strong>原字</strong><span id="hp-xy"></span><button id="hp-png">存原字图</button></div>
   <div id="hp-reads"></div><div id="hp-pp" class="hp-tools" hidden></div><div class="hp-tools"><button id="hp-enhance" class="solid" title="本机 PP-OCRv5，按相邻字框复读本段，简繁混识">增强识别</button><button id="hp-one">本字双读</button><button id="hp-all">整段识别</button><button id="hp-batch">逐格双读</button></div></div></div>
  <div class="hp-block" id="hp-speeds" hidden>
   <div class="hp-tools"><button id="hp-compare" title="仅重新识读本列，对照快速和精读首选，不替换任何读数">本列对读</button>
    <small id="hp-compareInfo"></small><button id="hp-compareNext" hidden>下一处不同</button></div>
   <div id="hp-compareChoices" class="hp-tools"></div>
  </div>
  <div class="hp-block" id="hp-joint" hidden></div>
  <div class="hp-block hp-study">
   <div class="hp-tools"><strong>逐字检索</strong><select id="hp-script" aria-label="字形库"><option value="auto">篆隶草</option><option value="0">篆书</option><option value="1">隶书</option><option value="2">草书</option></select>
   <button id="hp-study">查整段</button><button id="hp-analysis">推读表 CSV</button></div>
   <div id="hp-near"></div>
   <div class="hp-tools"><strong>按邻字推读</strong><button id="hp-hard">下一可推字</button><span id="hp-lane"></span></div>
   <div class="hp-tools" id="hp-rank"></div><small id="hp-why"></small>
  </div>
  <div class="hp-block"><div class="hp-tools"><strong>字形近似</strong><small id="hp-count"></small><div class="hp-fill"></div><button id="hp-others">查同书字样</button></div>
   <div id="hp-peers"></div><small id="hp-shapeNote"></small>
   <div class="hp-tools" id="hp-fontbar"><select id="hp-face" aria-label="本机比对字体"><option value="SimSun">宋体</option><option value="KaiTi">楷体</option></select><button id="hp-font">查本字字模</button><div id="hp-templates"></div></div></div>
  <div class="hp-block"><div class="hp-tools"><strong>上下文</strong><label><input id="hp-use" type="checkbox" checked> 带入邻字试读</label></div>
   <div id="hp-phrase"></div><div id="hp-choices"></div><small id="hp-clue"></small></div>
  <div class="hp-block">
   <div class="hp-tools"><label>试读 <input id="hp-trial" size="2" maxlength="2" placeholder="一字"></label>
    <label class="hp-fill">备选 <input id="hp-alt" maxlength="80" size="9" placeholder="例　雲／云"></label>
    <label><input id="hp-flag" type="checkbox"> 标疑</label></div>
   <textarea id="hp-note" maxlength="600" rows="2" placeholder="记下残存笔画、异体、出处或不取某字的原因" aria-label="逐字校记"></textarea>
   <div class="hp-tools"><label>据图核字 <input id="hp-verified" size="2" maxlength="2" placeholder="一字"></label><button id="hp-collect">收为字样</button><button id="hp-revoke" hidden>撤回字样</button></div>
   <small>只收原图可以辨明的字。保留原有繁简、异体和古字，不自动转写。连笔或残损可留缺。</small>
   <button id="hp-send" hidden>将本字试读登记到所选缺字</button>
  </div>
 </div>
</div>
<div class="hp-foot"><div id="hp-status" role="status"></div><button id="hp-stop" hidden>停止识别</button><button id="hp-export">字格清单 CSV</button><button id="hp-txt">校读对照 TXT</button></div>`;
function open(host){
 const {book,p,u,leaf,i,selection}=host,sha=book.files[p.file].sha;
 const src=crop(leaf,u),w=src.width,h=src.height,pw=leaf.width,ph=leaf.height;
 need(w>1&&h>1,'本段过小，请先框选包含文字的区域。');
 C.validateHan(u,p.n,sha);
 if(u.han)need(u.han.pw===pw&&u.han.ph===ph,'显示尺寸与已有字格不同，无法在异图上继续定位。');
 let scan=G.scan(src,u.han?.tone),grid=u.han?structuredClone(u.han):null;
 if(!grid){
  let layout;
  try{layout=G.grid(scan,'v')}catch{layout=G.grid(scan,'v',1,1,false)}
  grid={v:1,id:u.id,sha,page:p.n,box:u.box.slice(),w,h,pw,ph,lang:'tra',tone:scan.tone,...layout}
 }
 const d=make('dialog');d.id='hanDialog';d.setAttribute('aria-labelledby','hp-title');d.innerHTML=template;document.body.append(d);
 const $=id=>d.querySelector('#hp-'+id),map=$('map'),stage=$('stage'),paper=$('paper');
 const whole=u.box.every((v,i)=>v===(i<2?0:1));
 if(!whole)$('page').textContent='竖排本段';
 const msg=(s,bad=false)=>{$('status').textContent=s;$('status').classList.toggle('warn',bad)};
 const report=e=>msg(e.name==='AbortError'?'识别已停止，未替换读数。':e.message||'请检查操作。',true);
 const guard=fn=>async(...args)=>{try{await fn(...args)}catch(e){report(e)}};
 const on=(id,fn)=>$(id).onclick=guard(fn);
 const chip=(s,fn,title='')=>{const b=make('button',s);b.type='button';b.title=title;b.onclick=guard(fn);return b};
 const focused=()=>grid.cells[at],where=k=>place(grid,k)+(G.side(grid.cells[k])?' · '+G.side(grid.cells[k]):'');
 const conflict=c=>new Set([c.r,...G.readings(c)].filter(s=>G.safe(s))).size>1;
 const alternate=c=>!c.ok&&c.r!=='_'&&c.pp&&!c.pp.weak&&[...c.pp.chars].length>1;
 $('picture').hidden=!window.HanPicture;
 const uncertain=c=>!!c.flag||!c.ok&&(c.t||c.r==='□'||(c.r!=='_'&&c.pp?.weak)||(c.r!=='_'&&(!G.safe(G.read(c))||conflict(c))));
 let at=Math.max(0,grid.cells.findIndex(uncertain)),zoom=1,mode='',drag=null,dirty=false,job=null,pending=false;
 let features=[],extra=[],comparison=null;
 let skipAfterDraw=false;
 const [ox,oy]=G.clip(u,pw,ph),[start,end]=selection,base=u.text,prior=base.slice(start,end);
 const supply=['□','〔缺〕'].includes(prior)&&!base.startsWith('〔推读·',start);
 const touch=()=>{dirty=true};
 const leave=e=>{if(dirty){e.preventDefault();e.returnValue=''}};
 const fitView=()=>scale(Math.min((stage.clientWidth-2)/w,Math.max(1,108/(focused().b[2]-focused().b[0]))));
 const resize=new ResizeObserver(()=>{if(d.open){if(fitted)fitView();else reveal(false)}});let fitted=true;
 const close=()=>{resize.disconnect();window.removeEventListener('beforeunload',leave);d.close();d.remove();src.width=map.width=0;extra=[];features=[];scan=null};
 const cancel=()=>{if(pending)return;if((!dirty||confirm('放弃本次未保留的字格改动？已存项目不受影响。')))close()};
 const nudge=()=>{if(!grid.free)$('line').textContent=grid.dir==='v'?'改本列':'改本行'};
 function controls(){
  $('lang').value=grid.lang;$('tone').value=grid.tone;$('dir').value=grid.dir;
  $('cols').value=grid.cols;$('rows').value=grid.rows;
  $('names').textContent=$('each').textContent=grid.dir==='v'?'列':'行';
  $('size').textContent=grid.ends?grid.ends.length+' 列 · '+grid.rows+' 格':grid.free?'手框 · '+grid.rows+' 字':grid.cols+($('names').textContent)+' × '+grid.rows+' 字';
  $('line').hidden=!!grid.free;$('add').hidden=$('pop').hidden=!grid.free;$('pop').disabled=grid.rows<2;
  $('free').textContent=grid.free?'重新手框':'书法手框';nudge()
 }
 function geometry(){
  comparison=null;
  const budget={left:Math.max(w*h*2,2000000)};
  features=grid.cells.map(c=>G.sample(scan,c.b,budget));controls();
  $('list').hidden=$('import').hidden=true
 }
 function mapDraw(){
  const ctx=map.getContext('2d');ctx.drawImage(src,0,0);
  const sw=Math.max(1,1/zoom);
  grid.cells.forEach((c,k)=>{
   const [x,y,r,b]=c.b,active=k===at;
   if(active)return;
   const alert=c.flag||c.t||c.r==='□'||c.pp?.weak||conflict(c);
   ctx.strokeStyle=c.ok?'#078960':c.mini?'#6e449a':alert?'#b55826bd':grid.tone==='white'?'#a3e9d763':'#32695a43';
   ctx.lineWidth=sw*((c.ok||alert||c.mini) ? .95 : .45);ctx.strokeRect(x+.5,y+.5,r-x-1,b-y-1)
  });
  const [x,y,r,b]=focused().b;
  ctx.strokeStyle='white';ctx.lineWidth=sw*3.5;ctx.strokeRect(x,y,r-x,b-y);
  ctx.strokeStyle='#c6381e';ctx.lineWidth=sw*2;ctx.strokeRect(x,y,r-x,b-y)
 }
 function reveal(center){
  const [x,y,r,b]=focused().b,xx=(x+r)*zoom/2,yy=(y+b)*zoom/2;
  if(center||x*zoom<stage.scrollLeft||r*zoom>stage.scrollLeft+stage.clientWidth)stage.scrollLeft=xx-stage.clientWidth/2;
  if(center||y*zoom<stage.scrollTop||b*zoom>stage.scrollTop+stage.clientHeight)stage.scrollTop=yy-stage.clientHeight/2
 }
 function scale(n){zoom=Math.min(20,Math.max(.04,n));paper.style.width=w*zoom+'px';mapDraw();reveal(true)}
 function hint(s){
  if(!s)return;
  $('trial').value=s;focused().t=s;touch();context();list();mapDraw();msg('已放入试读。核对邻字和原图后再决定是否采用。')
 }
 function visual(){
  const box=$('peers');box.replaceChildren();
  const samples=[],raw=[];
  grid.cells.forEach((c,k)=>{
   if(k===at||!features[k]||!G.safe(G.read(c)))return;
   const a={ch:G.read(c),f:features[k],cv:src,b:c.b,label:where(k),type:c.ok?'已核':c.r?'对照':'OCR'};
   (c.ok?samples:raw).push(a)
  });
  samples.push(...extra);
  const f=features[at],best=G.shape(f,samples,3),seen=new Set(best.map(a=>a.ch));
  const matches=[...best,...G.shape(f,raw.filter(a=>!seen.has(a.ch)),5-best.length)];
  $('count').textContent=samples.length+' 个其他已核字样';
  for(const a of matches){
   const el=chip('',()=>hint(a.ch),a.label+' · '+a.type+' · 放入试读');
   el.append(a.small?a.small.cloneNode(false):picture(a.cv,a.b,75));
   if(a.small)el.firstChild.getContext('2d').drawImage(a.small,0,0);
   el.append(make('b',a.ch),make('small',a.type));box.append(el)
  }
  $('shapeNote').textContent=!f?'墨迹不足，字形暂不排序。可改框或检查底色。':matches.length?'先列人工字样，再列对照稿或 OCR。同组按墨迹相似度排列。即使无同字也会列出近形，点字试填。':'先识别整段、放入对照稿或据原图收字。'
 }
 function showFonts(){
  const c=focused(),list=$('templates');list.replaceChildren();
  if(!c.forms)return;
  list.append(make('small',c.face==='KaiTi'?'楷体候选':'宋体候选'));
  for(const ch of c.forms){
   const b=chip(ch,()=>hint(ch),'本机字模 · 放入试读');b.style.fontFamily=c.face+',serif';list.append(b)
  }
 }
 on('font',()=>lock(async()=>{
  const face=$('face').value,forms=await fontMatch(features[at],face,msg);
  need(forms,'本机没有可比对的字模。');
  Object.assign(focused(),{forms,face});touch();showFonts();
  msg('按形近列出本机字模，缺字体时浏览器会替代。宋楷字形与碑刻、篆隶和行草有差异。')
 }));
 function context(){
  const c=focused(),line=$('phrase'),choices=$('choices'),use=$('use').checked;
  line.replaceChildren();choices.replaceChildren();
  for(let k=Math.max(0,at-9);k<=Math.min(grid.cells.length-1,at+9);k++){
   const a=grid.cells[k],trial=use&&!a.ok&&a.t;
   if(a.mini&&(a.mini!==grid.cells[k-1]?.mini||k===Math.max(0,at-9)))line.append(make('small',G.side(a)));
   else if(!a.mini&&grid.cells[k-1]?.mini)line.append(make('small','／'));
   const t=chip((use?G.preview:G.read)(a)||'　',()=>select(k),where(k)+(trial?' · 试读':''));
   if(trial)t.className='hp-try';if(k===at)t.classList.add('hp-current');line.append(t)
  }
  const opts=G.context(grid,at,use);
  for(const a of opts.slice(0,4)){
   const e=chip(a.phrase,()=>hint(a.ch),where(a.k)+' · '+(grid.cells[a.k].ok?'已核':grid.cells[a.k].r?'对照':'OCR')+' · 放入试读');
   choices.append(e)
  }
  const alternatives=[...new Set((c.alt||'').split(/[\/／、\s,，|]+/u).filter(G.safe))].slice(0,8);
  if(alternatives.length){
   const row=make('div');row.append(make('small','备选　'));alternatives.forEach(v=>row.append(chip(v,()=>hint(v))));choices.append(row)
  }
  $('clue').textContent=opts.length?'【】为本段别处同样前后文中的字。棕色字是试读，不作例证。':'未找到可用的重复片段。可输入备选，结合上下文逐字试读。';
  $('send').disabled=!G.safe(c.t)||!c.note?.trim()
 }
 function list(){
  const box=$('list');if(box.hidden)return;
  box.replaceChildren();
  const from=grid.free?Math.max(0,at-15):Math.floor(at/grid.rows)*grid.rows;
  const to=grid.free?Math.min(grid.cells.length,at+16):from+grid.rows;
  for(let k=from;k<to;k++){
   const c=grid.cells[k],b=chip('',()=>select(k),where(k));
   b.append(picture(src,c.b,50),make('b',G.preview(c)||'　'),make('small',c.ok?'已核':c.t?'试读':c.r?'对照':c.pp?.weak?'弱读':G.readings(c).length?'OCR':'缺'));
   if(k===at)b.className='hp-current';box.append(b)
  }
  const mark=box.querySelector('.hp-current');if(mark)box.scrollLeft=mark.offsetLeft-box.offsetLeft-box.clientWidth/2
 }
 function study(){
  const box=$('near'),c=focused(),S=HanStudy,which=$('script').value;
  box.replaceChildren();
  if(!c.near)box.append(make('small',grid.cells.some(v=>v.near)?'本格无可比的字形，或字框已有改动。':'整页识别自动查三库。已有字格可点查整段。'));
  else for(const [k,set] of c.near.sets.entries()){
   if(which!=='auto'&&Number(which)!==k)continue;
   const row=make('div',null,'hp-examples');row.append(make('strong',S.labels[k]));
   for(const tuple of set){
    const [ch,,score]=tuple,b=chip(ch,()=>hint(ch)),item=S.thumbnail(k,tuple);
    if(item){
     const cv=canvas(32,32),ctx=cv.getContext('2d');
     for(let i=0;i<1024;i++)if(item.p[i])ctx.fillRect(i%32,i>>5,1,1);
     b.prepend(cv)
    }
    b.title=(item?.origin||'未加载字样')+' · 相似分 '+score+'/1000（非概率） · 只放入试读';row.append(b)
   }
   box.append(row)
  }
  const t=S.rank(grid,at,which),lst=$('rank');lst.replaceChildren();$('lane').textContent=t.window;
  for(const v of t.order.slice(0,5)){
   const b=chip(v.ch,()=>hint(v.ch),v.best?'《'+v.source+'》'+v.phrase+' · 仅放入试读':'没有邻字用例 · 仅放入试读');
   if(t.pick===v.ch)b.classList.add('solid');lst.append(b)
  }
  $('why').textContent=[t.pick?'推读「'+t.pick+'」，待核':'暂不推定',t.reason,t.clue&&'简体检索 '+t.clue,t.window.includes('?')?'? 为弱读':''].filter(Boolean).join(' · ')
 }
 on('study',()=>lock(async()=>{
  check();job=new AbortController();
  const n=await HanStudy.lookup(scan,grid,job.signal,(k,n)=>msg('检索篆隶草　'+k+' / '+n+' 格'));
  touch();study();msg('已检索 '+n+' 格。点字仅放入试读，推读表包含全段候选和理由。')
 },true));
 $('script').onchange=study;
 on('analysis',()=>lock(async()=>{
  check();await HanStudy.ensure();host.download(HanStudy.csv(grid,$('script').value),name()+'_逐字推读.csv')
 }));
 on('hard',()=>lock(async()=>{
  await HanStudy.ensure();
  for(let j=1;j<=grid.cells.length;j++){
   const i=(at+j)%grid.cells.length,t=HanStudy.rank(grid,i,$('script').value);
   if(t.pick){select(i);msg('已定位有多字依据的疑字。例句仅供核对。');return}
  }
  msg('没有达到推读条件的疑字。可用「下一疑字」查看弱读或缺字。')
 }));
 let sharedOnly=false;
 function nextConflict(){
  for(let n=1;n<grid.cells.length;n++){
   const i=(at+n)%grid.cells.length;
   if(grid.cells[i].ok||grid.cells[i].r==='_')continue;
   const x=HanLines.inspect(grid,i);
   if(x.line.raw&&!x.together){select(i);msg(x.label+'。可展开切法，检查牵丝和错位。');return}
  }
  msg('其余列读没有待核分歧。未返回整列读数的列请另查。')
 }
 function showLine(){
  const panel=$('joint'),open=panel.querySelector('details')?.open;
  panel.replaceChildren();panel.hidden=!grid.lines;
  if(!grid.lines)return;
  const {j,k,line:a,picked,glyphs,label,mapped,together}=HanLines.inspect(grid,at);
  const bar=make('div',null,'hp-tools');bar.append(make('strong','整列试读'));
  if(G.safe(picked))bar.append(chip(picked,()=>hint(picked),'只放入试读'));
  bar.append(make('small',label+(G.safe(mapped)&&mapped!==picked?'（列读 '+mapped+'）':'')+' · 待核',!together&&a.raw?'warn':''));
  const hasRaw=grid.lines.some(l=>l.raw);
  if(hasRaw){
   const jump=chip('下一分歧',nextConflict,'定位下一处缺乏字格支持、缺位或与整列不同的读字');
   const toggle=chip(sharedOnly?'看全部':'仅看相符',()=>{sharedOnly=!sharedOnly;showLine()},'只筛选本行展示，不修改字格、试读或已核字');
   toggle.setAttribute('aria-pressed',String(sharedOnly));bar.append(jump,toggle)
  }
  const row=make('div',null,'hp-line-chars');
  for(const [i,ch] of [...a.text].entries()){
   const pos=(grid.ends[j-1]||0)+i,x=HanLines.inspect(grid,pos);
   const b=chip(sharedOnly&&hasRaw&&!x.together?'□':ch,()=>select(pos),'第 '+(i+1)+' 字 · '+x.label);
   if(a.raw&&!x.together)b.classList.add('hp-unconfirmed');
   if(i===k)b.classList.add('hp-current');row.append(b)
  }
  const detail=make('details');detail.open=!!open;
  detail.append(make('summary',a.options[a.chosen].kind+' · 比较 '+a.options.length+' 种切法和原读'));
  const [x,,r]=focused().b,items=make('div',null,'hp-line-options');
  for(const [i,o] of a.options.entries()){
   const [t,b]=[o.cuts[0],o.cuts.at(-1)],scale=Math.min(90/(r-x),620/(b-t));
   const im=cut(src,[x,t,r,b],scale),ctx=im.getContext('2d');
   ctx.strokeStyle=grid.tone==='white'?'#ffb065':'#ba3109';ctx.lineWidth=1;
   for(const y of o.cuts.slice(1,-1))ctx.strokeRect(0,Math.round((y-t)*scale),im.width,0);
   const fig=make('div');fig.append(make('small',(i===a.chosen?'✓ ':'')+o.kind+' '+(o.cuts.length-1)),im);
   items.append(fig)
  }
  detail.append(items);
  for(const [i,o] of a.options.entries())detail.append(make('div',(i===a.chosen?'✓ ':'')+o.kind+' '+(o.cuts.length-1)+' 格　'+o.text));
  detail.append(make('div','笔脉原读　'+(a.raw||'无可用列读，沿用字格')));
  if(glyphs.length){
   const alternatives=make('div',null,'hp-tools');alternatives.append(make('small','重叠过半'));
   for(const g of glyphs){
    const el=chip('',()=>hint(g.ch),g.kind+' · 仅放入试读');
    el.append(picture(src,g.box,54),make('span',g.kind+' '+g.ch));alternatives.append(el)
   }
   detail.append(alternatives)
  }
  panel.append(bar,row);
  if(hasRaw&&sharedOnly)panel.append(make('small','当前只显示列读与字格相符的字。□ 可点选核对，候选仍保留。'));
  panel.append(detail)
 }
 // 对读缓存只用于本次预览，不写回 OCR、字样、对照稿或正文。任一字框变化后即丢弃。
 function showComparison(){
  const section=$('speeds'),info=$('compareInfo'),choices=$('compareChoices'),next=$('compareNext');
  section.hidden=!grid.ends;choices.replaceChildren();next.hidden=true;
  if(section.hidden)return;
  const q=comparison;
  if(!q||at<q.start||at>=q.end){
   info.textContent='并排看快速与精读的首选，不改原读数。';return
  }
  const k=at-q.start;
  info.textContent='本列 '+(q.end-q.start)+' 格，'+q.diff.length+' 格首选不同或缺读。';
  next.hidden=!q.diff.length;
  for(const [label,pp] of [['快速',q.fast[k]],['精读',q.fine[k]]]){
   const ch=G.lead({pp});
   choices.append(make('small',label+(pp?.weak?' · 弱读':'')));
   choices.append(ch?chip(ch,()=>hint(ch),'仅填试读，原读数不变'):make('span','□'))
  }
  choices.append(make('small','仅本次显示，点字放入试读。'))
 }
 on('compareNext',()=>{
  const list=comparison?.diff;
  if(list?.length)select(list.find(k=>k>at)??list[0])
 });
 on('compare',()=>lock(async()=>{
  need(grid.ends,'请先分列。');
  const i=grid.ends.findIndex(end=>end>at),start=grid.ends[i-1]||0,end=grid.ends[i],rows=end-start;
  const part={cells:grid.cells.slice(start,end).map(c=>({b:c.b.slice(),mini:c.mini})),ends:[rows],rows,tone:grid.tone};
  job=new AbortController();
  const run=fine=>HanEnhance.run(src,part,job.signal,(k,n)=>msg('本列对读 · '+(fine?'精读':'快速')+' '+k+' / '+n+' 格 · 可停止'),fine);
  msg('正在对照本列，原读数不变…');
  const fast=await run(false),fine=await run(true),diff=[];
  job.signal.throwIfAborted();
  for(let k=0;k<rows;k++)if(!fast[k]||!fine[k]||G.lead({pp:fast[k]})!==G.lead({pp:fine[k]}))diff.push(start+k);
  comparison={start,end,fast,fine,diff};
  select(diff[0]??at);msg('已对读第 '+(i+1)+' 列。两种模型也可能同时读错，请对照原图。')
 },true));
 function render(){
  const c=focused(),[x,y,r,b]=c.b;
  $('place').textContent=where(at);$('prev').disabled=at===0;$('next').disabled=at===grid.cells.length-1;
  $('xy').textContent=(x+ox)+','+(y+oy)+' · '+(r-x)+'×'+(b-y);
  $('glyph').replaceChildren(picture(src,c.b,225));
  $('reads').replaceChildren(make('span','对照 '+(c.r==='_'?'空位':c.r||'—')+'　已核 '+(c.ok||'—')));
  const parts=[[c.a,'整段',c.model],[c.s,'甲',c.lang==='tra'?'chi_tra':'chi_sim'],[c.s2,'乙',c.lang==='tra'?'hant':'hans']];
  for(const [s,label,model] of parts)if(s)$('reads').append(chip(label+' '+s,()=>hint(s),model+' · 放入试读'));
  const enhanced=$('pp');enhanced.replaceChildren();enhanced.hidden=!c.pp;
  $('alternate').hidden=!grid.cells.some(alternate);
  if(c.pp){
   enhanced.append(make('small',c.pp.weak?'增强 · 弱读':'增强首选',c.pp.weak?'warn':''));
   for(const [j,ch] of [...c.pp.chars].entries()){
    if(j===1)enhanced.append(make('small','备选'));
    enhanced.append(chip(ch,()=>hint(ch),'PP-OCRv5 '+(c.pp.engine==='server'?'精读':'快速')+' · '+where(c.pp.first)+' 至 '+where(c.pp.last)+' · 只放入试读'))
   }
   if(c.pp.weak)enhanced.append(make('small','请核图'))
  }
  if(conflict(c))$('reads').append(make('small','有异读','warn'));
  $('reads').title=c.model||'';$('revoke').hidden=!c.ok;
  for(const [id,key] of [['alt','alt'],['trial','t'],['note','note'],['verified','ok']])$(id).value=c[key]||'';
  $('flag').checked=!!c.flag;mapDraw();visual();showFonts();showLine();showComparison();study();context();list()
 }
 function select(k){
  if(k<0||k>=grid.cells.length)return;
  at=k;render();reveal(false);
  if(!mode)msg('点原图或邻字切换。保留字格后，回到校译页保存项目。')
 }
 function drawMode(next){
  drag=null;$('mark').hidden=true;mode=next;
  for(const id of ['free','frame','line','add'])$(id).classList.toggle('solid',id===next);
  map.classList.toggle('hp-drawing',!!mode);
  msg(mode?({free:'拖出首字的框，随后依阅读顺序框下一字。',frame:'拖出本字的新范围，原图不变。',line:'拖出这一整列或整行的范围，将沿原方向等分。',add:'按阅读顺序拖框，完成后再点「追加字框」结束。'})[next]:'可以点选字格。')
 }
 const discard=()=>!grid.lines&&!grid.cells.some(c=>Object.keys(c).some(k=>k!=='b'&&c[k]))||confirm('重切会清除本段字格里的对照稿、OCR、字样和试读。正文不变。继续？');
 function restart(layout){
  if(!discard()){controls();return false}
  delete grid.ends;delete grid.lines;Object.assign(grid,{free:false},layout);at=0;touch();geometry();drawMode('');render();reveal(true);
  msg('请对照原图检查字框。夹注和不齐的边界可单独改框。');return true
 }
 function recut(auto,dir=grid.dir){
  const cols=+$('cols').value,rows=+$('rows').value;
  need(auto||[cols,rows].every(n=>Number.isInteger(n)&&n>0&&n<=5000)&&cols*rows<=5000,'请填写正整数，最多 5000 格。');
  restart(G.grid(scan,dir,auto?undefined:cols,auto?undefined:rows,auto||$('fit').checked))
 }
 on('reset',()=>recut(false));on('auto',()=>recut(true));
 on('layout',()=>{$('setup').hidden=!$('setup').hidden});
 $('dir').onchange=guard(()=>{try{recut(true,$('dir').value)}finally{controls()}});
 $('tone').onchange=guard(()=>{
  const next=$('tone').value;
  if(grid.cells.some(c=>G.readings(c).length||c.pp||c.forms||c.near)&&!confirm('改变底色会清除旧 OCR 和字模候选，保留手工记录和原图。继续？')){controls();return}
  for(const c of grid.cells){delete c.a;delete c.model;delete c.s;delete c.s2;delete c.lang;delete c.forms;delete c.face;delete c.pp;delete c.near}
  delete grid.lines;grid.tone=next;scan=G.scan(src,next);touch();geometry();render();
  msg(next==='white'?'原图保持黑底，识别和字形比较使用反色副本。':'已按浅底深字读取。')
 });
 $('lang').onchange=()=>{grid.lang=$('lang').value;touch();msg('整段和双读使用所选模型。增强识别可混读简繁，已有文字不转换。')};
 on('plus',()=>{fitted=false;scale(zoom*1.4)});on('minus',()=>{fitted=false;scale(zoom/1.4)});on('zoom',()=>{fitted=true;fitView()});
 for(const k of ['free','frame','line','add'])on(k,()=>drawMode(mode===k?'':k));
 on('pop',()=>{
  if(grid.free&&grid.rows>1&&confirm('移除最后一个字框及其记录？')){
   G.invalidate(grid,grid.rows-1,1);grid.cells.pop();grid.rows--;
   if(grid.ends&&--grid.ends[grid.ends.length-1]===grid.ends.at(-2))grid.ends.pop();
   at=Math.min(at,grid.rows-1);touch();geometry();render();reveal(false)
  }
 });
 function applyFrame(b){
  const [x,y,r,bot]=b,ww=r-x,hh=bot-y;
  need(ww>=3&&hh>=3,'框太小。请放大后重新拖框。');
  if(mode==='free'){
   if(restart({free:true,cols:1,rows:1,cells:[{b}]}))drawMode('add');else drawMode('');
   return
  }
  if(mode==='add'){
   need(grid.cells.length<5000,'本段最多 5000 格。');
   need(grid.rows<4601,'字框已达到保存上限。');
   comparison=null;delete grid.lines;grid.cells.push({b});at=grid.rows++;if(grid.ends)grid.ends[grid.ends.length-1]=grid.rows;features.push(G.sample(scan,b));controls();touch();render();reveal(false);return
  }
  const isLine=mode==='line',num=isLine?grid.rows:1,first=isLine?Math.floor(at/num)*num:at,vert=grid.dir==='v';
  need((vert?hh:ww)>=num*2,'所框范围太窄，请拖出完整的一列或一行。');
  const targets=grid.cells.slice(first,first+num);
  if(targets.some(c=>c.ok||c.pp||c.forms||c.near||G.readings(c).length||c.r||c.t||c.note||c.alt)&&!confirm('改框会撤回相关字样、OCR、字模及同组增强候选。对照稿、试读和校记保留并标疑，需按新字框重核。继续？')){drawMode('');return}
  targets.forEach((c,j)=>{
   const boundary=k=>Math.round(k*(vert?hh:ww)/num);
   c.b=vert?[x,y+boundary(j),r,y+boundary(j+1)]:[x+boundary(j),y,x+boundary(j+1),bot];
   if(c.ok||c.pp||G.readings(c).length||c.r||c.t||c.note||c.alt)c.flag=true;
   delete c.ok;delete c.a;delete c.model;delete c.s;delete c.s2;delete c.lang;delete c.forms;delete c.face
  });
  G.invalidate(grid,first,num);touch();geometry();drawMode('');render();reveal(false)
 }
 function point(e){
  const rect=map.getBoundingClientRect();
  return [Math.max(0,Math.min(w,Math.round((e.clientX-rect.left)*w/rect.width))),Math.max(0,Math.min(h,Math.round((e.clientY-rect.top)*h/rect.height)))]
 }
 function rect(e){
  const [x,y]=drag,[r,b]=point(e);return [Math.min(x,r),Math.min(y,b),Math.max(x,r),Math.max(y,b)]
 }
 map.onpointerdown=e=>{
  skipAfterDraw=false;if(!mode||e.button!==0)return;
  e.preventDefault();map.setPointerCapture(e.pointerId);drag=point(e)
 };
 map.onpointermove=e=>{
  if(!drag)return;
  const [x,y,r,b]=rect(e),mark=$('mark');mark.hidden=false;
  Object.assign(mark.style,{left:x*100/w+'%',top:y*100/h+'%',width:(r-x)*100/w+'%',height:(b-y)*100/h+'%'})
 };
 map.onpointercancel=()=>{drag=null;$('mark').hidden=true};
 map.onpointerup=guard(e=>{
  if(mode&&drag){skipAfterDraw=true;const b=rect(e);map.onpointercancel();applyFrame(b)}
 });
 map.onclick=e=>{
  if(mode||skipAfterDraw)return;
  const [x,y]=point(e);
  const k=grid.cells.findLastIndex(({b})=>b[0]<=x&&b[2]>x&&b[1]<=y&&b[3]>y);
  if(k>=0)select(k)
 };
 map.onkeydown=e=>{
  const v=grid.dir==='v',n=grid.free?1:grid.rows;
  const offset={ArrowDown:v?1:n,ArrowUp:v?-1:-n,ArrowLeft:v?n:-1,ArrowRight:v?-n:1}[e.key];
  if(offset){e.preventDefault();select(at+offset)}
 };
 on('prev',()=>select(at-1));on('next',()=>select(at+1));
 on('doubt',()=>{
  for(let n=1;n<grid.cells.length;n++){
   const k=(at+n)%grid.cells.length;
   if(uncertain(grid.cells[k])){select(k);return}
  }
  msg('没有其他标疑、缺字、试读或对照分歧。')
 });
 on('alternate',()=>{
  for(let step=1;step<=grid.cells.length;step++){
   const k=(at+step)%grid.cells.length;
   if(alternate(grid.cells[k])){select(k);msg('有备选，未标弱读。请对照原字和前后文，点选候选只会放入试读。');return}
  }
 });
 function listToggle(){$('list').hidden=!$('list').hidden;$('import').hidden=true;list();reveal(false)}
 on('strip',listToggle);
 on('ref',()=>{
  $('import').hidden=!$('import').hidden;$('list').hidden=true;
  if($('import').hidden)return;
  $('spec').textContent=grid.ends?'从右到左，每列一行。各列格数为 '+grid.ends.map((v,j)=>v-(grid.ends[j-1]||0)).join('、')+'。缺字 □，空位 _。':(grid.free?'按手框顺序放在一行':grid.dir==='v'?'从右到左，每列另起一行':'从上到下，原行换行')+'。共 '+grid.cols+' 行，每行 '+grid.rows+' 格。缺字 □，空位 _，标点占格。';
  $('input').value=grid.cells.some(c=>c.r)?grid.cells.map((c,k)=>(k&&G.position(grid,k)[1]===1?'\n':'')+(c.r||'□')).join(''):'';
  $('input').focus()
 });
 on('hide',()=>{$('import').hidden=true});
 on('apply',()=>{
  const row=G.reference($('input').value,grid.cols,grid.rows,grid.ends);
  if(grid.cells.some(c=>c.r)&&!confirm('替换本段的对照稿？人工字样、试读和校记不变。'))return;
  row.forEach((c,k)=>grid.cells[k].r=c);
  $('import').hidden=true;touch();select(Math.max(0,row.indexOf('□')));msg('对照稿已对位。请抽查每列的首尾字，发现错位请修正空位。')
 });
 $('use').onchange=context;
 $('trial').oninput=e=>{
  if(e.isComposing)return;
  const s=e.target.value.trim();
  if(s&&!G.safe(s)){msg('试读限一个字，空白表示暂不补。',true);e.target.value=focused().t||'';return}
  focused().t=s;touch();context();mapDraw();list()
 };
 $('trial').oncompositionend=()=>$('trial').dispatchEvent(new Event('input'));
 $('alt').oninput=e=>{focused().alt=e.target.value;touch();context()};
 $('note').oninput=e=>{focused().note=e.target.value;touch();context()};
 $('flag').onchange=e=>{focused().flag=e.target.checked;touch();mapDraw()};
 on('collect',()=>{
  const s=$('verified').value.trim();need(G.safe(s),'请在「据图核字」填入原图中能确认的一个字。');
  need(features[at],'墨迹过少，无法作为字样。请先检查取图范围或拓片底色。');
  if(!confirm('据原图确认「'+s+'」可辨，并作为本项目字样？只靠语境推测的字请留在试读。'))return;
  focused().ok=s;focused().flag=false;touch();render();msg('本字已收入本项目字样。未改动正文。')
 });
 on('revoke',()=>{delete focused().ok;touch();render();msg('已撤回这个字样。原图与其他读数仍保留。')});
 async function lock(fn,stop=false){
  need(!pending,'请稍候。');pending=true;$('body').inert=true;
  for(const id of ['keep','open','cancel','export','txt'])$(id).disabled=true;$('stop').hidden=!stop;
  try{await fn()}finally{
   pending=false;$('body').inert=false;
   for(const id of ['keep','open','cancel','export','txt'])$(id).disabled=false;$('stop').hidden=true;job=null
  }
 }
 on('others',()=>lock(async()=>{
  const project=C.all(book).filter(x=>x.u!==u&&x.u.han?.cells.some(c=>c.ok));
  if(!project.length){msg('本项目其他段还没有人工字样。可先在清楚的字上「据图核字」。');return}
  let page=null,cv=null;const found=[];
  for(const x of project){
   if(x.p!==page){
    msg('正在本机查看图 '+(x.i+1)+' 的字样…');
    cv=x.p===p?leaf:await host.sheet(x.p);page=x.p
   }
   const prior=x.u.han;
   if(cv.width!==prior.pw||cv.height!==prior.ph)continue;
   const clip=crop(cv,x.u),data=G.scan(clip,prior.tone),budget={left:Math.max(clip.width*clip.height*2,2000000)};
   for(const [k,c] of prior.cells.entries()){
    if(!c.ok)continue;
    const f=G.sample(data,c.b,budget);
    if(f)found.push({f,ch:c.ok,small:picture(clip,c.b,72),type:'已核',label:'图 '+(x.i+1)+' · 段 '+(x.p.units.indexOf(x.u)+1)+' · '+place(prior,k)});
    if(found.length>=800)break
   }
   clip.width=0;if(found.length>=800)break
  }
  extra=found;visual();msg('载入其他段的 '+extra.length+' 个人工字样。每次最多取前 800 个，悬停看出处。')
 }));
 async function fullOCR(){
  if(grid.cells.some(c=>c.a)&&!confirm('整段识别会更新该路 OCR，未对准的格留空。逐格双读和手工记录不变。继续？'))return;
  await lock(async()=>{
   job=new AbortController();
   const model='chi_'+grid.lang+(grid.dir==='v'?'_vert':'');
   const [out]=await FrakturEngine.run(forOCR(src,grid.tone),{models:[model],glyphBoxes:true,signal:job.signal,progress:s=>msg(s)});
   const placed=G.align(grid,out);
   need(placed.size,'没有可对位的单字，原读数保留。请尝试逐格双读或手框。');
   grid.cells.forEach((c,k)=>{if(placed.has(k)){c.a=placed.get(k);c.model=model}else{delete c.a;delete c.model}});
   touch();render();msg('已对位 '+placed.size+' / '+grid.cells.length+' 格。对位数不代表认对的字数。可再逐格双读。')
  },true)
 }
 async function dualOCR(single){
  const todo=single?[at]:grid.cells.flatMap((c,k)=>c.ok||c.r==='_'||!features[k]?[]:[k]);
  need(todo.length&&(!single||features[at]),'未找到待识别的墨迹，请检查字框、底色或已核状态。');
  if(!single&&!confirm('将逐格调用两个本机模型，共 '+todo.length+' 格。跳过空位和已核字，更新逐格读数。可以随时停止并保留已完成的格。'))return;
  await lock(async()=>{
   job=new AbortController();let done=0,mapped=0,same=0;
   const models=grid.lang==='tra'?['chi_tra','hant']:['chi_sim','hans'];
   try{
    for(const k of todo){
     if(job.signal.aborted)break;
     msg('逐格双读 '+(done+1)+' / '+todo.length+'　'+where(k)+' · 已有读数 '+mapped+' 格');
     const c=grid.cells[k],b=c.b,side=Math.max(b[2]-b[0],b[3]-b[1]);
     // 模型本身还会放大输入。大字先缩至 42 像素，避免孤字被拆成部件。只在两路皆空时换尺寸。
     const attempt=async size=>{
      const pic=forOCR(cut(src,b,size/side),grid.tone);
      const pair=await FrakturEngine.run(pic,{models,singleGlyph:true,signal:job.signal});
      return pair.map(o=>G.safe(o.text.trim())?o.text.trim():'')
     };
     let [a,z]=await attempt(side>=80?42:Math.max(side,54));
     if(!a&&!z&&side>=80)[a,z]=await attempt(68);
     done++;
     if(a||z){
      c.s=a;c.s2=z;c.lang=grid.lang;mapped++;if(a&&a===z)same++;touch()
     }
    }
   }catch(e){if(e.name!=='AbortError')throw e}
   finally{render()}
   const result=single?(mapped?'逐格读数已列出，点选可试读。':'未得到单字读数，旧记录保留。请改框或留缺。'):
    '已处理 '+done+' 格，取得读数 '+mapped+' 格，两路同字 '+same+' 格。读法一致也需核图。';
   msg((job.signal.aborted?'已停止。':'')+result)
  },true)
 }
 // 先在副本完成分列和识别。空页、取消及模型错误均不改动当前记录。
 const precision=h=>$('grade').value==='fine'||$('grade').value==='auto'&&!!h.ends&&h.rows<=120;
 const localLines=!!document.querySelector('meta[name="local-cursive"]');
 $('cursive').title+=localLines?' 仅将各列图像交给本机笔脉。':' 直接打开时仅比较字格。';
 on('page',()=>readPage(false));on('cursive',()=>readPage(true));
 on('picture',()=>readPage(false,'choose'));on('plain',()=>readPage(false,'plain'));
 async function readPage(joined,route='auto'){
  const choose=route==='choose';
  if(!choose&&!discard())return;
  await lock(async()=>{
   job=new AbortController();msg('正在按原图寻找竖排文字和各列字距…');
   await new Promise(resolve=>setTimeout(resolve,0));job.signal.throwIfAborted();
   let page,illustrated=choose;
   if(choose){
    const groups=await HanPicture.find(src,job.signal,msg);
    job.signal.throwIfAborted();$('stop').hidden=true;
    page=await HanPicture.pick(d,src,groups,$('grade').value);
    if(!page||!discard()){msg('已取消选列，原字格未改动。');return}
    $('stop').hidden=false
   }else{
    page=HanPage.layout(HanPage.scan(src));
    if(route==='auto'&&whole&&!joined&&window.HanPicture){
     const result=await HanPicture.resolve(src,page,job.signal,msg);
     page=result.page;illustrated=result.detected
    }
   }
   if(!page.rows){msg('未检出可靠字列。保留原有字格。'+(illustrated?'可点「图谱分栏」补列，或在「调整切格」中用普通分栏识读。':'请检查方向或尝试手框。'),true);return}
   const fine=precision(page),kind=fine?'精读':'快速';
   msg('已找到 '+page.ends.length+' 列、'+page.rows+' 格。载入本机'+kind+'模型…');
   let readings,summary='';
   if(joined){
    const result=await HanLines.run(src,page,G.scan(src,page.tone),job.signal,s=>msg(s),fine,localLines?HanLines.local:null);
    Object.assign(page,result.page);readings=result.readings;
    summary='多切 '+page.lines.filter(a=>a.options.length>1).length+' 列，笔脉 '+page.lines.filter(a=>a.raw).length+' 列。'+(result.failed?'本机模型中断，其余用字格。':!localLines?'启用笔脉请用「启动草书整列版」。':'')
   }else readings=await HanEnhance.run(src,page,job.signal,(k,n)=>msg(kind+'　'+k+' / '+n+' 格 · '+page.ends.length+' 列 · 可停止'),fine);
   job.signal.throwIfAborted();
   let total=0,weak=0;
   readings.forEach((v,k)=>{if(v){page.cells[k].pp=v;total++;if(v.weak)weak++}});
   const next={...grid,...page,dir:'v',free:true,cols:1};
   if(!joined)delete next.lines;

   const fresh=G.scan(src,next.tone);
   let detail;
   try{
    const n=await HanStudy.lookup(fresh,next,job.signal,(k,n)=>msg('逐格检索篆隶草　'+k+' / '+n+' 格'));
    detail='字形 '+n+' 格。'
   }catch(e){job.signal.throwIfAborted();detail='字形检索未完成。'+e.message}
   job.signal.throwIfAborted();C.validateHan({...u,han:next},p.n,sha);
   grid=next;scan=fresh;at=0;touch();geometry();drawMode('');render();
   fitted=true;fitView();$('setup').hidden=true;
   const more=page.cells.filter(alternate).length;
   msg((whole?'整页':'本段')+'完成 · '+(illustrated?'图谱分栏 · ':'')+kind+' · '+page.ends.length+' 列 '+page.rows+' 格，候选 '+total+' 格，其中弱读 '+weak+' 格。'+(more?'另有 '+more+' 格未标弱读但有备选。':'')+detail+summary+(illustrated?'请核对列序、漏列和夹注。':'请先核对列序和字框。'))
  },true)
 }
 on('enhance',async()=>{
  const ready=grid.cells.map((c,k)=>c.r!=='_'&&!c.ok&&!!features[k]);
  need(ready.some(Boolean),'没有可复读的墨迹，请检查字框和纸墨底色。');
  if(grid.cells.some((c,k)=>ready[k]&&c.pp)&&!confirm('重新识别本段会替换未核字的增强候选，清除整列候选。其他读数、试读和人工记录保留。继续？'))return;
  await lock(async()=>{
   job=new AbortController();msg('正在本机载入增强模型，首次稍慢…');
   const guesses=await HanEnhance.run(src,grid,job.signal,(k,n)=>msg('增强识别　'+k+' / '+n+' 格 · 按相邻字框复读'),precision(grid));
   let total=0,weak=0;
   delete grid.lines;
   guesses.forEach((pp,k)=>{
    if(!ready[k])return;
    if(pp){grid.cells[k].pp=pp;total++;if(pp.weak)weak++}
    else delete grid.cells[k].pp
   });
   touch();render();
   msg('已复读 '+ready.filter(Boolean).length+' 格，列出候选 '+total+' 格，其中弱读 '+weak+' 格。弱读留缺，点候选可试读。')
  },true)
 });
 on('one',()=>dualOCR(true));on('batch',()=>dualOCR(false));on('all',fullOCR);on('stop',()=>job?.abort());
 const name=()=>host.base()+'_图'+(i+1)+'_段'+(p.units.indexOf(u)+1);
 on('png',async()=>{
  const c=focused(),s=name()+'_字'+(at+1)+'_'+(c.b[0]+ox)+'_'+(c.b[1]+oy)+'.png';
  const blob=await new Promise(resolve=>cut(src,c.b).toBlob(resolve));need(blob,'无法取得原字图。');host.save(blob,s)
 });
 function check(){
  need(host.active().u===u&&host.active().p===p&&host.book.files[p.file].sha===sha,'当前段已改变，请重开。');
  C.validateHan({...u,han:grid},p.n,sha)
 }
 on('export',()=>{check();host.download(G.csv(grid),name()+'_字格.csv')});
 on('txt',()=>{
  check();
  const lines=read=>grid.cells.map((c,k)=>{
   const start=!k||G.position(grid,k)[1]===1,prev=grid.cells[k-1],next=grid.cells[k+1];
   const open=c.mini&&(start||c.mini!==prev?.mini),close=c.mini&&(!next||c.mini!==next.mini||G.position(grid,k+1)[1]===1);
   return (k&&start?'\n':'')+(open?'〔'+G.side(c)+'〕':'')+(read(c)||'　')+(close?'〔行止〕':'')
  }).join('');
  const notes=grid.cells.flatMap((c,k)=>c.t||c.note||c.flag||c.alt||c.forms||c.pp?[where(k)+'　'+[c.flag?'存疑':'',c.t?'试读「'+c.t+'」':'',c.alt,c.pp?(c.pp.engine==='server'?'精读·':'快速·')+(c.pp.weak?'增强弱读 ':'增强候选 ')+[...c.pp.chars].join('／'):'',c.forms?'字模 '+c.face+' '+c.forms:'',c.note].filter(Boolean).join('　')]:[]);
  host.download([name(),'SHA-256 '+sha,'人工字样稿 · 未核处以 □ 表示',lines(c=>c.ok||'□'),'对照稿 · 未经核定',lines(c=>c.r==='_'?'　':c.r||'□'),'整段 OCR 候选',lines(c=>c.a||'□'),'逐格甲候选',lines(c=>c.s||'□'),'逐格乙候选',lines(c=>c.s2||'□'),'增强首选 · PP-OCRv5 · 弱读留缺，详见逐字校记',lines(c=>c.pp&&!c.pp.weak?G.lead(c):'□'),'试读预览 · 未核的底字含对照稿或 OCR',lines(c=>c.ok||(c.t?'〔推读·'+c.t+'〕':G.read(c))),'逐字校记',notes.join('\n')].join('\n\n'),name()+'_逐字对照.txt')
 });
 function keep(supplyNow){
  check();const c=focused();
  if(supplyNow){
   need(supply&&u.text===base&&G.safe(c.t)&&c.note?.trim(),'请先选中校读稿里的一个 □ 或〔缺〕，并填写试读和依据。');
   const why=where(at)+'，原图字框 '+c.b.map((n,j)=>n+(j%2?oy:ox)).join(',')+'。'+c.note.trim().replace(/[\r\n]+/g,' ');
   need(why.length<=360,'推读依据过长，请将本格校记缩短至 300 字以内。');
   if(!confirm('将 '+where(at)+' 的「'+c.t+'」登记为推读？请先核对所选处「'+base.slice(Math.max(0,start-9),end+9)+'」。'))return;
   C.conjecture(book,u,start,end,c.t,why)
  }
  const changed=dirty||!u.han;
  if(changed){
   u.han=grid;
   C.log(book,u,'保留逐字校读 · '+grid.cells.length+' 格，人工字样 '+grid.cells.filter(a=>a.ok).length+' 个')
  }
  if(changed||supplyNow)host.touch();
  close();host.loadEditor();host.tell(supplyNow?'已登记推读并保留字格，请保存项目。':'已保留逐字记录，未改正文。请点顶栏「保存项目」下载 .fedit。')
 }
 $('send').hidden=!supply;on('send',()=>keep(true));on('keep',()=>keep(false));on('cancel',cancel);
 on('open',()=>{cancel();if(!d.open)host.openSource()});
 d.oncancel=e=>{e.preventDefault();if(mode)drawMode('');else cancel()};
 $('source').textContent=book.title+' · 图 '+(i+1)+' · 段 '+(p.units.indexOf(u)+1);$('source').title=sha;
 d.showModal();window.addEventListener('beforeunload',leave);
 try{
  map.width=w;map.height=h;geometry();render();fitView();resize.observe(stage);
  if(u.han&&grid.cells.some(v=>v.near||v.pp))HanStudy.ensure().then(()=>{if(d.open)study()}).catch(report);
  if(!u.han)$('setup').hidden=false;
  else if(grid.rows<=40&&grid.cols===1&&!grid.free)listToggle();
  msg(u.han?'已载入逐字记录。红框为当前字，棕框为疑字，绿框为已核字样。':'竖排可直接自动分列识别。已有合适字框可点「增强识别」。残字和连笔请核图。')
 }catch(e){close();throw e}
}
async function practice(){
 const lines=['春風吹過小橋東','春風吹過小橋西','橋下清泉流入溪','橋邊細柳映長堤','一葉輕舟隨水去','一葉輕舟載月歸'];
 const w=lines.length*90,h=lines[0].length*84,cv=canvas(w,h),ctx=cv.getContext('2d');
 ctx.fillStyle='#f6f1e3';ctx.fillRect(0,0,w,h);ctx.font='63px "KaiTi","SimSun",serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#26251f';
 lines.forEach((s,i)=>[...s].forEach((ch,j)=>ctx.fillText(ch,w-(i+.5)*90,(j+.52)*84)));
 const file=await new Promise(r=>cv.toBlob(r)),sha=await C.digest(await file.arrayBuffer()),p=C.newPage(0),u=p.units[0];
 const grid=G.grid(G.scan(cv),'v',lines.length,lines[0].length,false);
 const sample=lines.slice();sample[0]=sample[0].replace('風','□');sample[4]=sample[4].replace('舟','□');
 [...sample.join('')].forEach((c,i)=>{grid.cells[i].r=c});
 u.han={v:1,id:u.id,sha,page:1,box:u.box.slice(),w,h,pw:w,ph:h,lang:'tra',tone:'ink',...grid};
 u.text=sample.join('\n');
 const b={v:1,title:'小橋 · 中文逐字练习',edition:'自拟练习，非史料',pages:[p],files:[{name:'小橋练习.png',type:'png',size:file.size,sha}],terms:'',log:[]};
 return {b,files:[file]}
}
window.HanProof={open,practice};
})();

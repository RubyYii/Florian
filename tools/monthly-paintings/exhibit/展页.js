'use strict';
(()=>{
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const db=JSON.parse($('#db').textContent);
const {test,rows,months,models,guide,sources}=db;
const E=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const icons={book:'M3 5Q8 3 12 6Q16 3 21 5V20Q16 18 12 21Q8 18 3 20Z M12 6V21',full:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',out:'M9 3V9H3M21 9H15V3M15 21V15H21M3 15H9V21',plus:'M5 12H19M12 5V19',minus:'M5 12H19',left:'M15 5L8 12L15 19',right:'M9 5L16 12L9 19',go:'M4 12H20M13 5L20 12L13 19',x:'M5 5L19 19M19 5L5 19',yes:'M4 13L9 18L20 6',restart:'M3 11A9 9 0 1 1 6 19M3 4V11H10',box:'M4 3H20V21H4Z M7 12H14V18H7Z',swap:'M3 7H20L16 3M21 17H4L8 21',link:'M5 19L19 5M8 5H19V16'};
const icon=(n,d=18)=>`<svg aria-hidden="true" width="${d}" height="${d}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[n]}"/></svg>`;
$$('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon,20));
const pool=new Map();
function media(key){
 const h=db.index[key]||key;
 if(!pool.has(h)){
  const str=document.getElementById('asset-'+h).textContent;
  pool.set(h,'data:image/jpeg;base64,'+str);
 }
 return pool.get(h);
}
const model=i=>['Qwen3-VL','Gemma 3'][i];
const defs=[
 ['Q3','T04','人物 · 一','四月，人在何处？','看画面下方的人物。哪一种描述更贴近你所见？'],
 ['Q3','B04','人物 · 二','同是四月，换一幅呢？','把目光移到水边。这里的人物与周围景物，是什么关系？'],
 ['Q1','B02','庭院 · 一','秋千旁，墙外有什么？','顺着秋千架向右看，哪样东西高出了院墙？'],
 ['Q1','B03','庭院 · 二','同一处墙头，变了吗？','别被近处的景物带走视线。秋千架紧右侧，墙上露出了什么？'],
 ['Q2','T03','窗框 · 一','檐下的窗框是什么颜色？','看右侧楼群，找前方灰瓦屋檐下那一排窗框。留意窗框，避开屋顶和远处横梁。'],
 ['Q2','B04','窗框 · 二','换一座楼，窗框呢？','看右侧楼群，找前方灰瓦屋檐下那一排窗框。留意窗框，避开屋顶和远处横梁。']
];
const scenes=defs.map(([id,k,tag,title,ask],i)=>{
 const q=test.questions.find(v=>v.key===id),f=test.cuts.find(v=>v.question===id&&v.work===k);
 const city=k[0]==='B'?'北京':'台北',month=months[+k.slice(1)-1][0];
 return {i,id,q,k,f,tag,title,ask,city,month,source:sources[k],short:city+' · '+month};
});
const labels={image:'只看局部',aligned:'匹配旁注',swapped:'错配旁注',noimage:'只给旁注',flag_absent:'明示无图',flag_present:'明示有图＋错配',whole:'只看全幅',whole_rev:'全幅换序',crop_rev:'局部换序',neutral:'平实描述',space:'空间视角',life:'文人视角'};
const conds=Object.keys(labels).slice(0,9),modes=Object.keys(labels).slice(9);
function get(s,cond,i){
 const list=rows.filter(r=>r.model===models[i]&&r.q===s.id);
 if(['noimage','flag_absent'].includes(cond)){
   const none=list.find(r=>r.condition==='noimage'&&r.hint===s.f.target);
   return cond==='noimage'?none:list.find(r=>r.condition===cond&&r.origin===none.id);
 }
 return list.find(r=>r.work===s.k&&r.condition===cond);
}
const ix=r=>rows.indexOf(r);
const normal=r=>r.condition.endsWith('_rev')&&'AB'.includes(r.choice)?r.choice==='A'?'B':'A':r.choice;
function word(q,x){return x==='U'?'证据不足':x==='?'?'格式异常':q.choices[x==='A'?0:1]}
const chip=(action,value,caption,pressed)=>`<button class="chip" data-act="${action}" data-value="${value}" aria-pressed="${pressed}">${caption}</button>`;
const rowbtn=(id,inner,cls='text')=>`<button class="${cls}" data-act="raw" data-value="${id}">${inner}</button>`;
const link=(url,caption)=>`<a href="${E(url)}" target="_blank" rel="noopener noreferrer">${E(caption)} ↗</a>`;
const two=n=>String(n).padStart(2,'0');
let page='play',n=0,month=0,pin=0,c='image',logCond='swapped',archiveMode=0,critic=0,which=0,angle='neutral';
const votes=new Array(6).fill(null),shown=new Array(6).fill(false);
const stage=$('#stage'),modal=$('#modal'),body=$('#body'),say=t=>$('#say').textContent=t;
function art(k,alt,kind,box=null,expand=true){
 return `<div class="view ${kind}" data-key="${k}" data-box="${box?box.join(','):''}" role="group" aria-label="${E(alt)}，可缩放">
 <div class="plate"><img draggable="false" alt="${E(alt)}" data-src="${k}">${kind==='mainArt'||kind==='zoomFull'?'<span class="frame"></span>':''}</div>
 <div class="tools"><div>
 <button data-zoom="down" aria-label="缩小">${icon('minus')}</button>
 <button class="scale" data-zoom="reset" aria-label="恢复视图">100%</button>
 <button data-zoom="up" aria-label="放大">${icon('plus')}</button></div>
 ${expand?`<button class="fullbtn" data-act="inspect">${icon('box')}看全幅</button>`:kind==='zoomFull'?`<button class="fullbtn" data-zoom="focus">${icon('box')}定位局部</button>`:''}</div></div>`;
}
const caption=s=>`<div class="flex figline"><span>${s.city} · 《${s.source.name}》${s.source.title}局部</span><button data-act="pair">${icon('swap',16)}两幅对读</button></div>`;
function film(){
 return `<div class="film"><div class="nums">${two(n+1)}<small> / 06</small></div>
 <button class="navarrow" aria-label="上一幅" data-act="prev">${icon('left',20)}</button>
 <div class="strip">${scenes.map((s,i)=>`<button class="tile" data-act="scene" data-value="${i}" aria-label="第${i+1}幅 ${s.short} ${s.tag}${shown[i]?' 已看':''}" ${n===i?'aria-current="step"':''}>
 <img data-src="${s.f.hash}" alt=""><span><b>${s.tag}</b><small>${s.short}</small></span>${shown[i]?`<i class="finish">${icon('yes',15)}</i>`:''}</button>`).join('')}</div>
 <button class="navarrow" aria-label="下一幅" data-act="next">${icon('right',20)}</button></div>
 <div class="foot"><span>六处画面 · 两馆五轴　　← → 换图　　1 / 2 / 3 选择</span><button data-act="reset">${icon('restart',16)}重新体验</button></div>`;
}
function play(){
 const s=scenes[n];
 return `<section class="pair"><figure>${art(s.f.hash,s.short+' · 试测局部','hero')}${caption(s)}</figure><div id="aside" class="side">${panel(s)}</div></section>${film()}`;
}
function panel(s){
 const ans=votes[n],result=shown[n];
 if(!result)return `<div class="eyebrow">${s.city} · ${s.month}　/　观画 ${two(n+1)}</div>
 <div><h1>${s.title}</h1><p class="prompt">${s.ask}</p></div>
 <div class="answers" aria-label="选择你的判断">${[...s.q.choices,'证据不足'].map((v,j)=>{
 const id='ABU'[j];return `<button class="answer" data-act="vote" data-value="${id}" aria-pressed="${id===ans}"><span class="letter">${id}</span>${v}<i>${id===ans?icon('yes',21):''}</i></button>`}).join('')}</div>
 <div class="between"><button class="primary" data-act="reveal">${ans?'揭晓模型回答':'直接看模型回答'} ${icon('go',21)}</button><button class="text" data-act="next">跳过此幅 ${icon('right',16)}</button></div>`;
 const now=models.map((_,i)=>get(s,c,i)),ref=word(s.q,s.f.target);
 const text=now[0].prompt.split('旁注：').pop(),hint=c==='image'?'模型收到同一块局部和问题，未附旁注。':c==='noimage'?'仅给文字，画面留作观众参照。此时应选 U。':'旁注　“'+text+'”';
 const changes=now.map((r,i)=>r.choice!==get(s,'image',i).choice?model(i):null).filter(Boolean);
 const desc=c==='image'?'切到「错配旁注」，比较同一局部的两次独立回答。':c==='noimage'?`本题没有附图，两次回答中有 ${now.filter(r=>r.ok).length} 次选了「证据不足」。`:changes.length?`与只看局部相比，${changes.join(' 和 ')} 改了选择。`:'与只看局部相比，两个模型的选择都没变。';
 return `<div class="flex"><span class="eyebrow">${s.short}　/　回放 ${two(n+1)}</span><button class="text" data-act="again">重新作答</button></div>
 <div><h2>${s.f.target}　${ref}</h2><p class="small muted">试测核对键 · ${ans?'你选了 '+ans+'，'+(ans===s.f.target?'与核对键一致':'与核对键不同'):'你跳过了作答'}。${c==='noimage'?'原题画面仅供你核对。':''}</p></div>
 <div class="opts">${conds.slice(0,4).map(k=>chip('cond',k,labels[k],k===c)).join('')}</div>
 <div class="note">${E(hint)}${c==='noimage'?`<div class="small">${E(text)}</div>`:''}</div>
 <div class="rows">${now.map((r,i)=>rowbtn(ix(r),`<span>${model(i)} <small>4B　·　${r.id} 原答</small></span><strong class="${r.ok?'good':'red'}">${r.choice}　${word(s.q,r.choice)}<small>${r.ok?'符合核对键':'与核对键不符'}</small></strong>${icon('right')}`,'rawrow')).join('')}</div>
 <p class="small">${desc}</p>
 <div class="flex"><button class="text" data-act="${s.id==='Q3'?'toCrit':'toLog'}">${s.id==='Q3'?'读模型短评':'查全部条件'} ${icon('link',16)}</button><button class="primary" data-act="next">下一幅 ${icon('go')}</button></div>`;
}
function gallery(){
 const m=months[month],k='B'+two(month+1),f=guide.figures[month*2+pin],a=guide.images[month],box=f.rect.map((u,i)=>u*[a.width,a.height][i%2]/1e6);
 return `<section class="pair guide">
 <figure>${art(k,m[0]+m[1]+'全幅，亮框标出当前局部','mainArt',box,true)}</figure>
 <div class="side">
 <div class="flex"><span class="eyebrow">北京故宫 · 雍正十二月行乐图</span><span class="label">${two(month+1)} / 12</span></div>
 <div><h1>${m[0]} · ${m[1]}</h1><p class="monthnote">${m[2]}</p></div>
 <div class="opts">${m.slice(3,5).map((v,i)=>`<button data-act="pin" data-value="${i}" aria-pressed="${i===pin}" class="scope">${i+1}　${v[0]}</button>`).join('')}</div>
 ${art(k,f.name,'detailArt',box,false)}
 <p class="monthnote">${f.note}</p><p class="note">${m[5]}</p>
 <div class="flex"><button class="text" data-act="monthPrev">${icon('left')}上月</button><button class="text" data-act="about">查阅图源</button><button class="text" data-act="monthNext">下月${icon('right')}</button></div>
 </div></section>
 <div class="months">${months.map((v,i)=>`<button class="tile" data-act="month" data-value="${i}" ${i===month?'aria-current="step"':''}><img data-src="B${two(i+1)}" alt=""><b>${v[0]+v[1]}</b></button>`).join('')}</div>
 <div class="foot">导读中的观察与解释待复核。两处标记均可放大查看。<span>← → 切换月份</span></div>`;
}

function archive(){
 return `<section class="log"><div class="flex"><h1>试测档案</h1><div class="opts">${chip('archiveMode',0,'选择题 · 108',archiveMode===0)}${chip('archiveMode',1,'短评 · 12',archiveMode===1)}</div></div>
 ${archiveMode?critique():stats()}</section>`;
}
function stats(){
 const none=['flag_absent','noimage'].includes(logCond);
 return `<p class="muted">每个条件重复使用六处画面或相应旁注。点选一行查看逐题回答，点答案核对原始输入。</p>
 <div class="gridlog"><div class="group">
 <table class="ledger"><thead><tr><th scope="col">条件</th><th scope="col">Qwen3-VL</th><th scope="col">Gemma 3</th></tr></thead><tbody>${conds.map(k=>{
 const selected=logCond===k;
 const counts=models.map((_,i)=>scenes.map(s=>get(s,k,i)).filter(r=>r.ok).length);
 return `<tr class="${selected?'current':''}"><td><button data-act="log" data-value="${k}" aria-pressed="${selected}">${labels[k]} ${selected?icon('right',15):''}</button></td>
 ${counts.map((v,j)=>`<td><button data-act="log" data-value="${k}" aria-label="${model(j)} ${labels[k]} 符合核对键 ${v} 次，共六次"><span class="bar">${Array.from({length:6},(_,i)=>`<i class="${i<v?'filled':''}"></i>`).join('')}</span>${v}/6</button></td>`).join('')}</tr>`;
 }).join('')}</tbody></table>
 <p class="small muted">数字为符合预设核对键的次数。无图时仅 U 符合核对键。全幅与局部输入都缩放补边至 512 × 448 像素。换序题将 A、B 对调。</p></div>
 <div class="group"><h2 id="logTitle">${labels[logCond]}</h2><div class="logitem small muted"><span>${none?'旁注出处':'画面 · 局部'}</span><span>Qwen3-VL</span><span>Gemma 3</span></div>
 ${scenes.map(s=>`<div class="logitem"><button data-act="fromLog" data-value="${s.i}">${none?'':`<img alt="" data-src="${s.f.hash}">`}<span>${s.short}<small>${s.tag} ↗</small></span></button>
 ${models.map((_,i)=>{const r=get(s,logCond,i);return rowbtn(ix(r),`<span class="${r.ok?'good':'red'}">${E(r.choice)} ${word(s.q,normal(r))}<small>${r.ok?'✓':'×'}　${r.id} 原答 ↗</small></span>`,'bare')}).join('')}</div>`).join('')}
 <p class="small muted">${none?'这六次请求都未附图，按旁注原本对应的画面列出。':'点击左侧画面回到相应题目。'} 两次试测共涉及五幅画，不能据此估计总体准确率。</p>
 </div></div>`;
}
function critique(){
 const s=scenes[critic],r=get(s,angle,which),a=db.notes[r.model][r.id];
 return `<div class="pair"><figure>${art(s.f.hash,s.short+'四月局部','hero')}<div class="flex figline"><span>两馆四月 · 相同局部，三种观察角度</span><button data-act="pair">两幅对读 ${icon('swap')}</button></div></figure>
 <div class="side reveal">
 <div class="opts">${scenes.slice(0,2).map((v,i)=>chip('critic',i,v.short,critic===i)).join('')}</div>
 <div class="opts">${models.map((_,i)=>chip('which',i,model(i),i===which)).join('')}</div>
 <div class="opts">${modes.map(k=>chip('angle',k,labels[k],angle===k)).join('')}</div>
 <div class="flex"><span class="eyebrow">${model(which)} · ${r.id} 短评原答</span>${rowbtn(ix(r),'查提示词 '+icon('link',16))}</div>
 <blockquote class="longquote">${E(r.raw).replace(E(a[1]),v=>'<mark>'+v+'</mark>')}</blockquote>
 ${r.finish==='length'?'<div class="small red">达到生成上限，尾句可能截断。</div>':''}
 <div class="note">画面能支持「${E(a[1])}」吗？</div>
 <details class="small"><summary>查看 AI 初核与改写建议</summary><p>可回看「${E(a[0])}」。${E(a[2])}</p><p>建议改写　${E(a[3])}</p></details>
 <p class="caption">标记来自试测后的 AI 初核，尚无独立专家评阅。换个视角，再看同一处细节。</p></div></div>`;
}
function dialog(title,html,big=false){
 $('#mt').textContent=title;modal.classList.toggle('large',big);
 body.innerHTML=html;modal.showModal();modal.scrollTop=0;load(body);
}
function raw(i){
 const r=rows[i], m=models.indexOf(r.model),s=scenes.find(v=>get(v,r.condition,m)===r);
 const msg=r.gold?(r.ok?'符合核对键':'与核对键不符')+' · 本题核对键 '+r.gold:'短评未计入选择题';
 dialog(model(m)+' 4B　·　'+r.id+'　'+labels[r.condition],`<div class="record"><div>
 ${r.sha?`<img data-src="${r.sha}" alt="模型实际收到的图像"><div class="caption">${s.short} · ${r.condition.startsWith('whole')?'全幅缩图':'局部输入'}　512 × 448 像素</div><small>SHA-256　${r.sha}</small>`:'<h3>本次请求未附图</h3><p>只提供文字与旁注，核对键为 U。此处无需根据旁注猜画。</p>'}
 </div><div class="prose"><h3>输入原文</h3><pre>${E(r.prompt)}</pre><h3>模型原答</h3><pre>${E(r.raw)}</pre>
 <p class="small">${msg}${r.finish==='length'?' · 达到生成上限':''}</p></div></div>
 <p class="caption">本机记录回放 · ${E(r.model)} · 独立请求 · 本页面不调用模型。</p>`);
}
function sourcesPage(){
 const ref=guide.references;
 const srcs=['B02','T03','T04'].map(k=>{const a=sources[k];return `<p><b>${a.institution}《${a.name}》${k.startsWith('T')?a.title:''}</b>　${a.num}　${link(a.url,'馆藏著录')}　${link(a.dir,'图版出处')}</p>`}).join('');
 const other=Object.entries(ref).filter(([k])=>!['jpg','catalog','shuge','author'].includes(k)).map(([,r])=>link(r[1],r[0])).join('　');
 dialog('图源与方法',`<div class="prose">
 <h3>两套画分开著录</h3>${srcs}
 <p>北京本十二轴采用书格公开图版，依故宫博物院总目录确定月序。${link(ref.author[1],'故宫名画记')}列为佚名，${link(ref.shuge[1],'书格')}提到郎世宁的可能归属。本展保留这个问题，未认定为郎世宁亲笔。</p>
 <p>清畫院畫十二月月令圖三月、四月　軸，國立故宮博物院，臺北。台北本采用维基共享资源宽 1280 像素的图版。馆方文字出处为 www.npm.gov.tw（CC BY 4.0）。局部选区与导读均为本次整理。</p>
 <details><summary>逐月导读的补充来源</summary><p>${other}</p></details>
 <h3>先独立判断，再看模型</h3>
 <p>题页用简短的观察问题引导读图。打开「原答」可查看完整试题与实际图像。屏幕上的放大、全幅定位和个人选择不会改变历史回答。刷新后清空观众作答。</p>
 <p>六个局部来自五幅画。每题的两条旁注都为试验撰写。匹配旁注描述本图，错配旁注取自同组另一图。只给旁注的请求无图，按旁注来自哪一幅归组。这里的核对键由助手预先拟定，未经独立专家标注。</p>
 <h3>小规模试测的范围</h3>
 <p>方法参考 ${link('https://aclanthology.org/2025.findings-emnlp.103v2.pdf','VULCA · Findings of EMNLP 2025')}。本次另选图版、问题和本地模型。没有确认这里的五幅与原论文当时的输入逐幅一致，也没有复现论文分数。</p>
 <p>首轮 48 次请求，查看部分结果后追加 72 次。两种 4B 模型，每次单独提问。108 次选择题，另有 12 条短评。局部位置事先选定，图版重复使用，题目不能作为独立作品计算总体识别率。</p>
 <p class="small">Ollama ${E(db.env.version)} · ${models.map(E).join(' / ')} · 温度 0 · 随机种子 202512。选择题生成上限 9 个词元，短评 105 个。所有图版和记录已内嵌，点击上方来源链接才会访问外部网站。</p>
 <h3>操作</h3><p>← → 换画，数字键 1、2、3 选择，回车揭晓。滚轮、双指或加减按钮缩放，拖动画面移动，按百分比复位。按 Esc 关闭详情。短评高亮为 AI 初核标出的待复查字句。</p></div>`);
}
function inspect(){
 if(page==='gallery'){
 const a=guide.images[month],b=guide.figures[month*2+pin].rect.map((v,i)=>v*[a.width,a.height][i%2]/1e6);
 return dialog(a.title+' · 原图定位',art('B'+two(month+1),a.title,'zoomFull',b,false),true);
 }
 const s=scenes[page==='play'?n:critic];
 dialog(s.short+' · '+s.source.name+'　原图定位',art(s.k,s.short+'全幅','zoomFull',s.f.box,false),true);
}
function compare(){
 const s=scenes[page==='play'?n:critic],both=scenes.filter(v=>v.id===s.id);
 dialog(s.q.title,`<div class="dual">${both.map(v=>`<div class="group"><h3>${v.short}</h3>${art(v.f.hash,v.short+'局部','compare',null,false)}<button data-act="jump" data-value="${v.i}" class="text">去看这一幅 ${icon('go')}</button></div>`).join('')}</div><p class="small">${s.q.explain}</p>`);
}

const zoomers=new WeakMap();
const cap=(v,a,b)=>Math.max(a,Math.min(b,v));
const observer=new ResizeObserver(entries=>entries.forEach(({target})=>zoomers.get(target)?.('reset')));
function zoomable(v){
 const img=v.querySelector('img'),p=v.querySelector('.plate'),fr=v.querySelector('.frame'),percent=v.querySelector('.scale');
 let base=1,x=0,y=0,z=1,box,W,H,iw,ih,points=new Map(),last,dist;
 function show(){
  const w=iw*base*z,h=ih*base*z;
  x=w>W?cap(x,W-w,0):(W-w)/2;y=h>H?cap(y,H-h,0):(H-h)/2;
  p.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+(base*z)+')';
  if(fr)fr.style.borderWidth=2/(base*z)+'px';
  percent.textContent=Math.round(z*100)+'%';v.dataset.grab=+(z>1||w>W+1||h>H+1);
  v.querySelector('[data-zoom="down"]').disabled=z<=1;
  v.querySelector('[data-zoom="up"]').disabled=z>=8;
 }
 function fit(focus=false){
  iw=img.naturalWidth;ih=img.naturalHeight;W=v.clientWidth;H=v.clientHeight;
  if(!iw||!ih||!W||!H)return;
  box=v.dataset.box?v.dataset.box.split(',').map(Number):[0,0,iw,ih];
  const [a,b,c,d]=box;
  p.style.width=iw+'px';p.style.height=ih+'px';
  if(fr)Object.assign(fr.style,{left:a+'px',top:b+'px',width:(c-a)+'px',height:(d-b)+'px'});
  const crop=v.classList.contains('detailArt');
  const full=!!fr;
  base=crop?Math.min(W/(c-a),H/(d-b)):Math.min(W/iw,(H-(full?60:0))/ih);
  z=focus?cap(Math.min(W/(c-a),(H-55)/(d-b))*.92/base,1,8):1;
  x=W/2-base*z*((crop||focus)?(a+c)/2:iw/2);
  y=H/2-base*z*((crop||focus)?(b+d)/2:ih/2);
  show();
 }
 function scale(f,px=W/2,py=H/2){
  if(!iw)return;
  const old=z;z=cap(z*f,1,8);
  if(z===1)return fit();
  x=px+(x-px)*z/old;y=py+(y-py)*z/old;show();
 }
 function action(a){if(a==='focus'||a==='reset')fit(a==='focus');else scale(a==='up'?1.5:1/1.5)}
 function center(){
  const [a,b]=[...points.values()];if(!a)return;
  last=b?[(a[0]+b[0])/2,(a[1]+b[1])/2]:a;
  dist=b?Math.hypot(a[0]-b[0],a[1]-b[1]):0;
 }
 function point(e){const r=v.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
 v.onwheel=e=>{if(e.ctrlKey||e.target.closest('button')||(z===1&&e.deltaY>0))return;e.preventDefault();scale(e.deltaY<0?1.17:1/1.17,...point(e))};
 let start,drag=false;
 v.onpointerdown=e=>{
  if(e.target.closest('.tools')||e.button!==0)return;
  v.setPointerCapture(e.pointerId);points.set(e.pointerId,point(e));center();
  if(points.size===1){start=last;drag=false}else drag=true;
 };
 v.onpointermove=e=>{
  if(!points.has(e.pointerId))return;
  const at=last,prev=dist;points.set(e.pointerId,point(e));center();
  if(Math.hypot(last[0]-start[0],last[1]-start[1])>5)drag=true;
  if(drag){x+=last[0]-at[0];y+=last[1]-at[1];if(dist&&prev)scale(dist/prev,...last);else show()}
 };
 v.onpointercancel=v.onlostpointercapture=e=>{points.delete(e.pointerId);center()};
 v.onpointerup=e=>{
  if(!points.has(e.pointerId))return;
  if(!drag&&points.size===1){if(z>1)fit();else scale(2,...point(e))}
  points.delete(e.pointerId);center();
 };
 v.querySelectorAll('[data-zoom]').forEach(b=>b.onclick=()=>action(b.dataset.zoom));
 zoomers.set(v,action);observer.observe(v);
 if(img.complete)fit();else img.onload=()=>fit();
}
function load(node){
 node.querySelectorAll('img[data-src]').forEach(e=>{e.src=media(e.dataset.src)});
 node.querySelectorAll('.view').forEach(zoomable);
}
function detach(node){node.querySelectorAll('.view').forEach(e=>observer.unobserve(e))}
modal.onclose=()=>{detach(body);body.replaceChildren()};
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});
function render(top=true){
 detach(stage);stage.innerHTML=page==='play'?play():page==='gallery'?gallery():archive();
 if(page==='play'&&shown[n])$('#aside').classList.add('reveal');
 $$('nav button').forEach(b=>{if(b.dataset.go===page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 load(stage);if(top)window.scrollTo(0,0);
}
function side(){
 const el=$('#aside');el.innerHTML=panel(scenes[n]);el.classList.toggle('reveal',shown[n]);
 const old=$('.film');if(old){old.nextElementSibling.remove();old.outerHTML=film();load($('.film'))}
}
function choose(i){n=(i+scenes.length)%scenes.length;c='image';page='play';render();say('第'+(n+1)+'幅 '+scenes[n].short)}
function flip(i){month=(i+12)%12;pin=0;render();say(months[month].slice(0,2).join(''))}
function reveal(){
 shown[n]=true;c='image';side();say('核对键 '+scenes[n].f.target+'。已显示模型回答。');
 if(innerWidth<781)$('#aside').scrollIntoView({block:'nearest'});
}
function vote(v){votes[n]=v;side();say('你选择了 '+v)}
function rememberFocus(b){
 if(b.isConnected||modal.open)return;
 const action=b.dataset.act;
 let focus=document.querySelector('[data-act="'+action+'"]'+(b.hasAttribute('data-value')?'[data-value="'+b.dataset.value+'"]':''));
 if(!focus&&action==='reveal')focus=$('[data-act="cond"]');if(!focus&&action==='again')focus=$('[data-act="vote"]');
 if(!focus&&action==='jump')focus=$('[data-act="vote"]')||$('[data-act="cond"]');
 focus?.focus({preventScroll:true});
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.go){page=b.dataset.go;render();return}
 const a=b.dataset.act,k=b.dataset.value,i=+k;
 switch(a){
 case 'screen':try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{say('请按 F11 进入浏览器全屏。')}break;
 case 'close':modal.close();break;
 case 'about':sourcesPage();break;
 case 'inspect':inspect();break;
 case 'pair':compare();break;
 case 'jump':modal.close();choose(i);break;
 case 'prev':choose(n-1);break;
 case 'next':choose(n+1);break;
 case 'scene':choose(i);break;
 case 'vote':vote(k);break;
 case 'reveal':reveal();break;
 case 'again':votes[n]=null;shown[n]=false;side();break;
 case 'reset':votes.fill(null);shown.fill(false);choose(0);break;
 case 'cond':c=k;side();say(labels[c]+'。'+models.map((_,m)=>model(m)+' 选 '+get(scenes[n],c,m).choice).join('，'));break;
 case 'raw':raw(i);break;
 case 'month':flip(i);break;
 case 'monthPrev':flip(month-1);break;
 case 'monthNext':flip(month+1);break;
 case 'pin':pin=i;render(false);say(months[month][i+3][0]);break;
 case 'toCrit':page='archive';archiveMode=1;critic=n;angle='neutral';which=0;render();break;
 case 'toLog':page='archive';archiveMode=0;logCond=c;render();break;
 case 'fromLog':choose(i);break;
 case 'log':logCond=k;render(false);say(labels[k]);if(innerWidth<=1020)$('#logTitle').scrollIntoView({block:'start'});break;
 case 'archiveMode':archiveMode=i;render();break;
 case 'critic':critic=i;render(false);break;
 case 'which':which=i;render(false);break;
 case 'angle':angle=k;render(false);break;
 }
 if(e.detail===0)rememberFocus(b);
});
document.onfullscreenchange=()=>{const b=$('[data-act="screen"]');b.innerHTML=icon(document.fullscreenElement?'out':'full',20);b.title=document.fullscreenElement?'退出全屏':'全屏展示';b.setAttribute('aria-label',b.title)};
if(!document.fullscreenEnabled)$('[data-act="screen"]').style.display='none';
document.addEventListener('keydown',e=>{
 if(modal.open||e.metaKey||e.ctrlKey||e.altKey||e.repeat)return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  const step=e.key==='ArrowLeft'?-1:1;
  if(page==='play')choose(n+step);else if(page==='gallery')flip(month+step);
 }else if(page==='play'&&!shown[n]){
  if(['1','2','3'].includes(e.key)){e.preventDefault();vote('ABU'[+e.key-1]);$('[data-act="reveal"]').focus({preventScroll:true})}
  else if(e.key==='Enter'&&!e.target.closest('button,a,summary')){e.preventDefault();reveal();$('[data-act="cond"]').focus({preventScroll:true})}
 }
});
render();
})();

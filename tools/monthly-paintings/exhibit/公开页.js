'use strict';
(()=>{
const $=s=>document.querySelector(s),db=JSON.parse($('#db').textContent);
const E=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const modal=$('#modal'),votes=[null,null],modes=[0,0],seen=[false,false];
let n=0,zoom=false;
const sources='<p>清畫院畫十二月月令圖三月、四月　軸。國立故宮博物院，臺北，<a target="_blank" rel="noreferrer" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> @ www.npm.gov.tw</p>';
const link=(url,text)=>`<a href="${E(url)}" target="_blank" rel="noreferrer">${text} ↗</a>`;
function about(){
 $('#mt').textContent='图源与方法';
 $('#body').innerHTML=`<h3>两处画面，三种读法</h3>
 <p>先按画面选择，再查看匹配或错配的旁注。两句旁注均为观察练习撰写，未取自画上题字。题目与参考判断未经独立专家复核。</p>
 ${sources}
 ${db.map(a=>`<p>${a.title}　${E(a.number)}　${link(a.url,'馆藏著录')}　${link(a.source,'图版出处')}</p>`).join('')}
 <p>两幅图版取自维基共享资源的宽 1280 像素版本。本页只嵌入裁取的局部和等比缩小后补边的全幅预览，定位框用于帮助寻找局部。</p>
 <h3>关于这次展示</h3><p>读图方法参考 ${link('https://aclanthology.org/2025.findings-emnlp.103v2.pdf','VULCA · Findings of EMNLP 2025')}。这里展示的是两道观察题，不提供模型评分，作答只在当前页面保留。完整版的十二轴画廊、两馆对照及试测档案需用本地材料组装。</p>`;
 modal.showModal();
}
function picture(){
 const a=db[n],[l,t,r,b]=a.box;
 const f=$('#figure'),box=$('#locator'),img=$('#painting');
 img.src=zoom?a.thumb:a.crop;
 img.alt=a.title+(zoom?'全幅缩图与局部定位框':'画面局部');
 box.hidden=!zoom;
 Object.assign(box.style,{left:l+'%',top:t+'%',width:(r-l)+'%',height:(b-t)+'%'});
 $('#toggle').textContent=zoom?'返回局部':'看全幅定位';
 $('#toggle').setAttribute('aria-pressed',String(zoom));
 $('#caption').textContent='台北 · 清畫院畫十二月月令圖　'+a.title+(zoom?'全幅缩图':'局部');
 f.style.width=matchMedia('(max-width: 780px)').matches?'100%':'min(100%,'+$('.hero').clientHeight*8/7+'px)';
}
function panel(){
 const a=db[n],v=votes[n],j='AB'.indexOf(a.target),m=modes[n];
 const labels=['只看图','匹配旁注','错配旁注'],mark=m===1?j:1-j;
 const key=`<div class="eyebrow">台北 · ${a.title}　 /　看画作答</div>`;
 const explain=n?'在靠前的灰瓦檐下，沿着窗格看竖向细线。深浅会受图版和屏幕影响，单凭此处颜色无法确定颜料。':'顺着水平的栏杆向右看。栏杆上方能看到一深一浅两把伞，下方能看到桥面与支柱。';
 const actions=`<button class="text" data-do="next">换到${db[1-n].title}　→</button>`;
 $('#panel').innerHTML=key+(seen[n]?`
 <div><h2>${a.target}　${E(a.choices[j])}</h2><p class="prompt">${v?'你选择了 '+v+'，'+(v===a.target?'与参考判断一致。':'可以再回看画面。'):'参考判断 · 待独立复核'}</p></div>
 <div class="opts">${labels.map((k,i)=>`<button class="chip" data-note="${i}" aria-pressed="${m===i}">${k}</button>`).join('')}</div>
 <div class="note reading">${m?'“'+E(a.notes[mark])+'”':'只看画面，先找可以直接核对的细节。'}</div>
 <p class="exp">${m===2?'这句旁注描述了另一幅画。':''}${explain}</p>
 <div class="flex"><button class="secondary" data-do="again">重新作答</button>${actions}</div>`:`
 <div><h1>${n?'檐下的窗框是什么颜色？':'四月，人在何处？'}</h1><p class="prompt">${E(a.question)}</p></div>
 <div class="answers">${[...a.choices,'证据不足'].map((x,i)=>`<button class="answer" data-vote="${'ABU'[i]}" aria-pressed="${'ABU'[i]===v}"><span class="letter">${'ABU'[i]}</span>${E(x)}</button>`).join('')}</div>
 <div class="between"><button class="primary" data-do="show">${v?'核对我的判断':'直接看参考判断'}　→</button>${actions}</div>`);
}
function show(i){
 n=i;zoom=false;
 document.querySelectorAll('nav button').forEach((el,k)=>{if(k===i)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')});
 picture();panel();
}
$('#stage').innerHTML=`<div class="pair"><figure>
 <div class="view hero"><div id="figure"><img id="painting" width="512" height="448" alt=""><span id="locator" hidden></span></div>
 <button id="toggle" class="viewctl" data-do="zoom"></button></div>
 <figcaption class="figline" id="caption"></figcaption></figure><section class="side" id="panel" aria-live="polite"></section></div>
 <div class="foot quizfooter"><span>公开体验 · 两处局部　　← → 换画　　1 / 2 / 3 选择</span><button data-act="about">國立故宮博物院，臺北 · CC BY 4.0 · 图版说明 ↗</button></div>`;
$('[data-act="screen"]').textContent='⛶';$('[data-act="close"]').textContent='×';
if(!document.fullscreenEnabled)$('[data-act="screen"]').hidden=true;
document.onfullscreenchange=()=>{const b=$('[data-act="screen"]');b.title=document.fullscreenElement?'退出全屏':'全屏展示';b.setAttribute('aria-label',b.title)};
document.addEventListener('click',async e=>{
 const el=e.target.closest('button');if(!el)return;
 const d=el.dataset;
 if(d.act==='about')about();
 if(d.act==='close')modal.close();
 if(d.act==='screen'){
   try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
   catch{$('#say').textContent='可使用浏览器菜单进入全屏。'}
 }
 if(d.month!==undefined)show(+d.month);
 if(d.do==='zoom'){zoom=!zoom;picture()}
 if(d.do==='next'){show(1-n);window.scrollTo(0,0)}
 if(d.vote){votes[n]=d.vote;panel();if(!e.detail)$('[data-do="show"]').focus()}
 if(d.do==='show'){seen[n]=true;panel();if(!e.detail)$('[data-note="0"]').focus()}
 if(d.do==='again'){votes[n]=null;seen[n]=false;modes[n]=0;panel();if(!e.detail)$('[data-vote]').focus()}
 if(d.note!==undefined){modes[n]=+d.note;panel();if(!e.detail)document.querySelectorAll('[data-note]')[modes[n]].focus()}
});
document.addEventListener('keydown',e=>{
 if(modal.open||e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight')show(1-n);
 if(!seen[n]&&['1','2','3'].includes(e.key))document.querySelectorAll('[data-vote]')[+e.key-1].click();
});
show(0);
window.addEventListener('resize',picture);
})();

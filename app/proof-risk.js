// 离线校读的排序线索。两个模型共享训练偏差，读法相同并不证明原页如此。
// 只附加 alerts 与 rank。既不修改词框、原文或选择，也不推补空缺。
(() => {
 'use strict';
 const trim = s => s.normalize('NFC').replace(/^[\s.,;:!?„“"'‘’()\[\]{}]+|[\s.,;:!?„“"'‘’()\[\]{}]+$/gu,'');
 const fold = s => trim(s).toLowerCase().replaceAll('ſ','s');
 const valid = b => Array.isArray(b) && b.length===4 && b.every(Number.isFinite) && b[0]<b[2] && b[1]<b[3];
 const overlaps = (a,b) => a[0]<b[2] && b[0]<a[2] && a[1]<b[3] && b[1]<a[3];
 const words = r => [r.a,r.b].filter(v=>v && typeof v.text==='string');
 const initial = s => /^[„“]?\p{Lu}(?:h|r)?\.[,;:]?$/u.test(s) && !/^(?:Dr|Hr)\./.test(s);
 const name = s => /^\p{Lu}[\p{Ll}ſ]{2,}/u.test(trim(s)) &&
    !/^(die|das|den|der|des|dem|eine?|einer|von|und|auf|ein|aus|für|als|zur?|zum|mit|im|am|bei|oder|nach|vor|an|über|wie|durch|gegen|welche|sind|ist|sie|wird|nicht|auch|diese|unter|sein|wenn|aber|was|ich|man)$/u.test(fold(s));
 const prefix = s => /^(von|v|dr|herrn?|prof|hr|frau|frl|verleger|herausgeber|bearbeiter|autor)$/iu.test(trim(s));
 const pairs = {b:'hd',h:'b',d:'bv',n:'u',u:'n',f:'sk',s:'f',k:'f',v:'d',c:'e',e:'c',o:'a',a:'o'};
 // 只有页内确有相近的另一读法，才把普通的单个易混字母提出来。
 function alternate(key, freq) {
   if(key.length<3 || key.length>32 || freq.get(key)!==1 || !/^[a-zäöüß]+$/u.test(key))return '';
   for(let i=0;i<key.length;i++)for(const c of pairs[key[i]]||''){
     if(freq.has(key.slice(0,i)+c+key.slice(i+1)))return '同页近形词 · '+key[i]+' / '+c;
   }
   return '';
 }
 function cues(rows, learned, zones, h, language) {
   const prior = new Map(), freq = new Map();
   for(const v of learned||[]){
     if(typeof v?.from!=='string' || typeof v.to!=='string' || !v.to.trim() || v.from===v.to)continue;
     const key=trim(v.from); if(!key)continue;
     if(!prior.has(key))prior.set(key,new Set());
     prior.get(key).add(v.to);
   }
   const picked = rows.map(r=>{
     r.alerts=[];r.rank=2;
     const tokens=words(r), boxes=tokens.map(t=>t.box).filter(valid);
     if(zones && boxes.length && !boxes.some(b=>zones.some(z=>overlaps(b,z))))return [];
     for(const key of new Set(tokens.map(t=>fold(t.text))))freq.set(key,1+(freq.get(key)||0));
     return tokens;
   });
   for(let i=0;i<rows.length;i++){
     const r=rows[i], ts=picked[i]; if(!ts.length)continue;
     function flag(rank,label){
       r.rank=Math.min(r.rank,rank);
       if(!r.alerts.includes(label))r.alerts.push(label);
     }
     const before=picked[i-1]?.[0]?.text||'', after=picked[i+1]?.[0]?.text||'';
     if(r.gap || ts.length===1)flag(/\p{L}|\d/u.test(ts[0].text)?0:1,'仅一稿有此项，查断行或分词');
     else if(r.diff || ts[0].text!==ts[1].text){
       if(r.priority===0)flag(0,'重点近形字分歧');
       else if(fold(ts[0].text)===fold(ts[1].text))flag(1,'比较字形、大小写或标点');
       else flag(1,'两稿读法有别');
     }
     for(const text of new Set(ts.map(t=>t.text))){
       const key=trim(text), lower=fold(text), prev=prior.get(key);
       if(prev)flag(0,prev.size>1?'本书此读法有多种改读':'本书曾修改这一读法');
       if(/\p{Nd}/u.test(text)){
         const range=text.match(/(\d+)[–—-]+(\d+)/);
         if(/\p{L}/u.test(text))flag(0,'数字与字母混排');
         else if(/[٠-٩۰-۹０-９]{4}/u.test(text))flag(0,'可能是年份或页码');
         else if(range && +range[1]>+range[2])flag(0,'数字区间逆序，核对原页');
         else if(/(?:^|\D)[12]\d{3}(?!\d)/.test(text))flag(0,'可能是年份或页码');
         else flag(/\d{3,}/.test(text)||r.diff?0:1,'数字、编号或印页');
       }
       if(/^[IVXLCDMⅠ-Ⅻ]{2,}[.,)]?$/u.test(text)||/^(?:[IJlⅠ][.、)]|[Il|]{2,}[.,]?)$/.test(text))
         flag(1,'罗马数字或首字母');
       if(/[\p{Script=Cyrillic}\p{Script=Greek}]/u.test(text)&&/\p{Script=Latin}/u.test(text))
         flag(0,'不同字系混排');
       if(/\p{Ll}\p{Lu}/u.test(key)||/\p{L}[|<>«»‹›�_=]\p{L}|[<>�]/u.test(text))
         flag(0,'词中字形或排版异常');
       if(/^[\p{L}]{2,}(?:[-‐‑¬⸗=»]|\.{2,})$/u.test(text))flag(1,'疑似行尾断词，连读下行');
       if(/[†‡*]/u.test(text))flag(1,'可能有附注或脚注');
       if(language!=='deu')continue;
       if(initial(text))flag(1,'疑似首字母或缩写');
       else if(name(text)&&(initial(before)||prefix(before)||/['’]s\b/u.test(text)||
         (name(after)&&!/[.,;:!?]$/u.test(text)) || (name(before)&&!/[.,;:!?]$/u.test(before))))
         flag(1,'可能是姓名或专名');
       // 字组信号强于单字母命中。旧拼写与真实异文同样可能出现这些组合。
       if(/[ﬀ-ﬆꜲ-ꜽ]|ſ[ſsz]|ß|ẞ/u.test(text))flag(1,'核对连字、ß 或复合字形');
       if(/[ſs][aeiouäöü]ß(?=$|[et])/i.test(key))flag(0,'核对长短 s 与 ß / tz');
       if(/^[bh][aeiouäöü](?:[tdnm]|st)$/u.test(lower))flag(1,'短词首字 b / h，结合句意');
       if(/[aeiouäöü][mn][bdfkprstz]{1,2}ung(?:en|s)?$/u.test(lower))flag(1,'词尾前的 n / u / m，核对竖笔');
       if(!r.diff){
         const near=alternate(lower,freq);
         if(near)flag(1,near);
       }
     }
     for(const {box:b} of ts){
       if(!valid(b) || !zones)continue;
       const z=zones.find(z=>overlaps(b,z));if(!z)continue;
       if(b[0]<=z[0]+1 || b[1]<=z[1]+1 || b[2]>=z[2]-1 || b[3]>=z[3]-1)
         flag(0,'紧邻识别边界，核对截断');
       if((b[1]+b[3])/2>=h*.954 || b[3]>=h*.94 && /[†‡*\d]/.test(ts[0].text))
         flag(1,'页脚、附注或页码');
     }
   }
   return picked.flat().map(t=>t.box).filter(valid);
 }

 // 镜像 InkCore.restoreBoxes 与 FrakturEngine 的实际准备、裁切顺序。
 // 内缩取整，不把选区外的字或双栏之间刻意避开的分隔线混入结果。
 function regions(w,h,s) {
   const ink=s.ink||s, region=ink.region??[0,0,1000,1000];
   if(ink.cropped && !ink.region)return [];
   if(!valid(region)||region.some(n=>n<0||n>1000))return [];
   const sw=ink.sourceWidth||w,sh=ink.sourceHeight||h;
   const [l,t,r,b]=region.map((n,i)=>Math.round(n*(i%2?sh:sw)/1000));
   const W=ink.inputWidth||(r-l),H=ink.inputHeight||(b-t);
   if(!(sw>0&&sh>0&&W>0&&H>0))return [];
   const X=x=>(l+x*(r-l)/W)*w/sw, Y=y=>(t+y*(b-t)/H)*h/sh;
   const top=Math.round(H*(s.top??0)/100), mid=Math.round(W*(s.mid??50)/100);
   const pad=Math.max(3,Math.floor(W/235)), layout=s.layout||'auto', zones=[];
   if(layout!=='auto' && !(top>=0 && top<H && mid>0 && mid<W))return [];
   function add(x0,y0,x1,y1){
     if(!valid([x0,y0,x1,y1])||x0<0||y0<0||x1>W||y1>H)return;
     const box=[Math.ceil(X(x0)),Math.ceil(Y(y0)),Math.floor(X(x1)),Math.floor(Y(y1))];
     if(valid(box)&&box[0]>=0&&box[1]>=0&&box[2]<=w&&box[3]<=h)zones.push(box);
   }
   if(layout==='auto')add(0,0,W,H);
   if(layout==='columns'||layout==='head')add(0,0,W,top);
   if(layout==='columns'||layout==='left')add(0,top,mid-pad,H);
   if(layout==='columns'||layout==='right')add(mid+pad,top,W,H);
   return zones;
 }

 // 用未被任一稿词框覆盖的深色笔画寻找候选。要求成行、反复分笔，有意跳过孤点、装订边和表格线。
 function inspect(ctx,z,boxes,pageHeight,gaps) {
   const [x0,y0,x1,y1]=z,w=x1-x0,h=y1-y0;
   if(w<8||h<4)return;
   const data=ctx.getImageData(x0,y0,w,h).data, pixels=new Uint8Array(w*h), hist=new Uint32Array(256);
   for(let i=0;i<pixels.length;i++){
     const k=4*i, gray=(data[k]*6+data[k+1]*3+data[k+2])/10;
     const value=255-Math.round((255-gray)*data[k+3]/255);
     hist[value]++;pixels[i]=value;
   }
   let bg=0, count=0;
   while(bg<255 && (count+=hist[bg])<pixels.length*.8)bg++;
   const threshold=Math.min(180,bg*.7);
   const nearby=boxes.filter(b=>overlaps(b,z));
   const heights=nearby.map(b=>b[3]-b[1]).filter(y=>y>=4&&y<h*.4).sort((a,b)=>a-b);
   const size=heights[heights.length>>1]||Math.max(6,Math.min(24,w/34));
   const pad=Math.max(1,Math.round(size*.08));
   for(const [a,b,c,d] of nearby){
     const l=Math.max(0,Math.floor(a-x0)-pad),r=Math.min(w,Math.ceil(c-x0)+pad);
     const bottom=Math.min(h,Math.ceil(d-y0)+pad);
     for(let y=Math.max(0,Math.floor(b-y0)-pad);y<bottom;y++)pixels.fill(255,y*w+l,y*w+r);
   }
   // 在水平方向统计分笔，再对每条候选带按长空白拆段。
   let start=-1, last=-1;
   function scan(a,b){
     const lineH=b-a;
     if(lineH<Math.max(3,size*.34)||lineH>Math.max(size*2.6,heights.length?0:72))return;
     const cols=new Uint16Array(w);
     for(let y=a;y<b;y++)for(let x=0;x<w;x++)if(pixels[y*w+x]<threshold)cols[x]++;
     let left=-1,right=-1;
     for(let x=0;x<=w;x++){
       if(x<w && cols[x]){
         if(left<0)left=x;
         right=x+1;
       }
       if(left<0 || (x<w && x-right<Math.max(size*.65,lineH*.9)))continue;
       const width=right-left;
       const footer=y0+b>pageHeight*.94;
       // 页脚的小字号或页码常只有两三字，不能套用正文的最小宽度。
       if(width>=Math.max(size*(footer ? .6 : 1.25),lineH*1.15)){
         let mass=0, lines=0, peak=0, longest=0;
         for(let y=a;y<b;y++){
           let prev=false,runs=0,span=0;
           for(let u=left;u<right;u++){
             const dark=pixels[y*w+u]<threshold;
             if(dark)mass++;
             span=dark?span+1:0;
             if(span>longest)longest=span;
             if(dark&&!prev)runs++;
             prev=dark;
           }
           if(runs>=3)lines++;
           peak=Math.max(peak,runs);
         }
         const density=mass/(width*lineH);
         // 弯曲分隔线也可能横跨多行，检查连续实心笔画的长度。
         if(longest<Math.max(3.2*size,lineH*4)&&peak>=(footer?3:4)&&lines>=Math.max(2,lineH*.25)&&density>.045&&density<.71){
           const box=[x0+Math.max(0,left-pad),y0+Math.max(0,a-pad),x0+Math.min(w,right+pad),y0+Math.min(h,b+pad)];
           const tail=box[3]>pageHeight*.94?'页脚':width>w*.36?'疑似一行':'局部';
           gaps.push({box,reason:tail+'笔画未被词框覆盖，请对照原图'});
         }
       }
       left=right=-1;
     }
   }
   for(let y=0;y<h;y++){
     let runs=0,prev=false;
     for(let x=0;x<w;x++){
       const on=pixels[y*w+x]<threshold;
       if(on&&!prev)runs++;
       prev=on;
     }
     if(runs>=2){
       if(start<0)start=y;
       last=y;
     }else if(start>=0 && y-last>1){scan(start,last+1);start=-1}
   }
   if(start>=0)scan(start,last+1);
 }
 function truncated(rows,gaps,zones){
   for(const r of rows){
     const touches=words(r).some(({box:b})=>{
       if(!valid(b))return false;
       const z=zones.find(z=>overlaps(b,z)); if(!z)return false;
       return gaps.some(({box:g})=>{
         if(!overlaps(g,z))return false;
         const dy=Math.min(g[3],b[3])-Math.max(g[1],b[1]);
         const height=b[3]-b[1], size=g[3]-g[1];
         if(dy<Math.max(size,height)*.5)return false;
         return Math.min(Math.abs(g[0]-b[2]),Math.abs(g[2]-b[0]))<=Math.max(2,size*.16);
       });
     });
     if(touches){r.rank=0;r.alerts.push('旁边仍有笔画，核对词是否截短')}
   }
 }
 function analyze(rows,canvas,settings={},learned=[],language='deu') {
   const gaps=[],warnings=[],w=canvas?.width,h=canvas?.height;
   const zones=Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0 ? regions(w,h,settings||{}) : null;
   const boxes=cues(rows,learned,zones,h,language);
   if(!zones?.length)warnings.push('未取得有效识别区域，未检查图像覆盖。');
   else if(rows.length&&!boxes.length)warnings.push('缺少可定位的词框，无法判断图像覆盖。');
   else if(w*h>32000000)warnings.push('画布过大，仅提示文字与边界线索。');
   else try{
     const ctx=canvas.getContext('2d');
     for(const z of zones)inspect(ctx,z,boxes,h,gaps);
     if(gaps.length>80){gaps.length=80;warnings.push('图像候选较多，仅列前 80 处。')}
     if(gaps.length){
       truncated(rows,gaps,zones);
       warnings.push('未覆盖处也可能是透印、装饰或缺少定位框。');
     }
     if(rows.some(r=>words(r).every(v=>!valid(v.box))))warnings.push('部分词没有定位框，需对读原图。');
   }catch{
     gaps.length=0;
     warnings.push('无法读取本页像素，未检查图像覆盖。');
   }
   return {gaps,warnings};
 }
 window.ProofRisk=Object.freeze({analyze});
})();

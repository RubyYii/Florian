// 只处理图像候选。行带为框内像素位置，希腊文框用整页相对坐标。
((g)=>{
'use strict';
const need=(ok,s)=>{if(!ok)throw Error(s)};
const check=signal=>{if(signal?.aborted)throw new DOMException('已停止','AbortError')};
function profile(canvas){
 const {width:w,height:h}=canvas;
 const pixels=canvas.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
 const levels=[];
 for(let y=0;y<h;y++){
  let sum=0;
  for(let i=y*w*4;i<(y+1)*w*4;i+=4)sum+=255-pixels[i];
  levels.push(sum/w/255)
 }
 return levels
}
function lines(density){
 const h=density.length;
 const smooth=density.map((_,i)=>density.slice(Math.max(0,i-2),i+3).reduce((a,b)=>a+b,0)/5);
 const ink=smooth.slice().sort((a,b)=>b-a)[Math.floor(h*.12)],threshold=Math.max(.015,ink*.27);
 const spans=[];let last=-10;
 for(let i=0;i<h;i++)if(smooth[i]>=threshold){
  if(i-last>5)spans.push([i,i]);else spans.at(-1)[1]=i;last=i
 }
 const tall=spans.filter(([a,b])=>b-a>9);
 if(!tall.length)return [];
 const valley=(l,r)=>{let best=l;for(let i=l+1;i<=r;i++)if(smooth[i]<smooth[best])best=i;return best};
 const rows=tall.map(([a,b],i)=>[
  i?valley(tall[i-1][1],a):Math.max(0,a-Math.round((b-a)*.34)),
  i<tall.length-1?valley(b,tall[i+1][0]):Math.min(h,b+Math.round((b-a)*.35)+1)
 ]);
 const sizes=rows.map(([a,b])=>b-a).sort((a,b)=>a-b),typical=sizes[Math.floor(rows.length/2)];
 // 仅标出紧贴选框上下边的残行，由读者查看原图后决定是否纳入。
 return rows.map(([a,b])=>({a,b,edge:rows.length>=3&&(a===0||b===h)&&(b-a)<typical*.54}))
}
// 取每个字行的主体，避免页边空白、行距和短行把平均墨量拉低。
// 行内黑色连续段长度除以主体高度，减小同一字在不同缩放下的差异。
function ink(canvas){
 const {width:w,height:h}=canvas;
 const pixels=canvas.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
 const black=new Uint8Array(w*h),density=new Float32Array(h);
 for(let y=0,k=0;y<h;y++){
  let sum=0;
  for(let x=0;x<w;x++,k++){
   const i=k*4;
   if(pixels[i+3]>127&&77*pixels[i]+150*pixels[i+1]+29*pixels[i+2]<32768){black[k]=1;sum++}
  }
  density[y]=sum/w
 }
 const spans=lines(Array.from(density)).filter(v=>!v.edge),sample=[];
 const median=list=>{
  const a=list.slice().sort((x,y)=>x-y),m=Math.floor(a.length/2);
  return a.length%2?a[m]:(a[m-1]+a[m])/2
 };
 for(const {a,b} of spans){
  const peak=Math.max(...density.subarray(a,b));
  if(peak<.06||peak>.87)continue;
  let left=w,right=0,total=0,count=0,height=0;
  for(let y=a;y<b;y++){
   if(density[y]<peak*.45)continue;
   height++;
   for(let x=0,k=y*w;x<w;x++,k++)if(black[k]){
    total++;if(!x||!black[k-1])count++;
    left=Math.min(left,x);right=Math.max(right,x)
   }
  }
  if(height<9||height>(b-a)*.87||right-left<height*5||count<height*6)continue;
  const fill=total/height/(right-left+1),width=total/count;
  if(fill<.09||fill>.81||width/height>.70)continue;
  // 一行内也可能左浅右深。只比较左右都有足够笔画的区域，排除行尾空白。
  const center=(left+right+1)>>1;
  const half=(l,r)=>{
   let ink=0,runs=0;
   for(let y=a;y<b;y++)if(density[y]>=peak*.45){
    for(let x=l,k=y*w+x;x<r;x++,k++)if(black[k]){
     ink++;if(x===l||!black[k-1])runs++
    }
   }
   return runs>=height*4?ink/runs:0
  };
  const lighter=half(left,center),darker=half(center,right+1);
  const ratio=lighter&&darker?Math.max(lighter,darker)/Math.min(lighter,darker):1;
  sample.push({fill,width,weight:width/height,height,ratio})
 }
 const few={level:'不确定',radius:0,byLine:false,count:sample.length,reason:'有效字行不足，请检查裁边、底色和分栏。'};
 if(!sample.length||sample.length*2<spans.length)return few;
 const value=k=>median(sample.map(t=>t[k]));
 const fill=value('fill'),weight=value('weight'),width=value('width'),height=value('height');
 const dense=v=>v.weight>=.31&&v.fill>=.45||v.weight>=.36&&v.fill>=.42;
 const heavy=dense({fill,weight});
 const mixed=value('ratio')>=1.55||sample.some(dense)&&sample.some(v=>v.weight<.25&&v.fill<.4);
 const thin=weight<.21||width<5||height<16;
 const level=mixed?'浓淡不一':heavy?'重墨':thin?'偏细':'常规';
 // 短注只占一行也可以单行识别。大字号的常见正文优先保持整段。
 const single=spans.length===1;
 const small=height<=43;
 const byLine=heavy&&!mixed&&!thin&&(single||small||weight>=.40)&&spans.length<=18;
 const strong=byLine&&width>=12&&height>=30&&(single||small);
 const radius=thin?0:strong?2:1;
 const reason=thin?'细笔画易丢失，保留原色。':mixed?'请拆开浓淡不同的行。':byLine?'请在预览中确认行界。':'整段复读可减少切错行。';
 return {level,radius,byLine,count:sample.length,fill,weight,width,height,reason}
}
function suggest(assessment,bands){
 const selected=bands.filter(b=>!b.edge);
 const byLine=assessment.byLine&&bands.length<=18&&selected.length===assessment.count;
 const reason=assessment.byLine&&!byLine?'减墨前后行数不一致，请对照原图，先整段复读。':assessment.reason;
 return {byLine,reason}
}
async function whole(c,signal){
 check(signal);
 const models=['deu_latf','fraktur'];
 const readings=await FrakturEngine.run(c,{models,lineGrid:true,signal});
 check(signal);
 const texts=models.map(k=>readings.find(r=>r.code===k)?.text||'');
 need(texts.some(t=>t.trim()),'整段未读出文字，请检查选框。');
 return texts
}
function cut(c,a,b,scale){
 const dst=document.createElement('canvas');
 dst.width=Math.max(1,Math.round(c.width*scale));dst.height=Math.max(1,Math.round((b-a)*scale));
 const ctx=dst.getContext('2d');ctx.imageSmoothingQuality='high';
 ctx.drawImage(c,0,a,c.width,b-a,0,0,dst.width,dst.height);return dst
}
async function scan(c,models,signal){
 try{
  check(signal);
  const out=await FrakturEngine.run(c,{models,oneLine:true,signal});
  check(signal);return models.map(code=>out.find(v=>v.code===code)?.text||'')
 }finally{c.width=c.height=0}
}
async function fine(c,bands,signal,progress){
 need(bands.length&&bands.length<=18,'请选 1–18 行。分行异常时，请缩小选区或改用普通复读。');
 const rows=[];
 for(const [i,{a,b}] of bands.entries()){
  check(signal);progress(i+1,bands.length);
  const texts=await scan(cut(c,a,b,.38),['deu_latf','fraktur'],signal);
  rows.push({a,b,texts})
 }
 need(rows.some(row=>row.texts.some(t=>t.trim())),'未识别出文字，请改用轻减墨或重新框选。');
 return rows
}
// 两档护标只在字身中间减墨。先在原图找最密的连续横带，
// 上下边缘沿用原像素，避免下标和气符在全框减墨中一并消失。
function bodyBand(original){
 const hist=profile(original);
 const peak=Math.max(...hist),mid=hist.indexOf(peak);
 let top=mid,end=mid+1;
 while(top>0&&hist[top-1]>=.45*peak)top--;
 while(end<hist.length&&hist[end]>=.45*peak)end++;
 if(peak<.05||end-top<7||end-top>hist.length*.77)return null;
 const margin=Math.round((end-top)*.13);
 return [top+margin,end-margin]
}
function shield(original,light){
 const box=bodyBand(original);
 if(!box)return;
 const [a,b]=box;
 original.getContext('2d').drawImage(light,0,a,light.width,b-a,0,a,original.width,b-a)
}
const scales=Object.freeze([[0,1],[0,.60],[1,.45],[1,.28],[2,.52],[2,.32]].map(Object.freeze));
const mode=i=>['原色','轻减墨','护标'][scales[i][0]]+' '+Math.round(scales[i][1]*100)+'%';
async function greek(render,signal,progress){
 const pairs=[];let original,light;
 try{
  for(const [i,[type,scale]] of scales.entries()){
   check(signal);progress(i+1,scales.length);
   if(i===0)original=await render(0);
   if(i===2)light=await render(1);
   if(i===4)shield(original,light);
   const image=type===1?light:original;
   pairs.push(await scan(cut(image,0,image.height,scale),['grc','greek'],signal))
  }
  need(pairs.some(pair=>pair.some(t=>/\p{Script=Greek}/u.test(t))),'没有读出希腊字母，请缩小选框，或按原图手录。');
  return pairs
 }finally{
  for(const image of [original,light])if(image)image.width=image.height=0
 }
}
function readings(pairs){
 const groups=new Map();
 for(const [i,pair] of pairs.entries())for(const [j,raw] of pair.entries()){
  const text=raw.normalize('NFC').trim();
  if(!text)continue;
  if(!groups.has(text))groups.set(text,{text,origins:[]});
  groups.get(text).origins.push((j?'Greek':'grc')+' · '+mode(i))
 }
 return [...groups.values()].sort((a,b)=>b.origins.length-a.origins.length)
}
const marks={'\u0313':'柔气符','\u0314':'粗气符','\u0301':'锐音','\u0300':'重音','\u0342':'曲折音','\u0308':'分音符','\u0345':'下标 ι','\u0304':'长音','\u0306':'短音'};
const names=c=>Array.from(c.normalize('NFD')).slice(1).map(m=>marks[m]||'U+'+m.codePointAt(0).toString(16).toUpperCase()).join('、')||'无附标';
const letters=text=>(text.normalize('NFD').match(/[\p{L}\p{N}]\p{M}*/gu)||[]).map(t=>t.normalize('NFC'));
const base=c=>Array.from(c.normalize('NFD'))[0];
// 先按基字串聚合，再按附标逐位比较。即使不同字位的多数读数不在同一词里，
// 也只给实际出现的完整读数排序，不拼出新词。非希腊字母不参与“同字”投票。
function compare(pairs,preferred=''){
 const words=readings(pairs),groups=new Map();
 for(const word of words){
  const chars=letters(word.text);
  if(!chars.some(c=>/\p{Script=Greek}/u.test(c)))continue;
  const key=chars.map(base).join('');
  if(!groups.has(key))groups.set(key,{key,n:0,forms:[],at:chars.map(()=>new Map())});
  const set=groups.get(key),n=word.origins.length;
  set.n+=n;set.forms.push({chars,word});
  chars.forEach((c,j)=>set.at[j].set(c,(set.at[j].get(c)||0)+n))
 }
 const list=[...groups.values()].sort((a,b)=>b.n-a.n);
 if(!list.length)return {words,positions:[],support:0,conflict:true};
 // 同一原图的衍生读数相关。四路原色对字形、附标完全同读时，
 // 不让更多档的减墨读数把它挤出首位。基字支持稀少时也不靠少数滤镜换词。
 const raw=pairs.slice(0,2).flat().map(t=>letters(t).join(''));
 const stable=raw.length===4&&/\p{Script=Greek}/u.test(raw[0])&&raw.every(t=>t===raw[0]);
 const prior=pairs.length>4&&list[0].n<=pairs.length/2?readings(pairs.slice(0,4)).find(w=>/\p{Script=Greek}/u.test(w.text)):null;
 const prefer=preferred?letters(preferred).join(''):stable?raw[0]:prior?letters(prior.text).join(''):'';
 const top=groups.get(letters(prefer).map(base).join(''))||list[0],positions=[];
 const score=f=>f.chars.reduce((s,c,j)=>s+top.at[j].get(c),0);
 const first=top.forms.find(f=>f.chars.join('')===prefer)||top.forms.sort((a,b)=>score(b)-score(a)||b.word.origins.length-a.word.origins.length)[0];
 for(const [i,variants] of top.at.entries()){
  const c=first.chars[i];
  if(!/\p{Script=Greek}/u.test(c)||variants.size===1&&names(c)==='无附标')continue;
  positions.push({index:i+1,conflict:variants.size>1,variants:[...variants].sort((a,b)=>b[1]-a[1]).map(([letter,n])=>({letter,n,marks:names(letter)}))})
 }
 const detached=words.some(w=>/[᾿᾽῾‘’'"“”]\s*[αεηιουωρΑΕΗΙΟΥΩΡ]/u.test(w.text.normalize('NFD')));
 return {words:[first.word,...words.filter(t=>t!==first.word)],positions,support:top.n,conflict:top.n!==pairs.length*2,
  stable,detached,weak:top.n<=pairs.length/2}
}
g.CriticalRead=Object.freeze({profile,lines,ink,suggest,whole,cut,fine,greek,readings,scales,mode,compare,bodyBand});
})(globalThis);

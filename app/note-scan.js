(()=>{
'use strict';
function inspect(canvas){
 const w=canvas.width,h=canvas.height,d=canvas.getContext('2d').getImageData(0,0,w,h).data;
 const ink=(x,y)=>{const k=4*(y*w+x);return d[k]<160&&d[k]<d[k+1]+58};
 let start=-1,last=-1;const rows=[];
 for(let y=0;y<=h+1;y++){
  let count=0;
  for(let x=0;x<w;x++)if(ink(x,y))count++;
  if(count>=Math.max(2,w*.004)){if(start<0)start=y;last=y}
  if(start>=0&&y-last>1){
   if(last-start>=5)rows.push({y:start,b:last});
   start=-1;
  }
 }
 const percentile=(a,q)=>a.sort((x,y)=>x-y)[Math.floor(a.length*q)];
 for(const row of rows){
  let list=[],bs=[],ts=[];
  for(let x=0;x<w;x++){
   let t=row.b+1,b=-1;
   for(let y=row.y;y<=row.b;y++)if(ink(x,y)){t=Math.min(t,y);b=y}
   if(b>=0){list.push({x,t,b});bs.push(b);ts.push(t)}
  }
  const base=percentile(bs,.84),top=percentile(ts,.08),H=base-top+1,groups=[];
  let g;
  for(const col of list){
   if(col.b>base-Math.max(2,.245*H)){g=null;continue}
   if(!g||col.x-g.r>Math.ceil(H*.16)+1){g={l:col.x,r:col.x,t:col.t,b:col.b};groups.push(g)}
   g.r=col.x;g.b=Math.max(g.b,col.b);g.t=Math.min(g.t,col.t)
  }
  Object.assign(row,{base,top,H,l:list[0]?.x,r:list.at(-1)?.x,candidates:groups.filter(g=>g.b-g.t+1>=H*.33&&(g.r-g.l+1>=.53*H||g.r-g.l+1>=.16*H&&g.b<=base-.40*H)&&g.t<=top+H*.05&&g.b-g.t+1<=H*.77)});
 }
 return rows;
}
function tiles(canvas,regions,single) {
 const clean=document.createElement('canvas');clean.width=canvas.width;clean.height=canvas.height;const ctx=clean.getContext('2d');const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height);for(let i=0;i<pixels.data.length;i+=4)if(pixels.data[i]>pixels.data[i+1]+50)pixels.data[i]=255;ctx.putImageData(pixels,0,0);
 const c=document.createElement('canvas'); c.width=400;c.height=52*regions.length+10;
 const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);
 for(const [i,mark]of regions.entries()){
   const {l,r,t,b}=mark, w=r-l+1,h=b-t+1;
   for(let k=0;k<3;k++){
     const dst=28+i*52,x=(single?55:16)+120*k;
     let scale=Math.min(36/(h+2),98/(w+2));
     g.imageSmoothingQuality='high';g.drawImage(clean,l-1,t-1,w+2,h+2,x,dst-(h+2)*scale/2,(w+2)*scale,(h+2)*scale);
     const img=g.getImageData(x-2,dst-22,105,44),d=img.data;
     for(let q=0;q<d.length;q+=4){
       let v=d[q];
       if(k===1)v=(v-40)*1.6;
       if(k===2)v=(v-90)*2.2;
       d[q]=d[q+1]=d[q+2]=v;
     }
     g.putImageData(img,x-2,dst-22);
     if(single){
       // 两侧加固定数字，避免把孤立的 1 读成引号。仅在两侧都读对时取中间一位。
       g.fillStyle='black';g.font='39px Times New Roman';g.textAlign='right';g.fillText('26',x,dst+13);
       g.textAlign='left';g.fillText('8',x+(w+2)*scale,dst+13);
     }
   }
 }
 return c;
}

// 将微小上标另行放大试读。只有注区读数也支持的编号才能配对。
// 两种模型读到同一错误的可能性始终存在，保留原文和定位供复核。
function lineFor(out,r){
 const mid=(r.y+r.b)*.5;
 const near=out.words.filter(v=>{
   const [,y,,b]=v.box;
   return (mid>=y&&mid<b&&b-y<r.H*2.5)||Math.abs((y+b)*.5-mid)<r.H*.52;
 });
 if(!near.length)return null;
 const start=out.text.lastIndexOf('\n',near[0].start-1)+1;
 const e=out.text.indexOf('\n',start);
 return {start,end:e<0?out.text.length:e,words:near};
}
function locate(out,rows,lead,anchor,edge){
 const hints=[];
 for(const a of lead){
   const row=lineFor(out,a.row);if(!row)continue;
   const {start,end}=row,first=out.words.find(w=>w.start===start&&w.box[3]>=a.t&&w.box[1]<=a.b+1)||row.words[0];
   // 仅在行首框确实压住注号时略去相应数字或乱码，不删正文首字母。
   if(first.box[0]>a.r+a.row.H*2.3)continue;
   let to=start;
   if(a.id&&first.box[0]<=a.r){
     const prefix=out.text.slice(start,end).match(/^[ \t]*(?:[*%?]_{1,2}(?=[ \t]|$)|[\d⁰¹²³⁴⁵⁶⁷⁸⁹*"'‘’“”„.,®%?!|:;°<>‹›]{1,5})(?=[\p{L}\s]|$)/u);
     if(prefix&&first.box[2]<a.r+a.row.H*1.1)to=start+prefix[0].length;
     else if(prefix&&!/\d/u.test(prefix[0]))to=start+prefix[0].length;
     while(to<end&&/[ \t]/.test(out.text[to]))to++;
   }
   hints.push({role:a.id?'def':'skip',from:start,to,id:a.id||''});
 }
 if(edge){
   const row=lineFor(out,edge);
   if(row)hints.push({role:'edge',from:row.start,to:row.start,id:''});
 }
 for(const a of anchor){
   if(!a.id)continue;
   const row=lineFor(out,a.row);if(!row)continue;
   const center=(a.l+a.r)*.5;
   const possible=row.words.filter(v=>v.box[0]<=center+1&&v.box[3]>=a.t&&v.box[1]<=a.b+3);
   const word=possible.at(-1);if(!word||word.box[2]<a.l-a.row.H*.8)continue;
   let to=word.end,from=to;
   const left=word.box[0],right=word.box[2],s=word.text;
   if(left>=a.l-a.row.H*.3&&right<=a.r+a.row.H*.5&&/^[^\p{L}]{1,10}$/u.test(s)){
     from=word.start;
     while(from>row.start&&/[ \t]/.test(out.text[from-1]))from--;
   }else if(center>=right-a.row.H*1.2){
     const trail=s.match(/(?:\d{1,3}|[*'"‘’“”®%!?|°]{1,5})$/u);
     if(trail&&(trail[0]===a.id||/[.»«,;:!?]/u.test(s.at(-trail[0].length-1)||'')))from-=trail[0].length;
   }else continue;
   if(from>=row.start&&to<=row.end&&to-from<18)hints.push({role:'ref',from,to,id:a.id});
 }
 return hints;
}
// 只复读已定位的脚注。在未处理的彩色原图上检查有无圈画遮挡。
function suspicious(out,original){
 const leads=(out.noteHints||[]).filter(m=>m.role==='def'||m.role==='skip').sort((a,b)=>a.from-b.from);
 if(!leads.some(m=>m.role==='def'))return [];
 const cells=[];
 for(const v of out.words){
   const g=v.text.match(/^[(\[„"'»]?(\d{3,5})[)\].,;:»«”]*$/u);
   if(!g||g[1].length===4)continue;
   const old=g[1],from=v.start+v.text.indexOf(old),to=from+old.length;
   const lead=leads.findLast(m=>m.from<=from);
   if(!lead||lead.role!=='def'||from<lead.to||out.text.slice(from,to)!==old)continue;
   const before=out.text.slice(Math.max(lead.to,from-24),from),tail=out.text.slice(to,to+20);
   if(/\b(?:S|pp?|Nr|Bd|Art|Vol|Abb|Fig|Heft|ISBN|ISSN|Sp|Bl|Anm|No|ff?|Kat|Tab)\.?\s*$/iu.test(before)||/[-–—/]\s*$/.test(before)||/^\s*[-–—/]\s*\d/.test(tail))continue;
   const [x,y,r,b]=v.box,h=b-y,w=r-x;
   if(h<5||h>120||w<5||w>410||w>4.6*h)continue;
   if(old.length===3){
     if(before.trim()||!/^\s+\p{Ll}/u.test(tail))continue;
     const margin=Math.ceil(h*.6);
     const img=original.getContext('2d').getImageData(Math.max(0,x-margin),y,w+margin,h).data;
     let colored=0;
     for(let k=0;k<img.length;k+=4)if(img[k]>img[k+1]+55&&img[k]>img[k+2]+35)colored++;
     if(colored<Math.max(4,h*.6))continue;
   }else if(!/^[12]/.test(old)||(!/\b(?:im|um|bis|vom|am|in|seit|Jahr|von|Jahre|gestorben|geboren)\s+$/iu.test(before)&&
     !/^\s+\p{Ll}/u.test(tail)&&w>2.65*h))continue;
   cells.push({from,to,old,box:v.box});
 }
 return cells.slice(0,18);
}
function resolveYear(cell,reads){
 if(reads.filter(row=>row.includes(cell.old)).length>=2)return '';
 const agree=new Map();
 for(const [i,values] of reads.entries()){
   for(const value of values){
     if(!/^[12]\d{3}$/.test(value))continue;
     const prev=agree.get(value)||{n:0,engines:new Set()};
     prev.engines.add(i);prev.n++;agree.set(value,prev);
   }
 }
 const [best,second]=[...agree].sort((a,b)=>b[1].n-a[1].n);
 if(!best||best[1].n<4||best[1].engines.size<2||second&&best[1].n<second[1].n+3)return '';
 const old=cell.old,next=best[0];
 // 只容许一个多余字符。缺字处可能已经完全被遮住，不自动添加推断出来的千位。
 return old.length===5&&[...old].some((_,i)=>old.slice(0,i)+old.slice(i+1)===next)?next:'';
}
function numbers(canvas,orig,cells){
 const sheet=document.createElement('canvas');sheet.width=860;sheet.height=cells.length*72+18;
 const g=sheet.getContext('2d');g.fillStyle='white';g.fillRect(0,0,sheet.width,sheet.height);
 for(const [i,cell]of cells.entries()){
   const [x,y,r,b]=cell.box,h=b-y,w=r-x;
   for(let k=0;k<5;k++){
     const xl=x-(k===4?Math.ceil(.5*h):1),xr=r+1;
     const scale=Math.min(40/h,152/(xr-xl)),pos=12+k*170,ty=i*72+12;
     g.drawImage(k%2||k===4?orig:canvas,xl,y-1,xr-xl,h+2,pos,ty,(xr-xl)*scale,(h+2)*scale);
     if(k>=2){
       const im=g.getImageData(pos,ty,162,56),d=im.data;
       for(let n=0;n<d.length;n+=4){
         const a=k===2?(d[n]-55)*1.8:k===3?(d[n]-90)*2.2:d[n];
         d[n]=d[n+1]=d[n+2]=a;
       }
       g.putImageData(im,pos,ty);
     }
   }
 }
 return sheet;
}
async function years(canvas,orig,outputs,signal,progress){
 if(!orig||orig.width!==canvas.width||orig.height!==canvas.height)orig=canvas;
 const cells=[];
 for(const out of outputs)for(const cell of suspicious(out,orig))cells.push({...cell,out});
 if(!cells.length)return;
 const sheet=numbers(canvas,orig,cells);
 let result=[];
 try{
   result=await FrakturEngine.run(sheet,{models:['deu','frk'],lineGrid:true,signal,progress:()=>progress('正在放大核对脚注中的疑似年份…')});
 }finally{
   sheet.width=sheet.height=0;
   for(const [i,cell]of cells.entries()){
     const reads=result.map(out=>out.words.filter(v=>Math.abs(32+i*72-(v.box[1]+v.box[3])*.5)<28).map(v=>v.text.replace(/^[^\d\p{L}]+|[^\d\p{L}]+$/gu,'')));
     const value=resolveYear(cell,reads);
     if(cell.old.length===5&&!value&&reads.filter(row=>row.includes(cell.old)).length>=2)continue;
     cell.out.noteHints.push({role:'year',from:cell.from,to:cell.to,id:value});
   }
 }
}
async function detect(canvas,outputs,{raw=false,signal,progress=()=>{}}={}){
 const script=outputs[0]?.code||'deu';
 if(window.ScriptProof&&(ScriptProof.rtl(script)||ScriptProof.vertical(script)||ScriptProof.east(script)))return;
 if(!outputs.some(o=>o.words?.length>=8)||canvas.width<100||canvas.height<140)return;
 const rows=inspect(canvas);
 if(rows.length<4||rows.length>180)return;
 const wide=[],narrow=[];
 const left=a=>a.l-a.row.l<=1&&a.l<canvas.width*.24&&a.t>canvas.height*.32;
 for(const r of rows)for(const c of r.candidates){
   if(c.t<=2||c.r-c.l>=r.H*2.2)continue;
   const item={...c,row:r};
   if(c.r-c.l+1>=.53*r.H)wide.push(item);
   if(c.b<=r.base-.40*r.H&&c.r-c.l+1<=(c.b-c.t+1)*1.24)narrow.push(item);
 }
 const single=!wide.some(left),marks=single?narrow:wide;
 if(!marks.length||marks.length>70)return;
 const lead=marks.filter(left);
 if(!lead.length||lead.length>35)return;
 const first=lead[0];
 const anchor=marks.filter(a=>a.t<first.t&&a.l-a.row.l>2);
 if(!anchor.length)return;
 const sheet=tiles(canvas,marks,single);
 const key=window.ScriptProof?.select(script);
 const models=key&&ScriptProof.lang(script)!=='deu'?(outputs.length===2?outputs.map(o=>o.code):ScriptProof.pairs[key]):['frk','deu'];
 const read=sheet=>FrakturEngine.run(sheet,{models,lineGrid:single,signal,progress:()=>progress('正在核对正文上标与页底注号…')});
 const orig=raw?null:window.PageInk?.unfiltered();
 const res=await read(sheet);
 if(orig&&orig!==canvas&&orig.width===canvas.width&&orig.height===canvas.height){
   const more=inspect(orig).flatMap(r=>r.candidates.filter(g=>single||g.r-g.l+1>=.53*r.H));
   const extra=marks.map(m=>more.find(q=>Math.abs(q.t-m.t)<=2&&Math.abs(q.l-m.l)<=2)||m);
   res.push(...await read(tiles(orig,extra,single)));
 }
 for(const [i,a]of marks.entries()){
   const votes=new Map();
   for(const out of res)for(const v of out.words){
     if(Math.abs(28+i*52-(v.box[1]+v.box[3])*.5)>=24)continue;
     const g=single?v.text.match(/^26([1-9])8$/):v.text.match(/^[^\p{L}\d]*([1-9]\d{0,2})[^\p{L}\d]*$/u);
     if(g&&(a.r-a.l+1)/(a.b-a.t+1)<=(single?1.24:1.05*g[1].length))votes.set(g[1],(votes.get(g[1])||0)+1);
   }
   a.votes=votes;
   const ranked=Array.from(votes).sort((x,y)=>y[1]-x[1]);
   if(ranked.length&&ranked[0][1]>=2&&ranked[0][1]>(ranked[1]?.[1]||0))a.id=ranked[0][0];
 }
 const known=new Set(anchor.map(a=>a.id).filter(Boolean));
 if(!known.size)return;
 // 遮挡或互相矛盾的数字不靠前后顺序补写。
 for(const a of lead){
   const supported=Array.from(a.votes).filter(([id])=>known.has(id));
   const strongest=supported[0];
   if(!single&&strongest&&supported.length===1){
     const [id,n]=strongest;
     const repeated=lead.filter(v=>v!==a&&(v.votes.get(id)||0)>=n);
     const grounded=anchor.some(v=>v.id===id&&v.votes.get(id)>=3);
     if(!repeated.length&&grounded&&(n>=2||lead.length>=2&&anchor.some(v=>v.id===id&&v.votes.get(id)>=5)))a.id=id;
   }
   if(!known.has(a.id)||single&&(a.votes.get(a.id)<3||!anchor.some(v=>v.id===a.id&&v.votes.get(a.id)>=3)))a.id='';
 }
 if(!lead.some(v=>known.has(v.id)))return;
 const confirmed=lead.filter(v=>known.has(v.id));
 const cluster=lead.filter(v=>confirmed.some(t=>Math.abs(v.l-t.l)<=v.row.H*1.5));
 const from=rows.indexOf(cluster[0].row);
 let edge=null;
 for(let i=from;i>=1&&i>=from-15;i--){
   if(rows[i].y-rows[i-1].b>Math.max(rows[i].H*1.75,rows[i-1].H*1.35)){edge=rows[i];break}
 }
 for(const out of outputs)out.noteHints=locate(out,rows,cluster,anchor.filter(a=>cluster.some(v=>a.id&&a.id===v.id)),edge);
 if(!window.ScriptProof||ScriptProof.lang(script)==='deu')await years(canvas,orig,outputs,signal,progress);
}
window.NoteScan={detect,suspicious,resolveYear};
})();

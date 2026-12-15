// 识别 PDF 文字层中被压窄到正文基线的上标。只输出位置和读数，不改 PDF 文字。
(function(root){
'use strict';
function lines(items){
 let text='',row=null;const rows=[];
 for(const v of items){
   if(typeof v.str!=='string')continue;
   const s=v.str.trim(),from=text.length+v.str.length-v.str.trimStart().length;
   if(s&&v.transform&&v.height>0){
     const [x,y]=v.transform.slice(4),h=v.height,w=v.width;
     const m={from,to:from+s.length,s,x,y,h,w};
     if(!row){row={...m,parts:[]};rows.push(row)}
     row.parts.push(m);
   }
   text+=v.str;if(v.hasEOL){text+='\n';row=null}
 }
 const trim=text.length-text.trimStart().length;
 text=text.trim();
 for(const r of rows){
   for(const v of [r,...r.parts]){v.from-=trim;v.to-=trim}
   r.end=r.parts.at(-1).to;r.line=text.slice(r.from,r.end);
 }
 return {text,rows};
}
function columns(rows){
 const blocks=[];let group=[];
 for(const r of rows){
   const q=group.at(-1);
   if(q&&group.length>=5&&r.y-q.y>6*Math.max(q.h,r.h)&&Math.abs(r.x-q.x)>8*Math.max(q.h,r.h)){
     blocks.push(group);group=[];
   }
   group.push(r);
 }
 if(group.length)blocks.push(group);
 return blocks;
}
function groupEvidence(group,text){
 const maybe=[];
 for(const [i,row] of group.entries()){
   for(const [j,v]of row.parts.entries()){
     if(!j||!/^[1-9]\d{0,2}$/.test(v.s)||v.w/v.h/v.s.length>.36||v.w/v.h/v.s.length<.13)continue;
     const u=row.parts[j-1];
     if(v.from!==u.to||Math.abs(v.y-u.y)>.22*u.h||Math.abs(v.x-u.x-u.w)>.37*u.h)continue;
     if(!/[\p{L}.!?»«“”’;,):]$/u.test(u.s)||/(?:\d[.,:]|\b(?:Bd|S|pp?|Nr|Fig|Vol)\.)$/iu.test(u.s))continue;
     maybe.push({...v,line:i,id:v.s});
   }
 }
 if(!maybe.length||maybe.length>36)return;
 const h=maybe[0].h;
 const start=group.findIndex((r,i)=>i>maybe[0].line&&r.h<h*.94&&group[i-1].h>=h*.94&&group[i-1].y-r.y>=1.48*h);
 if(start<0)return;
 const refs=maybe.filter(m=>m.line<start);
 const foot=[];
 for(const r of group.slice(start)){
   if(r.h>h*.96)break;
   foot.push(r);
 }
 if(!foot.length||!refs.length)return;
 const x=Math.min(...foot.map(r=>r.x)),fh=foot[0].h;
 const marks=[];
 for(const r of foot){
   if(r.x>x+fh*.48)continue;
   const m=r.line.match(/^(?:([1-9]\d{0,2})(?=\s|\p{L}|[.)])|([Iil|]?(?:['"“”‘’„,;:~|*<>°!?—-][\d'"“”‘’„,;:~|*<>°!?—-]{0,6}))(?=\s|\p{L}))/u);
   if(!m)continue;
   const token=m[0];
   if(!m[1]&&token.length<2)continue;
   // 识别不到的引号串只有和其他悬挂注号同列时，才算候选。
   marks.push({...r,to:r.from+token.length,s:token,id:m[1]||'',w:r.h*.9});
 }
 const inside=foot.filter(r=>r.x-x>.52*fh&&r.x-x<=2.25*fh);
 if(!marks.length||!inside.length&&marks.some(m=>!m.id)&&marks.length<3)return;
 const unique=refs.every((r,k)=>!k||+r.id===+refs[k-1].id+1);
 const ordered=unique&&refs.length===marks.length&&marks.every((m,k)=>!m.id||m.id===refs[k].id);
 return {refs,marks,edge:foot[0].from,ordered,rows:group};
}
function plan(items,layer){
 const {text,rows}=lines(items);
 if(!rows.length||text!==layer.text||rows.length>2000)return {cuts:[],groups:[]};
 const parts=columns(rows);
 const groups=parts.map(g=>groupEvidence(g,text)).filter(Boolean);
 const cuts=parts.slice(1).map(q=>({from:q[0].from,to:q[0].from,id:'',role:'break'}));
 return {groups,cuts};
}
// 在原页看真实的小号印字。按黑色笔画边界归一化，比较正文和注区的整组数字。
function patch(ctx,view,m){
 const [x,y]=view.convertToViewportPoint(m.x,m.y),scale=view.scale,H=m.h*scale;
 const l=Math.max(0,Math.floor(x-.05*H)),top=Math.max(0,Math.floor(y-H*1.04));
 const w=Math.min(ctx.canvas.width-l,Math.ceil(x+scale*m.w+.024*H)-l),h=Math.min(ctx.canvas.height-top,Math.ceil(y-.19*H)-top);
 if(w<3||h<5||w>256||h>160)return null;
 const p=ctx.getImageData(l,top,w,h).data;
 let x0=w,y0=h,x1=0,y1=0,n=0;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   if(p[4*(j*w+i)]>160)continue;
   n++;x0=Math.min(x0,i);x1=Math.max(x1,i);y0=Math.min(y0,j);y1=Math.max(y1,j);
 }
 const W=x1-x0+1,T=y1-y0+1;
 if(n<6||T<.28*H||T>.78*H||W<=.13*H||n<.09*W*T||n>.86*W*T)return null;
 const a=new Float32Array(32*16);
 for(let v=0;v<16;v++)for(let u=0;u<32;u++){
   let value=0;
   for(const dy of [.25,.75])for(const dx of [.25,.75]){
     const xx=x0+Math.floor(W*(u+dx)/32),yy=y0+Math.floor(T*(v+dy)/16);
     value+=1-p[(yy*w+xx)*4]/255;
   }
   a[v*32+u]=value/4;
 }
 return {a,ratio:W/T};
}
function compare(a,b){
 if(!a||!b||Math.min(a.ratio,b.ratio)<.65*Math.max(a.ratio,b.ratio))return 0;
 let best=0;
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   let t=0,q=0;
   for(let y=1;y<15;y++)for(let x=1;x<31;x++){
     const m=a.a[y*32+x],n=b.a[(y+dy)*32+x+dx];
     t+=m*n;q+=m*m+n*n;
   }
   best=Math.max(best,2*t/(q||1));
 }
 return best;
}
// 个别 OCR 层省略了行末断字符。需要在影像上看见独立的短横，且下一行以小写字母开头。
function joins(ctx,view,rows){
 const result=[];
 for(let i=0;i<rows.length-1;i++){
   const a=rows[i],b=rows[i+1],v=a.parts.at(-1);
   if(!/\p{L}[-\u00ad]?$/u.test(v.s)||!/^\p{Ll}/u.test(b.s)||Math.abs(a.h-b.h)>.12*a.h||
     a.y-b.y<a.h*.92||a.y-b.y>a.h*1.78||v.x+v.w-b.x<6*a.h||b.from-a.end!==1)continue;
   const printed=/[-\u00ad]$/.test(v.s);
   if(!printed){
     const [x,y]=view.convertToViewportPoint(v.x+v.w,v.y),H=v.h*view.scale;
     if(H<13||H>110)continue;
     const l=Math.floor(x-.18*H),t=Math.floor(y-.64*H),w=Math.ceil(.82*H),h=Math.ceil(.7*H);
     const px=ctx.getImageData(l,t,w,h).data;
     let min=w,max=0,top=h,bottom=0,count=0;
     for(let u=0;u<w;u++){
       if(l+u<x+.02*H)continue;
       for(let j=0;j<h;j++)if(px[4*(j*w+u)]<160){
         min=Math.min(min,u);max=Math.max(max,u);top=Math.min(top,j);bottom=Math.max(bottom,j);count++;
       }
     }
     const width=max-min+1,height=bottom-top+1,mid=(y-t-(top+bottom)*.5)/H;
     if(!count||width<.105*H||width>.39*H||height>.18*H||width<1.14*height||mid<.15||mid>.44||count<.53*width*height||l+min-x>.18*H)continue;
   }
   result.push({role:'join',id:'',from:a.end-(printed?1:0),to:b.from});
 }
 return result;
}
async function scores(pg,groups){
 const base=pg.getViewport({scale:1}),view=pg.getViewport({scale:Math.min(4.2,3600/Math.max(base.width,base.height))});
 const c=document.createElement('canvas');
 c.width=Math.ceil(view.width);c.height=Math.ceil(view.height);
 try{
   const ctx=c.getContext('2d',{willReadFrequently:true});
   await pg.render({canvasContext:ctx,viewport:view}).promise;
   for(const g of groups){
     const refs=g.refs.map(m=>patch(ctx,view,m));
     const defs=g.marks.map(m=>patch(ctx,view,m));
     g.joins=joins(ctx,view,g.rows);
     g.scores=defs.map(v=>refs.map(u=>compare(v,u)));
   }
 }finally{c.width=c.height=0}
}
// 先验条件只是过滤。还须每个注号与本栏相应印字相符，且没有同样好的另一种对应。
function verified(g){
 if(!g.ordered||g.marks.length<2||!g.scores||g.scores.length!==g.marks.length)return false;
 let margin=0;
 for(const [i,r]of g.scores.entries()){
   if(r.length!==g.marks.length)return false;
   const s=r[i],next=Math.max(...r.filter((_,k)=>k!==i));
   if(!Number.isFinite(s)||s<.74||s<=next)return false;
   margin+=s-next;
   for(let j=0;j<i;j++)if(s+g.scores[j][j]-r[j]-g.scores[j][i]<.035)return false;
 }
 return margin/g.marks.length>=.03;
}
function combine(layer,plan){
 const hints=[...layer.hints,...plan.cuts];
 for(const g of plan.groups){
   const ok=verified(g);
   if(ok&&g.joins)hints.push(...g.joins);
   if(!g.marks.some(d=>d.id&&g.refs.some(r=>r.id===d.id))&&!ok&&g.marks.length<2)continue;
   const push=(role,m,id)=>{
     if(!hints.some(s=>s.from===m.from&&s.role===role))hints.push({role,id,from:m.from,to:m.to});
   };
   push('edge',{from:g.edge,to:g.edge},'');
   for(const r of g.refs)push('ref',r,r.id);
   for(const [i,m]of g.marks.entries()){
     const id=m.id||(ok?g.refs[i].id:'');
     if(layer.hints.some(h=>h.role==='def'&&h.from===m.from))continue;
     push(id?'def':'skip',m,id);
   }
 }
 return hints.length<=400?hints:layer.hints;
}
async function read(pg,items,layer){
 const result=plan(items,layer);
 const probe=result.groups.filter(g=>g.ordered&&g.marks.length>=2&&g.marks.some(m=>!m.id));
 if(probe.length&&pg.rotate===0){
   try{await scores(pg,probe)}catch{/* 可见文字仍能使用，未验证的注号保留为待核。 */}
 }
 return combine(layer,result);
}
root.FolioNotes=Object.freeze({read,plan,verified,combine,scores});
})(typeof window==='undefined'?globalThis:window);

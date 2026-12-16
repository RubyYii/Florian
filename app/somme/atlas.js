function calendar(){
 let h='<p>点日期换日。深绿为局部图线，赭色为仅跨日合图，空心为缺线。保留当前小时或日览模式。</p>';
 for(let month=7;month<=11;month++){
  h+='<h3>'+month+' 月</h3><div class="monthChoice">'+D.map((d,i)=>Number(d.d.slice(5,7))===month?'<button class="'+(Z.stats.jointOnly.includes(d.d)?'both':d.lines.length?'known':'none')+(day===i?' chosen':'')+'" data-day="'+i+'" title="'+d.d+' · '+Z.checks[i].label+'">'+Number(d.d.slice(-2))+'</button>':'').join('')+'</div>'
 }
 modal('1916 年 · 选择日期',h);
}
function illuminate(e){
 if(film||drag)return;
 let el=e.target.closest('[data-mapid],[data-card],[data-go]'),k=el?.dataset.mapid||el?.dataset.card||el?.dataset.go;
 if(!k||!R[k]||!R[k].features.length)k='';
 if(k===focused)return;
 focused=k;
 document.querySelectorAll('.lit,.unlit').forEach(n=>n.classList.remove('lit','unlit'));
 if(!k)return;
 document.querySelectorAll('#map [data-mapid],#map [data-leader],#records [data-card],.atkeys [data-go]').forEach(n=>{
   let id=n.dataset.mapid||n.dataset.leader||n.dataset.card||n.dataset.go;
   if(id===k)n.classList.add('lit');
   else if(n.closest('#map'))n.classList.add('unlit');
 });
}
document.addEventListener('pointerover',illuminate);
const isAtlas=()=>step<0&&hour<0&&!extra&&$('run').value==='atlas';
function atlasUnits(){
 const a=Z.atlas[day],t=Z.checks[day],url=href(a.url,'Carto1418 · '+a.title);
 const split=['英','法','德'].map(s=>{
   const u=a.units.filter(it=>it[0]===s);
   return u.length?'<div class="atlist" style="--c:'+ink[s]+'"><b>'+s+'　'+u.length+' 处</b><div>'+u.map(k=>esc(k[1])).join('、')+'</div></div>':'';
 }).join('');
 const desc=a.units.length?'虚框标出后世概图中的番号字位。原图可能连续数日沿用相同标注。此层不用于判断驻地、实控范围或行军路线。':'8 月 15 日网页所附图片的题名为 14 日，且与前一日图像完全相同。本日留空，只显示其他材料。';
 const keys=D[day].ids.filter(k=>R[k].features.some(f=>!['object','area'].includes(f.mode)));
 const active=film?(keys.length?'本日另有 '+keys.length+' 条具备图形、方格点或方向依据的记录。':'该日正文没有可用的精确点线。'):keys.map(k=>'<button data-go="'+k+'">'+esc(k+' '+R[k].t)+'</button>').join(' ')||'没有其他可绘点线';
 return '<div class="atl"><h3>军、师番号　<span>后世概图 · 仅到日</span></h3><p>'+esc(desc)+'</p>'+split+'<p class="atlink">'+url+'</p><h3>当日局部记录　<span>'+(Z.stats.jointOnly.includes(t.date)?'仅跨日合图':t.label)+'</span></h3><div class="atkeys">'+active+'</div><p>日内各时段合看。切换到分步或按小时，概图层即关闭。</p></div>';
}
function checks(){
 const c=Z.checks[day],v=Z.stats;
 let list=k=>k.map(j=>'<button data-link="'+j+'">'+esc(j+' '+R[j].t)+'</button>').join(' ')||'本轮未补入';
 const sect=['英','法','德'].map(s=>{
   let q=c.sources[s],ns=c.add.filter(k=>R[k].origin===s);
   return '<h3>'+s+'方　'+(q.url?href(q.url,'查阅所引材料'):'未取得原件链接')+'</h3><p>'+esc(q.status)+'</p><p class="tn">'+esc(q.ref)+'</p><div class="atkeys">'+list(ns)+'</div>';
 }).join('');
 modal(c.date+'　'+c.label,'<p>0.4 版有图线 '+v.prior+' 天。本轮增加 '+v.add.length+' 个登记日，仍有 '+v.empty+' 天没有可画战线。战时原图、战后略图和跨日合图分别注明。合图只登记一次。</p><p>本页按来源组记录查核进度。英方含自治领，澳方增查 W、V 另列在同组按钮。转录、目录和报刊线索仍需回查原册。</p><h3>本日局部战线</h3><div class="atkeys">'+(D[day].lines.length?list(D[day].lines):'本日图线缺证，留空。')+'</div><h3>新增时间记录（含报时、命令与约时）</h3><div class="atkeys">'+list(c.time)+'</div>'+sect+'<h3>法德原档目录 · 待核原件</h3><p class="tn">按编目时段列候选卷。尚未核得这些卷的逐日原图，不借目录作图。</p>'+c.routes.map(r=>'<p>'+href(r[3],r[1])+'　'+esc(r[2])+'</p>').join('')+'<h3>军师日览来源</h3><p>'+href(Z.atlas[day].url,Z.atlas[day].title)+'　'+href("https://www.carto1418.fr/Sources.html","汇编依据")+'</p><p>后世汇编的字位单独开关。英法德资料的详略不一，地图上的番号也可能滞后。没有将字位连接成战线。</p><p>'+href('逐日三方补查.html','全部 141 天检索记录')+'</p>');
}
// 原研究概图的字位固定在相同基准上。短引线仅在有文字避让时连接原字位。
function atlasLayer({mobile,font,overlap,occupied,low,high}){
 let a=Z.atlas[day],out='',n=0,shown=0;
 if(!isAtlas()||!enabled[1])return {out,n,shown};
 let fs=mobile?10:minmax(font*.95,11.2,16),h=fs*1.62;
 let dots=a.units.map(k=>proj(k.slice(2,4)));
 dots.forEach(([x,y])=>overlap.push([x-2,y-2,4,4]));
 const list=a.units.map((k,i)=>[...k,i]).sort((a,b)=>a[3]-b[3]);
 for(let [s,u,x0,y0,g,i] of list){
   let [x,y]=dots[i],c=ink[s];
   if(x<0||y<0||x>W||y>H)continue;
   n++;
   let ab=u.replace(/^第/,'').replace('步兵师','师').replace('预备','预').replace('殖民','殖').replace('步兵军','军').replace('澳新军团','澳新军');
   let t=s+' '+ab,w=9+fs*[...t].reduce((q,c)=>q+(/[a-z0-9. ]/i.test(c)?.585:1),0);
   const dir=s==='德'?1:-1;
   let opts=[];
   for(let d of [0,-1,1,-2,2,-3,3,-4,4]){
     for(let z of [dir,-dir])opts.push([z>0?x+6:x-w-6,y-h/2+d*(h+2),w,h]);
     if(d)opts.push([x-w/2,y-h/2+d*(h+3),w,h]);
   }
   let b=enabled[5]?opts.find(b=>b[0]>5&&b[1]>low-5&&b[0]+w<W-5&&b[1]+h<high+6&&!occupied(b,1.5)):null;
   let box='';
   if(b){
     let [l,top]=b,tx=minmax(x,l,l+w),ty=minmax(y,top,top+h);overlap.push(b);shown++;
     box='<path d="M'+x+' '+y+' L'+tx+' '+ty+'" stroke="'+c+'" stroke-width=".92" opacity=".65"/><rect x="'+l+'" y="'+top+'" width="'+w+'" height="'+h+'" rx="2" stroke="'+c+'" stroke-dasharray="4 2" fill="#fffcf4"/><text x="'+(l+w/2)+'" y="'+(top+fs*1.17)+'" fill="'+c+'" text-anchor="middle" font-size="'+fs+'" font-weight="650">'+esc(t)+'</text>';
   }
   out+='<g class="pick atlasMark" data-mapid="atlas"><title>'+esc(s+' '+u+' · 后世概图字位')+'</title>'+box+'<rect x="'+(x-2.2)+'" y="'+(y-2.2)+'" width="4.4" height="4.4" fill="#fffcf4" stroke="'+c+'" stroke-width="1.3"/></g>';
 }
 return {out,n,shown};
}

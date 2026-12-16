// 一次只取同一选框。保存每条完整读数和词置信位置，不保留图像。
((g)=>{
'use strict';
const models=['deu_latf','fraktur'];
const check=signal=>{if(signal?.aborted)throw new DOMException('已停止','AbortError')};
const label=c=>(c.model?'B · fraktur':'A · deu_latf')+' · '+['原色','轻减墨','强减墨'][c.radius]+(c.lines?'逐行':'整段');
async function collect(render,signal,progress=()=>{}){
 const R=CriticalRead,items=[];let estimate,policy;
 for(const radius of [0,1,2]){
  check(signal);
  progress('取图 · '+['原色','轻减墨','强减墨'][radius]);
  const c=await render(radius);
  try{
   check(signal);
   if(!radius)estimate=R.ink(c);
   const bands=R.lines(R.profile(c)),rows=bands.filter(z=>!z.edge);
   if(radius===estimate.radius)policy=R.suggest(estimate,bands);
   async function read(lines){
    const pair=models.map((code,model)=>({model,radius,lines,text:'',spans:[],loc:[]}));
    const runs=lines?rows:[null];
    for(const [i,band] of runs.entries()){
     check(signal);
     progress(['原色','轻减墨','强减墨'][radius]+(lines?' · 第 '+(i+1)+' / '+rows.length+' 行':' · 整段双读'));
     const image=lines?R.cut(c,band.a,band.b,.38):c;
     try{
      const out=await FrakturEngine.run(image,{models,signal,oneLine:lines,lineGrid:!lines,glyphBoxes:true});
      check(signal);
      for(const t of pair){
       const v=out.find(z=>z.code===models[t.model]);
       if(i)t.text+='\n';
       const off=t.text.length;
       if(!v)continue;
       t.text+=v.text;
       // 统一为未减墨选框的百万分比坐标。逐行画布要加回行带偏移。
       const start=band?band.a:0,h=band?band.b-band.a:c.height;
       const coord=([a,b,x,y,r,z])=>[off+a,off+b,Math.floor(x/image.width*1e6),
        Math.floor((start+y/image.height*h)/c.height*1e6),Math.ceil(r/image.width*1e6),
        Math.min(1e6,Math.ceil((start+z/image.height*h)/c.height*1e6))];
       for(const w of v.words){
        if(w.score!=null)t.spans.push([off+w.start,off+w.end,w.score]);
        if(w.glyphs?.length)t.loc.push([...coord([w.start,w.end,...w.box]),w.glyphs.map(coord)])
       }
      }
     }finally{if(lines)image.width=image.height=0}
    }
    items.push(...pair)
   }
   await read(false);
   if(radius&&rows.length&&rows.length<=18&&rows.length===bands.length)await read(true)
  }finally{c.width=c.height=0}
 }
 if(!items.some(c=>c.text.trim()))throw Error('各路均未读出文字，请重新框选。');
 return {items,estimate,policy}
}
// 按基字加组合符对齐，换行、空格、长 s 在可见对照中照录。
// 打分另用去空白的字母数字，避免标点较多的一稿主导长度与间距。
const glyphs=s=>s.normalize('NFC').match(/\P{M}\p{M}*|\p{M}+/gu)||[];
const plain=s=>glyphs(s.replaceAll('ſ','s')).filter(t=>/[\p{L}\p{N}]/u.test(t));
function distance(a,b,trace=false){
 const m=a.length,n=b.length,w=n+1;
 if(m>1600||n>1600)throw Error('段落过长，请分成较短的选框。');
 const dirs=trace?new Uint8Array((m+1)*w):null;
 let last=Uint16Array.from({length:w},(_,i)=>i),cur=new Uint16Array(w);
 for(let i=1;i<=m;i++){
  cur[0]=i;
  for(let j=1;j<=n;j++){
   const d=last[j-1]+(a[i-1]===b[j-1]?0:1),up=last[j]+1,left=cur[j-1]+1;
   const v=cur[j]=Math.min(d,up,left);
   if(trace)dirs[i*w+j]=d===v?0:up===v?1:2
  }
  [last,cur]=[cur,last]
 }
 if(!trace)return last[n];
 let i=m,j=n;const pairs=[];
 while(i||j){
  const dir=i?j?dirs[i*w+j]:1:2;
  pairs.push([dir===2?null:--i,dir===1?null:--j])
 }
 return pairs.reverse()
}
function differences(left,right){
 const a=glyphs(left),b=glyphs(right),rows=[];
 let line=1,col=1,run=null;
 for(const [i,j] of distance(a,b,true)){
  const x=a[i]||'',y=b[j]||'';
  if(x===y)run=null;
  else{
   if(!run){run={line,col,left:'',right:''};rows.push(run)}
   run.left+=x;run.right+=y
  }
  if(x==='\n'){line++;col=1;run=null}else if(x)col++
 }
 return rows
}
function confidence(c){
 let n=0,s=0;
 for(const [a,b,p] of c.spans){s+=(b-a)*p;n+=b-a}
 return n?s/n:null
}
const mean=a=>a.reduce((x,y)=>x+y,0)/Math.max(1,a.length);
// 限于常见虚词，不据此改写旧拼法、人名或专名。只用作近似平局的弱证据。
const functionWords=new Set(('der die das des dem den ein eine einer eines einem einen dieser diese dieses diesem diesen jener jene jenes jenem jenen ihr ihre ihrer ihrem ihren sein seyn seine seiner seinem seinen '+
 'und oder aber denn daß dass wenn als weil ob auch noch nur nicht kein keine mehr wie was wer wo so schon hier dort nach zu zur zum aus im in am an auf ab mit um vor von vom für durch über ohne gegen bei unter zwischen bis '+
 'ich er es sie ihm ihn wir uns du sich ist sind war waren wird wurde werden habe hat hatte haben kann man wohl nun sehr doch da dann also').split(' '));
function familiar(text){
 const words=text.normalize('NFC').replaceAll('ſ','s').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
 return new Set(words.filter(w=>functionWords.has(w))).size
}
function rank(items){
 if(!items.length||items.length>10)throw Error('请检查候选数量。');
 const xs=items.map(c=>plain(c.text)),scores=items.map(confidence);
 const peers=([0,1]).map(k=>items.flatMap((c,i)=>c.model===k&&xs[i].length?[i]:[]));
 const dist=xs.map(()=>[]);
 for(const [i,x] of xs.entries())for(let j=0;j<=i;j++)dist[i][j]=dist[j][i]=i===j?0:distance(x,xs[j]);
 const len=Math.max(1,mean(xs.filter(x=>x.length).map(x=>x.length)));
 // 先分别算与两个模型的平均字差，再等权合并。跨模型词置信没有统一量尺，仅提示低分处。
 const ranked=items.map((c,i)=>{
  const diff=mean(peers.filter(p=>p.length).map(p=>mean(p.map(j=>dist[i][j]))));
  const conf=scores[i],known=familiar(c.text);
  const value=xs[i].length?diff-.45*known:1e6;
  return {index:i,diff,conf,value,known}
 }).sort((a,b)=>a.value-b.value||a.index-b.index);
 const first=ranked[0],top=items[first.index],warnings=[];
 const next=ranked.find(t=>dist[first.index][t.index]>0);
 const support=peers.map(p=>p.filter(j=>!dist[first.index][j]).length);
 if(!xs[first.index].length)throw Error('没有读出字母或数字，请检查选框。');
 if(peers.some(p=>!p.length))warnings.push('只有一个模型读出字母或数字');
 if(xs.some(t=>!t.length))warnings.push('有路线漏读');
 if(first.diff/len>.12)warnings.push('候选间的平均字差偏大');
 if(next&&next.value-first.value<.35)warnings.push('前两种读法接近，难分高下');
 if(first.conf!=null&&first.conf<60)warnings.push('首选的词置信偏低');
 if(new Set(items.map(t=>t.text.match(/\d+|[*†‡§]+/gu)?.join(' ')||'')).size>1)warnings.push('数字或注号不一致');
 if(items.some(t=>/\p{Script=Greek}/u.test(t.text)))warnings.push('疑有希腊文，请框选局部核对');
 return {ranked,support,warnings}
}
// 仅限可以解释的短词形和相邻关系。方言、专名、引文残片均可例外。
// ϑ 等异体只在查词时折合。输出仍沿用读数的原拼法。
const bare=t=>t.normalize('NFD').replace(/\p{M}/gu,'');
const form=t=>t.normalize('NFC').toLowerCase().replaceAll('ϑ','θ').replaceAll('ϲ','σ');
const forms=new Map(),cases=new Map();
function register(s,k=''){
 for(const word of s.normalize('NFC').split(' ')){
  const stem=bare(word);
  if(!forms.has(stem))forms.set(stem,new Set());
  forms.get(stem).add(word);
  if(k)cases.set(word,k)
 }
}
register('ὁ ἡ οἱ αἱ','主');
register('τοῦ τῆς τῶν','属');
register('τῷ τῇ τοῖς ταῖς','与');
register('τόν τὸν τήν τὴν τούς τοὺς τάς τὰς','宾');
register('τό τὸ τά τὰ','主宾');
register('αὐτός αὐτὸς αὐτή αὐτὴ αὐτό αὐτὸ αὐτοῦ αὐτῆς αὐτῷ αὐτῇ αὐτόν αὐτὸν αὐτήν αὐτὴν αὐτοί αὐτοὶ αὐταί αὐταὶ αὐτά αὐτὰ αὐτῶν αὐτοῖς αὐταῖς αὐτούς αὐτοὺς αὐτάς αὐτὰς');
register('ἐγώ ἐγὼ ἐμοῦ μου ἐμοί ἐμοὶ μοι σύ σὺ σου σοί σοὶ σοι ἡμεῖς ὑμεῖς ἡμῶν ὑμῶν ἡμῖν ὑμῖν ἡμᾶς ὑμᾶς');
register('καί καὶ ἤ ἢ ἦ ἥ ἣ ἀλλά ἀλλὰ δέ δὲ μέν μὲν γάρ γὰρ οὖν ὅτι ὅτε ἵνα εἰ εἰς ἐκ ἐξ ἀπό ἀπὸ ἐν ἕν σύν σὺν πρό πρὸ ὑπό ὑπὸ ἐπί ἐπὶ πρὸς πρός παρά παρὰ διά διὰ μετά μετὰ');
register('οὐ οὐκ οὐχ μή μὴ οὔτε οὔπω ἔτι νῦν τότε οὕτως ὡς ὅς ὃς ὅ ὃ τίς τὶς τί τι τις πᾶς πᾶσα πᾶν πάντα πάντων');
register('εἰμί εἰμὶ εἶ ἐστι ἐστίν ἐστί ἐστιν ἐστὶν ἐστὶ ἐσμέν ἐσμὲν ἐστέ ἐστὲ εἰσί εἰσὶ εἰσίν εἰσὶν ἦν εἶναι');
const governs=new Map([['ἐν','与'],['σύν','与'],['σὺν','与'],['εἰς','宾'],['ἐκ','属'],['ἐξ','属'],['ἀπό','属'],['ἀπὸ','属'],['πρό','属'],['πρὸ','属']]);
function grammar(text){
 const notes=[],risks=[];let score=0,links=0;
 const plus=(n,t)=>{score+=n;notes.push(t)};
 const risk=(n,t)=>{score-=n;risks.push(t)};
 const norm=text.normalize('NFC');
 const parts=Array.from(norm.matchAll(/[\p{L}\p{M}\p{N}]+/gu));
 let previous='',end=0;
 for(const part of parts){
  const raw=part[0],w=form(raw),key=bare(w),seq=glyphs(w);
  if(/\S/u.test(norm.slice(end,part.index)))previous='';
  end=part.index+raw.length;
  if(!/\p{Script=Greek}/u.test(w)||/[\p{Script=Latin}\p{N}]/u.test(w)){
   risk(1.05,raw+' 含非希腊字母或数字，查混排');previous='';continue
  }
  const list=forms.get(key);
  if(list?.has(w))plus(.65,raw+' 可见于常用词形'+(cases.has(w)?'（冠词'+cases.get(w)+'格）':''));
  else if(list)risk(.18,raw+' 与本地常用词形不同');
  let accents=0,breaths=0;
  for(const [i,t] of seq.entries()){
   const ch=bare(t),m=t.normalize('NFD').slice(1),vowel=/[αεηιουω]/u.test(ch);
   const ac=m.match(/[\u0300\u0301\u0342]/gu)||[],br=m.match(/[\u0313\u0314]/gu)||[];
   accents+=ac.length;breaths+=br.length;
   if((ac.length&&!vowel)||ac.length>1||m.includes('\u0342')&&/[εο]/u.test(ch))risk(1.2,t+' 重音位置可疑');
   if(br.length&&!(i===0&&(vowel||ch==='ρ')||i===1&&/^(?:[αεηοω][ιυ]|ου|υι)/u.test(key)||ch==='ρ'&&key.includes('ρρ')))risk(.7,t+' 查气符位置或缩合');
   if(m.includes('\u0345')&&!/[αηω]/u.test(ch)||m.includes('\u0308')&&!/[ιυ]/u.test(ch))risk(1.25,t+' 查下标或分音符');
   if(m.includes('\u0345')&&i>0&&i<seq.length-1&&!/^[αηω]ς$/u.test(key.slice(i)))risk(.32,t+' 在词中带下标，请查残墨');
   if((ch==='ς'&&i!==seq.length-1)||ch==='σ'&&i===seq.length-1)risk(.4,t+' 查词界')
  }
  if(breaths>1)risk(.45,raw+' 有多处气符');
  if(accents>1)risk(.55,raw+' 重音不止一处，查后倚词');
  if(!breaths&&/^[αεηιουωρ]/u.test(key)&&raw!==raw.toUpperCase())risk(.35,raw+' 词首或缺气符');
  if(!accents&&seq.length>3&&!list?.has(w)&&raw!==raw.toUpperCase())risk(.26,raw+' 未见重音');
  const expected=governs.get(previous),article=cases.get(w),prior=cases.get(previous);
  if(expected&&article){
   links++;
   if(article.includes(expected))plus(1.45,previous+' '+w+'  中介词后接'+expected+'格');
   else risk(1.45,previous+' 后常用'+expected+'格，请查冠词')
  }else if(prior&&seq.length>2&&!article){
   const ending=/\u0345$/u.test(w.normalize('NFD'))||/(οις|αις)$/u.test(key)?'与':/(ου|ων)$/u.test(key)?'属':'';
   if(ending){
    links++;
    if(prior.includes(ending))plus(.6,previous+' '+w+' 的词尾与冠词相合');
    else risk(.38,previous+' '+w+' 的词尾和冠词可能不合')
   }
  }
  previous=w
 }
 if(/[᾿᾽῾‘’'"“”]\s*[αεηιουωρΑΕΗΙΟΥΩΡ]/u.test(norm.normalize('NFD')))risk(.35,'元音或 ρ 前有独立符号');
 return {score,notes:[...new Set(notes)],risks:[...new Set(risks)],links}
}
function hellenic(pairs){
 const R=CriticalRead,vote=R.compare(pairs);
 if(!vote.support)throw Error('没有可比的希腊字母。');
 const key=s=>plain(s).join(''),prior=key(vote.words[0].text);
 const all=pairs.flat().map(key).filter(t=>/\p{Script=Greek}/u.test(t));
 const readings=vote.words.map(w=>{
  const k=key(w.text),evidence=grammar(w.text);
  const same=all.filter(x=>bare(x)===bare(k)).length;
  const exact=all.filter(x=>x===k).length;
  const affinity=mean(all.map(x=>distance(glyphs(x),glyphs(k))));
  const score=/\p{Script=Greek}/u.test(k)?(k===prior?(vote.stable?8:1):0)+.16*same+.12*exact-.42*affinity+evidence.score:-1e6;
  return {...w,evidence,score}
 }).sort((a,b)=>b.score-a.score);
 const result=R.compare(pairs,readings[0].text);
 return {...result,words:readings,changed:readings[0].text!==vote.words[0].text}
}
g.ReadingChoice=Object.freeze({label,collect,rank,differences,grammar,hellenic,distance,familiar});
})(globalThis);

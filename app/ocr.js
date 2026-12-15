// 按需加载随包分发的语言数据。自选文件始终作为字节读取。
function setupOCR($,ticket,show,record){
 const langs={eng:'英语',nor:'挪威语',nld:'荷兰语',pol:'波兰语',jpn_vert:'日文竖排',fraktur:'Fraktur · 多语种',cyrillic:'西里尔字系 · 通用',japanese:'日文字系 · 通用',deu_latf:'德文旧字形 · Fraktur',frk:'德文旧字形 · frk',chi_sim:'简体中文',chi_tra:'繁体中文',deu:'德语',fra:'法语',jpn:'日语',rus:'俄语',spa:'西班牙语',ita:'意大利语',por:'葡萄牙语',kor:'韩语',ara:'现代标准阿拉伯语 · 埃及等',fas:'现代波斯语 · 伊朗',ell:'希腊语',lat:'拉丁语',custom:'其他语言包…'};
 const rtl=code=>code==='ara'||code==='fas';
 function digitHint(text,mode){
  if(!rtl(mode))return '';
  // Inspect a temporary copy for different sets of decimal digits in the same run.
  const mixed=/[0-9][٠-٩۰-۹]|[٠-٩][0-9۰-۹]|[۰-۹][0-9٠-٩]/.test(text.replace(/[\u200e\u200f\u061c]/g,''));
  return mixed?' 检出相邻数字混用了不同字形，请逐位比对原图。':' 请逐位核对日期、页码和数字。';
 }
 function candidateDirection(field,mode){
  field.dir=rtl(mode)?'rtl':'auto';
  field.lang=mode==='ara'?'ar':mode==='fas'?'fa':'';
 }
 Object.entries(langs).forEach(([code,name])=>opt($('lang'),code,name));
 $('lang').onchange=()=>{
  const code=$('lang').value;
  $('extra').hidden=code!=='custom';$('ocrResult').hidden=true;
  $('ocrMsg').textContent=code==='custom'?'选择可信来源的 Tesseract LSTM .traineddata 或 .traineddata.gz，文件名用语言代码。':
   rtl(code)?'双栏正文先读右栏。请对照原件核对点位、数字和词间距。':'';
  cuts()
 };
 const load=path=>new Promise((ok,no)=>{const script=document.createElement('script');script.src=path;script.onload=ok;script.onerror=()=>no(Error('无法载入离线文件，请确认已完整解压。'));document.head.append(script)});
 function cuts(){
  const layout=$('layout').value,top=+$('top').value,mid=+$('mid').value,c=$('paper').querySelector('canvas');
  const order=rtl($('lang').value)?'先右后左':'先左后右';
  $('layout').querySelector('[value="columns"]').textContent='双栏 · '+order;
  $('cuts').hidden=layout==='auto';$('cutInfo').textContent='报头 '+top+'%　栏线 '+mid+'% · 沿彩线核对。'+(layout==='columns'?'正文'+order+'。':'');
  $('paper').querySelectorAll('i').forEach(n=>n.remove());
  if(!c||layout==='auto')return;
  for(const style of [{top:top+'%',width:'100%',height:'2px',left:'0'},{left:mid+'%',height:(100-top)+'%',width:'2px',top:top+'%'}]){
   const n=document.createElement('i');Object.assign(n.style,style,{position:'absolute',pointerEvents:'none',background:'#cf4d28',opacity:'.8'});$('paper').append(n)
  }
 }
 window.cutLines=cuts;
 for(const k of ['layout','top','mid'])$(k).oninput=cuts;
 $('suggest').onclick=()=>{
  const c=$('paper').querySelector('canvas');if(!c)return;
  const w=c.width,h=c.height,data=c.getContext('2d').getImageData(0,0,w,h).data,dark=(x,y)=>data[(x+w*y)*4]<130;
  let best=0,m=Math.round(w/2),t=0;
  // 兼顾装订略斜的栏线。优先找长直线，避免把密排字行当成横线。
  for(let x=Math.round(w*.41);x<w*.59;x+=1)for(let a=-14;a<=14;a++){
   let count=0;for(let y=Math.round(h*.32);y<h*.94;y+=3){
    const u=Math.round(x+(y-h*.54)*a/1000);if(dark(u,y)||dark(u-1,y)||dark(u+1,y))count+=3
   }
   const weight=count-Math.abs(w*.5-x)*.26;if(weight>best){best=weight;m=x}
  }
  for(let y=0;y<h*.39;y++){
   let run=0,max=0,n=0;
   for(let x=0;x<w;x+=2){
    if(dark(x,y)||dark(x,y+1)||dark(x,y+2)){run++;n++}else run=0;
    max=Math.max(max,run)
   }
   if(max>w*.18&&n>w*.21)t=y+5
  }
  if(!t)for(let y=Math.round(h*.055);y<h*.27;y++){
   let count=0;for(let x=0;x<w;x+=2)if(dark(x,y))count++;
   if(count>w*.17){
    for(let i=y-1;i>y-h*.03;i--){let n=0;for(let x=0;x<w;x+=2)if(dark(x,i))n++;
     if(n<w*.012){t=Math.max(0,i-3);break}}
    break
   }
  }
  $('mid').value=best>h*.23?(m/w*100).toFixed(1):50;$('top').value=(t/h*100).toFixed(1);$('layout').value='columns';cuts();
  $('ocrMsg').textContent='这是参考线。请先检查报头和栏间边界，必要时拖动调整。'
 };
 async function recognise(w,canvas,mode,log){
   const W=canvas.width,H=canvas.height,x=Math.round(W*$('mid').value/100),t=Math.round(H*$('top').value/100);
   const part=$('layout').value,margin=Math.max(3,Math.floor(W/235)),rects=[];
   if(part==='auto')rects.push([0,0,W,H,'整页']);
   if((part==='columns'||part==='head')&&t>0)rects.push([0,0,W,t,'报头']);
   // Only the order of column regions changes. Keep the header first and never reverse OCR text.
   const left=[0,t,x-margin,H-t,'左栏'],right=[x+margin,t,W-x-margin,H-t,'右栏'];
   if(part==='columns')rects.push(...(rtl(mode)?[right,left]:[left,right]));
   if(part==='left')rects.push(left);
   if(part==='right')rects.push(right);
   failIf(!rects.length,'请先设置报头高度。');
   const results=[];
   for(const [a,b,width,height,label] of rects){
    const c=document.createElement('canvas'),factor=Math.min(1.85,2850/Math.max(width,height));
    c.width=Math.round(width*factor)+32;c.height=Math.round(height*factor)+32;
    const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';g.drawImage(canvas,a,b,width,height,16,16,c.width-32,c.height-32);
    log('识别'+label+'…');await w.setParameters({tessedit_pageseg_mode:label.includes('栏')?'6':'3',user_defined_dpi:'300'});
    let r=(await w.recognize(c)).data.text.trim();
    if(!r&&part==='auto'){
     await w.setParameters({tessedit_pageseg_mode:'6'});r=(await w.recognize(c)).data.text.trim()
    }
    results.push(r)
   }
   return results.join('\n\n').trim()
 }
 let busy=false,candidate,original,oldMode;
 $('compareOcr').onclick=()=>{
  const current=$('lang').value;
  const alt={deu:'deu_latf',deu_latf:'deu',frk:'deu_latf',jpn:'japanese',jpn_vert:'japanese',japanese:'jpn',rus:'cyrillic',cyrillic:'rus',fraktur:'eng'};
  if(!Object.hasOwn(alt,current)&&!['nor','nld','pol','lat','ita','fra','spa','por','eng'].includes(current))return show('请选择另一语言再识别。可先将当前结果填入转写框。',true);
  const target=alt[current]||'fraktur';
  if(!confirm('保留当前结果，另用“'+langs[target]+'”试读。通用 Fraktur 只适合类似哥特体的印刷字形，不能据此恢复任意手写体。继续吗？'))return;
  $('lang').value=target;$('ocr').click()
 };
 $('swapOcr').onclick=()=>{
  if(candidate!==ticket())return;
  const prev=$('ocrCompare').value,old=$('ocrText').value;
  $('ocrText').value=prev;$('ocrCompare').value=old;
  const code=$('lang').value;$('lang').value=oldMode;lastMode=oldMode;oldMode=code;
  $('lang').dispatchEvent(new Event('change'));$('ocrResult').hidden=false;
  candidateDirection($('ocrText'),lastMode);candidateDirection($('ocrCompare'),oldMode);
  $('compareOcr').hidden=rtl(lastMode);
  $('otherName').textContent='对读稿 · '+langs[oldMode];original=prev;$('ocrMsg').textContent='当前候选 · '+langs[lastMode]+digitHint(prev,lastMode)
 };
 let lastMode;
 $('ocrText').readOnly=true;
 $('ocr').onclick=async()=>{
  if(busy)return;
  const previous=candidate===ticket()?$('ocrText').value:'';
  const page=ticket(),log=s=>{if(page===ticket())$('ocrMsg').textContent=s};
  let url,w,timer,expired=false;
  for(const k of ['layout','top','mid','suggest'])$(k).disabled=true;busy=true;$('ocr').disabled=$('lang').disabled=true;$('ocrResult').hidden=true;
  try{
   const canvas=$('paper').querySelector('canvas'),mode=$('lang').value;
   failIf(!canvas||!Object.hasOwn(langs,mode),'请等原页显示后再开始。');
   log('正在加载本机语言数据…');
   if(!window.FlorianOCR)await load('app/vendor/ocr.local.js');
   const db=window.FlorianOCR;
   let code=mode,data;
   if(code==='custom'){
    const file=$('langFile').files[0];
    failIf(!file||file.size>96*1024**2||!/^[a-zA-Z0-9_-]{2,32}\.traineddata(?:\.gz)?$/.test(file.name),'请选择不超过 96 MiB 的语言包，例如 nld.traineddata。');
    code=file.name.split('.')[0];data=new Uint8Array(await file.arrayBuffer())
   }else{
    if(!db[code])await load('app/vendor/lang/'+code+'.js');data=bytes(db[code])
   }
   url=URL.createObjectURL(new Blob([db.worker],{type:'text/javascript'}));
   const result=await Promise.race([(async()=>{
    w=await Tesseract.createWorker([{code,data}],1,{workerPath:url,workerBlobURL:false,cacheMethod:'none',gzip:data[0]===31&&data[1]===139,logger:v=>{if(v.status==='recognizing text')log('识别中 '+Math.round(v.progress*100)+'%')},errorHandler:()=>{}});
    if(expired){w.terminate();return}
    return recognise(w,canvas,mode,log);
   })(),new Promise((_,no)=>{timer=setTimeout(()=>{expired=true;no(Error('识别超时。请核对语言文件并重试。'))},180000)})]);
   if(ticket()!==page)return;
   failIf(!result||result.length>30000,'没有得到合适的转写，请检查扫描质量、语言或手动录入。');
   $('ocrCompareBox').hidden=!previous;
   candidateDirection($('ocrText'),mode);candidateDirection($('ocrCompare'),lastMode);
   $('compareOcr').hidden=rtl(mode);
   if(previous){$('ocrCompare').value=previous;oldMode=lastMode;$('otherName').textContent='对读稿 · '+langs[lastMode]}
   candidate=page;original=result;lastMode=mode;$('ocrText').value=result;$('ocrResult').hidden=false;log(langs[mode]+' · 识别结果待核，原转写尚未改动。'+digitHint(result,mode))
  }catch(e){if(previous&&page===ticket()){$('lang').value=lastMode;$('lang').dispatchEvent(new Event('change'));$('ocrResult').hidden=false}log('识别失败。'+e.message);show('请检查语言包、图像质量和浏览器支持。原文未变。',true)}
  finally{clearTimeout(timer);w?.terminate();if(url)URL.revokeObjectURL(url);busy=false;for(const k of ['layout','top','mid','suggest'])$(k).disabled=false;$('lang').disabled=false;$('ocr').disabled=!$('paper').querySelector('canvas')}
 };
 $('ocrApply').onclick=()=>{
  if(candidate!==ticket()||!safe($('ocrText').value))return show('请重新识别本页或核对候选文字。',true);
  if($('text').value.trim()&&!confirm('替换本页转写并撤回核对标记？请另行复查原译稿。'))return;
  record(original);$('text').value=$('ocrText').value;$('text').dispatchEvent(new Event('input',{bubbles:true}));$('ocrResult').hidden=true;$('ocrMsg').textContent='已填入转写。请核对人名、数字与否定词。'+(rtl(lastMode)?digitHint(original,lastMode):'')
 }
}

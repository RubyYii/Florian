// 按需加载随包分发的语言数据。自选文件始终作为字节读取。
function setupOCR($,ticket,show,record,documentInfo){
 const langs={eng:'英语',nor:'挪威语',nld:'荷兰语',pol:'波兰语',jpn_vert:'日文竖排',fraktur:'Fraktur · 多语种',cyrillic:'西里尔字系 · 通用',japanese:'日文字系 · 通用',deu_latf:'德文旧字形 · Fraktur',frk:'德文旧字形 · frk',chi_sim:'简体中文',chi_tra:'繁体中文',deu:'德语',fra:'法语',jpn:'日语',rus:'俄语',spa:'西班牙语',ita:'意大利语',por:'葡萄牙语',kor:'韩语',ara:'现代标准阿拉伯语 · 埃及等',ell:'希腊语',lat:'拉丁语',fas:'现代波斯语 · 伊朗',enm:'中古英语',frm:'中古法语',ita_old:'旧意大利语',spa_old:'旧西班牙语',grc:'古希腊语',chi_sim_vert:'简中竖排',chi_tra_vert:'繁中竖排',kor_vert:'韩文竖排',};
 for(const [code,title] of Object.entries(ScriptProof.names))langs[code]??=title;
 langs.custom='其他语言包…';
 const rtl=code=>ScriptProof.rtl(code);
 const rightFirst=code=>rtl(code)||ScriptProof.vertical(code);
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
 $('lang').value='deu_latf';
 $('lang').onchange=()=>{
  const code=$('lang').value;
  if(ScriptProof.vertical(code)&&model){resetCorrection();info('竖排识别已恢复原图。')}
  $('extra').hidden=code!=='custom';$('ocrResult').hidden=true;
  $('ocrMsg').textContent=code==='custom'?'选择可信来源的 Tesseract LSTM .traineddata 或 .traineddata.gz，文件名用语言代码。':
   rtl(code)?'双栏正文先读右栏。请对照原件核对点位、数字和词间距。':'';
  cuts()
 };
 const load=path=>new Promise((ok,no)=>{const script=document.createElement('script');script.src=path;script.onload=()=>{script.remove();ok()};script.onerror=()=>{script.remove();no(Error('无法载入离线文件，请确认已完整解压。'))};document.head.append(script)});
 let model=null,processed=null,initial=null,viewPreview=true,manualWidth=false;
 let busy=false,candidate,original,oldMode,lastMode,lastKind='',oldKind='',lastScan,oldScan,single;
 const stale=el('p','设置已变，这份候选仍按上次范围和强度识别。请重跑或恢复设置。','ink-stale');
 stale.hidden=true;$('ocrResult').prepend(stale);
 function checkScan(){
   stale.hidden=!lastScan||candidate!==ticket()||lastScan.batch||lastScan.signature===signature();
   $('ocrApply').disabled=!stale.hidden;
 }
 $('ink').addEventListener('inkchange',checkScan);

 function signature(){
  return JSON.stringify([PageInk.signature(),!!model,processed?.flat,processed?.fix])
 }
 function notifyLayout(){checkScan();$('ink').dispatchEvent(new Event('inkchange'))}

 const current=()=>$('paper').querySelector('canvas');
 function info(message='',warning=false){
  $('correctInfo').textContent=message;$('correctInfo').hidden=!message;
  $('correctInfo').classList.toggle('warning',warning)
 }
 function guideHint(){
  if(model)$('cutInfo').textContent='报头 '+$('top').value+'% · '+(viewPreview?'拖动滑块可在原图上调整报头。':'蓝线沿栏缝，橙线标出正文上下界。')
 }
 function toggleView(preview){
  viewPreview=!!(processed&&preview);
  guideHint();
  $('original').querySelector('.row.spread>b').textContent=viewPreview?'校正副本':'原件预览';
  $('viewOriginal').setAttribute('aria-pressed',String(!viewPreview));
  $('viewPreview').setAttribute('aria-pressed',String(viewPreview));
  $('paper').classList.toggle('previewing',viewPreview);
  $('processed').hidden=!viewPreview
 }
 function cutGuide(c,top){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  const {pos,bottom}=model.rule;
  svg.setAttribute('viewBox','0 0 '+c.width+' '+c.height);svg.setAttribute('class','curve-guide');
  svg.setAttribute('aria-hidden','true');
  const line=(d,color)=>{
   const path=document.createElementNS(ns,'path');
   for(const [key,val] of Object.entries({d,stroke:color,'stroke-width':2,'vector-effect':'non-scaling-stroke',fill:'none',opacity:.89}))path.setAttribute(key,val);
   svg.append(path)
  };
  line('M0 '+top+'H'+c.width+'M0 '+bottom+'H'+c.width,'#ba531c');
  let d='';for(let y=top;y<bottom;y+=6)d+=(d?'L':'M')+pos[y].toFixed(1)+' '+y;
  line(d,'#087fc2');$('paper').append(svg)
 }
 function rebuild(){
  if(!model)return;
  const top=Math.round(model.h*+$('top').value/100);
  const flat=$('flatten').checked,fix=manualWidth?$('widthFix').checked:'auto';
  if(processed&&processed.report.top===top&&processed.flat===flat&&processed.fix===fix)return;
  processed=ScanCurve.render(model,{top,flatten:flat,widthFix:fix});
  processed.flat=flat;processed.fix=fix;
  const {preview,report}=processed;
  preview.setAttribute('aria-label','校正副本，左栏和右栏分别识别');
  $('processed').replaceChildren(preview);
  $('processed').dataset.report=JSON.stringify(report);
  const bends=report.columns.some(c=>c.bend>0),wide=report.columns.filter(c=>c.stretch>0).length;
  const effect=['沿黑线分栏',bends?'已拉直弯行':'',wide===2?'两栏已补偿窄字':wide? (report.columns[0].stretch?'左栏已补偿窄字':'右栏已补偿窄字'):''].filter(Boolean).join(' · ');
  info(effect+'。“识别本页 OCR”使用校正副本。花体双读按原图定位。'+(report.skipFoot&&!report.blankFoot?'页尾墨迹稀少，仅保留图像。':''));
  $('flatten').disabled=busy||!model.sides.some(s=>s.lines.amp);
  $('widthFix').disabled=busy||!model.sides.some(s=>s.gain)
 }
 function resetCorrection(restore=true){
  if(restore&&initial)for(const k of ['layout','top','mid'])$(k).value=initial[k];
  initial=null;model=null;processed=null;info();toggleView(false);
  $('processed').replaceChildren();delete $('processed').dataset.report;
  $('curveTools').hidden=true;$('correct').setAttribute('aria-pressed','false');$('correct').textContent='校正拍摄畸变';
  $('mid').disabled=busy;$('paper').querySelectorAll('.curve-guide').forEach(n=>n.remove())
 }
 function activate(suggest=false){
  const c=current();if(!c||busy||$('ocr').disabled)return false;
  if(PageInk.canvas()!==c){
   if(!suggest)info('校正使用整张原页。请先在透印与识别范围中点“全部还原”。',true);
   return false
  }
  if(ScriptProof.vertical($('lang').value)){
   info('曲面校正适合横排双栏，竖排请用原图。',true);return false
  }
  try{
   const found=window.ScanCurve?.detect(c);
   if(!found){
    if(!suggest)info('未找到可靠的双栏黑线。保留原排版，可选自动排版或手动分栏。',true);
    return false
   }
   if(suggest&&Math.abs(found.rule.drift)<found.w*.006&&!found.sides.some(s=>s.lines.amp>3))return false;
   initial=Object.fromEntries(['layout','top','mid'].map(k=>[k,$(k).value]));
   model=found;manualWidth=false;
   $('flatten').checked=model.sides.some(s=>s.lines.amp);
   $('widthFix').checked=model.sides.some(s=>s.automatic);
   $('top').value=(model.rule.top/c.height*100).toFixed(1);
   if(!['left','right'].includes($('layout').value)||suggest)$('layout').value='columns';
   $('mid').disabled=true;$('correct').setAttribute('aria-pressed','true');$('correct').textContent='取消校正';
   $('curveTools').hidden=false;cuts();toggleView(!suggest);
   return true
  }catch(e){
   resetCorrection();cuts();info('无法生成校正副本，已保留原排版。',true);return false
  }
 }
 window.useSourceForProof=()=>{
  if(!model)return true;
  if(!confirm('双读的字框对应原页。要取消曲面校正，按原版面双读吗？'))return false;
  resetCorrection();cuts();notifyLayout();return true
 };
 $('correct').onclick=()=>{if(model){resetCorrection();cuts()}else activate();notifyLayout()};
 $('viewOriginal').onclick=()=>toggleView(false);$('viewPreview').onclick=()=>toggleView(true);
 for(const id of ['flatten','widthFix'])$(id).onchange=()=>{if(id==='widthFix')manualWidth=true;rebuild();toggleView(true);notifyLayout()};
 $('savePreview').onclick=()=>{
  if(!processed)return;
  const {key,page}=documentInfo();
  processed.preview.toBlob(b=>{if(b)save(b,key+'-校正副本-'+page+'.png','image/png');else show('未能生成 PNG，请重试。',true)},'image/png')
 };
 function cuts(){
  const c=current();
  if(model&&PageInk.canvas()!==c)resetCorrection();
  const layout=$('layout').value,top=+$('top').value,mid=+$('mid').value;
  const order=rightFirst($('lang').value)?'先右后左':'先左后右';
  $('layout').querySelector('[value="columns"]').textContent='双栏 · '+order;
  $('cuts').hidden=layout==='auto';$('cutInfo').textContent='报头 '+top+'%　栏线 '+mid+'% · 沿彩线核对。'+(layout==='columns'?'正文'+order+'。':'');
  $('paper').querySelectorAll('i,.curve-guide').forEach(n=>n.remove());
  if(!c||layout==='auto')return;
  if(model){
   guideHint();
   cutGuide(c,Math.round(c.height*top/100));rebuild();return
  }
  const [l,t,r,b]=PageInk.bounds().map(v=>v/10),y=t+(b-t)*top/100,x=l+(r-l)*mid/100;
  for(const style of [{top:y+'%',width:(r-l)+'%',height:'2px',left:l+'%'},{left:x+'%',height:(b-y)+'%',width:'2px',top:y+'%'}]){
   const n=document.createElement('i');Object.assign(n.style,style,{position:'absolute',pointerEvents:'none',background:'#cf4d28',opacity:'.8'});$('paper').append(n)
  }
 }
 window.cutLines=()=>{cuts();batchUI();if(busy)lock(true);else $('correct').disabled=!current()};
 $('layout').oninput=()=>{if(model&&$('layout').value==='auto')resetCorrection(false);cuts()};
 $('top').oninput=()=>{if(model)toggleView(false);cuts()};
 $('mid').oninput=cuts;
 $('suggest').onclick=()=>{
  if(model)resetCorrection();
  if(activate(true))return;
  const c=PageInk.canvas();if(!c)return;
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
 async function recognise(w,canvas,mode,log,parts,part,signal){
   const W=canvas.width,H=canvas.height,x=Math.round(W*$('mid').value/100),t=Math.round(H*$('top').value/100);
   const margin=Math.max(3,Math.floor(W/235)),rects=[];
   const whole=(c,label)=>[c,0,0,c.width,c.height,label];
   if(part==='auto')rects.push(whole(canvas,'整页'));
   const both=part==='columns';
   if(both||part==='head'){
    if(parts?.head)rects.push(whole(parts.head,'报头'));
    else if(!parts&&t>0)rects.push([canvas,0,0,W,t,'报头'])
   }
   const left=parts?whole(parts.left,'左栏'):[canvas,0,t,x-margin,H-t,'左栏'];
   const right=parts?whole(parts.right,'右栏'):[canvas,x+margin,t,W-x-margin,H-t,'右栏'];
   if(both)rects.push(...(rightFirst(mode)?[right,left]:[left,right]));
   if(part==='left')rects.push(left);
   if(part==='right')rects.push(right);
   if(both&&parts?.foot&&!parts.report.skipFoot)rects.push(whole(parts.foot,'页尾'));
   failIf(!rects.length,'请先设置报头高度。');
   const results=[],out={text:'',words:[],code:mode};
   for(const [src,a,b,width,height,label] of rects){
    const c=document.createElement('canvas'),factor=Math.min(1.85,2850/Math.max(width,height));
    c.width=Math.round(width*factor)+32;c.height=Math.round(height*factor)+32;
    const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';g.drawImage(src,a,b,width,height,16,16,c.width-32,c.height-32);
    log('识别'+label+'…');
    const psm=ScriptProof.vertical(mode)&&label!=='报头'?'5':label.includes('栏')?'6':parts&&height<width*.13?'6':'3';
    await w.setParameters({tessedit_pageseg_mode:psm,user_defined_dpi:'300'});
    const read=async()=> (await w.recognize(c,{},{text:true,tsv:part==='auto'})).data;
    let data=await read();
    if(!data.text.trim()&&part==='auto'){
     await w.setParameters({tessedit_pageseg_mode:'6'});data=await read()
    }
    results.push(data.text.trim());
    if(part==='auto')FrakturEngine.append(out,data,{x:a,y:b,w:width,h:height},{width:c.width-32,height:c.height-32});
    c.width=c.height=0;
   }
   const text=results.join('\n\n').trim();
   if(!signal?.aborted&&out.text===text&&part==='auto'){
    try{await NoteScan.detect(canvas,[out],{signal,progress:log})}
    catch(e){if(signal?.aborted)throw e;out.scanFailed=true}
   }
   return {text,hints:out.noteHints||[],scanFailed:out.scanFailed}
 }
 $('compareOcr').onclick=()=>{
  const current=$('lang').value;
  const pair=ScriptProof.select(current,document.getElementById('pr-pair')?.value);
  const alt={deu:'deu_latf',deu_latf:'deu',frk:'deu_latf'};
  const target=alt[current]||ScriptProof.pairs[pair]?.find(x=>x!==current);
  if(!target||!Object.hasOwn(langs,target))return show('请选择另一语言再识别。可先将当前结果填入转写框。',true);
  const warning=target==='fraktur'?' 通用 Fraktur 只适合类似哥特体的印刷字形。':'';
  if(!confirm('保留当前候选，另用“'+langs[target]+'”试读。'+warning+'继续吗？'))return;
  $('lang').value=target;$('lang').dispatchEvent(new Event('change'));$('ocr').click()
 };
 $('swapOcr').onclick=()=>{
  if(candidate!==ticket())return;
  const prev=$('ocrCompare').value,old=$('ocrText').value;
  $('ocrText').value=prev;$('ocrCompare').value=old;
  const code=lastMode;$('lang').value=oldMode;lastMode=oldMode;oldMode=code;[oldKind,lastKind]=[lastKind,oldKind];[lastScan,oldScan]=[oldScan,lastScan];checkScan();
  $('lang').dispatchEvent(new Event('change'));$('ocrResult').hidden=false;
  candidateDirection($('ocrText'),lastMode);candidateDirection($('ocrCompare'),oldMode);
  $('compareOcr').hidden=false;
  $('otherName').textContent='对读稿 · '+langs[oldMode]+oldKind;original=prev;$('ocrMsg').textContent='当前候选 · '+langs[lastMode]+lastKind+digitHint(prev,lastMode)
 };
 function lock(on){
  busy=on;
  for(const k of ['layout','top','mid','suggest','correct','flatten','widthFix','lang','langFile','runCurve','beginCurve','endCurve','readBatch','batchFlatten','batchWidth'])$(k).disabled=on;
  $('ocr').disabled=on||!current();
  PageInk.lock(on);
  $('correct').disabled=on||!current();
  if(model){
   $('mid').disabled=true;
   $('flatten').disabled=on||!model.sides.some(s=>s.lines.amp);
   $('widthFix').disabled=on||!model.sides.some(s=>s.gain)
  }
 }
 async function withWorker(mode,log,job,signal){
  let url,w,expired=false;
  let timeout,cancel;
  const deadline=new Promise((_,no)=>{
   cancel=()=>no(Error('已停止'));
   if(signal?.aborted)cancel();else signal?.addEventListener('abort',cancel,{once:true})
  });
  const keepAlive=()=>{
   clearTimeout(timeout);
   return new Promise((_,no)=>{timeout=setTimeout(()=>no(Error('识别超时，请核对语言文件并重试。')),180000)})
  };
  try{
   const prepare=async()=>{
    log('正在加载本机语言数据…');
    if(!window.FlorianOCR)await load('app/vendor/ocr.local.js');
    const db=window.FlorianOCR;
    let code=mode,data;
    if(code==='custom'){
     const file=$('langFile').files[0];
     failIf(!file||file.size>96*1024**2||!/^[a-zA-Z0-9_-]{2,32}\.traineddata(?:\.gz)?$/.test(file.name),'请选择不超过 96 MiB 的语言包，例如 nld.traineddata。');
     code=file.name.split('.')[0];data=new Uint8Array(await file.arrayBuffer())
    }else{
     if(!db[code])await load('app/vendor/lang/'+code+'.js');data=FrakturEngine.decode(db[code]);if(code==='latin')delete db[code]
    }
    if(expired)return;
    url=URL.createObjectURL(new Blob([db.worker],{type:'text/javascript'}));
    w=await Tesseract.createWorker([{code,data}],1,{workerPath:url,workerBlobURL:false,cacheMethod:'none',gzip:data[0]===31&&data[1]===139,logger:v=>{if(!expired&&v.status==='recognizing text')log('识别中 '+Math.round(v.progress*100)+'%')},errorHandler:()=>{}});
    if(expired)w.terminate()
   };
   await Promise.race([prepare(),deadline,keepAlive()]);
   // Time out each page, not the entire volume. Only one worker is retained.
   return await job(async(canvas,parts,part)=>{
    if(expired||signal?.aborted)throw Error('已停止');
    return Promise.race([recognise(w,canvas,mode,log,parts,part,signal),deadline,keepAlive()])
   })
  }finally{
   expired=true;clearTimeout(timeout);signal?.removeEventListener('abort',cancel);
   w?.terminate();if(url)URL.revokeObjectURL(url)
  }
 }
 function offer(result,mode,kind,scan){
  failIf(!result||result.length>30000,'没有得到合适的转写，请检查扫描质量、语言或手动录入。');
  const previous=candidate===ticket()?$('ocrText').value:'';
  $('ocrCompareBox').hidden=!previous;
  candidateDirection($('ocrText'),mode);candidateDirection($('ocrCompare'),lastMode);
  $('compareOcr').hidden=false;
  if(previous){
   $('ocrCompare').value=previous;oldMode=lastMode;oldKind=lastKind;oldScan=lastScan;
   $('otherName').textContent='对读稿 · '+langs[oldMode]+oldKind
  }
  candidate=ticket();original=result;lastMode=mode;lastKind=kind;lastScan=scan;checkScan();
  $('ocrText').value=result;$('ocrResult').hidden=false;
  $('ocrMsg').textContent=langs[mode]+kind+' · 识别结果待核，原转写尚未改动。'+digitHint(result,mode)
 }
 $('ocrText').readOnly=true;
 $('ocr').onclick=async()=>{
  if(busy||$('ocr').disabled||window.GermanProof?.busy())return;
  let selected;try{selected=PageInk.snapshot()}catch(e){return show(e.message,true)}
  const previous=candidate===ticket()?$('ocrText').value:'';
  const page=ticket(),log=s=>{if(page===ticket())$('ocrMsg').textContent=s};
  const canvas=selected.canvas,mode=$('lang').value,part=$('layout').value,copy=processed;
  const active=single=new AbortController(),stamp=signature();
  window.cancelPageOCR=()=>{
   active.abort();single=null;window.cancelPageOCR=null;lock(false)
  };
  lock(true);$('ocrResult').hidden=true;
  try{
   failIf(!canvas||!Object.hasOwn(langs,mode),'请等原页显示后再开始。');
   const {text,hints,scanFailed}=await withWorker(mode,log,read=>read(canvas,copy,part),active.signal);
   const kind=' · '+(copy?'校正副本':PageInk.describe(selected.settings))+
    (scanFailed?' · 注号复读失败，请手动核对。':hints.length?' · 已定位脚注，采用后在文中注栏核对。':'');
   if(page===ticket()&&!active.signal.aborted)offer(text,mode,kind,{settings:selected.settings,signature:stamp,hints,part});
  }catch(e){
   if(page!==ticket()||active.signal.aborted)return;
   if(previous){$('lang').value=lastMode;$('lang').dispatchEvent(new Event('change'));$('ocrResult').hidden=false;checkScan()}
   log('识别失败。'+e.message);show('请检查语言包、图像质量和浏览器支持。原文未变。',true)
  }finally{if(single===active){single=null;window.cancelPageOCR=null;lock(false)}}
 };
 // The batch stays separate from approved transcripts and from project exports.
 let batchDoc=null,batch=null,controller=null;
 function batchUI(){
  const {doc,page}=documentInfo();
  if(batchDoc!==doc){
   controller?.abort();batchDoc=doc;batch=null;
   $('batchCurve').open=false;$('batchStatus').textContent='';
   const n=doc?.numPages||1;
   $('beginCurve').max=$('endCurve').max=n;
   $('beginCurve').value=1;$('endCurve').value=n
  }
  $('batchCurve').hidden=!(doc?.numPages>1);
  $('readBatch').hidden=!batch?.pages.find(p=>p.page===page&&p.text);
  $('getBatch').hidden=!batch?.pages.length
 }
 window.clearOCRPage=()=>{
  resetCorrection();batchUI();candidate=null;original=null;lastScan=oldScan=null;checkScan();
  $('ocrText').value='';$('ocrCompare').value=''
 };
 $('runCurve').onclick=async()=>{
  if(busy||$('ocr').disabled||window.GermanProof?.busy())return;
  const {doc,sha,key,render}=documentInfo(),mode=$('lang').value;
  const start=+$('beginCurve').value,end=+$('endCurve').value;
  const status=s=>{$('batchStatus').textContent=s};
  if(!doc||![start,end].every(Number.isInteger)||start<1||end>doc.numPages||start>end)return status('请按从小到大的 PDF 页序填写范围。');
  if(ScriptProof.vertical(mode))return status('此功能只处理横排双栏，竖排请单页识别。');
  if(batch?.pages.length&&!confirm('重新识别会替换本窗口上次的批量候选。已采用的转写不变。继续吗？'))return;
  const config={flatten:$('batchFlatten').checked,widthFix:$('batchWidth').checked?'auto':false};
  const run={key,sha,mode,start,end,config,pages:[],state:'正在识别'};
  const stop=controller=new AbortController();
  let page=start,done=0;
  batch=run;lock(true);batchUI();$('stopCurve').hidden=false;
  const log=msg=>{if(batch===run&&!stop.signal.aborted)status('第 '+page+' / '+end+' 页 · '+msg)};
  try{
   await withWorker(mode,log,async read=>{
    for(page=start;page<=end;page++){
     if(stop.signal.aborted)break;
     log('检查栏线…');
     let canvas;
     try{
      canvas=await render(doc,page);
      if(stop.signal.aborted)break;
      const detected=ScanCurve.detect(canvas);
      if(!detected){run.pages.push({page,skip:'未找到可靠的双栏黑线，请单页核对'});continue}
      const copy=ScanCurve.render(detected,config);
      const {text}=await read(canvas,copy,'columns');
      if(stop.signal.aborted)break;
      if(!text||text.length>30000){run.pages.push({page,skip:'候选为空或过长，请单页核对'});continue}
      run.pages.push({page,text,geometry:copy.report});done++
     }finally{
      if(canvas)canvas.width=canvas.height=0;
      if(run===batch)batchUI()
     }
    }
   },stop.signal);
   run.state=stop.signal.aborted?'已停止':'已结束'
  }catch(e){
   run.state=stop.signal.aborted?'已停止':'第 '+page+' 页中断，'+e.message
  }finally{
   controller=null;lock(false);$('stopCurve').hidden=true;batchUI();
   if(run===batch){
    const skipped=run.pages.filter(p=>p.skip).map(p=>p.page);
    status(run.state+'。候选 '+done+' 页。'+(skipped.length?'跳过第 '+skipped.join('、')+' 页。':'')+
     (run.pages.length<end-start+1?'未完成 '+(end-start+1-run.pages.length)+' 页。':'')+'原转写未改动。')
   }
  }
 };
 $('stopCurve').onclick=()=>controller?.abort();
 $('readBatch').onclick=()=>{
  const {doc,page}=documentInfo();
  const item=batch?.pages.find(p=>p.page===page);
  if(!item?.text||busy||$('ocr').disabled||doc!==batchDoc||!current())return;
  $('lang').value=batch.mode;$('lang').dispatchEvent(new Event('change'));
  offer(item.text,batch.mode,' · 批量校正第 '+page+' 页'+(item.geometry.skipFoot&&!item.geometry.blankFoot?'（未识别页尾）':''),{batch:true,part:'columns',hints:[]});
  $('ocrResult').scrollIntoView({block:'center'})
 };
 $('getBatch').onclick=()=>{
  if(!batch?.pages.length)return;
  const {key,sha,mode,start,end,config,pages,state}=batch;
  const head=[key+' · 校正识别候选（未核对）',sha,'PDF 第 '+start+' 至 '+end+' 页 · '+langs[mode]+' · '+state,
   '拉直弯行'+(config.flatten?'按页检测':'关闭')+'，补偿窄字'+(config.widthFix?'按页检测':'关闭')+'。未采用的候选不写入原文。'];
  const list=Array.from({length:end-start+1},(_,i)=>{
   const n=start+i,p=pages.find(p=>p.page===n);
   return 'PDF 第 '+n+' 页'+(!p?' · 未完成':p.skip?' · 跳过，'+p.skip:' · 待核对'+(p.geometry.skipFoot&&!p.geometry.blankFoot?'（页尾墨迹稀少，未识别页尾）':'')+'\r\n'+p.text)
  });
  save('\ufeff'+head.join('\r\n')+'\r\n\r\n'+list.join('\r\n\r\n'),'校正候选-'+key+'-'+start+'-'+end+'.txt','text/plain;charset=utf-8')
 };
 $('ocrApply').onclick=()=>{
  if(candidate!==ticket()||(!lastScan?.batch&&lastScan?.signature!==signature())||!safe($('ocrText').value))return show('请重新识别本页或核对候选文字。',true);
  const partial=lastScan.settings?.cropped||['head','left','right'].includes(lastScan.part);
  if((partial||$('text').value.trim())&&!confirm((partial?'本次只识别了部分原页。':'')+'将用识别稿替换本页全部转写，并撤回核对标记。继续吗？'))return;
  record(original,'本机 OCR · '+lastMode+lastKind+'。数字及浅字请核对。',lastScan.hints);$('text').value=$('ocrText').value;$('text').dispatchEvent(new Event('input',{bubbles:true}));$('ocrResult').hidden=true;$('ocrMsg').textContent='已填入转写。请核对人名、数字与否定词。'+digitHint(original,lastMode)
 }
}

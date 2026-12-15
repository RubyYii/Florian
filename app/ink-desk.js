// 原图始终是 paper 的第一张画布。叠层预览与 OCR 输入共用同一张副本。
window.createInkDesk = function createInkDesk($,renderDetail) {
  'use strict';
  const {full,names,inPixels,process,suggest}=InkCore;
  const id=k=>document.getElementById('ink-'+k);
  const paper=$('paper'), desk=$('ink'), hint=id('hint'), peek=id('peek');
  const levels=Array.from(desk.querySelectorAll('[data-ink]'));
  const fields=['l','t','r','b'].map(id);
  const layer=document.createElement('div'), frame=document.createElement('div');
  layer.className='ink-frame';frame.className='ink-region';layer.append(frame);layer.setAttribute('aria-hidden','true');
  const resetText='先试标准。手机截图可再点自动框选，检查页眉和脚注。';
  let original=null, detailed=null, image=null, settings=null, region=full, level='off';
  let lock=false, pending=false, drawing=false, drag=null, showOriginal=false, serial=0;
  const preset=()=>region.some((v,i)=>v!==full[i]);
  const message=(s,bad=false)=>{hint.textContent=s;hint.classList.toggle('ink-error',bad)};
  const pressed=(el,value)=>el.setAttribute('aria-pressed',String(value));
  const label=()=>names[level]+' · '+(preset()?'选区':'整页');
  function describe(s) {
    if(!s)return '原色 · 整页';
    const range=s.cropped?'选区 '+s.region.map(v=>v/10+'%').join(' / '):'整页';
    return (s.level==='off'?'原色':'透印'+names[s.level])+' · '+range;
  }
  function setBox(box) {
    const [l,t,r,b]=box;
    Object.assign(frame.style,{left:l/10+'%',top:t/10+'%',width:(r-l)/10+'%',height:(b-t)/10+'%'});
    frame.classList.toggle('crop',box.some((v,i)=>v!==full[i]));
  }
  function redraw(){
    const busy=lock||pending||!original;
    for(const e of desk.querySelectorAll('button,input'))e.disabled=busy;
    id('run').disabled=busy||drawing;
    id('all').disabled=busy||(!preset()&&!drawing);
    id('reset').disabled=busy||(!settings&&!drawing);
    id('state').textContent=pending?'正在处理…':label();
    for(const e of levels)pressed(e,e.dataset.ink===level);
    pressed(id('draw'),drawing);id('draw').textContent=drawing?'退出框选':'手动框选';
    paper.classList.toggle('ink-drawing',drawing);
    peek.disabled=!settings||pending||drawing;
    peek.textContent=showOriginal?'看处理图':'看原图';pressed(peek,showOriginal);
    layer.hidden=showOriginal||(!settings&&!drawing);
    setBox(region);
    if(image&&image!==original)image.hidden=drawing;
    if(!lock){
      $('ocr').disabled=busy||drawing;
      const run=document.getElementById('pr-run');if(run)run.disabled=busy||drawing;
    }
    for(const k of ['layout','top','mid','suggest'])$(k).disabled=busy||drawing;
  }
  function cancelDrag(){
    if(drag && paper.hasPointerCapture(drag.id))paper.releasePointerCapture(drag.id);
    drag=null;drawing=false;
  }
  function reset(){
    serial++;cancelDrag();showOriginal=lock=pending=false;
    frame.replaceChildren();layer.remove();image=original=detailed=settings=null;
    level='off';region=full;id('fine').open=false;
    fields.forEach((f,i)=>f.value=region[i]/10);
    message(resetText);redraw();
  }
  function ready(canvas){
    original=image=canvas;paper.append(layer);redraw();
  }
  function lockUI(value){
    lock=value;
    if(lock){$('ocr').disabled=true;document.getElementById('pr-run').disabled=true}
    redraw();
  }
  function snapshot(){
    if(!image||pending||drawing||lock)throw Error('请等画面就绪并结束框选后再识别。');
    return {...InkCore.forOCR(image,settings),signature:signature()};
  }
  function signature(){
    return JSON.stringify([region,level,$('layout').value,+$('top').value,+$('mid').value]);
  }
  function emit(){desk.dispatchEvent(new Event('inkchange'))}
  for(const k of ['layout','top','mid'])$(k).addEventListener('input',emit);
  $('suggest').addEventListener('click',()=>queueMicrotask(emit));
  async function update(next,box,tip){
    if(!original||pending||lock)return;
    const [l,t,r,b]=box;
    if(!box.every(v=>Number.isFinite(v)&&v>=0&&v<=1000)||r-l<10||b-t<10){
      message('选区无效。右边应在左边以右，下边应在上边以下，宽高至少占整页的 1%。',true);
      return;
    }
    cancelDrag();showOriginal=false;
    const token=++serial, active=next!=='off'||box.some((v,i)=>v!==full[i]);
    pending=true;redraw();message('正在准备本页识别副本…');
    try {
      if(active&&!detailed){
        const result=await renderDetail(original);
        if(token!==serial)return;
        detailed=result;
      }
      const source=active?detailed:original;
      const copy=active?process(source,box,next):original;
      if(token!==serial)return;
      region=box.slice();level=next;
      settings=active?{version:1,level,region:region.slice(),cropped:preset(),unit:'1/1000',sourceWidth:source.width,sourceHeight:source.height,previewWidth:original.width,previewHeight:original.height}:null;
      image=copy;
      frame.replaceChildren();if(image!==original)frame.append(image);
      if(!active)detailed=null;
      fields.forEach((f,i)=>f.value=region[i]/10);
      message(tip||(active?(preset()?'识别框内文字。请确认页眉、页码和脚注都在框内。':'将使用处理图识别。点“看原图”对照标点和细笔画。'):resetText));
      window.cutLines?.();emit();
    }catch(e){
      if(token===serial)message(e.message||'无法创建副本，请缩小范围后重试。',true);
    }finally{
      if(token===serial){pending=false;redraw()}
    }
  }
  for(const button of levels)button.onclick=()=>update(button.dataset.ink,region,
    button.dataset.ink==='strong'?'加强会使细笔画消失。请核对数字、变音点和脚注。':'');
  id('reset').onclick=()=>update('off',full);
  id('all').onclick=()=>update(level,full);
  id('set').onclick=()=>update(level,fields.map(f=>Math.round(f.valueAsNumber*10)));
  id('auto').onclick=()=>{
    const box=suggest(original);
    if(!box){message('没有找到稳定的文字区，范围未变。可用手动框选。',true);return}
    update(level,box,'已建议范围。请检查页眉、行尾和脚注，框外内容不参与识别。');
  };
  id('run').onclick=()=>{
    const btn=document.getElementById('pr-run');
    if(btn&&!btn.disabled){btn.click();$('proof').scrollIntoView({block:'start'})}
  };
  peek.onclick=()=>{
    showOriginal=!showOriginal;redraw();
    message(showOriginal?'正在看原图，识别仍按所选范围和强度进行。':'已显示识别副本。若浅字消失，请调低强度。');
  };
  id('draw').onclick=()=>{
    if(drawing)cancelDrag();else drawing=true;
    showOriginal=false;redraw();
    message(drawing?'在下方原图拖出矩形。按 Esc 取消，或展开“微调四边”输入位置。':'已退出框选，范围未变。');
    if(drawing)paper.scrollIntoView({block:'nearest'});
  };
  const position=e=>{
    const rect=paper.getBoundingClientRect();
    return [(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height].map(v=>Math.max(0,Math.min(1000,Math.round(v*1000))));
  };
  function rectFor(e){
    const [x,y]=position(e),[a,b]=drag.start;
    return [Math.min(x,a),Math.min(y,b),Math.max(x,a),Math.max(y,b)];
  }
  paper.addEventListener('pointerdown',e=>{
    if(!drawing||lock||pending||drag||!e.isPrimary||e.button!==0)return;
    e.preventDefault();paper.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,start:position(e)};
  });
  paper.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)setBox(rectFor(e))});
  paper.addEventListener('pointerup',e=>{
    if(drag?.id!==e.pointerId)return;
    const box=rectFor(e);cancelDrag();redraw();update(level,box);
  });
  function abortDraw(){if(drawing){cancelDrag();redraw();message('已取消框选，范围未变。')}}
  paper.addEventListener('pointercancel',abortDraw);
  paper.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId)abortDraw()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')abortDraw()});
  desk.addEventListener('toggle',()=>{if(!desk.open){abortDraw();if(showOriginal)message('已显示识别副本。请确认细笔画。');showOriginal=false;redraw()}});
  async function restore({layout,top,mid,ink}){
    if(!original||pending||lock)throw Error('请等扫描页载入和识别结束。');
    $('layout').value=layout;$('top').value=top;$('mid').value=mid;
    await update(ink?.level||'off',ink?.region||full,'已调回识别时的范围和版面。请核对原图。');
  }
  return {reset,ready,lock:lockUI,snapshot,signature,describe,restore,bounds:()=>region,canvas:()=>image,unfiltered:()=>level==='off'?image:process(detailed,region,'off')};
};

// 只重绘选区。减墨作用于 OCR 临时画布，原件和普通双读均保留。
((root)=>{
'use strict';
const labels=['高分辨率 · 原色','高分辨率 · 轻减墨','高分辨率 · 强减墨'];
function check(signal){
 if(signal?.aborted)throw new DOMException('已停止','AbortError');
}
// 白底黑字，水平和垂直分两次取局部最大亮度，避免将细笔画加粗。
async function lighten(c,r,signal){
 if(!r)return;
 const w=c.width,h=c.height,g=c.getContext('2d'),pixels=g.getImageData(0,0,w,h);
 const a=pixels.data,tmp=new Uint8Array(w*h);
 for(let pass=0;pass<2;pass++){
  for(let y=0;y<h;y++){
   if(y%256===0){await new Promise(resolve=>setTimeout(resolve,0));check(signal)}
   for(let x=0,i=y*w;x<w;x++,i++){
    let m=0;
    if(!pass){
     const end=i+Math.min(r,w-1-x);
     for(let j=i-Math.min(r,x);j<=end;j++){
      const t=j*4,v=(77*a[t]+150*a[t+1]+29*a[t+2]+128)>>8;
      if(v>m)m=v;
     }
     tmp[i]=m;
    }else{
     const end=i+w*Math.min(r,h-1-y);
     for(let j=i-w*Math.min(r,y);j<=end;j+=w)if(tmp[j]>m)m=tmp[j];
     a[i*4]=a[i*4+1]=a[i*4+2]=m;
    }
   }
  }
 }
 g.putImageData(pixels,0,0);
}
async function render(doc,page,box,radius,signal,image){
 check(signal);
 const [x,y,w,h]=box;
 if(![0,1,2].includes(radius)||!box.every(Number.isFinite)||x<0||y<0||w<=0||h<=0||x+w>1.00001||y+h>1.00001)throw Error('请核对识别范围与减墨强度。');
 const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true});
 let bitmap;
 try{
  const pg=doc?await doc.getPage(page):null;
  if(!pg)bitmap=await createImageBitmap(image);
  check(signal);
  const dim=pg?pg.getViewport({scale:1}):bitmap;
  const scale=Math.min(pg?Infinity:1,4900/Math.max(dim.width,dim.height),Math.sqrt(11500000/(dim.width*dim.height*w*h)));
  const vp=pg?pg.getViewport({scale}):{width:dim.width*scale,height:dim.height*scale};
  const left=Math.round(vp.width*x),top=Math.round(vp.height*y);
  c.width=Math.max(1,Math.round(vp.width*(x+w))-left);
  c.height=Math.max(1,Math.round(vp.height*(y+h))-top);
  if(c.width<15||c.height<10)throw Error('框选区域过小，请重新框选。');
  g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
  if(pg){
   const task=pg.render({canvasContext:g,viewport:vp,transform:[1,0,0,1,-left,-top]});
   const stop=()=>task.cancel();
   signal?.addEventListener('abort',stop,{once:true});
   try{await task.promise}finally{signal?.removeEventListener('abort',stop)}
  }else g.drawImage(bitmap,-left,-top,vp.width,vp.height);
  check(signal);await lighten(c,radius,signal);check(signal);
  return {canvas:c,sourceWidth:Math.round(vp.width),sourceHeight:Math.round(vp.height)};
 }catch(err){c.width=c.height=0;check(signal);throw err}
 finally{bitmap?.close()}
}
root.DetailOCR=Object.freeze({render,labels:Object.freeze(labels)});
})(globalThis);

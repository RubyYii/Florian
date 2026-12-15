// 只处理单面扫描的临时像素。区域坐标取整到原画布的千分之一，右下边界不包含在内。
(() => {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const full = [0, 0, 1000, 1000];
  const inPixels = (box, w, h) => box.map((v, i) => Math.round(v * (i % 2 ? h : w) / 1000));
  const names = {off:'原色', light:'轻度', normal:'标准', strong:'加强'};
  function percentile(counts, total, q) {
    let x = 0, left = total * q;
    while (x < 255 && (left -= counts[x]) > 0) x++;
    return x;
  }

  // 以分块的亮纸色估计背景，双线性插值消除块边，不硬切成黑白。
  // 旧黄纸的红通道通常较亮。仍保留绿色和蓝色信息，避免只看单色。
  function suppress(image, level) {
    const {data:d, width:w, height:h} = image;
    const ramp = {light:[.32,.88], normal:[.43,.75], strong:[.47,.67]}[level];
    if (!ramp) return;
    const [lo,hi] = ramp;
    const side = clamp(Math.round(Math.min(w,h) / 5), 72, 220);
    const cols = Math.max(1,Math.round(w/side)), rows = Math.max(1,Math.round(h/side));
    const paper = new Float32Array(rows * cols), hist = new Uint32Array(256);
    const value = (i) => (d[i]*12 + d[i+1]*3 + d[i+2]) >> 4;
    for (let j=0; j<rows; j++) for (let i=0; i<cols; i++) {
      const x0=Math.round(i*w/cols), x1=Math.round((i+1)*w/cols);
      const y0=Math.round(j*h/rows), y1=Math.round((j+1)*h/rows);
      hist.fill(0);
      for (let y=y0; y<y1; y++) for (let x=x0; x<x1; x++) hist[value((y*w+x)*4)]++;
      paper[j*cols+i] = Math.max(90,percentile(hist,(y1-y0)*(x1-x0),.81));
    }
    const left=new Uint16Array(w), right=new Uint16Array(w), mix=new Float32Array(w);
    for (let x=0; x<w; x++) {
      const u=clamp((x+.5)*cols/w-.5,0,cols-1);
      left[x]=u|0; right[x]=Math.min(cols-1,left[x]+1); mix[x]=u-left[x];
    }
    const line=new Float32Array(cols);
    for (let y=0,k=0; y<h; y++) {
      const v=clamp((y+.5)*rows/h-.5,0,rows-1), a=v|0, b=Math.min(rows-1,a+1);
      for(let i=0;i<cols;i++)line[i]=paper[a*cols+i]*(1-v+a)+paper[b*cols+i]*(v-a);
      for (let x=0;x<w;x++,k+=4) {
        const bg=line[left[x]]*(1-mix[x])+line[right[x]]*mix[x];
        const ink=(value(k)/bg-lo)*255/(hi-lo);
        d[k]=d[k+1]=d[k+2]=ink;
      }
    }
  }

  // 选取主要的连续文字块，排除白色阅读器工具栏、装订边和孤立污点。
  // 只给出建议。不能根据颜色证明一行属于背页。
  function suggest(canvas) {
    const {width:w,height:h}=canvas;
    const d=canvas.getContext('2d').getImageData(0,0,w,h).data;
    const hist=new Uint32Array(256), warm=new Uint32Array(h);
    let n=0, tinted=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x+=4) {
      const k=(y*w+x)*4;
      if (d[k]-d[k+2]>21 && d[k]>120) {warm[y]++; tinted++}
      hist[d[k]]++;n++;
    }
    const cutoff=clamp(percentile(hist,n,.8)*.59,65,153);
    const dark=(x,y)=>d[(y*w+x)*4]<cutoff;
    const bands=[];
    let band;
    for(let y=0;y<h;y++){
      if(tinted>n*.40 && warm[y]<w*.045)continue;
      let transitions=0,prev=false;
      for(let x=0;x<w;x++) {
        const next=dark(x,y);
        if(next&&!prev)transitions++;
        prev=next;
      }
      if(transitions<Math.max(5,w*.008))continue;
      if(!band || y-band.end>Math.max(14,h*.048)) {
        band={start:y,end:y,weight:0};bands.push(band);
      }
      band.end=y;band.weight+=transitions;
    }
    const best=bands.sort((a,b)=>b.weight-a.weight)[0];
    if(!best||best.end-best.start<h*.07)return null;
    let l=w,r=0;
    const height=best.end-best.start;
    for(let x=0;x<w;x++) {
      let changes=0,prev=false;
      for(let y=best.start;y<=best.end;y++){
        const next=dark(x,y);if(next&&!prev)changes++;prev=next;
      }
      if(changes>=Math.max(3,height*.006)){l=Math.min(x,l);r=x}
    }
    if(r-l<w*.15)return null;
    const p=clamp(height*.019,9,h*.033);
    return [l-p,best.start-p,r+1+p,best.end+1+p].map((v,i)=>clamp(Math.round(v*1000/(i%2?h:w)),0,1000));
  }

  function process(source, box, level) {
    const [x,y,x1,y1]=inPixels(box,source.width,source.height);
    const w=x1-x,h=y1-y;
    if(w<8 || h<8)throw Error('范围太小，请重新框选。');
    if(level==='off' && w===source.width && h===source.height)return source;
    const c=document.createElement('canvas'); c.width=w;c.height=h;
    const ctx=c.getContext('2d');
    if(level==='off')ctx.drawImage(source,-x,-y);
    else {
      const im=source.getContext('2d').getImageData(x,y,w,h);
      suppress(im,level);ctx.putImageData(im,0,0);
    }
    return c;
  }

  // 以连续有墨的扫描行估计印刷字高度。行数太少的区域保持原尺寸。
  function lineHeight(c) {
    const {width:w,height:h}=c;
    const d=c.getContext('2d').getImageData(0,0,w,h).data;
    const heights=[];
    let start=-1,last=-1;
    for (let y=0;y<h;y++){
      let n=0,changes=0,prev=false;
      for(let x=0;x<w;x++){
        const dark=d[(y*w+x)*4]<165;
        if(dark)n++;
        if(dark&&!prev)changes++;
        prev=dark;
      }
      if(n>=w*.024&&changes>=Math.max(4,w/160)){
        if (start<0)start=y;
        last=y;
      }
      if(start>=0&&(y-last>1||y===h-1)){
        const span=last-start+1;
        if(span>=7&&span<h*.15)heights.push(span);
        start=-1;
      }
    }
    heights.sort((a,b)=>a-b);
    return heights.length>=6?heights[Math.floor(heights.length*.5)]:0;
  }
  function forOCR(c,settings){
    if(!settings||settings.level==='off')return {canvas:c,settings};
    // 下游通常再放大 1.85 倍。限制大字号的重复插值，保留小字原分辨率。
    const median=lineHeight(c);
    const ratio=median<24?1:Math.max(.5,Math.round(100*36/(1.85*median))/100);
    let canvas=c;
    if(ratio<1) {
      canvas=document.createElement('canvas');
      canvas.width=Math.round(c.width*ratio);canvas.height=Math.round(c.height*ratio);
      const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';
      ctx.drawImage(c,0,0,canvas.width,canvas.height);
    }
    return {canvas,settings:{...settings,medianInkHeight:median,inputWidth:canvas.width,inputHeight:canvas.height}};
  }

  // 单独换算两轴，PDF.js 的 viewport 和栅格取整可能使两个比例略有差别。
  function restoreBoxes(output, input, original, settings) {
    if(!settings)return;
    const {region,sourceWidth,sourceHeight}=settings;
    const [x0,y0,x1,y1]=inPixels(region,sourceWidth,sourceHeight);
    for(const result of output)for(const token of result.words||[]) {
      if(!token.box)continue;
      token.box=token.box.map((v,i)=>{
        const max=i%2 ? original.height : original.width;
        const size=i%2 ? sourceHeight : sourceWidth;
        const offset=i%2 ? y0 : x0;
        const span=i%2 ? input.height : input.width;
        return clamp((i<2?Math.floor:Math.ceil)((offset+clamp(v,0,span)*(i%2?y1-y0:x1-x0)/span)*max/size),0,max);
      });
    }
  }
  window.InkCore=Object.freeze({full:Object.freeze(full),names:Object.freeze(names),inPixels,suggest,process,forOCR,restoreBoxes});
})();

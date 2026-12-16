'use strict';
// node tools/build-han-evidence.cjs 资料目录 dataset.bin [尚不存在的输出文件]
// 全在本机完成。两种 TTF 只取字体自带的汉字，逐字栅格化为比对用二值字样。
const fs=require('fs'),path=require('path'),crypto=require('crypto'),a=require('assert/strict'),z=require('zlib'),{chromium}=require('playwright');
const [dir,dataset,out]=process.argv.slice(2),read=f=>fs.readFileSync(path.join(dir,f)),json=f=>JSON.parse(read(f)),digest=b=>crypto.createHash('sha256').update(b).digest('hex');
function repertoire(buf){
 const u=i=>buf.readUInt16BE(i),v=i=>buf.readUInt32BE(i);let start=0;
 for(let i=0;i<u(4);i++){const p=12+i*16;if(buf.toString('ascii',p,p+4)==='cmap')start=v(p+8)}
 a.ok(start);const codes=new Set();
 for(let i=0;i<u(start+2);i++){
  const p=start+4+8*i;if(u(p)!==0&&!(u(p)===3&&[1,10].includes(u(p+2))))continue;
  const s=start+v(p+4);
  if(u(s)===4){
   const n=u(s+6)/2;
   for(let j=0;j<n;j++){
    const end=s+14+j*2,delta=u(end+2+4*n),loc=end+2+6*n,offset=u(loc),begin=u(end+2+2*n);
    for(let c=begin;c<=u(end);c++)if(offset?u(loc+offset+2*(c-begin)):((c+delta)&65535))codes.add(c)
   }
  }else if(u(s)===12)for(let j=0;j<v(s+12);j++){
   const pos=s+16+12*j;for(let c=v(pos);c<=v(pos+4);c++)codes.add(c)
  }
 }
 return Array.from(codes).sort((a,b)=>a-b).map(x=>String.fromCodePoint(x)).filter(c=>/^\p{Script=Han}$/u.test(c))
}
const bank=[[],[],[]],bitmaps=[[],[],[]],origins=[[],[],[]],seen=new Set();
function add(k,ch,w,h,ink,from){
 if(!/^\p{Script=Han}$/u.test(ch))return;
 let x=w,y=h,r=0,b=0;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(ink[j*w+i]){x=Math.min(x,i);y=Math.min(y,j);r=Math.max(r,i+1);b=Math.max(b,j+1)}
 if(x>=r||y>=b)return;
 const m=Buffer.alloc(128);
 for(let j=0;j<32;j++)for(let i=0;i<32;i++){
  let t=0;
  for(let u=0;u<2;u++)for(let v=0;v<2;v++)t+=ink[(y+Math.floor((j*2+v+.5)*(b-y)/64))*w+x+Math.floor((i*2+u+.5)*(r-x)/64)];
  if(t>=2)m[4*j+(i>>3)]|=1<<(i%8)
 }
 const tag=k+ch+m.toString('base64');if(seen.has(tag))return;seen.add(tag);
 bank[k].push(ch);bitmaps[k].push(m);origins[k].push(from);
}
const bin=fs.readFileSync(dataset),start=12+bin.readUInt32LE(8),meta=JSON.parse(z.zstdDecompressSync(bin.subarray(12,start)));
let buf,pos=0,last=-1;
for(const [i,key] of meta.keys.split('\n').entries()){
 const j=Math.floor(i/meta.blockSize),w=meta.widths[i],h=meta.heights[i],channels=meta.channels[i],size=w*h*channels;
 if(i%meta.blockSize===0)pos=0;
 const off=pos;pos+=size;
 if(!/\/[ZL]_/.test(key))continue;
 const ch=meta.characters[key.split('/')[0]];if(!ch)continue;
 if(last!==j){const b=meta.blocks[j],loc=start+b.fileOffset;buf=z.zstdDecompressSync(bin.subarray(loc,loc+b.compressedLength));last=j}
 const pixels=buf.subarray(off,off+size),ink=Uint8Array.from({length:w*h},(_,i)=>+(pixels[i*channels]<128));
 add(key.includes('/Z_')?0:1,ch,w,h,ink,0)
}
async function fonts(){
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage({offline:true});
  for(const [index,name] of ['KouzanBrushFontSousyo.ttf','liu.ttf'].entries()){
   const bytes=read(name),chars=repertoire(bytes);console.log(name,chars.length,digest(bytes));
   await page.evaluate(async([data,font])=>{const f=new FontFace(font,Uint8Array.fromBase64(data));await f.load();document.fonts.add(f)},[bytes.toString('base64'),'Glyph'+index]);
   for(let l=0;l<chars.length;l+=256){
    const part=chars.slice(l,l+256);
    const rows=await page.evaluate(([c,font])=>{
     const cv=document.createElement('canvas');cv.width=cv.height=76;
     const ctx=cv.getContext('2d',{willReadFrequently:true});ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='56px '+font;
     return c.map(t=>{ctx.clearRect(0,0,76,76);ctx.fillText(t,38,40);
      const p=ctx.getImageData(0,0,76,76).data;return Uint8Array.from({length:76*76},(_,k)=>+(p[k*4+3]>=90)).toBase64()})
    },[part,'Glyph'+index]);
    part.forEach((ch,i)=>add(2,ch,76,76,Buffer.from(rows[i],'base64'),index+1))
   }
  }
 }finally{await browser.close()}
}
function lexicon(){
 const table={};for(const row of read('ts.txt').toString().split(/\r?\n/)){
  const [t,s]=row.split('\t'),c=s?.split(' ')[0];if(/^\p{Script=Han}$/u.test(t)&&/^\p{Script=Han}$/u.test(c)&&t!==c)table[t]=c
 }
 const pages=[],names=[];
 const sources=['lunyu','daxue','zhongyong','mengzi','shijing','chuci',...Array.from({length:10},(_,j)=>'tang'+j*1000)];
 for(const [j,name] of sources.entries()){
  const obj=json(name+'.json'),chunks=[];
  for(const x of [].concat(obj)){
   if(/千字文|十七帖|石鼓文|封龍山|封龙山|石門頌|石门颂|十八描|文心雕龍|文心雕龙/.test(x.title||''))continue;
   for(const v of x.paragraphs||x.content||[])for(const t of v.match(/\p{Script=Han}{2,}/gu)||[])chunks.push([...t].map(a=>table[a]||a).join(''))
  }
  names.push(['论语','大学','中庸','孟子','诗经','楚辞'][j]||'全唐诗节选');pages.push(chunks.join('|'))
 }
 return {table,names,pages}
}
(async()=>{
 await fonts();const dict=lexicon();
 const data={v:1,fonts:bank.map((c,k)=>({chars:c.join(''),rows:Buffer.concat(bitmaps[k]).toString('base64'),sources:Buffer.from(origins[k]).toString('base64')})),...dict};
 console.log('references',bank.map(g=>[g.length,new Set(g).size]),'context chars',dict.pages.join('').replaceAll('|','').length);
 const payload='/* See THIRD_PARTY.md and app/vendor/han-evidence-notices.txt. Search templates, not a transcription. */\n;globalThis.HanEvidenceData='+JSON.stringify(data)+';\n';
 if(out)fs.writeFileSync(out,payload,{flag:'wx'});else a.equal(digest(payload),digest(fs.readFileSync(path.join(__dirname,'../app/vendor/han-evidence.js'))));
 console.log('bytes',Buffer.byteLength(payload),digest(payload))
})().catch(e=>{console.error(e);process.exitCode=1})

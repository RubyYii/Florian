'use strict';
// Portable local builder. No HTTP, package installation, remote script or AI step.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process'),P=require('./图版校验.js');
function blender(){
 if(process.env.BLENDER_PATH){const t=path.resolve(process.env.BLENDER_PATH);P.must(fs.existsSync(t),'BLENDER_PATH 不存在。');return t}
 const finder=spawnSync(process.platform==='win32'?'where.exe':'which',['blender'],{encoding:'utf8',windowsHide:true});
 if(finder.status===0&&finder.stdout.trim())return finder.stdout.trim().split(/\r?\n/)[0];
 const roots=[path.join(process.env.ProgramFiles||'C:\\Program Files','Blender Foundation'),...Array.from('CDEFGHI',k=>k+':\\Blender')];
 for(const root of roots){
  if(!fs.existsSync(root))continue;
  try{for(const dir of fs.readdirSync(root).filter(x=>/^blender[- ]\d/i.test(x)).sort().reverse()){
    const exe=path.join(root,dir,'blender.exe');if(fs.existsSync(exe))return exe
  }}catch(e){}
 }
 throw Error('找不到 Blender。可设置 BLENDER_PATH 指向 blender.exe。')
}
async function produce(file,exe){
 P.must(file.toLowerCase().endsWith('.drawing.json')&&fs.statSync(file).size<=32*1024*1024,'请选择网页导出的 .drawing.json。');
 const {sha256,...job}=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
 P.must(sha256===await P.seal(job),'制图文件已变更。');
 await P.drawing(job);
 const {pic,d,binding}=job,slug=d.slug;
 P.must(typeof slug==='string'&&/^[a-zA-Z0-9_-]{1,50}$/.test(slug),'图版代号无效。');
 d.picture=pic.startsWith('data:image/png;')?'page.png':'page.jpg';
 const out=fs.mkdtempSync(path.join(path.dirname(file),'图版-'+slug+'-')),def=path.join(out,'drawing.json');
 fs.writeFileSync(path.join(out,d.picture),Buffer.from(pic.split(',')[1],'base64'));fs.writeFileSync(def,JSON.stringify(d,null,2));
 const args=['--background','--factory-startup','--disable-autoexec','--python-exit-code','2','--python',path.join(__dirname,'制作图版.py'),'--',def,out];
 const r=spawnSync(exe,args,{windowsHide:true,shell:false,encoding:'utf8',timeout:180000,maxBuffer:1024*1024*6,env:{...process.env,BLENDER_USER_RESOURCES:path.join(out,'local-blender'),PYTHONUTF8:'1'}});
 if(r.error||r.status!==0){fs.writeFileSync(path.join(out,'Blender.log'),String(r.stdout||'')+String(r.stderr||'')+String(r.error||''));throw Error('制图未完成。请查看 '+path.join(out,'Blender.log'))}
 const mesh=JSON.parse(fs.readFileSync(path.join(out,slug+'.mesh.json'),'utf8'));
 P.must(mesh.definition===await P.hash(fs.readFileSync(def))&&mesh.hash===d.imageHash&&mesh.parts.length,'模型的依据与当前任务不符。');
 const body={format:'plate-1',d,pic,mesh,binding},result={...body,sha256:await P.seal(body)},target=path.join(out,slug+'.plate.json');
 await P.inspect(d,pic,mesh);
 const compiled=JSON.stringify(result);P.must(Buffer.byteLength(compiled)<=32*1024*1024,'生成的图版超过 32 MiB，请分成较小的图。');
 fs.writeFileSync(target,compiled);return target
}
async function batch(names){
 P.must(names.length>0,'请把网页导出的一个或多个 .drawing.json 文件拖到批量制图.cmd 上。');
 const exe=blender(),log=[];
 for(const name of names){
  const start=Date.now();try{
   const target=await produce(path.resolve(name),exe);log.push({ok:true,target,ms:Date.now()-start});console.log('已生成 '+target)
  }catch(e){log.push({ok:false,message:e.message});console.error('跳过 '+path.basename(name)+'　'+e.message)}
 }
 console.log('已生成 '+log.filter(x=>x.ok).length+' 份，跳过 '+log.filter(x=>!x.ok).length+' 份。网页通过“配图与复用”选择生成的 .plate.json。');
 return log
}
if(require.main===module)batch(process.argv.slice(2)).then(log=>{if(log.some(x=>!x.ok))process.exitCode=1}).catch(e=>{console.error(e.message);process.exitCode=1});
module.exports=batch;

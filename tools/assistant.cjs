'use strict';
// 一次启动，一个本机地址。浏览器只能向同源的本机服务提交已预览的文字。
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),crypto=require('node:crypto'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),win=process.platform==='win32';
function client(){
 const dirs=(process.env.PATH||'').split(path.delimiter).filter(p=>path.isAbsolute(p));
 if(win&&process.env.APPDATA)dirs.unshift(path.join(process.env.APPDATA,'npm'));
 for(const dir of dirs){
  const js=path.join(dir,'node_modules','@openai','codex','bin','codex.js');
  if(win&&fs.existsSync(js))return [process.execPath,js];
  const exe=path.join(dir,win?'codex.exe':'codex');if(fs.existsSync(exe))return [exe]
 }
 return null
}
function invoke(args,input='',timeout=120000){
 return new Promise((resolve,reject)=>{
  const cli=client();if(!cli)return reject(Error('未找到 Codex CLI，请查看使用帮助中的安装说明。'));
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'florian-'));
  const env={...process.env};for(const k of Object.keys(env))if(/API_KEY|OPENAI_BASE_URL|CODEX_.*TOKEN|NODE_OPTIONS/i.test(k))delete env[k];
  const child=cp.execFile(cli[0],[...cli.slice(1),...args],{cwd:tmp,windowsHide:true,timeout,maxBuffer:3*1024*1024,encoding:'utf8',env},(err,out,log)=>{
   try{fs.rmdirSync(tmp)}catch{}
   if(err)return reject(Error('Codex 未完成。请检查 ChatGPT 登录、用量、网络及 CLI 版本。不会切换到付费 API。'));
   resolve({out,log})
  });
  child.stdin.on('error',()=>{});child.stdin.end(input,'utf8')
 })
}
async function loggedIn(){
 const {out,log}=await invoke(['login','status'],'',18000);
 if(!/^Logged in using ChatGPT\b/im.test(out+'\n'+log))throw Error('未检测到 ChatGPT 登录，已停止。请用本人 ChatGPT 账户登录 Codex CLI。');
 return true
}
async function codex(prompt){
 await loggedIn();
 const {out}=await invoke(['exec','--ephemeral','--ignore-user-config','--skip-git-repo-check','--sandbox','read-only','--disable','shell_tool','-c','web_search="disabled"','-c','forced_login_method="chatgpt"','--color','never','-'],prompt);
 return out.trim()
}
async function deepseek(prompt,key,request=fetch){
 if(!key)throw Error('未启用 DeepSeek。需在本机启动时单独授权。');
 const r=await request('https://api.deepseek.com/chat/completions',{method:'POST',redirect:'error',signal:AbortSignal.timeout(110000),headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify({model:'deepseek-flash',messages:[{role:'user',content:prompt}],thinking:{type:'disabled'},max_tokens:6000,stream:false})});
 if(!r.ok)throw Error('DeepSeek 返回 '+r.status+'。未改用其他服务。');
 return (await r.json()).choices?.[0]?.message?.content||''
}
const allowed=new Set(['打开工坊.html','使用帮助.html','app/workbench.css','app/vendor/fraktur.css','app/vendor/pdf-lib.min.js','app/vendor/pdf-source.js','app/vendor/three.local.js','app/vendor/ocr.local.js',...['common','reader','samples','shelf','atlas','terrain','relief-gl','project','start','assist','designer','ocr','history','formation','alphabet'].map(x=>'app/'+x+'.js')]);
allowed.add('app/biography.js');
for(const file of ['spread-view.js','spread-align.js','spread.css'])allowed.add('app/'+file);
for(const file of ['illustration-core.js','illustration-demo.js','illustration-panel.js','illustration-match.js','illustration.css'])allowed.add('app/'+file);
for(const f of ['project-files.js','recovery.js','project-center.js','project-center.css'])allowed.add('app/'+f);
for(const f of ['knowledge.js','knowledge-ui.js','knowledge.css','knowledge-store.js','knowledge-aid.js','knowledge-panel.js','knowledge-panel.css'])allowed.add('app/'+f);
for(const f of ['external-sources.js','external-panel.js','external-panel.css'])allowed.add('app/'+f);
allowed.add('app/vendor/pdf-codecs.js');
for(const file of ['vendor/dta19','vendor/dta19-forms','german-lm','german-context'])allowed.add('app/'+file+'.js');
for(const part of ['detail-ocr','source-search','shelf-source','critical-read','reading-choice','german-forms','german-sentence','word-choice','book-glyph','line-read','critical-ui'])allowed.add('app/'+part+'.js');
allowed.add('app/scan-curve.js');
allowed.add('app/han-picture.js');
allowed.add('app/vendor/han-detect.js');
allowed.add('03_战役空间对读.html');
for(const file of ['script-proof.js','script-proof.css'])allowed.add('app/'+file);
for(const f of ['book-check.js','book-check.css','book-queue.js','book-queue.css','review-log.js','review-panel.js','review-local.js','proof-risk.js','review.css'])allowed.add('app/'+f);
for(const part of ['ink.css','ink-core.js','ink-desk.js','inline-notes.js','folio-notes.js','note-scan.js','notes-ui.js','notes.css'])allowed.add('app/'+part);
for (const file of ['glyphs.css','vendor/glyph-faces.css','vendor/glyph-index.js','glyph-data.js','glyph-view.js','ocr-engine.js','fraktur-proof.js'])allowed.add('app/'+file);
allowed.add('字形对照.html');
for (const f of ['01_史料校译.html','app/edition.js','app/edition-core.js','app/edition.css','app/han-grid.js','app/han-study.js','app/vendor/han-evidence.js','app/vendor/han-metric.js','app/han-page.js','app/vendor/han-page-0.js','app/vendor/han-page-1.js','app/han-enhance.js','app/han-lines.js','app/vendor/han-model.js','app/han-proof.js','app/han-proof.css']) allowed.add(f);
allowed.add('app/vendor/db-2024.js');
for(const file of ['halle.html','app/halle.css','app/halle.js'])allowed.add(file);
for(const file of ['campaign.css','campaign.js','campaign-format.js','campaign-map.js','campaign-data.js','campaign-rivers.js',
                   'crossings.css','crossings.js','crossings-data.js','chishui-data.js','crossing-export.js',
                   'town-dem.js','river-town.js','river-west.js','river-network.js','river-detail.js','river-sides.js','river-sides.css','river-relief.js','river-context.js','river-weather.js','procession.js','river-focus.js','river-windows.js','vendor/mapstage-story-core.js'])allowed.add('app/'+file);
allowed.add('app/vendor/script-trial.js');
const media=new Map([['示例/四渡赤水_双方态势.mp4','video/mp4'],['示例/四渡赤水_分段示意.mp4','video/mp4'],['示例/四渡赤水_剪辑与地图素材.zip','application/zip']]);
for(const file of ['app/campaign-relief.js','app/campaign-sheet.js','03_战役讲解.html'])allowed.add(file);
media.set('示例/叙永城景.mp4','video/mp4');
media.set('示例/halle-1839/contents.jpg','image/jpeg');
for(let column=2081;column<=2095;column+=2){
 for(const prefix of ['','s-'])media.set('示例/halle-1839/'+prefix+column+'.jpg','image/jpeg')
}
const sommePath='示例/索姆河1916/';
const mapPage=sommePath+'索姆河_141天同图回放.html';
for(const file of ['04_兵棋推演.html','app/wargame.css','app/wargame.js','app/war-academic.js','app/war-archives.js','app/war-evidence.js','app/war-search.js','app/war-review.js','app/war-review.css'])allowed.add(file);
for(const file of ['map.css','map.js','atlas.js','hex.js','relief.js','series.js','start.js'])allowed.add('app/somme/'+file);
allowed.add(sommePath+'elevation.js');
for(const file of ["141天地图索引.html", "七月二十六日四营部署.html", "九月三日穆凯农场.html", "九月十四日法军正午.html", "八月十四日德方晨图.html", "十月十日德军第29团.html", "德军日图_萨伊.html", "战时日记附图连看.html", "打开军师日览.html", "法德对读_萨伊.html", "澳德对读_穆凯农场.html", "索姆河_141天同图回放.html", "进退记录_穆凯农场.html", "逐日三方补查.html", "data.js"])allowed.add(sommePath+file);
for(const file of ["141天逐日缺口.csv", "后世概图番号索引.csv", "图线时间核对.csv", "方格校正记录.csv", "档案目录线索.csv", "视频步骤索引.csv", "记录与出处.csv", "逐日三方补查.csv"])media.set(sommePath+file,'text/csv; charset=utf-8');
for(const file of ['索姆河_141天同图回放.mp4','军师日览_141天.mp4'])media.set(sommePath+file,'video/mp4');
for(const file of media.keys())allowed.add(file);
function create(key='',runner=codex,probe=loggedIn,other=deepseek,cursive=null){
 const cap=crypto.randomBytes(24).toString('hex');let origin,busy=false;
 const server=http.createServer(async(req,res)=>{
  const reply=(status,data,type='application/json; charset=utf-8',framed=false)=>{
   res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Frame-Options':framed?'SAMEORIGIN':'DENY','X-Content-Type-Options':'nosniff'});
   res.end(typeof data==='object'&&!Buffer.isBuffer(data)?JSON.stringify(data):data)
  };
  const route='/'+cap+'/';
  if(req.headers.host!==origin.slice(7)||!req.url.startsWith(route))return reply(403,{error:'仅限本机窗口。'});
  let file;try{file=decodeURIComponent(req.url.slice(route.length).split('?')[0])||'打开工坊.html'}catch{return reply(400,{error:'路径无效。'})}
  if(req.method==='GET'&&(allowed.has(file)||/^app\/vendor\/lang\/[a-z_]+\.js$/.test(file))){
   const p=path.join(root,file);
   if(!fs.existsSync(p))return reply(404,{error:'缺文件'});
   if(media.has(file)){
    const size=fs.statSync(p).size,headers={'Content-Type':media.get(file),'Cache-Control':'no-store',
     'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Accept-Ranges':'bytes'};
    let start=0,end=size-1;
    const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'');
    if(range&&(range[1]||range[2])){
     if(range[1]){start=Number(range[1]);if(range[2])end=Math.min(end,Number(range[2]))}
     else start=Math.max(0,size-Number(range[2]));
     if(start>end){res.writeHead(416,{...headers,'Content-Range':'bytes */'+size});return res.end()}
     headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
    }
    res.writeHead(headers['Content-Range']?206:200,{...headers,'Content-Length':end-start+1});
    const stream=fs.createReadStream(p,{start,end});
    res.on('close',()=>stream.destroy());stream.on('error',()=>res.destroy());return stream.pipe(res)
   }
   let data=fs.readFileSync(p);
   if(file==='halle.html')data=data.toString('utf8').replace('href="index.html"','href="打开工坊.html#1"');
   if(file==='01_史料校译.html')data=data.toString('utf8').replace("connect-src 'none'","connect-src 'self'").replace('<head>',cursive?'<head><meta name="local-cursive" content="yes">':'<head><meta name="local-assistant" content="yes">');
   if(file==='使用帮助.html')data=data.toString('utf8').replaceAll('href="手册/','href="https://rubyyii.github.io/Florian/手册/');
   if(file==='打开工坊.html')data=data.toString('utf8').replace('img-src data: blob:', 'img-src data: blob: https://books.google.com/googlebooks/images/poweredby.png').replace("connect-src https:","connect-src 'self' https:").replace('<head>','<head><meta name="local-assistant" content="yes">');
   return reply(200,data,file.endsWith('.css')?'text/css':file.endsWith('.js')?'text/javascript; charset=utf-8':'text/html; charset=utf-8',file===mapPage)
  }
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-florian']!=='preview'||!(cursive?['han-line']:['run','status','war-query']).includes(file))return reply(403,{error:'只接受本机工具的确认。'});
  if(file==='han-line')return cursive(req,res,reply);
  if(file==='war-query')return require('./war-licensed.cjs')(req,res,reply);
  try{
   if(file==='status'){
    let state;try{await probe();state='已检测到 ChatGPT 登录。'}catch(e){state=e.message}
    return reply(200,{state,deepseek:!!key})
   }
   let raw='';req.setEncoding('utf8');
   for await(const buf of req){raw+=buf;if(raw.length>36000)return reply(413,{error:'文字过长，请缩小选区。'})}
   const {provider,prompt,approved}=JSON.parse(raw);
   if(!['codex','deepseek'].includes(provider)||approved!==provider||typeof prompt!=='string'||!prompt.startsWith('史料工坊 / ')||prompt.length>32000)return reply(400,{error:'发送内容未确认。'});
   if(busy)return reply(409,{error:'上次请求尚未结束。'});
   busy=true;
   try{
    const text=provider==='codex'?await runner(prompt):await other(prompt,key);
    if(!text||text.length>50000)throw Error('没有取得有效文本。');
    return reply(200,{text})
   }finally{busy=false}
  }catch(e){return reply(422,{error:/^(Codex |未检测|未启用|DeepSeek |没有取得|未找到)/.test(e.message)?e.message:'服务未完成或响应异常。未自动重试或切换服务。'})}
 });
 return {server,listen:()=>new Promise(resolve=>server.listen(0,'127.0.0.1',()=>{origin='http://127.0.0.1:'+server.address().port;resolve(origin+'/'+cap+'/')}))}
}
function readSecret(){
 return new Promise(resolve=>{
  if(!process.stdin.isTTY)return resolve('');
  process.stdout.write('请输入本人的 DeepSeek API Key，输入不显示。直接回车则只用 Codex。\n');
  let s='';process.stdin.setRawMode(true);process.stdin.resume();process.stdin.setEncoding('utf8');
  const keypress=b=>{for(const c of b){if(c==='\u0003')process.exit(0);if(c==='\r'||c==='\n'){process.stdin.off('data',keypress);process.stdin.setRawMode(false);process.stdin.pause();resolve(s.trim());return}
  if(c==='\x7f'||c==='\b')s=s.slice(0,-1);else if(/[!-~]/.test(c)&&s.length<300)s+=c}};
  process.stdin.on('data',keypress)
 })
}
if(require.main===module)(async()=>{
 const key=process.argv.includes('--deepseek')?await readSecret():'';
 const url=(await create(key).listen())+(process.argv.includes('--edition')?encodeURIComponent('01_史料校译.html'):'');
 console.log('史料工坊已在本机启动。只在你逐次确认后发送文字。关闭这个窗口可停止服务。请勿分享本机地址。\n'+url);
 if(win&&!process.argv.includes('--no-open'))cp.execFile('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,env:Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^FLORIAN_.*_API_KEY$/i.test(k)))},()=>{})
})();
module.exports={create,codex,loggedIn,deepseek};

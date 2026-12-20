'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
// 默认使用同一目录树里的十二轴导读和两馆试测。生成物不随 Git 提交。
const root=path.resolve(__dirname,'..');
const G=path.resolve(process.argv[2]||path.join(root,'guide'));
const P=path.resolve(process.argv[3]||path.join(root,'pilot'));
const out=path.join(__dirname,'local');
const read=(...names)=>fs.readFileSync(path.join(...names),'utf8').replace(/^\uFEFF/,'');
const json=(...n)=>JSON.parse(read(...n));
const sha=data=>crypto.createHash('sha256').update(data).digest('hex');
const source=json(G,'图源与定位.json'), {months}=require(path.join(G,'制作与核验','逐月注释.cjs'));
const data=json(P,'记录/核验后.json'), notes=json(P,'记录/短评逐条初核.json');
const {test,more,models,rows}=data, index={}, payload=new Map();
assert.deepEqual(test,json(P,'记录/题本与核对键.json'));
assert.deepEqual(more,json(P,'记录/追加题本.json'));
assert.deepEqual(data.sources,json(P,'材料/来源.json'));
assert.deepEqual(models,['qwen3-vl:4b-instruct','gemma3:4b']);
assert.equal(months.length,12);assert.equal(source.images.length,12);assert.equal(test.cuts.length,6);
function add(name,bytes,hash){
  assert.equal(sha(bytes),hash,name);
  assert.equal(bytes[0],255);assert.equal(bytes[1],216);
  index[name]=hash;
  if(!payload.has(hash))payload.set(hash,bytes.toString('base64'));
}
source.images.forEach((a,i)=>{
  assert.equal(a.title,months[i][0]+months[i][1]);
  const id='B'+String(i+1).padStart(2,'0');
  add(id,fs.readFileSync(path.join(G,a.path)),a.sha256);
  months[i].slice(3,5).forEach((mark,j)=>{
    let [label,x,y,w,h]=mark, f=source.figures[i*2+j];
    assert.equal(f.name,label);assert.deepEqual(f.rect,[x,y,x+w,y+h].map(v=>v*1000));
  });
});
for(const [k,s] of Object.entries(data.sources)){
  assert.equal(s.digest,test.sources[k].sha256);
  if(index[k]) assert.equal(index[k],s.digest);
  add(k,fs.readFileSync(path.join(P,'原图',k+'.jpg')),s.digest);
}
for(const key of [...test.cuts.map(x=>x.hash),...Object.values(more.full)])add(key,fs.readFileSync(path.join(P,'材料',key.slice(0,16)+'.jpg')),key);
assert.equal(payload.size,25);
const original=new Map();
for(const [group,bank,script] of [['局部',test,'月令试测.py'],['追加',more,'追加.py']]){
  const env=json(P,'记录',group+'环境.json');
  for(const [filename,hash] of [['本机推理.py',env.tool_sha],[script,env.experiment_sha]])assert.equal(sha(fs.readFileSync(path.join(P,'脚本',filename))),hash);
  for(const line of read(P,'记录',group+'原始回答.jsonl').trim().split(/\r?\n/)){
    const raw=JSON.parse(line),key=raw.model+'|'+raw.in.id;
    assert(!original.has(key));assert.equal(raw.digest,env.local[raw.model].digest);
    assert(raw.response.done && raw.response.model===raw.model);
    assert.deepEqual(raw.in,bank.rows.find(x=>x.id===raw.in.id));
    original.set(key,raw);
  }
}
assert.equal(original.size,120);assert.equal(rows.length,120);
for(const r of rows){
  const k=r.model+'|'+r.id,t=original.get(k);
  assert(t,k);original.delete(k);
  for(const key of ['q','work','condition','prompt','sha','gold','origin','hint'])assert.equal(r[key],t.in[key]??null);
  assert.equal(r.raw,t.response.message.content);assert.equal(r.choice,t.choice);
  assert.equal(r.finish,t.response.done_reason);assert.equal(r.ok,r.gold?r.choice===r.gold:null);
  if(r.sha)assert(payload.has(r.sha));
  if(!r.gold){
    const a=notes[r.model][r.id];assert.equal(a.length,4);assert(r.raw.includes(a[0])&&r.raw.includes(a[1]));
  }
}
const covers=new Set();
for(const f of test.cuts){
  const q=test.questions.find(q=>q.key===f.question);
  assert.equal(q.parts['AB'.indexOf(f.target)][0],f.work);
  for(const m of models){
    const normal=rows.filter(r=>r.model===m&&r.q===q.key&&r.work===f.work);
    const none=rows.find(r=>r.model===m&&r.q===q.key&&r.condition==='noimage'&&r.hint===f.target);
    const flag=rows.find(r=>r.model===m&&r.condition==='flag_absent'&&r.origin===none.id);
    assert(none&&!none.sha&&flag&&!flag.sha);
    for(const r of normal){
      if(r.condition.startsWith('whole'))assert.equal(r.sha,more.full[f.work]);
      else assert.equal(r.sha,f.hash);
      if(r.gold)assert.equal(r.gold,r.condition.endsWith('_rev')?f.target==='A'?'B':'A':f.target);
    }
    assert.equal(normal.length,q.key==='Q3'?10:7);
    for(const r of [...normal,none,flag])covers.add(m+r.id);
  }
}
assert.equal(covers.size,120);
const db={...data,notes,months,guide:source,index};
const safe=JSON.stringify(db).replaceAll('<','\\u003c');
const images=Array.from(payload,([key,v])=>'<script type="text/plain" id="asset-'+key+'">'+v+'</script>').join('\n');
// 保留原展页在样式末尾的 CRLF，以便从 Git 的 LF 文本重建相同的文件。
const style=read(__dirname,'展页.css').replace(/\r?\n$/,'\r\n');
const doc=read(__dirname,'展页.html').replace('/*STYLE*/',()=>style).replace('/*SCRIPT*/',()=>read(__dirname,'展页.js')).replace('/*DB*/',()=>safe).replace('<!--MEDIA-->',()=>images);
assert(!doc.includes('/*DB*/'));
const file=path.join(out,'月令图·互动展.html');
fs.mkdirSync(path.join(out,'核验'),{recursive:true});
fs.writeFileSync(file,doc);
const proof={file:path.basename(file),bytes:fs.statSync(file).size,sha256:sha(fs.readFileSync(file)),works:14,frames:11,observations:24,answers:covers.size,closed:rows.filter(r=>r.gold).length,open:rows.filter(r=>!r.gold).length,inputs:index};
fs.writeFileSync(path.join(out,'核验/成品校验.json'),JSON.stringify(proof,null,2));
console.log(JSON.stringify({...proof,inputs:undefined}));

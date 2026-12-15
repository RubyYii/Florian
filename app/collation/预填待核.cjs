'use strict';
/*
 * Offline metadata import for the v2 reader. Input is tab-separated UTF-8.
 * The script cannot sign judgments or mark a source as checked.
 */
const fs=require('node:fs'),P=require('node:path'),C=require('./core.js');
const header=C.header+'\t材料类型\t问题类别\t关系\t关联说明';
const ensure=(b,s)=>{if(!b)throw Error(s)};
async function convert(input){
 const lines=String(input).replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n');
 ensure(lines.shift()===header,'请保留首行 13 个列名及列序。');
 const keys=[],extra=[];
 for(const [i,line] of lines.entries()){
  if(!line.trim())continue;
  const cells=line.split('\t').map(x=>x.trim());const num=i+2;
  ensure(cells.length===13,'第 '+num+' 行应有 13 列，请检查换行或制表符。');
  ensure(cells[1]&&cells[9]&&cells[10]&&cells[11],'第 '+num+' 行缺少问题、材料类型、问题类别或关系。');
  keys.push(cells.slice(0,9).join('\t'));
  extra.push({type:cells[9],tag:cells[10],role:cells[11],note:cells[12],num});
 }
 ensure(keys.length>0,'没有内容。');
 const rows=C.batch([C.header,...keys].join('\n')),r=await C.merge([],rows),cases=r.next;
 const index=new Map(cases.map(c=>[c.name,{refs:new Map(c.sources.map(s=>[C.key(s),s])),qs:new Map(c.issues.map(q=>[q.title,q]))}]));
 const edits=new Map(),a=new Map(),b=new Map(),seen=new Map();
 function setOnce(map,key,value,num,field){
  const prior=map.get(key);
  ensure(!prior||prior.value===value,'第 '+num+' 行与第 '+prior?.num+' 行的'+field+'冲突，未选择任一版本。');
  map.set(key,{value,num})
 }
 for(const [i,row] of rows.entries()){
  const {refs,qs}=index.get(row.battle),s=refs.get(C.key(row.s)),q=qs.get(row.topic),link=q.links.find(x=>x.sid===s.id);
  const {type,tag,role,note,num}=extra[i];
  setOnce(a,s,type,num,'材料类型');setOnce(b,q,tag,num,'问题类别');setOnce(seen,link,JSON.stringify([role,note]),num,'关联说明或关系');
  q.tag=tag;Object.assign(link,{role,note});edits.set(s,{...s,type,origin:'批量导入 · 元数据预填，未核原件'})
 }
 for(const [s,edited] of edits){await C.rememberImport(s,edited);Object.assign(s,edited)}
 for(const c of cases){
  ensure(c.sources.every(x=>x.review==='待核'&&!x.quote),'待核检查失败。');
  for(const q of c.issues)ensure(!q.assumption&&!q.judgment&&!(await C.state(c,q)).ok,'预填材料不能产生判读。')
 }
 return {doc:await C.pack(cases),summary:{cases:cases.length,rows:keys.length,sources:r.added,questions:r.topics,links:r.links,merged:keys.length-r.added}}
}
if(require.main===module)(async()=>{
 const [file,out]=process.argv.slice(2);ensure(file&&out&&/\.tsv$/i.test(file)&&/\.json$/i.test(out),'用法 node 预填待核.cjs 输入.tsv 输出.json');
 ensure(fs.statSync(file).size<=32*1024*1024,'请分成较小的表。');
 const {doc,summary}=await convert(fs.readFileSync(file,'utf8'));
 fs.writeFileSync(P.resolve(out),JSON.stringify(doc,null,2),{flag:'wx'});
 console.log(summary);console.log('已生成新的待核工作稿。请用「战役空间对读」的「打开工作稿」读取。')
})().catch(e=>{console.error(e.code==='EEXIST'?'输出文件已存在，请另取文件名。':e.message);process.exitCode=1});
module.exports={header,convert};

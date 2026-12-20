const path=require('path'),fs=require('fs'),sharp=require('sharp'),crypto=require('crypto');
process.chdir(path.resolve(__dirname,'..'));
const content=JSON.parse(fs.readFileSync('记录/核验后.json','utf8'));
if(fs.existsSync('记录/短评逐条初核.json')){
 content.audits=JSON.parse(fs.readFileSync('记录/短评逐条初核.json','utf8'));
 for(const r of content.rows.filter(r=>!r.gold)){const a=content.audits[r.model]?.[r.id];if(!Array.isArray(a)||a.length!==4||!a.every(t=>typeof t==='string'&&t.trim())||!r.raw.includes(a[0])||!r.raw.includes(a[1]))throw Error('复核原句不对应 '+r.model+' '+r.id)}
}
const templ=fs.readFileSync('脚本/报告模板.html','utf8');
function block(id,buffer){return '<script type="text/plain" id="img'+id+'">'+buffer.toString('base64')+'</script>'}
(async()=>{
const payload=[];
const keys=[...Object.values(content.more.full),...content.test.cuts.map(f=>f.hash)];
for(const k of keys){
 const buf=fs.readFileSync('材料/'+k.slice(0,16)+'.jpg');
 if(crypto.createHash('sha256').update(buf).digest('hex')!==k)throw Error('image mismatch '+k);
 payload.push(block(k,buf));
}
for(const key of Object.keys(content.sources)){
 const buf=fs.readFileSync('原图/'+key+'.jpg');
 if(crypto.createHash('sha256').update(buf).digest('hex')!==content.sources[key].digest)throw Error('图源版本不符 '+key);
 const img=await sharp(buf).resize({width:1080,withoutEnlargement:true}).jpeg({quality:89}).toBuffer();
 payload.push(block(key,img))
}
const json=JSON.stringify(content).replaceAll('<','\\u003c');
const html=templ.replace('/*DATA*/',()=>json).replace('<!--PAYLOAD-->',()=>payload.join('\n'));
fs.writeFileSync('打开两馆对照.html',html);console.log('本地数据、五幅全图、六个局部与实测回答已装入单文件。')
})().catch(e=>{console.error(e);process.exitCode=1})

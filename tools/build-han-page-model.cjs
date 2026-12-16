'use strict';
// node tools/build-han-page-model.cjs inference.onnx inference.yml [--write]
// 仅封装已固定哈希的权重。本地原版 ORT 用于 Blob Worker，字表和 Wasm 与快速版共用。
const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict');
const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const [onnx,yml,mode]=process.argv.slice(2),vendor=path.join(__dirname,'../app/vendor');
const model=fs.readFileSync(onnx),config=fs.readFileSync(yml),bundle=fs.readFileSync(path.join(vendor,'han-model.js'));
a.equal(sha(model),'d9dc333c9c7b042c6dffb8e33d72b6f65c9c1d463d0a3c2f78174fea55e94752');
a.equal(sha(config),'2c719dba044c4e2228aef8ff92f5f575394d75d24c16de096a33b7cfd902f66d');
a.equal(sha(bundle),'b7470920d0b097465559dbc349cf708f24730bf6d5bc8ee73addce46ade16183');
const [runtime,data]=bundle.toString().split('\n;globalThis.HanModelData=');
const chars=config.toString().split('character_dict:')[1].trimEnd().split('\n').slice(1).map(x=>x.slice(4).replace(/\r/g,'')).map(s=>s.startsWith("'")&&s.endsWith("'")?s.slice(1,-1).replaceAll("''","'"):s);
a.deepEqual(['',...chars,' '],JSON.parse(data.trim().slice(0,-1)).abc);
for(const i of [0,1]){
 const part=i?model.subarray(42000000):model.subarray(0,42000000);
 const out='/* PaddlePaddle PP-OCRv5_server_rec (Apache-2.0). See THIRD_PARTY.md. */\n'+
  (i?'':'globalThis.HanPageRuntime='+JSON.stringify(runtime)+';\n')+
  'globalThis.HanPageWeight'+i+'="'+part.toString('base64')+'";\n';
 const file=path.join(vendor,'han-page-'+i+'.js');
 if(mode==='--write')fs.writeFileSync(file,out,{flag:'wx'});
 else a.equal(sha(out),sha(fs.readFileSync(file)));
 console.log('PASS',path.basename(file),sha(out))
}

'use strict';
// node tools/build-han-detect.cjs inference.onnx [--write]
// 原始 PP-OCRv5_mobile_det_onnx 权重。仅重封装，不读用户文档，不访问网络。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const [file,flag]=process.argv.slice(2);
const model=fs.readFileSync(file);
assert.equal(sha(model),'a431985659dc921974177a95adcfbb90fd9e51989a5e04d70d0b75f597b6e61d');
const vendor=path.join(__dirname,'../app/vendor'),bundle=fs.readFileSync(path.join(vendor,'han-model.js'));
assert.equal(sha(bundle),'b7470920d0b097465559dbc349cf708f24730bf6d5bc8ee73addce46ade16183');
const runtime=bundle.toString().split('\n;globalThis.HanModelData=')[0];
const out='/* PaddlePaddle PP-OCRv5_mobile_det (Apache-2.0) and Microsoft ORT (MIT). See THIRD_PARTY.md. */\n'+
 'globalThis.HanDetectData={runtime:'+JSON.stringify(runtime)+',model:"'+model.toString('base64')+'"};\n';
const target=path.join(vendor,'han-detect.js');
if(flag==='--write')fs.writeFileSync(target,out,{flag:'wx'});
else assert.equal(sha(out),sha(fs.readFileSync(target)));
console.log('PASS han-detect.js',Buffer.byteLength(out),sha(out));

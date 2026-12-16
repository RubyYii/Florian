'use strict';
// node tools/build-han-model.cjs 解压后的模型目录 onnxruntime-web解压目录 [新的输出文件]
// 不联网，缺省比对随附包。只处理已校验版本的字表，不作通用 YAML 解析。
const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict'),sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const [model,ort,out]=process.argv.slice(2);
if(!model||!ort)throw Error('请指定模型目录和包含 dist 的 onnxruntime-web 目录。');
function checked(base,file,hash){
 const data=fs.readFileSync(path.join(base,file));a.equal(sha(data),hash.toLowerCase(),file);return data
}
const m=checked(model,'inference.onnx','DA72DC72CA4DC220DF0DFDE68C1DEDC31C58D3E76A25871122E5056227D50092');
const config=checked(model,'inference.yml','5DFEB2777F6D0DB8177D8128A8ACFCF6E6276DC4AC73EA3BF0DC06D6A5E85D8E');
const js=checked(ort,'dist/ort.wasm.min.js','E66568724F8848E57CC2A56E4BEA3A5B86CE3FF81B2DA11EAC8ED7AB02B27BD4');
const mod=checked(ort,'dist/ort-wasm-simd-threaded.mjs','745EB7C0CE6F18A6AA521971B2877BABC7FFB27EECB58AB3BC6E5EF4692672E8');
const wasm=checked(ort,'dist/ort-wasm-simd-threaded.wasm','207D02BE4591C156B0A98F024F3D58005B5B04C92274D759FB390338C63559EA');
const chars=config.toString().split('character_dict:')[1].trimEnd().split('\n').slice(1).map(x=>x.slice(4).replace(/\r/g,'')).map(s=>s.startsWith("'")&&s.endsWith("'")?s.slice(1,-1).replaceAll("''","'"):s);
const blob={abc:['',...chars,' '],mjs:mod.toString(),wasm:wasm.toString('base64'),model:m.toString('base64')};
a.equal(blob.abc.length,18385);
const data='/* Microsoft ONNX Runtime Web 1.20.1 (MIT). PaddlePaddle PP-OCRv5_mobile_rec (Apache-2.0). See third-party notices. */\n'+js.toString().replace(/\/\/# sourceMappingURL=.*/g,'')+'\n;globalThis.HanModelData='+JSON.stringify(blob)+';\n';
if(out)fs.writeFileSync(out,data,{flag:'wx'});
else a.equal(sha(data),sha(fs.readFileSync(path.join(__dirname,'../app/vendor/han-model.js'))));
console.log('PASS',sha(data));

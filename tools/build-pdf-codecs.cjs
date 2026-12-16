// node tools/build-pdf-codecs.cjs, with pdfjs-dist available through Node's module path.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dist=path.dirname(require.resolve('pdfjs-dist/package.json')),vendor=path.join(__dirname,'..','app','vendor');
const version=JSON.parse(fs.readFileSync(path.join(dist,'package.json'),'utf8')).version;
const target=fs.readFileSync(path.join(vendor,'pdf-source.js'),'utf8').match(/pdfjsVersion = ([0-9.]+)/)[1];
assert.equal(version,target,'Use the same PDF.js release for worker and image codecs');
const dir=path.join(dist,'wasm'),files=['openjpeg.wasm','jbig2.wasm'];
const modules=Object.fromEntries(files.map(name=>{
 const bytes=fs.readFileSync(path.join(dir,name));assert(WebAssembly.validate(bytes));
 return [name,bytes.toString('base64')];
}));
const source='// PDF.js '+version+' · unmodified WebAssembly data. See PDF-CODECS-LICENSE.txt and PDFJS-LICENSE.txt.\n'+
'window.LocalPDFData=class {\n  static #data='+JSON.stringify(modules)+';\n'+
'  async fetch({kind,filename}){\n'+
'    if(kind!=="wasmUrl"||!Object.hasOwn(LocalPDFData.#data,filename))throw Error("未提供此 PDF 附加资源");\n'+
'    return Uint8Array.from(atob(LocalPDFData.#data[filename]),ch=>ch.charCodeAt(0));\n  }\n};\n';
const notices=['LICENSE_OPENJPEG','LICENSE_PDFJS_OPENJPEG','LICENSE_JBIG2','LICENSE_PDFJS_JBIG2'];
fs.writeFileSync(path.join(vendor,'PDF-CODECS-LICENSE.txt'),notices.map(n=>n+'\n'+fs.readFileSync(path.join(dir,n),'utf8').replace(/[ \t]+$/gm,'').trim()).join('\n\n')+'\n');
fs.writeFileSync(path.join(vendor,'pdf-codecs.js'),source);

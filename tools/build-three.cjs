// Maintenance only. Rebuild with three 0.187.0 and esbuild 0.28.2 available to Node.
const fs=require('node:fs'),path=require('node:path'),builder=require('esbuild');
const folder=path.resolve(path.dirname(require.resolve('three')),'..');
if(builder.version!=='0.28.2'||require(path.join(folder,'package.json')).version!=='0.187.0')throw Error('Check pinned versions');
const imports='REVISION,WebGLRenderer,Scene,OrthographicCamera,PerspectiveCamera,PlaneGeometry,Mesh,MeshStandardMaterial,MeshLambertMaterial,MeshBasicMaterial,Color,DirectionalLight,HemisphereLight,BoxGeometry,ConeGeometry,DoubleSide,BufferGeometry,Float32BufferAttribute,SRGBColorSpace,CanvasTexture,Vector3,InstancedMesh,Matrix4,CylinderGeometry,IcosahedronGeometry,FogExp2,DynamicDrawUsage';
const result=builder.buildSync({stdin:{contents:'export {'+imports+"} from 'three'",resolveDir:path.dirname(folder)},nodePaths:[path.dirname(folder)],format:'iife',globalName:'THREE',bundle:true,minify:true,write:false});
const vendor=path.resolve(__dirname,'../app/vendor');
if(!fs.readFileSync(path.join(vendor,'THREE-LICENSE.txt')).equals(fs.readFileSync(path.join(folder,'LICENSE'))))throw Error('Check Three.js license');
fs.writeFileSync(path.join(vendor,'three.local.js'),result.outputFiles[0].contents)

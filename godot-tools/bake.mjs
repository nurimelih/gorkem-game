// Rebuild portable mesh assets from the original scene generator. No browser runtime.
import {art,vehicle,citizen,companion,leafMask} from './detail.mjs';
import {build} from '../galata-night/node_modules/esbuild/lib/main.js';
import {createCanvas} from '@napi-rs/canvas';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
process.chdir(path.dirname(fileURLToPath(import.meta.url)));
const out='../galata-godot/assets/';
globalThis.document={createElement:()=>createCanvas(1,1)};
globalThis.FileReader=class {
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer(); this.onloadend();}
};
let source=fs.readFileSync('../galata-night/world.js','utf8')
 .replace(/import (\w+) from '.\/(\w+).jpg';/g,"const $1='$2';")
 .replace(/const map = new T.TextureLoader[\s\S]*?map.magFilter/, 'const map=new T.Texture(); map.name=url; map.magFilter')
 .replace('function plot(parent, l, r, n, s, central)', 'function plot(parent, l, r, n, s, central, forced)')
 .replace('const kind = district','const kind = forced || district')
 .replace('  for (const [l, r] of cols)', '  globalThis.plot = plot; for (const [l, r] of cols)')
 .replace('plot(group, l, r, n, s, true);',`
    const before=blocks.length;
    plot(group,l,r,n,s,true);
    group.name='lot_'+east.index(l)+'_'+south.index(n);
    group.userData.obstacles=blocks.slice(before);`)
 .replace('  for (const x of [-13, 13])','  scene.userData.start=blocks.length; for (const x of [-13, 13])')
 .replace('function flushTown(parent) {','function flushTown(parent) { details.flush(parent);')
 .replace('  slab(pick(walls),','  details.facade(x,z,w,d,h,shopSide); slab(pick(walls),')
 .replace(/  slab\(bark, x, \(fork[\s\S]*?  const bloom =/, `
  details.tree(x,z,base,fork,spread,tall,tone,random()*Math.PI*2);
  // Preserve seeds of subsequent buildings.
  for (let n=0;n<322;n++) random();
  const bloom =`)
 + '\nexport { T, RoundedBoxGeometry, platePlayer, plateTraffic, taxiSign, mergeGeometries, flushTown, waterfront }; export function setSeed(n){seed=n};export {GLTFExporter} from "three/addons/exporters/GLTFExporter.js";';
const bundle=await build({stdin:{contents:source,resolveDir:path.resolve('../galata-night')},bundle:true,platform:'node',format:'esm',write:false});
const W=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const {T,mergeGeometries,GLTFExporter}=W;
const A=globalThis.details=art(T,W.RoundedBoxGeometry);
const catalog={}, textures=new Map();
function tex(m) {
  if(!m.map)return m.name || 'plain';
  if(m.map.name)return m.map.name;
  if(!textures.has(m.map)){
    const name='paint'+textures.size;
    textures.set(m.map,name);
    fs.writeFileSync(out+'textures/'+name+'.png',m.map.image.toBuffer('image/png'));
  }
  return textures.get(m.map);
}
// One surface per texture, with the individual voxel colours carried by vertices.
async function save(name,root,obstacles=[],joints=[]){
  const target=new T.Group(); target.name=name;
  for(const part of [root,...joints]){
    const lists=new Map();
    const group=new T.Group();group.name=part===root?'body':'joint'+joints.indexOf(part);
    if(part!==root){group.position.copy(part.position);part.removeFromParent();}
    const base=part.position.clone();part.position.set(0,0,0);part.updateMatrixWorld(true);
    part.traverse(o=>{
      if(!o.isMesh||o.material.transparent||o.material.isShaderMaterial||o.geometry.type==='PlaneGeometry'&&o.geometry.parameters.width>100)return;
      if(part===root&&joints.some(j=>j===o||j.children.includes(o)))return;
      const m=o.material,key=tex(m);
      if(!lists.has(key))lists.set(key,[]);
      for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
        const mat=o.matrixWorld.clone(),color=m.color.clone();
        if(o.isInstancedMesh){
          const transform=new T.Matrix4();o.getMatrixAt(i,transform);mat.multiply(transform);
          if(o.instanceColor)o.getColorAt(i,color);
        }
        const g=o.geometry.clone().applyMatrix4(mat);
        const {position,uv}=g.attributes;
        const rgb=new Float32Array(position.count*3);
        for(let j=0;j<position.count;j++){
          color.toArray(rgb,j*3);
          if(key==='concrete_pavers')uv.setXY(j,position.getX(j)/3.6,position.getZ(j)/3.6);
          else if(m.map)uv.setXY(j,uv.getX(j)*m.map.repeat.x,uv.getY(j)*m.map.repeat.y);
        }
        g.setAttribute('color',new T.BufferAttribute(rgb,3));
        if(!g.index)g.setIndex(Array.from({length:position.count},(_,k)=>k));
        lists.get(key).push(g);
      }
    });
    part.position.copy(base);
    const geos=[],materials=[];
    for(const [key,gs] of lists) {
      const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide});
      material.name=key;
      materials.push(material);geos.push(mergeGeometries(gs));
    }
    if(geos.length){
      const model=new T.Mesh(mergeGeometries(geos,true),materials);
      model.name=group.name+'Mesh';group.add(model);target.add(group);
    }
  }
  const glb=await new GLTFExporter().parseAsync(target,{binary:true});
  fs.writeFileSync(out+'models/'+name+'.glb',Buffer.from(glb));
  catalog[name]=obstacles.map(({x,z,w,d})=>[x,z,w,d]);
}
fs.writeFileSync(out+'textures/leaves.png',leafMask(createCanvas(256,256)));
const scene=new T.Scene();
W.makeWorld(scene,[{x:0,z:61},{x:-4.45,z:61.2},{x:4.45,z:3},{x:34.45,z:-37}]);
for(const g of [...scene.children])if(g.name.startsWith('lot_')){
  scene.remove(g);await save(g.name,g,g.userData.obstacles);
}
await save('tower',scene,W.blocks.slice(scene.userData.start));
for(let i=0;i<12;i++){
  const g=new T.Group();W.blocks.length=0;W.setSeed(45362+i*97531);
  plot(g,-13,13,-13,13,false,i===10?'park':i===11?'meydan':'sokak');
  W.flushTown(g);await save('block'+i,g,W.blocks);
}
for(let u=0;u<3;u++)for(let v=0;v<3;v++){
  const g=new T.Group();W.blocks.length=0;
  W.waterfront({u,v:v===2?4:v,left:-13,right:13,top:-13,bottom:13},-13,13,-13,13);
  W.flushTown(g);await save('bay'+u+v,g,W.blocks);
}
for(const [style,color] of Object.entries({player:0x9b344b,taxi:0xe7b445,wagon:0x3e6e9a,sedan:0x547b55})){
  const {wheels}=W.carMesh(color,style,false);
  const g=vehicle(T,A,style,color,wheels,style==='player'?W.platePlayer:W.plateTraffic,W.taxiSign);
  await save(style,g,[],wheels);
}
for(const [i,color] of [0xdb883e,0x205d70,0x8c4d48,0x5c4875,0xa48b50,0x53624d,0x666d93].entries()){
  const p=citizen(T,A,i,color,[0xc79a7f,0x845d4c,0xdea98c][i%3]);
  await save('person'+i,p.g,[],p.limbs);
}
for(let i=0;i<4;i++){
  const p=companion(T,A,i);await save('pet'+i,p.g,[],[...p.limbs,p.tail]);
}
fs.writeFileSync(out+'city.json',JSON.stringify({catalog,sidewalks:W.sidewalks,checkpoints:W.checkpoints},(k,v)=>typeof v==='number'?+v.toFixed(4):v));

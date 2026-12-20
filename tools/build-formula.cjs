// Run with Node and sharp installed. Keep geometry, materials and the original GLB intact.
const fs=require('node:fs');
const path=require('node:path');
const sharp=require('sharp');
const root=path.resolve(__dirname,'..');
// Extract the garage marks directly from the full-resolution RB22 decal sheet.
async function garageMarks(data){
  const rotated=await sharp(data).extract({left:50,top:70,width:445,height:690})
    .rotate(270).png().toBuffer();
  const team=await sharp(rotated).resize(414).png().toBuffer();
  const sponsor=await sharp(data).extract({left:330,top:3610,width:2200,height:330})
    .resize(314).png().toBuffer();
  await sharp({create:{width:576,height:384,channels:4,background:'#00000000'}})
    .composite([{input:sponsor,left:131,top:8},{input:team,left:81,top:45}])
    .png().toFile(path.join(root,'assets/images/rb22-badge.png'));
}
async function ferrariBadge(data){
  // The shield on the side of the SF-26 is in the secondary decal atlas.
  await sharp(data).extract({left:1485,top:1291,width:303,height:385})
    .resize({height:280}).png().toFile(path.join(root,'assets/images/sf26-badge.png'));
}
async function build(id,file){
  const source=fs.readFileSync(path.join(root,file));
  const end=20+source.readUInt32LE(12);
  const gltf=JSON.parse(source.toString('utf8',20,end));
  const images=new Set(gltf.images.map(image=>image.bufferView));
  const decals=gltf.materials.filter(m=>/_(decals\.|Livery|decals2?$)/.test(m.name));
  const atlasViews=new Set(decals.map(m=>gltf.images[gltf.textures[m.pbrMetallicRoughness.baseColorTexture.index].source].bufferView));
  const badgeMaterial=gltf.materials.find(m=>m.name==='sf25_decals2');
  const badgeView=badgeMaterial&&gltf.images[gltf.textures[badgeMaterial.pbrMetallicRoughness.baseColorTexture.index].source].bufferView;
  const chunks=[];
  let length=0,before=0,after=0;
  for(const [index,view] of gltf.bufferViews.entries()){
    const start=end+8+(view.byteOffset||0);
    let data=source.subarray(start,start+view.byteLength);
    if(images.has(index)){
      if(id==='rb22'&&index===atlasViews.values().next().value)await garageMarks(data);
      if(id==='sf26'&&index===badgeView)await ferrariBadge(data);
      const texture=sharp(data);
      const {width,height}=await texture.metadata();
      before+=width*height;
      // Preserve extra detail on the large livery atlas.
      const size=atlasViews.has(index)?2048:id==='amg'?512:1024;
      if(Math.max(width,height)>size){
        data=await texture.resize(size,size,{fit:'inside'}).png().toBuffer();
      }
      const out=await sharp(data).metadata();
      after+=out.width*out.height;
    }
    view.byteOffset=length;
    view.byteLength=data.length;
    const padding=(4-data.length%4)%4;
    chunks.push(data,Buffer.alloc(padding));
    length+=data.length+padding;
  }
  gltf.buffers[0].byteLength=length;
  const json=Buffer.from(JSON.stringify(gltf));
  const metadata=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
  const header=Buffer.from(source.subarray(0,20)),bin=Buffer.from(source.subarray(end,end+8));
  header.writeUInt32LE(28+metadata.length+length,8);
  header.writeUInt32LE(metadata.length,12);
  bin.writeUInt32LE(length,0);
  const result=Buffer.concat([header,metadata,bin,...chunks]);
  if(id==='rb22')fs.writeFileSync(path.join(root,'assets/models/rb22-lite.glb'),result);
  else{
    // A compressed bundle also works when opened directly from file://.
    const compressed=require('node:zlib').gzipSync(result,{level:6});
    fs.writeFileSync(path.join(root,'assets/models/'+id+'.js'),
      'window.'+id+'Asset="'+compressed.toString('base64')+'";\n');
  }
  console.log({id,bytes:result.length,originalRGBA:before*4,optimizedRGBA:after*4});
}
async function main(){
  for(const [id,file] of Object.entries({w17:'2026_mercedes_w17.glb',amg:'mercedes_amg_gt3_evo_2020__www.vecarz.com.glb',rb22:'2026_redbull_rb22.glb',sf26:'2026_ferrari_sf-26.glb'})){
    if(!process.argv[2]||process.argv[2]===id)await build(id,file);
  }
}
main().catch(error=>{console.error(error);process.exitCode=1});

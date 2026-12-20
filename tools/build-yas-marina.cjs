// Run from the project root with Node and sharp installed.
const fs=require('node:fs');
const path=require('node:path');
const sharp=require('sharp');
const {gzipSync}=require('node:zlib');
const root=path.resolve(__dirname,'..');
const file=path.join(root,'yas_marina_circuit_abu_dhabi_2021_layout.glb');

global.window={};
global.self=global;
// Only the road geometry is needed when calculating the route.
global.createImageBitmap=async()=>({width:1,height:1,close(){}});
require('../assets/vendor/three/three.min.js');
const T=window.THREE;
const length=5281,authorScale=.5016927719116211;
const minX=-940,minZ=-610,width=1880,height=1300;
const mask=new Uint8Array(width*height);

// Guide points on the asphalt raster (one pixel per source metre). Their
// order disambiguates the GP loop from the pit lane and short configurations.
const guide=[
 [755,497],[820,623],[879,728],[904,733],[982,685],[1063,636],[1095,566],
 [1097,496],[1120,442],[1160,407],[1222,376],[1281,373],[1350,371],
 [1420,349],[1500,310],[1570,263],[1581,235],[1583,212],[1613,202],[1675,204],
 [1705,185],[1690,162],[1590,161],[1445,164],[1320,165],[1200,165],[1050,165],
 [920,165],[790,169],[665,169],[540,169],[474,170],[469,181],[487,228],
 [467,251],[414,288],[367,323],[332,361],[296,424],[266,501],[232,599],
 [196,707],[168,803],[156,924],[144,1070],[151,1092],[202,1092],
 [217,1098],[229,1125],[242,1131],[369,1085],[373,1074],[314,954],
 [259,850],[244,797],[267,723],[281,682],[330,646],[380,615],[398,622],
 [436,693],[449,706],[475,700],[550,675],[561,660],[547,606],
 [487,486],[449,408],[452,382],[502,324],[554,271],[587,247],
 [610,246],[625,263],[679,371],[755,497]
];

// Temporary fixtures and signs for the alternate layout overlap the GP
// asphalt in the supplied model. Each rectangle targets only their meshes.
// Distances are in game metres from the start, along and across the GP route.
const layoutSigns=[43,44,45,46,47];
const propClearances=[
  {at:577,from:-7,to:12,width:10,meshes:[101,102,104,111,112,117,121,122,128]},
  {at:694,from:-14,to:22,width:11,meshes:layoutSigns},
  {at:745,from:-24,to:31,width:11,meshes:layoutSigns},
  {at:816,from:-7,to:7,width:9,meshes:layoutSigns},
  {at:1794,from:-4,to:4,width:8,meshes:layoutSigns},
  {at:2027,from:-5,to:5,width:8,meshes:layoutSigns},
  {at:2251,from:-13,to:13,width:8,meshes:[101,102,104,111,112,113,117,124,125,128]},
  {at:2373,from:-58,to:58,width:7,meshes:[124]},
  {at:4720,from:-3,to:3,width:3,meshes:[124]}
];

function rasterize(a,b,c){
  const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x)-minX));
  const x1=Math.min(width-1,Math.ceil(Math.max(a.x,b.x,c.x)-minX));
  const z0=Math.max(0,Math.floor(Math.min(a.z,b.z,c.z)-minZ));
  const z1=Math.min(height-1,Math.ceil(Math.max(a.z,b.z,c.z)-minZ));
  const edge=(a,b,x,z)=>(b.x-a.x)*(z-a.z)-(b.z-a.z)*(x-a.x);
  const sign=Math.sign(edge(a,b,c.x,c.z));
  if(!sign)return;
  for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
    const x=i+minX+.5,z=j+minZ+.5;
    if(sign*edge(a,b,x,z)>=0&&sign*edge(b,c,x,z)>=0&&sign*edge(c,a,x,z)>=0)mask[j*width+i]=1;
  }
}

function distanceFromEdge(){
  const distance=Float32Array.from(mask,value=>value?4000:0);
  for(let z=1;z<height-1;z++)for(let x=1;x<width-1;x++){
    const i=z*width+x;
    distance[i]=Math.min(distance[i],distance[i-1]+1,distance[i-width]+1,distance[i-width-1]+1.414,distance[i-width+1]+1.414);
  }
  for(let z=height-2;z>0;z--)for(let x=width-2;x>0;x--){
    const i=z*width+x;
    distance[i]=Math.min(distance[i],distance[i+1]+1,distance[i+width]+1,distance[i+width-1]+1.414,distance[i+width+1]+1.414);
  }
  return distance;
}

function snap([x,z],distance){
  let best=Infinity,cell=-1;
  for(let j=z-18;j<=z+18;j++)for(let i=x-18;i<=x+18;i++){
    const p=j*width+i;
    if(distance[p]<2.3)continue;
    const cost=Math.hypot(i-x,j-z)-distance[p]*.6;
    if(cost<best){best=cost;cell=p}
  }
  if(cell<0)throw Error('Guide point outside the GP road '+x+','+z);
  return cell;
}

class Queue{
  items=[];
  push(cell,score){
    const items=this.items;
    let index=items.length;
    items.push([cell,score]);
    while(index>0){
      const parent=(index-1)>>1;
      if(items[parent][1]<=score)break;
      [items[index],items[parent]]=[items[parent],items[index]];
      index=parent;
    }
  }
  pop(){
    const items=this.items,first=items[0],last=items.pop();
    if(!items.length)return first;
    items[0]=last;
    let index=0;
    while(index*2+1<items.length){
      let child=index*2+1;
      if(child+1<items.length&&items[child+1][1]<items[child][1])child++;
      if(items[index][1]<=items[child][1])break;
      [items[index],items[child]]=[items[child],items[index]];
      index=child;
    }
    return first;
  }
}

function traceBetween(start,end,distance){
  const targetX=end%width,targetZ=Math.floor(end/width);
  const heuristic=p=>Math.hypot(p%width-targetX,Math.floor(p/width)-targetZ);
  const cameFrom=new Map(),cost=new Map([[start,0]]),queue=new Queue();
  queue.push(start,heuristic(start));
  while(queue.items.length){
    const [cell,priority]=queue.pop(),past=cost.get(cell);
    if(priority>past+heuristic(cell)+.0001)continue;
    if(cell===end){
      const cells=[];
      for(let p=end;p!==start;p=cameFrom.get(p))cells.push(p);
      return cells.reverse();
    }
    for(const dz of [-1,0,1])for(const dx of [-1,0,1]){
      if(!dx&&!dz)continue;
      const next=cell+dz*width+dx,margin=distance[next];
      if(margin<1.5)continue;
      const step=Math.hypot(dx,dz)*(1+10/Math.pow(margin,1.75));
      if(past+step>=(cost.get(next)??Infinity))continue;
      cost.set(next,past+step);
      cameFrom.set(next,cell);
      queue.push(next,past+step+heuristic(next));
    }
  }
  throw Error('No connected GP asphalt between '+start+' and '+end);
}

async function buildRoute(source){
  const {scene}=await new T.GLTFLoader().parseAsync(source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength),'');
  const modelScale=scene.scale.clone();
  scene.scale.multiplyScalar(1/authorScale);
  scene.updateMatrixWorld(true);
  const road=scene.getObjectByName('Object_40');
  if(road?.material.name!=='tentrail_32')throw Error('Unexpected source asphalt mesh');
  const positions=road.geometry.attributes.position,indices=road.geometry.index.array;
  const points=Array.from({length:positions.count},(_,i)=>new T.Vector3().fromBufferAttribute(positions,i).applyMatrix4(road.matrixWorld));
  for(let i=0;i<indices.length;i+=3)rasterize(points[indices[i]],points[indices[i+1]],points[indices[i+2]]);
  const distance=distanceFromEdge(),anchors=guide.map(point=>snap(point,distance));
  const cells=[anchors[0]];
  for(let i=1;i<anchors.length;i++)cells.push(...traceBetween(anchors[i-1],anchors[i],distance));
  cells.pop();
  // Smooth raster steps across the shortest driving-radius features, then
  // sample the original road triangles to retain cambers and elevation.
  const rough=cells.map(p=>new T.Vector3(p%width+minX+.5,0,Math.floor(p/width)+minZ+.5));
  const dense=rough.filter((_,i)=>i%4===0);
  const smooth=dense.map((_,i)=>{
    const p=new T.Vector3();
    const weights=[1,4,6,4,1];
    for(let k=-2;k<=2;k++)p.addScaledVector(dense[(i+k+dense.length)%dense.length],weights[k+2]/16);
    return p;
  });
  const curve=new T.CatmullRomCurve3(smooth,true);
  curve.arcLengthDivisions=8192;
  const sourceLength=curve.getLength();
  if(Math.abs(sourceLength-length)>length*.06)throw Error('Unexpected GP route length '+sourceLength.toFixed(1));
  const scale=length/sourceLength;
  const step=length/1056,ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  const root=curve.getPointAt(0),heading=curve.getTangentAt(0);
  const yaw=Math.atan2(heading.x,-heading.z),up=new T.Vector3(0,1,0);
  const toCourse=v=>v.clone().sub(root).multiplyScalar(scale).applyAxisAngle(up,yaw);
  const centre=curve.getPointAt(0);
  ray.set(new T.Vector3(centre.x,150,centre.z),down);
  const datum=ray.intersectObject(road,false)[0]?.point.y;
  if(!Number.isFinite(datum))throw Error('The start line does not fall on the source asphalt');
  const samples=Array.from({length:1056},(_,i)=>{
    const p=curve.getPointAt(i/1056),tangent=curve.getTangentAt(i/1056);
    ray.set(new T.Vector3(p.x,150,p.z),down);
    const hits=ray.intersectObject(road,false);
    if(!hits.length)throw Error('No source road below route at '+Math.round(i*step)+' m');
    const dest=toCourse(p);
    const halfWidth=distance[Math.floor(p.z-minZ)*width+Math.floor(p.x-minX)];
    const heights=[-2.8,2.8].map(offset=>{
      ray.set(new T.Vector3(p.x-tangent.z*offset,150,p.z+tangent.x*offset),down);
      return ray.intersectObject(road,false)[0]?.point.y??hits[0].point.y;
    });
    const camber=T.MathUtils.clamp((heights[1]-heights[0])/5.6,-.15,.15);
    return [dest.x,(hits[0].point.y-datum)*scale+.14,-dest.z,Math.max(1.7,Math.min(10,halfWidth*scale)),camber].map(v=>Math.round(v*1000)/1000);
  });
  const layout={scale:scale/authorScale,yaw,position:toCourse(new T.Vector3()).toArray().map((v,i)=>i===1?.14-datum*scale:v),samples};
  scene.scale.copy(modelScale).multiplyScalar(layout.scale);
  scene.rotation.y=yaw;
  scene.position.fromArray(layout.position);
  scene.updateMatrixWorld(true);
  const clearances=propClearances.map(site=>({
    ...site,center:toCourse(curve.getPointAt(site.at/length)),
    tangent:curve.getTangentAt(site.at/length).applyAxisAngle(up,yaw)
  }));
  return {layout,scene,clearances};
}

function trimProps(source,binStart,gltf,scene,clearances){
  const objects=new Set(clearances.flatMap(site=>site.meshes));
  let removed=0;
  for(const id of objects){
    const name='Object_'+id;
    const mesh=scene.getObjectByName(name),node=gltf.nodes.find(node=>node.name===name);
    const primitive=gltf.meshes[node?.mesh]?.primitives[0];
    const indices=mesh?.geometry.index;
    const accessor=gltf.accessors[primitive?.indices];
    if(!indices||accessor?.componentType!==5125||indices.count!==accessor.count)
      throw Error('Unexpected Yas Marina prop mesh '+name);
    const sites=clearances.filter(site=>site.meshes.includes(id));
    const position=mesh.geometry.attributes.position;
    const vertex=new T.Vector3();
    const masks=new Uint16Array(position.count);
    for(let i=0;i<position.count;i++){
      vertex.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
      sites.forEach(({center,tangent,from,to,width},j)=>{
        const x=vertex.x-center.x,z=vertex.z-center.z;
        const along=x*tangent.x+z*tangent.z,across=x*tangent.z-z*tangent.x;
        if(along>=from&&along<=to&&Math.abs(across)<=width)masks[i]|=1<<j;
      });
    }
    const start=binStart+(gltf.bufferViews[accessor.bufferView].byteOffset||0)+(accessor.byteOffset||0);
    let count=0;
    for(let i=0;i<indices.count;i+=3){
      const a=indices.getX(i),b=indices.getX(i+1),c=indices.getX(i+2);
      if(masks[a]&masks[b]&masks[c])continue;
      for(const vertexIndex of [a,b,c])source.writeUInt32LE(vertexIndex,start+4*count++);
    }
    source.fill(0,start+count*4,start+indices.count*4);
    removed+=(indices.count-count)/3;
    accessor.count=count;
  }
  return removed;
}

async function optimize(source,scene,clearances){
  const end=20+source.readUInt32LE(12),gltf=JSON.parse(source.toString('utf8',20,end));
  const removed=trimProps(source,end+8,gltf,scene,clearances);
  const images=new Map(gltf.images.map(image=>[image.bufferView,image]));
  const chunks=[];
  let length=0;
  for(const [index,view] of gltf.bufferViews.entries()){
    const start=end+8+(view.byteOffset||0);
    let data=source.subarray(start,start+view.byteLength);
    const image=images.get(index);
    if(image){
      const texture=sharp(data),meta=await texture.metadata();
      const limit=meta.hasAlpha?768:1024;
      if(Math.max(meta.width,meta.height)>limit){
        const resized=texture.resize(limit,limit,{fit:'inside'});
        data=await (image.mimeType==='image/jpeg'?resized.jpeg({quality:84,mozjpeg:true}):resized.png()).toBuffer();
      }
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
  return {optimized:Buffer.concat([header,metadata,bin,...chunks]),removed};
}

async function main(){
  const source=fs.readFileSync(file);
  const {layout,scene,clearances}=await buildRoute(source);
  const {optimized,removed}=await optimize(source,scene,clearances);
  const compressed=gzipSync(optimized,{level:6});
  fs.writeFileSync(path.join(root,'assets/models/yas-marina.glb.gz'),compressed);
  const {samples,...transform}=layout;
  const rows=Array.from({length:Math.ceil(samples.length/12)},(_,i)=>samples.slice(i*12,(i+1)*12).map(row=>JSON.stringify(row)).join(','));
  fs.writeFileSync(path.join(root,'assets/js/yas-route.js'),
    '// Generated by tools/build-yas-marina.cjs from the supplied GP asphalt mesh.\n'+
    'const yasMarinaModel='+JSON.stringify(transform).slice(0,-1)+',samples:[\n  '+rows.join(',\n  ')+'\n]};\n');
  console.log('GP loop',samples.length,'road samples.',removed,'prop triangles removed. Compressed GLB',compressed.length,'bytes.');
}
main().catch(error=>{console.error(error);process.exitCode=1});

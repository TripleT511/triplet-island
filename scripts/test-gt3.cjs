// Run the actual GT3 wheel and brake meshes through the rig without WebGL.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
global.window={};
require('../assets/vendor/three/three.min.js');
require('../assets/models/gt3.js');
const T=window.THREE;
const bytes=Buffer.from(window.gt3Asset,'base64'),length=bytes.readUInt32LE(12);
const gltf=JSON.parse(bytes.toString('utf8',20,20+length)),bin=bytes.subarray(28+length);
const context=vm.createContext({
  window,matchMedia:()=>({matches:false}),createRacingLivery:()=>()=>{},
  document:{createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}})})}
});
for(const name of ['scene','gt3-trim']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../assets/js',name+'.js'),'utf8'),context);
}
function decode(id){
  const view=gltf.bufferViews[gltf.accessors[id].bufferView];
  const e=view.extensions.EXT_meshopt_compression,out=new Uint8Array(view.byteLength);
  T.MeshoptDecoder.decodeGltfBuffer(out,e.count,e.byteStride,bin.subarray(e.byteOffset,e.byteOffset+e.byteLength),e.mode,e.filter);
  return new Int16Array(out.buffer);
}
async function test(){
  await T.MeshoptDecoder.ready;
  const model=new T.Group();
  for(const node of gltf.nodes){
    if(!/wheel_|Calliper|LightA_Material/.test(node.name))continue;
    const p=gltf.meshes[node.mesh].primitives[0],geometry=new T.BufferGeometry();
    const vertices=new T.InterleavedBuffer(decode(p.attributes.POSITION),4);
    geometry.setAttribute('position',new T.InterleavedBufferAttribute(vertices,3,0,true));
    geometry.setIndex(new T.BufferAttribute(new Uint16Array(decode(p.indices).buffer),1));
    const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial());
    mesh.name=node.name;mesh.material.name=gltf.materials[p.material].name;
    mesh.position.fromArray(node.translation);mesh.scale.fromArray(node.scale);model.add(mesh);
  }
  const rig=context.buildIslandGT3(model,null);
  const optics=model.children.find(mesh=>mesh.name.endsWith('LightA_Material'));
  const lens=optics.geometry.attributes.lensPosition;
  const lamps=new Set();
  for(let i=0;i<lens.count;i++){
    if(lens.getZ(i)>1.5&&Math.abs(lens.getY(i)-.657)<.08)lamps.add(Math.sign(lens.getX(i)));
  }
  assert.equal(lamps.size,2,'Front lamp geometry missing');
  const shader={...T.ShaderLib.standard,uniforms:{}};
  optics.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.headlampPower,rig.rearLights.front);
  assert(shader.fragmentShader.includes('headlampPower*face'));
  assert.equal(rig.wheels.length,4);
  const driver={steer:1,velocity:24};
  const frame=()=>context.animateGT3(rig,1/60,driver.velocity/60,driver,true,true,false,0);
  for(let i=0;i<60;i++)frame();
  assert(rig.body.rotation.z<0);
  for(const w of rig.wheels){
    assert(w.front?w.steering.rotation.y<0:w.steering.rotation.y===0);
    assert.equal(w.steering.children.length,3,'Expected axle, caliper and logo');
    const mesh=w.pivot.children[0],point=new T.Vector3();
    const hub=w.steering.getWorldPosition(new T.Vector3());
    const axle=new T.Vector3(1,0,0).applyQuaternion(w.pivot.parent.getWorldQuaternion(new T.Quaternion()));
    let min=Infinity,max=-Infinity;
    for(let i=0;i<36;i++){
      w.pivot.rotation.x=i*Math.PI/18;
      mesh.updateWorldMatrix(true,false);
      point.fromBufferAttribute(mesh.geometry.attributes.position,0).applyMatrix4(mesh.matrixWorld);
      const lateral=point.sub(hub).dot(axle);
      min=Math.min(min,lateral);max=Math.max(max,lateral);
    }
    assert(max-min<1e-6,'Wheel wobbles along axle');
  }
  driver.velocity=20;frame();assert(rig.body.rotation.x>0,'Expected brake dive');
  driver.steer=-1;
  for(let i=0;i<60;i++)frame();
  assert(rig.body.rotation.z>0);
  assert(rig.wheels.filter(w=>w.front).every(w=>w.steering.rotation.y>0));
  console.log('GT3 steering, wheel axes, brakes and body motion passed.');
}
test().catch(e=>{console.error(e);process.exitCode=1});

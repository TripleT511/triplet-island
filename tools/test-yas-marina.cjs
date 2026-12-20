// Verifies the centreline, driving aid and clearance of the shipped GLB.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {gunzipSync}=require('node:zlib');
const assert=require('node:assert/strict');
global.window={};
global.self=global;
global.createImageBitmap=async()=>({width:1,height:1,close(){}});
require('../assets/vendor/three/three.min.js');
const T=window.THREE;
const root=path.join(__dirname,'..');
const context=vm.createContext({window,matchMedia:()=>({matches:false}),console,performance,readPreference:()=>null});
for(const name of ['scene','yas-route','circuit']){
  vm.runInContext(fs.readFileSync(path.join(root,'assets/js/',name+'.js'),'utf8'),context,{filename:name+'.js'});
}
async function verify(){
  const data=gunzipSync(fs.readFileSync(path.join(root,'assets/models/yas-marina.glb.gz')));
  const {scene}=await new T.GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
  const {position,yaw,scale}=vm.runInContext('yasMarinaModel',context);
  scene.scale.multiplyScalar(scale);
  scene.rotation.y=yaw;
  scene.position.fromArray(position);
  scene.updateMatrixWorld(true);
  const road=scene.getObjectByName('Object_40');
  assert(road,'Yas Marina asphalt is missing');
  const {rows,step,n,length}=context.getYasModelLandscape(T);
  assert.equal(length,5281);
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  function asphaltY(x,z){
    ray.set(new T.Vector3(x,100,z),down);
    return ray.intersectObject(road,false)[0]?.point.y;
  }
  const offset=(p,r,h=0)=>[p.x+p.dz*r,p.y+h+p.camber*r,-p.z+p.dx*r];
  const plan=context.planRacingLine(T,rows,step,offset,318/3.6,true);
  for(let i=0;i<n;i+=3){
    const {x,y,z}=rows[i],line=plan.points[i];
    const where=Math.round(i*step)+' m';
    const surface=asphaltY(x,-z);
    assert.ok(Number.isFinite(surface),'Centreline leaves asphalt at '+where);
    assert.ok(Math.abs(surface-y)<.12,'Centreline elevation differs from asphalt at '+where);
    const guideSurface=asphaltY(line.x,line.z);
    assert.ok(Number.isFinite(guideSurface),'Racing Line leaves asphalt at '+where);
    assert.ok(line.y>guideSurface+.003&&line.y<guideSurface+.26,'Racing Line height mismatch at '+where);
  }
  // Check across the lane at bumper and roof height where the source model's
  // temporary gantries and fixtures used to cross the GP course.
  const fixtureMeshes=[101,102,104,111,112,113,117,121,122,124,125,128]
    .map(id=>scene.getObjectByName('Object_'+id)).filter(Boolean);
  for(const [from,to] of [[570,591],[2238,2265],[4717,4723]]){
    for(let i=Math.floor(from/step);i<=Math.ceil(to/step);i++){
      const row=rows[i],width=row.halfWidth-.65;
      for(const height of [.3,.6,1.1,1.4]){
        const left=new T.Vector3(...offset(row,-width,height));
        const right=new T.Vector3(...offset(row,width,height));
        const across=right.sub(left);
        ray.far=across.length();
        ray.set(left,across.normalize());
        const hit=ray.intersectObjects(fixtureMeshes,false)[0];
        assert.ok(!hit,'Fixture '+hit?.object.name+' crosses asphalt at '+Math.round(i*step)+' m');
      }
    }
  }
  console.log('Yas Marina GLB, centreline, racing line and fixture clearance passed.');
}
verify().catch(error=>{console.error(error);process.exitCode=1});

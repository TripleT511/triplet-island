// Run with node tools/test-circuit.cjs. No browser or packages needed.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
global.window={};
require('../assets/vendor/three/three.min.js');
const T=window.THREE;
const labels={};
const context=vm.createContext({
  window,performance,matchMedia:()=>({matches:false}),
  document:{createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})},
  $:id=>labels[id]??={},readPreference:()=>null,savePreference(){},playImpact(){}
});
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const html=read('index.html');
for(const [file] of html.matchAll(/assets\/js\/(?:circuit|scene|road-navigation|playground|island-interactions)\.js/g)){
  vm.runInContext(read(file),context,{filename:file});
}
const {state,course,curve,gate,network,places}=vm.runInContext(`
  function setCarPosition(x,z,angle){Object.assign(state,{x,z,angle,velocity:0})}
  ({state,curve:gpCurve(window.THREE),gate:gpGate,network:getRoadNetwork(),places:landmarks,
    course:createCircuit(window.THREE,new window.THREE.Scene(),new window.THREE.MeshStandardMaterial())})
`,context);
for(const place of places)assert.ok(Number.isFinite(network.navigate(0,-8,place).distance),place.title);
const approach=network.navigate(0,-8,places.at(-1)).distance;
assert.ok(approach<310);
console.log('Island start to circuit entrance:',Math.round(approach),'m');
const west=vm.runInContext(`({
  curves:createRoadCurves(window.THREE),roadWidths,tripletSite,distanceToArea,
  pond,insideShore,playProps,stops,westIndex:islandRoads.indexOf(tripletRoad)
})`,context);
for(const place of west.stops)assert.ok(Number.isFinite(network.navigate(0,-8,place).distance),place.title);
for(const [i,road] of west.curves.entries()){
  const half=west.roadWidths[i]/2;
  for(const p of road.getSpacedPoints(Math.ceil(road.getLength()*8))){
    const x=p.x,z=-p.z;
    assert(west.distanceToArea(x,z,west.tripletSite)>half+1,'TRIPLET base too close to road '+i);
    if(i!==west.westIndex)continue;
    assert(west.insideShore(x,z,half+1),'West bend leaves the island');
    assert(Math.hypot(x-west.pond.x,z-west.pond.z)>half+west.pond.rx,'Pond overlaps bend');
    for(const prop of west.playProps){
      assert(Math.hypot(x-prop.x,z-prop.z)>half+prop.radius,'Prop blocks west bend');
    }
  }
}
// Use the real letter meshes and collision routine for three driving lines.
Object.assign(context,{
  Path2D:class{moveTo(){}lineTo(){}closePath(){}},racingNumberGradient:()=>'',
  document:{createElement:()=>({getContext:()=>({fillRect(){},clip(){},save(){},restore(){},stroke(){}})})}
});
for(const file of ['assets/models/triplet.js','assets/js/island-letters.js']){
  vm.runInContext(read(file),context,{filename:file});
}
const letters=context.buildTripletLetters(T,new T.Scene(),{shadowMap:{},capabilities:{getMaxAnisotropy:()=>1}});
for(const i of [0,3,west.westIndex])for(const side of [-1,0,1]){
  const road=west.curves[i],offset=side*(west.roadWidths[i]/2-1),samples=Math.ceil(road.getLength()*8);
  let prev;
  for(let j=0;j<=samples;j++){
    const p=road.getPointAt(j/samples),t=road.getTangentAt(j/samples);
    const car={x:p.x-offset*t.z,z:-p.z-offset*t.x,angle:Math.atan2(t.x,-t.z),velocity:16};
    if(prev)assert(!letters.hitByCar(prev,car.x,car.z),'Letter hit on road '+i);
    prev=car;
  }
}
function advance(dt){
  const {x,z,angle,velocity}=state;
  const step=velocity*dt;
  course.move(x+step*Math.sin(angle),z+step*Math.cos(angle),dt);
  assert.equal(state.angle,angle,'Wall changed heading');
  assert.ok(Math.hypot(state.x-x,state.z-z)<=Math.abs(step)+1e-7,'Wall displaced car');
}
const {gpRailEnds,returningToIsland}=vm.runInContext('({gpRailEnds,returningToIsland})',context);
const entry=gate;
assert.ok(Math.abs(course.length-5281)<.05);
const bend=curve.getSpacedPoints(6000).slice(-300);
for(const [i,end] of gpRailEnds.entries()){
  const railX=i?5.7:-5.7;
  for(const p of bend){
    assert(Math.hypot(p.x-railX,Math.max(0,p.z-end))>9,'Entry rail inside racing corridor');
  }
}
assert(!returningToIsland(-2,entry+.1,-1,entry-.1),'Lateral crossing left the circuit');
assert(returningToIsland(0,entry+.1,0,entry-.1),'Exit back to island blocked');
for(const x of [-4.69,0,4.69]){
  Object.assign(state,{x,z:gate,angle:0,velocity:25});
  course.join();
  assert.equal(state.z,gate);
  for(let i=0;i<150;i++)advance(1/120);
  assert.equal(state.velocity,25,'Entry hit a wall');
  assert(state.z>entry+30,'Entry stalled before the grid');
}
const trackLimit=vm.runInContext('trackTopSpeed',context);
for(const side of [-1,1])for(const angle of [.21,.8,Math.PI/2])for(const speed of [12,28,52,trackLimit]){
  Object.assign(state,{x:0,z:gate,angle:0,velocity:speed});
  course.join();
  for(let i=0;i<80;i++)advance(1/120);
  state.angle=side*angle;
  for(let i=0;i<600;i++){
    state.velocity=Math.min(speed,state.velocity+.16);
    advance(1/120);
    assert.ok(Number.isFinite(course.height)&&Number.isFinite(course.pitch));
  }
}
const count=Math.ceil(course.length/1.5);
for(const lateral of [-5,0,5]){
  // Follow both edges of the last bend across the merge and the finish.
  const line=t=>{
    const p=curve.getPointAt(t),v=curve.getTangentAt(t);
    return {x:p.x+lateral*v.z,z:p.z-lateral*v.x,angle:Math.atan2(v.x,v.z)};
  };
  course.reset();
  state.velocity=25;
  for(let j=-14;j>=-45;j--){
    const p=line((count+j)/count);
    course.move(p.x,p.z);
  }
  for(let j=-450;j<=20;j++){
    const p=line(((count+j/10)%count)/count);
    assert(!returningToIsland(state.x,state.z,p.x,p.z),'Final bend triggered island exit');
    state.angle=p.angle;
    course.move(p.x,p.z);
    assert(Math.hypot(state.x-p.x,state.z-p.z)<.001,'Merge blocked a racing line');
    assert.equal(state.velocity,25);
  }
}
course.reset();
state.velocity=25;
// The turf surface is at -0.05. Sample the same vertices as the asphalt mesh.
for(let i=0;i<count;i++){
  assert.ok(curve.getPointAt(i/count).y>0,'Asphalt too low at sample '+i);
}
for(let i=-14;i<=count+2;i++){
  const t=(i+count)%count/count,p=curve.getPointAt(t),v=curve.getTangentAt(t);
  state.angle=Math.atan2(v.x,v.z);
  course.move(p.x,p.z);
  if(i===Math.round(count*.46)||i===count-2){
    course.clock(performance.now());
    const progress=labels.lapInfo.textContent;
    const angle=state.angle;
    course.move(p.x+5*Math.cos(angle),p.z-5*Math.sin(angle));
    state.angle+=Math.PI;
    course.recover();
    course.clock(performance.now());
    assert.equal(labels.lapInfo.textContent,progress);
    assert(Math.hypot(state.x-p.x,state.z-p.z)<.25,'Recovery skipped along the track');
    assert(Math.cos(state.angle-angle)>.99&&Math.abs(course.height-p.y)<.05);
    assert.equal(state.velocity,0);
    state.velocity=25;
  }
}
course.clock(performance.now());
assert.match(labels.lapInfo.textContent,/VÒNG 2/);
context.minimap=()=>{};
course.toggleMap();
const overview=course.mapData(()=>()=>[0,0]);
assert.equal(overview.labels.length,2);
for(const [x,y] of overview.roads[0])assert(x>0&&x<240&&y>0&&y<180);
assert(overview.flag[1]>70&&overview.flag[1]<100);
// Project the actual bottom corners, including the wider high-speed field of view.
for(const aspect of [.5,.8,16/9,21/9])for(const rush of [0,.5,1])for(const boost of [0,1]){
  const portrait=T.MathUtils.clamp((1-aspect)/.5,0,1);
  const height=3.25+1.05*portrait-.32*rush,reach=10.4+1.8*portrait;
  const fov=50+6*portrait+8*rush+(7-2*portrait)*boost;
  const camera=new T.PerspectiveCamera(fov,aspect,context.chaseNearPlane(height,reach,fov),200);
  camera.position.set(0,height,reach);
  camera.lookAt(0,.65,0);
  camera.updateMatrixWorld();
  for(const x of [-1,1]){
    const edge=new T.Vector3(x,-1,-1).unproject(camera);
    assert(edge.y>.45,'Bottom of the frame cuts through the road');
  }
}
console.log('Chase camera road clearance passed.');

// Check full-throttle pulls and braking across common frame rates.
for(const onTrack of [false,true]){
  vm.runInContext('race='+(onTrack?'{}':'null'),context);
  const limit=onTrack?318:144;
  let reference;
  for(const fps of [30,60,90,144]){
    Object.assign(state,{velocity:0,steer:0,rpm:1080,gear:1,shift:0,load:0});
    const hz=fps*Math.ceil(120/fps),pull=[];
    for(let i=0;i<9*hz;i++){
      const previous=state.velocity;
      context.updatePowertrain(1/hz,1,0);
      assert(state.velocity>=previous,'Shift interrupted acceleration');
      if((i+1)%hz===0)pull.push(state.velocity*3.6);
    }
    assert.equal(Math.round(pull.at(-1)),limit);
    reference??=pull;
    assert(pull.every((speed,i)=>Math.abs(speed-reference[i])<1),'Frame-dependent acceleration');
    state.steer=1;
    for(let i=0;i<hz;i++)context.updatePowertrain(1/hz,1,0);
    assert(state.velocity*3.6<limit,'Corner drag missing');
    for(let i=0;i<3*hz;i++)context.updatePowertrain(1/hz,0,0,true);
    assert.equal(Math.abs(state.velocity),0,'Touch brake failed to stop');
  }
}
console.log('Navigation, clearance, lap timing, acceleration and braking passed.');

const drawing=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{
  get:(target,key)=>target[key]??(()=>{})
});
context.document.createElement=()=>({getContext:()=>drawing});
vm.runInContext(read('assets/js/atlas.js'),context);
const atlas=context.makeRaceMap([]);
assert(atlas.w>atlas.h);
assert(atlas.point([0,gate])[1]<atlas.point([0,0])[1]);
for(const {x,y} of atlas.markers)assert(x>0&&x<atlas.w&&y>0&&y<atlas.h);
const grid=vm.runInContext('gpGrid',context);
for(const direction of [0,Math.PI]){
  for(let z=gate-17;z<gate;z+=.5){
    Object.assign(state,{x:0,z,angle:direction});
    const mini=context.islandMapData(network.navigate(0,z,places.at(-1)));
    const crossings=mini.roads.filter(line=>line.some((p,i)=>i&&
      (p[1]>=139)!==(line[i-1][1]>=139)));
    assert.equal(crossings.length,1,'Duplicate road at the GP merge, z='+z);
  }
}
course.join(true);
assert.ok(Math.abs(state.x)<.5&&grid-state.z>20&&grid-state.z<24);
assert.equal(state.velocity,0);
const crossing=curve.getSpacedPoints(6000).filter(p=>Math.abs(p.x)<7&&p.z<grid-320);
assert(crossing.length>10&&crossing.every(p=>p.y>7));
assert(groundLevel());
function groundLevel(){
  return curve.getSpacedPoints(6000).filter(p=>Math.abs(p.z-gate)<1&&Math.abs(p.x)<5).some(p=>p.y<.15);
}
course.illuminate(1);
assert(course.floodlights.length>260);
const trails=course.root.children.find(mesh=>mesh.material.uniforms?.speed).material;
assert.equal(trails.visible,false);
course.illuminate(1,1);
assert.equal(trails.visible,true);
assert.equal(places.at(-1).title,'Triplet GP');
vm.runInContext(read('assets/js/weather.js'),context);
function sampleSky(mode,onTrack){
  vm.runInContext('race='+(onTrack?'{height:0}':'null'),context);
  const scene=new T.Scene();
  const weather=context.createCoastalWeather(T,scene,new T.DirectionalLight(),new T.HemisphereLight(),
    new T.MeshStandardMaterial(),{value:new T.Vector3(0,1,0)});
  weather.setMode(mode);
  weather.update(1,new T.PerspectiveCamera(),true);
  const sky=scene.children.find(mesh=>mesh.material?.uniforms?.zenith).material.uniforms;
  return [weather.fog.density,weather.fog.color.getHex(),sky.zenith.value.getHex(),sky.moonGlow.value];
}
for(const mode of ['day','night'])assert.deepEqual(sampleSky(mode,false),sampleSky(mode,true));
console.log('Day/night sky continuity and speed trails passed.');
console.log('Landscape viewport, north-up island, overpass and floodlights passed.');
const events={};
const viewport={
  clientWidth:420,clientHeight:300,
  getBoundingClientRect(){return {left:0,top:0,width:420,height:300}},
  addEventListener(name,listener){events[name]=listener}
};
context.ResizeObserver=class{observe(){}disconnect(){}};
context.panel={addEventListener(){}};
const pins=atlas.markers.map(()=>({style:{},classList:{toggle(){}}}));
const render=context.bindAtlasView({parentElement:viewport,getContext:()=>drawing},pins,[]);
render(null);
const position=()=>parseFloat(pins[0].style.top);
const initial=position();
events.wheel({preventDefault(){},deltaY:-120,clientX:210,clientY:150});
assert(position()>initial);
const pointer=(pointerId,clientX,clientY)=>({
  pointerId,clientX,clientY,button:0,target:{closest:()=>null,setPointerCapture(){}}
});
viewport.onpointerdown(pointer(1,150,150));
const beforeDrag=position();
viewport.onpointermove(pointer(1,150,125));
assert(Math.abs(position()-beforeDrag+25)<.01);
viewport.onpointerdown(pointer(2,270,125));
viewport.onpointermove(pointer(2,330,125));
assert(position()>beforeDrag);
viewport.onpointerup(pointer(1));
viewport.onpointerup(pointer(2));
labels.atlasFit.onclick();
assert.equal(position(),initial);
console.log('Map wheel, drag, pinch and fit passed.');

course.setRacingLine(true);
const line=course.root.getObjectByName('Racing Line');
const linePositions=line.geometry.attributes.position;
const target=line.geometry.attributes.targetSpeed;
const samples=vm.runInContext('getGPLandscape(window.THREE).rows',context);
assert.equal(linePositions.count,(samples.length+1)*2);
for(let i=0;i<=samples.length;i++){
  const p=samples[i%samples.length];
  for(const k of [2*i,2*i+1]){
    assert(Math.hypot(linePositions.getX(k)-p.x,linePositions.getZ(k)+p.z)<5);
    assert(Math.abs(linePositions.getY(k)-p.y-.055)<.001);
    assert(target.getX(k)>0&&target.getX(k)<=trackLimit+.001);
    if(i<samples.length){
      const dx=linePositions.getX(k+2)-linePositions.getX(k);
      const dz=linePositions.getZ(k+2)-linePositions.getZ(k);
      assert(dx*p.dx-dz*p.dz>0,'Racing line folds back at sample '+i);
    }
  }
}
function lineSide(m){
  const i=Math.round(m*samples.length/course.length),p=samples[i];
  const center=new T.Vector3().fromBufferAttribute(linePositions,2*i)
    .lerp(new T.Vector3().fromBufferAttribute(linePositions,2*i+1),.5);
  return (center.x-p.x)*p.dz+(center.z+p.z)*p.dx;
}
// Check the inside edge at each apex and the outside of the major braking zones.
for(const m of [272,521,953,1328,2530,2863,3610,4354,4472])assert(lineSide(m)<-3,'Left apex '+m);
for(const m of [727,2590,3976,4107,4239,4776,4996])assert(lineSide(m)>3,'Right apex '+m);
for(const m of [200,1233,2468,3490])assert(lineSide(m)>3,'Corner approach '+m);
assert(lineSide(4190)<-3);
assert.equal(target.getX(0),target.getX(linePositions.count-2));
assert(Math.min(...target.array)<30&&Math.max(...target.array)>85);
state.velocity=60;
course.move(state.x,state.z);
assert.equal(line.material.uniforms.speed.value,60);
course.setRacingLine(false);
assert.equal(line.visible,false);
course.reset();
state.velocity=60;
assert.equal(course.cornerPedal('brake'),1,'Unrestricted start straight');
for(let i=0;i<Math.round(275*samples.length/course.length);i++){
  const p=samples[i];
  state.angle=Math.atan2(p.dx,p.dz);
  course.move(p.x,p.z);
}
assert.equal(course.cornerPedal('off'),1);
assert.equal(course.cornerPedal('lift'),0);
assert(course.cornerPedal('brake')<0,'Overspeed in turn one, even with line hidden');
assert.equal(line.visible,false);
state.angle+=Math.PI;
assert.equal(course.cornerPedal('brake'),1,'Do not follow a backwards speed profile');
state.angle-=Math.PI;
state.velocity=-5;
assert.equal(course.cornerPedal('brake'),1,'Reverse unaffected');
course.setRacingLine(true,true);
assert.equal(line.material.uniforms.brakingOnly.value,true);
course.setRacingLine(true);
assert.equal(line.material.uniforms.brakingOnly.value,false);
assert.equal(line.visible,true);
assert.equal(course.root.children.filter(child=>child.name==='Racing Line').length,1);
console.log('Racing line clearance, speed profile and toggle passed.');

// Both sides of the physical racing corridor must progress forward through every turn.
for(let i=0;i<samples.length;i++){
  const p=samples[i],q=samples[(i+1)%samples.length];
  for(const side of [-9,9]){
    const dx=q.x-p.x+side*(q.dz-p.dz),dz=q.z-p.z-side*(q.dx-p.dx);
    assert(dx*p.dx+dz*p.dz>0,'Folded barrier at sample '+i);
  }
}
vm.runInContext('race={}',context);
const metres=course.length/samples.length;
// Keep the same manual pedal command through impact and a shallow exit.
for(const side of [-1,1]){
  Object.assign(state,{x:0,z:gate,angle:0,velocity:45,gear:4,rpm:7200,steer:0,shift:0});
  course.join();
  for(let i=0;i<160;i++)course.move(state.x,state.z+.5);
  state.x=side*7.31;state.angle=side*.3;
  const p=context.drivePedals(false,true,false,0,false);
  function accelerate(){
    context.updatePowertrain(1/120,p.gas,p.reverse,p.brake);
    advance(1/120);
  }
  accelerate();
  const afterHit=state.velocity;
  assert(afterHit<40,'Impact should still slow the car');
  state.angle=-side*.03;
  for(let i=0;i<120;i++){
    const before=state.velocity;
    accelerate();
    assert(state.velocity>before,'Held gas lost acceleration when leaving the wall');
  }
  assert(state.velocity>afterHit+10&&Math.abs(state.x)<6.5);
}
function driveTurns(start,end,speed,offset,turnAt){
  course.reset();
  let i=Math.round(start/metres);
  for(let j=-14;j<=i;j++){
    const p=samples[(j+samples.length)%samples.length];
    course.move(p.x,p.z);
  }
  const p=samples[i];
  Object.assign(state,{x:p.x+offset*p.dz,z:p.z-offset*p.dx,angle:Math.atan2(p.dx,p.dz),
    velocity:speed/3.6,steer:0,gear:2,shift:0});
  const dt=1/120,dist=q=>Math.hypot(q.x-state.x,q.z-state.z);
  for(let tick=0;tick<2100&&i*metres<end;tick++){
    const turn=turnAt(i*metres,state.angle);
    const input=course.steeringInput(turn);
    assert(input*turn>=0&&Math.abs(input)<=Math.abs(turn),'Assist changed driver intent');
    context.updateSteering(dt,input,true);
    context.updatePowertrain(dt,state.velocity<speed/3.6?1:0,0);
    state.angle+=context.steeringRate(state.velocity,state.steer,true)*dt;
    advance(dt);
    while(dist(samples[i+1])<dist(samples[i]))i++;
    assert(dist(samples[i])<7.3,'Car reached wall at '+Math.round(i*metres)+' m');
  }
  assert(i*metres>=end,'Car stuck in turn');
}
for(const speed of [70,100,130])for(const offset of [-3,0,3.5]){
  driveTurns(210,315,speed,offset,(m,angle)=>m>=236&&angle> -1.655?-1:0);
}
for(const speed of [45,55,65]){
  driveTurns(2460,2640,speed,3.7,(m,angle)=>
    m>=2505&&m<2565&&angle>0?-1:m>=2566&&angle<1.437?1:0);
}
// Restart beside the inside wall of turn 1 while still holding left and gas.
for(const m of [240,253,265,275]){
  course.reset();
  const index=Math.round(m/metres);
  for(let i=-14;i<=index;i++){
    const p=samples[(i+samples.length)%samples.length];
    course.move(p.x,p.z);
  }
  const p=samples[index];
  Object.assign(state,{x:p.x-7.31*p.dz,z:p.z+7.31*p.dx,angle:Math.atan2(p.dx,p.dz),
    velocity:0,steer:0,gear:1,shift:0});
  const {x,z}=state;
  for(let j=0;j<240;j++){
    context.updateSteering(1/120,course.steeringInput(-1),true);
    context.updatePowertrain(1/120,1,0);
    state.angle+=context.steeringRate(state.velocity,state.steer,true)/120;
    advance(1/120);
  }
  assert(Math.hypot(state.x-x,state.z-z)>24,'Pinned against turn 1 wall at '+m);
}
console.log('Barrier clearance, turn 1 and left-right chicane steering passed.');

{
  const pedals=context.drivePedals;
  Object.assign(state,{velocity:0,steer:0,gear:1,shift:0,rpm:1080,load:0});
  function hold(p,n){
    for(let i=0;i<n;i++)context.updatePowertrain(1/120,p.gas,p.reverse,p.brake,p.auto);
  }
  const auto=pedals(true,false,false,0,false);
  hold(auto,120);
  assert(state.velocity>10);
  const down=pedals(true,true,true,1,false);
  hold(down,12);
  assert(state.brake&&state.velocity>0&&!state.throttle,'Brake before reversing');
  hold(down,180);
  assert(state.velocity<0&&!state.brake,'Hold to reverse even with forward pressed');
  hold(pedals(true,false,false,0,true),60);
  assert(state.velocity>0,'Released touch must resume auto throttle');
  hold(pedals(true,false,true,0,false),180);
  assert(state.velocity<0,'Down alone must override auto throttle');
  state.velocity=0;
  hold(pedals(false,false,true,0,false),60);
  assert(state.velocity<0,'Manual reverse remains available');

  for(const kmh of [80,120,200,318])for(const direction of [-1,1]){
    Object.assign(state,{velocity:kmh/3.6,steer:0,gear:4,shift:0,rpm:6000});
    function steer(turn,ticks){
      for(let i=0;i<ticks;i++){
        context.updateSteering(1/120,turn,true);
        hold(auto,1);
      }
    }
    steer(direction,12);
    const loss=kmh-state.velocity*3.6;
    assert(loss>1.5&&loss<4.5,'100 ms tap at '+kmh+' lost '+loss+' km/h');
    assert(!state.brake&&state.throttle<1);
    steer(direction,48);
    assert(!state.brake&&state.throttle>=.75,'Held steering should keep engine drive');
    assert(kmh-state.velocity*3.6<kmh*.10,'Steering alone should not feel like braking');
    steer(0,60);
    assert.equal(state.throttle,1,'Straightening restores full throttle');
    const straight=state.velocity;
    steer(0,12);
    assert(state.velocity>straight||state.velocity===trackLimit);
  }
  console.log('Auto throttle, reverse, steering speed loss and recovery passed.');
}

for(const [onTrack,kmh,min,max] of [[false,45,4,6],[true,100,1.8,2.3],[true,200,.8,1.15]]){
  state.velocity=kmh/3.6;
  for(const direction of [-1,1]){
    state.steer=0;
    let angle=0;
    for(let i=0;i<120;i++){
      context.updateSteering(1/120,i<10?direction:0,onTrack);
      angle+=context.steeringRate(state.velocity,state.steer,onTrack)/120;
    }
    const degrees=angle*direction*180/Math.PI;
    assert(degrees>min&&degrees<max,'Unexpected response to an 83 ms tap at '+kmh);
    assert(Math.abs(state.steer)<.001);
    for(let i=0;i<60;i++)context.updateSteering(1/120,direction,onTrack);
    assert(state.steer*direction>.95,'Held input should still reach full lock');
  }
}
console.log('Short steering taps and sustained lock passed.');

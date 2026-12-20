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
  function setCarPosition(x,z,angle){resetHandling();Object.assign(state,{x,z,angle,velocity:0})}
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
  course.move(x+step*Math.sin(angle-state.slipAngle),z+step*Math.cos(angle-state.slipAngle),dt);
  assert.equal(state.angle,angle,'Wall changed heading');
  assert.ok(Math.hypot(state.x-x,state.z-z)<=Math.abs(step)+1e-7,'Wall displaced car');
}
const grid=vm.runInContext('gpGrid',context);
const trackLimit=vm.runInContext('trackTopSpeed',context);
assert.ok(Math.abs(course.length-5281)<.05);
course.join();
assert.equal(state.velocity,0);
assert.ok(Math.abs(state.x)<.5&&grid-state.z>20&&grid-state.z<24);
assert(west.insideShore(0,gate,1),'GP portal falls outside the island');
assert(!west.insideShore(0,gate+20,1),'Island road still extends beyond the portal');
const count=Math.ceil(course.length/1.5);
for(const lateral of [-5,0,5]){
  // Follow both edges of the last bend across the finish.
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
    state.angle=p.angle;
    course.move(p.x,p.z);
    assert(Math.hypot(state.x-p.x,state.z-p.z)<.001,'Final bend blocked a racing line');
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
const localMap=course.mapData();
assert(localMap.local);
assert.deepEqual([...localMap.car],[120,104,0]);
assert(localMap.roads[0].every(([x,y])=>Number.isFinite(x+y)));
course.toggleMap();
const overview=course.mapData();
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
  state.vehicle='gt3';
  vm.runInContext('race='+(onTrack?'{}':'null'),context);
  const limit=onTrack?318:144;
  let reference;
  for(const fps of [30,60,90,144]){
    Object.assign(state,{velocity:0,steer:0,yawRate:0,rpm:1080,gear:1,shift:0,load:0});
    const hz=fps*Math.ceil(120/fps),pull=[];
    for(let i=0;i<(onTrack?50:15)*hz;i++){
      const previous=state.velocity;
      context.updatePowertrain(1/hz,1,0);
      assert(state.velocity>=previous,'Shift interrupted acceleration');
      if((i+1)%hz===0)pull.push(state.velocity*3.6);
    }
    assert.equal(Math.round(pull.at(-1)),limit);
    if(onTrack){
      assert.equal(state.gear,7);
      assert(pull[2]<100&&pull[3]>100&&pull[8]<200&&pull[10]>200&&pull[34]>300);
    }
    reference??=pull;
    assert(pull.every((speed,i)=>Math.abs(speed-reference[i])<1),'Frame-dependent acceleration');
    state.steer=1;
    for(let i=0;i<hz;i++){context.updateHeading(1/hz,onTrack);context.updatePowertrain(1/hz,1,0)}
    assert(state.velocity*3.6<limit,'Corner drag missing');
    for(let i=0;i<(onTrack?7:3)*hz;i++)context.updatePowertrain(1/hz,0,0,true);
    assert.equal(Math.abs(state.velocity),0,'Touch brake failed to stop');
  }
}
console.log('Navigation, clearance, lap timing, acceleration and braking passed.');

for(const [x,z] of vm.runInContext('gpLanterns',context)){
  assert(west.insideShore(x,z)&&Math.abs(x)>4.7&&z<gate,'Lantern blocks the island entrance');
}
state.vehicle='rb22';
for(const hz of [120,144,240]){
  const tick=(gas,boost,brake=false)=>context.updatePowertrain(1/hz,gas,0,brake,1,boost,true);
  function pull(boost){
    context.resetHandling();context.resetHybrid();
    Object.assign(state,{velocity:0,steer:0,yawRate:0,gear:1,shift:0,rpm:1080});
    const times=[];
    for(let i=1;i<=15*hz;i++){
      tick(1,boost);
      if(state.velocity*3.6<50)assert(!state.push&&state.ers===1);
      if(state.velocity*3.6>=100*(times.length+1))times.push(i/hz);
      assert(state.motorKW<=350.001&&state.ers>=0&&state.ers<=1);
    }
    assert.equal(state.gear,8);
    assert(state.lowDrag&&state.velocity*3.6>325&&state.velocity*3.6<355);
    assert(times[0]>2.3&&times[0]<2.9&&times[1]>4.5&&times[1]<5.8&&times[2]>7&&times[2]<11);
    return {times,charge:state.ers};
  }
  const normal=pull(false),boosted=pull(true);
  assert(boosted.times[2]<normal.times[2]&&boosted.charge<normal.charge);
  state.velocity=60;tick(1,true);
  assert(state.push&&state.motorKW>250);
  state.ers=0;tick(1,true);
  assert(!state.push&&state.motorKW===0);
  tick(0,true);
  const coast=state.ers;
  tick(0,true,true);
  assert(coast>0&&state.ers>2*coast&&!state.push&&!state.lowDrag);
  state.recoveredKJ=8500;
  const saved=state.ers;
  tick(0,false,true);
  assert.equal(state.ers,saved);
  state.velocity=300/3.6;
  let distance=0;
  for(let i=0;i<4*hz&&state.velocity>0;i++){
    distance+=state.velocity/hz;tick(0,false,true);
  }
  assert(state.velocity===0&&distance>90&&distance<125);
  if(hz===120)console.log('RB22 0-100/200/300 s',normal.times,boosted.times,'300-0 m',distance);
}
console.log('Eight-speed gearbox, BOOST, recharge and straight-line mode passed.');
const savedPowertrain={...state};
for(const vehicle of ['w17','amg','sf26']){
  context.resetHybrid();
  Object.assign(state,{vehicle,velocity:0,gear:1,steer:0,yawRate:0,rpm:1080,shift:0});
  let boosted=false;
  for(let i=0;i<24*120;i++){
    context.updatePowertrain(1/120,1,0,false,1,true,true);
    boosted||=state.push;
    assert(Number.isFinite(state.rpm)&&Number.isFinite(state.velocity));
  }
  assert.equal(state.gear,vehicle==='amg'?6:8);
  assert.equal(boosted,vehicle!=='amg');
  assert.equal(state.ers<1,vehicle!=='amg');
  assert(state.velocity*3.6>(vehicle==='amg'?260:300));
}
Object.assign(state,savedPowertrain);
console.log('Mercedes and Ferrari gearboxes and hybrid availability passed.');
const profileComparison=Object.fromEntries(['rb22','w17','sf26'].map(vehicle=>{
  context.resetHandling();
  context.resetHybrid();
  Object.assign(state,{vehicle,velocity:0,brakePressure:0,brake:false,gear:1,rpm:1080,shift:0});
  let launchTime=0,straightSpeed=0;
  for(let i=1;i<=120*18;i++){
    context.updatePowertrain(1/120,1,0,false,1,false,true);
    if(!launchTime&&state.velocity*3.6>=100)launchTime=i/120;
    if(i===120*15)straightSpeed=state.velocity*3.6;
  }
  const car=vm.runInContext('trackCar()',context);
  return [vehicle,{launchTime,straightSpeed,slowTurn:context.steeringRate(90/3.6,1,true,car),
    fastTurn:context.steeringRate(230/3.6,1,true,car)}];
}));
assert(profileComparison.sf26.launchTime<profileComparison.w17.launchTime);
assert(profileComparison.sf26.launchTime<profileComparison.rb22.launchTime);
assert(profileComparison.w17.straightSpeed>profileComparison.sf26.straightSpeed+3);
assert(profileComparison.rb22.slowTurn>profileComparison.w17.slowTurn);
assert(profileComparison.w17.fastTurn>profileComparison.rb22.fastTurn);
console.log('Formula profiles differ in launch, straight speed, and low/high speed response.',profileComparison);
Object.assign(state,savedPowertrain);

const aids=vm.runInContext('drivingAids',context);
assert(aids.abs&&aids.tc);
for(const vehicle of ['gt3','amg','rb22','w17']){
  function prepare(speed){
    context.resetHandling();
    context.resetHybrid();
    Object.assign(state,{vehicle,velocity:speed,gear:1,steer:0,yawRate:0,rpm:1080,shift:0});
  }
  prepare(0);
  let ticks=0;
  while(state.velocity<100/3.6&&ticks<600){
    context.updatePowertrain(1/120,1,0,false,1,false,true);
    ticks++;
  }
  assert(ticks<600);
  const stops=[],pull=[];
  for(const on of [true,false]){
    aids.abs=on;
    prepare(100/3.6);
    context.updatePowertrain(1/120,0,0);
    assert(!state.brake&&!state.lockup);
    prepare(100/3.6);
    let distance=0;
    for(let i=0;i<600&&state.velocity>0;i++){
      distance+=state.velocity/120;
      context.updatePowertrain(1/120,0,0,true);
      if(!i)assert.equal(state.lockup>0,!on);
    }
    assert.equal(state.velocity,0);
    stops.push(distance);
    aids.tc=on;
    prepare(25);
    state.yawRate=.8;
    state.steer=1;
    context.updatePowertrain(1/120,1,0);
    assert.equal(state.wheelspin>0,!on);
    pull.push(state.acceleration);
  }
  assert(stops[1]>stops[0]&&pull[0]>pull[1]);
  if(vehicle==='gt3')assert(stops[0]>29&&stops[0]<33);
  if(vehicle==='amg')assert(stops[0]>26&&stops[0]<29&&ticks/120<3.2);
  console.log(vehicle,'0-100 s',ticks/120,'100-0 m (ABS on/off)',stops);
  aids.abs=aids.tc=true;
}
Object.assign(state,savedPowertrain);

// Full-throttle Normal setup. Compare the PDK pull to 100 mph (not 100 km/h).
for(const vehicle of ['gt3','amg']){
  context.resetHandling();
  Object.assign(state,{vehicle,gear:1,rpm:1080,shift:0,velocity:0,steer:0});
  let firstShift,at100,atMph,at200;
  for(let tick=1;tick<=120*60;tick++){
    context.updatePowertrain(1/120,1,0);
    const kmh=state.velocity*3.6;
    if(state.gear===2)firstShift??=kmh;
    if(kmh>=100)at100??=tick/120;
    if(kmh>=160.9344)atMph??=tick/120;
    if(kmh>=200)at200??=tick/120;
    assert(state.rpm<=(vehicle==='gt3'?9000:7600));
  }
  if(vehicle==='gt3'){
    assert(firstShift>74&&firstShift<78);
    assert(Math.abs(at100-3.4)<.12&&Math.abs(atMph-6.984)<.25);
    assert(at200>10&&at200<11);
  }else{
    assert(firstShift>90&&firstShift<93);
    assert(Math.abs(at100-3)<.12&&at200>8.5&&at200<10);
    assert.equal(Math.round(state.velocity*3.6),290);
  }
  console.log(vehicle,'first shift km/h',firstShift,'0-100/161/200 s',at100,atMph,at200);
}
// Compare turn-in and lift-off at the same speed and steering angle.
function liftOff(vehicle){
  context.resetHandling();
  Object.assign(state,{vehicle,velocity:30,steer:.65,angle:0,throttle:0,brakePressure:0,acceleration:-2});
  for(let i=0;i<60;i++)context.updateHeading(1/120,true);
  return {angle:state.angle,slip:state.slipAngle};
}
const porscheLift=liftOff('gt3'),amgLift=liftOff('amg');
assert(porscheLift.angle>amgLift.angle&&porscheLift.slip>amgLift.slip);
context.resetHandling();
Object.assign(state,savedPowertrain);

// Isolate tyre grip from the optional racing-line brake assist.
const beforeCorners={...state};
for(const vehicle of ['rb22','gt3']){
  function cornerSpeed(kmh,turn){
    context.resetHybrid();
    Object.assign(state,{vehicle,velocity:kmh/3.6,steer:0,yawRate:0,gear:5,shift:0,rpm:7600,angle:0});
    let entry;
    for(let i=0;i<120;i++){
      if(i===60)entry=state.velocity;
      context.updateSteering(1/120,turn,true);
      context.updatePowertrain(1/120,1,0);
      context.updateHeading(1/120,true);
      assert.equal(state.throttle,1);
    }
    if(kmh===300)assert(state.velocity<entry,'Speed should fall once full lock is established');
    return state.velocity*3.6;
  }
  const sweep=cornerSpeed(200,.6),tight=cornerSpeed(200,1);
  assert(sweep>tight&&tight>200,'Accelerate through both bends at 200 km/h');
  cornerSpeed(300,1);
  console.log(vehicle,'after 1 s at 200 km/h, 60% and full steering',sweep.toFixed(1),tight.toFixed(1));
}
Object.assign(state,beforeCorners);

const drawing=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{
  get:(target,key)=>target[key]??(()=>{})
});
context.document.createElement=()=>({getContext:()=>drawing});
vm.runInContext(read('assets/js/atlas.js'),context);
const atlas=context.makeRaceMap([]);
assert(atlas.w>atlas.h);
assert(atlas.point([0,gate])[1]<atlas.point([0,0])[1]);
for(const {x,y} of atlas.markers)assert(x>0&&x<atlas.w&&y>0&&y<atlas.h);
for(const direction of [0,Math.PI]){
  for(let z=gate-17;z<gate;z+=.5){
    Object.assign(state,{x:0,z,angle:direction});
    const mini=context.islandMapData(network.navigate(0,z,places.at(-1)));
    const crossings=mini.roads.filter(line=>line.some((p,i)=>i&&
      (p[1]>=139)!==(line[i-1][1]>=139)));
    assert.equal(crossings.length,1,'Duplicate road at the GP portal, z='+z);
  }
}
course.join(true);
assert.ok(Math.abs(state.x)<.5&&grid-state.z>20&&grid-state.z<24);
assert.equal(state.velocity,0);
assert(curve.getSpacedPoints(6000).every(p=>Math.abs(p.y-.14)<.001),'Unexpected grade from the former island overpass');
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
console.log('Landscape viewport, north-up island, standalone circuit and floodlights passed.');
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
assert.equal(course.root.getObjectByName('Racing Line').material.uniforms.topSpeed.value,358/3.6);
state.vehicle='gt3';
course.setRacingLine(true);
const line=course.root.getObjectByName('Racing Line');
assert.equal(line.material.uniforms.topSpeed.value,trackLimit);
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
course.reset();
const linePosition=line.material.uniforms.carDistance;
assert(Math.abs(course.length-linePosition.value-22)<2);
for(let j=-14;j<=2;j++){
  const p=samples[(j+samples.length)%samples.length];
  course.move(p.x,p.z);
}
assert(linePosition.value>0&&linePosition.value<5,'Line preview crossed start/finish');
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
  course.join();
  Object.assign(state,{angle:0,velocity:45,gear:4,rpm:7200,steer:0,yawRate:0,shift:0});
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
  // Allow 2.5 seconds for the torque-limited pull through second and third.
  for(let i=0;i<300;i++){
    const before=state.velocity;
    accelerate();
    assert(state.velocity>before,'Held gas lost acceleration when leaving the wall');
  }
  assert(state.velocity>afterHit+10&&Math.abs(state.x)<6.5);
}
function driveTurns(start,end,speed,offset,turnAt,fullGas=false,brakeAssist=false){
  course.reset();
  let i=Math.round(start/metres);
  for(let j=-14;j<=i;j++){
    const p=samples[(j+samples.length)%samples.length];
    course.move(p.x,p.z);
  }
  const p=samples[i];
  Object.assign(state,{x:p.x+offset*p.dz,z:p.z-offset*p.dx,angle:Math.atan2(p.dx,p.dz),
    velocity:speed/3.6,steer:0,yawRate:0,gear:2,shift:0});
  const dt=1/120,dist=q=>Math.hypot(q.x-state.x,q.z-state.z);
  for(let tick=0;tick<2100&&i*metres<end;tick++){
    const turn=turnAt(i*metres,state.angle);
    const input=course.steeringInput(turn);
    assert(input*turn>=0&&Math.abs(input)<=Math.abs(turn),'Assist changed driver intent');
    context.updateSteering(dt,input,true);
    context.updatePowertrain(dt,fullGas||state.velocity<speed/3.6?1:0,0,false,brakeAssist?course.cornerPedal('brake'):1);
    context.updateHeading(dt,true);
    advance(dt);
    while(dist(samples[i+1])<dist(samples[i]))i++;
    assert(dist(samples[i])<7.3,speed+' km/h from '+offset+' Car reached wall at '+Math.round(i*metres)+' m');
  }
  assert(i*metres>=end,'Car stuck in turn');
}
const firstTurn=(m,angle)=>m>=236&&angle> -1.655?-1:0;
for(const offset of [-3,0,3.5]){
  driveTurns(0,315,0,offset,firstTurn,true,true);
  driveTurns(0,315,318,offset,firstTurn,true,true);
  for(const speed of [70,100,130])driveTurns(210,315,speed,offset,firstTurn);
  driveTurns(210,315,130,offset,firstTurn,true,true);
}
for(const speed of [45,55,65]){
  driveTurns(2460,2640,speed,3.7,(m,angle)=>
    m>=2505&&m<2565&&angle>0?-1:m>=2566&&angle<1.437?1:0);
}
// Setup edits must affect the car and invalidate its cached racing line.
const {tunedCars,buildTrackCar,setupRanges}=vm.runInContext('({tunedCars,buildTrackCar,setupRanges})',context);
for(const vehicle of ['gt3','amg','rb22','w17']){
  state.vehicle=vehicle;
  const original=tunedCars[vehicle];
  const compile=values=>tunedCars[vehicle]=buildTrackCar(vehicle,values);
  const lineSpeed=()=>{
    course.setRacingLine(true);
    return course.root.getObjectByName('Racing Line').geometry.attributes.targetSpeed;
  };
  const standard=lineSpeed();
  const baseTurn=context.steeringRate(65,.8,true);
  const baseStop=context.trackBrakeRate(50);
  const grip=compile({front:50,rear:50});
  assert(grip.limit<original.limit&&context.steeringRate(65,.8,true)>baseTurn);
  assert(context.trackBrakeRate(50)>baseStop&&grip.rotation<original.rotation);
  const adjusted=lineSpeed();
  assert(adjusted!==standard&&adjusted.array.some((v,i)=>Math.abs(v-standard.array[i])>.5));
  const fast=compile({front:0,rear:0});
  assert(fast.limit>original.limit&&fast.dragScale<original.dragScale);
  assert(compile({finalDrive:106}).gears[0]>original.gears[0]);
  assert(compile({diff:90}).launch>original.launch);
  assert(compile({balance:11}).rotation>original.rotation);
  assert(compile({springs:11}).transfer>original.transfer);
  compile({pressure:80});
  assert(context.trackBrakeRate(50)<baseStop);
  assert(compile({bias:64}).bias>0);
  const sanitized=compile({front:-1,rear:300,diff:'bad'});
  assert.equal(sanitized.tune.front,0);
  assert.equal(sanitized.tune.rear,50);
  assert.equal(sanitized.tune.diff,setupRanges.diff[2]);
  tunedCars[vehicle]=original;
}
console.log('Per-car tuning, braking, gearing and racing line refresh passed.');
// Check the actual displayed braking point with a 250 ms reaction time.
let porscheRed;
for(const vehicle of ['gt3','amg']){
  state.vehicle=vehicle;
  let assistedRed;
  for(const abs of [true,false]){
    aids.abs=abs;
    course.setRacingLine(true);
    const speeds=course.root.getObjectByName('Racing Line').geometry.attributes.targetSpeed;
    let i=Math.floor(2100/metres);
    while(i*metres<2530&&speeds.getX(2*i)>280/3.6)i++;
    if(abs)assistedRed=i;
    else assert(i<assistedRed,'ABS off needs earlier braking');
    context.resetHandling();
    state.velocity=280/3.6;
    let position=i*metres+.25*state.velocity;
    while(position<2530&&state.velocity>65/3.6){
      context.updatePowertrain(1/120,0,0,true);
      position+=state.velocity/120;
    }
    assert(position<2530,vehicle+' late braking cue');
    console.log(vehicle,'ABS',abs,'red at m',Math.round(i*metres),'65 km/h at m',Math.round(position));
  }
  if(vehicle==='gt3')porscheRed=assistedRed;
  else assert(assistedRed>porscheRed);
}
aids.abs=true;
// RB22 at the end of the longest straight. Allow a quarter second to
// react to the red line, then brake with the accelerator still held.
state.vehicle='rb22';
course.setRacingLine(true);
const limits=course.root.getObjectByName('Racing Line').geometry.attributes.targetSpeed;
course.reset();
for(let i=-14;i*metres<=2460;i++){
  const p=samples[(i+samples.length)%samples.length];
  state.angle=Math.atan2(p.dx,p.dz);
  course.move(p.x,p.z);
}
for(const [mode,pressure] of Object.entries({off:0,lift:0,low:.3,medium:.65,brake:1})){
  state.velocity=350/3.6;
  context.updatePowertrain(1/120,1,0,false,course.cornerPedal(mode));
  assert.equal(state.brakePressure,pressure,mode);
  assert.equal(state.throttle,mode==='off'?1:0,mode);
}
for(const kmh of [300,350]){
  let i=Math.floor(2290/metres);
  while(i*metres<2530&&limits.getX(2*i)>kmh/3.6)i++;
  let position=i*metres+.25*kmh/3.6;
  state.velocity=kmh/3.6;
  const p=context.drivePedals(false,true,true,0,false);
  while(position<2530&&state.velocity>65/3.6){
    context.updatePowertrain(1/120,p.gas,p.reverse,p.brake);
    assert(state.brake&&!state.throttle);
    position+=state.velocity/120;
  }
  assert(position<2530,'Insufficient braking distance from '+kmh);
}
for(const turnIn of [2505,2514]){
  driveTurns(2290,2640,350,3.7,(m,angle)=>{
    if(m>=2529&&m<=2532)assert(state.velocity*3.6<65,'Too fast at left apex');
    return m>=turnIn&&m<2565&&angle>0?-1:m>=2566&&angle<1.437?1:0;
  },true,true);
}
course.setRacingLine(false);
state.vehicle='gt3';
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
    velocity:0,steer:0,yawRate:0,gear:1,shift:0});
  const {x,z}=state;
  // Allow 3.5 s for the traction-limited GT3 launch from standstill.
  for(let j=0;j<420;j++){
    context.updateSteering(1/120,course.steeringInput(-1),true);
    context.updatePowertrain(1/120,1,0);
    context.updateHeading(1/120,true);
    advance(1/120);
  }
  assert(Math.hypot(state.x-x,state.z-z)>24,'Pinned against turn 1 wall at '+m);
}
console.log('Barrier clearance, turn 1 and left-right chicane steering passed.');

{
  const pedals=context.drivePedals;
  Object.assign(state,{velocity:0,steer:0,yawRate:0,gear:1,shift:0,rpm:1080,load:0});
  function hold(p,n){
    for(let i=0;i<n;i++)context.updatePowertrain(1/120,p.gas,p.reverse,p.brake);
  }
  const auto=pedals(true,false,false,0,false);
  hold(auto,168);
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
    Object.assign(state,{velocity:kmh/3.6,steer:0,yawRate:0,gear:4,shift:0,rpm:6000});
    function steer(turn,ticks){
      for(let i=0;i<ticks;i++){
        context.updateSteering(1/120,turn,true);
        hold(auto,1);
        context.updateHeading(1/120,true);
      }
    }
    steer(direction,12);
    const loss=kmh-state.velocity*3.6;
    assert(loss>=-7&&loss<1,'100 ms tap at '+kmh+' lost '+loss+' km/h');
    assert(!state.brake&&state.throttle===1);
    steer(direction,48);
    assert(!state.brake&&state.throttle===1,'Held steering should keep engine drive');
    assert(kmh-state.velocity*3.6<kmh*.10,'Steering alone should not feel like braking');
    steer(0,60);
    assert.equal(state.throttle,1,'Straightening restores full throttle');
    const straight=state.velocity;
    steer(0,12);
    assert(state.velocity>straight||state.velocity===trackLimit);
  }
  console.log('Auto throttle, reverse, steering speed loss and recovery passed.');
}

for(const [onTrack,kmh,min,max] of [[false,45,4,6],[true,100,.75,.9],[true,200,.28,.36]]){
  state.velocity=kmh/3.6;
  for(const direction of [-1,1]){
    state.steer=state.angle=state.yawRate=0;
    for(let i=0;i<120;i++){
      context.updateSteering(1/120,i<10?direction:0,onTrack);
      context.updateHeading(1/120,onTrack);
    }
    const degrees=state.angle*direction*180/Math.PI;
    assert(degrees>min&&degrees<max,'Unexpected response to an 83 ms tap at '+kmh);
    assert(Math.abs(state.steer)<.001);
    for(let i=0;i<60;i++)context.updateSteering(1/120,direction,onTrack);
    assert(state.steer*direction>.95,'Held input should still reach full lock');
  }
}
console.log('Short steering taps and sustained lock passed.');

// Releasing sustained GT3 lock must settle quickly without changing turn-in.
for(const vehicle of ['gt3','amg'])for(const direction of [-1,1]){
  context.resetHandling();
  Object.assign(state,{vehicle,velocity:150/3.6,angle:0,steer:0,gear:4,rpm:5000,shift:0});
  const overlap=context.drivePedals(false,true,true,0,false);
  assert(overlap.brake&&!overlap.gas&&!overlap.reverse);
  let released;
  for(let i=0;i<140;i++){
    context.updateSteering(1/120,i<54?direction:0,true);
    context.updatePowertrain(1/120,1,0);
    context.updateHeading(1/120,true);
    if(i===53)released=state.angle;
  }
  assert(released*direction*180/Math.PI>9);
  assert(Math.abs(state.angle-released)*180/Math.PI<3);
}
state.vehicle='gt3';

// On a straight, a 200 ms correction should leave room before the barrier.
for(const kmh of [180,200,250,318])for(const direction of [-1,1]){
  Object.assign(state,{velocity:kmh/3.6,steer:0,yawRate:0});
  state.angle=0;
  let offset=0;
  for(let i=0;i<120;i++){
    context.updateSteering(1/120,i<24?direction:0,true);
    context.updateHeading(1/120,true);
    offset+=Math.sin(state.angle-state.slipAngle)*state.velocity/120;
  }
  assert(offset*direction>1.3&&offset*direction<2,'Lateral travel at '+kmh+' km/h was '+offset+' m');
}

for(const hz of [120,144,240]){
  context.resetHandling();
  Object.assign(state,{velocity:60,steer:1,angle:0,throttle:0,brakePressure:0});
  const target=context.steeringRate(60,1,true);
  context.updateHeading(1/hz,true);
  assert(state.yawRate>0&&state.yawRate<target*.15,'Instant yaw on turn-in');
  for(let i=1;i<hz;i++)context.updateHeading(1/hz,true);
  assert(state.yawRate<target,'Saturated front tyres should widen the turn');
  assert(Math.abs(state.yawRate-context.updateTyres(0,true,target))<.001);
  assert(state.yawRate*60>context.lateralGrip(60),'Full steering should use downforce');
  state.steer=-1;
  context.updateHeading(1/hz,true);
  assert(state.yawRate>0,'Instant yaw reversal');
  for(let i=1;i<hz/10;i++)context.updateHeading(1/hz,true);
  assert(state.yawRate<0,'Countersteering too slow');
  state.velocity=0;
  const angle=state.angle;
  context.updateHeading(1/hz,true);
  assert.equal(state.angle,angle);
  state.velocity=-5;
  context.updateHeading(1/hz,true);
  assert(state.angle>angle,'Reverse steering direction');
}
console.log('High-speed corrections, grip and yaw inertia passed.');

const tyres=vm.runInContext('tyres',context);
function sustainedTurn(vehicle,turn,gas,brake){
  context.resetHandling();
  context.resetHybrid();
  Object.assign(state,{vehicle,velocity:60,steer:turn,gear:5,rpm:7000,shift:0});
  for(let i=0;i<48;i++){
    context.updatePowertrain(1/120,gas,0,brake);
    context.updateHeading(1/120,true);
  }
  assert(Math.abs(tyres.reduce((sum,t)=>sum+t.load,0)-4)<1e-6);
  assert(tyres.every(t=>t.load>0&&Number.isFinite(t.slip)));
  return state.yawRate;
}
const gt3Rate=sustainedTurn('gt3',1,1,false);
assert(tyres[0].load>tyres[1].load&&tyres[2].load>tyres[0].load,'Outside and driven wheels load up');
assert(tyres[2].slip!==tyres[3].slip,'Independent rear tyre slip');
assert(sustainedTurn('rb22',1,1,false)>gt3Rate,'RB22 should turn faster at high speed');
for(const vehicle of ['gt3','rb22'])for(const direction of [-1,1]){
  sustainedTurn(vehicle,direction,0,true);
  assert(tyres[0].load>tyres[2].load,'Braking transfers load forward');
  assert(state.slipAngle*direction>.01&&Math.abs(state.slipAngle)<.18,'Bounded rear slide');
  for(let i=0;i<90;i++){
    context.updateSteering(1/120,0,true);
    context.updatePowertrain(1/120,0,0);
    context.updateHeading(1/120,true);
  }
  assert(Math.abs(state.slipAngle)<.001,'Rear grip should recover after straightening');
}
console.log('Wheel loads, rear slip, recovery and RB22 cornering advantage passed.');

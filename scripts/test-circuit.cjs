// Run with node scripts/test-circuit.cjs. No browser or packages needed.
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
assert.ok(network.navigate(0,-8,places.at(-1)).distance<190);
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
const bend=curve.getSpacedPoints(6000).slice(-300);
for(const [i,end] of gpRailEnds.entries()){
  const railX=i?5.7:-5.7;
  for(const p of bend){
    assert(Math.hypot(p.x-railX,Math.max(0,p.z-end))>9,'Entry rail inside racing corridor');
  }
}
assert(!returningToIsland(-2,gate+.1,-1,gate-.1),'Lateral crossing left the circuit');
assert(returningToIsland(0,gate+.1,0,gate-.1),'Exit back to island blocked');
for(const x of [-4.69,0,4.69]){
  Object.assign(state,{x,z:gate,angle:0,velocity:25});
  course.join();
  for(let i=0;i<150;i++)advance(1/120);
  assert.equal(state.velocity,25,'Entry hit a wall');
  assert(state.z>gate+30,'Entry stalled before the grid');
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
}
course.clock(performance.now());
assert.match(labels.lapInfo.textContent,/VÒNG 2/);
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

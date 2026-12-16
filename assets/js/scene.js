const idleRPM=1080, redlineRPM=8950;
const state={x:0,z:-8,angle:0,velocity:0,steer:0,turnIn:0,brakePressure:0,rpm:idleRPM,gear:1,shift:0,load:0,throttle:0,brake:false};
// Keep the back straight high enough above the island approach for the chase camera.
const gpGate=260,gpGrid=gpGate+240;
const islandOutline=[
 [-20,-12],[-12,-12.6],[-5,-14],[3,-14],[7,-11],[12,-10],[20,-9],[31,-7],[42,-4],[50,2],
 [58,11],[63,23],[62,38],[57,49],[60,65],[57,84],[56,96],[44,101],[23,110],[10,115],[7,132],[6,gpGate+5],[-6,gpGate+5],
 [-7,132],[-11,115],[-24,108],[-42,100],[-49,87],[-50,72],[-46,58],[-39,46],
 [-29,35],[-24,23],[-24,15],[-27,9],[-32,4],[-33,-3],[-29,-9]
];
const westJunction=[-18.5,4.5];
const islandRoads=[
 [[0,-11],[0,-7],[.6,-3],[.3,0],[-2.6,3.1],[-7,3.65],[-13,3.8],westJunction],
 [[.35,-.3],[1.3,3],[1.3,6.6],[1.9,10],[4.3,12],[7.3,12.1]],
 [[.5,-3.2],[3.8,-4.2],[7.9,-4.5],[10.1,-3.3],[12.2,-2]]
];
const coastalRoad=[
 [12.2,-2],[17,-2],[22,.5],[25,5],[26,16],[27,29],[26,37],[22,44],[15,48],
 [5,49],[-4,47],[-11,43],[-15,36],[-16,26],[-16.5,18],[-18,11],westJunction
];
const workshopRoad=[[7.3,12.1],[11,11.6],[16,12.3],[21,14],[26,16]];
const outerRoad=[
 [26,16],[34,13],[43,13],[50,15],[55,23],[54,34],[49,44],[50,57],[49,72],
 [43,85],[32,95],[20,104],[7,106],[0,106],[-8,105],[-23,99],[-34,89],[-40,76],
 [-38,63],[-31,53],[-23,45],[-15,36]
];
const ridgeRoad=[[5,49],[6,60],[2,70],[-6,81],[-8,91],[-4,99],[0,106]];
// Shared island road and the merge onto the start straight after turn 16.
const gpRailEnds=[gpGrid-316,gpGrid-316];
function returningToIsland(x,z,nextX,nextZ){
 const dz=nextZ-z;
 return z>=gpGate&&nextZ<gpGate&&Math.abs(nextX)<4.7&&-dz>Math.abs(nextX-x);
}
const headlandLink=[[0,106],[0,117],[0,134],[0,gpGate+3]];
const gpEntrance={title:'Triplet GP',detail:'Đường đua phía Bắc',
 description:'Đi thẳng theo đường ven biển để nhập đường đua. Đồng hồ chạy khi xe qua vạch ca rô.',
 x:0,z:gpGate,pad:[0,gpGate],arrival:[0,106,0],color:'#ff574b'};
// Approach the west coast around the outside of the TRIPLET lawn.
const tripletRoad=[[.25,-5.7],[-4,-5.9],[-9,-6.5],[-14,-6.35],[-17.8,-4.3],[-19,-.1],westJunction];
const roadWidths=[4.22,3.22,3.22,5.22,4.27,6.35,4.6,4.7,8.8,6.4];
islandRoads.push(coastalRoad,workshopRoad,outerRoad,ridgeRoad,[[49.5,67],[45,67],[41,68]],headlandLink,tripletRoad);

function createRoadCurves(T){
 return islandRoads.map(points=>new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,-z))));
}
const islandBounds={
 minX:Math.min(...islandOutline.map(([x])=>x)),maxX:Math.max(...islandOutline.map(([x])=>x)),
 minZ:Math.min(...islandOutline.map(([,z])=>z)),maxZ:Math.max(...islandOutline.map(([,z])=>z))
};
const landmarks=[
 {title:'Nhà Hồng',detail:'Bãi Dừa',description:'Căn nhà mái đỏ nhìn ra bãi dừa trên cung đường ven biển.',x:48,z:23,pad:[48,17.85],arrival:[48,13.9,.05],color:'#ff7f99'},
 {title:'Sân drift',detail:'Bãi tập lái',description:'Tập ôm cua hoặc nối hai vòng drift trên sân hình số tám.',x:36,z:69,pad:[43,71.65],arrival:[49.4,67,-Math.PI/2],color:'#ff8863'},
 {title:'Vườn hoa',detail:'Đường giữa đảo',description:'Một khoảng đồng hoa nằm giữa đường đồi và rừng cây tán hồng.',x:6,z:84,pad:[1.2,76.9],arrival:[-7.6,86,Math.PI/2],color:'#ccafff'},
 {title:'Cối xay gió',detail:'Vịnh phía tây',description:'Từ cối xay gió, đi theo đường ven vịnh để tới cung cua phía bắc.',x:-27,z:69,pad:[-30.6,66.7],arrival:[-39.7,72,Math.PI/2],color:'#81dfcf'},
 {title:'Mũi Hải Phong',detail:'Vòng đua phía bắc',description:'Sân ngắm biển nằm cạnh đoạn đường dài trên mũi phía bắc.',x:44,z:92,pad:[41.4,92.1],arrival:[37,91,-.85],color:'#ffce58'},
 {title:'Cua Chữ S',detail:'Cung kỹ thuật phía tây',description:'Hai góc cua ngược chiều nối đường phía bắc với vịnh phía tây.',x:-34,z:96,pad:[-31.5,96.3],arrival:[-28,94,-2],color:'#ff715d'},
 gpEntrance
];
const topSpeed=40,trackTopSpeed=318/3.6;
const stops=[
 {x:-7,z:3.65,title:'Giới thiệu',color:'#ffce58',arrival:[-4.4,3.55,-Math.PI/2]},
 {x:4,z:12,title:'Dự án',color:'#ff8a64',arrival:[2.64,10.97,.89]},
 {x:12,z:-2,title:'Kết nối',color:'#92def4',arrival:[11.7,-2.23,1.24]}
];
const rand=n=>{const a=Math.sin(n*127.1+311.7)*43758.5453;return a-Math.floor(a)};
const pond={x:-26,z:-3.8,rx:3.35,rz:2.05};
const cottageSite={x:-7,z:10.2};
const buildingBounds=[
 [cottageSite.x,cottageSite.z,3.55,2.55,4.7],[5,16,3.55,2.55,5.7],[13,1.5,2.02,2.05,7.5],
 [48,23,3.7,2.85,5.4],[-27,69,2.4,2.4,8.1]
];
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');

function insideShore(x,z,margin=0){
 if(z>114&&Math.abs(x)>5.7-margin)return false;
 let within=false;
 for(let i=0,j=islandOutline.length-1;i<islandOutline.length;j=i++){
   const [a,b]=islandOutline[i],[c,d]=islandOutline[j];
   if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)within=!within;
   if(margin){
     const dx=c-a,dz=d-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
     if((x-a-t*dx)**2+(z-b-t*dz)**2<margin*margin)return false;
   }
 }
 return within;
}

// Arcade gearing: short island straights and longer, uninterrupted GP pulls.
const gearRatios=[1030,505,310,228,187];
const trackGears=[515,305,210,157,123,99,86];
// The lower edge of the chase camera must stay above the local road plane.
// Leave room for kerbs and changes in grade as the field of view widens.
function chaseNearPlane(height,reach,fov){
 const drop=height-.65;
 const depth=Math.hypot(reach,drop);
 const downward=(drop+reach*Math.tan(fov*Math.PI/360))/depth;
 return Math.min(3.6,(height-.5)/downward);
}
function steeringRate(velocity,steer,onTrack){
 const speed=Math.abs(velocity);
 if(!onTrack)return steer*2.35*Math.tanh(velocity*.75)/(1+Math.max(0,speed-8)*.051);
 // Preserve lock through hairpins, but reduce yaw for corrections on fast straights.
 const response=1+.014*Math.max(0,speed-8)+.00048*Math.max(0,speed-35)**2;
 return steer*2.35*Math.tanh(velocity/10.5)/response;
}
function updateSteering(dt,turn,onTrack){
 const speed=Math.abs(state.velocity);
 const previous=Math.abs(state.steer);
 state.turnIn=0;
 if(!onTrack){
   // Start gently near centre, then build lock for sustained turns.
   const response=turn===0?15:turn*state.steer<0?13:
     6.5-Math.min(2,speed*.06)+5*Math.abs(state.steer);
   state.steer+=(turn-state.steer)*(1-Math.exp(-dt*response));
   return;
 }
 // Unwind first on direction changes, using the remaining time for opposite lock.
 if(turn*state.steer<0){
   const unwind=Math.min(dt,Math.abs(state.steer)/18);
   state.steer-=Math.sign(state.steer)*18*unwind;
   dt-=unwind;
 }
 const centering=Math.abs(turn)<Math.abs(state.steer);
 const lockTime=.14+.19*Math.min(1,speed/trackTopSpeed);
 // Soften quick taps without reducing full lock or delaying a chicane reversal.
 const ramp=.78+.58*Math.min(1,Math.abs(state.steer)*1.5);
 const change=dt*(centering?14:ramp/lockTime);
 state.steer+=Math.max(-change,Math.min(change,turn-state.steer));
 // Only entering a turn scrubs speed. Holding the same angle adds no new input.
 state.turnIn=Math.max(0,Math.min(.4,Math.abs(state.steer))-previous);
}
function frontWheelAngle(steer,speed){
 return steer*.49/(1+Math.abs(speed)*.047);
}
function drivePedals(auto,up,down,touch,braking){
 if(auto){
   // Opposing drive input brakes first, then engages the requested direction.
   return {gas:down?0:1,reverse:Number(down),brake:false,auto:true};
 }
 const gas=Math.max(Number(up),touch),reverse=Math.max(Number(down),-touch);
 return {gas,reverse,brake:braking&&!gas&&!reverse};
}
function updatePowertrain(dt,throttle,reverse,braking=false,auto=false,pedal=1){
 const ratios=race?trackGears:gearRatios;
 if(throttle&&reverse)throttle=reverse=false;
 const speed=Math.abs(state.velocity);
 const cornering=auto&&throttle&&state.velocity>0;
 const turnLoad=cornering?Math.min(1,Math.max(0,(speed-8)/20)):0;
 const scrub=pedal>0?turnLoad*state.turnIn*5.3:0;
 state.turnIn=0;
 throttle*=Math.max(0,pedal)*(1-.24*turnLoad*Math.abs(state.steer));
 state.brake=!!(braking||(throttle&&state.velocity<-.4)||(reverse&&state.velocity>.4)||pedal<0);
 state.brakePressure=state.brake?(pedal<0?-pedal:1):0;
 const pulling=(throttle||reverse)&&!state.brake;
 state.throttle=pulling?Math.max(throttle,reverse):0;
 const forward=state.velocity>=0&&(throttle||!reverse);
 state.shift=Math.max(0,state.shift-dt);
 const ratio=ratios[state.gear-1];
 const coupledRPM=idleRPM+speed*ratio;
 if(!forward){state.gear=1;state.shift=0}
 else if(!state.shift){
   if(state.gear<ratios.length&&(pulling?state.rpm>8500:coupledRPM>8260)){
     state.gear++;state.shift=.095;
   }else if(state.gear>1&&idleRPM+speed*ratios[state.gear-2]<(pulling?7950:5900)){
     state.gear--;state.shift=.1;
   }
 }
 const underLoad=pulling&&state.shift===0;
 const targetRPM=Math.min(redlineRPM,idleRPM+speed*(forward?ratios[state.gear-1]:1020)
   +(underLoad?2250*Math.exp(-speed*.32):0));
 state.rpm+=(targetRPM-state.rpm)*(1-Math.exp(-dt*(state.shift?28:underLoad?17:9)));
 state.load+=((underLoad?state.throttle:0)-state.load)*(1-Math.exp(-dt*(state.shift?28:15)));
 const limit=race?trackTopSpeed:topSpeed;
 const fraction=speed/limit;
 // Keep some torque through shifts.
 const power=(race?20:12.5)*(1-.44*fraction*fraction)*(state.shift>0 ? .62 : 1);
 const drive=state.brake?-Math.sign(state.velocity)*(race?45:24)*state.brakePressure:power*throttle-8.4*reverse;
 const cornerDrag=Math.max(0,speed-(race?19:10))*state.steer**2*(race ? .35 : .88);
 const drag=(pulling ? .6 : 2.3)+fraction*(race?3:2)+fraction*fraction*2.5+cornerDrag;
 const next=state.velocity+drive*dt-scrub;
 state.velocity=state.brake&&Math.sign(next)!==Math.sign(state.velocity)?0:
   Math.min(limit,Math.max(-6,Math.sign(next)*Math.max(0,Math.abs(next)-drag*dt)));
}

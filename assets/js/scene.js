const garageCars={
 gt3:{brand:'PORSCHE 911',name:'GT3 Widebody',tag:'62A - 999.99'},
 rb22:{brand:'ORACLE RED BULL RACING',name:'Red Bull RB22',tag:'2026 · V6 TURBO HYBRID · #3',formula:true,
       model:'0a3d24a58e0549d591a5a48c22eec383',handling:'Xoay xe nhanh ở cua chậm. Cần nhẹ tay hơn khi đổi hướng ở tốc độ cao.'},
 w17:{brand:'MERCEDES-AMG PETRONAS',name:'F1 W17',tag:'2026 · V6 TURBO HYBRID',formula:true,
      model:'b806f1e70aa343219e7158169549b97b',handling:'Ổn định ở cua nhanh và duy trì lực đẩy tốt trên đường thẳng dài.'},
 sf26:{brand:'SCUDERIA FERRARI HP',name:'Ferrari SF-26',tag:'2026 · V6 TURBO HYBRID',formula:true,
       model:'e5ca6cecdc42449283f4bed27360f2a7',handling:'Xuất phát mạnh và bám tốt khi ra cua. Tốc độ cuối đường thẳng thấp hơn.'},
 amg:{brand:'MERCEDES-AMG',name:'GT3 Evo',tag:'2020 · V8 6.3'}
};
function isFormulaCar(id){return garageCars[id]?.formula===true}
// Dry-circuit tuning. Mass in kg, engine power in kW, forces in N.
// Aero terms multiply speed squared (m/s). Island gearing and speeds stay separate.
const trackCars={
 gt3:{mass:1450,kw:375,launch:8.65,drag:.405,brakes:17100,aeroBrake:1.05,
      shiftRPM:8900,redline:9000,clutchRPM:4800,efficiency:.91,inertia:.245,
      torque:[[0,260],[3000,350],[4800,425],[6100,470],[7200,454],[8400,426],[9000,382]],
      turn:1,downforce:.00145,transfer:.49,lift:.105,rotation:.21,traction:1.06},
 amg:{mass:1406,kw:373,launch:9.95,drag:.56,brakes:18559,aeroBrake:1.34,
      shiftRPM:7100,redline:7600,clutchRPM:4000,efficiency:.93,inertia:.15,
      torque:[[0,315],[2500,465],[4000,550],[5000,589],[6000,565],[6800,524],[7100,495],[7600,435]],
      turn:.94,downforce:.00155,transfer:.41,lift:.028,rotation:.155,traction:.98},
 // F1 profiles reflect reported driving tendencies. Coefficients, power and
 // gearing are game estimates on a common nominal race mass.
 rb22:{mass:800,kw:400,launch:10.7,brakes:16800,aeroBrake:2.69,
       topKmh:358,dragFactor:1.01,straightKW:194,cornerKW:127,
       turn:1.023,downforce:.00265,transfer:.36,lift:0,rotation:.285,traction:1.006},
 w17:{mass:800,kw:405,launch:10.52,brakes:16960,aeroBrake:2.77,
      topKmh:363,dragFactor:.95,straightKW:210,cornerKW:118,
      turn:.988,downforce:.00316,transfer:.32,lift:0,rotation:.238,traction:1},
 sf26:{mass:800,kw:398,launch:11.35,brakes:16920,aeroBrake:2.72,
       topKmh:351,dragFactor:1.075,straightKW:181,cornerKW:130,
       turn:1.009,downforce:.00283,transfer:.335,lift:0,rotation:.263,traction:1.021}
};

const setupRanges={
 front:[0,50,25],rear:[0,50,25],finalDrive:[94,106,100],diff:[30,90,60],
 springs:[1,11,6],balance:[1,11,6],pressure:[80,100,95],bias:[50,64,57]
};
function normalizeSetup(input){
 const values={};
 for(const [key,[min,max,normal]] of Object.entries(setupRanges)){
   const value=input?.[key];
   values[key]=Number.isInteger(value)?Math.min(max,Math.max(min,value)):normal;
 }
 return values;
}
// Compile once per change. Normal leaves the original dry-circuit coefficients intact.
function buildTrackCar(id,values){
 const base=trackCars[id],formula=isFormulaCar(id);
 const tune=normalizeSetup(values);
 const front=(tune.front-25)/25,rear=(tune.rear-25)/25,aero=(front+rear)/2;
 const diff=(tune.diff-60)/30,stiff=(tune.springs-6)/5,roll=(tune.balance-6)/5;
 const bias=(tune.bias-57)/7,pressure=tune.pressure/95,ratio=tune.finalDrive/100;
 const dragScale=(base.dragFactor??1)*(1+.083*aero+.06*(ratio-1)*10);
 const brakeScale=pressure*(1-.05*bias*bias);
 const top=formula?base.topKmh/3.6:id==='amg'?290/3.6:trackTopSpeed;
 const gears=formula?trackGears.map((gear,i)=>i<5?gear:gear*formulaTopSpeed/top):id==='amg'?amgTrackGears:gt3TrackGears;
 return {...base,tune,dragScale,bias,pressure,
   gears:gears.map(r=>r*ratio),limit:top*(1-.027*aero)/Math.sqrt(ratio),
   launch:base.launch*ratio*(1+.035*diff),
   traction:base.traction*(1-.045*stiff+.035*diff),
   turn:base.turn*(1+.034*stiff+.044*roll-.022*diff),
   downforce:base.downforce*(1+.48*front+.22*rear),
   transfer:base.transfer*(1+.14*stiff),
   rotation:base.rotation*(1-.23*rear+.16*roll+.12*diff),
   brakes:base.brakes*brakeScale,aeroBrake:base.aeroBrake*brakeScale*(1+.24*aero)
 };
}
const tunedCars={};
function trackCar(){return tunedCars[state.vehicle]||tunedCars.gt3}
const drivingAids={abs:true,tc:true};
const idleRPM=1080, redlineRPM=8950;
// Wheel order is front left, front right, rear left, rear right.
const tyres=Array.from({length:4},()=>({load:1,slip:0}));
const state={x:0,z:-8,angle:0,velocity:0,steer:0,yawRate:0,brakePressure:0,rpm:idleRPM,gear:1,shift:0,load:0,throttle:0,brake:false,ers:1,push:false,lowDrag:false};
function resetHandling(){
 state.acceleration=state.slipAngle=state.yawRate=state.lockup=state.wheelspin=0;
 for(const tyre of tyres){tyre.load=1;tyre.slip=0}
}
resetHandling();
const gpGate=145;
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
// The island road ends at the entrance to Triplet GP.
const gpLanterns=[];
for(let z=121,i=0;z<gpGate;z+=12,i++)gpLanterns.push([i%2?5.34:-5.34,z]);
const headlandLink=[[0,106],[0,117],[0,134],[0,gpGate+2]];
const gpEntrance={title:'Triplet GP',detail:'Đường đua phía Bắc',
 description:'Lái qua cổng phía Bắc để mở danh sách trường đua.',
 x:0,z:gpGate,pad:[0,gpGate],arrival:[0,gpGate-4,0],color:'#ff574b'};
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
const garageSite={title:'Garage',detail:'Chọn xe',x:16,z:20,pad:[16,13],arrival:[16,12.35,1.32],color:'#54e5c1'};
const landmarks=[
 {title:'Nhà Hồng',detail:'Bãi Dừa',description:'Căn nhà mái đỏ nhìn ra bãi dừa trên cung đường ven biển.',x:48,z:23,pad:[48,17.85],arrival:[48,13.9,.05],color:'#ff7f99'},
 {title:'Sân drift',detail:'Bãi tập lái',description:'Tập ôm cua hoặc nối hai vòng drift trên sân hình số tám.',x:36,z:69,pad:[43,71.65],arrival:[49.4,67,-Math.PI/2],color:'#ff8863'},
 {title:'Vườn hoa',detail:'Đường giữa đảo',description:'Một khoảng đồng hoa nằm giữa đường đồi và rừng cây tán hồng.',x:6,z:84,pad:[1.2,76.9],arrival:[-7.6,86,Math.PI/2],color:'#ccafff'},
 {title:'Cối xay gió',detail:'Vịnh phía tây',description:'Từ cối xay gió, đi theo đường ven vịnh để tới cung cua phía bắc.',x:-27,z:69,pad:[-30.6,66.7],arrival:[-39.7,72,Math.PI/2],color:'#81dfcf'},
 {title:'Mũi Hải Phong',detail:'Vòng đua phía bắc',description:'Sân ngắm biển nằm cạnh đoạn đường dài trên mũi phía bắc.',x:44,z:92,pad:[41.4,92.1],arrival:[37,91,-.85],color:'#ffce58'},
 {title:'Cua Chữ S',detail:'Cung kỹ thuật phía tây',description:'Hai góc cua ngược chiều nối đường phía bắc với vịnh phía tây.',x:-34,z:96,pad:[-31.5,96.3],arrival:[-28,94,-2],color:'#ff715d'},
 garageSite,gpEntrance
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
 [garageSite.x,garageSite.z,6.56,3.06,4.6],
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
const amgGears=[105,146,182,222,266,318].map(v=>(7800-idleRPM)*3.6/v);
const gearRatios=[1030,505,310,228,187];
// RPM per m/s. Scale 992 PDK ratios to 8400 rpm at 318 km/h in seventh.
const gt3TrackGears=[3.75,2.38,1.72,1.34,1.11,.96,.84].map(r=>r/.84*8400/trackTopSpeed);
// Estimated racing gear spacing, with iRacing's recommended AMG shift point.
const amgTrackGears=[91,130,165,201,243,290].map(v=>trackCars.amg.shiftRPM*3.6/v);
// Interpolate engine torque (Nm). Intermediate points are estimates, not dyno data.
function gtDrive(car,rpm,ratio){
 const curve=car.torque;
 let i=1;
 while(i<curve.length-1&&rpm>curve[i][0])i++;
 const [lo,a]=curve[i-1],[hi,b]=curve[i];
 const torque=Math.min(a+(b-a)*(rpm-lo)/(hi-lo),car.kw*30000/(Math.PI*rpm));
 // Reflect estimated driveline inertia (kg m²) through the current gear.
 const radiansPerMetre=ratio*Math.PI/30;
 return torque*radiansPerMetre*car.efficiency/(car.mass+car.inertia*radiansPerMetre**2);
}
const formulaTopSpeed=358/3.6;
const formulaShiftRPM=12200,formulaRedline=13000;
function shiftLEDCount(rpm,target,count){
 const threshold=target*.65;
 return Math.round(count*Math.max(0,Math.min(1,(rpm-threshold)/(target-threshold))));
}
const trackGears=[108,153,192,226,258,288,318,358].map(kmh=>(formulaShiftRPM-idleRPM)*3.6/kmh);
for(const id of Object.keys(trackCars))tunedCars[id]=buildTrackCar(id);
const ersCapacityKJ=4000,lapRecoveryKJ=8500;
function resetHybrid(){
 Object.assign(state,{ers:1,recoveredKJ:0,push:false,lowDrag:false,boostReady:false,motorKW:0});
}
resetHybrid();

function trackBrakeRate(speed,car=trackCar()){
 return (car.brakes+car.aeroBrake*speed*speed)/car.mass;
}
function trackBraking(speed){
 // Pressure beyond the combined grip limit locks the front wheels without ABS.
 const lateral=Math.min(1,Math.abs(state.yawRate)*speed/tyreCapacity(speed,true));
 const grip=Math.sqrt(1-.46*lateral*lateral);
 const excess=Math.max(0,state.brakePressure*1.14*trackCar().pressure-grip);
 state.lockup=drivingAids.abs?0:Math.min(1,excess*4)*Math.min(1,speed/6);
 return trackBrakeRate(speed)*Math.min(state.brakePressure,grip)*(1-.26*state.lockup);
}
function trackDriveLimit(speed,gas,traction,requestedAcceleration){
 // Reserve rear grip for cornering. TC trims torque at the slip threshold.
 const available=traction*driveGrip(speed);
 const demand=gas*Math.min(1,requestedAcceleration/traction);
 const excess=Math.max(0,demand-available/traction);
 state.wheelspin=drivingAids.tc?0:Math.min(1,excess*2.5);
 return available*(1-.32*state.wheelspin);
}
// Dry solo lap. Approximate the high-power zones with the circuit's straight detector.
function updateFormulaDrive(dt,throttle,reverse,straight,requestPush){
 const car=trackCar();
 const v=Math.abs(state.velocity),kmh=v*3.6;
 const gas=state.brake?0:throttle;
 state.lowDrag=!!(straight&&state.velocity>32&&gas>.9&&Math.abs(state.steer)<.1);
 const limitKW=Math.max(0,Math.min(straight?350:250,1800-5*kmh,6900-20*kmh));
 const autoKW=Math.max(0,(straight?car.straightKW:car.cornerKW)-Math.max(0,kmh-260)*2.5);
 const {mass,kw:engineKW,launch}=car;
 const electric=v>=50/3.6&&state.ers>0?Math.min(limitKW,autoKW+(requestPush?150:0)):0;
 const traction=trackDriveLimit(v,gas,(launch+.065*v)*car.traction,(engineKW+electric)*1000/(mass*Math.max(1,v)));
 const wheelDemand=traction*mass*v/1000;
 const available=dt>0&&state.velocity>=50/3.6&&gas>0?
   Math.min(limitKW,Math.max(0,wheelDemand-engineKW),state.ers*ersCapacityKJ/(dt*gas)):0;
 const normal=Math.min(available,autoKW);
 const motor=requestPush?Math.min(available,autoKW+150):normal;
 state.boostReady=available>normal;
 state.push=motor>normal;
 const regenKW=state.velocity>0&&!gas&&(state.brake||!reverse)?
   Math.min(350,v*(state.brake?18*state.brakePressure:1.5)):0;
 const recovered=Math.min(regenKW*dt,lapRecoveryKJ-state.recoveredKJ,(1-state.ers)*ersCapacityKJ);
 state.recoveredKJ+=recovered;
 state.motorKW=motor*gas-(dt>0?recovered/dt:0);
 state.ers=Math.max(0,Math.min(1,state.ers-state.motorKW*dt/ersCapacityKJ));

 const power=Math.min(traction,(engineKW+motor)*1000/(mass*Math.max(v,1)));
 const drive=state.brake?-Math.sign(state.velocity)*trackBraking(v):
   power*gas*(state.shift>0 ? .93 : 1)-8.4*reverse;
 const drag=.28+(state.lowDrag ? .00051 : .00072)*car.dragScale*v*v+
   (!gas&&!reverse&&!state.brake?1.9:0);
 const next=state.velocity+drive*dt;
 state.velocity=state.brake&&Math.sign(next)!==Math.sign(state.velocity)?0:
   Math.min(car.limit,Math.max(-6,Math.sign(next)*Math.max(0,Math.abs(next)-drag*dt)));
}
// The lower edge of the chase camera must stay above the local road plane.
// Leave room for kerbs and changes in grade as the field of view widens.
function chaseNearPlane(height,reach,fov){
 const drop=height-.65;
 const depth=Math.hypot(reach,drop);
 const downward=(drop+reach*Math.tan(fov*Math.PI/360))/depth;
 return Math.min(3.6,(height-.5)/downward);
}
function lateralGrip(speed){
 // Lateral acceleration in m/s², including speed-dependent downforce.
 return 19+.001*speed*speed;
}
function steeringLimit(speed,onTrack){
 const lock=onTrack?2.35*Math.tanh(speed/10.5)/(1+.014*Math.max(0,speed-8)):
   2.35*Math.tanh(speed*.75)/(1+Math.max(0,speed-8)*.051);
 return Math.min(lock,lateralGrip(speed)/Math.max(speed,.01));
}
function steeringRate(velocity,steer,onTrack,car=trackCar()){
 const speed=Math.abs(velocity);
 const rate=steeringLimit(speed,onTrack);
 // Allow tighter sustained turns without amplifying small corrections.
 const deep=Math.max(0,2*Math.abs(steer)-1);
 const blend=Math.max(0,Math.min(1,(200-speed*3.6)/70));
 // Build high-speed downforce only under sustained lock, keeping taps gentle.
 const downforce=onTrack ? car.downforce*speed*(1-blend) : 0;
 const extra=(.7*rate*blend+downforce)*deep**2*Math.max(0,Math.min(1,(speed-10)/10));
 return Math.sign(velocity)*(steer*rate+Math.sign(steer)*extra)*(onTrack?car.turn:1);
}
function tyreCapacity(speed,onTrack){
 if(!onTrack)return 18;
 return 21+(isFormulaCar(state.vehicle) ? .00375 : .003)*speed*speed;
}
// Normalized wheel loads and combined slip demand. The outside tyres take
// more load, but doubling normal force gives less than twice the grip.
function updateTyres(dt,onTrack,requested){
 const v=state.velocity;
 if(v<3){
   state.slipAngle=0;
   for(const tyre of tyres){tyre.load=1;tyre.slip=0}
   return requested;
 }
 const capacity=tyreCapacity(v,onTrack);
 // Match the extra low-speed lock in steeringRate; reserve less grip
 // for sustained high-speed turns near the aerodynamic limit.
 const blend=Math.max(0,Math.min(1,(200-v*3.6)/70));
 const lateral=Math.abs(requested)*v/(capacity*(.9+.67*blend));
 const formula=isFormulaCar(state.vehicle);
 const car=trackCar();
 const transfer=onTrack?car.transfer:formula ? .34 : .48;
 const roll=Math.max(-.6,Math.min(.6,state.yawRate*v/capacity*transfer));
 const pitch=Math.max(-.32,Math.min(.22,state.acceleration/capacity*transfer));
 const response=1-Math.exp(-dt/.075);
 const brake=state.brakePressure;
 const drive=state.throttle*Math.min(.82,32/v);
 for(let i=0;i<4;i++){
   const tyre=tyres[i],front=i<2;
   const side=i%2 ? -roll : roll;
   tyre.load+=((1+side)*(front?1-pitch:1+pitch)-tyre.load)*response;
   const bias=onTrack?car.bias*.12:0;
   const longitudinal=front ? brake*(.83+bias) : brake*(.58-bias)+drive*.8;
   const demand=Math.hypot(lateral*(1+side),longitudinal);
   tyre.slip=Math.max(0,demand/tyre.load**.88-1);
 }
 const front=(tyres[0].slip+tyres[1].slip)*.5;
 const rear=(tyres[2].slip+tyres[3].slip)*.5;
 // Excess front demand opens the line. Rear slip lets the nose rotate
 // ahead of the travel direction, with bounded sideslip for digital inputs.
 const turn=Math.min(1,lateral*2);
 const lift=onTrack&&!brake&&state.acceleration<0?car.lift*(1-state.throttle):0;
 const tail=Math.min(.65,Math.max(0,rear-front)+lift+state.wheelspin*.42)*turn;
 const slide=Math.sign(requested)*tail*(onTrack?car.rotation:.26);
 state.slipAngle+=(slide-state.slipAngle)*(1-Math.exp(-dt/(slide*state.slipAngle<0 ? .045 : .12)));
 return requested*(1-Math.min(.3,front*.42)+tail*.34);
}
function updateHeading(dt,onTrack){
 const speed=Math.abs(state.velocity);
 const grip=onTrack?(1-.14*state.brakePressure**2)*(1-.62*state.lockup):1;
 const target=updateTyres(dt,onTrack,steeringRate(state.velocity,state.steer,onTrack)*grip);
 const reversing=target*state.yawRate<0;
 // Settle GT3 yaw faster on release, without sharpening short steering taps.
 const unwinding=onTrack&&!isFormulaCar(state.vehicle)&&Math.abs(target)<Math.abs(state.yawRate)
   &&Math.abs(state.yawRate)>.4*steeringLimit(speed,true);
 const tau=(reversing ? .035 : unwinding ? .052 : .075)*Math.min(1,speed/35);
 state.yawRate+=(target-state.yawRate)*(tau?1-Math.exp(-dt/tau):1);
 state.angle+=state.yawRate*dt;
}
function updateSteering(dt,turn,onTrack){
 const speed=Math.abs(state.velocity);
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
 const returnRate=isFormulaCar(state.vehicle)?14:14+7*Math.min(1,Math.max(0,Math.abs(state.steer)-.35)*2);
 const change=dt*(centering?returnRate:ramp/lockTime);
 state.steer+=Math.max(-change,Math.min(change,turn-state.steer));
}
function frontWheelAngle(steer,speed){
 return steer*.49/(1+Math.abs(speed)*.047);
}
// Friction ellipse. Measure lateral acceleration from actual yaw, including
// the steering response delay. Reserve some drive at full keyboard lock.
function driveGrip(speed){
 if(speed<1||!state.yawRate)return 1;
 const lateral=speed*Math.abs(state.yawRate);
 const capacity=tyreCapacity(speed,!!race);
 const demand=Math.min(race ? .95 : .99,lateral/capacity);
 return Math.sqrt(1-demand*demand);
}
function drivePedals(auto,up,down,touch,braking){
 // Overlapping keyboard inputs must still brake when entering a corner.
 if(race&&!auto&&up&&down){
   return {gas:0,reverse:0,brake:true};
 }
 if(auto){
   // Opposing drive input brakes first, then engages the requested direction.
   return {gas:down?0:1,reverse:Number(down),brake:false};
 }
 const gas=Math.max(Number(up),touch),reverse=Math.max(Number(down),-touch);
 return {gas,reverse,brake:braking&&!gas&&!reverse};
}
function updatePowertrain(dt,throttle,reverse,braking=false,pedal=1,requestPush=false,straight=false){
 const before=state.velocity;
 applyDrive(dt,throttle,reverse,braking,pedal,requestPush,straight);
 state.acceleration=dt>0?(state.velocity-before)/dt:0;
}
function applyDrive(dt,throttle,reverse,braking,pedal,requestPush,straight){
 state.lockup=state.wheelspin=0;
 const formula=isFormulaCar(state.vehicle);
 const ratios=race?trackCar().gears:formula?trackGears:state.vehicle==='amg'?amgGears:gearRatios;
 if(throttle&&reverse)throttle=reverse=false;
 const speed=Math.abs(state.velocity);
 throttle*=Math.max(0,pedal);
 state.brake=!!(braking||(throttle&&state.velocity<-.4)||(reverse&&state.velocity>.4)||pedal<0);
 state.brakePressure=state.brake?(pedal<0?-pedal:1):0;
 const pulling=(throttle||reverse)&&!state.brake;
 state.throttle=pulling?Math.max(throttle,reverse):0;
 const forward=state.velocity>=0&&(throttle||!reverse);
 state.shift=Math.max(0,state.shift-dt);
 const ratio=ratios[state.gear-1];
 const gt=race&&!formula?trackCar():null;
 const upshift=gt?gt.shiftRPM:formula?formulaShiftRPM:state.vehicle==='amg'?7800:8500;
 const offset=gt?0:idleRPM;
 const coupledRPM=offset+speed*ratio;
 if(!forward){state.gear=1;state.shift=0}
 else if(!state.shift){
   if(state.gear<ratios.length&&(pulling?(gt?coupledRPM:state.rpm)>upshift:coupledRPM>upshift-240)){
     state.gear++;state.shift=race ? .045 : .095;
   }else if(state.gear>1&&offset+speed*ratios[state.gear-2]<(pulling?upshift-550:upshift-2600)){
     state.gear--;state.shift=race ? .055 : .1;
   }
 }
 const underLoad=pulling&&state.shift===0;
 const targetRPM=gt&&forward?Math.min(gt.redline,Math.max(speed*ratios[state.gear-1],
   idleRPM+(state.gear===1?state.throttle*(gt.clutchRPM-idleRPM):0))):
   Math.min(formula?formulaRedline:state.vehicle==='amg'?8100:redlineRPM,idleRPM+speed*(forward?ratios[state.gear-1]:1020)
   +(underLoad?2250*Math.exp(-speed*.32):0));
 state.rpm+=(targetRPM-state.rpm)*(1-Math.exp(-dt*(state.shift?28:underLoad?17:9)));
 state.load+=((underLoad?state.throttle:0)-state.load)*(1-Math.exp(-dt*(state.shift?28:15)));
 if(formula&&race)return updateFormulaDrive(dt,throttle,reverse,straight,requestPush);
 const limit=race?trackCar().limit:topSpeed;
 const fraction=speed/limit;
 state.push=state.lowDrag=false;
 const car=trackCar();
 const traction=race?car.launch+.03*speed:12.5;
 const power=race?Math.min(traction,gtDrive(car,targetRPM,ratios[state.gear-1])):
   12.5*(1-.44*fraction*fraction);
 const grip=race?trackDriveLimit(speed,throttle,traction*car.traction,power):traction*driveGrip(speed);
 const drive=state.brake?-Math.sign(state.velocity)*(race?trackBraking(speed):24*state.brakePressure):
   Math.min(grip,power*throttle)*(state.shift>0 ? (race ? .84 : .62) : 1)-8.4*reverse;
 const cornerLoad=Math.min(1,speed*Math.abs(state.yawRate)/tyreCapacity(speed,true));
 const drag=race ? .26+car.drag*car.dragScale*speed*speed/car.mass+1.55*fraction**2*cornerLoad**2+
   (!pulling&&!state.brake?1.6:0) : (pulling ? .6 : 2.3)+fraction*2+fraction**2*2.5;
 const next=state.velocity+drive*dt;
 const ceiling=race?Math.max(limit,speed-dt*3):limit;
 state.velocity=state.brake&&Math.sign(next)!==Math.sign(state.velocity)?0:
   Math.min(ceiling,Math.max(-6,Math.sign(next)*Math.max(0,Math.abs(next)-drag*dt)));
}

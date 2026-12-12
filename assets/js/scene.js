const idleRPM=1080, redlineRPM=8950;
const state={x:0,z:-8,angle:0,velocity:0,steer:0,rpm:idleRPM,gear:1,shift:0,load:0,brake:false};
const islandOutline=[
 [-11,-11],[-5,-14],[3,-14],[7,-11],[12,-10],[20,-9],[31,-7],[42,-4],[50,2],
 [58,11],[63,23],[62,38],[57,49],[60,65],[56,85],[46,101],[30,113],
 [13,119],[-6,119],[-23,113],[-38,103],[-48,87],[-50,72],[-46,58],[-39,46],
 [-29,35],[-24,23],
 [-18,14],[-15,6],[-13,0],[-14,-5]
];
const islandRoads=[
 [[0,-11],[0,-7],[.6,-3],[.3,0],[-2,2.6],[-6.8,3.1]],
 [[.35,-.3],[1.3,3],[1.3,6.6],[1.9,10],[4.3,12],[7.3,12.1]],
 [[.5,-3.2],[3.8,-4.2],[7.9,-4.5],[10.1,-3.3],[12.2,-2]]
];
const coastalRoad=[
 [12.2,-2],[17,-2],[22,.5],[25,5],[26,16],[27,29],[26,37],[22,44],[15,48],
 [5,49],[-4,47],[-11,43],[-15,36],[-16,26],[-14,18],[-12,12],[-11,7],[-9.5,4],[-6.8,3.1]
];
const workshopRoad=[[7.3,12.1],[11,11.6],[16,12.3],[21,14],[26,16]];
const outerRoad=[
 [26,16],[34,13],[43,13],[50,15],[55,23],[54,34],[49,44],[50,57],[49,72],
 [43,85],[32,95],[20,104],[7,108],[-8,106],[-23,99],[-34,89],[-40,76],
 [-38,63],[-31,53],[-23,45],[-15,36]
];
const ridgeRoad=[[5,49],[6,60],[2,70],[-6,81],[-8,91],[-2,101],[7,108]];
const roadWidths=[3.22,3.22,3.22,5.22,4.27,6.35,4.6,4.7];
islandRoads.push(coastalRoad,workshopRoad,outerRoad,ridgeRoad,[[49.5,67],[45,67],[41,68]]);
const landmarks=[
 {title:'Nhà Hồng',detail:'Bãi Dừa',x:48,z:23,arrival:[48,13.9,.05],color:'#d86474'},
 {title:'Sân drift',detail:'Bãi tập lái',x:36,z:69,arrival:[49.4,67,-Math.PI/2],color:'#cf5f42'},
 {title:'Vườn hoa',detail:'Đường giữa đảo',x:6,z:84,arrival:[-7.6,86,Math.PI/2],color:'#74649a'},
 {title:'Cối xay gió',detail:'Vịnh phía tây',x:-27,z:69,arrival:[-39.7,72,Math.PI/2],color:'#337f75'}
];
const topSpeed=28;
const stops=[
 {x:-7,z:3,title:'Giới thiệu',sign:'PROFILE'},
 {x:4,z:12,title:'Dự án',sign:'PROJECTS'},
 {x:12,z:-2,title:'Kết nối',sign:'CONNECT'}
];
const rand=n=>{const a=Math.sin(n*127.1+311.7)*43758.5453;return a-Math.floor(a)};
const pond={x:-7.8,z:-5.6,rx:3.35,rz:2.05};
const buildingBounds=[
 [-7,7,3.55,2.55,4.7],[5,16,3.55,2.55,5.7],[13,1.5,2.02,2.05,7.5],
 [48,23,3.7,2.85,5.4],[-27,69,2.4,2.4,8.1]
];
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');

function insideShore(x,z,margin=0){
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

const gearRatios=[1960,1140,690,442,290];
function updatePowertrain(dt,throttle,reverse){
 if(throttle&&reverse)throttle=reverse=false;
 const speed=Math.abs(state.velocity);
 state.brake=(throttle&&state.velocity<-.4)||(reverse&&state.velocity>.4);
 const pulling=(throttle||reverse)&&!state.brake;
 const forward=state.velocity>=0&&(throttle||!reverse);
 state.shift=Math.max(0,state.shift-dt);
 const ratio=gearRatios[state.gear-1];
 const coupledRPM=idleRPM+speed*ratio;
 if(!forward){state.gear=1;state.shift=0}
 else if(!state.shift){
   if(state.gear<gearRatios.length&&(pulling?state.rpm>8500:coupledRPM>8260)){
     state.gear++;state.shift=.14;
   }else if(state.gear>1&&idleRPM+speed*gearRatios[state.gear-2]<(pulling?7950:5900)){
     state.gear--;state.shift=.1;
   }
 }
 const underLoad=pulling&&state.shift===0;
 const targetRPM=Math.min(redlineRPM,idleRPM+speed*(forward?gearRatios[state.gear-1]:1020)
   +(underLoad?2250*Math.exp(-speed*.32):0));
 state.rpm+=(targetRPM-state.rpm)*(1-Math.exp(-dt*(state.shift?28:underLoad?17:9)));
 state.load+=((underLoad?1:0)-state.load)*(1-Math.exp(-dt*(state.shift?28:15)));
 const power=(14/(1+(state.gear-1)*.19))*(.82+.18*state.rpm/redlineRPM);
 const drive=state.brake?-Math.sign(state.velocity)*19:underLoad?power*throttle-8.4*reverse:0;
 const drag=(pulling?.7:2.1)+speed*.075+speed*speed*.0038;
 const next=state.velocity+drive*dt;
 state.velocity=state.brake&&Math.sign(next)!==Math.sign(state.velocity)?0:
   Math.min(topSpeed,Math.max(-6,Math.sign(next)*Math.max(0,Math.abs(next)-drag*dt)));
}

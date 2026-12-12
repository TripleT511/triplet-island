// Contact destinations used by the island and the route map.
const islandAddress='https://tam.sikido.com/';
const contactPads=[
  {id:'website',name:'Website',mark:'WWW',color:'#247d78',x:5.4,z:-6.85,action:'Mở trang cá nhân',url:islandAddress,detail:'Trang cá nhân của Tran Thanh Tam.'},
  {id:'facebook',name:'Facebook',mark:'f',color:'#316bcc',x:8.2,z:-6.85,action:'Chia sẻ lên Facebook',url:'https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(islandAddress),detail:'Chia sẻ trang cá nhân của Tâm lên Facebook.'},
  {id:'linkedin',name:'LinkedIn',mark:'in',color:'#276482',x:11,z:-6.85,action:'Chia sẻ lên LinkedIn',url:'https://www.linkedin.com/sharing/share-offsite/?url='+encodeURIComponent(islandAddress),detail:'Chia sẻ trang cá nhân của Tâm lên LinkedIn.'}
];

const playProps=[
  ['cone',-1.14,-5.30],['cone',1.55,-4.70],['cone',-.87,-3.72],
  ['crate',.52,.65],['crate',-3.2,2.95],['crate',-3.95,3.55],['ball',-3.65,-8.8],
  ['cone',2.6,9.5],['ball',8.1,.65],
  ['cone',32.3,69],['cone',39.8,69],['cone',44.7,66.3],['cone',44.7,70.2],
  ['crate',26.4,65.8],['crate',26.6,66.8],['ball',46.2,17.2],['ball',3.5,77.8]
].map(([type,x,z])=>({type,x,z,homeX:x,homeZ:z,vx:0,vz:0,y:0,vy:0,yaw:0,tilt:0,spin:0,roll:0,cooldown:0,broken:false,respawnIn:0,radius:type==='crate'?.49:type==='ball'?.42:.31}));

const tripletSite={x:-6.55,z:-.95,angle:.43};
function touchesTriplet(x,z,margin=.48){
 const dx=x-tripletSite.x,dz=z-tripletSite.z,a=tripletSite.angle;
 return Math.abs(dx*Math.cos(a)+dz*Math.sin(a))<4.08+margin&&Math.abs(dz*Math.cos(a)-dx*Math.sin(a))<.51+margin;
}
const debris=[];
function burstCrate(crate,speed){
 crate.broken=true;crate.respawnIn=8;
 const count=reducedMotion.matches?10:32;
 for(let i=0;i<count;i++){
   const angle=i*2.39996+Math.random()*.5,power=1.3+Math.random()*Math.min(speed,7);
   const kind=i%5===0?'smoke':i%3===0?'spark':'wood';
   const life=kind==='smoke'?1.3:kind==='spark'?.45:1.8+Math.random()*.5;
   debris.push({kind,x:crate.x,y:.37+Math.random()*.40,z:crate.z,
     vx:Math.cos(angle)*power*.7,vy:2.2+Math.random()*4.1,vz:Math.sin(angle)*power*.7,
     life,maxLife:life,angle,spin:Math.random()*8-4,size:.09+Math.random()*.17});
 }
 debris.push({kind:'flare',x:crate.x,z:crate.z,y:.76,vx:0,vz:0,vy:.72,life:.34,maxLife:.34,spin:0,angle:0,size:reducedMotion.matches?.7:1.4});
 if(!reducedMotion.matches)debris.push({kind:'ring',x:crate.x,z:crate.z,y:.13,vx:0,vz:0,vy:0,life:.36,maxLife:.36,spin:0,angle:0,size:1});
 if(debris.length>128)debris.splice(0,debris.length-128);
}
function advanceDebris(dt){
 for(let i=debris.length-1;i>=0;i--){
   const d=debris[i];d.life-=dt;
   if(d.life<=0){debris.splice(i,1);continue}
   if(d.kind==='ring')continue;
   if(d.kind==='flare'){d.y+=d.vy*dt;continue}
   d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt;d.angle+=d.spin*dt;
   if(d.kind==='smoke'){d.vy*=Math.exp(-dt*2);d.vx*=Math.exp(-dt*2);d.vz*=Math.exp(-dt*2)}
   else{d.vy-=11*dt;if(d.y<.08){d.y=.08;d.vy=Math.abs(d.vy)*.25;d.vx*=.70;d.vz*=.70;d.spin*=.65}}
 }
}

function restoreProps(){
 debris.length=0;
 for(const p of playProps)Object.assign(p,{x:p.homeX,z:p.homeZ,y:0,vx:0,vz:0,vy:0,yaw:0,tilt:0,spin:0,roll:0,cooldown:0,broken:false,respawnIn:0});
}
function moveProps(dt,driven){
 let changed=debris.length>0;
 advanceDebris(dt);
 const sin=Math.sin(state.angle),cos=Math.cos(state.angle);
 for(const p of playProps){
   if(p.broken){
     p.respawnIn-=dt;
     if(p.respawnIn<=0&&Math.hypot(state.x-p.homeX,state.z-p.homeZ)>3){
       Object.assign(p,{x:p.homeX,z:p.homeZ,y:0,vx:0,vz:0,vy:0,yaw:0,tilt:0,spin:0,roll:0,cooldown:.4,broken:false});changed=true;
     }
     continue;
   }
   p.cooldown=Math.max(0,p.cooldown-dt);
   // The swept shape follows the front and rear of the car when reversing.
   const along=Math.max(-1.28,Math.min(1.28,(p.x-state.x)*sin+(p.z-state.z)*cos));
   const dx=p.x-state.x-along*sin,dz=p.z-state.z-along*cos,d=Math.hypot(dx,dz);
   const speed=Math.abs(state.velocity);
   if(driven&&speed>.65&&p.cooldown===0&&d<p.radius+.66){
     const impactSpeed=Math.hypot(state.velocity*sin-p.vx,state.velocity*cos-p.vz);
     if(p.type==='crate'&&impactSpeed>=4.6){
       burstCrate(p,impactSpeed);
       for(const other of playProps)if(other.type==='crate'&&!other.broken&&Math.hypot(other.x-p.x,other.z-p.z)<1.2)burstCrate(other,impactSpeed*.75);
       state.velocity*=.68;playImpact(impactSpeed,'burst');changed=true;continue;
     }
     const impulse=Math.max(1.55,speed)*(p.type==='crate'?.67:1.14);
     const dir=Math.sign(state.velocity);
     p.vx=(.66*sin*dir+.34*dx/(d||1))*impulse;
     p.vz=(.66*cos*dir+.34*dz/(d||1))*impulse;
     p.vy=p.type==='ball'?Math.min(6,2+speed*.43):p.type==='cone'?Math.min(2.4,speed*.24):.2;
     p.spin=(dx*cos-dz*sin<0?-1:1)*Math.min(9,impulse*1.6);
     p.cooldown=.38;state.velocity*=p.type==='crate'?.73:.94;
     playImpact(speed,p.type);
   }
   if(p.vx===0&&p.vz===0&&p.y===0&&p.vy===0&&p.spin===0)continue;
   changed=true;
   p.x+=p.vx*dt;p.z+=p.vz*dt;p.vy-=10*dt;p.y+=p.vy*dt;
   if(p.y<0){p.y=0;p.vy=p.type==='ball'&&p.vy<-.7?-p.vy*.51:0}
   const damping=Math.exp(-dt*(p.y>.02?.47:p.type==='ball'?1.25:4.4));
   p.vx*=damping;p.vz*=damping;p.spin*=Math.exp(-dt*3.4);
   p.yaw+=p.spin*dt;
   if(p.type==='ball')p.roll+=Math.hypot(p.vx,p.vz)*dt/p.radius;
   if(p.type==='cone')p.tilt=Math.min(1.32,p.tilt+Math.abs(p.spin)*dt*.7);
   if(Math.abs(p.vx)+Math.abs(p.vz)<.05){p.vx=0;p.vz=0}
   if(Math.abs(p.spin)<.02)p.spin=0;
   if(islandView&&!islandView.inside(p.x,p.z)){
     Object.assign(p,{x:p.homeX,z:p.homeZ,vx:0,vz:0,y:0,vy:0,spin:0,tilt:0});
   }
 }
 return changed;
}

let raceMap,miniRoads;

// The road network stays in world coordinates. Only the distant peninsula
// uses a compressed scale, anchored at the island gate.
function makeRaceMap(mapTrees){
 const w=920,h=540,dpr=window.devicePixelRatio>1?2:1.5;
 const point=([x,z])=>[115+3.58*z+1.14*x,319+3.56*x-1.13*z];
 const [gx,gy]=point([0,gpGate]);
 const northPoint=([x,z])=>[gx+.78*(z-gpGate)+.04*x,gy+.83*x];
 const markers=[...stops,...landmarks].map(place=>{const [x,y]=point([place.x,place.z]);return{x,y,place}});
 const roads=getRoadNetwork().routes.map(road=>road.map(({x,z})=>point([x,z])));
 const landscape=getGPLandscape(window.THREE);
 const track=landscape.rows.filter((_,i)=>i%2===0).map(p=>northPoint([p.x,p.z]));
 track.push(track[0]);
 const background=document.createElement('canvas');background.width=w*dpr;background.height=h*dpr;
 // Rasterize the dense, clipped terrain once, off the WebGL render queue.
 const g=background.getContext('2d',{alpha:false,willReadFrequently:true});g.scale(dpr,dpr);
 g.lineJoin=g.lineCap='round';
 let seed=219;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function oval(x,y,r,s,color,angle=0){
   g.fillStyle=color;g.beginPath();g.ellipse(x,y,r,s,angle,0,Math.PI*2);g.fill();
 }
 function rect(x,y,a,b,color){g.fillStyle=color;g.fillRect(x-a/2,y-b/2,a,b)}
 function stroke(width,color){g.strokeStyle=color;g.lineWidth=width;g.stroke()}
 function roundCoast(points){
   const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
   g.moveTo(...mid(points.at(-1),points[0]));
   points.forEach((p,i)=>g.quadraticCurveTo(...p,...mid(p,points[(i+1)%points.length])));
   g.closePath();
 }
 const sea=g.createLinearGradient(0,0,w,h);
 sea.addColorStop(0,'#162b43');sea.addColorStop(1,'#425774');
 rect(w/2,h/2,w,h,sea);
 for(let i=0;i<650;i++)oval(random()*w,random()*h,1+random()*5,.6,'#a9ddff18',-.2);
 g.beginPath();
 roundCoast(islandOutline.map(point));roundCoast(gpPeninsula.map(northPoint));
 for(const [x,y,r] of [[75,133,12],[59,153,5],[508,454,10],[533,448,4],[848,455,10]]){
   g.moveTo(x+r,y);g.ellipse(x,y,r,r*.75,0,0,Math.PI*2);g.closePath();
 }
 for(let i=17;i>=1;i--)stroke(17+i*2.3,'rgba(71,228,208,'+(.018+(17-i)*.011)+')');
 stroke(18,'#c99661');stroke(13,'#ffd38c');
 g.fillStyle='#eab77c';g.fill();
 g.save();g.clip();
 g.fillStyle='#899047';g.fill();stroke(16,'#edbb7e');
 for(let i=0;i<2000;i++)oval(random()*w,random()*h,4+random()*21,3+random()*10,i%2?'#faff8115':'#263b1a16',random()*3);
 for(let i=0;i<14000;i++)rect(random()*w,random()*h,.6+random()*1.4,1,i%2?'#ffffac38':'#14250935');
 const paths=[...roads,track];
 const widths=paths.map((_,i)=>i===roads.length?12:Math.min(23,roadWidths[i]*3.55));
 paths.forEach((line,i)=>{
   traceMapLine(g,line);stroke(widths[i]+12,'#dbab6d');stroke(widths[i]+7,'#f2ce91');
 });
 for(const {x,y} of markers)oval(x,y,21,17,'#e5b278',-.36);
 // Use the planted positions and tints, including trees moved off the roads.
 function crown(x,y,r,tint){
   oval(x+r*.52,y+r*.7,r*1.1,r*.85,'#392b235e',.45);
   oval(x,y,r,r,tint);oval(x,y,r,r,'#17241050');
   oval(x-r*.16,y-r*.2,r*.9,r*.8,tint,.3);
   oval(x-r*.28,y-r*.4,r*.55,r*.43,'#fffba440',-.4);
 }
 for(const tree of mapTrees){
   const [x,y]=point([tree.x,tree.z]),r=tree.size*5.2;
   if(tree.palm){
     for(let i=0;i<7;i++){
       const a=i*Math.PI*2/7;
       oval(x+Math.cos(a)*r*.7,y+Math.sin(a)*r*.7,r*.92,r*.32,i%2?tree.tint:'#307959',a);
     }
     crown(x,y,r*.45,'#bed761');
   }else{
     crown(x-r*.52,y+r*.25,r*.83,tree.tint);
     crown(x+r*.55,y,r*.88,tree.tint);
     crown(x,y-r*.56,r*.84,tree.tint);
   }
 }
 for(const tree of landscape.trees)crown(...northPoint([tree.x,tree.z]),2.4+tree.h*.09,tree.tint);
 g.restore();
 const [px,py]=point([pond.x,pond.z]);
 for(const [r,color] of [[17,'#efc388'],[14,'#67d9bd'],[10,'#358d98']])oval(px,py,r,r*.67,color,1.24);
 // Alternate kerb paint on bends only. Lay all asphalt last for open junctions.
 paths.forEach((line,i)=>{
   if(i!==roads.length&&!isRacingRoad(i))return;
   for(let k=1;k<line.length-2;k++){
     const a=line[k-1],b=line[k],c=line[k+2];
     const turn=Math.atan2(b[1]-a[1],b[0]-a[0])-Math.atan2(c[1]-b[1],c[0]-b[0]);
     if(Math.abs(Math.sin(turn))<.055)continue;
     traceMapLine(g,[b,line[k+1]]);g.lineCap='butt';
     stroke(widths[i]+8,Math.floor(k/(i===roads.length?4:2))%2?'#e53e2d':'#fff4db');
   }
   g.lineCap='round';
 });
 paths.forEach((line,i)=>{
   traceMapLine(g,line);
   stroke(widths[i],i===roads.length||isRacingRoad(i)?'#49413c':'#916f58');
 });
 function at(x,z,draw,angle=-.306){
   g.save();g.translate(...point([x,z]));g.rotate(angle);draw();g.restore();
 }
 function checks(x,z){
   at(x,z,()=>{for(let i=0;i<4;i++)for(let j=0;j<2;j++)rect(j*3-1.5,(i-1.5)*3,3,3,(i+j)%2?'#fffcea':'#292234')});
 }
 checks(0,-8);checks(0,114);
 at(6,84,()=>{
   for(let i=0;i<140;i++){
     const a=i*2.4,r=Math.sqrt(random())*24;
     oval(Math.cos(a)*r,Math.sin(a)*r*.82,1.9,1.9,['#ff855c','#fff6ca','#f376aa','#c79aed'][i%4]);
   }
 });
 at(36,69,()=>{
   oval(0,0,33,39,'#d99e63');
   for(const y of [-15,15]){
     oval(0,y,21,18,'#554b45');oval(0,y,11,9,'#b7be58');
     g.setLineDash([3,4]);stroke(2,'#fff4d1');g.setLineDash([]);
   }
 });
 for(const [x,z,rx,rz] of buildingBounds){
   at(x,z,()=>{
     const a=rz*7,b=rx*7;
     rect(3,4,a+4,b+3,'#49322e78');rect(0,0,a+3,b+3,'#fff2ca');
     rect(0,0,a,b,'#973d30');rect(-a/4,0,a/2,b,'#f47945');rect(0,0,2,b,'#ffb269');
     rect(2,-b*.26,4,4,'#6d453a');
   });
 }
 at(-27,69,()=>{
   for(let i=0;i<4;i++){rect(0,-12,4,18,'#fef7d6');rect(-2,-12,1,18,'#744c36');g.rotate(Math.PI/2)}
 },.5);
 at(12.2,1.5,()=>{
   for(const [r,c] of [[9,'#422e35'],[7,'#fff2cc'],[5,'#c84527'],[3,'#ffea8a']])oval(0,0,r,r,c);
 });
 at(-3,-12,()=>{for(let i=0;i<8;i++)rect(-i*3,0,2.6,9,'#a46c45')});
 at(-5.6,-16,()=>{oval(0,0,9,4,'#f15539');oval(0,0,6,2,'#fff6de')},-.6);
 for(let i=0;i<5;i++)rect(gx+26+i*9,gy+11,8,5,i%2?'#cd5944':'#fff2c8');
 for(let i=0;i<10;i++)rect(gx+26+i*4,gy-12,3,8,i%2?'#7c3832':'#ead5bb');
 for(let i=0;i<6;i++)for(let j=0;j<2;j++)rect(gx+23+j*2,gy-5+i*2,2,2,(i+j)%2?'#171620':'#fff8ef');
 g.save();g.translate(w-42,42);g.rotate(Math.atan2(-1.13,3.58)+Math.PI/2);
 traceMapLine(g,[[0,-17],[7,10],[0,6],[-7,10]]);g.closePath();g.fillStyle='#fff4d7';g.fill();g.restore();
 g.font='bold 13px Arial';g.textAlign='center';g.fillStyle='#fff6df';g.fillText('B',w-42,70);
 return {w,h,dpr,background,point,markers};
}

function isRacingRoad(index){return [coastalRoad,outerRoad,tripletRoad].includes(islandRoads[index])}

function traceMapLine(g,points){
 g.beginPath();g.moveTo(...points[0]);
 for(let i=1;i<points.length;i++)g.lineTo(...points[i]);
}

function paintMapGuidance(g,point,route){
 if(!route?.points.length)return;
 const points=route.points.map(point);
 g.save();g.lineJoin='round';g.lineCap='round';
 traceMapLine(g,points);g.lineWidth=8.5;g.strokeStyle='#142d58';g.stroke();
 g.lineWidth=5.1;g.strokeStyle='#54b5ff';g.stroke();
 g.setLineDash([3,5]);g.lineWidth=2;g.strokeStyle='#a7dcff';
 for(const segment of [[point(route.position),points[0]],[points.at(-1),point(route.destination)]]){
   traceMapLine(g,segment);g.stroke();
 }
 g.restore();
}

function prepareIslandMap(mapTrees){
 raceMap??=makeRaceMap(mapTrees);
}

function paintIslandMap(canvas,route=null,mapTrees=[]){
 prepareIslandMap(mapTrees);
 const {w,h,dpr,background,point,markers}=raceMap;
 if(canvas.width!==w*dpr||canvas.height!==h*dpr){canvas.width=w*dpr;canvas.height=h*dpr}
 if(background.parentNode!==canvas.parentNode){
   background.className='atlasTerrain';
   background.setAttribute('aria-hidden','true');
   canvas.before(background);
 }
 const g=canvas.getContext('2d');
 g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
 paintMapGuidance(g,point,route);
 const [x,y]=point([state.x,state.z]),[fx,fy]=point([state.x+Math.sin(state.angle),state.z+Math.cos(state.angle)]);
 g.save();g.translate(x,y);g.rotate(Math.atan2(fy-y,fx-x)+Math.PI/2);
 g.beginPath();g.moveTo(0,-11);g.lineTo(7,7);g.lineTo(0,4);g.lineTo(-7,7);g.closePath();
 g.lineWidth=2.5;g.strokeStyle='#fff6df';g.stroke();g.fillStyle='#ff424a';g.fill();g.restore();

 return markers.map(({x,y})=>({x:x/w,y:y/h}));
}

// The island and circuit share the camera, road strokes and car marker.
// Only the scale and the source of the highlighted route change.
function minimapProjection(heading,scale){
 const sin=Math.sin(heading),cos=Math.cos(heading);
 return (x,z,ahead)=>{
   const dx=x-state.x,dz=z-state.z,forward=dx*sin+dz*cos;
   const zoom=scale/(1+Math.max(0,ahead??forward)*scale*.0057);
   return [120+(dx*cos-dz*sin)*zoom,139-forward*zoom];
 };
}

function islandMapData(route){
 const point=minimapProjection(state.angle,7);
 if(!miniRoads){
   miniRoads=getRoadNetwork().routes.slice();
   miniRoads.push(gpCurve(window.THREE).getSpacedPoints(560).map(p=>({x:p.x,z:p.z})));
 }
 // Split at the edge of the visible neighbourhood to avoid false shortcuts.
 const roads=[];
 for(const road of miniRoads){
   let line=null;
   for(const {x,z} of road){
     if((x-state.x)**2+(z-state.z)**2>46**2){line=null;continue}
     if(!line){line=[];roads.push(line)}
     line.push(point(x,z));
   }
 }
 const active=[];
 if(route?.points.length){
   active.push(point(state.x,state.z));
   for(const [x,z] of route.points){
     active.push(point(x,z));
     if((x-state.x)**2+(z-state.z)**2>45**2)break;
   }
 }
 const destination=route?.destination;
 const target=destination&&Math.hypot(destination[0]-state.x,destination[1]-state.z)<42?point(...destination):null;
 if(target&&active.length===route.points.length+1)active.push(target);
 return {roads,active,target,car:[120,139,0]};
}

function paintMinimap(canvas,route){
 const w=240,h=180,dpr=2;
 if(canvas.width!==w*dpr||canvas.height!==h*dpr){canvas.width=w*dpr;canvas.height=h*dpr}
 const g=canvas.getContext('2d');
 g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
 const {roads,active,labels,flag,target,car}=race?race.mapData(minimapProjection):islandMapData(route);
 g.save();g.lineCap=g.lineJoin='round';
 g.beginPath();
 for(const line of roads){
   g.moveTo(...line[0]);
   for(let i=1;i<line.length;i++)g.lineTo(...line[i]);
 }
 for(const [width,color] of [[10,'#11131ac9'],[7.5,'#f6f6f6'],[5.5,'#23252d']]){
   g.lineWidth=width;g.strokeStyle=color;g.stroke();
 }
 if(active.length>1){
   traceMapLine(g,active);g.strokeStyle='#409cff';g.lineWidth=3.5;g.stroke();
 }
 if(flag)for(let i=0;i<8;i++){
   g.fillStyle=(i+(i>>2))%2?'#171722':'white';
   g.fillRect(flag[0]-8+i%4*4,flag[1]-4+(i>>2)*4,4,4);
 }
 if(target){
   const [x,y]=target;
   traceMapLine(g,[[x,y-7],[x+7,y],[x,y+7],[x-7,y]]);g.closePath();
   g.fillStyle='#409cff';g.fill();g.strokeStyle='#fff';g.lineWidth=2;g.stroke();
 }
 if(labels){
   g.strokeStyle='#11151c';g.fillStyle='#fff';g.lineWidth=3;
   g.font='bold 14px Arial';g.textAlign='center';
   for(const [x,y,text] of labels){g.strokeText(text,x,y);g.fillText(text,x,y)}
 }
 g.translate(car[0],car[1]);g.rotate(car[2]);
 traceMapLine(g,[[0,-11],[-8,8],[0,5],[8,8]]);g.closePath();
 g.fillStyle='#fff';g.fill();g.lineWidth=2;g.strokeStyle='#15171f';g.stroke();
 g.restore();
}

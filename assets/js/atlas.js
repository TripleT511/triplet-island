// The illustrated map uses the same coastline, roads and stop positions as the driving scene.
const mapBackgrounds=new Map();
function paintIslandMap(canvas,expanded=false,highlight=-1){
 const w=expanded?720:200,h=expanded?390:200,dpr=expanded?1.5:1;
 if(canvas.width!==w*dpr||canvas.height!==h*dpr){canvas.width=w*dpr;canvas.height=h*dpr}
 const output=canvas.getContext('2d');output.setTransform(dpr,0,0,dpr,0,0);
 const rotate=([x,z])=>[x*.78+z*.61,x*.34-z*.55];
 const outline=islandOutline.map(rotate),xs=outline.map(p=>p[0]),ys=outline.map(p=>p[1]);
 const cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;
 const k=expanded?Math.min((w-80)/(Math.max(...xs)-Math.min(...xs)),(h-55)/(Math.max(...ys)-Math.min(...ys))):
   w*.43/Math.max(...outline.map(([x,y])=>Math.hypot(x-cx,y-cy)));
 const point=coords=>{const [x,y]=rotate(coords);return [w/2+(x-cx)*k,h/2+(y-cy)*k]};
 let background=mapBackgrounds.get(expanded);
 if(!background){
 background=document.createElement('canvas');background.width=w*dpr;background.height=h*dpr;
 const g=background.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);
 const cart=(points,closed)=>{
   const p=points.map(point);g.beginPath();
   if(closed)g.moveTo((p[0][0]+p.at(-1)[0])/2,(p[0][1]+p.at(-1)[1])/2);else g.moveTo(...p[0]);
   for(let i=closed?0:1;i<(closed?p.length:p.length-1);i++){const a=p[i],b=p[(i+1)%p.length];g.quadraticCurveTo(...a,(a[0]+b[0])/2,(a[1]+b[1])/2)}
   if(closed)g.closePath();else g.lineTo(...p.at(-1))
 };
 g.fillStyle='#d3e6df';g.fillRect(0,0,w,h);
 for(let i=0;i<(expanded?150:40);i++){const x=rand(i)*w,y=rand(i+155)*h;
   g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+3,y+2,x+7,y);g.quadraticCurveTo(x+10,y+2,x+14,y);g.strokeStyle='#eef4e8';g.lineWidth=expanded?1.3:1;g.stroke()}
 cart(islandOutline,true);g.lineJoin='round';g.strokeStyle='#b4d6c8';g.lineWidth=expanded?20:8;g.stroke();
 g.strokeStyle='#f7e6bc';g.lineWidth=expanded?10:5;g.stroke();g.fillStyle='#aec69c';g.fill();
 islandRoads.forEach((road,i)=>{
   cart(road,false);g.lineCap='round';g.strokeStyle='#8eaa94';g.lineWidth=k*roadWidths[i]*.72+1.5;g.stroke();
   g.strokeStyle='#f7efcf';g.lineWidth=k*roadWidths[i]*.72;g.stroke();
 });
 for(const [x,z] of [[-10,8],[-9,11],[-4,15],[7,17],[9,15],[12,5],[6,6],[-11,-5],[-7,-8],
   [43,23],[49,26],[52,25],[-28,82],[-32,80],[-22,84],[-28,87],[-33,85],[23,90],[20,93],[25,95],
   [16,59],[19,64],[22,60],[37,36],[43,37],[36,32],[9,84],[5,88],[13,87],[5,79],[10,79]]){
   const [a,b]=point([x,z]);g.fillStyle='#769d80';g.beginPath();g.ellipse(a,b,k*.87,k*.61,-.35,0,Math.PI*2);g.fill();
 }
 const [px,py]=point([pond.x,pond.z]);g.beginPath();g.ellipse(px,py,pond.rx*k*.82,pond.rz*k*.64,.23,0,Math.PI*2);g.fillStyle='#74b6ad';g.fill();
 function polygon(coords,color){
   g.beginPath();coords.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=color;g.fill()
 }
 if(expanded){
   function cabin(x,z,roof){
     const [a,b]=point([x,z]);
     polygon([[a-15,b-3],[a+4,b+3],[a+14,b-3],[a+14,b+5],[a+4,b+11],[a-15,b+5]],'#efe1b9');
     polygon([[a-18,b-4],[a-10,b-13],[a+11,b-7],[a+3,b+2]],roof);
     polygon([[a+3,b+2],[a+11,b-7],[a+19,b-2],[a+12,b+4]],'#ba9b73');
     g.fillStyle='#60867e';g.fillRect(a-7,b+2,4,5);
   }
   cabin(-7,7,'#c68361');cabin(5,16,'#719795');cabin(48,23,'#b74453');
   const [lx,ly]=point([13,1.5]);
   polygon([[lx-5,ly+3],[lx+5,ly+3],[lx+3,ly-17],[lx-3,ly-17]],'#fff2cc');
   polygon([[lx-4,ly-5],[lx+4,ly-5],[lx+4,ly-10],[lx-4,ly-10]],'#c47c64');
   polygon([[lx-6,ly-17],[lx,ly-24],[lx+6,ly-17]],'#996953');
   const [dx,dy]=point([-3,-14]);g.save();g.translate(dx,dy);g.rotate(.48);g.fillStyle='#c49f72';g.fillRect(-4,-5,8,26);
   for(let i=0;i<5;i++){g.fillStyle='#e0c499';g.fillRect(-4,i*4,8,1)}g.restore();
   for(const pad of contactPads){const [x,y]=point([pad.x,pad.z]);g.fillStyle=pad.color;g.fillRect(x-2.5,y-1,5,3)}
 }
 mapBackgrounds.set(expanded,background);
 }
 const g=output;g.drawImage(background,0,0,w,h);
 const stopsOnMap=stops.map((s,i)=>{
   const [x,y]=point([s.x,s.z]),color=['#297c72','#76639a','#ab673c'][i];
   g.fillStyle=color;g.strokeStyle='#fffbee';g.lineWidth=expanded?3:2;g.beginPath();g.arc(x,y,expanded?(i===highlight?15:13):7,0,Math.PI*2);g.fill();g.stroke();
   if(expanded){g.font='700 13px "Be Vietnam Pro", sans-serif';g.fillStyle='#fffaf0';g.textAlign='center';g.textBaseline='middle';g.fillText(String(i+1),x,y+.5);
     g.lineWidth=4;g.strokeStyle='#f5f4de';g.font='600 13px "Be Vietnam Pro",sans-serif';g.strokeText(s.title,x,y-24);g.fillStyle='#28483e';g.fillText(s.title,x,y-24)}
   return {x:x/w,y:y/h};
 });
 landmarks.forEach((place,i)=>{
   const [x,y]=point([place.x,place.z]),active=highlight===stops.length+i;
   g.beginPath();g.arc(x,y,expanded?(active?10:7):4.8,0,2*Math.PI);
   g.fillStyle=place.color;g.fill();g.strokeStyle='#fff9e7';g.lineWidth=expanded?2:1;g.stroke();
   if(expanded){
     g.font='700 12px "Be Vietnam Pro",sans-serif';g.textAlign='center';g.textBaseline='bottom';
     g.lineWidth=4;g.strokeText(place.title,x,y-10);g.fillStyle='#24493f';g.fillText(place.title,x,y-10);
   }
   stopsOnMap.push({x:x/w,y:y/h});
 });
 const [x,y]=point([state.x,state.z]),[fx,fy]=point([state.x+Math.sin(state.angle),state.z+Math.cos(state.angle)]);
 g.save();g.translate(x,y);g.rotate(Math.atan2(fy-y,fx-x)+Math.PI/2);g.beginPath();g.moveTo(0,-9);g.lineTo(7,7);g.lineTo(0,4);g.lineTo(-7,7);g.closePath();g.lineWidth=2.7;g.strokeStyle='#fff9e7';g.stroke();g.fillStyle='#cc573c';g.fill();g.restore();
 if(expanded){g.fillStyle='#53756b';g.textAlign='center';g.font='700 12px "Be Vietnam Pro", sans-serif';g.save();g.translate(w-38,44);g.rotate(.59);g.beginPath();g.moveTo(0,-10);g.lineTo(-5,8);g.lineTo(0,5);g.lineTo(5,8);g.fill();g.restore();g.fillText('N',w-28,27)}
 return stopsOnMap;
}

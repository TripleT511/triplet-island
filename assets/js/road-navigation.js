let roadNetwork;
function getRoadNetwork(){
 if(roadNetwork)return roadNetwork;
 const nodes=[],segments=[],cells=new Map(),junction=1.55;
 function distance(a,b){return Math.hypot(a.x-b.x,a.z-b.z)}
 function connect(a,b,length=distance(a,b)){
   a.edges.push([b,length]);b.edges.push([a,length]);
 }
 const routes=createRoadCurves(window.THREE).map((curve,roadIndex)=>{
   const points=curve.getSpacedPoints(Math.ceil(curve.getLength()/1.1));
   let previous;
   return points.map(point=>{
     const node={x:point.x,z:-point.z,id:nodes.length,roadIndex,edges:[]};nodes.push(node);
     if(previous){
       const length=distance(previous,node);
       connect(previous,node,length);segments.push({a:previous,b:node,length});
     }
     const cx=Math.floor(node.x/junction),cz=Math.floor(node.z/junction);
     for(let x=cx-1;x<=cx+1;x++)for(let z=cz-1;z<=cz+1;z++){
       for(const other of cells.get(x+','+z)??[]){
         if(other.roadIndex===roadIndex)continue;
         const separation=distance(node,other);
         if(separation<=junction)connect(node,other,separation);
       }
     }
     const key=cx+','+cz;
     if(!cells.has(key))cells.set(key,[]);
     cells.get(key).push(node);previous=node;
     return node;
   });
 });
 function snap(x,z){
   let closest=null,squared=Infinity;
   for(const segment of segments){
     const {a,b,length}=segment,dx=b.x-a.x,dz=b.z-a.z;
     const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(length*length)));
     const sx=a.x+t*dx,sz=a.z+t*dz,d=(x-sx)**2+(z-sz)**2;
     if(d<squared){squared=d;closest={a,b,t,x:sx,z:sz,length}}
   }
   closest.offset=Math.sqrt(squared);return closest;
 }
 const routesTo=new Map();
 function plan(target){
   const [x,z]=target.pad??[target.x,target.z],end=snap(x,z);
   const costs=new Float64Array(nodes.length).fill(Infinity),done=new Uint8Array(nodes.length);
   const next=new Int32Array(nodes.length).fill(-1);
   costs[end.a.id]=end.t*end.length;costs[end.b.id]=(1-end.t)*end.length;
   while(true){
     let best=-1,remaining=Infinity;
     for(let i=0;i<nodes.length;i++)if(!done[i]&&costs[i]<remaining){best=i;remaining=costs[i]}
     if(best===-1)break;
     done[best]=1;
     for(const [neighbor,length] of nodes[best].edges){
       const cost=remaining+length;
       if(cost<costs[neighbor.id]){costs[neighbor.id]=cost;next[neighbor.id]=best}
     }
   }
   return {x,z,end,costs,next};
 }
 function navigate(x,z,target){
   if(!target)return null;
   if(!routesTo.has(target))routesTo.set(target,plan(target));
   const {x:tx,z:tz,end,costs,next}=routesTo.get(target);
   const position=[x,z],destination=[tx,tz],arrived=Math.hypot(x-tx,z-tz)<2.6;
   if(arrived)return {title:target.title,destination,arrived,distance:0,points:[]};
   const start=snap(x,z),points=[[start.x,start.z]],sameSegment=start.a===end.a&&start.b===end.b;
   let distance;
   if(sameSegment)distance=Math.abs(start.t-end.t)*start.length;
   else{
     const viaA=costs[start.a.id]+start.t*start.length,viaB=costs[start.b.id]+(1-start.t)*start.length;
     distance=Math.min(viaA,viaB);
     if(!Number.isFinite(distance))return null;
     for(let id=viaA<=viaB?start.a.id:start.b.id;id>=0;id=next[id])points.push([nodes[id].x,nodes[id].z]);
   }
   points.push([end.x,end.z]);
   return {title:target.title,destination,arrived,distance:distance+start.offset+end.offset,position,points};
 }
 roadNetwork={routes,navigate};return roadNetwork;
}

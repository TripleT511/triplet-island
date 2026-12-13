// Triplet GP. Coordinates use the island's +Z north convention.
let race=null;
const gpPeninsula=[[-10,187],[10,187],[23,202],[62,199],[129,137],[290,89],[360,124],
    [391,231],[335,320],[346,423],[275,471],[102,473],[-70,514],[-149,427],[-138,247],[-87,169],[-28,184]].map(([x,z])=>[x,z-222+gpGate]);
function gpCurve(T){
  const knots=[
    [0,500,.1],[0,568,.1],[0,610,.1],[8,629,.1],[26,636,.1],[45,629,.1],[52,609,.1],
    [52,540,1.35],[58,502,.65],[83,473,5],[91,443,12],[110,417,16],
    [186,393,16],[316,355,14],[356,350,14],[378,364,13],[388,395,12],
    [410,421,10],[409,448,9],[386,465,8],[316,469,6],[258,480,4],
    [235,501,3],[239,524,3],[265,541,4],[319,560,6],
    [353,599,8],[352,649,9],[314,687,10],[249,697,11],
    [215,724,12],[178,726,11],[142,707,9],[92,708,8],
    [1,755,6],[-63,753,5],[-107,709,4],[-119,643,3],[-111,533,3],
    [-89,451,1],[-66,430,.1],[-45,434,.1],[-25,444,.1],[-9,455,.1],[-2,465,.1],[0,481,.1]
  ];
  const curve=new T.CatmullRomCurve3(knots.map(([x,z,y])=>new T.Vector3(x*.82,y,gpGate+30+(z-500)*.82)),true);
  curve.arcLengthDivisions=3000;
  return curve;
}

// Build the wooded shoulders once. Opening the map before the first lap
// needs the same coordinates without constructing the whole 3D circuit.
let gpLandscape;
function getGPLandscape(T){
  if(gpLandscape)return gpLandscape;
  const curve=gpCurve(T);
  const length=curve.getLength(),n=Math.ceil(length/1.5),step=length/n;
  const rows=Array.from({length:n},(_,i)=>{
    const p=curve.getPointAt(i/n),v=curve.getTangentAt(i/n);
    const scale=Math.hypot(v.x,v.z);
    return {x:p.x,y:p.y,z:p.z,dx:v.x/scale,dz:v.z/scale,slope:v.y/scale};
  });
  const trees=[];
  const palette=['#408463','#83a942','#e67e36','#62a250','#329071','#e37095','#a7b741'];
  for(let i=0;i<n;i+=2){
    if(i*step<=63||i*step>=length-48)continue;
    const p=rows[i];
    for(const s of [-1,1]){
      const r=s*(15+rand(i+s*3)*24),x=p.x+p.dz*r,z=p.z-p.dx*r;
      if((z<gpGate+13&&Math.abs(x)<15)||(z<gpGate-42&&x<100))continue;
      if(rows.some(t=>(x-t.x)**2+(z-t.z)**2<14**2))continue;
      const tint=palette[Math.floor(rand(Math.floor(i/18)+s*7)*palette.length)];
      trees.push({x,z,h:6+rand(i+s)*9+p.y,tint});
    }
  }
  return gpLandscape={length,n,step,rows,trees};
}

function createCircuit(T,scene,asphalt,turf){
  const root=new T.Group();
  root.name='Triplet Grand Prix';
  scene.add(root);
  const {length,n,step,rows,trees}=getGPLandscape(T);
  const row=i=>rows[(i+n)%n];
  const at=m=>row(Math.round(m/step));
  const offset=(p,r,h=0)=>[p.x+p.dz*r,p.y+h,-p.z+p.dx*r];
  const groupMaterial=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.91});
  const vertices=[],colors=[],road=[],uv=[];
  function strip(p,q,a,b,h,k,color,endB=b){
    const pts=[offset(p,a,h),offset(p,b,k),offset(q,a,h),offset(q,endB,k)];
    const c=color?new T.Color(color):null;
    for(const j of [0,1,2,2,1,3]){
      if(c){vertices.push(...pts[j]);colors.push(c.r,c.g,c.b)}
      else{road.push(...pts[j]);uv.push(pts[j][0],pts[j][2])}
    }
  }
  // Signed curvature over a short window avoids alternating kerbs at inflections.
  for(let i=0;i<n;i++){
    const before=row(i-5),after=row(i+5);
    row(i).bend=i>n-Math.ceil(31/step)?0:Math.atan2(before.dz*after.dx-before.dx*after.dz,before.dx*after.dx+before.dz*after.dz);
  }
  // Keep the outside verge, fencing and floodlights out of the access lane.
  const entrance=(p,side)=>side===1&&p.x+18*p.dz>-6&&p.x<10&&p.z<gpGate+9;
  function roadEdge(p){
    if(!entrance(p,1)||p.z<gpGate-5)return 5.8;
    const blend=T.MathUtils.smoothstep(p.z,gpGate-5,gpGate+3);
    return 5.8+blend*Math.max(0,(5.6-p.x)/Math.max(.5,p.dz)-5.8);
  }
  for(let i=0;i<n;i++){
    const p=row(i),q=row(i+1);
    strip(p,q,-5.8,roadEdge(p),0,0,null,roadEdge(q));
    // Dashed merge line follows the outside of the bend, clear of the racing line.
    if(entrance(p,1)&&p.z>=gpGate-11&&i%2===0){
      strip(p,q,5.54,5.72,.015,.015,'#f5f5f3');
    }
    for(const side of [-1,1]){
      if(entrance(p,side))continue;
      const apex=side*p.bend>.16;
      const exit=i<n-Math.ceil(31/step)&&side*row(i-9).bend<-.30&&Math.abs(p.bend)<.22;
      strip(p,q,side*5.8,side*6,0,0,'#f5f5f3');
      if(apex||exit){
        strip(p,q,side*6,side*7.08,0,.06,i%2?'#e31830':'#f5f5f3');
        strip(p,q,side*7.08,side*7.25,.06,0,'#34373c');
      }else strip(p,q,side*6,side*7.25,0,0,'#52565c');
      strip(p,q,side*7.25,side*9,0,0,'#44484e');
      strip(p,q,side*9,side*14,0,-.3,'#628150');
      strip(p,q,side*14,side*18,-.3,-p.y-1,'#567848');
    }
  }
  function surface(coords,mat,attribute,data,size){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
    geo.setAttribute(attribute,new T.Float32BufferAttribute(data,size));
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;root.add(mesh);
  }
  const racingAsphalt=asphalt.clone();
  racingAsphalt.color.set('#94979e');
  surface(road,racingAsphalt,'uv',uv,2);
  surface(vertices,groupMaterial,'color',colors,3);

  // Batch all solid scenery into a few draws, including kerb-side barriers.
  const cube=new T.BoxGeometry(),pine=new T.ConeGeometry(1,1,7),batches=new Map();
  const pose=new T.Object3D();
  function block(x,y,z,w,h,d,color,yaw=0,shape=cube,tilt=0){
    pose.position.set(x,y,z);pose.rotation.set(tilt,yaw,0,"YXZ");pose.scale.set(w,h,d);pose.updateMatrix();
    if(!batches.has(shape))batches.set(shape,[]);
    batches.get(shape).push([pose.matrix.clone(),new T.Color(color)]);
  }
  function box(p,r,y,w,h,d,color){
    block(...offset(p,r,y),w,h,d,color,-Math.atan2(p.dx,p.dz));
  }
  function sign(p,r,y,w,h,label,bg='#191e32',ink='#fff7da'){
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;
    const g=canvas.getContext('2d');
    g.fillStyle=bg;g.fillRect(0,0,512,96);
    g.fillStyle='#ef3947';g.fillRect(0,84,512,12);
    g.font='italic 900 61px Arial';g.fillStyle=ink;g.textAlign='center';g.fillText(label,256,68,470);
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    const board=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}));
    board.position.set(...offset(p,r,y));board.rotation.y=-Math.atan2(p.dx,p.dz);root.add(board);
  }
  // The circuit peninsula overlaps the grass at the neck of the island.

  const ground=new T.Shape(gpPeninsula.map(([x,z])=>new T.Vector2(x,z)));
  const grass=new T.Mesh(new T.ExtrudeGeometry(ground,{depth:1.42,bevelEnabled:false}),
    turf);
  const groundUV=grass.geometry.attributes.uv;
  const groundPos=grass.geometry.attributes.position;
  for(let i=0;i<groundUV.count;i++)groundUV.setXY(i,groundPos.getX(i),groundPos.getY(i));
  grass.rotation.x=-Math.PI/2;grass.position.y=-1.47;grass.receiveShadow=true;root.add(grass);
  for(let i=0;i<n;i+=2){
    const p=row(i),q=row(i+2);
    for(const s of [-1,1]){
      if(entrance(p,s)||entrance(q,s))continue;
      const a=offset(p,s*9),b=offset(q,s*9);
      block((a[0]+b[0])/2,(p.y+q.y)/2+.45,(a[2]+b[2])/2,.36,1.24,
        Math.hypot(a[0]-b[0],a[2]-b[2])+.15,'#34383f',Math.atan2(a[0]-b[0],a[2]-b[2]));
      if(i%4===0)box(p,s*9,1.55,.1,2.4,.1,'#72777e');
      // Approach chevrons point into the bend, on the outside barrier.
      if(-s*row(i+6).bend>.32&&i%4===0){
        const yaw=-Math.atan2(p.dx,p.dz);
        for(const half of [-1,1]){
          const [x,y,z]=offset(p,s*8.74,.52+half*.19);
          block(x,y,z,.07,.11,.75,'#f6f6f6',yaw,cube,half*s*.55);
        }
      }
    }
  }
  const canopy=new T.IcosahedronGeometry(1,1);
  for(const {x,z,h,tint} of trees){
    block(x,h*.45-2,-z,.54,h,.54,'#574538');
    const flowering=tint==='#e37095'||tint==='#e67e36';
    if(flowering){
      block(x,h*.78-1,-z,3.3,4,3.2,tint,x,canopy);
      block(x+1.5,h*.7-1,-z+1,2.3,2.6,2.5,tint,z,canopy);
    }else for(let tier=0;tier<3;tier++){
      const size=3.4-tier*.65;
      block(x,h*(.45+tier*.18)-1,-z,size,h*.48,size,tint,0,pine);
    }
  }
  for(let i=0;i<62;i++){
    const a=i*2.4;
    const x=107+Math.sin(a)*211,z=gpGate+79+Math.cos(a)*147;
    if(z<gpGate+44||rows.some(p=>(x-p.x)**2+(z-p.z)**2<42**2))continue;
    block(x,0,-z,32,38+rand(i)*43,32,'#527d76',a,pine);
  }
  // Start gantry, checkerboard, starting boxes, pit garages and stepped seating.
  const start=row(0);
  for(const s of [-1,1])box(start,s*8.5,3.6,.45,7.2,.55,'#242738');
  box(start,0,6.8,17.5,2,.4,'#181c2c');
  sign({...start,z:start.z-.24},0,6.8,16.9,1.95,'TRIPLET   /   GRAND PRIX');
  for(let i=-2;i<=2;i++)box(start,i*.58,5.46,.41,.4,.42,'#48ff99');
  for(let i=0;i<24;i++)for(let j=0;j<4;j++)box({...start,z:start.z+j*.5},-5.75+i*.5,.024, .5,.035,.5,(i+j)%2?'#ffffff':'#1a1a26');
  for(let i=0;i<6;i++){
    const p=at(-4-i*4.6),r=i%2?2.7:-2.7;
    box(p,r,.025,2.7,.03,.12,'#fffbe7');
    for(const side of [-1,1])box(p,r+side*1.32,.025,.08,.03,1.8,'#fffbe7');
  }
  for(let i=0;i<12;i++){
    const p=at(2+i*5);
    box(p,14,2.6,7,5.4,5.12,'#e1e3e6');
    box(p,10.46,1.7,.14,3.3,4.36,'#333644');
    box(p,10.45,4.4,.16,1.1,4.75,'#29445b');
    box(p,14,5.5,8.7,.4,5.2,'#ed3546');
    for(let j=0;j<8;j++)box(p,-11-j,.35+j*.36,1.1,.7,5.15,['#d62438','#f1f1f1','#33353b'][Math.floor(i/2)%3]);
    box(p,-15,7.3,11,.34,5.2,'#f1eedb');box(p,-19,3.5,.22,7,.24,'#394054');
  }
  for(const [meters,name] of [[40,'50'],[73,'LA SOURCE'],[224,'EAU ROUGE'],[281,'RAIDILLON'],[345,'KEMMEL'],[458,'100'],[508,'50'],[length-95,'BUS STOP']]){
    const p=at(meters);box(p,-8.2,1.6,.15,3,.15,'#202538');
    sign(p,-8.2,3.2,name==='50'?2:5.4,1.35,name,'#192134','#f5f5f3');
  }
  // Two offset rows of floodlights, batched independently of daylight.
  const lamp=new T.BoxGeometry(),floodlights=[];
  for(let i=0;i<n;i+=10){
    const p=row(i),s=i%20?1:-1;
    if(entrance(p,s))continue;
    box(p,s*9.35,5,.19,10,.19,'#687383');
    box(p,s*8.05,10,2.8,.16,.18,'#8794a2');
    box(p,s*6.8,9.95,.85,.27,3.4,'#30384a');
    floodlights.push({position:new T.Vector3(...offset(p,s*6.8,9.5)),distance:0});
    for(const j of [-1,0,1]){
      const [x,y,z]=offset(p,s*6.8,9.75);
      block(x+j*p.dx*1.1,y,z-j*p.dz*1.1,.88,.22,1,'#effaff',-Math.atan2(p.dx,p.dz),lamp);
    }
  }
  for(const [shape,list] of batches){
    const mat=shape===lamp?new T.MeshBasicMaterial({toneMapped:false}):new T.MeshStandardMaterial({roughness:.85});
    const mesh=new T.InstancedMesh(shape,mat,list.length);
    list.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});
    mesh.receiveShadow=true;root.add(mesh);
  }

  let index=0,started=null,sector=0,lap=1,last=0,best=Number(readPreference('spaBest'))||0;
  function format(seconds){
    if(!seconds)return '–:––.––';
    const cs=Math.floor(seconds*100);
    return Math.floor(cs/6000)+':'+((cs%6000)/100).toFixed(2).padStart(5,'0');
  }
  let contact=false,mapDirection=1;
  function locate(x,z){
    let nearest=Infinity,found;
    for(let j=-10;j<=10;j++){
      const i=(index+j+n)%n,p=row(i),q=row(i+1),dx=q.x-p.x,dz=q.z-p.z;
      const t=T.MathUtils.clamp(((x-p.x)*dx+(z-p.z)*dz)/(dx*dx+dz*dz),0,1);
      const cx=p.x+t*dx,cz=p.z+t*dz,d=(x-cx)**2+(z-cz)**2;
      if(d>nearest||d===nearest&&t!==0)continue;
      nearest=d;
      const tx=p.dx+t*(q.dx-p.dx),tz=p.dz+t*(q.dz-p.dz);
      const inv=1/Math.hypot(tx,tz);
      found={i,t,y:p.y+t*(q.y-p.y),slope:p.slope+t*(q.slope-p.slope),
        side:Math.sign((x-cx)*tz-(z-cz)*tx)*Math.sqrt(d),
        nx:tz*inv,nz:-tx*inv,angle:Math.atan2(tx,tz)};
    }
    return found;
  }
  function clock(now){
    const time=started===null?'0:00.00':format((now-started)/1000);
    if($('lapTime').textContent!==time)$('lapTime').textContent=time;
    const info='VÒNG '+lap+'  ·  S'+(sector+1)+'/3';
    const record='BEST '+format(best);
    const previous=last?'TRƯỚC '+format(last):'PHÂN HẠNG';
    if($('lapInfo').textContent!==info)$('lapInfo').textContent=info;
    if($('lapBest').textContent!==record)$('lapBest').textContent=record;
    if($('lapLast').textContent!==previous)$('lapLast').textContent=previous;
  }
  // Assign corner labels once, grouping samples from each continuous turn.
  const corners=[];
  for(let i=0;i<n;i++){
    if(Math.abs(row(i).bend)<.17)continue;
    const sign=Math.sign(row(i).bend);
    let apex=i;
    while(i+1<n&&row(i+1).bend*sign>.12){
      i++;
      if(Math.abs(row(i).bend)>Math.abs(row(apex).bend))apex=i;
    }
    corners.push({index:apex,number:corners.length+1});
  }
  const overview=rows.map(p=>[20+(p.x+100)*.45,165-(p.z-gpGate+100)*.41]);
  let showLap=false;
  const course={
    root,length,floodlights,height:0,pitch:0,
    join(){
      window.gpTiming?.load();
      // Enter through the open right edge. No teleport, heading or input reset.
      index=n-Math.round((rows[0].z-gpGate)/step);
      const pos=locate(state.x,state.z);
      index=pos.i;course.height=pos.y;course.pitch=0;
      contact=false;mapDirection=1;started=null;lap=1;sector=last=0;clock(performance.now());
    },
    reset(){
      window.gpTiming?.cancel();
      index=n-Math.round(22/step);
      const p=row(index);
      setCarPosition(p.x,p.z,Math.atan2(p.dx,p.dz));
      course.height=p.y;course.pitch=0;contact=false;mapDirection=1;started=null;lap=1;sector=last=0;clock(performance.now());
    },
    move(x,z,dt=1/60){
      // Resolve only the outward displacement. Never snap the car or its yaw
      // to a sampled road vertex, including on the tight inside of a bend.
      const dx=x-state.x,dz=z-state.z;
      let pos=locate(x,z);
      const limit=7.32,edge=Math.abs(pos.side);
      if(edge>limit){
        const side=Math.sign(pos.side);
        const outward=side*(dx*pos.nx+dz*pos.nz);
        const correction=Math.min(Math.max(0,outward),edge-limit);
        x-=side*pos.nx*correction;z-=side*pos.nz*correction;
        pos=locate(x,z);
        if(Math.abs(pos.side)>limit+.001){
          // A curved boundary may still intersect the tangent. Advance only
          // to the last valid point on this step rather than jumping lanes.
          let low=0,high=1;
          for(let j=0;j<9;j++){
            const t=(low+high)/2;
            if(Math.abs(locate(state.x+t*(x-state.x),state.z+t*(z-state.z)).side)<=limit)low=t;
            else high=t;
          }
          x=state.x+low*(x-state.x);z=state.z+low*(z-state.z);
          pos=locate(x,z);
        }
        const incidence=T.MathUtils.clamp(outward/Math.max(.00001,Math.hypot(dx,dz)),0,1);
        if(!contact){
          const impact=Math.abs(state.velocity)*incidence;
          if(impact>3)playImpact(impact,'solid');
          state.velocity*=1-.85*incidence;
        }
        state.velocity*=Math.exp(-dt*(1.4+24*incidence**2));
        contact=true;
      }else{
        if(edge<limit-.12)contact=false;
        if(edge>6.5)state.velocity*=Math.exp(-Math.hypot(dx,dz)*.04);
      }
      const now=performance.now();
      const forward=state.velocity>0&&Math.cos(state.angle-pos.angle)>0;
      if(forward&&index>n-12&&pos.i<12){
        if(started!==null&&sector===2){
          last=(now-started)/1000;lap++;
          if(!best||last<best){best=last;savePreference('spaBest',String(best))}
          if(window.gpTiming){
            started=null;sector=0;
            window.gpTiming.finish(last,()=>{
              started=performance.now();window.gpTiming.start();
            });
          }else{started=now;sector=0}
        }else{started=now;sector=0;window.gpTiming?.start()}
      }else if(index<12&&pos.i>n-12){started=null;sector=0;window.gpTiming?.cancel()}
      else if(started!==null&&forward&&sector<2){
        const gate=Math.floor(n*(sector+1)/3);
        if(index<gate&&pos.i>=gate&&pos.i-index<12){
          sector++;window.gpTiming?.split(sector);
        }
      }
      index=pos.i;
      course.height=pos.y;
      course.pitch+=(Math.atan(pos.slope*Math.cos(state.angle-pos.angle))-course.pitch)*(1-Math.exp(-dt*18));
      const travel=Math.hypot(x-state.x,z-state.z)*Math.sign(state.velocity);
      state.x=x;state.z=z;
      return travel;
    },
    toggleMap(){showLap=!showLap;minimap()},
    mapData(project){
      const base=locate(state.x,state.z);
      const facing=Math.cos(state.angle-base.angle);
      if(Math.abs(facing)>.28)mapDirection=Math.sign(facing);
      const heading=base.angle+(mapDirection<0?Math.PI:0);
      const point=project(heading,2.1);
      const range=115+Math.abs(state.velocity)*1.2;
      const path=[],labels=[],behind=14;
      for(let j=-behind;j<=Math.ceil(range/step);j++){
        const k=(index+j*mapDirection+n)%n;
        const a=row(k),b=row(k+1);
        path.push(showLap?overview[k]:point(a.x+(b.x-a.x)*base.t,a.z+(b.z-a.z)*base.t,j*step));
      }
      if(showLap){
        for(let s=1;s<3;s++){
          const [x,y]=overview[Math.floor(n*s/3)];
          labels.push([x-9,y-5,'S'+(s+1)]);
        }
        return {roads:[[...overview,overview[0]]],active:path.slice(behind),flag:overview[0],labels,
          car:[20+(state.x+100)*.45,165-(state.z-gpGate+100)*.41,state.angle]};
      }
      for(const c of corners){
        const j=((c.index-index)*mapDirection+n)%n+behind;
        if(j<behind+8||j>=path.length-2)continue;
        const [x,y]=path[j],side=Math.sign(row(c.index).bend)*mapDirection;
        labels.push([x-side*16,y+4,c.number]);
      }
      return {roads:[path],active:path.slice(behind,behind+Math.ceil(55/step)),labels,car:[120,139,state.angle-heading]};
    },clock
  };
  return course;
}

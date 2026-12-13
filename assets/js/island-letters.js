function letterRingArea(ring){
  return ring.reduce((area,[x,y],i)=>{
    const [nx,ny]=ring[(i+1)%ring.length];return area+x*ny-nx*y;
  },0)*.5;
}

function letterRingCrossing(ring){
  const cross=(ax,ay,bx,by)=>ax*by-ay*bx;
  for(let i=0;i<ring.length-2;i++){
    const [ax,ay]=ring[i],[bx,by]=ring[i+1],dx=bx-ax,dy=by-ay;
    for(let j=i+2;j<ring.length-(i===0?1:0);j++){
      const [cx,cy]=ring[j],[ex,ey]=ring[(j+1)%ring.length],sx=ex-cx,sy=ey-cy;
      const denominator=cross(dx,dy,sx,sy);
      if(Math.abs(denominator)<1e-10)continue;
      const t=cross(cx-ax,cy-ay,sx,sy)/denominator;
      const u=cross(cx-ax,cy-ay,dx,dy)/denominator;
      if(t>1e-6&&t<1-1e-6&&u>1e-6&&u<1-1e-6)return {i,j,point:[ax+t*dx,ay+t*dy]};
    }
  }
  return null;
}

function offsetLetterOutline(points,amount){
  const ring=points.filter(([x,y],i)=>x!==points.at(i-1)[0]||y!==points.at(i-1)[1]);
  const side=Math.sign(letterRingArea(ring))*amount;
  let offset=ring.map(([x,y],i)=>{
    const [px,py]=ring.at(i-1),[nx,ny]=ring[(i+1)%ring.length];
    const a=Math.hypot(x-px,y-py),b=Math.hypot(nx-x,ny-y);
    const ax=(y-py)/a,ay=(px-x)/a,bx=(ny-y)/b,by=(x-nx)/b;
    const miter=side/Math.max(.67,1+ax*bx+ay*by);
    return [x+(ax+bx)*miter,y+(ay+by)*miter];
  });
  // Widened corners can fold back on themselves where the original curve turns tightly.
  for(let crossing=letterRingCrossing(offset);crossing;crossing=letterRingCrossing(offset)){
    const {i,j,point}=crossing;
    const inside=[point,...offset.slice(i+1,j+1)],outside=[point,...offset.slice(j+1),...offset.slice(0,i+1)];
    offset=Math.abs(letterRingArea(inside))>Math.abs(letterRingArea(outside))?inside:outside;
  }
  return offset;
}

function letterBounds(points){
  const xs=points.map(([x])=>x),ys=points.map(([,y])=>y);
  return {minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys)};
}

function buildTripletLetters(T,scene,renderer){
  const scale=.9,depth=.43,bevelDepth=.052,bevelWidth=.029,floor=.082;
  const heading=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),tripletSite.angle);
  const edge=new T.MeshStandardMaterial({vertexColors:true,roughness:.36,metalness:.25});
  const sideColor=new T.Color('#281421'),bevelColor=new T.Color('#8b332d'),tint=new T.Color();
  const axis=new T.Vector3(),delta=new T.Quaternion(),rest=new T.Quaternion(),rotation=new T.Euler(0,0,0,'YXZ');
  const supportPoint=new T.Vector3();
  const bodies=tripletContours.map((outline,index)=>{
    const {minX,maxX,minY,maxY}=letterBounds(outline[0]);
    const widened=outline.map((ring,i)=>offsetLetterOutline(ring,i===0?.078:-.078));
    const bounds=letterBounds(widened[0]);
    const widthRatio=(maxX-minX)/(bounds.maxX-bounds.minX),heightRatio=(maxY-minY)/(bounds.maxY-bounds.minY);
    const rings=widened.map(ring=>ring.map(([x,y])=>[minX+(x-bounds.minX)*widthRatio,minY+(y-bounds.minY)*heightRatio]));
    const outer=rings[0];
    const cx=(minX+maxX)/2,cy=(minY+maxY)/2;
    const points=ring=>ring.map(([x,y])=>new T.Vector2(x-cx,y-cy));
    const shape=new T.Shape(points(outer));shape.holes=rings.slice(1).map(ring=>new T.Path(points(ring)));
    const geometry=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:bevelDepth,bevelSize:bevelWidth,bevelSegments:3});
    geometry.translate(0,0,-depth/2);
    const art=document.createElement('canvas'),ratio=220,pad=.13;
    art.width=Math.ceil((maxX-minX+2*pad)*ratio);art.height=Math.ceil((maxY-minY+2*pad)*ratio);
    const g=art.getContext('2d'),path=new Path2D();
    for(const ring of rings){
      ring.forEach(([x,y],i)=>{
        const px=(x-minX+pad)*ratio,py=(maxY-y+pad)*ratio;
        if(i===0)path.moveTo(px,py);else path.lineTo(px,py);
      });
      path.closePath();
    }
    g.fillStyle=racingNumberGradient(g,pad*ratio,(maxY-minY+pad)*ratio);
    g.fillRect(0,0,art.width,art.height);
    g.save();g.clip(path,'evenodd');g.lineJoin='round';
    g.lineWidth=.158*ratio;g.strokeStyle='#fff9e9';g.stroke(path);
    g.lineWidth=.052*ratio;g.strokeStyle='#281719';g.stroke(path);g.restore();
    const map=new T.CanvasTexture(art);map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    const {position,uv}=geometry.attributes;
    const colors=new Float32Array(position.count*3);
    for(let i=0;i<position.count;i++){
      uv.setXY(i,(position.getX(i)+cx-minX+pad)*ratio/art.width,1-(maxY-cy-position.getY(i)+pad)*ratio/art.height);
      const bevel=T.MathUtils.smoothstep(Math.abs(position.getZ(i)),depth/2-.045,depth/2+bevelDepth);
      tint.copy(sideColor).lerp(bevelColor,bevel).toArray(colors,i*3);
    }
    geometry.setAttribute('color',new T.BufferAttribute(colors,3));
    const face=new T.MeshStandardMaterial({map,roughness:.46,metalness:.02,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.12});
    const mesh=new T.Mesh(geometry,[face,edge]);mesh.name='TRIPLET '+(index+1);
    mesh.scale.setScalar(scale);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
    const home=new T.Vector3((cx-4.52)*scale,0,0).applyQuaternion(heading);
    home.x+=tripletSite.x;home.y=floor+(cy-minY+bevelWidth)*scale;home.z-=tripletSite.z;
    const support=outer.filter((_,i)=>i%2===0).flatMap(([x,y])=>[-1,1].map(side=>
      new T.Vector3((x-cx)*scale,(y-cy)*scale,side*(depth/2+bevelDepth)*scale)));
    return {mesh,home,support,radius:(maxX-minX)*scale*.43+.13,velocity:new T.Vector3(),spin:new T.Vector3(),
      restSide:index%2===0?1:-1,restPitch:Math.PI/2-rand(555+index)*.10,age:0,cooldown:0,active:false};
  });
  function reset(){
    for(const {mesh,home,velocity,spin} of bodies){mesh.position.copy(home);mesh.quaternion.copy(heading);velocity.set(0,0,0);spin.set(0,0,0)}
    for(const body of bodies){body.age=body.cooldown=0;body.active=false}
    renderer.shadowMap.needsUpdate=true;
  }
  reset();
  function knock(body,dx,dz,force,offset){
    const lift=Math.min(9,2.35+force*.40);
    body.velocity.x+=dx*force*.73;body.velocity.z+=dz*force*.73;
    body.velocity.y=Math.max(lift,body.velocity.y+lift*.58);
    body.spin.set(dz*(3.2+force*.38),offset*(2.7+force*.28),-dx*(3.2+force*.38));
    body.active=true;body.age=0;body.cooldown=.31;
  }
  function tap(mesh,vehicle){
    const body=bodies.find(candidate=>candidate.mesh===mesh);
    const dx=mesh.position.x-vehicle.x,dz=mesh.position.z+vehicle.z,distance=Math.hypot(dx,dz);
    knock(body,distance>.1?dx/distance:1,distance>.1?dz/distance:0,4.8,body.restSide*.62);
  }
  function hitByCar(vehicle,nx,nz){
    const speed=Math.abs(vehicle.velocity);if(speed<.75)return false;
    const sx=Math.sin(vehicle.angle),sz=-Math.cos(vehicle.angle),dir=Math.sign(vehicle.velocity);
    const fromX=vehicle.x-1.16*sx*dir,fromZ=-vehicle.z-1.16*sz*dir;
    const length=Math.hypot(nx-vehicle.x,nz-vehicle.z)+2.57;
    let hit=false;
    for(const body of bodies){
      const {position}=body.mesh;
      if(body.cooldown||position.y>2.0)continue;
      const x=position.x-fromX,z=position.z-fromZ;
      const along=Math.max(0,Math.min(length,(x*sx+z*sz)*dir));
      const offset=x*sz-z*sx;
      if(Math.hypot(x-along*sx*dir,z-along*sz*dir)>.69+body.radius)continue;
      const power=Math.min(16,2.3+speed*.63);
      knock(body,sx*dir+sz*offset*.29,sz*dir-sx*offset*.29,power,offset);
      hit=true;
    }
    return hit;
  }
  function update(dt){
    if(!dt)return;
    const steps=Math.ceil(dt/.016),step=dt/steps;
    for(let i=0;i<steps;i++)for(const body of bodies){
      body.cooldown=Math.max(0,body.cooldown-step);
      if(!body.active)continue;
      body.age+=step;
      const {mesh,home,velocity,spin}=body,{position,quaternion}=mesh;
      velocity.y-=14*step;
      velocity.x*=Math.exp(-step*.65);velocity.z*=Math.exp(-step*.65);
      const x=position.x+velocity.x*step,z=position.z+velocity.z*step;
      if(insideShore(x,-z,.45)&&Math.hypot((x-pond.x)/pond.rx,(-z-pond.z)/pond.rz)>1&&
         !buildingBounds.some(([bx,bz,rx,rz])=>Math.abs(x-bx)<rx&&Math.abs(-z-bz)<rz)){
        position.x=x;position.z=z;
      }else{velocity.x*=-.46;velocity.z*=-.46}
      position.y+=velocity.y*step;
      const speed=spin.length();
      if(speed>.01){axis.copy(spin).multiplyScalar(1/speed);quaternion.premultiply(delta.setFromAxisAngle(axis,speed*step)).normalize()}
      let low=Infinity;
      for(const point of body.support)low=Math.min(low,supportPoint.copy(point).applyQuaternion(quaternion).y);
      if(position.y+low>floor)continue;
      position.y=floor-low;
      velocity.y=velocity.y< -1.25?-velocity.y*.30:0;
      velocity.x*=Math.exp(-step*4.5);velocity.z*=Math.exp(-step*4.5);spin.multiplyScalar(Math.exp(-step*5));
      if(body.age>.83&&velocity.y===0){
        rotation.setFromQuaternion(quaternion,'YXZ');
        const turns=Math.atan2(Math.sin(rotation.y-tripletSite.angle),Math.cos(rotation.y-tripletSite.angle));
        rest.setFromEuler(rotation.set(body.restPitch*body.restSide,tripletSite.angle+turns,(home.x-position.x)*.034));
        quaternion.slerp(rest,1-Math.exp(-step*5));
        if(body.age>2.6&&Math.abs(velocity.x)+Math.abs(velocity.z)<.06&&spin.length()<.05){
          low=Infinity;
          for(const point of body.support)low=Math.min(low,supportPoint.copy(point).applyQuaternion(quaternion).y);
          position.y=floor-low;velocity.set(0,0,0);spin.set(0,0,0);body.active=false;
        }
      }
      renderer.shadowMap.needsUpdate=true;
    }
  }
  return {meshes:bodies.map(body=>body.mesh),reset,tap,hitByCar,update};
}

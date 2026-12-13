function createIslandGrass(T,scene,nearPaving){
  const tileSize=11,rows=21,trailLength=8;
  const tiles=[],vertices=[],shades=[],shapes=[],indices=[];
  const bladeCount=8,coarseBladeCount=4;
  for(let i=0;i<bladeCount;i++){
    const angle=i*2.39996+(rand(i+79)-.5)*.67;
    const dx=Math.cos(angle),dz=Math.sin(angle);
    const root=.025+rand(i+51)*.14;
    const height=.26+rand(i+11)*.34,width=.046+rand(i+25)*.045;
    const lean=.12+rand(i+41)*.25;
    const color=.88+rand(i+122)*.23;
    function vertex(reach,side,fraction,shade){
      vertices.push(dx*reach-dz*side,height*fraction,dz*reach+dx*side);
      shades.push(shade*color,shade*color,shade*color);
      shapes.push(i+1,fraction);
    }
    vertex(root,-width*.55,0,.56);vertex(root,width*.55,0,.56);
    vertex(root+lean*.34,-width,.57,.95);vertex(root+lean*.34,width*.78,.57,1.02);
    vertex(root+lean,0,1,1.32);
    const n=i*5;indices.push(n,n+1,n+2,n+2,n+1,n+3,n+2,n+3,n+4);
  }
  const denseGrass=new T.BufferGeometry();
  denseGrass.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  denseGrass.setAttribute('color',new T.Float32BufferAttribute(shades,3));
  denseGrass.setAttribute('bladeShape',new T.Float32BufferAttribute(shapes,2));
  denseGrass.setIndex(indices);denseGrass.computeVertexNormals();
  const coarseGrass=denseGrass.clone();
  coarseGrass.setDrawRange(0,coarseBladeCount*9);
  const material=new T.MeshLambertMaterial({color:'#ffffff',vertexColors:true,side:T.DoubleSide});
  material.name='Coastal grass';
  const trail=Array.from({length:trailLength},()=>new T.Vector4());
  const trailTimes=new Float32Array(trailLength).fill(-1000);
  const uniforms={
    grassTime:{value:0},grassWind:{value:0},grassActive:{value:0},
    grassCar:{value:new T.Vector4()},grassTrail:{value:trail},grassTrailTimes:{value:trailTimes}
  };
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=`
      attribute vec2 bladeShape;
      uniform float grassTime,grassWind,grassActive;
      uniform vec4 grassCar,grassTrail[${trailLength}];
      uniform float grassTrailTimes[${trailLength}];
    `+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec2 root=instanceMatrix[3].xz;
      float sway=sin(grassTime*2.3+dot(root,vec2(.37,.27)));
      float gust=sin(grassTime*1.4+dot(root,vec2(.19,-.13)));
      vec2 bend=vec2(.45+sway*.54+gust*.35,.53*gust)*grassWind;
      float pressure=0.0;
      vec2 away=vec2(0.0);
      if(grassActive>.5){
        vec2 offset=root-grassCar.xy;
        offset-=grassCar.zw*clamp(dot(offset,grassCar.zw),-1.49,1.49);
        float distanceFromCar=length(offset);
        pressure=1.0-smoothstep(.48,1.78,distanceFromCar);
        away=offset/max(.04,distanceFromCar);
      }
      for(int i=0;i<${trailLength};i++){
        float age=grassTime-grassTrailTimes[i];
        if(age>=0.0 && age<1.25){
          vec4 track=grassTrail[i];
          vec2 direction=track.zw-track.xy;
          vec2 offset=root-track.xy;
          float along=clamp(dot(offset,direction)/max(dot(direction,direction),.04),0.0,1.0);
          offset-=direction*along;
          float distanceFromTrack=length(offset);
          float wake=(1.0-smoothstep(.52,1.62,distanceFromTrack))*(1.0-smoothstep(0.0,1.25,age))*.88;
          if(wake>pressure){pressure=wake;away=offset/max(.04,distanceFromTrack);}
        }
      }
      bend+=away*pressure*.68;
      vec2 axisX=instanceMatrix[0].xz,axisZ=instanceMatrix[2].xz;
      vec2 localBend=vec2(dot(bend,axisX),dot(bend,axisZ))/max(dot(axisX,axisX),.06);
      float tip=bladeShape.y;
      float variation=fract(sin(dot(root,vec2(12.9898,78.233))+bladeShape.x*4.71)*43758.5453);
      transformed.xz*=.82+variation*.36;
      transformed.y*=.73+variation*.54;
      transformed.xz+=localBend*tip*tip;
      transformed.y*=1.0-pressure*.85*tip;
    `);
  };
  material.customProgramCacheKey=()=>'coastal-grass-wake';

  const palette=['#679949','#77a54c','#8db050','#9db953','#adc35f','#a1b45a'].map(color=>new T.Color(color));
  const pose=new T.Object3D();
  const {minX,maxX,minZ,maxZ}=islandBounds;
  for(let tz=minZ;tz<maxZ;tz+=tileSize)for(let tx=minX;tx<maxX;tx+=tileSize){
    const spots=[];
    for(let i=0;i<rows*rows;i++){
      const seed=i+tx*31+tz*317;
      const x=tx+(i%rows+rand(seed))*tileSize/rows;
      const z=tz+(Math.floor(i/rows)+rand(seed+839))*tileSize/rows;
      const meadow=.5+.25*Math.sin(x*.21+z*.33)+.21*Math.sin(z*.61-x*.29);
      if(rand(seed+92)>.4+meadow*.61||!insideShore(x,z,1.65)||nearPaving(x,z,.52))continue;
      if(Math.hypot((x-pond.x)/pond.rx,(z-pond.z)/pond.rz)<1.13||
         Math.hypot((x-36)/10.7,(z-69)/8.68)<1||Math.hypot((x-48)/9.4,(z-22)/6.7)<1||
         buildingBounds.some(([a,b,rx,rz])=>Math.abs(x-a)<rx&&Math.abs(z-b)<rz))continue;
      spots.push({x,z,seed,meadow,detail:rand(seed+763)});
    }
    if(!spots.length)continue;
    // Keep reduced instance counts spread across the whole tile.
    spots.sort((a,b)=>a.detail-b.detail);
    const mesh=new T.InstancedMesh(denseGrass,material,spots.length);
    mesh.name='Coastal grass tile';
    spots.forEach(({x,z,seed,meadow},i)=>{
      pose.position.set(x,.005,-z);pose.rotation.y=rand(seed+623)*Math.PI*2;
      const spread=.68+rand(seed+136)*.51;
      pose.scale.set(spread,.48+meadow*.48+rand(seed+406)*.43,spread);pose.updateMatrix();
      mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,palette[Math.min(palette.length-1,Math.floor((meadow*.57+rand(seed+47)*.47)*palette.length))]);
    });
    mesh.computeBoundingSphere();mesh.boundingSphere.radius+=.8;
    scene.add(mesh);tiles.push({mesh,x:tx+tileSize/2,z:tz+tileSize/2,count:spots.length});
  }

  let nextTrack=0,lastTrackTime=-Infinity,lastX=0,lastZ=0;
  function resetTrail(){
    trailTimes.fill(-1000);lastTrackTime=-Infinity;
  }
  function update(time,vehicle,active,wind,fullEffects){
    const {x,z,angle,velocity}=vehicle,worldZ=-z;
    uniforms.grassTime.value=time;
    uniforms.grassWind.value=reducedMotion.matches?0:.034+wind*.095;
    uniforms.grassActive.value=active?1:0;
    uniforms.grassCar.value.set(x,worldZ,Math.sin(angle),-Math.cos(angle));
    const stride=Math.hypot(x-lastX,worldZ-lastZ);
    if(stride>7)resetTrail();
    if(!active||lastTrackTime===-Infinity){
      lastX=x;lastZ=worldZ;lastTrackTime=time;
    }else if(time-lastTrackTime>.145&&stride>.39&&Math.abs(velocity)>.4){
      trail[nextTrack].set(lastX,lastZ,x,worldZ);trailTimes[nextTrack]=time;
      nextTrack=(nextTrack+1)%trailLength;
      lastX=x;lastZ=worldZ;lastTrackTime=time;
    }
    for(const {mesh,x:tileX,z:tileZ,count} of tiles){
      const distance=(tileX-x)**2+(tileZ-z)**2;
      mesh.visible=distance<(fullEffects?42**2:27**2);
      if(mesh.visible){
        mesh.geometry=distance<(fullEffects?21**2:13**2)?denseGrass:coarseGrass;
        const detail=fullEffects?(distance<26**2?1:distance<35**2?.72:.34):(distance<17**2?.84:.46);
        mesh.count=Math.max(1,Math.round(count*detail));
      }
    }
  }
  return {update,resetTrail};
}

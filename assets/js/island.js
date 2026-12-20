/* Island geometry uses the same map coordinates as the driving controls. */
async function createIsland(canvas, reportProgress, afterPaint) {
  const T = window.THREE;
  if (!T) return null;
  const renderer = new T.WebGLRenderer({canvas, antialias:true, alpha:false, powerPreference:'high-performance'});
  let quality='auto',lightEffects=true;
  function applyResolution(){
    const dpr=window.devicePixelRatio||1;
    const pixels=Math.max(1,canvas.clientWidth*canvas.clientHeight);
    const ratio=quality==='high'?Math.min(1.8,Math.max(1.25,dpr)):
      quality==='eco'?Math.min(1,dpr*.8,Math.sqrt(950000/pixels)):
      lightEffects?Math.min(1.35,dpr,Math.sqrt(2100000/pixels)):
      Math.min(1,dpr*.85,Math.sqrt(1250000/pixels));
    if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
  }
  applyResolution();
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.10;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  scene.background = new T.Color('#b4e6df');
  const camera=new T.PerspectiveCamera(37,1,.1,200);
  const land = new T.Group();
  scene.add(land);
  const hemi = new T.HemisphereLight(0xf1f6ff,0xb6c0aa,1.05);
  scene.add(hemi);
  const sun = new T.DirectionalLight(0xffedd5,2.45);
  sun.position.set(-22,36,3);
  sun.target.position.z=-17;
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-44,right:44,top:44,bottom:-44,far:130});
  sun.shadow.bias=-.0004;
  sun.shadow.normalBias=.034;
  scene.add(sun,sun.target);
  const C={sand:'#f3ce8e',grass:'#87aa65',leaf:'#34876e',mint:'#78b79a',dark:'#263e46',white:'#fff2cd',red:'#ef6948',yellow:'#edb84e',teal:'#408d88',wood:'#bb8355',road:'#819294',stone:'#c3b7a2'};
  const materials=new Map(), geometries=new Map();
  function material(color){
    if(typeof color!=='string')return color;
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.91,flatShading:true}));
    return materials.get(color);
  }
  const scenery=new T.LoadingManager();
  let loadedSurfaces=0,sceneryReady=false;
  scenery.onProgress=(_url,done)=>{loadedSurfaces=done};
  scenery.onLoad=()=>{sceneryReady=true};
  const textures=new T.TextureLoader(scenery);
  function surfaceTexture(name,color,frequency,strength,tint){
    const m=material(color);
    for(const [suffix,slot] of [['Diffuse','map'],['nor_gl','normalMap']]){
      textures.load('assets/materials/'+name+'-'+suffix+'.jpg',tex=>{
        tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.setScalar(frequency);
        tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
        if(slot==='map'){tex.colorSpace=T.SRGBColorSpace;m.color.set(tint)}
        m[slot]=tex;m.normalScale.setScalar(strength);m.needsUpdate=true;
      },undefined,()=>{});
    }
  }
  reportProgress(21,'Đang chuẩn bị đường chạy…');
  await afterPaint();
  function geometry(key,make){if(!geometries.has(key))geometries.set(key,make());return geometries.get(key)}
  const cube=geometry('cube',()=>new T.BoxGeometry(1,1,1));
  const rock=geometry('rock',()=>{
    const g=new T.IcosahedronGeometry(1,2),pos=g.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      const radius=1+.065*Math.sin(x*5+y*3)*Math.cos(z*4-y);
      pos.setXYZ(i,x*radius,y*radius,z*radius);
    }
    g.computeVertexNormals();
    const normals=g.attributes.normal,v=new T.Vector3(),n=new T.Vector3();
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).normalize();n.fromBufferAttribute(normals,i).lerp(v,.72).normalize();
      normals.setXYZ(i,n.x,n.y,n.z);
    }
    return g;
  });
  function mesh(geo,color,x,y,z,parent=land){
    const m=new T.Mesh(geo,material(color));m.position.set(x,y,-z);
    m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
  }
  function box(x,y,z,w,h,d,col,parent){const o=mesh(cube,col,x,y,z,parent);o.scale.set(w,h,d);return o}
  function cyl(x,y,z,rt,rb,h,col,n=12,parent){
    const key='c/'+[rt,rb,h,n].join('/');
    return mesh(geometry(key,()=>new T.CylinderGeometry(rt,rb,h,n)),col,x,y,z,parent);
  }
  function lump(x,y,z,a,b,c,col,seed=0,parent){
    const smooth=material(col);smooth.flatShading=false;const o=mesh(rock,smooth,x,y,z,parent);o.scale.set(a,b,c);o.rotation.y=seed*2.3;return o
  }
  function pole(a,b,r,col,parent){
    const u=new T.Vector3(a[0],a[1],-a[2]),v=new T.Vector3(b[0],b[1],-b[2]),delta=v.clone().sub(u);
    const o=cyl(0,0,0,r,r,1,col,8,parent);o.scale.y=delta.length();o.position.copy(u.add(v).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return o;
  }
  function lettering(x,y,z,w,h,label,back,ink,size=.60,parent=land){
    const c=document.createElement('canvas');c.width=1024;c.height=Math.max(96,Math.round(1024*h/w));
    const g=c.getContext('2d');if(back){g.fillStyle=back;g.fillRect(0,0,c.width,c.height)}
    g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';g.font='900 '+Math.floor(c.height*size)+'px Arial';g.fillText(label,c.width/2,c.height*.53,c.width*.91);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    const mat=new T.MeshBasicMaterial({map:tex,transparent:!back,depthWrite:!!back,side:T.DoubleSide});
    const o=mesh(new T.PlaneGeometry(w,h),mat,x,y,z,parent);o.castShadow=false;return o;
  }
  const shore=islandOutline;
  function coastline(points,factor,bottom,height,color){
    const pts=points.map(([x,z])=>[x*factor,(z-3)*factor+3]),sh=new T.Shape();
    const midpoint=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
    sh.moveTo(...midpoint(pts.at(-1),pts[0]));
    pts.forEach((p,i)=>sh.quadraticCurveTo(...p,...midpoint(p,pts[(i+1)%pts.length])));
    const o=mesh(new T.ExtrudeGeometry(sh,{depth:height,bevelEnabled:true,bevelSize:.23,bevelThickness:.13,bevelSegments:2,curveSegments:4}),color,0,bottom,0);
    o.rotation.x=-Math.PI/2;o.castShadow=false;return o;
  }
  coastline(shore,1.105,-1.30,.14,'#dfd7a7');
  coastline(shore,1.065,-1.02,.43,C.sand);coastline(shore,1.017,-.64,.37,'#d6b77c');coastline(shore,.99,-.34,.23,C.grass);
  const water=box(0,-1.53,520,2600,.5,1600,'#8bdaec');water.castShadow=false;
  const tide={value:0},moonDirection={value:new T.Vector3(-.66,.10,-.73).normalize()};
  water.material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{tide,nightWater,moonDirection,moonGlow:weather.moonGlow});
    shader.vertexShader='varying vec2 seaXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nseaXZ=(modelMatrix*vec4(position,1.0)).xz;');
    shader.fragmentShader='varying vec2 seaXZ;uniform float tide,nightWater,moonGlow;uniform vec3 moonDirection;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 q=seaXZ;
      float depth=smoothstep(.87,1.35,length(vec2((q.x-4.)/54.,(q.y+49.)/68.))+.06*sin(q.x*.25));
      float f=sin(q.y*4.7+sin(q.x*.79+tide*.34)*1.55+tide*1.25)+.53*sin(q.x*1.8+q.y*3.7-tide*.83);
      float sparkle=smoothstep(1.24,1.52,f);
      vec3 shallow=vec3(.21,.65,.57),deep=vec3(.09,.43,.51);
      diffuseColor.rgb=mix(shallow,deep,depth)+.055*sin(q.x*.44+q.y*.20)*sin(q.y*.33)+sparkle*mix(.21,.075,depth);
      vec3 nightSea=mix(vec3(.046,.064,.17),vec3(.012,.022,.072),depth);
      diffuseColor.rgb=mix(diffuseColor.rgb,nightSea+sparkle*vec3(.034,.050,.112),nightWater);
    `).replace('#include <opaque_fragment>',`
      vec3 reflectionRay=normalize(vec3(seaXZ.x-cameraPosition.x,cameraPosition.y+1.28,seaXZ.y-cameraPosition.z));
      float moonTrail=pow(max(0.,dot(reflectionRay,moonDirection)),135.);
      float highlight=smoothstep(.31,1.27,f)*moonTrail*moonGlow;
      outgoingLight+=highlight*vec3(.38,.49,.92)*1.55;
      #include <opaque_fragment>
    `);
  };
  const nightWater={value:0};
  // A transparent contact shadow grounds the models even on overcast faces.
  const blob=document.createElement('canvas');blob.width=blob.height=64;
  const bg=blob.getContext('2d'),grad=bg.createRadialGradient(32,32,3,32,32,32);
  grad.addColorStop(0,'rgba(39,77,55,.32)');grad.addColorStop(1,'rgba(39,77,55,0)');bg.fillStyle=grad;bg.fillRect(0,0,64,64);
  const shadowMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(blob),transparent:true,depthWrite:false});
  function shadow(x,z,a,b,y=.055){const o=mesh(geometry('shadow',()=>new T.PlaneGeometry(1,1)),shadowMat,x,y,z);o.rotation.x=-Math.PI/2;o.scale.set(a,b,1);o.castShadow=false}
  const routes=islandRoads;
  function strip(curve,width,y,col){
    const segments=Math.ceil(curve.getLength()*3);
    const points=curve.getSpacedPoints(segments),verts=[],indices=[];
    points.forEach((p,i)=>{const t=curve.getTangentAt(i/segments),n=new T.Vector3(-t.z,0,t.x).normalize().multiplyScalar(width/2);
      verts.push(p.x+n.x,y,p.z+n.z,p.x-n.x,y,p.z-n.z);
      if(i){const j=i*2;indices.push(j-2,j,j-1,j-1,j,j+1)}
    });
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(indices);geo.computeVertexNormals();
    const uv=[];for(let i=0;i<verts.length;i+=3)uv.push(verts[i],verts[i+2]);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    const m=material(col);m.side=T.DoubleSide;mesh(geo,m,0,0,0).castShadow=false;
  }
  const curves=createRoadCurves(T);
  curves.forEach((c,i)=>strip(c,roadWidths[i]+.43,.054,'#e2cf9f'));
  curves.forEach((c,i)=>strip(c,roadWidths[i],.067,C.road));
  const roadSegments=curves.flatMap((curve,i)=>{
    const points=curve.getSpacedPoints(Math.ceil(curve.getLength()*3));
    return points.slice(1).map((end,j)=>{
      const start=points[j],dx=end.x-start.x,dz=start.z-end.z;
      return {x:start.x,z:-start.z,dx,dz,length2:dx*dx+dz*dz,width:roadWidths[i]/2,roadIndex:i,fraction:(j+.5)/(points.length-1)};
    });
  });
  const roadGrid=new Map(),roadCellSize=8,indexMargin=2;
  for(const segment of roadSegments){
    const {x,z,dx,dz,width}=segment,reach=width+indexMargin;
    for(let cx=Math.floor((Math.min(x,x+dx)-reach)/roadCellSize);cx<=Math.floor((Math.max(x,x+dx)+reach)/roadCellSize);cx++){
      for(let cz=Math.floor((Math.min(z,z+dz)-reach)/roadCellSize);cz<=Math.floor((Math.max(z,z+dz)+reach)/roadCellSize);cz++){
        const key=cx+','+cz;
        if(!roadGrid.has(key))roadGrid.set(key,[]);
        roadGrid.get(key).push(segment);
      }
    }
  }
  function nearRoad(x,z,margin,exceptRoad){
    const segments=margin>indexMargin?roadSegments:roadGrid.get(Math.floor(x/roadCellSize)+','+Math.floor(z/roadCellSize));
    return segments?.some(({x:a,z:b,dx,dz,length2,width,roadIndex})=>{
      if(roadIndex===exceptRoad)return false;
      const along=T.MathUtils.clamp(((x-a)*dx+(z-b)*dz)/length2,0,1);
      return (x-a-dx*along)**2+(z-b-dz*along)**2<(width+margin)**2;
    })??false;
  }
  function addTurnKerbs(){
    const positions=[],colors=[],indices=[];
    const paint=[new T.Color('#d83b36'),new T.Color('#f8f2e5')];
    const kerbRanges=curves.map((curve,roadIndex)=>{
      const length=curve.getLength(),stripeCount=Math.ceil(length/.77),radius=roadWidths[roadIndex]/2;
      const ranges=[];
      const tangentWindow=Math.min(.24,2.5/length);
      let runStart=0,runSide=0;
      function corners(t,side){
        const point=curve.getPointAt(t),tangent=curve.getTangentAt(t);
        const dx=-tangent.z*side,dz=tangent.x*side;
        const inner=radius-.055,outer=radius+.42;
        return [point.x+dx*inner,.080,point.z+dz*inner,point.x+dx*outer,.065,point.z+dz*outer];
      }
      function finishRun(end){
        if(!runSide||end-runStart<4)return;
        ranges.push({side:runSide,start:runStart/stripeCount,end:end/stripeCount});
        let start=corners(runStart/stripeCount,runSide);
        for(let i=runStart;i<end;i++){
          const next=corners((i+1)/stripeCount,runSide),a=positions.length/3;
          const color=paint[(i-runStart)%2];
          positions.push(...start,...next);
          for(let j=0;j<4;j++)colors.push(color.r,color.g,color.b);
          if(runSide>0)indices.push(a,a+1,a+2,a+1,a+3,a+2);
          else indices.push(a,a+2,a+1,a+1,a+2,a+3);
          start=next;
        }
      }
      for(let i=1;i<stripeCount-1;i++){
        const t=(i+.5)/stripeCount;
        const before=curve.getTangentAt(Math.max(0,t-tangentWindow));
        const after=curve.getTangentAt(Math.min(1,t+tangentWindow));
        const turn=Math.atan2(before.x*after.z-before.z*after.x,before.dot(after));
        let side=Math.abs(turn)>.18?Math.sign(turn):0;
        if(side){
          // The inside edge would fold over if its radius were tighter than the kerb offset.
          const from=curve.getTangentAt(i/stripeCount),to=curve.getTangentAt((i+1)/stripeCount);
          const sweep=Math.abs(Math.atan2(from.x*to.z-from.z*to.x,from.dot(to)));
          if(sweep*(radius+.42)>length/stripeCount*.84)side=0;
        }
        if(side){
          const point=curve.getPointAt(t),tangent=curve.getTangentAt(t),offset=side*(radius+.18);
          const x=point.x-tangent.z*offset,z=-point.z-tangent.x*offset;
          if(!insideShore(x,z,.12)||nearRoad(x,z,.63,roadIndex))side=0;
        }
        if(side!==runSide){
          finishRun(i);
          runStart=i;runSide=side;
        }
      }
      finishRun(stripeCount-1);
      return ranges;
    });
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    const kerbs=mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.75}),0,0,0);
    kerbs.name='Red and white turn kerbs';kerbs.castShadow=false;
    return kerbRanges;
  }
  const kerbRanges=addTurnKerbs();
  curves.forEach((c,roadIndex)=>{
    const coastal=routes[roadIndex]===coastalRoad||routes[roadIndex]===outerRoad;
    const count=Math.floor(c.getLength()/(coastal?3.4:1.75));
    for(let i=1;i<count;i++){
      const p=c.getPointAt(i/count),t=c.getTangentAt(i/count);
      if(Math.abs(p.x)<1.6&&p.z>-1&&p.z<4)continue;
      const angle=Math.atan2(t.x,t.z);
      const westBend=routes[roadIndex]===tripletRoad;
      const westApproach=roadIndex===0||westBend||(coastal&&p.x<0&&-p.z<12);
      if(roadIndex!==7&&routes[roadIndex]!==headlandLink&&
        (!westBend||i%2===0)&&(!westApproach||!nearRoad(p.x,-p.z,.2,roadIndex))){
        box(p.x,.080,-p.z,.10,.018,coastal||westBend?1.35:.64,'#ffe8b4').rotation.y=angle;
      }
      if(coastal&&i%2===0){
        if(kerbRanges[roadIndex].some(({side,start,end})=>side===1&&i/count>=start&&i/count<=end))continue;
        const offset=roadWidths[roadIndex]/2+.35,x=p.x-t.z*offset,z=-p.z-t.x*offset;
        if(nearRoad(x,z,.31))continue;
        box(x,.24,z,.14,.45,.14,'#c8bea4').rotation.y=angle;
        box(x,.45,z,.17,.115,.17,i%4===0?C.red:C.white).rotation.y=angle;
      }
    }
  });
  for(let i=0;i<16;i++)for(let j=0;j<2;j++)box(-1.95+i*.26,.082,-8.8+j*.26,.26,.006,.26,(i+j)%2?C.white:C.dark);
  // The island road ends under the circuit selection gantry.
  for(const side of [-1,1]){
    for(let z=118;z<gpGate;z+=2){
      box(side*5.7,.4,z,.38,.72,2.02,'#d3dbdf');
      box(side*5.7,.79,z,.38,.06,2.02,z%4?'#12bfc4':C.white);
    }
    const title=gpEntrance.title.toUpperCase();
    const arrow=lettering(side*6,1.7,110.7,4.6,.95,side<0?title+'  →':'←  '+title,'#142740','#ffffff');
    arrow.rotation.y=-side*Math.PI/2;
    box(side*6,.81,110.7,.12,1.62,.12,C.dark);
    box(side*5.15,2.05,gpGate+.8,.42,4.1,.55,'#172737');
  }
  box(0,4.1,gpGate+.8,10.7,1.22,.55,'#151c2d');
  lettering(0,4.1,gpGate+.48,10.1,1.04,'TRIPLET GP  /  TRƯỜNG ĐUA','#151c2d','#fff4df',.49);
  const solidProps=[],swayingTrees=[],mapTrees=[];
  function roadsidePosition(x,z,radius){
    if(Math.abs(x-garageSite.x)<6.6+radius&&Math.abs(z-garageSite.z)<5+radius)return null;
    const clearance=radius+.24;
    if(!nearRoad(x,z,clearance))return [x,z];
    for(let distance=.45;distance<=9;distance+=.45){
      for(let i=0;i<16;i++){
        const angle=i*Math.PI/8;
        const px=x+Math.cos(angle)*distance,pz=z+Math.sin(angle)*distance;
        if(nearRoad(px,pz,clearance)||!insideShore(px,pz,Math.min(1,radius)))continue;
        if(buildingBounds.some(([a,b,rx,rz])=>Math.abs(px-a)<rx+radius&&Math.abs(pz-b)<rz+radius))continue;
        if(solidProps.some(([a,b,r])=>(px-a)**2+(pz-b)**2<(r+radius)**2))continue;
        return [px,pz];
      }
    }
    return null;
  }
  const letters=buildTripletLetters(T,scene,renderer);
  const nameApron=tripletSite;
  box(tripletSite.x,.049,tripletSite.z,nameApron.width,.063,nameApron.depth,'#34313c').rotation.y=tripletSite.angle;
  const nameMarking=new T.Group();nameMarking.position.set(tripletSite.x,0,-tripletSite.z);
  nameMarking.rotation.y=tripletSite.angle;scene.add(nameMarking);
  for(let i=0;i<26;i++)for(let j=0;j<2;j++)box(-4.55+i*.35,.082,.45+j*.22,.35,.005,.22,
    (i+j)%2?'#e6c58c':'#504450',nameMarking);
  function tree(x,z,s,style=0){
    const position=roadsidePosition(x,z,.32*s);
    if(!position)return;
    [x,z]=position;
    solidProps.push([x,z,.24*s]);
    const crown=[['#568335','#8aae41','#b1ca56'],['#287657','#46a675','#7ec489'],
      ['#bd4b70','#ed739e','#ffabc0'],['#bd5028','#ef793c','#ffb956']][style];
    mapTrees.push({x,z,size:s,tint:crown[1]});
    shadow(x,z,3.7*s,3*s);
    pole([x,0,z],[x+.09*s,1.8*s,z],.14*s,'#9c754d');
    pole([x,.82*s,z],[x-.61*s,1.58*s,z+.18*s],.085*s,'#a87e54');
    const leaves=new T.Group();leaves.position.set(x,1.2*s,-z);scene.add(leaves);
    lump(-.54*s,.82*s,.12*s,.94*s,1.05*s,.96*s,crown[0],x,leaves);
    lump(.42*s,1.03*s,0,1.13*s,1.16*s,1.09*s,crown[1],z,leaves);
    lump(.03*s,1.73*s,.13*s,.89*s,.80*s,.91*s,crown[2],x+z,leaves);
    // Small irregular clusters give the crown a broken silhouette against the sky.
    const leafCluster=geometry('leaf-cluster',()=>new T.IcosahedronGeometry(1,1));
    const clusters=new T.InstancedMesh(leafCluster,material(crown[1]),26),pose=new T.Object3D();
    for(let i=0;i<26;i++){
      const theta=i*2.39996,u=(i+.5)/26,spread=Math.sqrt(1-(2*u-1)**2);
      pose.position.set(Math.cos(theta)*spread*1.15*s,(.94+u*1.37)*s,Math.sin(theta)*spread*.94*s);
      const size=(.26+.20*rand(i+x))*s;
      pose.scale.set(size*1.22,size*.87,size);pose.rotation.set(u,theta,0);pose.updateMatrix();clusters.setMatrixAt(i,pose.matrix);
      clusters.setColorAt(i,new T.Color().setRGB(.79+u*.18,.83+u*.16,.76+u*.18));
    }
    clusters.castShadow=true;clusters.receiveShadow=true;leaves.add(clusters);
    swayingTrees.push({x,z,leaves,size:s,hit:0});
  }
  function bush(x,z,s){lump(x,.32*s,z,.67*s,.55*s,.56*s,'#6eab66',x);lump(x+.42*s,.26*s,z+.05,.49*s,.38*s,.49*s,'#87b767',z)}
  function flowers(x,z,n){for(let i=0;i<n;i++){const dx=x+(rand(i+7)-.5)*1.65,dz=z+(rand(i+21)-.5)*.85;
    pole([dx,.04,dz],[dx,.32,dz],.025,C.leaf);lump(dx,.34,dz,.12,.07,.13,i%3?C.white:'#ed9e56',i)}}
  function rockAt(x,z,s){
    const position=roadsidePosition(x,z,s*1.15);
    if(!position)return;
    [x,z]=position;
    solidProps.push([x,z,s*.64]);lump(x,s*.25,z,s,.71*s,.82*s,C.stone,z);
  }
  for(const [x,z,rx,rz] of [[-31,-5,1.25,1.1],[-25,-10,1.05,.95],[13.7,-8.1,1.35,1.1],[16.4,-2.7,1.05,1.05],[13.7,8.3,1.28,.93],[-26,10,1.2,1.0]]){
    for(let j=0;j<6;j++){
      const a=j*2.23,r=.56+rand(j+x)*.86;
      const px=x+Math.cos(a)*rx*r,pz=z+Math.sin(a)*rz*r,width=rx*(1.22-j*.11);
      if(!nearRoad(px,pz,Math.max(width,rz)*1.15+.24))lump(px,-.62+j%2*.18,pz,width,.73+rand(j+z)*.58,rz,C.stone,j);
    }
  }
  function fence(x,z,len,axis=0){const dx=Math.cos(axis),dz=Math.sin(axis);
    for(let i=0;i<=len;i++)box(x+i*1.14*dx,.46,z+i*1.14*dz,.16,.91,.17,C.white);
    for(const y of [.34,.64])pole([x,y,z],[x+len*1.14*dx,y,z+len*1.14*dz],.065,'#e3c49a')}
  function planter(x,z){box(x,.18,z,1.22,.36,.55,'#b97450');bush(x-.19,z,.61);flowers(x,z,5)}
  const windowGlass=new T.MeshStandardMaterial({color:'#438184',roughness:.36,emissive:'#ffae53',emissiveIntensity:0});
  function windowFrame(x,y,z,w,h){
    box(x,y,z,w+.18,h+.16,.13,C.white);box(x,y,z-.09,w,h,.08,windowGlass);
    box(x,y,z-.14,.07,h,.06,C.white);box(x,y,z-.14,w,.05,.06,C.white);
    box(x,y-h/2-.05,z-.11,w+.28,.10,.34,C.wood)
  }
  // A seaside studio with a tiled gable roof, shutters and a striped porch.
  function cottage(){
    const {x,z}=cottageSite;shadow(x,z,8.6,6.4);
    box(x,.17,z,6.6,.30,4.85,'#dac59d');box(x,1.52,z,5.95,2.7,4.1,'#f7e1b1');
    for(const side of [-1,1]){
      const roof=box(x,3.40,z+side*1.23,6.56,.26,2.87,'#d75b45');roof.rotation.x=side*-.45;
      for(let i=0;i<15;i++){const rib=box(x-3.11+i*.445,3.55,z+side*1.23,.072,.062,2.85,'#eb8a62');rib.rotation.x=side*-.45}
    }
    pole([x-3.28,4.05,z],[x+3.28,4.05,z],.125,'#b95641');
    box(x-1.7,3.94,z+.55,.48,1.34,.54,'#d89a72');box(x-1.7,4.62,z+.55,.64,.18,.68,C.white);
    box(x,1.22,z-2.14,1.05,2.14,.13,C.teal);windowFrame(x,1.57,z-2.22,.62,.67);
    for(const side of [-1,1]){windowFrame(x+side*1.91,1.40,z-2.10,1.15,1.1);planter(x+side*1.92,z-2.43)}
    for(let i=0;i<9;i++){const a=box(x-2+i*.50,2.41,z-2.52,.50,.12,1.02,i%2?'#e8795c':C.white);a.rotation.x=.12}
    for(const dx of [-2.26,2.26])cyl(x+dx,1.15,z-2.90,.054,.062,2.22,C.teal);
    box(x,.16,z-2.45,4.9,.25,1.28,C.wood);
    for(let i=0;i<3;i++)box(x,.095,z-3.13-i*.25,1.65,.12,.26,'#dbc19a');
    box(x+3.03,1.47,z+.30,.12,1.05,1.1,C.white);box(x+3.10,1.47,z+.30,.035,.90,.92,C.teal);
  }
  function workshop(){
    const x=5,z=16;shadow(x,z,8.5,6.2);
    box(x,.17,z,7.2,.28,5.1,'#cebd9d');box(x,1.58,z,6.6,2.83,4.46,'#edb557');
    for(let i=0;i<3;i++){
      const dx=x-2.2+2.2*i;
      box(dx,3.14,z,2.24,.20,4.83,'#4e8c8b').rotation.z=.20;
      box(dx+.95,3.10,z,.13,.46,4.55,'#478083')
    }
    box(x-1.33,1.34,z-2.26,2.64,2.2,.11,C.dark);
    for(let i=0;i<8;i++)box(x-1.33,.38+i*.23,z-2.34,2.51,.16,.08,i%2?'#7e9da0':'#90aaa7');
    windowFrame(x+1.68,1.39,z-2.28,1.76,1.15);
    box(x,2.73,z-2.40,4.15,.60,.24,'#314f58');lettering(x,2.73,z-2.54,3.96,.50,'PROJECTS',null,'#ffefbc',.77);
    // An oversized working terminal identifies the project workshop from across the island.
    box(x+.5,3.47,z,1.72,.24,1.21,C.dark);box(x+.5,3.79,z,.45,.62,.45,C.dark);
    box(x+.5,4.76,z,3.08,1.94,1.07,'#e6d6b2');box(x+.5,4.85,z-.555,2.66,1.47,.11,'#345b60');
    lettering(x+.5,4.85,z-.621,2.43,1.25,'</>',null,'#b8ead1',.77);
    for(let j=0;j<3;j++)box(x+1.44-j*.20,3.94,z-.55,.10,.09,.04,'#ce8564');
    planter(x+2.57,z-2.59);
  }
  function lighthouse(){
    const x=13,z=1.5;shadow(x,z,5.2,5.1);
    cyl(x,.17,z,1.83,1.96,.32,'#d5c5a4',16);
    const widths=[1.33,1.21,1.08,.97,.85];
    for(let i=0;i<4;i++)cyl(x,.32+.64+i*1.28,z,widths[i+1],widths[i],1.28,i%2===0?C.white:'#d8664f',16);
    cyl(x,5.50,z,1.30,1.24,.25,C.dark,16);cyl(x,6.13,z,.76,.78,1.07,'#9ed7c0',10);
    for(let i=0;i<8;i++){const a=i*Math.PI/4;cyl(x+.76*Math.cos(a),6.11,z+.76*Math.sin(a),.045,.045,1.14,C.dark,5)}
    cyl(x,6.89,z,.11,1.14,.60,'#d35945',12);cyl(x,7.33,z,.065,.065,.46,C.dark,8);
    for(let i=0;i<12;i++){const a=i*Math.PI/6,b=(i+1)*Math.PI/6;
      const p=[x+1.22*Math.cos(a),6.01,z+1.22*Math.sin(a)];
      pole([p[0],5.6,p[2]],p,.035,C.dark);pole(p,[x+1.22*Math.cos(b),6.01,z+1.22*Math.sin(b)],.032,C.dark)}
    box(x,1.02,z-1.21,.84,1.44,.24,C.teal);box(x,3.49,z-.98,.38,.62,.13,C.dark);
    box(x,2.04,z-1.29,2.41,.55,.12,C.dark);lettering(x,2.04,z-1.37,2.28,.48,'CONNECT',null,'#ffefc5',.79);
  }
  cottage();workshop();lighthouse();
  // The same tiny badges are used on the shutters and the selector.
  const garageDoors=[];
  function buildGarage(){
    const {x,z}=garageSite,wall='#182334',trim=new T.MeshBasicMaterial({color:'#62ffda'});
    shadow(x,z,13.5,7);
    box(x,.064,z-1.7,13,.055,10.4,'#687581');
    box(x,1.81,z+.26,12.8,3.52,6,wall);
    box(x,3.77,z+.23,13.1,.47,6.55,'#e8ebdd');
    box(x,3.48,z-2.87,13,.12,.22,trim);
    box(x,3.98,z-3,5.9,1.05,.22,wall);
    lettering(x,3.98,z-3.13,5.53,.79,'GARAGE',null,'#b2ffea',.8);
    const buttons=document.querySelectorAll('[data-vehicle]');
    const bayWidth=12.6/buttons.length;
    buttons.forEach((button,i)=>{
      const bay=x+(i-(buttons.length-1)/2)*bayWidth;
      const badge=garageBadge(button.dataset.vehicle,()=>{texture.needsUpdate=true});
      button.append(badge);
      const texture=new T.CanvasTexture(badge);texture.colorSpace=T.SRGBColorSpace;
      const face=new T.MeshBasicMaterial({map:texture,transparent:true});
      box(bay,1.54,z-2.79,bayWidth-.19,2.84,.11,'#26364a');
      const logo=mesh(new T.PlaneGeometry(bayWidth*.74,bayWidth*.49),face,bay,1.6,z-2.86);
      logo.castShadow=false;
      garageDoors.push({logo,button});
      box(bay,3.07,z-2.84,bayWidth-.26,.048,.14,trim);
      lettering(bay,3.28,z-2.94,1.5,.32,'0'+(i+1),null,'#ffffff',.86);
      for(const side of [-1,1])box(bay+side*(bayWidth/2-.16),.099,z-4.55,.055,.009,3.28,'#f5edcf');
    });
    for(let j=0;j<36;j++)for(let row=0;row<2;row++)
      box(x+(j-17.5)*.35,.101,z-6.4+row*.23,.35,.01,.23,(j+row)%2?wall:'#f3f4ec');
  }
  buildGarage();
  reportProgress(29,'Đang dựng các trạm…');
  await afterPaint();
  function palm(x,z,s,angle){
    const position=roadsidePosition(x,z,.44*s);
    if(!position)return;
    [x,z]=position;
    mapTrees.push({x,z,size:s,tint:'#54a677',palm:true});
    solidProps.push([x,z,.19*s]);
    const tx=x+.40*s*Math.cos(angle),tz=z+.40*s*Math.sin(angle);
    shadow(x,z,3*s,2.4*s);
    for(let i=0;i<6;i++){
      const u=i/6,v=(i+1)/6;
      pole([x+(tx-x)*u*u,3.5*s*u,z+(tz-z)*u*u],[x+(tx-x)*v*v,3.5*s*v,z+(tz-z)*v*v],s*(.18-.067*u),i%2?'#ae8151':'#c39761')
    }
    for(let i=0;i<9;i++){
      const a=i*2.4+angle,dy=i%2?.2:.55,L=(i%2?2:1.55)*s;
      const vertices=[],indices=[];
      for(let j=0;j<=5;j++){
        const u=j/5,d=L*u,b=.40*s*Math.sin(Math.PI*u),y=3.5*s+s*(Math.sin(Math.PI*u)*.58-u*dy);
        const px=tx+Math.cos(a)*d,pz=tz+Math.sin(a)*d;
        vertices.push(px+Math.sin(a)*b,y-b*.4,-pz+Math.cos(a)*b,px,y,-pz,px-Math.sin(a)*b,y-b*.4,-pz-Math.cos(a)*b);
        if(j){let k=j*3;indices.push(k-3,k,k-2,k-2,k,k+1,k-2,k+1,k-1,k-1,k+1,k+2)}
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();
      const m=material(i%2?C.leaf:'#64aa76');m.side=T.DoubleSide;mesh(g,m,0,0,0);
    }
    for(let i=0;i<3;i++)lump(tx+Math.cos(i*2)*.19*s,3.4*s,tz+Math.sin(i*2)*.20*s,.18*s,.22*s,.17*s,'#947444',i)
  }
  // Small hummocks break up the flat horizon behind the studio and the workshop.
  for(const [x,z,a,b,c] of [[-6.8,16,2.8,1.1,2.0],[-8.8,15,2.0,.72,1.65],[7.8,18.3,2.22,1.1,1.65],[10.1,6.7,1.8,.7,1.3]]){
    const position=roadsidePosition(x,z,Math.max(a,c)*1.1);
    if(position)lump(position[0],-.21,position[1],a,b,c,'#92bc76',x);
  }
  function bench(x,z){
    const position=roadsidePosition(x,z,1.04);
    if(!position)return;
    [x,z]=position;
    for(const dx of [-.67,.67]){box(x+dx,.30,z,.15,.60,.62,C.dark);box(x+dx,.68,z+.26,.11,.8,.10,C.dark)}
    for(let j=0;j<3;j++)box(x,.56,z-.25+j*.24,1.90,.11,.17,C.wood);
    for(let j=0;j<2;j++)box(x,.8+j*.20,z+.28,1.9,.16,.1,'#c89464')
  }
  const treeList=[[-23.4,9.5,1.19,0],[-24.8,7.8,.80,1],[-7.2,15.8,1.23,1],[-6,16.8,.88,0],[-2.5,14.3,1.11,2],[1.9,18.65,1.04,1],[8.4,17.4,1.24,0],[9.4,16.3,.87,1],[5.6,6.1,.96,2],[7,6.6,.81,0],[-27,1.8,.88,2]];
  treeList.forEach(p=>tree(...p));
  for(const p of [[-23,-8,.95,.3],[-27,-7,1.12,2.6],[4.1,-10,.92,1.4],[14.4,-3.3,.86,3.2],[10,8.4,1.07,2],[-29.8,-1,.85,.4]])palm(...p);
  for(const p of [[-11.2,10.6,1],[-5,13.8,.88],[8.3,14,.71],[6.6,5.4,.90],[-22.5,-6,.82],[11.7,5,.97],[-23,2,.63],[-26,3,.92]])bush(...p);
  for(const p of [[-5.6,8.3,9],[-10.4,7.5,7],[6.1,6.5,10],[5.8,14.3,8],[-12,.55,9],[10.8,.9,8],[-7,.7,9]])flowers(...p);
  for(const p of [[-22.5,-5.6,.92],[-23.5,-6.2,.54],[15.6,3.6,.98],[15.4,4.5,.61],[-9,14,.65],[2.8,-12.5,.49],[-26,-1,.46]])rockAt(...p);
  for(const p of [[21,7,1.16,1],[21,22,1.23,1],[21,34,1.33,2],[15,40,1.55,1],[7,43,1.18,0],[-3,41,1.26,2],[-8,34,1.45,1],[-11,26,1.29,0],[-9,19,1.10,1]])tree(...p);
  for(const [x,z,size] of [[30,11,1.2],[30,26,1.4],[28,42,1.7],[19,51,1.3],[-12,47,1.25],[-19,37,1.6],[-20,28,1.0]]){
    rockAt(x,z,size);rockAt(x+.9,z+.8,size*.65);bush(x-.7,z-.8,size*.85);
  }
  fence(-11,9,2,Math.PI/2);fence(1.2,14,2,Math.PI/2);fence(10.7,1.6,3,Math.PI/2);
  bench(-25,.1);bench(6.8,9.8);
  const {rotor}=buildCoastalExpansion(T,scene,{
    box,cyl,lump,pole,palm,bench,fence,windowFrame,lettering,shadow,mesh,geometry,solidProps,nearRoad,roadsidePosition,mapTrees
  });
  const interactions=buildIslandInteractions(T,scene,renderer);
  const contactCourt={x:8.2,z:-7.4,width:8.4,depth:4.08,angle:0};
  const scenicPaving=[{x:44,z:92,width:11.7,depth:5.4,angle:-.22},{x:-32.5,z:96.3,width:7.7,depth:6.2,angle:.23}];
  const grassClearances=[contactCourt,nameApron,{x:garageSite.x,z:garageSite.z-2,width:13.4,depth:10,angle:0},...scenicPaving,...interactionAreas];
  function islandSurface(x,z){
    if(interactionAreas.some(area=>distanceToArea(x,z,area)<.12))return .125;
    if(Math.abs(x-garageSite.x)<6.6&&Math.abs(z-garageSite.z+1.7)<5.3)return .093;
    if(((x-36)/10.5)**2+((z-69)/8.4)**2<1)return .09;
    if(distanceToArea(x,z,nameApron)<.12)return .081;
    if(scenicPaving.some(area=>distanceToArea(x,z,area)<.12))return .075;
    if(((x-48)/10.2)**2+((z-22)/7.2)**2<1)return .073;
    let surface=.02;
    const local=roadGrid.get(Math.floor(x/roadCellSize)+','+Math.floor(z/roadCellSize));
    if(local)for(const r of local){
      const px=x-r.x,pz=z-r.z,t=T.MathUtils.clamp((px*r.dx+pz*r.dz)/r.length2,0,1);
      const distance=Math.hypot(px-t*r.dx,pz-t*r.dz);
      const edge=distance-r.width;
      if(edge>.6)continue;
      const road=T.MathUtils.lerp(.067,.054,T.MathUtils.smoothstep(edge,.1,.27));
      surface=Math.max(surface,T.MathUtils.lerp(road,.02,T.MathUtils.smoothstep(edge,.3,.55)));
      if(edge>-.22&&edge<.48){
        const side=Math.sign(r.dz*px-r.dx*pz);
        if(kerbRanges[r.roadIndex].some(k=>k.side===side&&r.fraction>=k.start&&r.fraction<=k.end))
          surface=Math.max(surface,.08-.015*T.MathUtils.smoothstep(edge,0,.44));
      }
    }
    return surface;
  }
  function nearPaving(x,z,margin){
    return nearRoad(x,z,margin)||grassClearances.some(area=>Math.abs(x-area.x)<7&&Math.abs(z-area.z)<7&&distanceToArea(x,z,area)<margin);
  }
  const grass=createIslandGrass(T,scene,nearPaving);
  // A small inland pond and the timber pier give the coast two distinct elevations.
  const pondDisc=cyl(pond.x,.055,pond.z,1,1,.065,'#59bcb6',24);pondDisc.scale.set(pond.rx,1,pond.rz);
  for(let i=0;i<11;i++){const a=i*1.67,r=rand(i+51)*.71;
    box(pond.x+Math.cos(a)*pond.rx*r,.10,pond.z+Math.sin(a)*pond.rz*r,.19+rand(i)*.34,.014,.040,'#bee0bd')}
  for(let i=0;i<5;i++){const a=i*2.3;cyl(pond.x+Math.cos(a)*1.9,.12,pond.z+Math.sin(a)*.92,.21,.21,.035,'#87b879',8)}
  function pier(x,z){
    for(let i=0;i<15;i++)box(x,-.16,z-i*.38,2.08,.19,.355,i%3?'#ba8b60':'#ce9e71');
    for(let i=0;i<4;i++)for(const side of [-1,1]){
      const zz=z-i*1.61; cyl(x+side*.93,-.69,zz,.13,.15,2.35,'#af7e50',9);
      cyl(x+side*.93,.42,zz,.14,.14,.08,C.white,9);
      if(i<3){const xx=x+side*.93;pole([xx,.31,zz],[xx,.13,zz-.80],.038,C.white);pole([xx,.13,zz-.80],[xx,.31,zz-1.61],.038,C.white)}
    }
  }
  pier(-3,-12.0);
  const boat=new T.Group();scene.add(boat);
  const hull=lump(0,0,0,.98,.49,2.03,C.red,.2,boat);hull.rotation.y=0;
  lump(0,.19,0,.84,.24,1.75,C.white,0,boat);box(0,.36,-.03,.79,.16,1.28,C.wood,boat);
  cyl(0,2.03,.1,.047,.063,3.7,'#a88565',8,boat);
  function sail(pts,col){const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3));geometry.computeVertexNormals();let m=material(col);m.side=T.DoubleSide;mesh(geometry,m,0,0,0,boat)}
  sail([[.01,3.85,-.09],[.03,.68,-.09],[.52,.78,1.52]],C.white);
  sail([[.01,3.42,-.19],[.01,.75,-.17],[-.33,.74,-1.35]],'#e88662');
  boat.rotation.y=-.38;boat.position.set(-5.6,-.94,16);
  const buoys=[];
  for(const [x,z] of [[-8.4,-15.8],[2.8,-16.3],[17.5,-7.7],[14.6,13.2],[66,20],[65,30],[63,44],[57,108],[-53,78]]){
    const g=new T.Group();g.position.set(x,-.95,-z);scene.add(g);buoys.push(g);
    cyl(0,0,0,.22,.42,.59,C.red,10,g);cyl(0,.33,0,.13,.21,.15,C.white,10,g)
  }
  for(let i=0;i<200;i++){
    const x=rand(i+3)*86-43,z=rand(i+910)*76-36;
    if(Math.hypot(x/17,(z-3)/20)<.97)continue;
    const o=box(x,-1.262,z,.36+rand(i+13)*1.52,.018,.046,i%3?'#b3e5d9':'#d4ecda');o.castShadow=false;
  }
  box(contactCourt.x,.046,contactCourt.z,contactCourt.width,.067,contactCourt.depth,'#625769');
  const movableMeshes=playProps.map(p=>{
    const group=new T.Group();scene.add(group);
    if(p.type==='cone'){
      box(0,.09,0,.69,.14,.69,'#414954',group);
      cyl(0,.34,0,.17,.28,.38,C.red,14,group);
      cyl(0,.60,0,.11,.17,.16,C.white,14,group);
      cyl(0,.80,0,.035,.11,.24,C.red,14,group);
    }else if(p.type==='crate'){
      box(0,.44,0,.90,.85,.90,C.wood,group);
      for(const h of [.16,.73])box(0,h,0,.94,.10,.94,'#9b6a48',group);
      for(const side of [-1,1])box(side*.46,.44,0,.045,.085,1.03,'#e7ba7c',group).rotation.x=.60;
    }else{
      for(let j=0;j<8;j++){
        const geo=new T.SphereGeometry(.43,6,14,j*Math.PI/4,Math.PI/4);
        mesh(geo,[C.red,C.white,C.teal,C.yellow][j%4],0,0,0,group);
      }
    }
    return group;
  });
  const plumeCanvas=document.createElement('canvas');plumeCanvas.width=plumeCanvas.height=64;
  const paint=plumeCanvas.getContext('2d');
  const cloud=paint.createRadialGradient(32,32,3,32,32,32);
  cloud.addColorStop(0,'rgba(218,205,178,.68)');cloud.addColorStop(.44,'rgba(182,164,140,.42)');cloud.addColorStop(1,'rgba(166,158,147,0)');
  paint.fillStyle=cloud;paint.fillRect(0,0,64,64);
  const dustMaterial=new T.MeshBasicMaterial({map:new T.CanvasTexture(plumeCanvas),transparent:true,depthWrite:false,side:T.DoubleSide});
  const flareCanvas=document.createElement('canvas');flareCanvas.width=flareCanvas.height=96;
  const fx=flareCanvas.getContext('2d'),heat=fx.createRadialGradient(48,48,0,48,48,48);
  heat.addColorStop(0,'#fff2b2');heat.addColorStop(.28,'#ffd053');heat.addColorStop(.54,'rgba(255,130,32,.82)');heat.addColorStop(1,'rgba(245,78,15,0)');
  fx.fillStyle=heat;fx.fillRect(0,0,96,96);
  const flareMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(flareCanvas),transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,side:T.DoubleSide});
  const burstLight=new T.PointLight(0xff9842,0,6);scene.add(burstLight);
  const particleTypes={
    flare:[new T.PlaneGeometry(1,1),flareMat],
    wood:[cube,material('#b67b45')],spark:[rock,new T.MeshBasicMaterial({color:'#ffba4b',toneMapped:false})],
    smoke:[new T.PlaneGeometry(1,1),dustMaterial],ring:[new T.RingGeometry(.92,1,32),new T.MeshBasicMaterial({color:'#ffc876',transparent:true,opacity:.52,depthWrite:false,side:T.DoubleSide})]
  };
  const particleBatches={};
  for(const [name,[geo,mat]] of Object.entries(particleTypes)){
    const batch=new T.InstancedMesh(geo,mat,128);batch.count=0;batch.frustumCulled=false;
    batch.castShadow=name==='wood';batch.receiveShadow=name==='wood';scene.add(batch);particleBatches[name]=batch;
  }
  const particlePose=new T.Object3D();
  function drawDebris(){
    burstLight.intensity=0;for(const batch of Object.values(particleBatches))batch.count=0;
    for(const d of debris){
      const batch=particleBatches[d.kind],age=1-d.life/d.maxLife,fade=Math.min(1,d.life*5);
      particlePose.position.set(d.x,d.y,-d.z);particlePose.rotation.set(d.angle,d.angle*.6,d.angle*.3);
      if(d.kind==='flare'){
        particlePose.quaternion.copy(camera.quaternion);
        particlePose.scale.setScalar(d.size*2.5*Math.sin(Math.PI*age));
        burstLight.position.copy(particlePose.position);burstLight.intensity=7*(1-age);
      }
      if(d.kind==='wood')particlePose.scale.set(d.size*2.3*fade,d.size*.40*fade,d.size*.72*fade);
      if(d.kind==='spark')particlePose.scale.setScalar(d.size*(1-age));
      if(d.kind==='smoke'){particlePose.quaternion.copy(camera.quaternion);particlePose.scale.setScalar((.42+age*1.8)*fade)}
      if(d.kind==='ring'){particlePose.rotation.set(-Math.PI/2,0,0);particlePose.scale.setScalar(.3+age*2.35)}
      particlePose.updateMatrix();batch.setMatrixAt(batch.count++,particlePose.matrix);
    }
    for(const batch of Object.values(particleBatches)){
      batch.visible=batch.count>0;
      if(batch.visible)batch.instanceMatrix.needsUpdate=true;
    }
  }
  const gulls=[];
  for(let i=0;i<4;i++){
    const bird=new T.Group();scene.add(bird);
    lump(0,0,0,.10,.10,.36,C.white,0,bird);
    const wings=[-1,1].map(sign=>{
      const wing=new T.Group();bird.add(wing);
      pole([0,0,0],[sign*.39,.14,-.09],.065,C.white,wing);
      pole([sign*.39,.14,-.09],[sign*.68,.08,-.19],.042,C.dark,wing);
      return wing;
    });
    gulls.push({bird,wings});
  }
  const rings=[];
  for(const [x,z] of [[-5.6,-16],[2.8,-16.3],[17.5,-7.7],[-8.4,-15.8]]){
    const ring=mesh(geometry('ripple',()=>new T.RingGeometry(.91,1,36)),new T.MeshBasicMaterial({color:'#ecfff4',transparent:true,opacity:.45,depthWrite:false}),x,-1.245,z,scene);
    ring.rotation.x=-Math.PI/2;ring.castShadow=false;rings.push(ring);
  }
  const lamp=mesh(geometry('lamp',()=>new T.SphereGeometry(.40,16,10)),new T.MeshBasicMaterial({color:'#fff9b0'}),13,6.19,1.5,scene);
  const lens=new T.Group();lens.position.set(13,6.19,-1.5);scene.add(lens);
  const flashMat=new T.MeshBasicMaterial({color:'#fff6ad',transparent:true,opacity:.12,depthWrite:false,side:T.DoubleSide});
  const beam=mesh(new T.ConeGeometry(.55,3.5,16,1,true),flashMat,0,0,1.8,lens);beam.rotation.x=-Math.PI/2;beam.castShadow=false;
  const flagWidth=1.35,flagHeight=.9,flagTop=2.28;
  pole([2.25,0,-5.9],[2.25,flagTop,-5.9],.06,C.wood,scene).name='Vietnam flagpole';
  const flagGeometry=new T.PlaneGeometry(flagWidth,flagHeight,16,3);flagGeometry.translate(flagWidth/2,0,0);
  const flagArt=document.createElement('canvas');flagArt.width=768;flagArt.height=512;
  const flagBrush=flagArt.getContext('2d'),starRadius=flagArt.width/5;
  flagBrush.fillStyle='#da251d';flagBrush.fillRect(0,0,flagArt.width,flagArt.height);
  flagBrush.translate(flagArt.width/2,flagArt.height/2);
  flagBrush.fillStyle='#ffff00';flagBrush.beginPath();
  for(let i=0;i<10;i++){
    const angle=i*Math.PI/5-Math.PI/2,radius=starRadius*(i%2?.381966:1);
    const x=Math.cos(angle)*radius,y=Math.sin(angle)*radius;
    if(i)flagBrush.lineTo(x,y);else flagBrush.moveTo(x,y);
  }
  flagBrush.closePath();flagBrush.fill();
  const flagTexture=new T.CanvasTexture(flagArt);
  flagTexture.colorSpace=T.SRGBColorSpace;flagTexture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const flagMaterial=new T.MeshStandardMaterial({map:flagTexture,roughness:.92,side:T.DoubleSide});
  mesh(flagGeometry,flagMaterial,2.25,flagTop-flagHeight*.5-.025,-5.9,scene).name='Vietnam flag';
  function bump(x,z,speed){
    for(const tree of swayingTrees)if(Math.hypot(tree.x-x,tree.z-z)<2.0)tree.hit=Math.min(.36,speed*.045);
  }
  function animateWorld(dt,t){
    const calm=reduced.matches,sec=t*.001;drawDebris();
    tide.value=calm?0:sec;
    interactions.update(hovered?.userData.area,nearbyArea,sec,calm);
    movableMeshes.forEach((m,i)=>{
      const p=playProps[i];m.visible=!p.broken;m.position.set(p.x,.11+p.y+(p.type==='ball'?p.radius:0),-p.z);
      m.rotation.set(p.roll,p.yaw,p.tilt);
    });
    swayingTrees.forEach(tree=>{
      tree.hit*=Math.exp(-dt*3.6);
      tree.leaves.rotation.z=(calm?0:(.016+weather.wind*.061)*Math.sin(sec*1.55+tree.x))+(calm?0:tree.hit*Math.sin(sec*28));
    });
    buoys.forEach((g,i)=>{g.position.y=-.95+(calm?0:.12*Math.sin(sec*1.92+i));g.rotation.z=calm?0:.095*Math.sin(sec*1.54+i)});
    lens.rotation.y=calm?.83:sec*.89;
    gulls.forEach(({bird,wings},i)=>{
      const angle=(calm?.5:sec*.19)+i*.43;
      bird.position.set(3+Math.cos(angle)*15+i*.65,6.6+i*.26+Math.sin(angle*3)*.46,-4+Math.sin(angle)*14);
      bird.rotation.y=-angle;bird.rotation.z=.17;
      wings.forEach((wing,j)=>wing.rotation.z=(j?1:-1)*(calm?.1:Math.sin(sec*4.8+i)*.30));
    });
    rings.forEach((ring,i)=>{
      const phase=calm?.42:(sec*.34+i*.31)%1;ring.scale.setScalar(.32+phase*1.2);ring.material.opacity=.48*(1-phase);
    });
    const points=flagGeometry.attributes.position;
    for(let i=0;i<points.count;i++){
      const u=points.getX(i)/flagWidth,edge=T.MathUtils.smoothstep(u,.52,1);
      const phase=calm?1:sec*4.6;
      const centerRipple=Math.sin(2*Math.PI*u)*.034*Math.sin(phase-u*5.8);
      points.setZ(i,centerRipple+edge*(.11+weather.wind*.15)*Math.sin(phase-u*5.8));
    }
    points.needsUpdate=true;
    const glow=calm?.66:.58+.38*Math.cos(sec*1.62);lamp.scale.setScalar(.75+glow*.34);
  }
  reportProgress(36,'Đang tối ưu cảnh 3D…');
  await afterPaint();
  // Group repeated static primitives into instanced draws, including the roadside details.
  const batches=new Map(), plainMaterials=new Set(materials.values());
  for(const color of [C.grass,C.stone,C.road])plainMaterials.delete(material(color));
  plainMaterials.delete(water.material);
  // Different primitives in the same patch of scenery can share a draw using vertex colors.
  const solidPaint=new Map();
  function batchSolids(parent){
    const patches=new Map();
    for(const mesh of parent.children){
      if(!mesh.isMesh||mesh.isInstancedMesh||mesh.geometry===rock||!plainMaterials.has(mesh.material))continue;
      const tile=parent===land?[Math.floor(mesh.position.x/10),Math.floor(mesh.position.z/10)]:[];
      const key=[...tile,mesh.castShadow,mesh.receiveShadow,mesh.material.flatShading].join('/');
      if(!patches.has(key))patches.set(key,[]);
      patches.get(key).push(mesh);
    }
    for(const patch of patches.values()){
      if(patch.length<2)continue;
      const positions=[],normals=[],colors=[],indices=[],p=new T.Vector3(),n=new T.Vector3(),normalMatrix=new T.Matrix3();
      for(const mesh of patch){
        mesh.updateMatrix();normalMatrix.getNormalMatrix(mesh.matrix);
        const geo=mesh.geometry,base=positions.length/3,c=mesh.material.color;
        for(let i=0;i<geo.attributes.position.count;i++){
          p.fromBufferAttribute(geo.attributes.position,i).applyMatrix4(mesh.matrix);positions.push(p.x,p.y,p.z);
          n.fromBufferAttribute(geo.attributes.normal,i).applyNormalMatrix(normalMatrix);normals.push(n.x,n.y,n.z);
          colors.push(c.r,c.g,c.b);
        }
        const count=geo.index?geo.index.count:geo.attributes.position.count;
        for(let i=0;i<count;i++)indices.push(base+(geo.index?geo.index.getX(i):i));
        parent.remove(mesh);
      }
      const first=patch[0],flat=first.material.flatShading;
      if(!solidPaint.has(flat)){
        const mat=first.material.clone();mat.color.set(0xffffff);mat.vertexColors=true;mat.envMapIntensity=.24;solidPaint.set(flat,mat);
      }
      const merged=new T.BufferGeometry();
      for(const [key,values] of [['position',positions],['normal',normals],['color',colors]])merged.setAttribute(key,new T.Float32BufferAttribute(values,3));
      merged.setIndex(indices);merged.computeBoundingSphere();
      const groupMesh=new T.Mesh(merged,solidPaint.get(flat));groupMesh.castShadow=first.castShadow;groupMesh.receiveShadow=first.receiveShadow;parent.add(groupMesh);
    }
  }
  for(const parent of [land,boat,...movableMeshes,...buoys,...gulls.flatMap(g=>[g.bird,...g.wings])])batchSolids(parent);
  for(const o of [...land.children]){
    if(!o.isMesh || o.material.transparent)continue;
    const tint=plainMaterials.has(o.material);
    const tile=[Math.floor(o.position.x/16),Math.floor(o.position.z/16)];
    const k=[...tile,o.geometry.uuid,tint?'tint'+o.material.flatShading:o.material.uuid,o.castShadow,o.receiveShadow].join('/');
    if(!batches.has(k))batches.set(k,[]);batches.get(k).push(o);
  }
  for(const batch of batches.values()){
    if(batch.length<2)continue;
    const first=batch[0],tint=plainMaterials.has(first.material);
    const mat=tint?first.material.clone():first.material;
    if(tint){mat.color.set(0xffffff);mat.envMapIntensity=.24}
    const inst=new T.InstancedMesh(first.geometry,mat,batch.length);
    batch.forEach((o,i)=>{o.updateMatrix();inst.setMatrixAt(i,o.matrix);if(tint)inst.setColorAt(i,o.material.color);land.remove(o)});
    inst.castShadow=first.castShadow;inst.receiveShadow=first.receiveShadow;inst.computeBoundingSphere();land.add(inst);
  }
  const car=new T.Group();scene.add(car);
  // Cache shadows from stationary scenery. The moving car has its own contact shadow.
  for(const group of [...movableMeshes,...gulls.map(g=>g.bird),boat,...buoys]){
    group.traverse(o=>{o.castShadow=false});
  }
  const garageOrbit=-Math.PI-.62;
  let carReady=false,inspect=false,orbit=garageOrbit,elevation=.29,zoom=1;
  const touchControls=createMobileDrive(canvas,{
    T,scene,camera,
    canDrive:()=>!loading&&!inspect&&!panel.open&&!settings.open&&!weatherMenu.open,
    onDrive:begin,
    onRelease(){if(enabled&&engine?.context.state!=='running')initAudio()}
  });
  const contacts=new Map();
  let gt3=null,cockpit=null,preview=null,choosingCar=false;

  surfaceTexture('grass',C.grass,.17,.17,'#c1d890');
  surfaceTexture('asphalt',C.road,.39,.48,'#e1eaf0');
  surfaceTexture('stone',C.stone,1.4,.79,'#e7e2d5');
  function fallbackReflection(){
    const skyCanvas=document.createElement('canvas');skyCanvas.width=512;skyCanvas.height=256;
    const sky=skyCanvas.getContext('2d'),skyGradient=sky.createLinearGradient(0,0,0,256);
    for(const [at,color] of [[0,'#8abade'],[.34,'#deedf4'],[.47,'#fffae9'],[.52,'#677d72'],[.64,'#667d70'],[1,'#88887c']])skyGradient.addColorStop(at,color);
    sky.fillStyle=skyGradient;sky.fillRect(0,0,512,256);
    for(const [x,y,rx,ry] of [[72,69,56,8],[249,83,77,11],[471,53,33,6]]){
      sky.fillStyle='#fffdf4';sky.beginPath();sky.ellipse(x,y,rx,ry,0,0,Math.PI*2);sky.fill();
    }
    const skyTexture=new T.CanvasTexture(skyCanvas);skyTexture.mapping=T.EquirectangularReflectionMapping;skyTexture.colorSpace=T.SRGBColorSpace;
    const generator=new T.PMREMGenerator(renderer),reflection=generator.fromEquirectangular(skyTexture);
    skyTexture.dispose();generator.dispose();
    return reflection;
  }
  let lightProbe=null;
  const reflectiveMaterials=new Set();
  function useReflection(probe){
    lightProbe=probe;
    scene.environment=probe.texture;
    for(const m of materials.values())if(m.isMeshStandardMaterial)m.envMapIntensity=.24;
    for(const m of reflectiveMaterials){m.envMap=probe.texture;m.needsUpdate=true}
  }
  new T.RGBELoader(scenery).load('assets/materials/coast-light.hdr',hdr=>{
    hdr.mapping=T.EquirectangularReflectionMapping;
    const pmrem=new T.PMREMGenerator(renderer);
    useReflection(pmrem.fromEquirectangular(hdr));
    hdr.dispose();pmrem.dispose();
  },undefined,()=>useReflection(fallbackReflection()));
  const loader=new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder);
  const models=new Map();
  let failed=false,revision=0,queue=Promise.resolve(),pending;
  async function vehicleBytes(id,signal){
    if(id==='rb22'&&location.protocol!=='file:'&&quality!=='high'){
      try{
        const response=await fetch('assets/models/rb22-lite.glb',{signal});
        if(response.ok){
          const buffer=await response.arrayBuffer(),header=new DataView(buffer);
          if(header.getUint32(0,true)===0x46546c67&&header.getUint32(8,true)===buffer.byteLength)return buffer;
        }
      }catch(error){if(signal.aborted)throw error}
    }
    const key=id+'Asset',script=document.createElement('script');
    script.src=id==='gt3'?$('gt3Preload').href:id==='sf26'?$('sf26Preload').href:'assets/models/'+id+'.js';
    try{
      await new Promise((resolve,reject)=>{
        script.onload=resolve;script.onerror=reject;document.head.append(script);
      });
      signal.throwIfAborted();
      const encoded=window[key],pieces=[];
      for(let i=0;i<encoded.length;i+=2097152){
        const chunk=encoded.slice(i,i+2097152);
        if(Uint8Array.fromBase64)pieces.push(Uint8Array.fromBase64(chunk));
        else{
          const raw=atob(chunk),data=new Uint8Array(raw.length);
          for(let j=0;j<raw.length;j++)data[j]=raw.charCodeAt(j);
          pieces.push(data);
        }
        if(i%8388608===0){await new Promise(resolve=>setTimeout(resolve,0));signal.throwIfAborted()}
      }
      const blob=new Blob(pieces);
      if(id!=='gt3'&&id!=='rb22')return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      return blob.arrayBuffer();
    }finally{delete window[key];script.remove()}
  }
  function releaseModel(rig){
    rig.root.removeFromParent();
    rig.rearView?.dispose?.();
    const textures=new Set(),materials=new Set();
    rig.root.traverse(o=>{
      o.geometry?.dispose();
      if(o.material)materials.add(o.material);
    });
    for(const m of materials){
      reflectionLevels.delete(m);
      for(const value of Object.values(m))if(value?.isTexture&&!value.isRenderTargetTexture&&value!==scene.environment)textures.add(value);
      m.dispose();
    }
    for(const map of textures){map.dispose();map.image?.close?.()}
  }
  function trimModels(keep){
    // Keep the committed car for Escape. The small Porsche rig owns the shared cockpit.
    for(const [id,rig] of models)if(id!=='gt3'&&id!==state.vehicle&&id!==keep){
      releaseModel(rig);models.delete(id);
    }
  }
  async function loadCar(id,signal){
    signal.throwIfAborted();
    if(models.has(id))return;
    const bytes=await vehicleBytes(id,signal);
    signal.throwIfAborted();
    const gltf=await loader.parseAsync(bytes,'');
    await afterPaint();
    if(signal.aborted){releaseModel({root:gltf.scene});signal.throwIfAborted()}
    let rig;
    if(id==='gt3'){
      gt3=buildIslandGT3(gltf.scene,lightProbe?.texture??null);
      gt3.holder.traverse(o=>{o.castShadow=false});
      car.add(gt3.holder);
      for(const mat of gt3.materials)reflectiveMaterials.add(mat);
      rig={root:gt3.holder};
    }else rig=id==='amg'?createAMG(T,car,gltf.scene,scene):createFormulaCar(T,car,scene,gltf.scene,id);
    rig.root.visible=false;
    // Stage uploads across frames so changing cars doesn't block on every texture at once.
    if(id!=='gt3'){
      const textures=new Set();
      rig.root.traverse(o=>{
        if(o.material)for(const map of Object.values(o.material)){
          if(map?.isTexture&&!map.isRenderTargetTexture&&map.image)textures.add(map);
        }
      });
      let start=performance.now();
      for(const map of textures){
        if(signal.aborted){releaseModel(rig);signal.throwIfAborted()}
        renderer.initTexture(map);
        if(performance.now()-start>5){
          await new Promise(requestAnimationFrame);
          start=performance.now();
        }
      }
      if(signal.aborted){releaseModel(rig);signal.throwIfAborted()}
    }
    if(reflectionLevels.size)rig.root.traverse(o=>{
      if(o.material?.isMeshStandardMaterial)reflectionLevels.set(o.material,o.material.envMapIntensity);
    });
    lastNight=-1;
    models.set(id,rig);
  }
  async function initialVehicle(){
    const {signal}=new AbortController();
    try{await loadCar(state.vehicle,signal)}
    catch(error){
      if(state.vehicle==='gt3')throw error;
      console.warn(error);state.vehicle='gt3';restoreVehicleCamera();
      await loadCar('gt3',signal);
    }
    carReady=true;document.body.classList.add('car-ready');
  }
  initialVehicle().catch(error=>{console.error(error);failed=true});
  function inspectCar(value,choosing=false){
    touchControls.reset();inspect=Boolean(value)&&carReady;document.body.classList.toggle('inspecting',inspect);
    pending?.abort();revision++;
    choosingCar=inspect&&choosing&&!race;
    preview=null;trimModels(null);
    $('garagePicker').hidden=!choosingCar;
    $('driveCar').disabled=choosingCar;
    $('garageStatus').textContent='';
    showGarageModel(choosingCar?null:state.vehicle);
    const button=document.getElementById('inspectCar');
    const label=inspect?'Đóng xem xe':'Xem xe';
    button.setAttribute('aria-expanded',String(inspect));button.setAttribute('aria-label',label);button.title=label;
    if(inspect){
      pressed.clear();state.velocity=0;resetHandling();
      orbit=choosingCar?state.angle-.18:garageOrbit;
      elevation=choosingCar ? .145 : .29;zoom=1;zoomCar(1);
      document.getElementById('leaveGarage').focus();
    }
    else document.querySelector('#settings summary').focus({preventScroll:true});
    contacts.clear();canvas.style.cursor='';first=true;
  }
  for(const button of document.querySelectorAll('[data-vehicle]'))button.onclick=()=>{
    if(!choosingCar)return;
    const id=button.dataset.vehicle,token=++revision;
    pending?.abort();pending=new AbortController();
    const {signal}=pending;
    preview=null;trimModels(id);
    showGarageModel(id);
    $('driveCar').disabled=true;
    $('garageStatus').textContent='Đang chuẩn bị xe…';
    // Only one GLTF decode at a time. Superseded clicks never mount a car.
    queue=queue.then(async()=>{
      if(!models.has(id))await new Promise(resolve=>setTimeout(resolve,140));
      await loadCar(id,signal);
      if(token!==revision)return;
      preview=id;first=true;
      $('garageStatus').textContent='';
      $('driveCar').disabled=false;
    }).catch(error=>{
      if(token!==revision)return;
      console.error(error);
      $('garageStatus').textContent='Không tải được xe. Chọn lại để thử.';
    });
  };
  function confirmVehicle(){
    if(!preview||$('driveCar').disabled)return;
    state.vehicle=preview;
    savePreference('vehicle',preview);
    state.gear=1;state.rpm=idleRPM;state.shift=0;resetHybrid();
    restoreVehicleCamera();
  }
  function showGarageModel(id){
    for(const button of document.querySelectorAll('[data-vehicle]'))
      button.setAttribute('aria-pressed',String(button.dataset.vehicle===id));
    const info=document.querySelector('.garageInfo'),entry=garageCars[id];
    info.querySelector('.eyebrow').lastChild.textContent=entry?' '+entry.brand:' TRIPLET MOTORSPORT';
    info.querySelector('h2').textContent=entry?.name??'Chọn xe';
    info.querySelector('.plateTag').textContent=entry?.tag??'02 GT3   /   03 FORMULA';
    info.querySelector('small').hidden=id!=='gt3';
    info.querySelector('#rb22Credit').hidden=!id||id==='gt3';
    $('modelAuthor').textContent=id==='amg'?'vecarz':'Dave Love SketchFab';
    $('modelAuthor').href='https://sketchfab.com/models/'+(entry?.model??'39e77243109f4e5cb7134b6f31c8f619');
    const note=info.querySelector('p');
    note.textContent=entry?.handling??'Kéo để xoay quanh xe. Cuộn hoặc chụm hai ngón để đổi khoảng cách.';
    note.hidden=!id;
    info.querySelector('.garageZoom').hidden=!id;
    $('driveCar').hidden=!id;
  }
  function zoomCar(factor){
    if(!inspect)return;
    zoom=T.MathUtils.clamp(zoom*factor,.62,1.85);
    document.getElementById('zoomIn').disabled=zoom<=.62;
    document.getElementById('zoomOut').disabled=zoom>=1.85;
  }
  canvas.addEventListener('wheel',e=>{
    if(!inspect)return;
    e.preventDefault();
    const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);
    const factor=Math.exp(T.MathUtils.clamp(pixels*.0015,-.5,.5));
    zoomCar(factor);
  },{passive:false});
  canvas.addEventListener('pointerdown',e=>{
    if(!inspect)return;
    if(choosingCar&&!preview){
      const rect=canvas.getBoundingClientRect(),ray=new T.Raycaster();
      ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},camera);
      const door=garageDoors.find(({logo})=>ray.intersectObject(logo,false).length);
      door?.button.click();
      return;
    }
    canvas.setPointerCapture(e.pointerId);contacts.set(e.pointerId,new T.Vector2(e.clientX,e.clientY));
  });
  canvas.addEventListener('pointermove',e=>{
    const last=contacts.get(e.pointerId);if(!inspect||!last)return;
    if(contacts.size===1){
      orbit+=(e.clientX-last.x)*.009;elevation=T.MathUtils.clamp(elevation+(e.clientY-last.y)*.006,.10,1.23);
    }else if(contacts.size===2){
      const other=[...contacts.entries()].find(([id])=>id!==e.pointerId)[1];
      const distance=Math.hypot(e.clientX-other.x,e.clientY-other.y);
      if(distance>3&&last.distanceTo(other)>3)zoomCar(last.distanceTo(other)/distance);
    }
    last.set(e.clientX,e.clientY);
  });
  canvas.addEventListener('lostpointercapture',e=>contacts.delete(e.pointerId));
  const carShade=mesh(geometry('shadow',()=>new T.PlaneGeometry(1,1)),shadowMat,0,.132,0,car);
  carShade.rotation.x=-Math.PI/2;carShade.scale.set(2.9,4.0,1);carShade.castShadow=false;
  const contactPatches=[];
  for(const x of [-.71,.71])for(const z of [-1.08,1.08]){
    const patch=new T.Mesh(geometry('shadow',()=>new T.PlaneGeometry(1,1)),shadowMat);
    patch.position.set(x,.025,z);patch.rotation.x=-Math.PI/2;patch.scale.set(.68,.85,1);car.add(patch);
    contactPatches.push(patch);
  }
  const view=new T.Vector3(),target=new T.Vector3(),eye=new T.Vector3();
  const ray=new T.Raycaster(),pointer=new T.Vector2();
  const pickables=[...interactions.targets,...letters.meshes];
  let hovered=null;
  function pick(e){
    if(race||inspect||loading||panel.open)return null;
    const rect=canvas.getBoundingClientRect();
    pointer.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
    ray.setFromCamera(pointer,camera);
    return ray.intersectObjects(pickables,false)[0]?.object??null;
  }
  canvas.addEventListener('pointermove',e=>{
    hovered=pick(e);if(!inspect)canvas.style.cursor=hovered?'pointer':'';
  });
  canvas.addEventListener('pointerleave',()=>{hovered=null;canvas.style.cursor=''});
  canvas.addEventListener('click',e=>{
    const object=pick(e);if(!object)return;
    if(object.userData.area)openArea(object.userData.area);
    else{if(enabled&&engine?.context.state!=='running')initAudio();letters.tap(object,state);playImpact(2,'crate')}
  });
  const sky=new T.Group();
  scene.add(sky);
  const weather=createCoastalWeather(T,sky,sun,hemi,material(C.road),moonDirection);
  const headlights=new T.SpotLight(0xdce9ff,0,21,.47,.62,1.6);
  headlights.position.set(0,.73,-1.77);headlights.target.position.set(0,.05,-9);
  car.add(headlights,headlights.target);
  const beaconLight=new T.PointLight(0xffce76,0,9);
  beaconLight.position.copy(lens.position);scene.add(beaconLight);
  const lanternGlass=new T.MeshStandardMaterial({color:'#f4d494',emissive:'#ffc064',emissiveIntensity:0,roughness:.42});
  const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=96;
  const glowBrush=glowCanvas.getContext('2d'),gradient=glowBrush.createRadialGradient(48,48,0,48,48,48);
  gradient.addColorStop(0,'rgba(255,221,156,1)');gradient.addColorStop(.19,'rgba(255,192,96,.62)');
  gradient.addColorStop(.55,'rgba(255,156,69,.18)');gradient.addColorStop(1,'rgba(255,158,70,0)');
  glowBrush.fillStyle=gradient;glowBrush.fillRect(0,0,96,96);
  const glowTexture=new T.CanvasTexture(glowCanvas);glowTexture.colorSpace=T.SRGBColorSpace;
  const haloMaterial=new T.SpriteMaterial({map:glowTexture,blending:T.AdditiveBlending,transparent:true,depthWrite:false});
  const poolMaterial=new T.MeshBasicMaterial({map:glowTexture,blending:T.AdditiveBlending,transparent:true,depthWrite:false});
  const lanterns=[];
  for(const [px,pz] of [[-4.9,-10.6],[-17.5,-9.8],[-23.5,3.9],[-5.2,6.5],[3.1,11],[10.6,-3.9],[29.9,15],[29.8,35],[15,51],[-13.8,45],[-19.5,28],
    [43.5,16.7],[51.6,18.5],[46.2,65],[38.1,58.8],[32.2,58.7],[8.7,59.5],[-3.5,77.2],[-10.5,92],[-31.1,53.7],[-35.2,66.8],[16,102],
    ...gpLanterns]){
    const position=roadsidePosition(px,pz,.36);
    if(!position)continue;
    const [x,z]=position;
    const post=new T.Group();post.position.set(x,0,-z);scene.add(post);
    cyl(0,1.05,0,.065,.088,2.10,'#524458',8,post);
    cyl(0,2.11,0,.25,.135,.13,'#655041',8,post);
    cyl(0,2.36,0,.22,.17,.40,lanternGlass,8,post);
    cyl(0,2.63,0,.065,.32,.18,'#6b5746',8,post);
    solidProps.push([x,z,.09]);
    const halo=new T.Sprite(haloMaterial);halo.position.y=2.36;halo.scale.set(2.35,2.35,1);post.add(halo);
    const pool=new T.Mesh(geometry('lamp-pool',()=>new T.PlaneGeometry(4.9,4.9)),poolMaterial);
    pool.position.y=.115;pool.rotation.x=-Math.PI/2;post.add(pool);
    lanterns.push({position:post.position, distance:0});
  }
  // Only nearby lamps need dynamic lighting. Every post still has a glow and ground pool.
  const lanternLights=Array.from({length:3},()=>{
    const light=new T.PointLight(0xffb858,0,8.2,1.8);scene.add(light);return light;
  });
  // Camera-relative key, fill and rim reuse the nearby street lights during inspection.
  const studio=[
    {angle:-.65,radius:4.5,y:4.2,color:0xfff3e2,power:47},
    {angle:1.03,radius:4.2,y:2.1,color:0xe4f1ff,power:23},
    {angle:2.84,radius:4,y:3.3,color:0xc6dfff,power:39}
  ];
  const reflectionLevels=new Map();
  let lastNight=-1,lastInspect=false;
  // Raise the garage camera when nearby scenery crosses its line of sight to the car.
  const cameraObstacles=[
    // Enclose the corners of the rectangular garage in the camera ellipse.
    ...buildingBounds.map(([x,z,rx,rz,h])=>x===garageSite.x&&z===garageSite.z?
      [x,z,rx*Math.SQRT2,rz*Math.SQRT2,h]:[x,z,rx,rz,h]),
    ...swayingTrees.map(({x,z,size,leaves})=>[x,z,1.67*size,1.52*size,4*size,leaves])
  ];
  function clearCameraSightline(position, hideCanopies){
    for(const [x,z,rx,rz,top,leaves] of cameraObstacles){
      const dx=(position.x-state.x)/rx,dz=(-position.z-state.z)/rz;
      const ox=(x-state.x)/rx,oz=(z-state.z)/rz, lengthSq=dx*dx+dz*dz;
      const along=(dx*ox+dz*oz)/Math.max(lengthSq,.001);
      const across=(ox-dx*along)**2+(oz-dz*along)**2;
      const halfChord=Math.sqrt(Math.max(0,1-across)/Math.max(lengthSq,.001));
      const crosses=across<1&&along+halfChord>.08&&along-halfChord<1;
      const entry=T.MathUtils.clamp(along-halfChord,.24,1);
      const needed=.85+(top+.18-.85)/entry;
      if(leaves&&hideCanopies){
        leaves.visible=!crosses||position.y>=needed;
      }else if(inspect&&crosses){
        position.y=Math.max(position.y,Math.min(12,needed));
      }
    }
  }
  const pitchAxis=new T.Vector3(),carOrigin=new T.Vector3();
  let previous=0,first=true,oldWidth=0,oldHeight=0,highSpeed=0;
  let formulaTurn=0,formulaRush=0,gtRush=0;

  const trackSkyLight=new T.Color(0xe5f1ff),trackBounce=new T.Color(0xc2cad8);
  const reduced=reducedMotion;
  let shadowX=Infinity,shadowZ=Infinity;
  function render(t,compileOnly=false,wheelTravel=0){
    const dt=Math.min(.10,Math.max(0,(t-previous)/1000));previous=t;
    const width=canvas.clientWidth,height=canvas.clientHeight,aspect=width/Math.max(1,height);
    if(width!==oldWidth||height!==oldHeight){applyResolution();renderer.setSize(width,height,false);oldWidth=width;oldHeight=height;first=true}
    const mobile=aspect<.88;
    const seated=driving&&!inspect&&cockpitEnabled;
    const id=choosingCar?preview:state.vehicle;
    const rig=models.get(id),formula=isFormulaCar(id)?rig:null;
    const isFormula=!!formula,isAMG=id==='amg',porsche=id==='gt3';
    car.visible=!!rig;
    for(const model of models.values())model.root.visible=model===rig;
    if(isAMG)rig.update(state,wheelTravel,seated);
    for(const patch of contactPatches){
      const {x,z}=patch.position;
      if(formula){
        const {pivot}=formula.wheels.find(w=>w.front===(z<0)&&w.side===Math.sign(x));
        patch.position.set(pivot.position.x,.025,pivot.position.z);
      }else patch.position.set(Math.sign(x)*(isAMG?.86:.71),.025,Math.sign(z)*(isAMG?(z<0?1.404:1.226):1.08));
    }
    // Keep the driver's eye and chassis rigidly aligned. Only the exterior
    // view uses decorative roll, impact shake and slip-angle animation.
    if(porsche)animateGT3(gt3,dt,wheelTravel,state,!!race,driving&&!inspect,reduced.matches||seated,
      race?0:impactStrength*.06*Math.sin(t*.035));
    const fast=race&&driving&&!inspect&&!reduced.matches;
    // Both GT cars get the same progressive chase-camera response. Smooth
    // the acceleration cue so the field of view doesn't jump on gear changes.
    const gtChase=fast&&!isFormula&&!seated;
    const speedShare=gtChase?Math.min(1,Math.abs(state.velocity)/trackCar().limit):0;
    gtRush=gtChase?T.MathUtils.lerp(gtRush,Math.min(1,speedShare*(1.48-.48*speedShare)
      +.15*T.MathUtils.clamp(state.acceleration/8,0,1)),1-Math.exp(-dt*5)):0;
    highSpeed=fast?T.MathUtils.lerp(highSpeed,T.MathUtils.smoothstep(state.velocity,200/3.6,trackTopSpeed),1-Math.exp(-dt*6)):0;
    // The GP asphalt starts before the timing gate. Raise the tyres and their
    // contact shadows together so the new surface doesn't clip through them.
    const suspension=isFormula?formula.settle(state,race?null:islandSurface):0;
    const roadHeight=race?.height??(isFormula?suspension:isAMG?islandSurface(state.x,state.z):0);
    if(isFormula)for(const patch of contactPatches){
      const {x,z}=patch.position;
      const w=formula.wheels.find(w=>w.front===(z<0)&&w.side===Math.sign(x));
      patch.position.y=-.071+(race?0:w.surface-roadHeight);
    }
    car.position.set(state.x,.075+roadHeight,-state.z);car.rotation.set(race?.pitch??0,-state.angle,race?.bank??0,"YXZ");
    if(seated&&porsche&&!cockpit)cockpit=createCockpit(T,gt3.model,car,scene);
    cockpit?.update(seated&&porsche,state,t);
    if(isFormula){
      const effects=driving&&!inspect&&!seated&&!reduced.matches;
      formulaTurn=effects?T.MathUtils.lerp(formulaTurn,Math.tanh(state.yawRate*state.velocity/23),1-Math.exp(-dt*9)):0;
      formulaRush=effects?T.MathUtils.lerp(formulaRush,Math.min(1,Math.abs(state.velocity)/(race?trackTopSpeed:topSpeed)),1-Math.exp(-dt*5)):0;
      formula.update(seated,state,wheelTravel,formulaTurn);
    }
    let fov=37,near=.1;
    if(choosingCar&&!preview){
      target.set(garageSite.x,1.5,-garageSite.z+2.9);
      eye.set(garageSite.x,2.9,target.z+12);
      fov=Math.max(37,2*Math.atan(.64/aspect)*180/Math.PI);
    }else if(inspect){
      const distance=Math.max(preview?8.35:6.15,(preview&&!mobile?13.8:9.8)/aspect)*zoom,heading=orbit+Math.PI-state.angle;
      target.set(state.x,(preview?1.22:isFormula ? .54 : .80)+roadHeight,-state.z);
      eye.set(Math.sin(heading)*Math.cos(elevation),Math.sin(elevation),-Math.cos(heading)*Math.cos(elevation)).multiplyScalar(distance).add(target);
    }else if(seated&&isFormula){
      car.updateMatrixWorld(true);
      const spec=formulaRigs[id];
      eye.set(...spec.eye).applyMatrix4(car.matrixWorld);
      target.set(0,-.4,-15).applyMatrix4(car.matrixWorld);
      fov=T.MathUtils.clamp(2*Math.atan(formula.cockpitLens/aspect)*180/Math.PI,57,108);
      near=.085;
    }else if(isFormula&&podEnabled){
      car.updateMatrixWorld(true);
      eye.set(0,1.285,.296).applyMatrix4(car.matrixWorld);
      target.set(0,-1.87,-15).applyMatrix4(car.matrixWorld);
      fov=T.MathUtils.clamp(2*Math.atan(1.18/aspect)*180/Math.PI,63,107);
      near=.075;
    }else if(seated&&isAMG){
      car.updateMatrixWorld(true);
      eye.set(-.399,.871,.54).applyMatrix4(car.matrixWorld);
      target.set(-.399,-1.18,-15).applyMatrix4(car.matrixWorld);
      fov=T.MathUtils.clamp(2*Math.atan(1.20/aspect)*180/Math.PI,62,96);
      near=.14;
    }else if(seated){
      // The left seat and dashboard share the same model transform.
      gt3.model.updateWorldMatrix(true,false);
      const local=gt3.model.matrixWorld;
      eye.set(.34,1.05,-.325).applyMatrix4(local);
      target.set(.34,-.96,15).applyMatrix4(local);
      // The car's transform already includes road grade.
      fov=T.MathUtils.clamp(2*Math.atan(1.18/aspect)*180/Math.PI,61,96);
      near=.055;
    }else if(driving){
      // Ease the chase view behind the turn, keeping the horizon level.
      const portrait=T.MathUtils.clamp((1-aspect)/.5,0,1);
      const rush=isFormula?formulaRush:race?gtRush:porsche?gt3.speedEffect:0;
      const follow=state.angle-(isFormula?formulaTurn:porsche?gt3.turn:0)*(.085+.105*rush);
      const distance=(isFormula?6.45:7.4)+1.8*portrait,height=(isFormula?2.65:3.25)+1.05*portrait-.32*rush;
      const dx=Math.sin(state.angle),dz=-Math.cos(state.angle);
      eye.set(state.x-Math.sin(follow)*distance,height,-state.z+Math.cos(follow)*distance);
      target.set(state.x+dx*3,.65,-state.z+dz*3);
      fov=50+6*portrait+8*rush+(7-2*portrait)*highSpeed;
      near=chaseNearPlane(height,Math.hypot(target.x-eye.x,target.z-eye.z),fov);
    }else{
      const offset=mobile?Math.max(1.27,.67/aspect):1;
      fov=mobile?45:43;
      eye.set(5.4*offset,5.15*offset,8+7.7*offset);
      target.set(mobile?-1.64:-2.15,mobile?2.85:2.15,mobile?7.4:5.6);
    }
    if(roadHeight&&!seated&&!inspect&&!(isFormula&&podEnabled)){
      // Rotate the fixed chase rig along the local grade.
      const pitch=race?.pitch??0,axis=pitchAxis.set(Math.cos(state.angle),0,Math.sin(state.angle));
      const base=carOrigin.set(state.x,0,-state.z);
      for(const v of [eye,target]){
        v.sub(base).applyAxisAngle(axis,pitch).add(base);
        v.y+=roadHeight;
      }
    }
    const chase=driving&&!inspect;
    const blend=chase||first||reduced.matches?1:1-Math.exp(-dt*5);
    camera.position.lerp(eye,blend);view.lerp(target,blend);first=false;
    if(!race&&(inspect||driving))clearCameraSightline(camera.position,true);
    else for(const {leaves} of swayingTrees)leaves.visible=true;
    camera.near=near;
    camera.aspect=aspect;camera.fov+=(fov-camera.fov)*blend;
    if(choosingCar&&!preview)camera.setViewOffset(width,height,0,height*.10,width,height);
    else if(inspect)camera.setViewOffset(width,height,mobile?0:-width*.165,mobile?height*.22:0,width,height);
    else if(camera.view?.enabled)camera.clearViewOffset();
    camera.up.set(0,1,0);
    if(seated||isFormula&&podEnabled&&!inspect)camera.up.transformDirection(!porsche?car.matrixWorld:gt3.model.matrixWorld);
    camera.updateProjectionMatrix();camera.lookAt(view);
    if(renderer.shadowMap.enabled&&Math.hypot(state.x-shadowX,state.z-shadowZ)>23){
      shadowX=state.x;shadowZ=state.z;
      sun.target.position.set(shadowX,race?.height??0,-shadowZ);
      sun.position.copy(sun.target.position).add(sunOffset);
      renderer.shadowMap.needsUpdate=true;
    }
    weather.update(dt,camera,lightEffects,camera.position.distanceTo(view));
    // Weather restores the island lighting every frame, including on exit.
    const trackBlend=race?1:0;
    race?.illuminate(weather.night,highSpeed,weather.rain);
    if(trackBlend){
      hemi.color.lerp(trackSkyLight,trackBlend);
      hemi.groundColor.lerp(trackBounce,trackBlend);
      hemi.intensity=T.MathUtils.lerp(hemi.intensity,1.65+weather.night*1.55,trackBlend);
    }
    if(!race)grass.update(t*.001,state,driving&&!inspect,weather.wind,lightEffects);
    if(!reflectionLevels.size&&carReady)scene.traverse(object=>{
      for(const mat of (Array.isArray(object.material)?object.material:[object.material])){
        if(mat?.isMeshStandardMaterial)reflectionLevels.set(mat,mat.envMapIntensity);
      }
    });
    if(Math.abs(lastNight-weather.night)>.002||inspect!==lastInspect){
      for(const [mat,level] of reflectionLevels){
        const showroom=inspect&&gt3?.materials.has(mat);
        mat.envMapIntensity=level*(1-(showroom ? .08 : .83)*weather.night);
      }
      lastNight=weather.night;lastInspect=inspect;
      document.body.classList.toggle('night',weather.night>.5);
    }
    renderer.toneMappingExposure=1.10-.04*weather.night;
    nightWater.value=weather.night;
    const lamps=Math.min(1,weather.night+weather.rain*.38);
    lanternGlass.emissiveIntensity=lamps*3;windowGlass.emissiveIntensity=lamps*1.75;
    haloMaterial.opacity=lamps*.72;poolMaterial.opacity=lamps*.28;
    haloMaterial.visible=lamps>.01;poolMaterial.visible=lightEffects&&lamps>.01;
    const posts=race?race.floodlights:lanterns;
    for(const post of posts)post.distance=post.position.distanceToSquared(view);
    posts.sort((a,b)=>a.distance-b.distance);
    lanternLights.forEach((light,i)=>{
      if(inspect){
        const lamp=studio[i],angle=orbit+Math.PI-state.angle+lamp.angle;
        light.position.set(state.x+Math.sin(angle)*lamp.radius,lamp.y,-state.z-Math.cos(angle)*lamp.radius);
        light.color.set(lamp.color);light.distance=10;
        light.intensity=lamp.power*(preview?1.45:Math.min(1,weather.night+weather.rain*.5));
        light.visible=light.intensity>.1;
        return;
      }
      const nearby=posts[i];
      light.color.set(race?0xe2f2ff:0xffb858);
      light.distance=race?38:8.2;
      if(race){
        light.position.copy(nearby.position);
        light.intensity=(30+lamps*172)*(1-T.MathUtils.smoothstep(nearby.distance,540,1444));
        light.visible=lightEffects||i===0;
        return;
      }
      light.position.copy(nearby.position);light.position.y=2.26;
      light.intensity=(lightEffects||i===0?24:0)*lamps*(1-T.MathUtils.smoothstep(nearby.distance,112,256));
      light.visible=lamps>.04&&(lightEffects||i===0);
    });
    headlights.distance=42+trackBlend*20;
    headlights.intensity=weather.night*105+weather.rain*18;
    headlights.visible=!isFormula&&headlights.intensity>1;
    beaconLight.intensity=weather.night*13;
    beaconLight.visible=!race&&weather.night>.06;
    flashMat.opacity=.12+weather.night*.24;
    scene.fog=weather.fog;
    scene.background=weather.fog.color;
    const rearLights=porsche&&gt3.rearLights;
    if(rearLights){
      rearLights.front.value=lamps;
      rearLights.brake.value=!isFormula&&state.brake?1:0;
      rearLights.running.value=.84+weather.night*.46;
    }
    rotor.rotation.z=.34+(reduced.matches?0:t*.00057);
    if(!reduced.matches){boat.position.y=-.94+Math.sin(t*.00135)*.055;boat.rotation.z=Math.sin(t*.00085)*.031}
    if(!race)animateWorld(dt,t);
    touchControls.alignGuide();
    if(compileOnly)return renderer.compileAsync(scene,camera);
    const mirrorHz=quality==='high'?60:lightEffects?30:20;
    cockpit?.rearView(renderer,t,porsche&&seated,Math.abs(state.velocity)>.1,mirrorHz);
    rig?.rearView?.(renderer,t,seated,Math.abs(state.velocity)>.1,mirrorHz);
    renderer.render(scene,camera);
  }
  const sunOffset=new T.Vector3(-22,36,20);
  function setGraphics(preset,adaptiveEffects=true){
    quality=preset;lightEffects=preset==='high'||(preset==='auto'&&adaptiveEffects);
    applyResolution();
    if(renderer.shadowMap.enabled!==lightEffects){
      renderer.shadowMap.enabled=lightEffects;
      shadowX=Infinity;
    }
  }
  // Swap only the world geometry. The renderer, weather and car rigs are shared
  // so returning to the island restores the same scene and prop positions.
  const islandWorld=new T.Group();
  islandWorld.name='Triplet Island';
  const shared=new Set([sky,car,sun,sun.target,hemi,...lanternLights]);
  for(const object of [...scene.children])if(!shared.has(object))islandWorld.add(object);
  scene.add(islandWorld);
  const circuitWorlds=new Map();
  let activeCircuitWorld,modelRequest;
  function prepareCircuit(){
    if(!modelRequest)modelRequest=(async()=>{
      const response=await fetch($('yasModelAsset').href,{signal:AbortSignal.timeout(45000)});
      if(!response.ok)throw Error('Yas Marina HTTP '+response.status);
      const payload=await response.blob();
      const signature=new Uint8Array(await payload.slice(0,2).arrayBuffer());
      const bytes=signature[0]===0x1f&&signature[1]===0x8b?
        await new Response(payload.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():
        await payload.arrayBuffer();
      const {scene:model}=await loader.parseAsync(bytes,'');
      if(!model.getObjectByName('Object_40'))throw Error('Yas Marina road mesh is missing');
      const {scale,yaw,position}=yasMarinaModel;
      model.scale.multiplyScalar(scale);
      model.rotation.y=yaw;
      model.position.fromArray(position);
      model.traverse(object=>{
        if(object.isMesh)object.receiveShadow=true;
      });
      return model;
    })().catch(error=>{
      modelRequest=null;
      throw error;
    });
    return modelRequest;
  }
  function enterCircuit(model){
    const key=Boolean(model);
    if(!circuitWorlds.has(key)){
      const world=new T.Group();
      circuitWorlds.set(key,{world,course:createCircuit(T,world,material(C.road),model)});
    }
    const {world,course}=circuitWorlds.get(key);
    activeCircuitWorld=world;
    scene.remove(islandWorld);
    scene.add(world);
    shadowX=Infinity;
    return course;
  }
  function leaveCircuit(){
    scene.remove(activeCircuitWorld);
    activeCircuitWorld=null;
    scene.add(islandWorld);
    shadowX=Infinity;
  }
  return {prepareCircuit,enterCircuit,leaveCircuit,render,setGraphics,inside:insideShore,bump,weather,zoomCar,touchControls,letters,mapTrees,confirmVehicle,
    snapCamera(){first=true;grass.resetTrail();touchControls.reset()},
    get failed(){return failed},blocked(x,z){return solidProps.some(([cx,cz,r])=>(x-cx)**2+(z-cz)**2<(r+.55)**2)},inspectCar,get inspecting(){return inspect},get ready(){return carReady},get loadedSurfaces(){return loadedSurfaces},get sceneReady(){return sceneryReady&&carReady}};
}

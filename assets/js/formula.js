// Dave Love's RB22 and W17, CC BY 4.0. Source and modifications in models/CAR-CREDITS.txt.
const formulaRigs={
  rb22:{ground:.03246,axles:[[.7751,.32186,-1.70143],[.7362,.3239,1.70128]],
    wheel:[0,.58,-.67],screen:[0,.043,.0106],eye:[0,.745,-.245],lens:1.26},
  w17:{ground:.04359,axles:[[.779,.3197,-1.6153],[.7368,.3106,1.7849]],
    wheel:[0,.5524,-.6218],screen:[0,.024,.058],eye:[0,.772,-.088],lens:1.51},
  sf26:{ground:.027,axles:[[.800,.340,-1.522],[.764,.333,2.011]],
    wheel:[0,.669,-.455],screen:[0,.029,.024],eye:[0,.787,.052],lens:1.53}
};
function createFormulaCar(T,car,scene,model,id='rb22'){
  const spec=formulaRigs[id],w17=id==='w17',ferrari=id==='sf26';
  const root=new T.Group(),body=new T.Group(),wheel=new T.Group(),wheels=[];
  root.name=garageCars[id].name;
  root.position.y=spec.ground-.075;
  root.add(body);body.add(wheel);
  wheel.position.set(...spec.wheel);
  for(const front of [true,false])for(const side of [-1,1]){
    const pivot=new T.Group(),axle=new T.Group(),hub=new T.Group();
    const [x,y,z]=spec.axles[front?0:1];
    pivot.position.set(side*x,y,z);
    axle.rotation.z=front?side*.05:0;
    root.add(pivot);pivot.add(axle);axle.add(hub);
    wheels.push({pivot,hub,front,side,restY:pivot.position.y,surface:0});
  }
  // Sketchfab has one indexed mesh per material, shared across all four corners.
  // Reuse its vertex buffers and split only the triangles at the four axles.
  function mountWheels(mesh){
    const geometry=mesh.geometry,p=geometry.attributes.position,indices=geometry.index.array;
    const groups=wheels.map(()=>[]);
    for(let i=0;i<indices.length;i+=3){
      const j=indices[i],corner=(p.getZ(j)<0?0:2)+(p.getX(j)<0?0:1);
      groups[corner].push(j,indices[i+1],indices[i+2]);
    }
    wheels.forEach(({hub},i)=>{
      const section=new T.BufferGeometry();
      for(const [name,attr] of Object.entries(geometry.attributes))section.setAttribute(name,attr);
      section.setIndex(groups[i]);
      const part=new T.Mesh(section,mesh.material);
      part.name=mesh.name;
      // Undo the resting hub transform, including the camber baked into the tyres.
      hub.updateWorldMatrix(true,false);
      part.applyMatrix4(hub.matrixWorld.clone().invert().multiply(root.matrixWorld));
      hub.add(part);
    });
  }
  const parts=[],mirrors=[];
  model.updateMatrixWorld(true);
  model.traverse(o=>{if(o.isMesh)parts.push(o)});
  const flip=new T.Matrix4().makeRotationY(Math.PI);
  const hideHaloPost={value:false};
  let light,stockScreen;
  const rotatingParts=ferrari?['discs','tyre_sides','tyre_tread','sf25_wheel_hub']:['sidewall','tread_medium','discs','redbull_wheel_hub'];
  const ferrariWheel=['kers_green','kers_red','kers_blue','CLEARLED','plastic_interior','sf25_lcd','CLARED','sf25_sw_carbon','sf25_sw','sf25_sw_decals'];
  for(const mesh of parts){
    const name=mesh.material.name.split('.')[0].replace('mercedes_','redbull_');
    mesh.geometry.applyMatrix4(flip.clone().multiply(mesh.matrixWorld));
    mesh.position.set(0,0,0);mesh.quaternion.identity();mesh.scale.setScalar(1);
    const movesWithSteering=ferrari?ferrariWheel.includes(name):
      ['redbull_steeringwheel','sw_decals','clearled','kers_blue','gp21_LCD'].includes(name)||
      (w17?['redbull_sw','sw_carbon','indicator_lights','rev_lights','generics_lcd','kers_red','kers_green','whitelight','CLEARLED'].includes(name):mesh.name==='Object_17'||mesh.name==='Object_18');
    if(rotatingParts.includes(name)){
      mountWheels(mesh);
    }else if(movesWithSteering){
      mesh.position.copy(wheel.position).negate();
      wheel.add(mesh);
      if(['gp21_LCD','generics_lcd','sf25_lcd'].includes(name))stockScreen=mesh;
    }else{
      if(name===(ferrari?'rear_light':'rear_light_2'))light=mesh.material;
      // The halo, bodywork and decals share meshes in the source models.
      // The post leans forward from the hoop to the nose. Cut only the post
      // below the hoop, including its sponsor decals and carbon layers.
      const haloMaterial=ferrari?['sf25_paints','sf25_carbon1','sf25_carbon2','sf25_decals2','sf25_decals','sf25_details'].includes(name):w17?
        ['redbull_paint','redbull_paint2','redbull_carbon3','redbull_decals','redbull_detail'].includes(name):
        ['redbull_paint','redbull_carbon1','redbull_carbon2','redbull_decals','redbull_detail'].includes(name);
      if(haloMaterial){
        // The W17 post cap uses the main paint material. Leave the lower
        // surfaces in that material visible because they form the nose.
        const postBase=ferrari?'.762':w17?(name==='redbull_paint'?'.766':'.700'):'.716';
        const underside=ferrari?'0.905 + .055 * smoothstep(.51, .72, -z)':
          w17?'0.848 + .047 * smoothstep(.495, .65, -z)':'0.847 + .036 * smoothstep(.65, .81, -z)';
        const postStart=ferrari?'-.53':w17?'-.49':'-.57';
        mesh.material.customProgramCacheKey=()=>id+'-halo-'+postBase;
        mesh.material.onBeforeCompile=shader=>{
          shader.uniforms.hideHaloPost=hideHaloPost;
          shader.vertexShader='varying vec3 cockpitPart;\n'+shader.vertexShader.replace(
            '#include <begin_vertex>','#include <begin_vertex>\ncockpitPart=position;');
          shader.fragmentShader='varying vec3 cockpitPart; uniform bool hideHaloPost;\n'+shader.fragmentShader.replace(
            '#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
            float z = cockpitPart.z;
            float y = cockpitPart.y;
            float hoopUnderside = ${underside};
            float postWidth = mix(.055, .101, smoothstep(.80, .86, y));
            if (hideHaloPost && abs(cockpitPart.x) < postWidth &&
                z < ${postStart} && z > -.99 &&
                y > ${postBase} && y < hoopUnderside) discard;`);
        };
      }
      body.add(mesh);
      if(name.startsWith('redbull_mirror_')||name==='sf25_mirrorl')mirrors.push(mesh);
    }
  }
  // Fit each pair of mirror centres into the same driver-view framing. The
  // mesh and its distance from the seat still determine the visible size.
  let cockpitLens=spec.lens;
  for(const mirror of mirrors){
    mirror.geometry.computeBoundingBox();
    const bounds=mirror.geometry.boundingBox;
    const center=bounds.getCenter(new T.Vector3());
    const width=bounds.getSize(new T.Vector3()).x;
    const outerView=edge=>Math.abs(edge)/Math.max(.15,spec.eye[2]-center.z);
    const mirrorCenter=bounds.min.x<0&&bounds.max.x>0?
      Math.max(Math.abs(bounds.min.x),bounds.max.x)-Math.min(.12,width*.2):Math.abs(center.x)+width*.22;
    cockpitLens=Math.min(1.72,Math.max(cockpitLens,outerView(mirrorCenter)));
  }
  const rearView=createMirrorRenderer(T,car,scene,mirrors);
  const updateDriver=createFormulaDriver(T,body,wheel,ferrari);
  updateDriver(false);
  const canvas=document.createElement('canvas');canvas.width=384;canvas.height=192;
  const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const screen=new T.Mesh(new T.PlaneGeometry(.092,.052),new T.MeshBasicMaterial({map}));
  // The W17's merged cockpit geometry crosses the LCD opening. Draw the
  // live display in its existing bezel without the stray triangles over it.
  if(w17){screen.material.depthTest=false;screen.renderOrder=99}
  screen.position.set(...spec.screen);wheel.add(screen);
  car.add(root);
  let lastDisplay='';
  function update(seated,driver,travel,turn){
    hideHaloPost.value=seated;
    body.rotation.z=seated?0:-turn*.014;
    for(const {pivot,hub,front} of wheels){
      hub.rotation.x=(hub.rotation.x-travel/.354)%(2*Math.PI);
      if(front)pivot.rotation.y=-frontWheelAngle(driver.steer,driver.velocity);
    }
    wheel.rotation.z=-frontWheelAngle(driver.steer,driver.velocity)*2.65;
    updateDriver(seated);
    light?.emissive.setHex(driver.brake?0xff1200:0x380000);
    screen.visible=seated;
    if(stockScreen)stockScreen.visible=!seated;
    if(!seated)return;
    const speed=Math.round(Math.abs(driver.velocity)*3.6);
    const gear=speed===0?'N':driver.velocity<0?'R':driver.gear;
    const charge=Math.round((driver.ers??1)*100);
    const rpm=shiftLEDCount(driver.rpm,formulaShiftRPM,14),key=[speed,gear,rpm,charge,driver.push].join('/');
    if(lastDisplay===key)return;
    lastDisplay=key;ctx.fillStyle='#070912';ctx.fillRect(0,0,384,192);
    ctx.textAlign='center';ctx.fillStyle='#ffc525';ctx.font='bold 133px Arial';ctx.fillText(gear,77,151);
    ctx.fillStyle='white';ctx.font='bold 92px Arial';ctx.fillText(speed,250,119);
    ctx.font='bold 28px Arial';ctx.fillStyle=driver.push?'#ffe028':'#48ffcb';
    ctx.fillText((driver.push?'BOOST ':'ERS ')+charge+'%',250,157);
    ctx.fillRect(8,176,3.68*charge,10);
    for(let i=0;i<14;i++){
      ctx.fillStyle=i>=rpm?'#32333b':i<6?'#00fa94':i<11?'#ff3030':'#38ceff';
      ctx.fillRect(5+i*27,5,22,16);
    }
    map.needsUpdate=true;
  }
  // Sample the island under each hub. The body follows the average height
  // while the suspension keeps both sides in contact on a raised shoulder.
  function settle(driver,heightAt){
    const sin=Math.sin(driver.angle),cos=Math.cos(driver.angle);
    let average=0;
    for(const w of wheels){
      const {x,z}=w.pivot.position;
      w.surface=heightAt?heightAt(driver.x+x*cos-z*sin,driver.z-x*sin-z*cos):0;
      average+=w.surface*.25;
    }
    for(const w of wheels)w.pivot.position.y=w.restY+w.surface-average;
    return average;
  }
  return {root,update,rearView,wheels,wheel,settle,cockpitLens};
}

// The shell flares around the cheeks and projects forward into the chin bar.
function createFormulaHelmet(T){
  const helmet=new T.Group();
  helmet.name='Formula helmet';helmet.position.set(0,.731,-.119);
  const paint=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.27,clearcoat:.85,clearcoatRoughness:.16});
  const seal=new T.MeshStandardMaterial({color:0x101010,roughness:.56});
  const glass=new T.MeshPhysicalMaterial({color:0x161616,metalness:.42,roughness:.13,clearcoat:1,
    clearcoatRoughness:.09,envMapIntensity:.85});
  const metal=new T.MeshStandardMaterial({color:0x303030,metalness:.78,roughness:.32});
  function band(mat,rows,arc=Math.PI){
    const pos=[],uv=[],indices=[],segments=64;
    rows.forEach(([y,width,depth,offset],j)=>{
      for(let i=0;i<=segments;i++){
        const u=i/segments,a=(2*u-1)*arc,k=j*(segments+1)+i;
        pos.push(width*Math.sin(a)*.001,y*.001,(offset-depth*Math.cos(a))*.001);
        uv.push(u,1-j/(rows.length-1));
        if(j&&i)indices.push(k-segments-2,k-segments-1,k,k-segments-2,k,k-1);
      }
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);geo.computeVertexNormals();
    helmet.add(new T.Mesh(geo,mat));
  }
  band(paint,[[160,0,0,14],[155,47,56,13],[143,81,96,12],[122,108,126,10],
    [95,128,147,8],[66,139,164,6],[41,143,170,4],[10,145,172,4],
    [-18,145,174,2],[-47,142,176,-3],[-73,138,179,-9],[-100,133,176,-14],
    [-122,126,170,-15],[-128,119,163,-13]]);
  band(seal,[[54,146,176,3],[18,150,182,1],[-25,149,184,1]],1.61);
  band(glass,[[46,148,179,3],[32,151,184,2],[0,153,186,1],[-18,151,186,1]],1.52);
  band(seal,[[-108,132,178,-16],[-115,131,179,-16]],1.27);
  band(seal,[[-124,126,171,-15],[-132,121,166,-14]],Math.PI);
  for(const s of [-1,1]){
    for(const [r,x,mat] of [[.021,.148,seal],[.014,.153,metal],[.007,.156,seal]]){
      const pivot=new T.Mesh(new T.CylinderGeometry(r,r,.006,18),mat);
      pivot.rotation.z=Math.PI/2;pivot.position.set(s*x,.015,-.017);helmet.add(pivot);
    }
    for(let j=0;j<3;j++){
      const slot=new T.Mesh(new T.BoxGeometry(.032,.004,.006),seal);
      slot.position.set(s*.038,-.059-j*.01,-.177-j*.003);
      slot.rotation.y=-s*.33;helmet.add(slot);
    }
    const vent=new T.Mesh(new T.SphereGeometry(1,16,8),seal);
    vent.scale.set(.012,.006,.044);vent.position.set(s*.073,.128,-.053);
    vent.rotation.set(.46,0,-s*.5);helmet.add(vent);
  }
  return helmet;
}

function createFormulaDriver(T,body,wheel,ferrari=false){
  const weave=new Uint8Array(128*128*4);
  for(let i=0;i<128*128;i++){
    const value=(((i%128)+(i>>7))%4<2?214:165)+Math.floor(Math.random()*40);
    weave.set([value,value,value,255],4*i);
  }
  const cloth=new T.DataTexture(weave,128,128);
  cloth.wrapS=cloth.wrapT=T.RepeatWrapping;
  cloth.magFilter=T.LinearFilter;cloth.minFilter=T.LinearMipmapLinearFilter;
  cloth.generateMipmaps=true;cloth.needsUpdate=true;
  const navy=new T.MeshStandardMaterial({color:ferrari?0xa62b37:0x313441,map:cloth,bumpMap:cloth,bumpScale:.0006,roughness:.86});
  const palm=new T.MeshStandardMaterial({color:0x191b20,roughness:.95});
  const piping=new T.MeshStandardMaterial({color:0xc32926,roughness:.68});
  const thread=new T.MeshStandardMaterial({color:0xa2a7ae,roughness:.78});
  const helmet=createFormulaHelmet(T);body.add(helmet);
  if(ferrari)helmet.position.set(0,.797,.055);
  // Elliptical cross sections in millimetres. Shape the knuckles, wrist and
  // folds of the suit independently so the cuff tracks the moving grip.
  function fabric(parent,mat,sections){
    const pts=[],uv=[],indices=[],n=24;
    sections.forEach(([y,x,z,w,d],i)=>{
      for(let j=0;j<n;j++){
        const a=j*Math.PI*2/n,k=i*n+j,l=i*n+(j+1)%n;
        const fold=1+.025*Math.sin(5*a+i*.55)+.022*Math.sin(9*a-i*.6);
        pts.push((x+w*Math.cos(a)*fold)*.001,y*.001,(z+d*Math.sin(a)*fold)*.001);
        uv.push(j/n,y/100);
        if(i)indices.push(k-n,l-n,k,k,l-n,l);
      }
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,mat);parent.add(mesh);
    return mesh;
  }
  function seam(parent,mat,r,points){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p).multiplyScalar(.001)));
    parent.add(new T.Mesh(new T.TubeGeometry(path,12,r*.001,8),mat));
  }
  const arms=[];
  for(const s of [-1,1]){
    const glove=new T.Group();wheel.add(glove);
    glove.position.set(s*.12,-.003,0);glove.scale.x=s;
    fabric(glove,navy,[[46,7,4,1,1],[43,9,5,17,14],[34,12,6,24,22],[20,14,8,26,26],
      [2,13,13,27,26],[-16,13,19,29,24],[-30,14,24,29,22],[-44,17,30,28,19],[-54,19,33,22,14]]);
    for(let i=0;i<4;i++){
      const y=32-i*18;
      seam(glove,palm,9,[[27,y,11],[22,y,-10],[9,y,-23],[-8,y,-24],[-15,y,-15]]);
      seam(glove,palm,1,[[37,y,3],[37,y,16],[31,y,24]]);
    }
    seam(glove,navy,12,[[9,-23,29],[-7,-12,25],[-18,5,22],[-23,17,15]]);
    seam(glove,palm,10,[[-21,13,17],[-24,22,11],[-24,25,5]]);
    seam(glove,piping,1.6,[[30,31,21],[30,13,31],[29,-8,37],[33,-32,41]]);
    seam(glove,thread,.8,[[27,28,24],[27,12,33],[26,-8,39],[30,-32,43]]);
    seam(glove,thread,.8,[[0,26,28],[10,29,32],[21,24,33],[9,19,36],[16,11,39]]);
    const sleeve=new T.Group();body.add(sleeve);
    const rows=[[0,0,0,26,26],[-24,0,0,31,31],[-64,0,0,34,34],[-76,1,1,32,32],
      [-86,0,0,38,38],[-101,2,0,36,36],[-115,0,0,43,42],[-128,0,3,39,39],
      [-145,0,0,46,45],[-165,0,0,44,44],[-192,0,0,49,49],[-235,0,0,51,51],[-300,0,0,54,54]];
    fabric(sleeve,navy,rows);
    fabric(sleeve,palm,[[-17,0,0,31,31],[-48,0,0,34,34]]);
    fabric(sleeve,piping,[[-47,0,0,35,35],[-50,0,0,35,35]]);
    arms.push({s,sleeve});
  }
  const up=new T.Vector3(0,1,0),axis=new T.Vector3();
  return seated=>{
    helmet.visible=!seated;
    for(const {s,sleeve} of arms){
      const wrist=sleeve.position;
      wrist.set(s*.135,-.031,.028).applyQuaternion(wheel.quaternion).add(wheel.position);
      axis.set(s*.18,.31,ferrari?-.07:-.28).sub(wrist);
      sleeve.scale.y=axis.length()/.30;
      sleeve.quaternion.setFromUnitVectors(up,axis.normalize().negate());
    }
  };
}

function garageBadge(id,onReady){
  const c=document.createElement('canvas');c.width=288;c.height=192;
  const g=c.getContext('2d');
  g.translate(144,96);g.textAlign='center';g.textBaseline='middle';
  const silver=g.createLinearGradient(0,-80,0,85);
  silver.addColorStop(0,'#fff');silver.addColorStop(.52,'#a9bfd1');silver.addColorStop(1,'#fff');
  if(id==='w17'){
    g.strokeStyle=silver;g.lineWidth=6;
    g.beginPath();g.arc(0,-13,65,0,Math.PI*2);g.stroke();
    g.save();g.translate(0,-13);
    for(let i=0;i<3;i++){
      g.fillStyle=silver;g.fill(new Path2D('M-10 5L0 -65L10 5Z'));
      g.fillStyle='#8ba3b1';g.fill(new Path2D('M0 0L0 -65L10 5Z'));
      g.rotate(2*Math.PI/3);
    }
    g.restore();g.fillStyle='#46efcd';g.font='italic 900 28px Arial';g.fillText('PETRONAS',0,76);
  }else if(id==='amg'){
    g.transform(1,0,-.32,1,0,0);g.fillStyle=silver;
    for(let i=0;i<5;i++)g.fillRect(-124+i*13,-26,10-i*1.4,52);
    g.font='900 70px Arial';g.fillText('AMG',30,2,174);
  }else if(id==='gt3'){
    const shield=new Path2D('M-67 -69Q0 -94 67 -69L61 12Q57 59 0 85Q-57 59 -61 12Z');
    g.fillStyle='#efc975';g.fill(shield);g.save();g.clip(shield);
    g.fillStyle='#161b24';g.font='900 22px Arial';g.fillText('PORSCHE',0,-57,116);
    for(let i=0;i<8;i++){
      g.fillStyle=i%2?'#d83439':'#161b24';
      g.fillRect(i<4?0:-65,-42+i*15,65,15);
    }
    g.strokeStyle='#161b24';g.lineWidth=4;
    for(let i=0;i<3;i++)g.stroke(new Path2D('M-56 '+(-30+i*16)+'q18 9 33 -4M22 '+(24+i*14)+'q18 9 30 -4'));
    g.fillStyle='#efc975';g.fill(new Path2D('M-26 -23H26V10Q26 28 0 40Q-26 28 -26 10Z'));
    g.fillStyle='#161b24';g.fill(new Path2D('M-14 21L-6 4L-14 -4L-4 -2L2 -14L12 -17L17 -8L9 -10L7 3L15 11L12 21L6 9L-3 10Z'));g.restore();
  }else if(id==='sf26'){
    const shield=new Image();
    shield.onload=()=>{
      g.drawImage(shield,-62,-82,124,158);
      onReady();
    };
    shield.src='assets/images/sf26-badge.png';
  }else if(id==='rb22'){
    const marks=new Image();
    marks.onload=()=>{
      g.drawImage(marks,-144,-96,288,192);
      onReady();
    };
    marks.src='assets/images/rb22-badge.png';
    g.fillStyle='#fff';g.font='italic 900 26px Arial';g.fillText('R A C I N G',0,75);
  }
  return c;
}

// Mercedes AMG GT3 Evo 2020 by vecarz, CC BY 4.0. See models/CAR-CREDITS.txt.
function createAMG(T,car,model,scene){
  const target=new T.WebGLRenderTarget(512,144),mirrors=[],windows=[];
  const root=new T.Group(),wheel=new T.Group(),wheels=[],brakes=[];
  root.name='Mercedes-AMG GT3 Evo';
  root.position.y=-.07718;
  wheel.position.set(-.398,.714,.09);
  root.add(wheel);
  for(const front of [true,false])for(const side of [-1,1]){
    const pivot=new T.Group(),hub=new T.Group();
    pivot.position.set(side*(front?.8595:.865),front?.3422:.3583,front?-1.4037:1.2263);
    pivot.add(hub);root.add(pivot);
    wheels.push({pivot,hub,front,side});
  }
  const rotation=new T.Matrix4().makeRotationY(Math.PI/2),parts=[];
  model.updateMatrixWorld(true);
  model.traverse(o=>{if(o.isMesh)parts.push(o)});
  for(const mesh of parts){
    const {material,geometry}=mesh,name=material.name;
    geometry.applyMatrix4(rotation.clone().multiply(mesh.matrixWorld));
    mesh.position.setScalar(0);mesh.rotation.set(0,0,0);mesh.scale.setScalar(1);
    // Avoid a second full-scene transmission pass for the windshield.
    if(name.endsWith('windows_Glass_Inst')){
      material.transmission=0;material.transparent=true;material.opacity=.17;
      material.depthWrite=false;material.side=T.FrontSide;
    }
    if(/_(Tyre|Rim|Brake_Disc|Caliper)_Inst$/.test(name)){
      const ids=geometry.index.array,positions=geometry.attributes.position;
      const sections=wheels.map(()=>[]);
      for(let k=0;k<ids.length;k+=3){
        const v=ids[k],index=(positions.getZ(v)<0?0:2)+(positions.getX(v)<0?0:1);
        sections[index].push(v,ids[k+1],ids[k+2]);
      }
      sections.forEach((indices,i)=>{
        if(!indices.length)return;
        const part=new T.BufferGeometry(),{pivot,hub}=wheels[i];
        for(const [key,attribute] of Object.entries(geometry.attributes))part.setAttribute(key,attribute);
        part.setIndex(indices);
        const section=new T.Mesh(part,material);
        section.position.copy(pivot.position).negate();
        (name.endsWith('Caliper_Inst')?pivot:hub).add(section);
      });
    }else if(name.includes('Steering_Wheel')){
      mesh.position.copy(wheel.position).negate();wheel.add(mesh);
    }else{
      if(name.endsWith('_Lights')&&geometry.attributes.position.getZ(0)>0){
        mesh.material=material.clone();brakes.push(mesh.material);
      }
      root.add(mesh);
      if(name==='WorldGridMaterial')mirrors.push(liveMirrorGlass(T,mesh,target,true));
      if(name.endsWith('windows_Glass_Inst')||name.endsWith('Windows_Stickers'))windows.push(mesh);
    }
  }
  const canvas=document.createElement('canvas');canvas.width=288;canvas.height=192;
  const ctx=canvas.getContext('2d'),display=new T.CanvasTexture(canvas);
  display.colorSpace=T.SRGBColorSpace;
  const screen=new T.Mesh(new T.PlaneGeometry(.119,.081),new T.MeshBasicMaterial({map:display}));
  screen.position.set(-.399,.77,-.155);
  root.add(screen);
  let previous='';
  car.add(root);
  const rearView=createMirrorRenderer(T,car,scene,mirrors,target);
  return {root,wheels,wheel,rearView,update(driver,travel,seated=false){
    for(const glass of windows)glass.visible=!seated;
    const angle=frontWheelAngle(driver.steer,driver.velocity);
    for(const {front,pivot,hub} of wheels){
      if(front)pivot.rotation.y=-angle;
      hub.rotation.x=(hub.rotation.x-travel/(front?.34:.355))%(2*Math.PI);
    }
    wheel.rotation.z=-angle*3;
    for(const mat of brakes)mat.emissive.setHex(driver.brake?0xff1515:0x310000);
    screen.visible=seated;
    if(!seated)return;
    const speed=Math.round(Math.abs(driver.velocity)*3.6);
    const gear=driver.velocity<0?'R':speed?driver.gear:'N';
    const rpm=Math.round(driver.rpm/100)*100,key=[speed,gear,rpm].join('/');
    if(key===previous)return;
    previous=key;
    ctx.fillStyle='#081120';ctx.fillRect(0,0,288,192);
    const circuit=typeof race!=='undefined'&&race;
    ctx.fillStyle=rpm>=(circuit?trackCars.amg.shiftRPM:7800)?'#ff2639':'#60ffc3';
    ctx.fillRect(0,0,288*rpm/(circuit?trackCars.amg.redline:8100),12);
    ctx.textAlign='center';ctx.font='bold 144px Arial';ctx.fillText(gear,63,152);
    ctx.fillStyle='#fff';ctx.font='bold 74px Arial';ctx.fillText(speed,202,103);
    ctx.font='bold 28px Arial';ctx.fillText(rpm+' RPM',201,151);
    display.needsUpdate=true;
  }};
}

// Dimensions in the 992 model's local metres (+X left, +Z forward).
// The wheel and dashboard share one indexed glTF mesh. Keep the original UVs
// and split by connected component so the stalks and steering column stay put.
function splitSteeringWheel(T,model,wheel){
  const trim=model.children.find(o=>o.name.endsWith('InteriorA_Material'));
  const {geometry}=trim,positions=geometry.attributes.position,indices=geometry.index.array;
  trim.updateMatrix();
  const points=[],parent=[],seen=new Map();
  function find(i){
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}
    return i;
  }
  for(let i=0;i<positions.count;i++){
    const p=new T.Vector3().fromBufferAttribute(positions,i).applyMatrix4(trim.matrix);
    const key=p.toArray().map(v=>Math.round(v*10000)).join();
    if(!seen.has(key))seen.set(key,i);
    points.push(p);parent.push(seen.get(key));
  }
  for(let i=0;i<indices.length;i+=3){
    const root=find(indices[i]);
    parent[find(indices[i+1])]=root;parent[find(indices[i+2])]=root;
  }
  const fixed=new Set(),rim=[],rest=[];
  points.forEach(({x,y,z},i)=>{
    if(x<.159||x>.521||y<.600||y>.946||z<.137||z>.308)fixed.add(find(i));
  });
  for(const i of indices)(fixed.has(find(i))?rest:rim).push(i);
  const rotating=new T.BufferGeometry();
  for(const [name,attr] of Object.entries(geometry.attributes))rotating.setAttribute(name,attr);
  rotating.setIndex(rim);geometry.setIndex(rest);
  const mesh=new T.Mesh(rotating,trim.material);
  mesh.name='GT3 steering wheel';
  mesh.applyMatrix4(trim.matrix);model.add(mesh);
  wheel.attach(mesh);
}

function createCockpit(T,model,car,scene){
  const rearView=createRearView(T,model,car,scene);
  function group(parent,x=0,y=0,z=0){
    const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
  }
  // Retain the baked grain and normal maps, with soft fill in deep shadow.
  for(const mesh of model.children){
    if(!mesh.name.includes('Interior')||!mesh.material.map)continue;
    const m=mesh.material;
    m.metalness=.18;m.roughness=.72;
    m.emissiveMap=m.map;m.emissive.setRGB(.19,.205,.24);m.needsUpdate=true;
  }
  const cabin=group(model,.34,.773,.205);
  cabin.rotation.y=Math.PI;
  const column=group(cabin);column.rotation.x=-.274;
  const wheel=group(column);
  splitSteeringWheel(T,model,wheel);
  const driverView=group(cabin);
  const paint=(color,shininess=16)=>new T.MeshPhongMaterial({color,shininess,specular:0x222632});
  const leather=paint(0x191c24,10),black=paint(0x08090d),red=paint(0xbd1d12),ivory=paint(0xf2eee4);
  const sphere=new T.SphereGeometry(1,16,12);
  function part(parent,geo,mat,x,y,z,w=1,h=1,d=1){
    const obj=new T.Mesh(geo,mat);obj.position.set(x,y,z);obj.scale.set(w,h,d);parent.add(obj);return obj;
  }
  const pad=(p,...args)=>part(p,sphere,...args);
  // Marker stitched around the stock wheel at twelve o'clock.
  const marker=new T.TorusGeometry(.162,.017,16,12,.088);
  part(wheel,marker,paint(0xffbd19),0,0,.0055).rotation.z=Math.PI/2-.044;
  const hands=group(wheel);hands.scale.setScalar(.00072);
  const arms=[];
  for(const side of [-1,1]){
    const grip=group(hands,side*229,0,0);
    grip.scale.x=side;
    // Four bent fingers wrap behind the rim. Thumb rests on the inner spoke.
    for(let i=0;i<4;i++){
      const finger=group(grip,-4,55-i*24,0);
      finger.rotation.z=.17-i*.095;
      pad(finger,black,-9,0,-29,41,14,16);
      pad(finger,leather,22,0,5,24,14,34);
      pad(finger,red,24,0,25,17,12,17);
    }
    pad(grip,red,19,1,36,48,68,27).rotation.z=-.14;
    pad(grip,leather,24,-4,51,38,56,17);
    pad(grip,red,18,47,45,39,18,17);
    pad(grip,ivory,14,50,57,31,5,7);
    pad(grip,black,25,46,59,22,3,6);
    for(let i=-1;i<=1;i++)pad(grip,ivory,21+i*12,4,68,3,24,2).rotation.z=-.36;
    pad(grip,red,-16,6,39,23,47,23).rotation.z=.64;
    pad(grip,ivory,-39,38,37,18,23,17).rotation.z=.64;
    pad(grip,black,-38,47,27,16,15,14);
    const sleeve=group(driverView),cuff=group(driverView);
    part(sleeve,new T.CylinderGeometry(.031,.057,1,18),leather,0,-.5,0);
    part(cuff,new T.CylinderGeometry(.034,.041,.066,18),red,0,-.021,0);
    part(cuff,new T.CylinderGeometry(.04,.041,.009,18),ivory,0,-.046,0);
    part(cuff,new T.CylinderGeometry(.037,.039,.013,18),black,0,-.033,0);
    arms.push({side,sleeve,cuff,wrist:new T.Vector3()});
  }
  const up=new T.Vector3(0,1,0),axis=new T.Vector3();
  function screen(w,h,width,height,x,y,z,tilt){
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    texture.minFilter=T.LinearFilter;texture.generateMipmaps=false;
    const material=new T.MeshBasicMaterial({map:texture,toneMapped:false,alphaTest:.5});
    const face=part(driverView,new T.PlaneGeometry(width,height),material,x,y,z);
    face.rotation.x=tilt;
    return {ctx:canvas.getContext('2d'),texture};
  }
  const cluster=screen(960,320,.326,.109,0,.032,-.177,-.19);
  const pcm=screen(640,256,.226,.086,.326,.006,-.164,-.38);
  const TAU=Math.PI*2;
  function label(g,text,x,y,size,color='#fff'){
    g.fillStyle=color;g.textAlign='center';g.font='bold '+size+'px Arial';g.fillText(text,x,y);
  }
  function arc(g,x,y,r,from,to,color,line){
    g.strokeStyle=color;g.lineWidth=line;g.beginPath();g.arc(x,y,r,from,to);g.stroke();
  }
  // Bake the dial faces once. Only needles, digits and LEDs change with engine speed.
  const face=document.createElement('canvas');face.width=960;face.height=320;
  const bg=face.getContext('2d');
  const angle=n=>Math.PI*(.74+1.52*n/9);
  function disc(g,x,y,r,color){
    g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
  }
  for(const x of [185,775,480]){
    const main=x===480,r=main?159:133;
    const rim=bg.createLinearGradient(0,4,0,316);
    for(const [stop,color] of [[0,'#ecf3fb'],[.29,'#727d8c'],[.54,'#232c36'],[1,'#9aa4ae']])rim.addColorStop(stop,color);
    const dial=bg.createRadialGradient(x,185,20,x,160,r);
    dial.addColorStop(0,'#111620');dial.addColorStop(.8,'#202730');dial.addColorStop(1,'#070a0e');
    disc(bg,x,160,r,rim);disc(bg,x,160,r-(main?7:4),dial);
    arc(bg,x,160,r-12,0,TAU,'#39404a',2);
    if(!main){
      arc(bg,x,160,111,angle(0),angle(9),'#495363',5);
      for(let i=0;i<=24;i++){
        const a=angle(i*9/24);
        arc(bg,x,160,103,a-.009,a+.009,'#87909e',i%3?5:12);
      }
    }
  }
  arc(bg,480,160,136,angle(8),angle(9),'#e62f20',23);
  for(let i=0;i<=45;i++){
    const a=angle(i/5);
    arc(bg,480,160,137,a-.01,a+.01,'#fff',i%5?8:20);
    if(i%5===0)label(bg,i/5,480+106*Math.cos(a),171+106*Math.sin(a),32);
  }
  label(bg,'GT3',480,213,29,'#f0f2f6');
  label(bg,'km/h',185,225,28,'#ccd8e6');
  label(bg,'PDK',775,227,24,'#b1bfce');
  let last='',lastPanel='',nextScreen=0;
  function display(d,t){
    const speed=Math.round(Math.abs(d.velocity)*3.6),rpm=Math.round(d.rpm/25)*25;
    const gear=speed?(d.velocity<0?'R':d.gear):'N',gas=Math.round(d.throttle*24);
    const panelKey=[rpm,gas,d.brake].join('/');
    if(panelKey!==lastPanel&&t>=nextScreen){
      nextScreen=t+50;lastPanel=panelKey;
      const g=pcm.ctx;
      g.fillStyle='#080c13';g.fillRect(0,0,640,256);
      g.fillStyle='#1d2631';g.fillRect(0,0,640,50);
      g.fillStyle='#f33e28';g.fillRect(0,0,8,50);
      label(g,'911 GT3',98,36,31);label(g,'SPORT',552,35,26,'#ffca53');
      label(g,'RPM',138,106,26,'#c0cad8');
      label(g,rpm,138,186,70);
      for(const [y,caption,count,color] of [[115,'GAS',gas,'#44f5b7'],[187,'BRAKE',d.brake?24:0,'#ff534a']]){
        label(g,caption,319,y,24);
        for(let i=0;i<24;i++){
          g.fillStyle=i<count?color:'#354354';
          g.fillRect(382+10*i,y-23,7,26);
        }
      }
      pcm.texture.needsUpdate=true;
    }
    const key=[speed,rpm,gear,d.brake].join('/');
    if(last===key)return;
    last=key;
    const g=cluster.ctx;
    g.clearRect(0,0,960,320);g.drawImage(face,0,0);
    arc(g,185,160,111,angle(0),angle(9*speed/320),'#f9c03d',8);
    arc(g,775,160,111,angle(0),angle(rpm/1000),rpm>=8200?'#ff432b':'#eff4ff',7);
    label(g,speed,185,185,88);label(g,gear,775,191,112,'#ffc046');
    for(let i=0;i<9;i++){
      const lit=rpm>=4000+i*550;
      const color=i<4?'#45f49f':i<7?'#ffc43d':'#ff382d';
      disc(g,480+(i-4)*14,246,5.5,lit?color:'#434852');
    }
    g.save();g.translate(480,160);g.rotate(angle(rpm/1000));
    g.fillStyle='#ff3d23';g.beginPath();g.moveTo(-26,-6);g.lineTo(146,-2);g.lineTo(146,2);g.lineTo(-26,6);g.fill();g.restore();
    disc(g,480,160,18,'#949fac');disc(g,480,160,14,'#171c24');
    cluster.texture.needsUpdate=true;
  }
  function update(seated,driver,t){
    driverView.visible=hands.visible=seated;
    wheel.rotation.z=-frontWheelAngle(driver.steer,driver.velocity)*2.65;
    if(!seated)return;
    for(const {side,sleeve,cuff,wrist} of arms){
      wrist.set(side*.178,-.026,.022).applyQuaternion(wheel.quaternion).applyQuaternion(column.quaternion);
      axis.set(side*.293,-.28,.235).sub(wrist);
      sleeve.scale.y=axis.length();
      sleeve.position.copy(wrist);cuff.position.copy(wrist);
      sleeve.quaternion.setFromUnitVectors(up,axis.normalize().negate());
      cuff.quaternion.copy(sleeve.quaternion);
    }
    display(driver,t);
  }
  return {update,rearView};
}

// Both mirrors sample the same low-resolution rear view. Copy only the glass
// triangles so their outlines follow the stock bezels at any camera angle.
function createRearView(T,model,car,scene){
  const glass=model.children.find(o=>o.name.endsWith('Coloured_Material'));
  const {position}=glass.geometry.attributes,indices=glass.geometry.index.array;
  const target=new T.WebGLRenderTarget(512,144);
  const material=new T.MeshBasicMaterial({map:target.texture,side:T.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3});
  const points=[],uv=[],faces=[],regions=new Map();
  glass.updateMatrix();
  for(let i=0;i<position.count;i++){
    const p=new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(glass.matrix);
    const {x,y,z}=p;
    const center=Math.abs(x)<.12&&y>1.07&&y<1.14&&z>.19&&z<.25;
    const side=Math.abs(x)>.83&&y>.85&&y<.98&&z>.2&&z<.275;
    if(!center&&!side)continue;
    regions.set(i,{index:points.length/3,id:center?0:Math.sign(x)});
    points.push(x,y,z-.001);
    // Image is horizontally reversed, with the left mirror sampling the left lane.
    if(center)uv.push(.5+(x-.01)*3.3,.49+(y-1.106)*13);
    else uv.push(.5+Math.sign(x)*.32+(x-Math.sign(x)*.918)*1.7,.5+(y-.91)*6.2);
  }
  for(let i=0;i<indices.length;i+=3){
    const a=regions.get(indices[i]),b=regions.get(indices[i+1]),c=regions.get(indices[i+2]);
    if(a&&a.id===b?.id&&a.id===c?.id)faces.push(a.index,b.index,c.index);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(faces);
  const mirrors=new T.Mesh(geometry,material);model.add(mirrors);
  return createMirrorRenderer(T,car,scene,[mirrors],target);
}
// Both F1 cars and the AMG have dedicated glass meshes. Project the rear view
// onto their original vertices instead of laying rectangles over the bezels.
function liveMirrorGlass(T,source,target,amg=false){
  const geometry=new T.BufferGeometry(),position=source.geometry.attributes.position;
  geometry.setAttribute('position',position);
  geometry.setIndex(source.geometry.index);
  const boxes=new Map(),zones=[];
  for(let i=0;i<position.count;i++){
    const point=new T.Vector3().fromBufferAttribute(position,i);
    const zone=amg&&Math.abs(point.x)<.5?(point.y>.94?'center':'monitor'):Math.sign(point.x);
    if(!boxes.has(zone))boxes.set(zone,new T.Box3());
    boxes.get(zone).expandByPoint(point);
    zones.push(zone);
  }
  const uv=[];
  for(let i=0;i<position.count;i++){
    const zone=zones[i],{min,max}=boxes.get(zone);
    const u=(position.getX(i)-min.x)/(max.x-min.x);
    const v=(position.getY(i)-min.y)/(max.y-min.y);
    // A rear-facing camera sees car-left at high U. Reverse once, with
    // a small overlap beside the centreline so following cars stay visible.
    const side=typeof zone==='number';
    const width=side?.545:zone==='center'?.78:.42;
    const height=side?(amg?.86:.49):zone==='center'?.68:.90;
    uv.push(.5-(side?zone*.222:0)+(.5-u)*width,.51+(v-.5)*height);
  }
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const panel=new T.Mesh(geometry,new T.MeshBasicMaterial({map:target.texture,side:T.DoubleSide}));
  panel.name='Live mirror';panel.visible=false;panel.stockGlass=source;
  source.parent.add(panel);
  return panel;
}
function createMirrorRenderer(T,car,scene,panels,target){
  const formula=!target;
  if(formula){
    target=new T.WebGLRenderTarget(512,144);
    panels=panels.map(source=>liveMirrorGlass(T,source,target));
  }
  const rear=new T.PerspectiveCamera(24,512/144,.3,170);
  const look=new T.Vector3();
  let next=0,previousHz=0;
  const renderMirror=(renderer,t,enabled,moving,hz=30)=>{
    for(const panel of panels){
      panel.visible=enabled;
      if(panel.stockGlass)panel.stockGlass.visible=!enabled;
    }
    if(!enabled){next=0;return}
    // Keep a steady cadence across refresh rates. Refresh immediately on launch
    // or quality changes instead of waiting for the next stationary frame.
    const rate=moving?hz:4,interval=1000/rate;
    if(rate===previousHz&&t+.5<next)return;
    if(rate!==previousHz||t-next>=interval)next=t;
    previousHz=rate;
    next+=interval;
    const width=hz>=60?640:hz>=30?512:320;
    if(target.width!==width)target.setSize(width,width*9/32);
    rear.position.set(0,formula ? .8 : 1.07,2.21).applyMatrix4(car.matrixWorld);
    look.set(0,.6,17).applyMatrix4(car.matrixWorld);
    rear.up.set(0,1,0).transformDirection(car.matrixWorld);
    rear.lookAt(look);
    const previous=renderer.getRenderTarget(),visible=car.visible;
    car.visible=false;
    try{
      renderer.setRenderTarget(target);
      renderer.render(scene,rear);
    }finally{
      renderer.setRenderTarget(previous);
      car.visible=visible;
    }
  };
  renderMirror.dispose=()=>target.dispose();
  return renderMirror;
}

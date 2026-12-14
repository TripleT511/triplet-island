function createMobileDrive(canvas,{T,scene,camera,canDrive,onDrive,onRelease}){
  const input={sample,reset,alignGuide};
  const contacts=new Map(),hint=document.getElementById('touchHint');
  const ray=new T.Raycaster(),pointer=new T.Vector2(),hit=new T.Vector3();
  const ground=new T.Plane(new T.Vector3(0,1,0),-.16);
  const inner=2.45,outer=4.1,quarter=Math.PI/4;
  let anchor=null,active=false,pinching=false,braking=false,hold,ignoreClickUntil=0;

  // The guide lies on the same plane as the touch target, including in portrait mode.
  const guide=new T.Group();
  guide.rotation.x=-Math.PI/2;
  guide.visible=false;
  scene.add(guide);
  function arc(low,high,start,length,color,opacity,segments=96,rows=1){
    const mesh=new T.Mesh(new T.RingGeometry(low,high,segments,rows,start,length),
      new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,fog:false}));
    mesh.renderOrder=10;
    guide.add(mesh);
    return mesh;
  }
  arc(inner-.05,inner+.05,0,Math.PI*2,0xffffff,.85);
  const forward=arc(outer-.06,outer+.06,-quarter,6*quarter,0xffffff,.8);
  const reverse=arc(outer-.08,outer+.08,-3*quarter,2*quarter,0xff7857,.95);
  const marker=arc(.01,.19,0,Math.PI*2,0xffdc76,1);
  const sector=arc(inner,outer,-.12,.24,0xffdc76,.55,8,32);

  marker.material.depthTest=sector.material.depthTest=false;
  const up=new T.Vector3(0,1,0),flatGuide=guide.quaternion.clone();
  function alignGuide(){
    if(!guide.visible)return;
    guide.position.set(state.x,.16+(race?.height??0),-state.z);
    guide.quaternion.setFromUnitVectors(up,ground.normal).multiply(flatGuide);
    forward.rotation.z=reverse.rotation.z=-state.angle;
  }

  function sample(angle,velocity){
    if(active&&!canDrive())reset();
    if(!active){
      if(Math.abs(velocity)<.15)braking=false;
      return {steer:0,throttle:0,braking};
    }
    const point=contacts.values().next().value;
    const rect=canvas.getBoundingClientRect();
    pointer.set(2*(point.x-rect.left)/rect.width-1,1-2*(point.y-rect.top)/rect.height);
    // In the driver's seat the rear axle is behind the camera.
    if(cockpitEnabled||autoGas){
      guide.visible=false;
      const y=(1-pointer.y)*.5;
      const steer=Math.sign(pointer.x)*T.MathUtils.smoothstep(Math.abs(pointer.x),.08,.78);
      if(autoGas)return {steer,throttle:0,braking:false};
      return {steer,throttle:y<.68?1:y>.82?-1:0,braking:y>=.68&&y<=.82};
    }
    ray.setFromCamera(pointer,camera);
    // A touch above the horizon still means full throttle.
    const grade=Math.tan(race?.pitch??0);
    ground.normal.set(-Math.sin(angle)*grade,1,Math.cos(angle)*grade).normalize();
    ground.constant=-ground.normal.dot(hit.set(state.x,.16+(race?.height??0),-state.z));
    const dot=ray.ray.direction.dot(ground.normal);
    if(dot>-.001)ray.ray.direction.addScaledVector(ground.normal,-.001-dot);
    ray.ray.intersectPlane(ground,hit);
    const dx=hit.x-state.x,dz=-hit.z-state.z;
    const distance=Math.hypot(dx,dz),heading=Math.atan2(dx,dz);
    const progress=T.MathUtils.clamp((distance-inner)/(outer-inner),0,1);
    const delta=heading-angle;
    const error=Math.atan2(Math.sin(delta),Math.cos(delta));
    const backing=Math.abs(error)>3*quarter;
    const turn=backing?Math.sign(error)*Math.PI-error:error;
    guide.visible=true;

    marker.position.set(Math.sin(heading)*Math.min(distance,outer),Math.cos(heading)*Math.min(distance,outer),.02);
    marker.visible=sector.visible=progress>0;
    sector.rotation.z=Math.PI/2-heading;
    sector.geometry.setDrawRange(0,Math.round(progress*32)*8*6);
    sector.material.color.setHex(backing?0xff7857:0xffdc76);
    if(!progress)return {steer:0,throttle:0,braking:true};
    return {steer:T.MathUtils.clamp(turn/quarter,-1,1),throttle:(backing?-1:1)*progress**3,braking:false};
  }

  function stop(){
    clearTimeout(hold);
    if(active||pinching)ignoreClickUntil=performance.now()+400;
    if(active)braking=!autoGas;
    active=guide.visible=false;
  }
  function reset(){
    stop();contacts.clear();anchor=null;pinching=braking=false;
  }
  function start(){
    if(active||pinching||contacts.size!==1||!canDrive())return;
    active=true;hint.hidden=true;onDrive();
  }
  if(!window.PointerEvent)return input;
  document.body.classList.add('touch-gestures');
  canvas.addEventListener('pointerdown',event=>{
    if(event.pointerType!=='touch'||!canDrive()||contacts.size>=2)return;
    const point={x:event.clientX,y:event.clientY};
    contacts.set(event.pointerId,point);
    if(contacts.size===1){
      anchor=point;ignoreClickUntil=0;
      // Leave quick taps available for landmarks and letters.
      hold=setTimeout(start,125);
    }else{pinching=true;stop()}
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event=>{
    const previous=contacts.get(event.pointerId);
    if(!previous)return;
    if(!canDrive()){reset();return}
    const current={x:event.clientX,y:event.clientY};
    contacts.set(event.pointerId,current);
    if(!pinching&&Math.hypot(current.x-anchor.x,current.y-anchor.y)>7)start();
  });
  function finish(event){
    if(!contacts.delete(event.pointerId))return;
    if(active&&event.type==='pointerup')onRelease();
    stop();
    if(!contacts.size){anchor=null;pinching=false}
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,finish);
  canvas.addEventListener('click',event=>{
    if(performance.now()<ignoreClickUntil){
      event.preventDefault();event.stopImmediatePropagation();
    }
  },true);
  window.addEventListener('blur',reset);
  window.addEventListener('orientationchange',reset);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()});
  return input;
}

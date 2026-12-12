function createMobileDrive(canvas,{canDrive,onDrive,onRelease,onCamera}){
  const input={throttle:0,steer:0,reset};
  const contacts=new Map(),stick=document.getElementById('driveStick');
  const hint=document.getElementById('touchHint');
  let anchor=null,dragged=false,ignoreClickUntil=0;
  const maxDrag=54,deadZone=8;
  if(!window.PointerEvent)return input;
  document.body.classList.add('touch-gestures');

  function clearStick(){
    input.throttle=input.steer=0;
    stick.hidden=true;
  }
  function reset(){
    if(dragged)ignoreClickUntil=performance.now()+400;
    contacts.clear();anchor=null;dragged=false;
    clearStick();
  }
  function startDriving(){
    if(dragged)return;
    dragged=true;hint.hidden=true;onDrive();
  }
  canvas.addEventListener('pointerdown',event=>{
    if(event.pointerType!=='touch'||!canDrive()||contacts.size>=2)return;
    const point={x:event.clientX,y:event.clientY};
    contacts.set(event.pointerId,point);
    if(contacts.size===1){
      anchor=point;
      dragged=false;
      ignoreClickUntil=0;
      stick.style.left=point.x+'px';stick.style.top=point.y+'px';
    }else clearStick();
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event=>{
    const previous=contacts.get(event.pointerId);
    if(!previous)return;
    if(!canDrive()){reset();return}
    const current={x:event.clientX,y:event.clientY};
    contacts.set(event.pointerId,current);
    if(contacts.size===2){
      const other=[...contacts.values()].find(point=>point!==current);
      const distance=Math.hypot(current.x-other.x,current.y-other.y);
      const previousDistance=Math.hypot(previous.x-other.x,previous.y-other.y);
      if(distance>12&&previousDistance>12){
        startDriving();
        onCamera((current.x-previous.x)/2,(current.y-previous.y)/2,previousDistance/distance);
      }
      return;
    }
    const dx=current.x-anchor.x,dy=current.y-anchor.y,length=Math.hypot(dx,dy);
    if(length<=deadZone){clearStick();return}
    startDriving();
    const strength=(Math.min(length,maxDrag)-deadZone)/((maxDrag-deadZone)*length);
    input.steer=dx*strength;input.throttle=-dy*strength;
    const travel=Math.min(1,32/length);
    stick.style.setProperty('--stick-x',dx*travel+'px');
    stick.style.setProperty('--stick-y',dy*travel+'px');
    stick.hidden=false;
  });
  function finish(event){
    if(!contacts.delete(event.pointerId))return;
    clearStick();
    if(dragged){
      ignoreClickUntil=performance.now()+400;
      if(event.type==='pointerup')onRelease();
    }
    const remaining=contacts.values().next().value;
    if(remaining){
      anchor=remaining;
      stick.style.left=remaining.x+'px';stick.style.top=remaining.y+'px';
    }else{
      anchor=null;dragged=false;
    }
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,finish);
  canvas.addEventListener('click',event=>{
    if(performance.now()<ignoreClickUntil){
      event.preventDefault();event.stopImmediatePropagation();
    }
  },true);
  window.addEventListener('blur',reset);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()});
  return input;
}

const $=id=>document.getElementById(id);
const pressed=new Map(),visited=new Set(),panel=$('panel');
function held(action){
 for(const input of pressed.values())if(input===action)return true;
 return false;
}
const pit=$('pit'),circuitPicker=$('circuitPicker'),assists=$('assists');
const drivingDialogOpen=()=>panel.open||pit.open||circuitPicker.open||assists.open;
const settings=$('settings'),graphics=$('graphics');
function readPreference(name){
 try{return localStorage.getItem('triplet.'+name)}catch{return null}
}
function savePreference(name,value){
 try{localStorage.setItem('triplet.'+name,value)}catch{}
}
let driving=false,lastTime=0,dirty=true,engine=null,master=null,surf=null,rainGain=null,crickets=null,noiseBuffer=null;
let enabled=earlyLaunchSound||readPreference('audio')!=='off';
if(earlyLaunchSound)savePreference('audio','on');
const launchVolume=2.3,drivingVolume=2.1;
let islandView=null,nearbyArea=null,routeTarget=gpEntrance,impactCooldown=0,impactStrength=0,simTime=0;
let lastMini=-Infinity,mapPending=true;
let adaptiveEffects=true,sampleMs=0,sampleFrames=0,lastHud=-Infinity,hudPending=true;
const savedGraphics=readPreference('graphics');
graphics.value=['auto','high','eco'].includes(savedGraphics)?savedGraphics:'auto';
graphics.onchange=()=>{
 savePreference('graphics',graphics.value);
 adaptiveEffects=true;sampleMs=sampleFrames=0;
 islandView?.setGraphics(graphics.value);
};
function updateGraphics(elapsed){
 if(graphics.value!=='auto'||elapsed<=0){sampleMs=sampleFrames=0;return}
 sampleMs+=elapsed;sampleFrames++;
 if(sampleFrames<(adaptiveEffects?4:12)||sampleMs<(adaptiveEffects?650:5000))return;
 const average=sampleMs/sampleFrames;
 if(adaptiveEffects?average>25:average<15){
   adaptiveEffects=!adaptiveEffects;
   islandView.setGraphics('auto',adaptiveEffects);
 }
 sampleFrames=sampleMs=0;
}
function playImpact(speed,type){
 if(impactCooldown>0&&type!=='burst')return;
 impactCooldown=.17;impactStrength=Math.min(1,speed/7);
 if(!engine||!enabled)return;
 const ac=engine.context,osc=ac.createOscillator(),gain=ac.createGain(),now=ac.currentTime;
 const burst=type==='burst',duration=burst?.31:.14;
 const pitch=burst?128:type==='ball'?220:type==='cone'?145:78;
 osc.type=type==='crate'?'triangle':'sine';osc.frequency.setValueAtTime(pitch,now);
 osc.frequency.exponentialRampToValueAtTime(pitch*.42,now+.12);
 gain.gain.setValueAtTime(.025+.07*impactStrength,now);gain.gain.exponentialRampToValueAtTime(.001,now+duration);
 osc.connect(gain);gain.connect(master);osc.start(now);osc.stop(now+duration+.01);
 if(burst||type==='solid'||type==='crate'||type==='cone'){
   const noise=ac.createBufferSource(),filter=ac.createBiquadFilter(),level=ac.createGain();
   noise.buffer=noiseBuffer;filter.type='lowpass';filter.frequency.setValueAtTime(2700,now);filter.frequency.exponentialRampToValueAtTime(260,now+.25);
   level.gain.setValueAtTime(burst?.25:.06*impactStrength,now);level.gain.setTargetAtTime(.0001,now+.012,burst?.06:.018);noise.connect(filter);filter.connect(level);level.connect(master);noise.start(now);noise.stop(now+duration);
   noise.onended=()=>{noise.disconnect();filter.disconnect();level.disconnect()};
 }
 osc.onended=()=>{osc.disconnect();gain.disconnect()};
}
const launch=$('launch'),progress=$('launchProgress'),statusText=$('launchStatus'),runtime=$('threeRuntime');
const launchPercent=$('launchPercent'),launchRetry=$('launchRetry');
const launchRPM=$('launchRPM'),launchRevMeter=$('launchRevMeter');
const launchSoundButton=$('launchSound');
const startingLights=[...launch.querySelectorAll('.launchLights i')];
const lightThresholds=[10,28,46,65,85];
const rpmFormat=new Intl.NumberFormat('vi-VN',{useGrouping:'always',maximumFractionDigits:0});
const loadDisplayMs=1800,redLightHoldMs=850;
let loading=true,sceneAttempted=false,revealPending=false,launchFailed=false;
let launchTarget=0,launchDisplay=0,launchStartedAt=0,lastLaunchFrame=0,firstSceneFrame=false,readyAt=0,displayedRPM=idleRPM;
let launchSound=enabled,launchAutoplayTried=false,revTime=0;
let launchTapAt=earlyLaunchSound?performance.now():0;
function updateLaunchSound(rpm,load){
 if(!launchSound||document.hidden||engine?.context.state!=='running')return;
 master.gain.setTargetAtTime(launchVolume,engine.context.currentTime,.045);
 engine.update({vehicle:state.vehicle,rpm,load,shift:0,velocity:0},true);
}
function syncLaunchSoundButton(){
 const playing=launchSound&&engine?.context.state==='running';
 launchSoundButton.setAttribute('aria-pressed',String(playing));
 $('launchSoundLabel').textContent=playing?'Tắt tiếng máy':launchSound?'Chạm để nghe máy':'Bật tiếng máy';
}
function setLaunchSound(on,explicit=false){
 launchSound=on;
 if(on){
   if(explicit)launchTapAt=performance.now();
   initAudio(explicit);
   updateLaunchSound(displayedRPM,.48);
 }
 else if(engine)master.gain.setTargetAtTime(0,engine.context.currentTime,.045);
 syncLaunchSoundButton();
}
document.removeEventListener('click',captureEarlyLaunchSound);
launchSoundButton.onclick=()=>{
 if(launchSound&&engine?.context.state==='running'){setLaunchSound(false);return}
 enabled=true;savePreference('audio','on');syncAudioButton();
 setLaunchSound(true,true);
};
function unlockAudio(e){
 if(!e.isTrusted||engine?.context.state==='running')return;
 if(e.target instanceof Element&&e.target.closest('#launchSound, #audio'))return;
 if(loading ? launchSound&&!revealPending&&!launchFailed : enabled)initAudio();
}
window.addEventListener('click',unlockAudio);
window.addEventListener('keydown',unlockAudio);
window.addEventListener('touchend',unlockAudio,{passive:true});
syncLaunchSoundButton();
function showLaunchRPM(rpm){
 if(displayedRPM===rpm)return;
 displayedRPM=rpm;
 launchRPM.textContent=rpmFormat.format(rpm);
 launchRevMeter.style.setProperty('--rev',rpm/90+'%');
}
function launchMessage(value,message){
 launchTarget=Math.max(launchTarget,value);
 if(statusText.textContent!==message)statusText.textContent=message;
}
function launchFailure(message){
 launchFailed=true;
 setLaunchSound(false);launchSoundButton.hidden=true;
 showLaunchRPM(idleRPM);
 startingLights.forEach(light=>light.classList.remove('lit'));
 statusText.textContent=message;
 launchRetry.hidden=false;
 launchRetry.onclick=()=>location.reload();
}
function afterLaunchPaint(){
 return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
}
async function prepareIsland(){
 try{
   launchMessage(12,'Đang dựng cảnh trên đảo…');
   await afterLaunchPaint();
   islandView=await createIsland($('island'),launchMessage,afterLaunchPaint);
   islandView.setGraphics(graphics.value);
 }catch(error){
   console.error(error);
   launchFailure('Chưa mở được cảnh 3D. Hãy kiểm tra tăng tốc đồ họa của trình duyệt.');
 }
}
async function prepareFirstFrame(){
 try{
   launchMessage(94,'Đang chuẩn bị khung hình đầu tiên…');
   await afterLaunchPaint();
   await islandView.render(performance.now(),true);
   launchMessage(97,'Đang hoàn tất khung hình…');
   await afterLaunchPaint();
   islandView.render(performance.now());
   syncWeatherIcon();
   launchMessage(100,'Giữ ga · Chờ đèn tắt');
 }catch(error){
   console.error(error);
   launchFailure('Chưa dựng được khung hình. Hãy thử tải lại.');
 }
}
function drawLaunch(t){
 if(revealPending||launchFailed)return;
 if(runtime.dataset.failed){launchFailure('Chưa tải được bộ dựng cảnh 3D.');return}
 if(!launchAutoplayTried){
   launchAutoplayTried=true;
   if(launchSound&&(earlyLaunchSound||navigator.getAutoplayPolicy?.('audiocontext')!=='disallowed'))setLaunchSound(true);
 }
 if(window.THREE&&!sceneAttempted){
   sceneAttempted=true;
   prepareIsland();
 }
 if(islandView?.failed){launchFailure('Chưa tải được xe. Hãy thử tải lại.');return}
 if(islandView&&!firstSceneFrame){
   if(islandView.sceneReady){
     firstSceneFrame=true;
     prepareFirstFrame();
   }else{
     const loaded=islandView.loadedSurfaces;
     launchMessage(43+loaded*5+(islandView.ready?15:0),
       islandView.ready?'Đang chuẩn bị vật liệu và ánh sáng…':'Đang đưa '+garageCars[state.vehicle].name+' ra vạch xuất phát…');
   }
 }
 const frameTime=Math.min(100,lastLaunchFrame?t-lastLaunchFrame:16);
 lastLaunchFrame=t;
 launchStartedAt||=t;
 const steady=reducedMotion.matches;
 const limit=(t-launchStartedAt)*100/loadDisplayMs;
 launchDisplay=steady?launchTarget:Math.min(launchTarget,limit,launchDisplay+frameTime*.095);
 const percent=Math.floor(launchDisplay);
 if(progress.value!==percent){
   progress.value=percent;
   launchPercent.textContent=percent+'%';
   startingLights.forEach((light,i)=>light.classList.toggle('lit',percent>=lightThresholds[i]));
 }
 const rise=(launchDisplay/100)**.82;
 revTime+=frameTime/1000;
 if(percent===100)readyAt||=t;
 const holdElapsed=readyAt?t-readyAt:0;
 const beat=(readyAt ? .15+holdElapsed/1180 : revTime/1.18)%1;
 const rising=beat<.29;
 const pedal=rising?beat/.29:1-(beat-.29)/.71;
 const pulse=pedal*pedal*(3-2*pedal);
 const ceiling=idleRPM+(redlineRPM-350-idleRPM)*rise;
 const rpm=Math.max(idleRPM,ceiling-(220+1280*rise)*(1-pulse));
 showLaunchRPM(Math.round((steady?ceiling:rpm)/20)*20);
 updateLaunchSound(rpm,rising?.58+.42*pulse:.14+.37*pulse);
 if(percent<100)return;
 if(!steady&&holdElapsed<redLightHoldMs)return;
 if(launchSound&&launchTapAt&&t-launchTapAt<550)return;
 revealPending=true;
 setLaunchSound(false);
 startingLights.forEach(light=>light.classList.remove('lit'));
 launch.classList.add('lights-out');
 statusText.textContent='Xuất phát';
 showLaunchRPM(6420);
 afterLaunchPaint().then(()=>{
   launch.classList.add('departing');
   setTimeout(()=>{
     loading=false;launch.hidden=true;document.body.classList.remove('starting');
     document.querySelector('header').inert=document.querySelector('main').inert=false;
     lastTime=0;dirty=true;
   },steady?0:380);
 });
}
document.querySelectorAll('[data-visit]').forEach(button=>button.onclick=()=>station(Number(button.dataset.visit),true));
const profiles=[
 '<div class="driverHero"><div class="driverPortrait"><img src="assets/images/avatar.jpg" alt="Ảnh đại diện của Tran Thanh Tam"></div><div class="driverIdentity"><span class="driverNumber" aria-label="Số xe 95">95</span><span class="driverRole">Developer</span><h2 id="panelTitle">Tran Thanh <strong>Tam</strong></h2></div></div><dl class="driverSpecs"><div><dt>Biệt danh</dt><dd>TripleT511</dd></div><div><dt>Xe</dt><dd>Porsche 911 GT3</dd></div></dl><p>Mình là Tam. Mình làm web và xây Triplet Island để bạn có thể khám phá portfolio này sau tay lái.</p>',
 '<h2 id="panelTitle" class="stationTitle">Portfolio 3D</h2><p>Triplet Island là portfolio có thể khám phá sau tay lái. Từ xưởng dự án, bạn có thể chạy thử sân drift hoặc đi tiếp theo cung đường lên mũi phía bắc.</p><div class="projectTech"><span>JavaScript</span><span>Three.js</span></div>',

];
let autoGas=false;
function setAutoGas(on){
 autoGas=!!race&&on;
 document.body.classList.toggle('autoGas',autoGas);
 document.querySelector('#touch [data-k="s"]').textContent=autoGas?'Phanh / Lùi':'Lùi';
 syncTouchHint();
 $('autoGas').setAttribute('aria-pressed',String(autoGas));
 $('autoGas').title=autoGas?'Tắt ga tự động (G) · Giữ ↓ hoặc S để phanh rồi lùi':'Bật ga tự động (G)';
}
$('autoGas').onclick=()=>setAutoGas(!autoGas);
const savedVehicle=readPreference('vehicle');
state.vehicle=Object.hasOwn(garageCars,savedVehicle)?savedVehicle:'gt3';
let cockpitEnabled=false,podEnabled=false;
function restoreVehicleCamera(){
 const formula=isFormulaCar(state.vehicle);
 const mode=readPreference(formula?'gpCamera':'camera');
 cockpitEnabled=mode==='cockpit';
 podEnabled=formula&&mode==='pod';
 document.body.classList.toggle('rb22',formula);
 syncCameraButton();
}
function syncCameraButton(){
 const button=$('driveCamera');
 button.setAttribute('aria-pressed',String(cockpitEnabled||podEnabled));
 button.title=cockpitEnabled&&isFormulaCar(state.vehicle)?'TV Pod (C)':cockpitEnabled||podEnabled?'Nhìn từ sau xe (C)':'Ngồi vào ghế lái (C)';
 button.setAttribute('aria-label',button.title);
 document.body.classList.toggle('cockpit',cockpitEnabled);
 if(race&&(cockpitEnabled||podEnabled))$('gpBoard').open=false;
 syncTouchHint();
}
function syncTouchHint(){
 $('touchHint').textContent=autoGas?'Giữ trái hoặc phải để lái · Giữ Phanh / Lùi để phanh rồi lùi':cockpitEnabled?'Giữ phía muốn đi · Giữ mép dưới để lùi':'Giữ phía muốn đi · Chạm giữ sau xe để lùi';
}
function toggleCamera(){
 if(!driving||islandView?.inspecting)return;
 const nextPod=isFormulaCar(state.vehicle)&&cockpitEnabled;
 cockpitEnabled=!cockpitEnabled&&!podEnabled;
 podEnabled=nextPod;
 savePreference(isFormulaCar(state.vehicle)?'gpCamera':'camera',podEnabled?'pod':cockpitEnabled?'cockpit':'chase');
 syncCameraButton();
 dirty=true;
}
restoreVehicleCamera();
$('driveCamera').onclick=toggleCamera;
$('inspectCar').onclick=()=>{settings.open=false;setAutoGas(false);islandView.inspectCar(!islandView.inspecting)};
$('zoomIn').onclick=()=>islandView.zoomCar(.82);
$('zoomOut').onclick=()=>islandView.zoomCar(1/.82);
const weatherMenu=$('weatherMenu'),weatherToggle=weatherMenu.querySelector('summary');
const weatherOptions=[...weatherMenu.querySelectorAll('[data-weather]')];
const weatherIcon=$('weatherIcon');
const weatherNames={day:'Trời quang',night:'Trời đêm',cloud:'Nhiều mây',rain:'Mưa'};
function syncWeatherIcon(){
 const icon=islandView.weather.icon;
 if(weatherIcon.dataset.icon===icon)return;
 weatherIcon.dataset.icon=icon;
 const label='Thời tiết · '+weatherNames[icon];
 weatherToggle.setAttribute('aria-label',label);weatherToggle.title=label;
}
for(const option of weatherOptions)option.onclick=()=>{
 islandView.weather.setMode(option.dataset.weather);
 if(enabled&&engine?.context.state!=='running')initAudio();
 for(const item of weatherOptions)item.setAttribute('aria-pressed',String(item===option));
 syncWeatherIcon();
 weatherMenu.open=false;
 weatherToggle.focus();
};
document.addEventListener('pointerdown',e=>{
 if(!weatherMenu.contains(e.target))weatherMenu.open=false;
 if(!settings.contains(e.target))settings.open=false;
});
for(const menu of [settings,weatherMenu])menu.addEventListener('toggle',()=>{
 if(!menu.open)return;
 setAutoGas(false);
 pressed.clear();
 islandView?.touchControls.reset();
});
settings.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||!settings.open)return;
 e.stopPropagation();settings.open=false;settings.querySelector('summary').focus();
});
weatherMenu.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||!weatherMenu.open)return;
 e.stopPropagation();
 weatherMenu.open=false;
 weatherToggle.focus();
});
$('leaveGarage').onclick=()=>islandView?.inspectCar(false);
$('driveCar').onclick=()=>{islandView.confirmVehicle();islandView.inspectCar(false);begin()};
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&islandView?.inspecting)islandView.inspectCar(false)});
function begin(){if(enabled&&engine?.context.state!=='running')initAudio();if(islandView?.inspecting)islandView.inspectCar(false);driving=true;document.body.classList.add('driving');dirty=true}
function openPanel(){setAutoGas(false);if(islandView?.inspecting)islandView.inspectCar(false);pressed.clear();islandView?.touchControls.reset();state.velocity=0;resetHandling();if(!panel.open)panel.showModal();dirty=true}
function contactIcon(p,style){
 return '<img class="'+style+'" style="background:'+p.color+'" src="'+contactIconUrl(p.id)+'" alt="">';
}
function contactButtons(){
 return '<h2 id="panelTitle" class="stationTitle">Bến kết nối</h2><div class="contactList">'+contactPads.map((p,i)=>'<button class="routeBtn" data-pad="'+i+'">'+contactIcon(p,'contactIcon')+p.name+'<span>'+p.action+'</span></button>').join('')+'</div>';
}
function openContact(i){
 const pad=contactPads[i];begin();visited.add(2);panel.classList.remove('atlasOpen');openPanel();
 $('content').innerHTML='<div class="eyebrow"><i></i> BẾN KẾT NỐI</div>'+contactIcon(pad,'contactMark')+'<h2 id="panelTitle">'+pad.name+'</h2><p>'+pad.detail+'</p><a class="action" href="'+pad.url+'" target="_blank" rel="noopener noreferrer">'+pad.action+'</a> <button id="backToDrive" class="backToDrive">Tiếp tục lái</button>';
 $('backToDrive').onclick=()=>panel.close();
}
function station(i,jump=false){
 panel.classList.remove('atlasOpen');
 panel.classList.toggle('driverCard',i===0);
 begin();if(jump)setCarPosition(...stops[i].arrival);visited.add(i);openPanel();
 const heading=i===0?'<div class="driverHeader"><i aria-hidden="true"></i> Hồ sơ tay đua</div>':
   '<div class="eyebrow"><i></i> TRẠM 0'+(i+1)+' / 03 · '+(i===1?'DỰ ÁN':'KẾT NỐI')+'</div>';
 $('content').innerHTML=heading+(i===2?contactButtons():profiles[i])+'<div class="stationFooter"><button class="action" id="resume">Tiếp tục lái</button></div>';
 $('content').querySelectorAll('[data-pad]').forEach(b=>b.onclick=()=>openContact(Number(b.dataset.pad)));
 $('resume').onclick=()=>panel.close();
}
function guideToGP(){
 if(race||loading||!islandView.ready)return;
 if(panel.open)panel.close();
 begin();routeTarget=gpEntrance;minimap();
}
const cornerAssist=$('cornerAssist'),steeringAssist=$('steeringAssist');
for(const control of [cornerAssist,steeringAssist,$('abs'),$('tc')]){
 const saved=readPreference(control.id);
 if([...control.options].some(option=>option.value===saved))control.value=saved;
 const syncAid=()=>{
   if(Object.hasOwn(drivingAids,control.id))drivingAids[control.id]=control.value==='on';
 };
 syncAid();
 control.onchange=()=>{
   savePreference(control.id,control.value);
   syncAid();
   if(race&&control.id==='abs')syncRacingLine();
 };
}
const lineModes=['off','on','brake'];
let lineMode=Math.max(0,lineModes.indexOf(readPreference('racingLine')));
function syncRacingLine(){
 const button=$('racingLine');
 button.setAttribute('aria-pressed',String(lineMode!==0));
 button.querySelector('span').textContent=['Tắt','Bật','Phanh'][lineMode];
 race?.setRacingLine(lineMode!==0,lineMode===2);
}
function toggleRacingLine(){
 if(!race)return;
 setRacingLineMode((lineMode+1)%lineModes.length);
}
function setRacingLineMode(mode){
 lineMode=mode;
 savePreference('racingLine',lineModes[lineMode]);
 syncRacingLine();
}
$('racingLine').onclick=toggleRacingLine;
$('openAssists').onclick=()=>{
 settings.open=false;
 setAutoGas(false);
 pressed.clear();
 islandView?.touchControls.reset();
 $('assistLine').selectedIndex=lineMode;
 assists.showModal();
};
$('assistBack').onclick=()=>assists.close();
$('assistLine').onchange=e=>setRacingLineMode(e.target.selectedIndex);
function joinCircuit(model=null){
 begin();
 race=islandView.enterCircuit(model);
 race.join();
 syncCameraButton();
 syncRacingLine();
 syncMapButton();
 if(routeTarget===gpEntrance)routeTarget=null;
 document.body.classList.add('racing');
 updateNearbyArea();minimap();
}
function exitRace(){
 if(!race)return;
 state.push=state.lowDrag=false;
 for(const [source,input] of pressed)if(input==='push')pressed.delete(source);
 setAutoGas(false);
 race.setRacingLine(false);
 window.gpTiming?.cancel();
 islandView.leaveCircuit();
 race=null;
 syncMapButton();
 syncCameraButton();
 document.body.classList.remove('racing');
 setCarPosition(0,gpGate-4,Math.PI);
 updateNearbyArea();minimap();
}
$('raceEntry').onclick=guideToGP;
$('raceExit').onclick=()=>exitRace();
$('raceReset').onclick=()=>{if(race)reset()};
$('raceRecover').onclick=()=>{settings.open=false;race?.recover()};
function enterGarage(){
 if(race||loading||!islandView?.ready)return;
 settings.open=false;
 begin();
 if(routeTarget===garageSite)routeTarget=null;
 setCarPosition(...garageSite.arrival);
 islandView.inspectCar(true,true);
 updateNearbyArea();
}
$('visitGarage').onclick=enterGarage;
function openArea(area){
 if(area.kind==='station'){station(area.index);return}
 if(area.kind==='contact'){openContact(area.index);return}
 const place=landmarks[area.index];
 if(place===garageSite){enterGarage();return}
 panel.classList.remove('atlasOpen');begin();openPanel();
 $('content').innerHTML='<div class="eyebrow"><i></i> '+place.detail+'</div><h2 id="panelTitle">'+place.title+'</h2><p>'+place.description+'</p><button class="action" id="resume">Tiếp tục lái</button>';
 if(place.title==='Mũi Hải Phong'){
   const button=document.createElement('button');button.className='action';button.textContent='Chỉ đường tới Triplet GP';
   button.onclick=guideToGP;$('resume').before(button);
 }
 $('resume').onclick=()=>panel.close();
}
const areaButton=$('areaAction');
function updateNearbyArea(){
 let target=null,nearest=1.65;
 if(!race&&driving&&!islandView.inspecting)for(const area of interactionAreas){
   const distance=distanceToArea(state.x,state.z,area)+Math.hypot(state.x-area.x,state.z-area.z)*.045;
   if(distance<nearest){nearest=distance;target=area}
 }
 if(target===nearbyArea)return;
 nearbyArea=target;areaButton.hidden=!target;
 if(target)$('areaName').textContent=target.title===garageSite.title?'Garage · Chọn xe':'Xem '+target.title;
}
areaButton.onclick=()=>{if(nearbyArea)openArea(nearbyArea)};
function setCarPosition(x,z,angle,keepInput=false){
 if(!keepInput)pressed.clear();
 resetHandling();
 Object.assign(state,{x,z,angle,velocity:0,steer:0,yawRate:0,brakePressure:0,rpm:idleRPM,gear:1,shift:0,load:0,throttle:0,brake:false,push:false,lowDrag:false});
 impactStrength=impactCooldown=0;islandView?.snapCamera();dirty=true;
}
function reset(){setAutoGas(false);if(race){race.reset();return}restoreProps();islandView?.letters.reset();setCarPosition(0,-8,0);routeTarget=gpEntrance;driving=false;updateNearbyArea();document.body.classList.remove('driving')}
$('respawn').onclick=()=>{if(islandView?.inspecting)islandView.inspectCar(false);reset();settings.open=false;settings.querySelector('summary').focus()};
function currentDestination(){return routeTarget??stops.find((_,i)=>!visited.has(i))}
function routeTo(place){return getRoadNetwork().navigate(state.x,state.z,place)}
function showRoute(){
 if(race){race.toggleMap();return}
 openPanel();panel.classList.remove('driverCard');panel.classList.add('atlasOpen');
 const destinations=[...stops,...landmarks];
 const icon=path=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
 $('content').innerHTML=`
   <div class="atlasHeading">
     <h2 id="panelTitle">Bản đồ hành trình</h2><small>${visited.size}/3 trạm đã ghé</small>
   </div>
   <div class="atlasDrawing">
     <canvas id="routeChart" aria-label="Bản đồ đảo và vị trí hiện tại của xe"></canvas>
     <div class="atlasPins" role="group" aria-label="Chọn điểm đến"></div>
     <div class="atlasZoom">
       <button id="atlasPlus" aria-label="Phóng to" title="Phóng to">+</button>
       <button id="atlasMinus" aria-label="Thu nhỏ" title="Thu nhỏ">−</button>
       <button id="atlasFit" aria-label="Xem toàn đảo" title="Xem toàn đảo">${icon('M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5')}</button>
     </div>
     <span class="atlasLegend"><i></i> Vị trí của bạn</span>
   </div>
   <div class="atlasNavigate">
     <div class="atlasChoice" aria-live="polite"><strong id="atlasDestination"></strong><small id="atlasDistance"></small></div>
     <button id="atlasGuide">${icon('M3 11 21 3l-8 18-2-8Z')}Chỉ đường</button>
     <button id="atlasJump">${icon('M4 6l6 6-6 6m9-12 6 6-6 6')}Đến ngay</button>
   </div>
   <div class="atlasFooter">
     <button id="home">${icon('M4 10 12 3l8 7v10h-6v-6H4Z')}Về vạch xuất phát</button>
     <button id="atlasAuto"${routeTarget?'':' hidden'}>${icon('M20 10a8 8 0 1 0-1 6M20 4v6h-6')}Chỉ đường tự động</button>
   </div>`;
 const chart=$('routeChart'),layer=panel.querySelector('.atlasPins');
 let selected=Math.max(0,destinations.indexOf(currentDestination()));
 const pins=destinations.map((place,i)=>{
   const pin=document.createElement('button'),tip=document.createElement('span');
   pin.className='atlasPin';
   pin.type='button';pin.setAttribute('aria-label',place.title);
   pin.style.setProperty('--pin-color',i<stops.length?place.color:'#fff9eb');
   pin.dataset.number=i<stops.length?String(i+1):'';
   tip.textContent=place.title;pin.append(tip);
   pin.onclick=()=>select(i);
   layer.append(pin);
   return pin;
 });
 const view=bindAtlasView(chart,pins,islandView.mapTrees);
 function select(i){
   selected=i;
   const place=destinations[i],preview=routeTo(place);
   $('atlasDestination').textContent=place.title;
   $('atlasDistance').textContent=preview?.arrived?'Đã đến nơi':preview?Math.round(preview.distance)+' m · '+(place.detail||'Trạm '+(i+1)):'';
   view(preview);
   pins.forEach((pin,j)=>{
     pin.setAttribute('aria-pressed',String(j===i));
   });
 }
 select(selected);
 $('atlasGuide').onclick=()=>{routeTarget=destinations[selected];begin();panel.close()};
 $('atlasJump').onclick=()=>{
   routeTarget=null;
   if(selected<stops.length){station(selected,true);return}
   if(destinations[selected]===garageSite){panel.close();enterGarage();return}
   begin();
   if(destinations[selected]===gpEntrance){
     panel.close();
     openCircuitPicker();
     return;
   }
   else setCarPosition(...destinations[selected].arrival);
   panel.close();
 };
 $('atlasAuto').onclick=()=>{routeTarget=null;panel.close()};
 $('home').onclick=()=>{reset();panel.close()};
}
$('close').onclick=()=>panel.close();panel.onclick=e=>{if(e.target===panel){const b=panel.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)panel.close()}};panel.onclose=()=>{lastTime=0;lastHud=lastMini=-Infinity;panel.classList.remove('atlasOpen','driverCard');dirty=true};$('start').onclick=begin;
function syncMapButton(){
 const label=race?'Đổi chế độ bản đồ đường đua':'Mở bản đồ đảo và chọn điểm đến';
 const button=$('map');
 button.setAttribute('aria-label',label);
 button.setAttribute('aria-keyshortcuts','M');
 button.setAttribute('aria-haspopup',race?'false':'dialog');
 button.title=label+' (M)';
}
$('map').onclick=showRoute;
syncMapButton();
const aliases={arrowup:'w',arrowdown:'s',arrowleft:'a',arrowright:'d'};
function key(e,down){
 if(drivingDialogOpen())return;
 const raw=e.key.toLowerCase(),source=e.code||raw;
 const k=aliases[raw]||(/^Key[WASD]$/.test(source)?source[3].toLowerCase():raw);
 if(!down){pressed.delete(source);return}
 const space=source==='Space'||raw===' ';
 if(space&&race&&isFormulaCar(state.vehicle)&&driving&&!settings.open&&!weatherMenu.open&&!islandView.inspecting){
   e.preventDefault();
   pressed.set(source,'push');return;
 }
 if(race&&!e.repeat&&!settings.open&&!weatherMenu.open&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
   if(k==='escape'){exitRace();return}
   if(k==='r'){e.preventDefault();race.recover();return}
   if(k==='l'){toggleRacingLine();return}
 }
 if(k==='e'||k==='m'||k==='c'||k==='g'){
   if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||loading||weatherMenu.open||settings.open||panel.open||islandView?.inspecting)return;
   if(k==='e'&&nearbyArea){e.preventDefault();openArea(nearbyArea)}
   if(k==='m'){e.preventDefault();showRoute()}
   if(k==='g'&&race&&driving){e.preventDefault();setAutoGas(!autoGas)}
   if(k==='c'&&driving){e.preventDefault();toggleCamera()}
   return;
 }
 if(!['w','a','s','d'].includes(k))return;
 if(loading||weatherMenu.open||settings.open||panel.open||islandView?.inspecting)return;
 e.preventDefault();begin();pressed.set(source,k);
}
window.addEventListener('keydown',e=>key(e,true));window.addEventListener('keyup',e=>key(e,false));window.addEventListener('blur',()=>{setAutoGas(false);pressed.clear();resetHandling();state.steer=state.velocity=0;dirty=true});
document.querySelectorAll('[data-k]').forEach(b=>{
 b.onpointerdown=e=>{begin();b.setPointerCapture(e.pointerId);pressed.set(e.pointerId,b.dataset.k)};
 b.onlostpointercapture=e=>pressed.delete(e.pointerId);
});
function initAudio(explicit=false){
 try{
   const ac=resumeAudioContext(explicit);
   if(!ac){enabled=launchSound=false;syncAudioButton();syncLaunchSoundButton();return}
   if(!engine){
     const limiter=ac.createDynamicsCompressor();
     limiter.threshold.value=-5;limiter.knee.value=3;limiter.ratio.value=16;
     limiter.attack.value=.003;limiter.release.value=.12;
     master=ac.createGain();master.gain.value=0;master.connect(limiter);limiter.connect(ac.destination);
     noiseBuffer=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate);
     const samples=noiseBuffer.getChannelData(0);
     for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
     engine=createVehicleAudio(ac,master,noiseBuffer);
     function ambientBand(type,hz){
       const source=ac.createBufferSource(),filter=ac.createBiquadFilter(),gain=ac.createGain();
       source.buffer=noiseBuffer;source.loop=true;filter.type=type;filter.frequency.value=hz;gain.gain.value=0;
       source.connect(filter);filter.connect(gain);gain.connect(master);source.start(0,type==='highpass'?1:0);return gain;
     }
     surf=ambientBand('lowpass',680);rainGain=ambientBand('highpass',2200);
     crickets=createNightAmbience(ac,master);
     ac.addEventListener('statechange',()=>{
       syncLaunchSoundButton();syncAudioButton();
       if(loading&&!revealPending)updateLaunchSound(displayedRPM,.48);
     });
   }
 }catch(error){console.warn('Không khởi động được âm thanh xe.',error)}
 syncLaunchSoundButton();syncAudioButton();
}
function syncAudioButton(){
 const button=$('audio');
 const playing=enabled&&engine?.context.state==='running';
 button.setAttribute('aria-checked',String(playing));
 $('audioState').textContent=playing?'Bật':enabled?'Chạm để bật':'Tắt';
}
function mixSound(){
 if(!engine)return;
 const now=engine.context.currentTime,{rain:wet,night,wind}=islandView.weather;
 master.gain.setTargetAtTime(enabled&&!document.hidden&&!drivingDialogOpen()?drivingVolume:0,now,.035);
 engine.update(state,driving&&!islandView.inspecting,cockpitEnabled);
 surf.gain.setTargetAtTime((.065+.026*Math.sin(simTime*.76)+wind*.028)*(1-night*.22),now,.22);
 rainGain.gain.setTargetAtTime(wet*.09,now,.20);
 const nearby=.42+.58/(1+Math.abs(state.velocity)*.095);
 crickets.gain.setTargetAtTime(night**2*(1-wet*.92)*nearby*.37,now,1);
}
syncAudioButton();
$('audio').onclick=()=>{
 enabled=!(enabled&&engine?.context.state==='running');
 savePreference('audio',enabled?'on':'off');
 syncAudioButton();
 if(enabled)initAudio(true);
 else{mixSound();setPlaybackSession('auto')}
};
document.addEventListener('visibilitychange',()=>{
 lastTime=0;
 if(document.hidden)setAutoGas(false);
 if(!engine)return;
 if(!document.hidden&&(loading?launchSound:enabled)&&engine.context.state!=='running')initAudio();
 if(!loading)mixSound();
 else if(document.hidden)master.gain.setTargetAtTime(0,engine.context.currentTime,.03);
});
function minimap(){
 const route=!race&&(driving||routeTarget)?routeTo(currentDestination()):null;
 paintMinimap($('mini'),route);
}
// Arrange three banks of five lights around the top of the gear indicator.
const shiftLights=$('shiftLights');
const cluster=document.querySelector('.driveCluster');
const gearDigit=$('gear'),gearPrevious=$('gearPrevious');
let displayedGear='N',gearAnimations=[];
const shiftLeds=Array.from({length:15},(_,i)=>{
 const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');
 dot.setAttribute('cx',210+(i-7)*10);
 dot.setAttribute('cy',45);
 dot.setAttribute('r',2.45);
 dot.style.setProperty('--led',['#3fffa4','#ff3853','#889eff'][Math.floor(i/5)]);
 shiftLights.append(dot);
 return dot;
});
function setMeter(id,fraction){
 const offset=100-Math.round(100*Math.max(0,Math.min(1,fraction)));
 const meter=$(id);
 if(meter.getAttribute('stroke-dashoffset')!==String(offset))meter.setAttribute('stroke-dashoffset',offset);
}
function paintGear(value){
 if(value===displayedGear)return;
 const before=displayedGear;
 displayedGear=value;
 gearDigit.textContent=value;
 gearAnimations.forEach(animation=>animation.cancel());
 gearAnimations=[];
 if(reducedMotion.matches||!Number(value)||!Number(before))return;
 const direction=Number(value)>Number(before)?1:-1;
 gearPrevious.textContent=before;
 const animation={duration:145,easing:'cubic-bezier(.2,.65,.3,1)'};
 gearAnimations=[
   gearPrevious.animate([{opacity:.56,transform:'translateY(0px)'},{opacity:0,transform:`translateY(${-direction*18}px)`}],animation),
   gearDigit.animate([{opacity:.48,transform:`translateY(${direction*18}px)`},{opacity:1,transform:'translateY(0px)'}],animation)
 ];
 cluster.classList.toggle('shiftUp',direction>0);
 cluster.classList.toggle('shiftDown',direction<0);
}
function updateEnergyDisplay(){
 const charge=Math.round(state.ers*100)+'%';
 const kw=Math.round(state.motorKW);
 const mode=state.push?'BOOST':kw<0?'CHG':kw>0?'DEP':'ERS';
 $('revPercent').textContent=charge;
 setMeter('revsFill',state.ers);
 $('ersCharge').textContent=charge;
 $('ersPush').style.setProperty('--charge',charge);
 $('ersPush').setAttribute('aria-pressed',String(state.push));
 $('ersMode').textContent=state.lowDrag?'SLM':mode;
 $('ersPush').classList.toggle('inactive',!state.boostReady);
 $('ersDetail').textContent=mode+' '+Math.abs(kw)+' kW · REC '+(state.recoveredKJ/1000).toFixed(2)+' MJ';
 cluster.classList.toggle('boost',state.push);
 cluster.classList.toggle('charging',kw<0);
 cluster.classList.toggle('deploying',kw>0);
 cluster.classList.toggle('batteryLow',state.ers<.2);
 cluster.classList.toggle('lowDrag',state.lowDrag);
 cluster.style.setProperty('--ers-flow',String(Math.min(1,Math.abs(kw)/250)));
 setMeter('energyReserve',1-state.recoveredKJ/lapRecoveryKJ);
 $('energyState').textContent=state.push?'OVERTAKE':kw<0?'HARVESTING':state.lowDrag?'STRAIGHT MODE':
   kw>0?'DEPLOYING':state.ers<.02?'ERS LOW':'ERS READY';
}
function update(dt){
 let wheelTravel=0;
 if(!panel.open&&!document.hidden){
   simTime+=dt;impactCooldown=Math.max(0,impactCooldown-dt);impactStrength*=Math.exp(-dt*11);
   const moved=!race&&moveProps(dt,driving);dirty||=moved;
 }
 if(driving&&!panel.open&&!islandView.inspecting){
 const oldVelocity=state.velocity,oldAngle=state.angle;
 const {throttle,steer,braking}=islandView.touchControls.sample(state.angle,state.velocity);
 const forward=held('w');
 const pedals=drivePedals(!!race&&autoGas,forward,held('s'),throttle,braking);
 const {gas,reverse}=pedals;
 const assist=race&&gas&&!reverse?cornerAssist.value:'off';
 const limitSteering=steeringAssist.value==='on';
 const push=!!race&&isFormulaCar(state.vehicle)&&held('push');
 const turn=Math.max(-1,Math.min(1,Number(held('d'))-Number(held('a'))+steer));
 // Bound the distance swept per contact test, including on slow mobile frames.
 const steps=Math.max(1,Math.ceil(dt*120));
 for(let step=0;step<steps;step++){
   const tick=dt/steps;
   updateSteering(tick,race&&limitSteering?race.steeringInput(turn):turn,!!race);
   const pedal=assist!=='off'&&race?race.cornerPedal(assist):1;
   updatePowertrain(tick,gas,reverse,pedals.brake,pedal,push,race&&race.straightZone());
   updateHeading(tick,!!race);
   const distanceStep=state.velocity*tick;
   const heading=state.angle-state.slipAngle;
   const nx=state.x+Math.sin(heading)*distanceStep,nz=state.z+Math.cos(heading)*distanceStep;
   if(race){
     wheelTravel+=race.move(nx,nz,tick);
     if(panel.open)break;
   }else{
     const inWater = Math.hypot((nx-pond.x)/pond.rx,(nz-pond.z)/pond.rz)<1;
     const blocked=!islandView.inside(nx,nz,1)||islandView.blocked(nx,nz)||inWater||buildingBounds.some(([x,z,rx,rz])=>Math.abs(nx-x)<rx&&Math.abs(nz-z)<rz);
     if(blocked){
       if(Math.abs(state.velocity)>1.2){
         playImpact(Math.abs(state.velocity),'solid');islandView?.bump(nx,nz,Math.abs(state.velocity));state.velocity*=-.29;
       }else state.velocity=0;
     }else{
       if(!islandView.inspecting&&islandView.letters.hitByCar(state,nx,nz)){
         playImpact(Math.abs(state.velocity),'crate');state.velocity*=.96;
       }
       state.x=nx;state.z=nz;wheelTravel+=distanceStep;
       if(state.z>=gpGate&&Math.abs(state.x)<4.7){
         openCircuitPicker();
         break;
       }
     }
   }
 }
 dirty||=oldVelocity!==state.velocity||state.velocity!==0||oldAngle!==state.angle||Math.abs(state.rpm-idleRPM)>5;
 }
 if(race){race.clock(performance.now())}
 else{islandView.letters.update(dt);updateNearbyArea()}
 mapPending||=dirty;
 if(mapPending&&(simTime-lastMini>=.034||!driving)){lastMini=simTime;mapPending=false;minimap()}
 hudPending||=dirty;
 if(hudPending&&(simTime-lastHud>=.05||!driving)){
   lastHud=simTime;hudPending=false;
   const v=Math.round(Math.abs(state.velocity)*3.6);
   $('speed').textContent=String(v);
   paintGear(v?String(state.velocity>0?state.gear:'R'):'N');
   $('engineRPM').textContent=Math.round(state.rpm);
   const formula=isFormulaCar(state.vehicle),hasERS=Boolean(race&&formula);
   const shiftRPM=formula?formulaShiftRPM:race?trackCar().shiftRPM:state.vehicle==='amg'?7800:8500;
   cluster.classList.toggle('hasERS',hasERS);
   $('dialLabel').textContent=hasERS?'BATT':'REVS';
   if(hasERS)updateEnergyDisplay();
   else{
     const level=Math.min(1,state.rpm/shiftRPM);
     $('revPercent').textContent=Math.round(level*100)+'%';
     setMeter('revsFill',level);
   }
   const lit=shiftLEDCount(state.rpm,shiftRPM,15);
   shiftLeds.forEach((dot,i)=>dot.classList.toggle('lit',i<lit));
   const shiftNow=state.velocity>0&&state.rpm>=shiftRPM-100;
   const maxGear=race?trackCar().gears.length:formula?trackGears.length:state.vehicle==='amg'?amgGears.length:gearRatios.length;
   shiftLights.classList.toggle('shiftNow',shiftNow);
   cluster.classList.toggle('shiftCue',shiftNow&&state.gear<maxGear);
   if(!state.shift){cluster.classList.remove('shiftUp','shiftDown')}
   setMeter('rpmSweep',state.rpm/shiftRPM);
   setMeter('gasMeter',state.throttle);
   setMeter('brakeMeter',state.brakePressure);
   if(!race){
     const distance=s=>(s.x-state.x)**2+(s.z-state.z)**2;
     const place=landmarks.find(s=>distance(s)<16**2);
     const next=stops.filter((s,i)=>!visited.has(i)).sort((a,b)=>distance(a)-distance(b))[0];
     $('zoneText').textContent=!driving?'KHU VỰC XUẤT PHÁT':place?place.title.toUpperCase():
       next?'TRẠM GẦN NHẤT · '+next.title.toUpperCase():'ĐÃ KHÁM PHÁ 3 TRẠM';
   }
 }
 dirty=false;
 mixSound();
 return wheelTravel;
}
function frame(t){
 if(loading){
   if(!document.hidden)drawLaunch(t);
 }else if(!document.hidden&&!drivingDialogOpen()){
   const elapsed=lastTime?t-lastTime:0;updateGraphics(elapsed);
   const wheelTravel=update(Math.min(.085,elapsed/1000));
   islandView.render(t,false,wheelTravel);
   syncWeatherIcon();
   lastTime=t;
 }else{lastTime=0;sampleMs=sampleFrames=0;if(engine)mixSound()}
 requestAnimationFrame(frame);
}
window.addEventListener('resize',()=>dirty=true);document.fonts.ready.then(()=>{dirty=true});
// Let the browser present the HTML loading screen before building the island on the main thread.
requestAnimationFrame(()=>requestAnimationFrame(frame));

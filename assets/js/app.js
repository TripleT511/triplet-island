const $=id=>document.getElementById(id);
const pressed=new Set(),visited=new Set(),panel=$('panel');
const settings=$('settings'),graphics=$('graphics');
function readPreference(name){
 try{return localStorage.getItem('triplet.'+name)}catch{return null}
}
function savePreference(name,value){
 try{localStorage.setItem('triplet.'+name,value)}catch{}
}
let driving=false,lastStop=-1,lastTime=0,dirty=true,engine=null,master=null,surf=null,rainGain=null,crickets=null,noiseBuffer=null;
let enabled=earlyLaunchSound||readPreference('audio')!=='off';
if(earlyLaunchSound)savePreference('audio','on');
const launchVolume=2.3,drivingVolume=2.1;
let islandView=null,lastPad=null,impactCooldown=0,impactStrength=0,simTime=0;
let adaptiveEffects=true,sampleMs=0,sampleFrames=0,lastHud=-Infinity,hudPending=true;
const savedGraphics=readPreference('graphics');
graphics.value=['auto','high','eco'].includes(savedGraphics)?savedGraphics:'auto';
graphics.onchange=()=>{
 savePreference('graphics',graphics.value);
 adaptiveEffects=true;sampleMs=sampleFrames=0;
 islandView?.setGraphics(graphics.value);
};
function updateGraphics(elapsed){
 if(graphics.value!=='auto'||!driving||islandView.inspecting||elapsed<=0){sampleMs=sampleFrames=0;return}
 sampleMs+=elapsed;sampleFrames++;
 if(sampleFrames<(adaptiveEffects?4:12)||sampleMs<(adaptiveEffects?950:3500))return;
 const average=sampleMs/sampleFrames;
 if(adaptiveEffects?average>29:average<15){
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
const loadDisplayMs=3600,redLightHoldMs=1650;
let loading=true,sceneAttempted=false,revealPending=false,launchFailed=false;
let launchTarget=0,launchDisplay=0,launchStartedAt=0,lastLaunchFrame=0,firstSceneFrame=false,readyAt=0,displayedRPM=idleRPM;
let launchSound=enabled,launchAutoplayTried=false,revTime=0;
let launchTapAt=earlyLaunchSound?performance.now():0;
function updateLaunchSound(rpm,load){
 if(!launchSound||document.hidden||engine?.context.state!=='running')return;
 master.gain.setTargetAtTime(launchVolume,engine.context.currentTime,.045);
 engine.update({rpm,load,shift:0,velocity:0},true);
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
 if(islandView?.failed){launchFailure('Chưa tải được chiếc GT3. Hãy thử tải lại.');return}
 if(islandView&&!firstSceneFrame){
   if(islandView.sceneReady){
     firstSceneFrame=true;
     prepareFirstFrame();
   }else{
     const loaded=islandView.loadedSurfaces;
     launchMessage(43+loaded*5+(islandView.ready?15:0),
       islandView.ready?'Đang chuẩn bị vật liệu và ánh sáng…':'Đang đưa GT3 ra vạch xuất phát…');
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
 '<img class="portrait" src="assets/images/avatar.jpg" alt="Ảnh đại diện của Tran Thanh Tam"><h2 id="panelTitle">Tran Thanh Tam</h2><p>Developer · TripleT511</p><p>Chào bạn, mình là Tam. Từ tấm thẻ giới thiệu trên website cá nhân, hồ sơ của mình giờ có thêm một con đường để bạn khám phá.</p>',
 '<h2 id="panelTitle">Portfolio 3D</h2><p>Website bạn đang lái xe qua chính là dự án ở trạm này. Từ căn nhà mái ngói đến xưởng dự án và ngọn hải đăng, mỗi nơi trên đảo là một điểm dừng để khám phá. Bạn có thể lái xe đến từng trạm hoặc chạm vào biển chỉ đường để tìm hiểu thêm.</p><p>JavaScript · Three.js</p>',

];
$('inspectCar').onclick=()=>islandView.inspectCar(!islandView.inspecting);
$('zoomIn').onclick=()=>islandView.zoomCar(.82);
$('zoomOut').onclick=()=>islandView.zoomCar(1/.82);
const weatherMenu=$('weatherMenu'),weatherToggle=weatherMenu.querySelector('summary');
const weatherOptions=[...weatherMenu.querySelectorAll('[data-weather]')];
for(const option of weatherOptions)option.onclick=()=>{
 islandView.weather.setMode(option.dataset.weather);
 if(enabled&&engine?.context.state!=='running')initAudio();
 for(const item of weatherOptions)item.setAttribute('aria-pressed',String(item===option));
 $('weatherIcon').textContent=option.querySelector('span').textContent;
 weatherToggle.setAttribute('aria-label','Thời tiết, '+option.textContent.trim().replace(/^\S+\s+/,''));
 weatherMenu.open=false;
 weatherToggle.focus();
};
document.addEventListener('pointerdown',e=>{
 if(!weatherMenu.contains(e.target))weatherMenu.open=false;
 if(!settings.contains(e.target))settings.open=false;
});
for(const menu of [settings,weatherMenu])menu.addEventListener('toggle',()=>{
 if(!menu.open)return;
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
$('driveCar').onclick=()=>{islandView?.inspectCar(false);begin()};
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&islandView?.inspecting)islandView.inspectCar(false)});
function begin(){if(enabled&&engine?.context.state!=='running')initAudio();if(islandView?.inspecting)islandView.inspectCar(false);driving=true;document.body.classList.add('driving');dirty=true}
function openPanel(){if(islandView?.inspecting)islandView.inspectCar(false);pressed.clear();islandView?.touchControls.reset();state.velocity=0;if(!panel.open)panel.showModal();dirty=true}
function contactButtons(){
 return '<h2 id="panelTitle">Bến kết nối</h2><p>Lái vào một ô màu bên hải đăng hoặc chọn điểm đến bên dưới.</p><div class="contactList">'+contactPads.map((p,i)=>'<button class="routeBtn" data-pad="'+i+'"><b style="background:'+p.color+'">'+p.mark+'</b>'+p.name+'<span>'+p.action+'</span></button>').join('')+'</div>';
}
function openContact(i,jump=false){
 const pad=contactPads[i];begin();if(jump){state.x=pad.x;state.z=pad.z}
 lastPad=pad;lastStop=2;visited.add(2);openPanel();
 $('content').innerHTML='<div class="eyebrow"><i></i> BẾN KẾT NỐI</div><div class="contactMark" style="background:'+pad.color+'">'+pad.mark+'</div><h2 id="panelTitle">'+pad.name+'</h2><p>'+pad.detail+'</p><a class="action" href="'+pad.url+'" target="_blank" rel="noopener noreferrer">'+pad.action+'</a> <button id="backToDrive" class="backToDrive">Tiếp tục lái</button>';
 $('backToDrive').onclick=()=>panel.close();
}
function station(i,jump=false){
 panel.classList.remove('atlasOpen');
 begin();if(jump){state.z=stops[i].z;state.x=stops[i].x}lastStop=i;visited.add(i);openPanel();
 $('content').innerHTML='<div class="eyebrow"><i></i> TRẠM 0'+(i+1)+' / 03</div>'+(i===2?contactButtons():profiles[i])+'<div><button class="action" id="resume">'+(visited.size===3?'Trở về xuất phát':'Tiếp tục lái')+'</button></div>';
 $('content').querySelectorAll('[data-pad]').forEach(b=>b.onclick=()=>openContact(Number(b.dataset.pad),true));
 $('resume').onclick=()=>{if(visited.size===3)reset();panel.close()};
}
function setCarPosition(x,z,angle){
 pressed.clear();
 Object.assign(state,{x,z,angle,velocity:0,steer:0,rpm:idleRPM,gear:1,shift:0,load:0,brake:false});
 lastPad=null;lastStop=-1;impactStrength=impactCooldown=0;islandView?.snapCamera();dirty=true;
}
function reset(){restoreProps();setCarPosition(0,-8,0);driving=false;document.body.classList.remove('driving')}
$('respawn').onclick=()=>{if(islandView?.inspecting)islandView.inspectCar(false);reset();settings.open=false;settings.querySelector('summary').focus()};
function showRoute(){
 openPanel();panel.classList.add('atlasOpen');
 const subtitles=['Nhà mái ngói','Xưởng dự án','Bến hải đăng'];
 const buttons=stops.map((s,i)=>'<button class="atlasStop" data-stop="'+i+'"><b>0'+(i+1)+'</b><span><strong>'+s.title+'</strong><small>'+subtitles[i]+'</small></span><i>'+(visited.has(i)?'Đã ghé':'')+'</i></button>').join('');
 const places=landmarks.map((place,i)=>'<button class="atlasLandmark" data-place="'+i+'"><i style="background:'+place.color+'"></i><span>'+place.title+'<small>'+place.detail+'</small></span></button>').join('');
 $('content').innerHTML='<div class="atlasHeading"><h2 id="panelTitle">Bản đồ hành trình</h2><small>'+visited.size+' / 3 trạm đã ghé</small></div><div class="atlasDrawing"><canvas id="routeChart" aria-label="Bản đồ đảo và vị trí hiện tại của xe"></canvas><span><i></i> Vị trí của bạn</span></div><div class="atlasStops">'+buttons+'</div><div class="atlasLandmarks">'+places+'</div><button id="home" class="atlasHome">Về vạch xuất phát</button>';
 const chart=$('routeChart'),pins=paintIslandMap(chart,true);
 function marker(e){
   const r=chart.getBoundingClientRect();
   return pins.findIndex(p=>Math.hypot(p.x*r.width-(e.clientX-r.left),p.y*r.height-(e.clientY-r.top))<Math.max(12,r.width*.027))
 }
 function visitLandmark(i){begin();setCarPosition(...landmarks[i].arrival);panel.close()}
 chart.onclick=e=>{const i=marker(e);if(i>=stops.length)visitLandmark(i-stops.length);else if(i>=0)station(i,true)};
 chart.onpointermove=e=>{const i=marker(e);chart.style.cursor=i>=0?'pointer':'default';paintIslandMap(chart,true,i)};
 const rows=$('content').querySelectorAll('[data-stop]');
 rows.forEach(b=>{const i=Number(b.dataset.stop);b.onclick=()=>station(i,true);b.onmouseenter=b.onfocus=()=>paintIslandMap(chart,true,i);b.onmouseleave=b.onblur=()=>paintIslandMap(chart,true)});
 $('content').querySelectorAll('[data-place]').forEach(b=>{
   const i=Number(b.dataset.place);
   b.onclick=()=>visitLandmark(i);
   b.onmouseenter=b.onfocus=()=>paintIslandMap(chart,true,stops.length+i);
   b.onmouseleave=b.onblur=()=>paintIslandMap(chart,true);
 });
 $('home').onclick=()=>{reset();panel.close()};
}
$('close').onclick=()=>panel.close();panel.onclick=e=>{if(e.target===panel){const b=panel.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)panel.close()}};panel.onclose=()=>{lastTime=0;lastHud=-Infinity;panel.classList.remove('atlasOpen');dirty=true};$('start').onclick=begin;$('menu').onclick=showRoute;$('map').onclick=showRoute;
const aliases={arrowup:'w',arrowdown:'s',arrowleft:'a',arrowright:'d'};
function key(e,down){
 const raw=e.key.toLowerCase(),k=aliases[raw]||raw;
 if(!['w','a','s','d'].includes(k))return;
 if(!down){pressed.delete(k);return}
 if(loading||weatherMenu.open||settings.open||panel.open||islandView?.inspecting)return;
 e.preventDefault();begin();pressed.add(k);
}
window.addEventListener('keydown',e=>key(e,true));window.addEventListener('keyup',e=>key(e,false));window.addEventListener('blur',()=>{pressed.clear();state.velocity=0;dirty=true});
document.querySelectorAll('[data-k]').forEach(b=>{b.onpointerdown=e=>{begin();b.setPointerCapture(e.pointerId);pressed.add(b.dataset.k)};b.onlostpointercapture=()=>pressed.delete(b.dataset.k)});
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
     engine=createGT3Audio(ac,master,noiseBuffer);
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
 }catch(error){console.warn('Không khởi động được âm thanh GT3.',error)}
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
 master.gain.setTargetAtTime(enabled&&!document.hidden&&!panel.open?drivingVolume:0,now,.035);
 engine.update(state,driving&&!islandView.inspecting);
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
 if(!engine)return;
 if(!document.hidden&&(loading?launchSound:enabled)&&engine.context.state!=='running')initAudio();
 if(!loading)mixSound();
 else if(document.hidden)master.gain.setTargetAtTime(0,engine.context.currentTime,.03);
});
function minimap(){paintIslandMap($('mini'))}
const revTicks=Array.from({length:14},(_,index)=>{
 const tick=document.createElement('i');
 tick.style.setProperty('--tick-angle',(-97.5+index*15)+'deg');
 return tick;
});
$('bars').append(...revTicks);
function update(dt){
 let wheelTravel=0;
 if(!panel.open&&!document.hidden){
   simTime+=dt;impactCooldown=Math.max(0,impactCooldown-dt);impactStrength*=Math.exp(-dt*11);
   const moved=moveProps(dt,driving);dirty||=moved;
 }
 if(driving&&!panel.open){
 const oldVelocity=state.velocity,oldAngle=state.angle;
 const {throttle,steer}=islandView.touchControls;
 updatePowertrain(dt,Math.max(Number(pressed.has('w')),throttle),Math.max(Number(pressed.has('s')),-throttle));
 const turn=Math.max(-1,Math.min(1,Number(pressed.has('d'))-Number(pressed.has('a'))+steer));
 state.steer+=(turn-state.steer)*Math.min(1,dt*8);
 state.angle+=state.steer*2.35*dt*Math.tanh(state.velocity*.75)/(1+Math.max(0,Math.abs(state.velocity)-7)*.065);
 const distanceStep=state.velocity*dt;
 const nx=state.x+Math.sin(state.angle)*distanceStep,nz=state.z+Math.cos(state.angle)*distanceStep;
 const inWater = Math.hypot((nx-pond.x)/pond.rx,(nz-pond.z)/pond.rz)<1;
 const blocked=touchesTriplet(nx,nz)||!islandView.inside(nx,nz,1)||islandView.blocked(nx,nz)||inWater||buildingBounds.some(([x,z,rx,rz])=>Math.abs(nx-x)<rx&&Math.abs(nz-z)<rz);
 if(blocked){
   if(Math.abs(state.velocity)>1.2){
     playImpact(Math.abs(state.velocity),'solid');islandView?.bump(nx,nz,Math.abs(state.velocity));state.velocity*=-.29;
   }else state.velocity=0;
 }else{state.x=nx;state.z=nz;wheelTravel=distanceStep}
 dirty||=oldVelocity!==state.velocity||state.velocity!==0||oldAngle!==state.angle||Math.abs(state.rpm-idleRPM)>5;
 const distance=s=>Math.hypot(state.x-s.x,state.z-s.z);
 if(lastStop>=0&&distance(stops[lastStop])>2.6)lastStop=-1;
 if(lastPad&&distance(lastPad)>1.65)lastPad=null;
 const hitPad=contactPads.findIndex(p=>p!==lastPad&&distance(p)<1.08);
 if(hitPad>=0)openContact(hitPad);
 else{const i=stops.findIndex((s,n)=>n!==lastStop&&distance(s)<1.7);if(i>=0)station(i)}
 }
 hudPending||=dirty;
 if(hudPending&&(simTime-lastHud>=.10||!driving)){
   lastHud=simTime;hudPending=false;minimap();
   const v=Math.round(Math.abs(state.velocity)*3.6);
   $('speed').textContent=String(v).padStart(3,'0');
   $('gear').textContent=v?(state.velocity>0?'D'+state.gear:'R'):'N';
   $('count').textContent=String(visited.size).padStart(2,'0')+' / 03';
   const litTicks=state.rpm/redlineRPM*revTicks.length;
   revTicks.forEach((tick,index)=>tick.classList.toggle('on',index<litTicks));
   const distance=s=>(s.x-state.x)**2+(s.z-state.z)**2;
   const place=landmarks.find(s=>distance(s)<16**2);
   const next=stops.filter((s,i)=>!visited.has(i)).sort((a,b)=>distance(a)-distance(b))[0];
   $('zoneText').textContent=!driving?'KHU VỰC XUẤT PHÁT':place?place.title.toUpperCase():
     next?'TRẠM GẦN NHẤT · '+next.title.toUpperCase():'ĐÃ KHÁM PHÁ 3 TRẠM';
 }
 dirty=false;
 mixSound();
 return wheelTravel;
}
function frame(t){
 if(loading){
   if(!document.hidden)drawLaunch(t);
 }else if(!document.hidden&&!panel.open){
   const elapsed=lastTime?t-lastTime:0;updateGraphics(elapsed);
   const wheelTravel=update(Math.min(.085,elapsed/1000));
   islandView.render(t,false,wheelTravel);
   lastTime=t;
 }else{lastTime=0;sampleMs=sampleFrames=0;if(engine)mixSound()}
 requestAnimationFrame(frame);
}
window.addEventListener('resize',()=>dirty=true);document.fonts.ready.then(()=>{dirty=true});
// Let the browser present the HTML loading screen before building the island on the main thread.
requestAnimationFrame(()=>requestAnimationFrame(frame));

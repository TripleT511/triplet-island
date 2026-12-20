let audioContext=null,earlyLaunchSound=false;

function setPlaybackSession(type){
  try{if(navigator.audioSession)navigator.audioSession.type=type}catch{}
}

function resumeAudioContext(explicit=false){
  const AudioContext=window.AudioContext||window.webkitAudioContext;
  if(!AudioContext)return null;
  if(explicit)setPlaybackSession('playback');
  audioContext??=new AudioContext();
  if(audioContext.state!=='running')audioContext.resume().catch(()=>{});
  return audioContext;
}

// Capture a launch tap while the deferred island scripts are still arriving.
function captureEarlyLaunchSound(event){
  if(!event.isTrusted||!event.target.closest?.('#launchSound'))return;
  try{
    if(!resumeAudioContext(true))return;
    earlyLaunchSound=true;
    document.getElementById('launchSoundLabel').textContent='Đang bật tiếng máy…';
  }catch{}
}
document.addEventListener('click',captureEarlyLaunchSound);

function createVehicleAudio(context,destination,noise){
  let gt3,amg,active;
  const formula=new Map();
  return {context,update(state,driving,cockpit){
    let next;
    if(isFormulaCar(state.vehicle)){
      if(!formula.has(state.vehicle))formula.set(state.vehicle,createFormulaAudio(context,destination,noise,state.vehicle));
      next=formula.get(state.vehicle);
    }else next=state.vehicle==='amg'?(amg??=createAMGAudio(context,destination,noise)):(gt3??=createGT3Audio(context,destination,noise));
    if(active!==next){
      active?.update(state,false);
      active=next;
    }
    active.update(state,driving,cockpit);
  }};
}

// Synthesized four-stroke V6. A full cycle spans two crank revolutions.
function createFormulaAudio(context,destination,noise,id){
  const output=context.createGain();
  output.gain.value=0;
  output.connect(destination);
  const exhaust=context.createOscillator(),tone=context.createBiquadFilter();
  const pipe=context.createBiquadFilter(),power=context.createGain();
  // Slightly unequal combustion pulses leave bank and cylinder harmonics
  // around the dominant sixth order of the cycle (three firings per rev).
  const real=new Float32Array(73),imag=new Float32Array(73);
  const [pulses,resonance,pipeQ,spool]={
    rb22:[[1,.73,.93,.68,.89,.81],720,.85,1350],
    w17:[[1,.89,.72,.95,.76,.86],960,1.3,1690],
    sf26:[[1,.82,.96,.71,.91,.78],1130,1.12,1810]
  }[id];
  for(let n=1;n<real.length;n++){
    const weight=1/(1+(n/17)**1.65);
    pulses.forEach((strength,i)=>{
      const phase=n*(i*Math.PI/3+(i%2)*.013);
      real[n]+=strength*weight*Math.cos(phase);
      imag[n]+=strength*weight*Math.sin(phase);
    });
  }
  exhaust.setPeriodicWave(context.createPeriodicWave(real,imag));
  tone.type='lowpass';tone.Q.value=.65;
  pipe.type='peaking';pipe.frequency.value=resonance;pipe.Q.value=pipeQ;pipe.gain.value=4;
  exhaust.connect(tone).connect(pipe).connect(power).connect(output);
  exhaust.start();

  const air=context.createBufferSource();
  air.buffer=noise;air.loop=true;air.start();
  function layer(source,hz,q){
    const band=context.createBiquadFilter(),level=context.createGain();
    band.type='bandpass';band.frequency.value=hz;band.Q.value=q;
    level.gain.value=0;
    source.connect(band).connect(level).connect(output);
    return {frequency:band.frequency,gain:level.gain};
  }
  const intake=layer(air,900,.85),turbo=layer(air,2500,18),release=layer(air,3700,1);
  const motor=context.createOscillator(),whine=layer(motor,2100,.7);
  motor.start();
  // Small cycle-to-cycle pitch variations keep steady revs from sounding static.
  const flutter=context.createBiquadFilter(),depth=context.createGain();
  flutter.frequency.value=45;depth.gain.value=220;
  air.connect(flutter).connect(depth).connect(exhaust.detune);

  let lastGear=0,lastThrottle=0;
  return {update({rpm,load,shift,velocity,gear,throttle=load,push},driving,cockpit){
    const now=context.currentTime;
    const target=(param,value,time=.025)=>param.setTargetAtTime(value,now,time);
    target(output.gain,driving?1:0,.018);
    if(!driving){lastGear=lastThrottle=0;return}
    const speed=Math.min(1,Math.abs(velocity)/100);
    const revs=Math.hypot(rpm,2900*Math.exp(-rpm/5000));
    const high=Math.min(1,revs/13000);
    const down=lastGear&&gear<lastGear&&shift;
    const lift=lastThrottle>.55&&throttle<.25&&high>.45;
    if(lift||down){
      release.gain.cancelScheduledValues(now);
      release.gain.setValueAtTime((down?.19:.12)*high,now);
      target(release.gain,0,down?.026:.085);
    }
    lastThrottle=throttle;lastGear=gear;
    target(exhaust.frequency,revs/120,shift?.007:.016);
    target(tone.frequency,(750+high*(1600+load*4200))*(cockpit?.65:1));
    target(power.gain,(.18+.075*high+.16*load)*(shift?.32:1),shift?.005:.014);
    target(intake.frequency,480+high*1250);
    target(intake.gain,.032+high*(.06+load*.19));
    // Turbo spool trails throttle changes. Electric drive follows road speed.
    target(turbo.frequency,spool+high*1900+load*1200,.16);
    target(turbo.gain,high*(.025+.19*load),.11);
    target(motor.frequency,390+speed*2820);
    target(whine.gain,speed*(push?.036:.016)*(cockpit?1.45:1));
  }};
}

// Cross-plane V8. Uneven firing intervals in each bank, 90 degrees combined.
function createAMGAudio(context,destination,noise){
  const output=context.createGain(),tone=context.createBiquadFilter();
  output.gain.value=0;output.connect(destination);
  tone.type='lowpass';tone.Q.value=.65;tone.connect(output);
  const banks=[[0,270,450,540],[90,180,360,630]].map((angles,i)=>{
    const osc=context.createOscillator(),pipe=context.createBiquadFilter();
    const re=new Float32Array(81),im=new Float32Array(81);
    for(let n=1;n<re.length;n++)for(const angle of angles){
      const phase=(angle+i*6)*Math.PI*n/360,weight=1/(1+(n/13)**1.6);
      re[n]+=weight*Math.cos(phase);im[n]+=weight*Math.sin(phase);
    }
    osc.setPeriodicWave(context.createPeriodicWave(re,im));
    pipe.type='peaking';pipe.frequency.value=i?290:165;pipe.Q.value=1.6;pipe.gain.value=6;
    osc.connect(pipe).connect(tone);osc.start();return osc;
  });
  const intake=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
  intake.buffer=noise;intake.loop=true;filter.type='bandpass';gain.gain.value=0;
  intake.connect(filter).connect(gain).connect(tone);intake.start();
  return {update({rpm,load,shift},driving,cockpit){
    const now=context.currentTime;
    output.gain.setTargetAtTime(driving?(.09+.11*load)*(shift?.28:1):0,now,.018);
    if(!driving)return;
    for(const bank of banks)bank.frequency.setTargetAtTime(rpm/120,now,shift?.008:.022);
    tone.frequency.setTargetAtTime((470+rpm*(.13+.43*load))*(cockpit?.6:1),now,.03);
    filter.frequency.setTargetAtTime(380+.16*rpm,now,.05);
    gain.gain.setTargetAtTime(.05+.44*load,now,.025);
  }};
}

// A flat-six fires three times per revolution. Recorded GT3 RS exhaust loops
// cover the driving range, with a procedural idle and an offline fallback.
function createGT3Audio(context, destination, noise) {
  const exhaust = context.createOscillator();
  const banks = context.createOscillator();
  const filter = context.createBiquadFilter();
  const resonance = context.createBiquadFilter();
  const drive = context.createWaveShaper();
  const exhaustBody = context.createBiquadFilter();
  const level = context.createGain();
  const synthetic = context.createGain();
  const recordings = {on:[],off:[]};
  const recordingBase = 'https://raw.githubusercontent.com/justinagaudelli-eng/supercar-engine-sound/main/public/samples/gt3rs';

  exhaust.setPeriodicWave(context.createPeriodicWave(
    new Float32Array(11), new Float32Array([0, .88, .55, .33, .34, .23, .18, .11, .075, .063, .035])
  ));
  banks.setPeriodicWave(context.createPeriodicWave(
    new Float32Array(7), new Float32Array([0, .72, .16, .41, .12, .21, .09])
  ));
  filter.type = 'lowpass';
  filter.frequency.value = 550;
  filter.Q.value = .7;
  resonance.type = 'peaking';
  resonance.frequency.value = 210;
  resonance.Q.value = .74;
  resonance.gain.value = 5.9;
  drive.curve = Float32Array.from({length:513},(_,i)=>Math.tanh((i/256-1)*2.15)*.73);
  drive.oversample = '2x';
  exhaustBody.type='lowpass';exhaustBody.frequency.value=3700;exhaustBody.Q.value=.22;
  level.gain.value = 0;
  synthetic.gain.value = 1;
  exhaust.connect(filter);
  banks.connect(filter);
  filter.connect(resonance);
  resonance.connect(drive);
  drive.connect(exhaustBody);exhaustBody.connect(synthetic);
  synthetic.connect(level);
  level.connect(destination);
  exhaust.frequency.value = 56;
  banks.frequency.value = 28;
  exhaust.start();
  banks.start();

  const intake=context.createBufferSource();
  const intakeBand=context.createBiquadFilter();
  const intakeLevel=context.createGain();
  intake.buffer=noise;intake.loop=true;
  intakeBand.type='bandpass';intakeBand.Q.value=.75;
  intakeLevel.gain.value=0;
  intake.connect(intakeBand);intakeBand.connect(intakeLevel);intakeLevel.connect(synthetic);
  intake.start();

  const recordingFilter=context.createBiquadFilter();
  recordingFilter.type='lowpass';
  recordingFilter.frequency.value=6800;
  recordingFilter.connect(level);
  for(const layer of ['on','off']){
    for(const rpm of [2000,4000,6000,8000]){
      fetch(`${recordingBase}/${layer}_${rpm}.wav`,{referrerPolicy:'no-referrer'})
        .then(response=>{
          if(!response.ok)throw new Error('Recording unavailable');
          return response.arrayBuffer();
        })
        .then(bytes=>context.decodeAudioData(bytes))
        .then(buffer=>{
          const voice=context.createBufferSource(),mix=context.createGain();
          voice.buffer=buffer;voice.loop=true;mix.gain.value=0;
          voice.connect(mix);mix.connect(recordingFilter);voice.start();
          recordings[layer].push({rpm,voice,mix});
          recordings[layer].sort((a,b)=>a.rpm-b.rpm);
        })
        .catch(()=>{}); // Keep sound responsive if an external recording is unavailable.
    }
  }

  function mixRecordings(voices,rpm,amount,now){
    const upperIndex=voices.findIndex(voice=>voice.rpm>=rpm);
    const low=voices[upperIndex<0?voices.length-1:Math.max(0,upperIndex-1)];
    const high=voices[upperIndex<0?voices.length-1:upperIndex];
    const crossfade=low===high?0:(rpm-low.rpm)/(high.rpm-low.rpm);
    for(const item of voices){
      const rate=rpm/item.rpm;
      const target=item===low?Math.sqrt(1-crossfade):item===high?Math.sqrt(crossfade):0;
      item.voice.playbackRate.setTargetAtTime(Math.max(.58,Math.min(1.55,rate)),now,.065);
      item.mix.gain.setTargetAtTime(target*amount,now,.09);
    }
  }

  return {
    context,
    update({rpm,load,shift,velocity},driving) {
      const now = context.currentTime;
      const pulse = rpm/20;
      const on=recordings.on,off=recordings.off;
      const onShare=on.length?(off.length?load:1):0;
      const nearest=Math.min(...on.concat(off).map(item=>Math.abs(Math.log(rpm/item.rpm))));
      const recorded=Math.max(0,Math.min(1,(.54-nearest)*4))*Math.max(0,Math.min(1,(rpm-1220)/700));
      mixRecordings(on,rpm,recorded*1.2*Math.sqrt(onShare),now);
      mixRecordings(off,rpm,recorded*1.08*Math.sqrt(1-onShare),now);
      synthetic.gain.setTargetAtTime(1-recorded*.93,now,.065);
      recordingFilter.frequency.setTargetAtTime(3300+load*4700,now,.07);
      intakeBand.frequency.setTargetAtTime(230+rpm*.117,now,.05);
      intakeLevel.gain.setTargetAtTime(.025+load*(.23+rpm*.000052),now,.045);
      exhaust.frequency.setTargetAtTime(pulse,now,.028);
      banks.frequency.setTargetAtTime(pulse*.5,now,.033);
      filter.frequency.setTargetAtTime(350+rpm*(.105+load*.18),now,.05);
      resonance.frequency.setTargetAtTime(112+Math.sqrt(rpm)*2.2,now,.055);
      level.gain.setTargetAtTime(driving?(.068+Math.abs(velocity)*.0012+load*.055)*(shift?.43:1):0,now,.026);
    }
  };
}

function createNightAmbience(context,destination){
  const seconds=32,rate=22050;
  const buffer=context.createBuffer(2,seconds*rate,rate);
  const left=buffer.getChannelData(0),right=buffer.getChannelData(1);
  // Slightly overlapping groups create a soft background, with different calls on each side.
  const calls=[
    {pan:-.62,hz:2240,spacing:1.52,start:.14,gain:.112},
    {pan:.63,hz:2480,spacing:1.8,start:.74,gain:.086},
    {pan:.25,hz:1830,spacing:1.22,start:1.43,gain:.071},
    {pan:-.20,hz:2060,spacing:.94,start:.49,gain:.046}
  ];
  let noiseSeed=16777619;
  calls.forEach(({pan,hz,spacing,start,gain},voice)=>{
    const toLeft=Math.sqrt((1-pan)/2),toRight=Math.sqrt((1+pan)/2);
    for(let time=start,group=0;time<seconds;group++){
      const seed=voice*197+group*23;
      const count=2+Math.floor(rand(seed+327)*3);
      const pitch=hz+(rand(seed+19)-.5)*280;
      const omega=2*Math.PI*pitch/rate,alpha=Math.sin(omega)/4.4;
      const b=alpha/(1+alpha),a1=-2*Math.cos(omega)/(1+alpha),a2=(1-alpha)/(1+alpha);
      for(let pulse=0;pulse<count;pulse++){
        const length=Math.ceil((.057+rand(seed+pulse)*.029)*rate);
        const offset=Math.floor((time+.097*pulse+rand(seed+pulse+28)*.015)*rate);
        let lastNoise=0,olderNoise=0,lastBand=0,olderBand=0;
        for(let i=0;i<length;i++){
          noiseSeed=(Math.imul(1664525,noiseSeed)+1013904223)>>>0;
          const noise=noiseSeed/2147483648-1;
          const band=b*(noise-olderNoise)-a1*lastBand-a2*olderBand;
          olderNoise=lastNoise;lastNoise=noise;olderBand=lastBand;lastBand=band;
          const at=(offset+i)%buffer.length,t=i/rate,phase=2*Math.PI*(pitch*.94*t+310*t*t);
          const envelope=Math.sin(Math.PI*i/length)**2*(.8+.2*Math.sin(t*235));
          const sample=(band*1.13+Math.sin(phase)*.16)*envelope*gain;
          left[at]+=sample*toLeft;right[at]+=sample*toRight;
        }
      }
      time+=spacing*(.73+rand(seed+245)*.62);
    }
  });

  // One distant call in the stereo field, with a quiet reflection from across the bay.
  for(const [start,duration,pitch,volume] of [[12.4,.36,399,.042],[12.99,.31,339,.033],[13.45,.5,321,.028]]){
    const offset=Math.floor(start*rate),length=Math.floor(duration*rate);
    for(let i=0;i<length;i++){
      const t=i/rate,phase=2*Math.PI*(pitch*t-54*t*t);
      const sample=(Math.sin(phase)+.13*Math.sin(phase*2))*Math.sin(Math.PI*i/length)**1.5*volume;
      right[offset+i]+=sample*.84;left[offset+i+1874]+=sample*.42;
    }
  }
  const source=context.createBufferSource(),tone=context.createBiquadFilter();
  const distance=context.createBiquadFilter(),level=context.createGain();
  tone.type='lowpass';tone.frequency.value=2180;tone.Q.value=.52;
  distance.type='highshelf';distance.frequency.value=2740;distance.gain.value=-9;
  source.buffer=buffer;source.loop=true;level.gain.value=0;
  source.connect(tone);tone.connect(distance);distance.connect(level);level.connect(destination);source.start();
  return level;
}

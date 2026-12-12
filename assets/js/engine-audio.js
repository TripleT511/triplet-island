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

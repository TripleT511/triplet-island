function createCoastalWeather(T, scene, sun, fill, road, moonDirection) {
  const phases = [
    { sky: '#73b5dc', horizon: '#e3efe6', light: '#ffead0', sun: 2.45, rain: 0, fog: .010 },
    { sky: '#8295a6', horizon: '#cbdbd9', light: '#d4e2ea', sun: 1.15, rain: 0, fog: .018 },
    { sky: '#576b80', horizon: '#a2b6bb', light: '#b7cee0', sun: .65, rain: 1, fog: .037 },
    { sky: '#90b5c8', horizon: '#e7ece2', light: '#f4e5cf', sun: 1.95, rain: 0, fog: .019 }
  ];
  for (const phase of phases) {
    for (const key of ['sky', 'horizon', 'light']) phase[key] = new T.Color(phase[key]);
  }
  const fog = new T.FogExp2(0xffffff, .014);
  const uniforms = {
    zenith: { value: new T.Color() }, horizon: { value: fog.color },
    cloudCover: { value: 0 }, time: { value: 0 }, night: { value: 0 },
    moonDirection, moonGlow: { value: 0 }
  };
  const moon = new T.DirectionalLight('#bbcaff',0);
  moon.position.copy(moonDirection.value).multiplyScalar(55);
  scene.add(moon);
  const dome = new T.Mesh(new T.SphereGeometry(150, 32, 16), new T.ShaderMaterial({
    uniforms, side: T.BackSide, depthWrite: false,
    vertexShader: `varying vec3 direction;
      void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `varying vec3 direction;
      uniform vec3 zenith,horizon,moonDirection; uniform float cloudCover,time,night,moonGlow;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(direction);
        float h=max(d.y,0.);
        vec2 p=d.xz/(h+.15)*1.7+vec2(time*.012,0.);
        float clouds=.60*noise(p)+.28*noise(p*2.1)+.12*noise(p*4.2);
        vec3 sky=mix(horizon,zenith,smoothstep(0.,.46,h));
        float cover=smoothstep(.57-cloudCover*.24,.79-cloudCover*.14,clouds)*smoothstep(0.,.16,h);
        vec3 cloudColor=mix(vec3(.96,.96,.90),horizon*.78,cloudCover);
        vec3 nightCloud=mix(zenith*.60,horizon*.88,1.-smoothstep(.04,.32,h));
        sky=mix(sky,mix(cloudColor,nightCloud,night),cover);
        vec2 starUV=d.xz/(1.+h)*174.,cell=floor(starUV);
        float seed=hash(cell),radius=mix(.045,.11,hash(cell+8.1));
        vec2 scatter=vec2(hash(cell+21.3),hash(cell+43.7))*.58+.21;
        float starDist=length(fract(starUV)-scatter);
        float star=step(.965,seed)*(1.-smoothstep(radius*.4,radius+fwidth(starDist)*.65,starDist));
        float twinkle=.72+.28*sin(time*1.4+seed*129.);
        sky+=vec3(.48,.66,1.)*star*twinkle*night*(1.-cover*.83)*(1.-cloudCover*.58)*smoothstep(.035,.18,h);
        float moonAngle=max(0.,1.-dot(d,moonDirection));
        float disc=1.-smoothstep(.00051,.00061,moonAngle);
        float halo=exp(-moonAngle*235.)*.19+exp(-moonAngle*45.)*.083;
        vec2 textureUV=(d.xy-moonDirection.xy)*115.;
        float surface=.80+.20*noise(textureUV)+.22*noise(textureUV*2.7);
        sky+=vec3(.61,.71,1.)*(halo+disc*surface*1.6)*moonGlow*(1.-cover*.76);
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  dome.renderOrder = -10;
  scene.add(dome);
  const count = matchMedia('(pointer:coarse)').matches ? 200 : 460;
  const seeds = Array.from({length: count}, (_, i) => [rand(i+240),rand(i+750),rand(i+1200)]);
  const positions = new Float32Array(count*6);
  const geometry = new T.BufferGeometry();
  const strokes = new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', strokes);
  const drops = new T.LineSegments(geometry, new T.LineBasicMaterial({
    color: '#d9eafa', transparent: true, opacity: 0, depthWrite: false
  }));
  drops.frustumCulled = false;
  scene.add(drops);
  const modes={day:0,night:0,cloud:1,rain:2}, wind=[.2,.64,1,.32];
  // One rain phase per 5 min 8 s, with overcast skies on approach.
  const forecast=[0,0,3,1,3,0,0,3,1,1,2,3,0,3];
  const skyColor=new T.Color(),horizonColor=new T.Color(),lightColor=new T.Color();
  const nightSky=new T.Color('#0c1944'),nightHorizon=new T.Color('#384770');
  const nightLight=new T.Color('#a397ed'),nightFill=new T.Color('#809cff');
  const nightGround=new T.Color('#58507b'),dayGround=fill.groundColor.clone();
  const sunset=new T.Color('#f2a68d'),warmLight=new T.Color('#ffc591'),newDaylight=fill.color.clone();
  let clock=0,mode='auto',initialized=false;
  return {
    rain: 0, wind: 0, night: 0, moonGlow: uniforms.moonGlow, fog,
    setMode(value){if(value==='auto'||Object.hasOwn(modes,value))mode=value},
    get icon(){
      if(mode!=='auto')return mode;
      return this.rain>.23?'rain':this.wind>.47?'cloud':this.night>.62?'night':'day';
    },
    update(dt, camera, fullEffects, viewDistance=10) {
      clock += dt;
      const interval=clock/22,slot=Math.floor(interval)%forecast.length;
      const index=mode==='auto'?forecast[slot]:modes[mode];
      const next=mode==='auto'?forecast[(slot+1)%forecast.length]:index;
      const a=phases[index],b=phases[next];
      const blend=mode==='auto'?T.MathUtils.smoothstep(interval%1,.50,1):0;
      const mix = (x,y) => T.MathUtils.lerp(x,y,blend);
      const ease=initialized?1-Math.exp(-dt*1.15):1;
      initialized=true;
      this.rain=T.MathUtils.lerp(this.rain,mix(a.rain,b.rain),ease);
      this.wind=T.MathUtils.lerp(this.wind,mix(wind[index],wind[next]),ease);
      const now=new Date(),hour=now.getHours()+now.getMinutes()/60+now.getSeconds()/3600;
      const height=-Math.cos(hour*Math.PI/12);
      const day=T.MathUtils.smoothstep(height,-.15,.20);
      const clockLight=mode!=='day'&&mode!=='night';
      const twilight=clockLight?(1-T.MathUtils.smoothstep(Math.abs(height),0,.38))*(1-this.rain*.8):0;
      const nightTarget=clockLight?1-day:mode==='night'?1:0;
      this.night=T.MathUtils.lerp(this.night,nightTarget,ease);
      const daylight=1-this.night;
      skyColor.lerpColors(a.sky,b.sky,blend).lerp(nightSky,this.night);
      horizonColor.lerpColors(a.horizon,b.horizon,blend).lerp(sunset,twilight*.83).lerp(nightHorizon,this.night);
      lightColor.lerpColors(a.light,b.light,blend).lerp(warmLight,twilight).lerp(nightLight,this.night);
      fog.color.lerp(horizonColor,ease);
      // Keep the horizon and visibility independent of the current driving area.
      const haze=Math.min(mix(a.fog,b.fog),.0065+this.rain*.004);
      fog.density=T.MathUtils.lerp(fog.density,haze*Math.min(1,11/viewDistance),ease);
      sun.color.lerp(lightColor,ease);
      sun.intensity=T.MathUtils.lerp(sun.intensity,T.MathUtils.lerp(.105,mix(a.sun,b.sun),daylight),ease);
      const moonlightLevel=this.night*(1-this.rain*.88)*T.MathUtils.lerp(1.1,.45,this.wind);
      uniforms.moonGlow.value=moonlightLevel;
      moon.intensity=moonlightLevel*.75;
      fill.intensity=T.MathUtils.lerp(.53,1.05+this.wind*.22,daylight);
      fill.color.copy(nightFill).lerp(newDaylight,daylight);
      fill.groundColor.copy(nightGround).lerp(dayGround,daylight);
      road.roughness = .91-this.rain*.58;
      uniforms.zenith.value.lerp(skyColor,ease);
      uniforms.night.value=this.night;
      uniforms.cloudCover.value = this.wind;
      uniforms.time.value = reducedMotion.matches ? 0 : clock;
      dome.position.copy(camera.position);
      drops.visible = this.rain>.015 && !reducedMotion.matches;
      if (!drops.visible) return;
      drops.position.set(camera.position.x,race?.height??0,camera.position.z);
      drops.material.opacity = this.rain*.48;
      const rendered=fullEffects?count:Math.ceil(count*.4);
      geometry.setDrawRange(0,rendered*2);
      for (let i=0;i<rendered;i++) {
        const [sx,sy,sz]=seeds[i], y=(sy*14+14-(clock*12)%14)%14;
        const x=(sx-.5)*37-y*.12,z=(sz-.5)*37, offset=i*6;
        positions[offset]=x; positions[offset+1]=y; positions[offset+2]=z;
        positions[offset+3]=x+.045; positions[offset+4]=y-.36; positions[offset+5]=z;
      }
      strokes.needsUpdate = true;
    }
  };
}

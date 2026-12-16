// Triplet GP. Coordinates use the island's +Z north convention.
let race=null;
// Adapted from bacinger/f1-circuits, ae-2009 (MIT, see assets/yas-LICENSE.txt).
const yasGPS=[
  [54.605463,24.46997],[54.60783,24.470262],[54.607955,24.4703],[54.608049,24.470389],[54.608114,24.470512],
  [54.608126,24.470634],[54.608091,24.470762],[54.607712,24.472228],[54.607647,24.472388],[54.607558,24.472506],
  [54.60741,24.472619],[54.607286,24.472675],[54.606615,24.472865],[54.606392,24.472968],[54.606226,24.473071],
  [54.606076,24.4732],[54.605963,24.473321],[54.605879,24.473422],[54.605777,24.473644],[54.60574,24.473813],
  [54.605737,24.473997],[54.605778,24.474215],[54.605854,24.474444],[54.606021,24.475027],[54.60608,24.475459],
  [54.606086,24.475766],[54.606056,24.476032],[54.605871,24.4774],[54.605748,24.478262],[54.605724,24.478362],
  [54.605701,24.478443],[54.60563,24.478526],[54.605509,24.478617],[54.605436,24.47864],[54.605352,24.478648],
  [54.605272,24.478636],[54.605186,24.478605],[54.605122,24.478546],[54.605083,24.478491],[54.605034,24.478399],
  [54.604887,24.478001],[54.604747,24.477425],[54.603563,24.474212],[54.603101,24.472968],[54.602845,24.472274],
  [54.602653,24.471736],[54.602453,24.471068],[54.60203,24.469838],[54.601627,24.46873],[54.60158,24.468622],
  [54.601568,24.468541],[54.60158,24.468494],[54.601625,24.468447],[54.601727,24.468444],[54.602104,24.468485],
  [54.602187,24.468485],[54.602254,24.468412],[54.602468,24.467672],[54.602512,24.467533],[54.602647,24.467226],
  [54.60277,24.467006],[54.603035,24.466655],[54.603337,24.466335],[54.603717,24.466038],[54.605328,24.464881],
  [54.605695,24.46461],[54.605984,24.464422],[54.60637,24.464195],[54.606701,24.464021],[54.607236,24.463786],
  [54.607725,24.463586],[54.608452,24.463273],[54.608763,24.463159],[54.608938,24.463158],[54.609123,24.463192],
  [54.609292,24.463281],[54.609382,24.46336],[54.609442,24.463438],[54.609502,24.463553],[54.609536,24.463665],
  [54.609556,24.463769],[54.60954,24.463941],[54.609502,24.464066],[54.609448,24.464187],[54.609369,24.464295],
  [54.609257,24.464393],[54.609118,24.464478],[54.608971,24.464537],[54.608757,24.464565],[54.607061,24.464689],
  [54.606852,24.464714],[54.606762,24.464732],[54.606667,24.464763],[54.605756,24.465281],[54.605664,24.465344],
  [54.605602,24.465416],[54.605536,24.46557],[54.605324,24.466473],[54.605338,24.466544],[54.605387,24.466592],
  [54.605461,24.466611],[54.606217,24.466714],[54.606306,24.466748],[54.606363,24.466775],[54.606423,24.466831],
  [54.606483,24.466934],[54.606497,24.467061],[54.606499,24.467686],[54.606444,24.467793],[54.606376,24.467857],
  [54.606273,24.467893],[54.606132,24.467921],[54.606009,24.467936],[54.605845,24.467941],[54.605683,24.46793],
  [54.604105,24.467709],[54.603969,24.4677],[54.603796,24.467706],[54.603627,24.467733],[54.603511,24.467768],
  [54.603434,24.467832],[54.603354,24.46791],[54.602921,24.468626],[54.602697,24.468955],[54.60265,24.469052],
  [54.602617,24.469181],[54.602606,24.469291],[54.602604,24.469423],[54.602628,24.469513],[54.602686,24.469578],
  [54.602758,24.469611],[54.602923,24.469638]
];
const gpLength=5281,gpSectors=[1203,2349,1729];
const gpPeninsula=[[-1060,50],[-960,270],[-330,400],[400,370],[830,460],[955,220],[600,-210],
  [155,-458],[76,-436],[15,-386],[-80,-370],[-580,-180]].map(([x,z])=>[x,z+gpGrid]);
function gpCurve(T){
  // Project WGS84 to local metres and rotate the start straight onto +Z.
  const [lon,lat]=yasGPS[0],east=111320*Math.cos(lat*Math.PI/180);
  const yaw=Math.atan2((yasGPS[1][0]-lon)*east,(yasGPS[1][1]-lat)*111230);
  const controls=yasGPS.map(([a,b])=>{
    const x=(a-lon)*east,z=(b-lat)*111230;
    return new T.Vector3(x*Math.cos(yaw)-z*Math.sin(yaw),0,x*Math.sin(yaw)+z*Math.cos(yaw));
  });
  const points=[];
  controls.forEach((p,i)=>{
    const q=controls[(i+1)%controls.length],count=Math.ceil(p.distanceTo(q)/10);
    for(let j=0;j<count;j++)points.push(p.clone().lerp(q,j/count));
  });
  // Give the island approach clearance below the back straight.
  let distance=0;
  points.forEach((p,i)=>{
    if(i)distance+=Math.hypot(p.x-points[i-1].x,p.z-points[i-1].z);
    const bridge=Math.max(0,1-Math.max(0,Math.abs(distance-2407)-25)/85);
    p.y=.1+8*bridge*bridge*(3-2*bridge);
    if(Math.abs(p.x)<3&&p.z>-270&&p.z<0)p.x=0;
  });
  // Filter at uniform distances before offsetting the kerbs and walls.
  // GPS knots can otherwise create a local radius smaller than the road width.
  const source=new T.CatmullRomCurve3(points,true);
  source.arcLengthDivisions=14008;
  const samples=source.getSpacedPoints(Math.round(source.getLength()/2));
  samples.pop();
  const kernel=Array.from({length:25},(_,k)=>Math.exp(-((k-12)**2)/32));
  const total=kernel.reduce((sum,w)=>sum+w,0);
  const smooth=samples.map((_,i)=>{
    const p=new T.Vector3();
    for(let k=-12;k<=12;k++)p.addScaledVector(samples[(i+k+samples.length)%samples.length],kernel[k+12]/total);
    return p;
  });
  const curve=new T.CatmullRomCurve3(smooth,true);
  curve.arcLengthDivisions=14008;
  const scale=gpLength/curve.getLength();
  for(const p of smooth){p.multiplyScalar(scale);p.z+=gpGrid}
  curve.updateArcLengths();
  return curve;
}

// Build the shared track samples once. Opening the map before the first lap
// needs the same coordinates without constructing the whole 3D circuit.
let gpLandscape;
function getGPLandscape(T){
  if(gpLandscape)return gpLandscape;
  const curve=gpCurve(T);
  const length=curve.getLength(),n=Math.ceil(length/1.5),step=length/n;
  const rows=Array.from({length:n},(_,i)=>{
    const p=curve.getPointAt(i/n),v=curve.getTangentAt(i/n);
    const scale=Math.hypot(v.x,v.z);
    return {x:p.x,y:p.y,z:p.z,dx:v.x/scale,dz:v.z/scale,slope:v.y/scale};
  });
  const trees=[];
  // Sparse palms along the promenade and pit precinct.
  for(const m of [180,201,222,425,450,475,1120,1150,1180,2660,2690,2720,3910,3935,3960,4610,4635,4660]){
    const p=rows[Math.round(m/step)],r=19;
    trees.push({x:p.x+p.dz*r,z:p.z-p.dx*r,h:7+rand(m)*3,tint:'#409778'});
  }
  return gpLandscape={length,n,step,rows,trees};
}

// Signed metres to the right of the centreline. Each group follows the
// approach, apex and exit, with a shared transition through linked corners.
function gpLineOffsets(rows,step){
  const anchors=[
    [0,2],[160,4.1],[202,4.1],[272,-4.1],[350,4.1],
    [454,4.1],[521,-4],[590,-3.8],[727,4.1],[845,2.8],[953,-3.7],
    [1110,3.8],[1233,4.2],[1328,-4.2],[1414,4.1],
    [2020,4.1],[2360,4.1],[2468,4.2],[2530,-3.8],[2590,3.9],[2658,-4],
    [2745,-1],[2863,-3.8],[2950,3.4],[3240,-2.5],
    [3440,4.15],[3490,4.15],[3610,-4.05],[3665,-3.7],[3780,4],
    [3880,-3.9],[3976,3.7],[4050,-3.5],[4107,3.8],
    [4190,-4.1],[4239,3.8],[4292,4],[4354,-4],[4407,3.1],[4472,-4],
    [4550,4],[4705,-4],[4776,4],[4860,-4.1],[4930,-4],[4996,4],[5064,-4]
  ];
  const n=rows.length,side=new Float64Array(n);
  anchors.push([gpLength,anchors[0][1]]);
  let j=0;
  for(let i=0;i<n;i++){
    const m=i*step;
    while(anchors[j+1][0]<m)j++;
    const [start,a]=anchors[j],[end,b]=anchors[j+1];
    const t=(m-start)/(end-start);
    side[i]=a+(b-a)*t*t*(3-2*t);
  }
  // Smooth the horizontal path at several scales. Move each point along
  // its road normal to reduce abrupt curvature changes between neighbours.
  const guide=side.slice(),curve=new Float64Array(n),spacing=new Float64Array(n);
  for(const span of [10,5,3,2,1]){
    for(let pass=0;pass<22;pass++){
      for(let i=0;i<n;i++){
        const j=(i+n-span)%n,k=(i+span)%n;
        const a=rows[j],p=rows[i],b=rows[k];
        const x=p.x+p.dz*side[i],z=p.z-p.dx*side[i];
        const ax=x-a.x-a.dz*side[j],az=z-a.z+a.dx*side[j];
        const bx=b.x+b.dz*side[k]-x,bz=b.z-b.dx*side[k]-z;
        spacing[i]=Math.sqrt((ax*ax+az*az)*(bx*bx+bz*bz));
        curve[i]=2*(az*bx-ax*bz)/(spacing[i]*Math.sqrt((ax+bx)**2+(az+bz)**2));
      }
      for(let i=0;i<n;i++){
        const delta=curve[i]-.5*(curve[(i+n-span)%n]+curve[(i+span)%n]);
        const next=side[i]+.095*spacing[i]*delta+.002*(guide[i]-side[i]);
        side[i]=Math.max(-4.25,Math.min(4.25,next));
      }
    }
  }
  return side;
}

function planRacingLine(T,rows,step,offset){
  const n=rows.length,points=[];
  const speeds=new Float32Array(n);
  const lateral=gpLineOffsets(rows,step);
  // Tight hairpins can make adjacent road normals cross. Smooth the path
  // in world space before constructing its own left/right edges.
  const raw=rows.map((p,i)=>new T.Vector3(...offset(p,lateral[i],.055)));
  const weights=Array.from({length:17},(_,i)=>Math.exp(-((i-8)**2)/13));
  const sum=weights.reduce((total,w)=>total+w,0);
  for(let i=0;i<n;i++){
    const p=new T.Vector3();
    for(let k=-8;k<=8;k++)p.addScaledVector(raw[(i+k+n)%n],weights[k+8]/sum);
    p.y=raw[i].y;
    points.push(p);
  }
  // Estimate corner speeds from the steering model, then carry braking
  // distances backwards, including through the start/finish seam.
  const a=new T.Vector3(),b=new T.Vector3();
  for(let i=0;i<n;i++){
    a.subVectors(points[i],points[(i+n-6)%n]);
    b.subVectors(points[(i+6)%n],points[i]);
    a.y=b.y=0;
    const curvature=2*a.angleTo(b)/(a.length()+b.length());
    let lo=0,hi=trackTopSpeed;
    for(let j=0;j<10;j++){
      const speed=(lo+hi)/2;
      // Use a lateral acceleration budget as well as the car's steering limit.
      const grip=19+.001*speed*speed;
      if(speed*curvature>steeringRate(speed,.8,true)||speed*speed*curvature>grip)hi=speed;
      else lo=speed;
    }
    speeds[i]=hi;
  }
  for(let i=2*n-1;i>=0;i--){
    const j=i%n,k=(j+1)%n;
    const distance=points[j].distanceTo(points[k]);
    speeds[j]=Math.min(speeds[j],Math.sqrt(speeds[k]**2+2*29*distance));
  }
  return {points,speeds};
}
function createRacingLine(T,{points,speeds},step){
  const n=points.length,positions=[],uvs=[],indices=[],limits=[];
  const repeats=Math.round(n*step/2.4);
  for(let i=0;i<=n;i++){
    const j=i%n;
    const p=points[j],before=points[(j+n-1)%n],after=points[(j+1)%n];
    const dx=after.x-before.x,dz=after.z-before.z;
    const width=.42/Math.hypot(dx,dz);
    for(const edge of [-1,1]){
      positions.push(p.x-edge*dz*width,p.y,p.z+edge*dx*width);
      uvs.push(edge,repeats*i/n);
      limits.push(speeds[j]);
    }
    const k=i*2;
    if(i<n)indices.push(k,k+1,k+2,k+2,k+1,k+3);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geometry.setAttribute('targetSpeed',new T.Float32BufferAttribute(limits,1));
  geometry.setIndex(indices);
  const material=new T.ShaderMaterial({
    uniforms:{speed:{value:0},topSpeed:{value:trackTopSpeed},brakingOnly:{value:false}},
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`attribute float targetSpeed;
      varying float limit,depth;
      varying vec2 v;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        v=uv;limit=targetSpeed;depth=-eye.z;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`uniform float speed,topSpeed;
      uniform bool brakingOnly;
      varying float limit,depth;
      varying vec2 v;
      void main(){
        float fade=(.55+.45*smoothstep(4.,14.,depth))*(1.-smoothstep(72.,130.,depth));
        // Blend distant gaps into the average coverage to avoid flicker at speed.
        float footprint=fwidth(v.y);
        float aa=clamp(footprint*.5,.006,.11);
        float band=abs(fract(v.y)-.5);
        float tile=1.-smoothstep(.38-aa,.38+aa,band);
        tile=mix(tile,.76,smoothstep(.12,.48,footprint));
        float edge=1.-smoothstep(.84,1.,abs(v.x));
        float caution=1.-smoothstep(topSpeed-1.5,topSpeed,limit);
        float excess=speed-limit;
        float lift=caution*smoothstep(-12.,-4.,excess);
        vec3 color=mix(vec3(.15,.94,.49),vec3(1.,.8,.13),lift);
        float brake=smoothstep(-3.,1.,excess);
        if(brakingOnly)fade*=caution*brake;
        color=mix(color,vec3(1.,.13,.16),caution*brake);
        gl_FragColor=vec4(color,fade*tile*edge*(.40+.12*lift+.10*caution*brake));
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Racing Line';
  return mesh;
}

function createCircuit(T,scene,asphalt,turf){
  const root=new T.Group();
  root.name='Triplet Grand Prix';
  scene.add(root);
  const {length,n,step,rows,trees}=getGPLandscape(T);
  const row=i=>rows[(i+n)%n];
  const at=m=>row(Math.round(m/step));
  const offset=(p,r,h=0)=>[p.x+p.dz*r,p.y+h,-p.z+p.dx*r];
  const groupMaterial=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.91});
  const vertices=[],colors=[],road=[],uv=[];
  function strip(p,q,a,b,h,k,color,endB=b){
    const pts=[offset(p,a,h),offset(p,b,k),offset(q,a,h),offset(q,endB,k)];
    const c=color?new T.Color(color):null;
    for(const j of [0,1,2,2,1,3]){
      if(c){vertices.push(...pts[j]);colors.push(c.r,c.g,c.b)}
      else{road.push(...pts[j]);uv.push(pts[j][0],pts[j][2])}
    }
  }
  const merge=(p,side)=>side<0&&p.x<24&&p.x>-6&&p.z>gpGrid-319&&p.z<gpGate+6;
  // Signed curvature over a short window avoids alternating kerbs at inflections.
  for(let i=0;i<n;i++){
    const before=row(i-5),after=row(i+5);
    row(i).bend=i>n-Math.ceil(31/step)?0:Math.atan2(before.dz*after.dx-before.dx*after.dz,before.dx*after.dx+before.dz*after.dz);
  }
  for(let i=0;i<n;i++){
    const p=row(i),q=row(i+1);
    strip(p,q,-5.8,5.8,0,0,null);
    for(const side of [-1,1]){
      if(merge(p,side))continue;
      const apex=side*p.bend>.16;
      const exit=i<n-Math.ceil(31/step)&&side*row(i-9).bend<-.30&&Math.abs(p.bend)<.22;
      strip(p,q,side*5.8,side*6,0,0,'#f5f5f3');
      if(apex||exit){
        strip(p,q,side*6,side*7.08,0,.06,i%2?'#e32f44':'#fcfaf5');
        strip(p,q,side*7.08,side*7.25,.06,0,'#34373c');
      }else strip(p,q,side*6,side*7.25,0,0,'#52565c');
      strip(p,q,side*7.25,side*9,0,0,'#14b7bd');
      if(p.y<.15)strip(p,q,side*9,side*14,0,-.16,'#d0c3a6');
      else strip(p,q,side*9,side*9,0,-.8,'#7c8792');
    }
  }
  function surface(coords,mat,attribute,data,size){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
    geo.setAttribute(attribute,new T.Float32BufferAttribute(data,size));
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;root.add(mesh);
  }
  const racingAsphalt=asphalt.clone();
  racingAsphalt.color.set('#94979e');
  surface(road,racingAsphalt,'uv',uv,2);
  surface(vertices,groupMaterial,'color',colors,3);

  // Batch all solid scenery into a few draws, including kerb-side barriers.
  const cube=new T.BoxGeometry(),batches=new Map();
  const pose=new T.Object3D();
  function block(x,y,z,w,h,d,color,yaw=0,shape=cube,tilt=0){
    pose.position.set(x,y,z);pose.rotation.set(tilt,yaw,0,"YXZ");pose.scale.set(w,h,d);pose.updateMatrix();
    if(!batches.has(shape))batches.set(shape,new Map());
    const tiles=batches.get(shape),key=Math.floor(x/180)+','+Math.floor(z/180);
    if(!tiles.has(key))tiles.set(key,[]);
    tiles.get(key).push([pose.matrix.clone(),new T.Color(color)]);
  }
  function box(p,r,y,w,h,d,color){
    block(...offset(p,r,y),w,h,d,color,-Math.atan2(p.dx,p.dz));
  }
  function sign(p,r,y,w,h,label,bg='#191e32',ink='#fff7da'){
    const numeric=/^\d+$/.test(label);
    const canvas=document.createElement('canvas');canvas.width=numeric?176:512;canvas.height=96;
    const g=canvas.getContext('2d');
    g.fillStyle=bg;g.fillRect(0,0,512,96);
    g.fillStyle='#ef3947';g.fillRect(0,84,512,12);
    g.font=numeric?'900 86px Arial':'italic 900 61px Arial';g.fillStyle=ink;g.textAlign='center';
    g.fillText(label,canvas.width/2,numeric?73:68,canvas.width-16);
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    const board=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}));
    board.position.set(...offset(p,r,y));board.rotation.y=-Math.atan2(p.dx,p.dz);root.add(board);
  }


  const ground=new T.Shape(gpPeninsula.map(([x,z])=>new T.Vector2(x,z)));
  const terrain=new T.ExtrudeGeometry(ground,{depth:1.4,bevelEnabled:false});
  const grass=new T.Mesh(terrain,new T.MeshStandardMaterial({color:'#d9c9a5',roughness:1}));
  grass.rotation.x=-Math.PI/2;grass.position.y=-1.47;grass.receiveShadow=true;root.add(grass);
  for(const x of [-18,18]){
    block(x,3.6,-gpGrid+362+x*.46,2.4,7.2,17,'#abb4b8',-.43);
  }
  // Short motion trails follow the actual barrier tangents, clear of the driving line.
  const trail=new T.PlaneGeometry();
  const streaks=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{speed:{value:0}},
    vertexShader:`varying vec2 v;varying float depth;
      void main(){
        v=uv;
        vec4 eye=modelViewMatrix*instanceMatrix*vec4(position,1.);
        depth=-eye.z;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`varying vec2 v;varying float depth;uniform float speed;
      void main(){
        float fade=1.-smoothstep(10.,36.,depth);
        float line=1.-smoothstep(.08,.5,abs(v.y-.5));
        float tail=1.-smoothstep(.0,.12+speed*.38,abs(v.x-.5));
        gl_FragColor=vec4(.56,.9,1.,line*tail*fade*speed*.8);
      }`
  });
  for(let i=0;i<n;i+=2){
    const p=row(i),q=row(i+2);
    for(const s of [-1,1]){
      if(merge(p,s)||merge(q,s))continue;
      const a=offset(p,s*9),b=offset(q,s*9);
      block((a[0]+b[0])/2,(p.y+q.y)/2+.45,(a[2]+b[2])/2,.36,1.24,
        Math.hypot(a[0]-b[0],a[2]-b[2])+.15,i%16<8?'#05aaba':'#e6f1f5',Math.atan2(a[0]-b[0],a[2]-b[2]));
      if(i%4===0)box(p,s*9,1.55,.1,2.4,.1,'#72777e');
      if(i%6===0&&Math.abs(p.bend)<.12){
        block(...offset(p,s*8.62,.88),4.8,.21,1,'#fff',-Math.atan2(p.dx,p.dz)+Math.PI/2,trail);
      }
      // Approach chevrons point into the bend, on the outside barrier.
      if(-s*row(i+6).bend>.32&&i%4===0){
        const yaw=-Math.atan2(p.dx,p.dz);
        for(const half of [-1,1]){
          const [x,y,z]=offset(p,s*8.74,.52+half*.19);
          block(x,y,z,.07,.11,.75,'#f6f6f6',yaw,cube,-half*.55);
        }
      }
    }
  }
  // Turquoise marina between the hotel and the final sector.
  const lamp=new T.BoxGeometry(),halo=new T.PlaneGeometry(),floodlights=[];
  const glow=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    uniforms:{strength:{value:0}},
    vertexShader:`varying vec2 v;
      void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float strength;
      void main(){float a=max(0.,1.-length(v)*2.);
        gl_FragColor=vec4(.62,.84,1.,strength*a*a*a);}`
  });
  const hull=new T.SphereGeometry(1,16,8);
  const water=new T.Mesh(new T.PlaneGeometry(99,144),new T.MeshStandardMaterial({
    color:'#027992',roughness:.2,metalness:.28,emissive:'#012e41'
  }));
  water.rotation.x=-Math.PI/2;water.position.set(304,.01,136-gpGrid);root.add(water);
  for(const x of [253,355])block(x,.46,136-gpGrid,2,.95,147,'#ede6d7');
  for(let i=0;i<7;i++){
    const z=77+i*19-gpGrid;
    block(274,.34,z,40,.6,2,'#b17d51');
    for(const side of [-1,1]){
      const x=side<0?276:334,b=z+7;
      block(x,1,b,14,2.6,4.4,'#ecf5fb',0,hull);
      block(x,3,b,17,1.2,6.5,'#ffffff');
      block(x,4.1,b,13,1.2,5.7,'#173f5c');
      block(x,5,b,15,.55,6.5,'#f3f6f7');
      block(x-2,6.8,b,.19,4,.19,'#c8dbe2');
      block(x-2,8.9,b,.36,.36,.36,'#fce8bc',0,lamp);
    }
  }
  // Two glazed hotel wings with an illuminated lattice canopy across the track.
  for(const x of [199,258]){
    block(x,10,90-gpGrid,29,20,59,'#203b5c');
    for(let j=0;j<7;j++){
      block(x,2+j*3,90-gpGrid,31,.56,61,'#e4e2ec');
      for(let k=0;k<8;k++)block(x-12+k*3.5,3+j*3,120-gpGrid,2,.9,.3,(j+k)%3?'#f5d8a4':'#8ac7ee',0,lamp);
    }
  }
  block(228,14,90-gpGrid,43,5,13,'#202a50');
  for(let j=0;j<23;j++){
    const a=j*Math.PI/22,x=228+51*Math.cos(a),y=8+22*Math.sin(a);
    const span=31+7*Math.cos(a*2);
    block(x,y,90-gpGrid,.55,.55,span*2,j%3?'#9273ff':'#57e6ff',0,lamp);
    for(let k=-4;k<=4;k++){
      const b=(j+1)*Math.PI/22,dx=51*(Math.cos(b)-Math.cos(a)),dy=22*(Math.sin(b)-Math.sin(a));
      if(j<22)block(x+dx/2,y+dy/2,90-gpGrid+k*span/4,.36,.36,Math.hypot(dx,dy)+.3,'#c8b8ff',Math.PI/2,lamp,Math.atan2(-dy,dx));
    }
  }
  for(const {x,z,h} of trees){
    block(x,h/2,-z,.46,h,.46,'#856849');
    for(let j=0;j<9;j++){
      const a=j*Math.PI*2/9;
      block(x+1.45*Math.sin(a),h-.2,-z+1.45*Math.cos(a),.78,.32,3.6,j%2?'#397960':'#60934c',a,cube,.36);
    }
  }
  // Outer stands at the first turn, hairpin, west chicane and marina bend.
  for(const [meters,side] of [[195,1],[1200,1],[2630,1],[3450,1],[3860,-1]]){
    for(let i=-6;i<=6;i++){
      const p=at(meters+i*7);
      for(let j=0;j<8;j++){
        box(p,side*(23+j*1.35),1+j*.65,1.42,2+j*.1,8,j%3?'#217590':'#e5edf0');
      }
      box(p,side*33,6,.48,12,.5,'#a9b4c5');
      box(p,side*27,12,16,.46,8,'#f5f5f5');
      block(...offset(p,side*19,11.8),.32,.37,8,'#56f5ff',-Math.atan2(p.dx,p.dz),lamp);
    }
  }
  // Tiered timing tower behind pit lane.
  const tower=at(100),drum=new T.CylinderGeometry(1,1,1,24);
  block(...offset(tower,43,13),6,26,6,'#d2dfed',0,drum);
  for(let i=0;i<5;i++){
    block(...offset(tower,43,19+i*3),10,2.8,10,'#214669',0,drum);
    block(...offset(tower,43,20.5+i*3),11,.42,11,i%2?'#23dfea':'#f6faff',0,drum);
  }
  box(tower,43,38,.28,13,.28,'#f6faff');
  // White tensile shade roofs along the main stand.

  for(let i=0;i<22;i++){
    const p=at(-145+i*6);
    for(let j=0;j<11;j++){
      box(p,-14-j,j*.5,1.1,1,6.5,j%4?'#148bb6':'#ded9cf');
      for(let k=0;k<4;k++){
        const a=rand(87*i+7*j+k);
        if(a<.18)continue;
        const seat=at(-147+i*6+k*1.35);
        box(seat,-14-j,j*.5+.92,.55,.85,.5,['#243553','#f3b929','#dce4e0','#df3832'][Math.floor(4*a)]);
        box(seat,-14-j,j*.5+1.5,.36,.36,.36,'#dba781');
      }
    }
    box(p,-24,5,.45,11,.45,'#333b46');
    box(p,-19,11,16,.55,6.8,'#e7eff7');
    for(const side of [-1,1]){
      const [x,y,z]=offset(p,-19,12);
      block(x,y,z+side*1.5,16,.24,3.7,'#ffffff',0,cube,side*.55);
    }
    box(p,-11,11,.35,.7,6.8,'#34e7ef');
  }
  // Start gantry, checkerboard, starting boxes, pit garages and stepped seating.
  const start=row(0);
  for(const s of [-1,1])box(start,s*8.5,3.6,.45,7.2,.55,'#242738');
  box(start,0,6.8,17.5,2,.4,'#181c2c');
  const title=gpEntrance.title.toUpperCase();
  sign({...start,z:start.z-.24},0,6.8,16.9,1.95,title);
  for(let i=-2;i<=2;i++)box(start,i*.58,5.46,.41,.4,.42,'#48ff99');
  for(let i=0;i<24;i++)for(let j=0;j<4;j++)box({...start,z:start.z+j*.5},-5.75+i*.5,.024, .5,.035,.5,(i+j)%2?'#ffffff':'#1a1a26');
  for(let i=0;i<6;i++){
    const p=at(-4-i*4.6),r=i%2?2.7:-2.7;
    box(p,r,.025,2.7,.03,.12,'#fffbe7');
    for(const side of [-1,1])box(p,r+side*1.32,.025,.08,.03,1.8,'#fffbe7');
  }
  for(let i=0;i<12;i++){
    const p=at(2+i*5);
    box(p,14,2.6,7,5.4,5.12,'#e1e3e6');
    box(p,10.46,1.7,.14,3.3,4.36,'#333644');
    box(p,10.45,4.4,.16,1.1,4.75,'#29445b');
    box(p,14,5.5,8.7,.4,5.2,'#09bcc2');
    for(let j=0;j<8;j++)box(p,-11-j,.35+j*.36,1.1,.7,5.15,['#d62438','#f1f1f1','#33353b'][Math.floor(i/2)%3]);
    box(p,-15,7.3,11,.34,5.2,'#f1eedb');box(p,-19,3.5,.22,7,.24,'#394054');
  }
  const corners=[266,519,737,963,1327,2526,2590,2870,3600,3970,4105,4240,4350,4485,4780,4990];
  for(const distance of [500,300,200,150,100,50]){
    const p=at(corners[5]-distance);
    box(p,-8.45,1.9,.14,3.8,.14,'#23344d');
    sign(p,-8.45,3.9,3.8,2.05,String(distance),distance<=100?'#ffdb68':'#f4faff','#0c1b34');
  }
  for(const [meters,name] of [[140,'100'],[190,'50'],[1150,'150'],[1200,'100'],[1250,'50'],[1375,title],
    [3340,'200'],[3440,'100'],[3490,'50'],[3830,'BẾN DU THUYỀN'],[4160,'50'],[4840,'100']]){
    const p=at(meters);box(p,-8.2,1.6,.15,3,.15,'#202538');
    sign(p,-8.2,3.2,/^\d+$/.test(name)?2.6:5.4,1.35,name,'#192134','#f5f5f3');
  }
  // Two offset rows of floodlights, batched independently of daylight.
  for(let i=0;i<n;i+=12){
    const p=row(i),s=i%24?1:-1;
    if(merge(p,s))continue;
    box(p,s*9.35,5,.19,10,.19,'#687383');
    box(p,s*8.05,10,2.8,.16,.18,'#8794a2');
    box(p,s*6.8,9.95,1.85,.3,3.65,'#30384a');
    floodlights.push({position:new T.Vector3(...offset(p,s*6.8,9.5)),distance:0});
    for(const j of [-1,0,1]){
      const [x,y,z]=offset(p,s*6.8,9.75);
      block(x+j*p.dx*1.2,y-.2,z-j*p.dz*1.2,1.72,.34,1.08,'#effaff',-Math.atan2(p.dx,p.dz),lamp,-.42);
    }
    block(...offset(p,s*6.8,9.5),9,6,1,'#ffffff',-Math.atan2(p.dx,p.dz),halo);
  }
  for(const [shape,tiles] of batches){
    const mat=shape===trail?streaks:shape===halo?glow:shape===lamp?new T.MeshBasicMaterial({toneMapped:false}):new T.MeshStandardMaterial({roughness:.85});
    for(const list of tiles.values()){
      const mesh=new T.InstancedMesh(shape,mat,list.length);
      list.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});
      mesh.receiveShadow=true;root.add(mesh);
    }
  }

  let index=0,started=null,sector=0,lap=1,last=0,best=Number(readPreference('yas5281Best'))||0;
  function format(seconds){
    if(!seconds)return '–:––.––';
    const cs=Math.floor(seconds*100);
    return Math.floor(cs/6000)+':'+((cs%6000)/100).toFixed(2).padStart(5,'0');
  }
  let contact=false,mapDirection=1;
  function locate(x,z){
    let nearest=Infinity,found;
    for(let j=-10;j<=10;j++){
      const i=(index+j+n)%n,p=row(i),q=row(i+1),dx=q.x-p.x,dz=q.z-p.z;
      const t=T.MathUtils.clamp(((x-p.x)*dx+(z-p.z)*dz)/(dx*dx+dz*dz),0,1);
      const cx=p.x+t*dx,cz=p.z+t*dz,d=(x-cx)**2+(z-cz)**2;
      if(d>nearest||d===nearest&&t!==0)continue;
      nearest=d;
      const tx=p.dx+t*(q.dx-p.dx),tz=p.dz+t*(q.dz-p.dz);
      // Resolve wall contact against the nearest point on the actual segment.
      // Its normal can differ from the interpolated heading, especially at joins.
      const distance=Math.sqrt(d);
      const side=(x-cx)*tz-(z-cz)*tx<0?-1:1;
      found={i,t,y:p.y+t*(q.y-p.y),slope:p.slope+t*(q.slope-p.slope),
        side:side*distance,nx:distance?(x-cx)/distance:0,nz:distance?(z-cz)/distance:0,
        angle:Math.atan2(tx,tz)};
    }
    return found;
  }
  function clock(now){
    const time=started===null?'0:00.00':format((now-started)/1000);
    if($('lapTime').textContent!==time)$('lapTime').textContent=time;
    const info='VÒNG '+lap+'  ·  S'+(sector+1)+'/3';
    const record='BEST '+format(best);
    const previous=last?'TRƯỚC '+format(last):'PHÂN HẠNG';
    if($('lapInfo').textContent!==info)$('lapInfo').textContent=info;
    if($('lapBest').textContent!==record)$('lapBest').textContent=record;
    if($('lapLast').textContent!==previous)$('lapLast').textContent=previous;
  }
  const cornerLabels=corners.map((m,i)=>({index:Math.round(m/step),number:i+1}));
  const gates=[gpSectors[0],gpLength-gpSectors[2]].map(m=>Math.round(m/step));
  const mapPoint=(x,z)=>[128+x*.113,84-(z-gpGrid)*.113];
  const overview=rows.map(p=>mapPoint(p.x,p.z));
  const outline=overview.filter((_,i)=>i%5===0);outline.push(overview[0]);
  let showLap=false,racingLine=null,plan=null,segmentT=0;
  function getPlan(){
    return plan??=planRacingLine(T,rows,step,offset);
  }
  const course={
    root,length,floodlights,height:0,pitch:0,
    // Signed pedal demand, never a reverse command. Preview a fraction of a
    // second along the braking curve and interpolate between track samples.
    cornerPedal(mode){
      const v=state.velocity,p=row(index);
      if(mode==='off'||v<5||p.dx*Math.sin(state.angle)+p.dz*Math.cos(state.angle)<.5)return 1;
      const {speeds}=getPlan();
      const ahead=index+segmentT+v*.12/step,i=Math.floor(ahead);
      const limit=T.MathUtils.lerp(speeds[i%n],speeds[(i+1)%n],ahead-i);
      if(limit>=trackTopSpeed-.05)return 1;
      const margin=limit-v;
      if(margin>0)return T.MathUtils.smoothstep(margin,0,6);
      return mode==='brake'?-T.MathUtils.smoothstep(-margin,0,5):0;
    },
    setRacingLine(enabled,brakingOnly=false){
      if(enabled&&!racingLine){
        racingLine=createRacingLine(T,getPlan(),step);
        root.add(racingLine);
      }
      if(racingLine){
        racingLine.visible=enabled;
        racingLine.material.uniforms.brakingOnly.value=brakingOnly;
        racingLine.material.uniforms.speed.value=Math.abs(state.velocity);
      }
    },
    illuminate(night,speed=0){
      streaks.uniforms.speed.value=speed;
      streaks.visible=speed>.01;
      glow.uniforms.strength.value=night*.7;
      glow.visible=night>.01;
      racingAsphalt.emissive.setRGB(.069*night,.083*night,.105*night);
      groupMaterial.emissive.setRGB(.025*night,.035*night,.04*night);
    },
    join(atGrid=false){
      window.gpTiming?.load();
      if(atGrid){course.reset();return}
      index=n-Math.round((gpGrid-gpGate)/step);
      const pos=locate(state.x,state.z);
      index=pos.i;segmentT=pos.t;course.height=pos.y;course.pitch=0;
      contact=false;mapDirection=1;started=null;lap=1;sector=last=0;clock(performance.now());
    },
    reset(){
      window.gpTiming?.cancel();
      index=n-Math.round(22/step);segmentT=0;
      const p=row(index);
      setCarPosition(p.x,p.z,Math.atan2(p.dx,p.dz));
      course.height=p.y;course.pitch=0;contact=false;mapDirection=1;started=null;lap=1;sector=last=0;clock(performance.now());
    },
    recover(){
      // Project onto this segment without advancing past a timing gate.
      const p=row(index),q=row(index+1);
      const at=key=>T.MathUtils.lerp(p[key],q[key],segmentT);
      setCarPosition(at('x'),at('z'),Math.atan2(at('dx'),at('dz')),true);
      course.height=at('y');course.pitch=Math.atan(at('slope'));
      contact=false;mapDirection=1;
    },
    steeringInput(turn){
      // Limit excess lock only while the driver is steering into a bend.
      // Keep corrections and reversing manual. At the inside wall also limit
      // lock when pulling away so held steering cannot pin the car to the kerb.
      const v=state.velocity;
      if(!turn||v<0)return turn;
      const p=row(index),ahead=Math.round(Math.min(24,7+v*.36)/step);
      const q=row(index+ahead),behind=row(index-4);
      const direction=Math.sign(turn);
      const side=direction*((state.x-p.x)*p.dz-(state.z-p.z)*p.dx);
      const nearWall=T.MathUtils.smoothstep(side,4.5,6.4);
      if(v<4&&!nearWall)return turn;
      const preview=row(index+Math.round(30/step));
      const bend=Math.max(direction*(behind.dz*q.dx-behind.dx*q.dz),
        direction*(p.dz*preview.dx-p.dx*preview.dz));
      if(bend<=.025)return turn;
      const sin=Math.sin(state.angle),cos=Math.cos(state.angle);
      if(p.dx*sin+p.dz*cos<.45)return turn;
      // Keep room to take an inside line instead of locking onto the road centre.
      const inside=direction*2.8*T.MathUtils.smoothstep(direction*q.bend,.04,.32);
      const dx=q.x+inside*q.dz-state.x,dz=q.z-inside*q.dx-state.z;
      const curvature=2*direction*(dx*cos-dz*sin)/Math.max(1,dx*dx+dz*dz);
      const speed=Math.max(v,.1);
      const lock=Math.max(0,speed*curvature/steeringRate(speed,1,true)+.04);
      const assist=T.MathUtils.smoothstep(bend,.025,.13)*Math.max(nearWall,T.MathUtils.smoothstep(v,4,9));
      return direction*T.MathUtils.lerp(Math.abs(turn),Math.min(Math.abs(turn),lock),assist);
    },
    move(x,z,dt=1/60){
      if(racingLine?.visible)racingLine.material.uniforms.speed.value=Math.abs(state.velocity);
      // Resolve only the outward displacement. Never snap the car or its yaw
      // to a sampled road vertex, including on the tight inside of a bend.
      const dx=x-state.x,dz=z-state.z;
      let pos=locate(x,z);
      const limit=7.32,edge=Math.abs(pos.side);
      if(edge>limit){
        const outward=dx*pos.nx+dz*pos.nz;
        const correction=Math.min(Math.max(0,outward),edge-limit);
        x-=pos.nx*correction;z-=pos.nz*correction;
        pos=locate(x,z);
        if(Math.abs(pos.side)>limit+.001){
          // A curved boundary may still intersect the tangent. Advance only
          // to the last valid point on this step rather than jumping lanes.
          let low=0,high=1;
          for(let j=0;j<9;j++){
            const t=(low+high)/2;
            if(Math.abs(locate(state.x+t*(x-state.x),state.z+t*(z-state.z)).side)<=limit)low=t;
            else high=t;
          }
          x=state.x+low*(x-state.x);z=state.z+low*(z-state.z);
          pos=locate(x,z);
        }
        const incidence=T.MathUtils.clamp(outward/Math.max(.00001,Math.hypot(dx,dz)),0,1);
        if(!contact){
          const impact=Math.abs(state.velocity)*incidence;
          if(impact>3)playImpact(impact,'solid');
          state.velocity*=1-.85*incidence;
        }
        if(outward>0){
          state.velocity*=Math.exp(-dt*(1.4+24*incidence**2));
          contact=true;
        }
      }else{
        // Contact hysteresis suppresses repeated impact sounds, not acceleration.
        if(edge<limit-.12)contact=false;
      }
      const now=performance.now();
      const forward=state.velocity>0&&Math.cos(state.angle-pos.angle)>0;
      if(forward&&index>n-12&&pos.i<12){
        if(started!==null&&sector===2){
          last=(now-started)/1000;lap++;
          if(!best||last<best){best=last;savePreference('yas5281Best',String(best))}
          if(window.gpTiming){
            started=null;sector=0;
            window.gpTiming.finish(last,()=>{
              started=performance.now();window.gpTiming.start();
            });
          }else{started=now;sector=0}
        }else{started=now;sector=0;window.gpTiming?.start()}
      }else if(index<12&&pos.i>n-12){started=null;sector=0;window.gpTiming?.cancel()}
      else if(started!==null&&forward&&sector<2){
        const gate=gates[sector];
        if(index<gate&&pos.i>=gate&&pos.i-index<12){
          sector++;window.gpTiming?.split(sector);
        }
      }
      index=pos.i;segmentT=pos.t;
      course.height=pos.y;
      course.pitch+=(Math.atan(pos.slope*Math.cos(state.angle-pos.angle))-course.pitch)*(1-Math.exp(-dt*18));
      const travel=Math.hypot(x-state.x,z-state.z)*Math.sign(state.velocity);
      state.x=x;state.z=z;
      return travel;
    },
    toggleMap(){showLap=!showLap;minimap()},
    mapData(project){
      const base=locate(state.x,state.z);
      const facing=Math.cos(state.angle-base.angle);
      if(Math.abs(facing)>.28)mapDirection=Math.sign(facing);
      const heading=base.angle+(mapDirection<0?Math.PI:0);
      const point=project(heading,2.1);
      const range=115+Math.abs(state.velocity)*1.2;
      const path=[],labels=[],behind=14;
      for(let j=-behind;j<=Math.ceil(range/step);j++){
        const k=(index+j*mapDirection+n)%n;
        const a=row(k),b=row(k+1);
        path.push(showLap?overview[k]:point(a.x+(b.x-a.x)*base.t,a.z+(b.z-a.z)*base.t,j*step));
      }
      if(showLap){
        for(let s=1;s<3;s++){
          const [x,y]=overview[gates[s-1]];
          labels.push([x-9,y-5,'S'+(s+1)]);
        }
        return {roads:[outline],active:path.slice(behind),flag:overview[0],labels,
          car:[...mapPoint(state.x,state.z),state.angle]};
      }
      for(const c of cornerLabels){
        const j=((c.index-index)*mapDirection+n)%n+behind;
        if(j<behind+8||j>=path.length-2)continue;
        const [x,y]=path[j],side=Math.sign(row(c.index).bend)*mapDirection;
        labels.push([x-side*16,y+4,c.number]);
      }
      return {roads:[path],active:path.slice(behind,behind+Math.ceil(55/step)),labels,car:[120,139,state.angle-heading]};
    },clock
  };
  return course;
}

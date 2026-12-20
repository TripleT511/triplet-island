// Yas Marina uses local metres with the finish straight along +Z.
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
const gpGrid=0,gpLength=5281,gpSectors=[1203,2349,1729];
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
  for(const p of smooth){
    p.multiplyScalar(scale);
    p.y=.14;
  }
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
    // Turn 5 opens to a 20 m hairpin. Taper the entry and exit into the straights.
    const widening=4*(1-T.MathUtils.smoothstep(Math.abs(i*step-1327),22,96));
    return {x:p.x,y:p.y,z:p.z,dx:v.x/scale,dz:v.z/scale,slope:v.y/scale,widening};
  });
  const trees=[];
  // Sparse palms along the promenade and pit precinct.
  for(const m of [180,201,222,425,450,475,1120,1150,1180,2660,2690,2720,3910,3935,3960,4610,4635,4660]){
    const p=rows[Math.round(m/step)],r=19;
    trees.push({x:p.x+p.dz*r,z:p.z-p.dx*r,h:7+rand(m)*3});
  }
  return gpLandscape={length,n,step,rows,trees};
}

// Signed metres to the right of the centreline. Each group follows the
// approach, apex and exit, with a shared transition through linked corners.
function gpLineOffsets(rows,step,modelRoad=false){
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
    if(modelRoad){
      const turn=(from,to)=>{
        const a=rows[(i+from+n)%n],b=rows[(i+to+n)%n];
        return Math.atan2(a.dz*b.dx-a.dx*b.dz,a.dx*b.dx+a.dz*b.dz);
      };
      const near=turn(-8,8),before=turn(-31,-8),after=turn(8,31);
      const inside=Math.min(3.6,3.6+rows[i].widening*.32);
      const apex=Math.max(-1,Math.min(1,near/.35));
      const entries=Math.max(-1,Math.min(1,(before+after)/.61));
      side[i]=inside*apex-2.1*(1-Math.abs(apex))*entries;
      continue;
    }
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

function planRacingLine(T,rows,step,offset,maxSpeed,modelRoad=false){
  const n=rows.length,points=[];
  const speeds=new Float32Array(n);
  const lateral=gpLineOffsets(rows,step,modelRoad);
  // Tight hairpins can make adjacent road normals cross. Smooth the path
  // in world space before constructing its own left/right edges.
  const raw=rows.map((p,i)=>new T.Vector3(...offset(p,lateral[i],modelRoad?.09:.055)));
  const weights=Array.from({length:17},(_,i)=>Math.exp(-((i-8)**2)/13));
  const sum=weights.reduce((total,w)=>total+w,0);
  for(let i=0;i<n;i++){
    const p=new T.Vector3();
    for(let k=-8;k<=8;k++)p.addScaledVector(raw[(i+k+n)%n],weights[k+8]/sum);
    if(modelRoad){
      const row=rows[i];
      // Keep the entire stripe on the asphalt even where a tight bend or
      // the separate pit road pulls the smoothed line across the edge.
      const r=(p.x-row.x)*row.dz+(p.z+row.z)*row.dx;
      const limit=Math.min(4.25,Math.max(.35,row.halfWidth-1.35));
      p.set(...offset(row,T.MathUtils.clamp(r,-limit,limit),.14));
    }else p.y=raw[i].y;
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
    let lo=0,hi=maxSpeed;
    for(let j=0;j<10;j++){
      const speed=(lo+hi)/2;
      // Use more of the available downforce in fast sweepers, retaining a steering reserve.
      if(speed*curvature>steeringRate(speed,.8,true))hi=speed;
      else lo=speed;
    }
    speeds[i]=hi;
  }
  const formula=isFormulaCar(state.vehicle);
  const reserve=drivingAids.abs ? .8 : .68;
  for(let i=2*n-1;i>=0;i--){
    const j=i%n,k=(j+1)%n;
    const distance=points[j].distanceTo(points[k]);
    // Leave grip for turning as downforce falls. Use the slower end of
    // each interval so the line never assumes high-speed braking at the apex.
    const decel=Math.min(formula?31:24,reserve*trackBrakeRate(speeds[k]));
    speeds[j]=Math.min(speeds[j],Math.sqrt(speeds[k]**2+2*decel*distance));
  }
  return {points,speeds,maxSpeed,modelRoad,car:trackCar(),vehicle:state.vehicle,abs:drivingAids.abs};
}
function createRacingLine(T,{points,speeds,maxSpeed,modelRoad},step){
  const n=points.length,positions=[],uvs=[],indices=[],limits=[];
  const repeats=Math.round(n*step/3.7);
  for(let i=0;i<=n;i++){
    const j=i%n;
    const p=points[j],before=points[(j+n-1)%n],after=points[(j+1)%n];
    const dx=after.x-before.x,dz=after.z-before.z;
    const width=(modelRoad?.55:.42)/Math.hypot(dx,dz);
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
    uniforms:{speed:{value:0},topSpeed:{value:maxSpeed},brakingOnly:{value:false},
      carDistance:{value:0},lapLength:{value:n*step},tiles:{value:repeats}},
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`attribute float targetSpeed;
      varying float limit;
      varying vec2 v;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        v=uv;limit=targetSpeed;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`uniform float speed,topSpeed;
      uniform bool brakingOnly;
      uniform float carDistance,lapLength,tiles;
      varying float limit;
      varying vec2 v;
      void main(){
        // Track distance excludes nearby parallel straights and wraps at the finish.
        float ahead=mod(v.y/tiles*lapLength-carDistance,lapLength);
        float reach=60.+.75*speed;
        float fade=smoothstep(3.,9.,ahead)*(1.-smoothstep(.68*reach,reach,ahead));
        // Blend distant gaps into the average coverage to avoid flicker at speed.
        float footprint=fwidth(v.y);
        if(fade<=0.)discard;
        float aa=clamp(footprint*.5,.006,.11);
        float band=abs(fract(v.y)-.5);
        float tile=1.-smoothstep(.235-aa,.235+aa,band);
        tile=mix(tile,.47,smoothstep(.15,.52,footprint));
        float edge=1.-smoothstep(.82,1.,abs(v.x)+.15*band);
        float caution=1.-smoothstep(topSpeed-1.5,topSpeed,limit);
        float excess=speed-limit;
        float lift=caution*smoothstep(-12.,-4.,excess);
        vec3 color=mix(vec3(.15,.94,.49),vec3(1.,.8,.13),lift);
        float brake=smoothstep(-3.,1.,excess);
        if(brakingOnly)fade*=caution*brake;
        color=mix(color,vec3(1.,.13,.16),caution*brake);
        gl_FragColor=vec4(color,fade*tile*edge*(.64+.1*lift+.12*caution*brake));
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Racing Line';
  return mesh;
}

// Model samples contain the GP centreline, elevation and asphalt half width.
let yasModelLandscape;
function getYasModelLandscape(T){
  if(yasModelLandscape)return yasModelLandscape;
  const {samples}=yasMarinaModel;
  const curve=new T.CatmullRomCurve3(samples.map(([x,y,z])=>new T.Vector3(x,y,z)),true);
  curve.arcLengthDivisions=8192;
  const length=gpLength,n=Math.ceil(length/1.5),step=length/n;
  const rows=Array.from({length:n},(_,i)=>{
    const p=curve.getPointAt(i/n),v=curve.getTangentAt(i/n);
    const direction=Math.hypot(v.x,v.z),sample=i/n*samples.length,at=Math.floor(sample);
    const halfWidth=T.MathUtils.lerp(samples[at][3],samples[(at+1)%samples.length][3],sample-at);
    const camber=T.MathUtils.lerp(samples[at][4]??0,samples[(at+1)%samples.length][4]??0,sample-at);
    return {x:p.x,y:p.y,z:p.z,dx:v.x/direction,dz:v.z/direction,slope:v.y/direction,
      widening:Math.max(5.1,halfWidth)-6,halfWidth,camber};
  });
  return yasModelLandscape={length,n,step,rows};
}

function buildProceduralCircuit(T,root,asphalt,{n,step,rows,trees}){
  const row=i=>rows[(i+n)%n];
  const at=m=>row(Math.round(m/step));
  const offset=(p,r,h=0)=>[p.x+p.dz*r,p.y+h,-p.z+p.dx*r];
  const groupMaterial=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.91});
  const vertices=[],colors=[],road=[],uv=[],roadIndices=[],paintIndices=[];
  const paintColors=new Map();
  const edge=(p,r)=>r+Math.sign(r)*p.widening;
  function strip(p,q,a,b,h,k,color){
    const pts=[offset(p,edge(p,a),h),offset(p,edge(p,b),k),offset(q,edge(q,a),h),offset(q,edge(q,b),k)];
    if(color&&!paintColors.has(color))paintColors.set(color,new T.Color(color));
    const c=paintColors.get(color);
    const base=(c?vertices.length:road.length)/3;
    (c?paintIndices:roadIndices).push(base,base+1,base+2,base+2,base+1,base+3);
    for(const point of pts){
      if(c){vertices.push(...point);colors.push(c.r,c.g,c.b)}
      else{road.push(...point);uv.push(point[0],point[2])}
    }
  }
  const racingAsphalt=asphalt.clone();
  racingAsphalt.color.set('#7f838a');
  for(let i=0;i<n;i++){
    const p=row(i),q=row(i+1);
    strip(p,q,-5.8,5.8,0,0,null);
    for(const side of [-1,1]){
      const apex=side*p.bend>.16;
      // The event notes extend the outside exit kerb at T9. This is paint
      // and kerb geometry only, with the same centreline and wall limits.
      const distance=i*step;
      const turnNineExit=side>0&&distance>=3745&&distance<3800;
      const exit=turnNineExit||(i<n-Math.ceil(31/step)&&side*row(i-9).bend<-.30&&Math.abs(p.bend)<.22);
      strip(p,q,side*5.8,side*6,0,0,'#f5f5f3');
      if(apex||exit){
        strip(p,q,side*6,side*7.08,0,.06,i%2?'#e32f44':'#fcfaf5');
        strip(p,q,side*7.08,side*7.25,.06,0,'#34373c');
      }else strip(p,q,side*6,side*7.25,0,0,'#52565c');
      strip(p,q,side*7.25,side*8.82,0,0,apex||exit?'#29b9c6':'#10939f');
      strip(p,q,side*8.82,side*9,0,0,'#e9f1f4');
      strip(p,q,side*9,side*14,0,-.16,'#c5af8a');
    }
    // Separate short stretches so the camera can cull the rest of the lap.
    if((i+1)%120===0||i===n-1){
      surface(road,racingAsphalt,'uv',uv,2,roadIndices);
      surface(vertices,groupMaterial,'color',colors,3,paintIndices);
      road.length=uv.length=vertices.length=colors.length=roadIndices.length=paintIndices.length=0;
    }
  }
  function surface(coords,mat,attribute,data,size,indices){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
    geo.setAttribute(attribute,new T.Float32BufferAttribute(data,size));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;root.add(mesh);
  }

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
  const sea=new T.Mesh(new T.PlaneGeometry(3600,2400),new T.MeshStandardMaterial({
    color:'#176478',roughness:.58,metalness:.13
  }));
  sea.rotation.x=-Math.PI/2;sea.position.y=-1.38;root.add(sea);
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
      const wall=edge(p,s*9);
      const a=offset(p,wall),b=offset(q,edge(q,s*9));
      block((a[0]+b[0])/2,(p.y+q.y)/2+.45,(a[2]+b[2])/2,.36,1.24,
        Math.hypot(a[0]-b[0],a[2]-b[2])+.15,i%16<8?'#05aaba':'#e6f1f5',Math.atan2(a[0]-b[0],a[2]-b[2]));
      if(i%4===0)box(p,wall,1.55,.1,2.4,.1,'#72777e');
      if(i*step<230||i*step>gpLength-170){
        const span=Math.hypot(a[0]-b[0],a[2]-b[2]);
        const yaw=Math.atan2(a[0]-b[0],a[2]-b[2]);
        for(const height of [1.5,2.04,2.65]){
          block((a[0]+b[0])/2,(p.y+q.y)/2+height,(a[2]+b[2])/2,.04,.04,span+.06,'#7d8994',yaw);
        }
      }
      if(i%6===0&&Math.abs(p.bend)<.12){
        block(...offset(p,edge(p,s*8.62),.88),4.8,.21,1,'#fff',-Math.atan2(p.dx,p.dz)+Math.PI/2,trail);
      }
      // Approach chevrons point into the bend, on the outside barrier.
      if(-s*row(i+6).bend>.32&&i%4===0){
        const yaw=-Math.atan2(p.dx,p.dz);
        for(const half of [-1,1]){
          const [x,y,z]=offset(p,edge(p,s*8.74),.52+half*.19);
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
  const title='YAS MARINA CIRCUIT';
  sign({...start,z:start.z-.24},0,6.8,16.9,1.95,title);
  for(let i=-2;i<=2;i++)box(start,i*.58,5.46,.41,.4,.42,'#48ff99');
  for(let i=0;i<24;i++)for(let j=0;j<4;j++)box({...start,z:start.z+j*.5},-5.75+i*.5,.024, .5,.035,.5,(i+j)%2?'#ffffff':'#1a1a26');
  for(let i=0;i<6;i++){
    const p=at(-4-i*4.6),r=i%2?2.7:-2.7;
    box(p,r,.025,2.7,.03,.12,'#fffbe7');
    for(const side of [-1,1])box(p,r+side*1.32,.025,.08,.03,1.8,'#fffbe7');
  }
  for(let i=0;i<23;i++){
    const p=at(2+i*5);
    box(p,22,2.6,7,5.4,5.12,'#e1e3e6');
    box(p,18.46,1.7,.14,3.3,4.36,'#333644');
    box(p,18.45,4.4,.16,1.1,4.75,'#29445b');
    box(p,21,5.5,9,.4,5.2,'#09bcc2');
    for(let j=0;j<8;j++)box(p,-11-j,.35+j*.36,1.1,.7,5.15,['#d62438','#f1f1f1','#33353b'][Math.floor(i/2)%3]);
    box(p,-15,7.3,11,.34,5.2,'#f1eedb');box(p,-19,3.5,.22,7,.24,'#394054');
  }
  // Pit lane runs alongside the garages. The racing surface has its own wall.
  for(let m=-14;m<177;m+=8){
    const p=at(m);
    box(p,14,.01,9.8,.1,8.03,'#596168');
    box(p,10.3,.068,.13,.015,8.03,'#fff8e8');
    if(m>=2&&m<115){
      box(p,23,4.6,8,8.4,8.05,'#253b4d');
      box(p,18.94,4.7,.18,2,7.6,'#598391');
      box(p,21.6,8.96,11,.35,8.1,'#e5e7df');
    }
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
    const lights=edge(p,s*6.8);
    box(p,edge(p,s*9.35),5,.19,10,.19,'#687383');
    box(p,edge(p,s*8.05),10,2.8,.16,.18,'#8794a2');
    box(p,lights,9.95,1.85,.3,3.65,'#30384a');
    floodlights.push({position:new T.Vector3(...offset(p,lights,9.5)),distance:0});
    for(const j of [-1,0,1]){
      const [x,y,z]=offset(p,lights,9.75);
      block(x+j*p.dx*1.2,y-.2,z-j*p.dz*1.2,1.72,.34,1.08,'#effaff',-Math.atan2(p.dx,p.dz),lamp,-.42);
    }
    block(...offset(p,lights,9.5),9,6,1,'#ffffff',-Math.atan2(p.dx,p.dz),halo);
  }
  for(const [shape,tiles] of batches){
    const mat=shape===trail?streaks:shape===halo?glow:shape===lamp?new T.MeshBasicMaterial({toneMapped:false}):new T.MeshStandardMaterial({roughness:.85});
    for(const list of tiles.values()){
      const mesh=new T.InstancedMesh(shape,mat,list.length);
      list.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});
      mesh.receiveShadow=true;root.add(mesh);
    }
  }
  function illuminate(night,speed=0,rain=0){
    streaks.uniforms.speed.value=speed;
    streaks.visible=speed>.01;
    glow.uniforms.strength.value=night*.7;
    glow.visible=night>.01;
    racingAsphalt.emissive.setRGB(.069*night,.083*night,.105*night);
    racingAsphalt.roughness=.92-.47*rain;
    groupMaterial.emissive.setRGB(.025*night,.035*night,.04*night);
  }
  return {floodlights,illuminate};
}

function mountYasModel(T,root,model,{rows,n,step}){
  root.add(model);
  const asphalt=model.getObjectByName('Object_40')?.material;
  if(asphalt){
    asphalt.color.multiplyScalar(.54);
    asphalt.roughness=Math.max(asphalt.roughness,.76);
  }
  // The model contains quays and harbour walls. Put sea under the open berth
  // and outside the shoreline instead of leaving a gap to the sky.
  const sea=new T.Mesh(new T.PlaneGeometry(5000,5000),new T.MeshStandardMaterial({color:'#187391',roughness:.45,metalness:.15}));
  sea.rotation.x=-Math.PI/2;
  sea.position.y=Math.min(-5,...rows.map(row=>row.y-2.8));
  root.add(sea);
  const start=rows[0],stripeWidth=Math.min(5.3,start.halfWidth-.3)*2;
  const stripe=new T.PlaneGeometry(stripeWidth,.62,12,2);
  stripe.rotateX(-Math.PI/2);
  const stripeColors=[];
  const p=stripe.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,start.y+.035+p.getX(i)*start.camber);
  stripe.setAttribute('position',p);
  const tiles=stripe.toNonIndexed();
  for(let j=0;j<2;j++)for(let i=0;i<12;i++){
    const tone=(i+j)%2?.06:.95;
    for(let k=0;k<6;k++)stripeColors.push(tone,tone,tone);
  }
  tiles.setAttribute('color',new T.Float32BufferAttribute(stripeColors,3));
  root.add(new T.Mesh(tiles,new T.MeshBasicMaterial({vertexColors:true})));
  stripe.dispose();
  const floodlights=[];
  for(let i=0;i<n;i+=Math.round(24/step)){
    const p=rows[i],side=i%(2*Math.round(24/step))===0?1:-1;
    floodlights.push({position:new T.Vector3(p.x+p.dz*side*10,p.y+11,-p.z+p.dx*side*10),distance:0});
  }
  return {floodlights,illuminate(){}};
}

function createCircuit(T,scene,asphalt,model=null){
  const root=new T.Group();
  root.name='Yas Marina Circuit';
  scene.add(root);
  const landscape=model?getYasModelLandscape(T):getGPLandscape(T);
  const {length,n,step,rows}=landscape;
  const row=i=>rows[(i+n)%n];
  const offset=(p,r,h=0)=>[p.x+p.dz*r,p.y+h+(p.camber??0)*r,-p.z+p.dx*r];
  // Signed curvature over a short window for the steering aid and kerbs.
  for(let i=0;i<n;i++){
    const before=row(i-5),after=row(i+5);
    row(i).bend=i>n-Math.ceil(31/step)?0:Math.atan2(before.dz*after.dx-before.dx*after.dz,before.dx*after.dx+before.dz*after.dz);
  }
  const {floodlights,illuminate}=model?mountYasModel(T,root,model,landscape):buildProceduralCircuit(T,root,asphalt,landscape);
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
      const camber=T.MathUtils.lerp(p.camber??0,q.camber??0,t);
      found={i,t,y:p.y+t*(q.y-p.y)+camber*side*distance,slope:p.slope+t*(q.slope-p.slope),camber,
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
  const gates=[gpSectors[0],gpLength-gpSectors[2]].map(m=>Math.round(m/step));
  const xs=rows.map(p=>p.x),zs=rows.map(p=>p.z);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
  const mapScale=Math.min(212/(maxX-minX),132/(maxZ-minZ));
  const mapPoint=(x,z)=>[120+(x-(minX+maxX)/2)*mapScale,90-(z-(minZ+maxZ)/2)*mapScale];
  const overview=rows.map(p=>mapPoint(p.x,p.z));
  const outline=overview.filter((_,i)=>i%5===0);outline.push(overview[0]);
  let showLap=false,racingLine=null,plan=null,displayedPlan=null,segmentT=0;
  function updateLine(){
    if(!racingLine?.visible)return;
    const uniforms=racingLine.material.uniforms;
    uniforms.speed.value=Math.abs(state.velocity);
    uniforms.carDistance.value=(index+segmentT)*step;
  }
  function getPlan(){
    const maxSpeed=trackCar().limit;
    if(!plan||plan.car!==trackCar()||plan.vehicle!==state.vehicle||plan.abs!==drivingAids.abs)
      plan=planRacingLine(T,rows,step,offset,maxSpeed,Boolean(model));
    return plan;
  }
  const course={
    root,length,floodlights,height:0,pitch:0,bank:0,
    straightZone(){
      const p=row(index),q=row(index+Math.round(55/step));
      return p.dx*q.dx+p.dz*q.dz>.998&&p.dx*Math.sin(state.angle)+p.dz*Math.cos(state.angle)>.99;
    },
    // Signed pedal demand, never a reverse command. Preview a fraction of a
    // second along the braking curve and interpolate between track samples.
    cornerPedal(mode){
      const v=state.velocity,p=row(index);
      if(mode==='off'||v<5||p.dx*Math.sin(state.angle)+p.dz*Math.cos(state.angle)<.5)return 1;
      const {speeds,maxSpeed}=getPlan();
      const previewTime=model ? .2 : .12;
      const ahead=index+segmentT+v*previewTime/step,i=Math.floor(ahead);
      const limit=T.MathUtils.lerp(speeds[i%n],speeds[(i+1)%n],ahead-i);
      if(limit>=maxSpeed-.05)return 1;
      const margin=limit-v;
      if(margin>0)return T.MathUtils.smoothstep(margin,0,3);
      const fullBrake=3;
      // Keep the original saved "brake" setting at full assistance.
      const strength=mode==='brake'?1:mode==='medium'?.65:mode==='low'?.3:0;
      return strength ? -strength*T.MathUtils.smoothstep(-margin,0,fullBrake) : 0;
    },
    setRacingLine(enabled,brakingOnly=false){
      if(enabled&&racingLine&&displayedPlan!==getPlan()){
        root.remove(racingLine);
        racingLine.geometry.dispose();
        racingLine.material.dispose();
        racingLine=null;
      }
      if(enabled&&!racingLine){
        displayedPlan=getPlan();
        racingLine=createRacingLine(T,displayedPlan,step);
        root.add(racingLine);
      }
      if(racingLine){
        racingLine.visible=enabled;
        racingLine.material.uniforms.brakingOnly.value=brakingOnly;
        updateLine();
      }
    },
    illuminate,
    join(){
      window.gpTiming?.load();
      course.reset();
    },
    reset(){
      resetHybrid();
      window.gpTiming?.cancel();
      index=n-Math.round(22/step);segmentT=0;
      const p=row(index);
      setCarPosition(p.x,p.z,Math.atan2(p.dx,p.dz));
      updateLine();
      course.height=p.y;course.pitch=Math.atan(p.slope);course.bank=Math.atan(p.camber??0);
      contact=false;mapDirection=1;started=null;lap=1;sector=last=0;clock(performance.now());
    },
    recover(){
      // Project onto this segment without advancing past a timing gate.
      const p=row(index),q=row(index+1);
      const at=key=>T.MathUtils.lerp(p[key],q[key],segmentT);
      setCarPosition(at('x'),at('z'),Math.atan2(at('dx'),at('dz')),true);
      updateLine();
      course.height=at('y');course.pitch=Math.atan(at('slope'));course.bank=Math.atan(at('camber')||0);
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
      const nearWall=T.MathUtils.smoothstep(side-p.widening,4.5,6.4);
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
      const lock=Math.max(0,speed*curvature/steeringLimit(speed,true)+.04);
      const assist=T.MathUtils.smoothstep(bend,.025,.13)*Math.max(nearWall,T.MathUtils.smoothstep(v,4,9));
      return direction*T.MathUtils.lerp(Math.abs(turn),Math.min(Math.abs(turn),lock),assist);
    },
    move(x,z,dt=1/60){
      // Resolve only the outward displacement. Never snap the car or its yaw
      // to a sampled road vertex, including on the tight inside of a bend.
      const dx=x-state.x,dz=z-state.z;
      let pos=locate(x,z);
      const limit=7.32+T.MathUtils.lerp(row(pos.i).widening,row(pos.i+1).widening,pos.t);
      const distanceFromCenter=Math.abs(pos.side);
      if(distanceFromCenter>limit){
        const outward=dx*pos.nx+dz*pos.nz;
        const correction=Math.min(Math.max(0,outward),distanceFromCenter-limit);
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
        if(distanceFromCenter<limit-.12)contact=false;
      }
      const now=performance.now();
      const forward=state.velocity>0&&Math.cos(state.angle-pos.angle)>0;
      if(forward&&index>n-12&&pos.i<12){
        if(started!==null&&sector===2){
          last=(now-started)/1000;lap++;state.recoveredKJ=0;
          const timing=window.gpTiming;
          if(timing){
            started=null;sector=0;
            timing.finish(last,(nextLapAt=performance.now())=>{
              started=nextLapAt;timing.start(started);
            },now);
            best=timing.best()/1000;
          }else{
            if(!best||last<best){best=last;savePreference('yas5281Best',String(best))}
            started=now;sector=0;
          }
        }else{started=now;sector=0;window.gpTiming?.start(now)}
      }else if(index<12&&pos.i>n-12){started=null;sector=0;window.gpTiming?.cancel()}
      else if(started!==null&&forward&&sector<2){
        const gate=gates[sector];
        if(index<gate&&pos.i>=gate&&pos.i-index<12){
          sector++;window.gpTiming?.split(sector,now);
        }
      }
      index=pos.i;segmentT=pos.t;
      updateLine();
      course.height=pos.y;
      course.pitch+=(Math.atan(pos.slope*Math.cos(state.angle-pos.angle))-course.pitch)*(1-Math.exp(-dt*18));
      course.bank+=(Math.atan(pos.camber)*Math.cos(state.angle-pos.angle)-course.bank)*(1-Math.exp(-dt*18));
      const travel=Math.hypot(x-state.x,z-state.z)*Math.sign(state.velocity);
      state.x=x;state.z=z;
      return travel;
    },
    toggleMap(){showLap=!showLap;minimap()},
    mapData(){
      if(!showLap){
        // Rotate the nearby road around the car, keeping a constant road width.
        const sin=Math.sin(state.angle),cos=Math.cos(state.angle),path=[];
        const radius=Math.ceil(210/step);
        for(let j=-radius;j<=radius;j++){
          const p=row(index+j),dx=p.x-state.x,dz=p.z-state.z;
          path.push([120+(dx*cos-dz*sin)*1.15,104-(dx*sin+dz*cos)*1.15]);
        }
        return {local:true,roads:[path],car:[120,104,0]};
      }
      const base=locate(state.x,state.z);
      const facing=Math.cos(state.angle-base.angle);
      if(Math.abs(facing)>.28)mapDirection=Math.sign(facing);
      const range=115+Math.abs(state.velocity)*1.2;
      const active=[],labels=[];
      for(let j=0;j<=Math.ceil(range/step);j++)active.push(overview[(index+j*mapDirection+n)%n]);
      for(let s=1;s<3;s++){
        const [x,y]=overview[gates[s-1]];
        labels.push([x-9,y-5,'S'+(s+1)]);
      }
      return {roads:[outline],active,flag:overview[0],labels,
        car:[...mapPoint(state.x,state.z),state.angle]};
    },clock
  };
  return course;
}

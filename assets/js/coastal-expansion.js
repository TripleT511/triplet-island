function buildCoastalExpansion(T, scene, tools){
  const {box,cyl,lump,pole,palm,bench,fence,windowFrame,lettering,shadow,mesh,geometry,solidProps,nearRoad,roadsidePosition}=tools;
  const [beach,drift,grove,mill]=landmarks;
  const cream='#fff3d8', rose='#ed8da0', roof='#b74453', timber='#945c47', teal='#387c76';

  function gable(x,y,z,w,d,h,color){
    const shape=new T.Shape();
    shape.moveTo(-d/2,0);shape.lineTo(0,h);shape.lineTo(d/2,0);shape.closePath();
    const geo=new T.ExtrudeGeometry(shape,{depth:w,bevelEnabled:false});
    geo.translate(0,0,-w/2);geo.rotateY(Math.PI/2);
    mesh(geo,color,x,y,z);
  }

  {
    const {x,z}=beach;
    const sand=cyl(x,.038,z-1,1,1,.07,'#ecd49b',28);
    sand.scale.set(10.2,1,7.2);
    shadow(x,z,9,7);
    box(x,.18,z,7.15,.31,5.48,'#e6ba91');
    box(x,1.58,z,6.65,2.65,4.86,rose);
    for(let i=0;i<9;i++){
      const y=.38+i*.27;
      for(const side of [-1,1]){
        box(x,y,z+side*2.435,6.68,.029,.034,'#ca7186');
        box(x+side*3.33,y,z,.036,.029,4.82,'#ca7186');
      }
    }
    gable(x,2.88,z,6.63,4.85,1.72,rose);
    const slope=Math.atan2(1.72,2.42);
    for(const side of [-1,1]){
      const zz=z+side*1.30;
      box(x,3.75,zz,7.32,.25,3.35,roof).rotation.x=-side*slope;
      box(x,3.74,zz,7.37,.17,.08,'#e67072').position.z+=side*1.34;
      for(let i=0;i<15;i++){
        box(x-3.44+i*.49,3.87,zz,.08,.065,3.33,i%2?'#d05256':'#d65d61').rotation.x=-side*slope;
      }
      windowFrame(x+side*2.06,1.52,z-2.475,1.15,1.10);
      for(const dx of [-.74,.74])box(x+side*2.06+dx,1.52,z-2.54,.24,1.17,.09,teal);
    }
    pole([x-3.72,4.68,z],[x+3.72,4.68,z],.115,roof);
    box(x+1.89,4.19,z+.62,.66,1.66,.68,'#c37970');
    box(x+1.89,5.03,z+.62,.78,.16,.77,cream);
    box(x,1.33,z-2.47,1.14,2.03,.10,teal);windowFrame(x,1.70,z-2.54,.61,.67);
    box(x,.20,z-2.99,5.42,.27,1.36,timber);
    for(let i=0;i<3;i++)box(x,.13-i*.033,z-3.74-i*.19,1.8,.18-i*.035,.31,cream);
    for(const side of [-1,1])pole([x+side*2.5,.36,z-3.48],[x+side*2.5,2.73,z-3.48],.07,cream);
    for(let i=0;i<10;i++)box(x-2.53+i*.56,2.69,z-3.03,.56,.10,1.34,i%2?cream:'#d96078').rotation.x=.11;
    box(x,2.54,z-3.63,2.34,.31,.055,timber);
    lettering(x,2.54,z-3.666,2.15,.27,'NHÀ HỒNG',null,cream,.77);
    for(const args of [[42.8,20.7,1.25,.2],[43.3,26.2,.94,1.3],[58.9,25.4,1.15,3.4],[59.3,19,.93,2.6]])palm(...args);
    fence(x-3.5,z+3.7,6);
    for(const xx of [x-2.55,x+2.55])bench(xx,z-4.15);
    for(const [px,pz,color] of [[43.8,17.3,'#267f8d'],[51.4,17.8,'#f37b65']]){
      const position=roadsidePosition(px,pz,1.25);
      if(!position)continue;
      const [x,z]=position;
      cyl(x,1.14,z,.049,.059,2.21,timber,8);
      cyl(x,2.30,z,.17,1.05,.44,color,10);
      cyl(x,2.54,z,.055,.12,.08,cream,8);
      box(x+.78,.14,z-.21,.65,.15,1.43,cream).rotation.y=.27;
      solidProps.push([x,z,.16]);
    }
    const board=box(x+3.94,.95,z-1.6,.41,1.88,.16,'#ed9c46');board.rotation.z=-.17;
    box(x+3.97,.96,z-1.69,.16,.55,.036,teal).rotation.z=-.17;
  }

  {
    const {x,z}=drift;
    const asphalt=cyl(x,.045,z,1,1,.085,'#535c60',36);asphalt.scale.set(10.5,1,8.4);
    const padRing=geometry('drift markings',()=>new T.RingGeometry(3.35,3.46,36));
    for(const side of [-1,1]){
      const ring=mesh(padRing,'#e7ddaa',x+side*3.72,.097,z);
      ring.rotation.x=-Math.PI/2;
      const skid=mesh(geometry('drift skid',()=>new T.RingGeometry(2.74,2.91,32,1,0,Math.PI*1.48)),
        '#41484a',x+side*3.78,.098,z);
      skid.rotation.set(-Math.PI/2,0,side*.83);
      for(let i=0;i<9;i++)box(x-6.2+i*1.55,.15,z+side*8.25,1.53,.24,.62,i%2?cream:'#d75542');
    }
    for(const dx of [-1.85,1.85])cyl(x+dx,1.1,z-9.2,.09,.11,2.19,timber,8);
    box(x,2.09,z-9.2,4.32,.65,.20,'#253e40');
    lettering(x,2.09,z-9.32,4.1,.55,'SÂN DRIFT',null,cream,.73);
  }

  {
    const {x,z}=mill;
    shadow(x,z,7,6.2);
    cyl(x,.21,z,1.98,2.20,.38,'#dbbd97',12);
    cyl(x,2.06,z,1.18,1.86,3.42,'#e6d1a2',12);
    cyl(x,4.17,z,.31,1.56,1.31,'#467d76',12);
    cyl(x,4.87,z,.09,.30,.21,'#356a64',12);
    box(x,.94,z-1.76,.88,1.5,.33,timber);
    windowFrame(x+.67,2.55,z-1.37,.42,.57);
    fence(x-4.5,z+2.6,7);bench(x+3.3,z-1.5);
  }
  const rotor=new T.Group();
  rotor.position.set(mill.x,3.62,-mill.z+1.82);
  scene.add(rotor);
  for(let i=0;i<4;i++){
    const arm=new T.Group();arm.rotation.z=i*Math.PI/2;rotor.add(arm);
    box(0,1.57,0,.14,3.2,.14,timber,arm);
    box(.27,2.17,-.04,.46,1.79,.07,cream,arm);
    for(let j=0;j<6;j++)box(.29,1.39+j*.31,-.09,.52,.045,.045,'#b67659',arm);
  }
  const hub=cyl(0,0,-.09,.28,.28,.26,'#b75e4c',10,rotor);hub.rotation.x=Math.PI/2;
  rotor.traverse(o=>{o.castShadow=false});

  // Low-resolution crowns share geometry and materials across the new groves.
  const crown=geometry('grove foliage',()=>new T.IcosahedronGeometry(1,1));
  function groveTree(x,z,size,tint){
    if(!insideShore(x,z,2)||nearRoad(x,z,1.15*size))return;
    const trunk=cyl(x,1.04*size,z,.12*size,.21*size,2.08*size,'#987155',6);
    trunk.rotation.z=.10;
    for(const [dx,y,dz,a,b,c] of [[-.5,2.08,.09,1,1.16,.99],[.48,2.34,.11,.99,1.24,1.05],[0,3,-.12,.81,1.13,.82]]){
      const crownMesh=mesh(crown,tint,x+dx*size,y*size,z+dz*size);
      crownMesh.scale.set(a*size,b*size,c*size);crownMesh.rotation.y=x+z;
    }
    solidProps.push([x,z,size*.24]);
  }
  for(const [cx,cz,n,spread,tints] of [
    [grove.x,grove.z,18,9,['#e3a183','#df9295','#edaeae','#78aa6e']],
    [-27,82,21,9,['#5f9b66','#47936e','#83b272']],
    [23,92,18,8,['#739c61','#4d956a','#afbd76']],
    [17,61,17,8,['#639d68','#4a8a66','#84af69']],
    [39,37,13,7,['#609869','#479973','#7aab71']]
  ]){
    for(let i=0;i<n;i++){
      const angle=i*2.39996,r=3+Math.sqrt(i/n)*spread;
      const x=cx+Math.cos(angle)*r,z=cz+Math.sin(angle)*r*.75;
      groveTree(x,z,.71+rand(x+z)*.53,tints[i%tints.length]);
    }
  }
  for(const [px,pz,s] of [[-37,80,1.7],[-36,96,2.8],[10,115,3.6],[43,94,2.8],[55,76,2.2],[57,39,2.4],[31,57,1.7],[-21,58,2.1]]){
    const position=roadsidePosition(px,pz,s*1.60);
    if(!position)continue;
    const [x,z]=position;
    solidProps.push([x,z,s*.81]);
    lump(x,.43,z,s,s*.68,s*.82,'#a9a99a',x);
    lump(x+s*.72,.10,z+s*.54,s*.65,s*.42,s*.52,'#c9bd9f',z);
  }
  const blossom=geometry('meadow blossoms',()=>new T.IcosahedronGeometry(1,0));
  const meadowColors=['#f6bbd9','#f6d66e','#fff0db','#b9a1dc'];
  for(const [cx,cz] of [[1.2,79.9],[5,77.7],[10.3,81],[12.8,87.5],[-1.1,83],[6.1,89.7],[44.2,25.9],[51.6,26.3]]){
    for(let i=0;i<16;i++){
      const x=cx+(rand(i+cx*45)-.5)*2.6,z=cz+(rand(i+cz*32)-.5)*1.4;
      const h=.18+rand(i+x+z)*.3;
      const stem=cyl(x,h/2+.035,z,.015,.021,h,'#4e8b61',5);stem.castShadow=false;
      const petals=mesh(blossom,meadowColors[i%meadowColors.length],x,h+.045,z);
      petals.scale.set(.13,.061,.12);petals.castShadow=false;
    }
  }
  for(const p of [[1,78],[5,76],[10,79]])bench(...p);
  return {rotor};
}

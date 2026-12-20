const interactionAreas=[
  ...stops.map((stop,index)=>({...stop,kind:'station',index,width:4.1,depth:2.65,angle:0})),
  ...contactPads.map((pad,index)=>({...pad,title:pad.name,kind:'contact',index,width:2.44,depth:2.65,angle:0})),
  ...landmarks.filter(place=>place!==gpEntrance).map((place,index)=>({title:place.title,color:place.color,x:place.pad[0],z:place.pad[1],
    kind:'landmark',index,width:4.1,depth:2.65,angle:0}))
];

function distanceToArea(x,z,area){
  const dx=x-area.x,dz=z-area.z,cos=Math.cos(area.angle),sin=Math.sin(area.angle);
  return Math.hypot(Math.max(0,Math.abs(dx*cos+dz*sin)-area.width/2),
    Math.max(0,Math.abs(dz*cos-dx*sin)-area.depth/2));
}

function drawContactIcon(g,id,x,y,size){
  g.save();g.translate(x,y);g.scale(size/64,size/64);
  g.fillStyle=g.strokeStyle='#fff';
  if(id==='website'){
    g.lineWidth=3.5;g.beginPath();
    g.arc(32,32,24,0,Math.PI*2);g.stroke();g.beginPath();
    g.ellipse(32,32,11,24,0,0,Math.PI*2);g.moveTo(10,24);g.lineTo(54,24);
    g.moveTo(10,40);g.lineTo(54,40);g.stroke();
  }else if(id==='facebook'){
    g.fill(new Path2D('M36 59V35h8l2-10H36v-6c0-3 1-5 6-5h5V5c-2 0-5-1-9-1-9 0-15 5-15 15v6h-8v10h8v24z'));
  }else{
    g.beginPath();g.arc(14,13,6,0,Math.PI*2);g.fill();g.fillRect(8.5,24,11,31);
    g.fill(new Path2D('M26 24h10v4c2-3 5-5 10-5 9 0 12 6 12 14v18H47V39c0-4-1-7-5-7s-5 3-5 7v16H26z'));
  }
  g.restore();
}

const contactIconUrls=new Map();
function contactIconUrl(id){
  if(!contactIconUrls.has(id)){
    const art=document.createElement('canvas');art.width=art.height=128;
    drawContactIcon(art.getContext('2d'),id,14,14,100);
    contactIconUrls.set(id,art.toDataURL());
  }
  return contactIconUrls.get(id);
}

function buildIslandInteractions(T,scene,renderer){
  const targets=[],plates=[],badges=[];
  const maxAnisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  function texture(art){
    const map=new T.CanvasTexture(art);map.colorSpace=T.SRGBColorSpace;map.anisotropy=maxAnisotropy;return map;
  }
  const caseOutline=new T.Shape();
  [[-.47,-.62],[.47,-.62],[.62,-.47],[.62,.47],[.47,.62],[-.47,.62],[-.62,.47],[-.62,-.47]].forEach(([x,y],i)=>{
    if(i===0)caseOutline.moveTo(x,y);else caseOutline.lineTo(x,y);
  });
  caseOutline.closePath();
  const caseDepth=.94;
  const caseGeometry=new T.ExtrudeGeometry(caseOutline,{depth:caseDepth,bevelEnabled:true,bevelThickness:.105,bevelSize:.09,bevelSegments:2});
  caseGeometry.translate(0,0,-caseDepth/2);
  const bezelGeometry=new T.ExtrudeGeometry(caseOutline,{depth:.035,bevelEnabled:true,bevelThickness:.022,bevelSize:.032,bevelSegments:2});
  bezelGeometry.scale(.75,.75,1);
  const logoGeometry=new T.PlaneGeometry(.86,.86);
  const pedestalGeometry=new T.CylinderGeometry(.79,.92,.2,8);
  const lightRing=new T.RingGeometry(.68,.74,24);
  const pedestalPaint=new T.MeshStandardMaterial({color:'#262736',roughness:.37,metalness:.58});
  const rimPaint=new T.MeshStandardMaterial({color:'#b9cee8',roughness:.28,metalness:.68});
  const sparkle=document.createElement('canvas');sparkle.width=sparkle.height=96;
  const shine=sparkle.getContext('2d'),halo=shine.createRadialGradient(48,48,0,48,48,45);
  halo.addColorStop(0,'#ffffffd9');halo.addColorStop(.24,'#f4fcff65');halo.addColorStop(1,'#e8f9ff00');
  shine.fillStyle=halo;shine.fillRect(0,0,96,96);shine.fillStyle='#fffcf3';shine.beginPath();
  for(const [x,y] of [[48,7],[55,41],[86,48],[55,55],[48,89],[41,55],[10,48],[41,41]])shine.lineTo(x,y);
  shine.closePath();shine.fill();
  const sparkleMap=texture(sparkle);

  function buildContactBadge(area){
    const stand=new T.Group();stand.position.set(area.x,0,-area.z+1.81);scene.add(stand);
    const pedestal=new T.Mesh(pedestalGeometry,pedestalPaint);
    pedestal.position.y=.15;pedestal.castShadow=true;pedestal.receiveShadow=true;stand.add(pedestal);
    const tint=new T.Color(area.color);
    const neon=new T.MeshBasicMaterial({color:tint.clone().lerp(new T.Color('#acdaff'),.47),toneMapped:false});
    const ring=new T.Mesh(lightRing,neon);ring.rotation.x=-Math.PI/2;ring.position.y=.255;stand.add(ring);
    const floating=new T.Group();floating.position.y=1.19;stand.add(floating);
    const lacquer=new T.MeshStandardMaterial({color:tint.clone().multiplyScalar(.65),roughness:.31,metalness:.32,
      emissive:tint,emissiveIntensity:.28});
    const metal=new T.MeshStandardMaterial({color:tint.clone().lerp(new T.Color('#191c2d'),.58),roughness:.25,metalness:.64,
      emissive:tint,emissiveIntensity:.11});
    const shell=new T.Mesh(caseGeometry,[lacquer,metal]);shell.userData.area=area;shell.receiveShadow=true;
    floating.add(shell);targets.push(shell);

    const art=document.createElement('canvas');art.width=art.height=256;
    const g=art.getContext('2d');drawContactIcon(g,area.id,31,31,194);
    const iconPaint=new T.MeshBasicMaterial({map:texture(art),transparent:true,toneMapped:false,depthWrite:false});
    for(const side of [-1,1]){
      const badge=new T.Group();badge.rotation.y=side<0?Math.PI:0;
      badge.position.z=side*(caseDepth/2+.104);floating.add(badge);
      const rim=new T.Mesh(bezelGeometry,[lacquer,rimPaint]);badge.add(rim);
      const icon=new T.Mesh(logoGeometry,iconPaint);icon.position.z=.061;badge.add(icon);
    }
    const glints=[[-.66,.60,.54],[.68,-.19,.54],[.41,.59,-.50]].map(([x,y,z])=>{
      const material=new T.SpriteMaterial({map:sparkleMap,color:neon.color.clone().lerp(new T.Color('#fff8da'),.66),
        transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending});
      const sprite=new T.Sprite(material);sprite.position.set(x,y,z);floating.add(sprite);return sprite;
    });
    badges.push({area,floating,glints,lacquer,metal});
  }
  for(const area of interactionAreas){
    const art=document.createElement('canvas');art.width=512;art.height=320;
    const g=art.getContext('2d'),color=area.color;
    const fill=g.createLinearGradient(0,0,440,320);fill.addColorStop(0,'#33333d');fill.addColorStop(1,'#181922');
    g.fillStyle=fill;g.fillRect(0,0,512,320);
    g.strokeStyle=color;g.lineWidth=12;g.strokeRect(7,7,498,306);
    g.strokeStyle='#ffffff20';g.lineWidth=3;g.strokeRect(24,24,464,272);
    g.fillStyle=color;
    for(const [x,y,dx,dy] of [[6,6,1,1],[506,6,-1,1],[6,314,1,-1],[506,314,-1,-1]]){
      g.save();g.translate(x,y);g.scale(dx,dy);g.beginPath();g.moveTo(0,0);g.lineTo(82,0);
      g.lineTo(0,54);g.closePath();g.fill();g.restore();
    }
    if(area.kind==='contact')drawContactIcon(g,area.id,224,51,64);
    else{
      g.save();g.translate(256,83);g.rotate(Math.PI/4);g.fillRect(-23,-23,46,46);g.restore();
      if(area.kind==='station'){
        g.fillStyle='#1e2026';g.font='bold 32px Arial';g.textAlign='center';g.textBaseline='middle';
        g.fillText(String(area.index+1),256,85);
      }
    }
    g.fillStyle='#fff8ee';g.font='bold 57px Arial';g.textAlign='center';g.textBaseline='middle';
    g.fillText(area.title.toLocaleUpperCase('vi'),256,171,446);
    const garage=area.kind==='landmark'&&landmarks[area.index]===garageSite;
    g.fillStyle=color;g.font='bold 32px Arial';g.fillText(garage?'CHỌN XE':'BẤM ĐỂ XEM',256,240);

    const plate=new T.Mesh(new T.PlaneGeometry(area.width,area.depth),
      new T.MeshBasicMaterial({map:texture(art),toneMapped:false}));
    plate.rotation.set(-Math.PI/2,0,-area.angle);
    plate.position.set(area.x,.125,-area.z);
    plate.userData.area=area;scene.add(plate);targets.push(plate);plates.push(plate);
    if(area.kind==='contact')buildContactBadge(area);
  }
  function update(hovered,nearby,time,calm){
    for(const plate of plates){
      const area=plate.userData.area;
      plate.material.color.setScalar(area===hovered?1.25:area===nearby?1.04:.86);
    }
    for(const {area,floating,glints,lacquer,metal} of badges){
      const active=area===hovered||area===nearby,phase=time*1.7+area.index*1.9;
      floating.position.y=1.19+(calm?0:.10*Math.sin(phase));
      floating.rotation.set(-.11,.30+area.index*.19+(calm?0:.25*Math.sin(phase*.64)),.085);
      lacquer.emissiveIntensity=active?.56:.28;metal.emissiveIntensity=active?.28:.11;
      glints.forEach((glint,i)=>{
        const pulse=calm?(i===0?.46:0):Math.max(0,Math.cos(phase*1.11+i*2.22))**5;
        glint.visible=pulse>.05;
        glint.material.opacity=pulse*(active?1:.72);
        glint.scale.setScalar((.12+pulse*.30)*(active?1.16:1));
      });
    }
  }
  return {targets,update};
}

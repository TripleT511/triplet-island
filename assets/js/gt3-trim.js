// The GT3 source is in metres, with the nose facing positive Z.
function buildIslandGT3(model,environment){
  const T=window.THREE;
  const plateText='62A - 999.99';
  const raceRed='#c0131d', decalWhite='#f6f8fb';
  const wheelOutset=.047,wheelLift=.048;
  const shine=new Set(),panels=[],wheelMotion=new Map(),brakeParts=[];
  let calipers;
  const modelScale=.93;
  const rearLights={brake:{value:0},running:{value:1},front:{value:0}};
  const paint=new T.MeshPhysicalMaterial({color:raceRed,metalness:.20,roughness:.38,specularIntensity:.62,clearcoat:.36,clearcoatRoughness:.31,envMap:environment,envMapIntensity:.40});
  const carbon=new T.MeshStandardMaterial({color:'#161a20',metalness:.12,roughness:.57,envMap:environment,envMapIntensity:.48});
  const aeroTrim=carbon.clone();aeroTrim.color.set('#222227');aeroTrim.side=T.DoubleSide;
  const archPaint=paint.clone();archPaint.side=T.DoubleSide;
  for(const material of [carbon,aeroTrim,archPaint])shine.add(material);
  const paintPanels=createRacingLivery(T,panelTexture);
  function paintWingFrame(mesh){
    const {position}=mesh.geometry.attributes,index=mesh.geometry.index;
    const points=Array.from({length:position.count},(_,i)=>
      new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld));
    const colors=new Float32Array(position.count*3).fill(1);

    if(points.some(p=>p.z < -1.54 && p.y > .995)){
      // The airfoil is a separate component inside the shared paint mesh.
      // Weld matching positions so splits for normals do not break that component apart.
      const parents=Int32Array.from({length:position.count},(_,i)=>i);
      const welded=new Map();
      function root(i){
        while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i]}
        return i;
      }
      function join(a,b){parents[root(b)]=root(a)}
      for(const [i,p] of points.entries()){
        const key=p.toArray().map(value=>Math.round(value*15000)).join(',');
        if(welded.has(key))join(welded.get(key),i);
        else welded.set(key,i);
      }
      const count=index?.count??position.count;
      for(let i=0;i<count;i+=3){
        const a=index?index.getX(i):i;
        join(a,index?index.getX(i+1):i+1);
        join(a,index?index.getX(i+2):i+2);
      }
      const bounds=new Map();
      for(const [i,p] of points.entries()){
        const part=root(i);
        if(!bounds.has(part))bounds.set(part,new T.Box3());
        bounds.get(part).expandByPoint(p);
      }
      const airfoils=new Set();
      for(const [part,{min,max}] of bounds){
        if(min.y>1.02 && max.y<1.14 && max.z<-1.77 && min.x<-.4 && max.x>.4)airfoils.add(part);
      }
      for(const [i,p] of points.entries()){
        if(p.z < -1.54 && p.y > .995 && !airfoils.has(root(i)))colors.fill(.014,i*3,i*3+3);
      }
    }
    mesh.geometry.setAttribute('color',new T.BufferAttribute(colors,3));
  }

  const tirePrint=panelTexture(512,512,(g,w,h)=>{
    const label='LIGHTYEAR';
    g.fillStyle='#fff0da';g.font='italic 900 36px Arial';
    g.textAlign='center';g.textBaseline='middle';
    g.translate(w/2,h/2);
    for(const offset of [0,Math.PI]){
      for(let i=0;i<label.length;i++){
        g.save();g.rotate(offset+(i-(label.length-1)/2)*.130);
        g.fillText(label[i],0,-226);g.restore();
      }
    }
  });
  model.updateMatrixWorld(true);
  model.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=true;o.receiveShadow=true;
    let m=o.material;
    const isWheel=m.name.includes('Wheel1A');
    if(m.name.endsWith('Paint_Material')){
      paintWingFrame(o);
      const shell=paint.clone();shell.vertexColors=true;shine.add(shell);
      o.material=shell;panels.push(o);paintPanels(o);return;
    }
    if(m.name.endsWith('LightA_Material')){
      // LightA includes both ends of the car. Restrict emission to the front optics.
      const pos=o.geometry.attributes.position,coords=new Float32Array(pos.count*3);
      const point=new T.Vector3();
      for(let i=0;i<pos.count;i++)point.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).toArray(coords,i*3);
      o.geometry.setAttribute('lensPosition',new T.BufferAttribute(coords,3));
      m.onBeforeCompile=shader=>{
        shader.uniforms.headlampPower=rearLights.front;
        shader.vertexShader='attribute vec3 lensPosition; varying vec3 vLens;\n'+
          shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLens=lensPosition;');
        shader.fragmentShader='uniform float headlampPower; varying vec3 vLens;\n'+
          shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
            vec2 lens=vec2(abs(vLens.x)-.70,(vLens.y-.657)*1.18);
            float beam=1.0-smoothstep(.038,.088,length(lens));
            float led=1.0-smoothstep(.011,.024,length(abs(lens)-vec2(.070,.066)));
            float face=smoothstep(1.45,1.58,vLens.z)*(1.0-smoothstep(.125,.155,length(lens)));
            totalEmissiveRadiance+=vec3(.78,.90,1.)*headlampPower*face*(.32+beam*3.2+led*5.0);`);
      };
      m.customProgramCacheKey=()=>'gt3-front-optics';
    }
    if(m.name==='RED_GLASS'){
      // The source has one mesh for the light bar, center brake light and lower reflectors.
      const positions=o.geometry.attributes.position,heights=new Float32Array(positions.count);
      const point=new T.Vector3();
      for(let i=0;i<positions.count;i++)heights[i]=point.fromBufferAttribute(positions,i).applyMatrix4(o.matrixWorld).y;
      o.geometry.setAttribute('lampHeight',new T.BufferAttribute(heights,1));
      m.color.set('#561320');m.emissive.set('#ff0927');m.emissiveIntensity=1;
      m.transmission=0;m.opacity=1;m.transparent=false;m.depthWrite=true;
      m.roughness=.24;m.specularIntensity=.42;m.clearcoat=.38;m.clearcoatRoughness=.22;
      m.onBeforeCompile=shader=>{
        shader.uniforms.brakeLight=rearLights.brake;
        shader.uniforms.runningLight=rearLights.running;
        shader.vertexShader='attribute float lampHeight; varying float vLampHeight;\n'+
          shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLampHeight=lampHeight;');
        shader.fragmentShader='uniform float brakeLight,runningLight; varying float vLampHeight;\n'+
          shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
            float rearLens=smoothstep(.66,.70,vLampHeight)*(1.0-smoothstep(.83,.86,vLampHeight));
            float ledLine=1.0-smoothstep(.012,.036,abs(vLampHeight-.756));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.32,.012,.025),rearLens*(.19+ledLine*.76));`)
          .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
            float center=smoothstep(.885,.911,vLampHeight);
            totalEmissiveRadiance*=rearLens*(runningLight*(.48+1.12*ledLine)+1.95*brakeLight)+center*brakeLight*3.1;`);
      };
      m.customProgramCacheKey=()=>'gt3-red-led-bar';
      o.receiveShadow=false;
    }
    if(m.name.includes('Calliper')){
      m.color.set('#efae30');m.map=null;m.roughness=.34;m.metalness=.20;
      calipers=o;
      const positions=o.geometry.attributes.position,aligned=new Float32Array(positions.count*3);
      const point=new T.Vector3(),toLocal=o.matrixWorld.clone().invert();
      for(let i=0;i<positions.count;i++){
        point.fromBufferAttribute(positions,i).applyMatrix4(o.matrixWorld);
        point.x+=Math.sign(point.x)*wheelOutset;point.y+=wheelLift;
        point.applyMatrix4(toLocal).toArray(aligned,i*3);
      }
      o.geometry.setAttribute('position',new T.BufferAttribute(aligned,3));
      o.geometry.computeBoundingBox();o.geometry.computeBoundingSphere();
    }
    if(isWheel && m.map && !m.userData.monochrome){
      const original=m.map, image=original.image;
      const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
      const context=canvas.getContext('2d');context.filter='grayscale(1)';context.drawImage(image,0,0);
      const texture=original.clone();texture.source=new T.Source(canvas);texture.needsUpdate=true;
      m.map=texture;m.userData.monochrome=true;
    }
    if(isWheel){
      // Each outer side gets readable lettering, painted onto the wheel that rolls with the tire.
      const facing=Math.sign(o.matrixWorld.elements[12]);
      const motion={value:0};
      wheelMotion.set(o,motion);
      m=m.clone();o.material=m;
      m.onBeforeCompile=shader=>{
        shader.uniforms.tirePrint={value:tirePrint};
        shader.uniforms.tireFacing={value:facing};
        shader.uniforms.wheelMotion=motion;
        shader.vertexShader='varying vec3 wheelLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n wheelLocal=position;');
        shader.fragmentShader='uniform sampler2D tirePrint; uniform float tireFacing,wheelMotion; varying vec3 wheelLocal;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          float radius=length(wheelLocal.yz);
          float outerFace=smoothstep(.14,.23,wheelLocal.x*tireFacing);
          float metal=(1.0-smoothstep(.785,.807,radius))*outerFace;
          vec3 rimColor=vec3(.43,.024,.034)+mix(diffuseColor.rgb,vec3(.25),wheelMotion)*.16;
          float hub=(1.0-smoothstep(.075,.103,radius))*metal;
          diffuseColor.rgb=mix(diffuseColor.rgb,rimColor,metal);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.32,.34),hub);
          vec2 sidewallUV=vec2(-wheelLocal.z*tireFacing,wheelLocal.y)*.5+.5;
          vec4 print=texture2D(tirePrint,sidewallUV);
          float sidewall=outerFace*smoothstep(.805,.835,radius);
          // Approximate the angular average of both labels as they spin past the viewer.
          float blurredInk=.29*smoothstep(.828,.866,radius)*(1.0-smoothstep(.899,.942,radius));
          vec3 lettering=mix(diffuseColor.rgb,print.rgb,print.a*sidewall);
          vec3 blurredLettering=mix(diffuseColor.rgb,vec3(1.0,.871,.701),blurredInk*sidewall);
          diffuseColor.rgb=mix(lettering,blurredLettering,wheelMotion);`)
          .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
            roughnessFactor=mix(roughnessFactor,max(roughnessFactor,.62),wheelMotion*metal);`);
      };
      m.customProgramCacheKey=()=>'racing-red-rim-and-tire';
    }
    shine.add(m);m.envMap=environment;m.envMapIntensity=.82;
    if(m.name.includes('Window_Material')){
      // The source uses this material for both cabin glass and the clear headlamp covers.
      m.transmission=0;m.transparent=true;m.opacity=.28;m.depthWrite=false;
      m.color.set('#50575c');m.roughness=.13;m.metalness=0;m.envMapIntensity=.44;
    }
  });
  const kit=new T.Group();model.add(kit);
  function part(geo,mat,x,y,z){
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;kit.add(m);return m;
  }
  function panelTexture(w,h,paint){
    const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);
    const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;return texture;
  }
  function decalText(text,size=80,color=decalWhite){
    const map=panelTexture(512,128,(g,w,h)=>{
      g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';
      g.font='italic 900 '+size+'px Arial';g.fillText(text,w/2,h*.53,w*.95);
    });
    return new T.MeshStandardMaterial({map,transparent:true,alphaTest:.18,side:T.DoubleSide,roughness:.55});
  }
  const plate=panelTexture(1024,256,(g,w,h)=>{
    g.fillStyle='#fbf9ed';g.fillRect(0,0,w,h);g.strokeStyle='#2d3133';g.lineWidth=10;g.strokeRect(10,10,w-20,h-20);
    g.fillStyle='#1a2021';g.textAlign='center';g.textBaseline='middle';g.font='bold 131px Arial';g.fillText(plateText,w/2,h*.535,w*.90);
    for(const x of [38,w-38]){g.fillStyle='#797d76';g.beginPath();g.arc(x,h/2,7,0,Math.PI*2);g.fill()}
  });
  const plateMat=new T.MeshStandardMaterial({map:plate,roughness:.58,metalness:.08});
  part(new T.BoxGeometry(.695,.183,.048),carbon,0,.50,-2.303);
  const rearPlate=part(new T.PlaneGeometry(.676,.169),plateMat,0,.50,-2.330);
  rearPlate.name='Rear plate '+plateText;rearPlate.rotation.y=Math.PI;
  const ray=new T.Raycaster(),direction=new T.Vector3(),origin=new T.Vector3();
  const caliperMark=decalText('brembo',92,'#351a17');
  for(const side of [-1,1]){
    for(const [x,y,z,w] of [[.877,.301,1.053,.106],[.832,.307,-1.105,.094]]){
      const mark=part(new T.PlaneGeometry(w,.028),caliperMark,side*(x+wheelOutset),y+wheelLift,z);
      mark.name='Brembo caliper decal';mark.rotation.y=side*Math.PI/2;
      brakeParts.push(mark);
      mark.castShadow=false;
    }
  }
  function skinX(side,y,z,fallback){
    origin.set(1.7*side,y,z);direction.set(-side,0,0);ray.set(origin,direction);
    const hit=ray.intersectObjects(panels,false).find(intersection=>intersection.point.x*side>.72);
    return hit?hit.point.x*side:fallback;
  }
  // Horizontal aero profiles have beveled edges to catch highlights when viewed from above.
  function aeroBlade(outline,height,thickness,material=carbon,bevel=.007){
    const shape=new T.Shape();
    const last=outline[outline.length-1],first=outline[0];
    shape.moveTo((last[0]+first[0])/2,-(last[1]+first[1])/2);
    outline.forEach(([x,z],i)=>{
      const next=outline[(i+1)%outline.length];
      shape.quadraticCurveTo(x,-z,(x+next[0])/2,-(z+next[1])/2);
    });
    const geometry=new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel*.7,bevelSegments:2});
    geometry.rotateX(-Math.PI/2);
    return part(geometry,material,0,height,0);
  }
  const nose=[[0,2.34],[.43,2.31],[.70,2.22],[.88,2.08],[.99,1.89],[1.01,1.59],
    [.88,1.69],[.78,1.94],[.55,2.08],[0,2.15]];
  aeroBlade([...nose,...nose.slice(1,-1).reverse().map(([x,z])=>[-x,z])],.118,.032);
  const lip=[[0,2.328],[.42,2.297],[.69,2.205],[.86,2.078],[.95,1.92],[.85,2.046],
    [.68,2.171],[.42,2.261],[0,2.291]];
  aeroBlade([...lip,...lip.slice(1,-1).reverse().map(([x,z])=>[-x,z])],.153,.006,aeroTrim,.002);
  const splitterMark=decalText('DO NOT STEP',72);
  for(const side of [-1,1]){
    const sticker=part(new T.PlaneGeometry(.29,.059),splitterMark,side*.47,.156,2.257);
    sticker.rotation.x=-Math.PI/2;sticker.name='Splitter decal';sticker.castShadow=false;
    const sill=[[.81,-1.02],[.999,-.93],[1.005,-.66],[.959,.54],[.986,.88],[.82,.99]];
    aeroBlade(sill.map(([x,z])=>[side*x,z]),.122,.038);
    const sillEdge=[[.939,-.959],[.980,-.899],[.984,-.62],[.947,.47],[.958,.757],
      [.929,.64],[.918,.421],[.944,-.62],[.947,-.886]];
    aeroBlade(sillEdge.map(([x,z])=>[side*x,z]),.162,.005,aeroTrim,.002);
    // Four narrow vent slots follow the crown of each front fender.
    for(let slot=0;slot<4;slot++){
      const verts=[],indices=[];
      for(let i=0;i<=8;i++)for(const edge of [0,1]){
        const u=i/8,x=side*(.707+u*.164),z=1.04+.071*slot+u*.085+edge*(.007+.025*Math.sin(Math.PI*u));
        ray.set(origin.set(x,2,z),direction.set(0,-1,0));
        const hit=ray.intersectObjects(panels,false)[0];
        verts.push(x,(hit?.point.y??.82)+.005,z);
        if(edge===1 && i){const k=i*2;indices.push(k-2,k-1,k+1,k-2,k+1,k)}
      }
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(indices);geo.computeVertexNormals();
      carbon.side=T.DoubleSide;part(geo,carbon,0,0,0).castShadow=false;
    }
    for(const axle of [-1.255,1.196]){
      const front=axle>0,r=front?.371:.392,cy=front?.346:.365,steps=48;
      const rows=[[1,0],[.76,.35],[.49,.86],[.33,1],[.16,1],[0,.88]];
      const vertices=[],bodyIndices=[],accentIndices=[];
      const samples=Array.from({length:steps+1},(_,i)=>{
        const t=i/steps,a=(-12+204*t)*Math.PI/180;
        const sin=Math.sin(a),cos=Math.cos(a),taper=Math.sin(Math.PI*t)**.6;
        const width=.036+.066*taper,outer=r+width;
        return {sin,cos,taper,width,x:skinX(side,cy+sin*outer,axle+cos*outer,front?.89:.93)};
      });
      samples.forEach(({sin,cos,taper,width,x},i)=>{
        const anchor=((samples[i-1]?.x??x)+4*x+(samples[i+1]?.x??x))/6;
        const swelling=(Math.max(anchor+.054,front?1.012:1.037)-anchor)*(.30+.70*taper);
        rows.forEach(([inset,lip],j)=>{
          const radius=r+width*inset;
          vertices.push(side*(anchor+(lip?swelling*lip:-.003)),cy+sin*radius,axle+cos*radius);
          if(!i||!j)return;
          const a=(i-1)*rows.length+j-1,b=a+rows.length;
          const indices=j===4&&i>6&&i<steps-5?accentIndices:bodyIndices;
          if(side>0)indices.push(a,a+1,b+1,a,b+1,b);
          else indices.push(a,b+1,a+1,a,b,b+1);
        });
      });
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      geometry.setIndex([...bodyIndices,...accentIndices]);geometry.computeVertexNormals();
      geometry.addGroup(0,bodyIndices.length,0);geometry.addGroup(bodyIndices.length,accentIndices.length,1);
      const arch=part(geometry,[archPaint,aeroTrim],0,0,0);
      arch.name='Smooth painted wheel arch';
      arch.updateWorldMatrix(true,false);
      paintPanels(arch,archPaint);
    }
    const rearEdge=[[.39,-2.245],[.56,-2.246],[.72,-2.204],[.84,-2.07],[.764,-2.128],
      [.682,-2.165],[.548,-2.21],[.414,-2.216]];
    aeroBlade(rearEdge.map(([x,z])=>[side*x,z]),.143,.024,aeroTrim,.003).name='Rear diffuser trim';
  }
  // Vertical diffuser strakes taper toward the underside of the rear bumper.
  for(const x of [-.71,-.50,.50,.71]){
    const profile=new T.Shape([new T.Vector2(-2.25,.13),new T.Vector2(-2.25,.29),
      new T.Vector2(-1.91,.22),new T.Vector2(-1.88,.165)]);
    const fin=new T.ExtrudeGeometry(profile,{depth:.019,bevelEnabled:false});
    fin.rotateY(-Math.PI/2);part(fin,carbon,x,0,0);
  }
  // Four rolled outlets share the center opening and have recessed, dark bores.
  const exhaustMetal=new T.MeshStandardMaterial({color:'#c8cdd1',metalness:.78,roughness:.28,envMap:environment,envMapIntensity:1.05});
  const exhaustBore=new T.MeshStandardMaterial({color:'#15171b',metalness:.30,roughness:.74,side:T.DoubleSide});
  shine.add(exhaustMetal);
  part(new T.BoxGeometry(.57,.157,.075),carbon,0,.226,-2.241);
  const tip=new T.LatheGeometry([
    [.060,-.105],[.065,-.100],[.069,-.012],[.068,-.004],[.064,0],[.056,0],[.052,-.009],[.052,-.026]
  ].map(([r,y])=>new T.Vector2(r,y)),32);
  const bore=new T.CylinderGeometry(.052,.052,.092,24,1,true);
  const backing=new T.CircleGeometry(.053,24);
  for(const x of [-.222,-.074,.074,.222]){
    const endZ=-2.322+(Math.abs(x)>.1?.011:0);
    const outlet=part(tip,exhaustMetal,x,.226,endZ);
    outlet.rotation.x=-Math.PI/2;outlet.name='Brushed steel exhaust outlet';
    const inner=part(bore,exhaustBore,x,.226,endZ+.072);
    inner.rotation.x=-Math.PI/2;
    part(backing,exhaustBore,x,.226,endZ+.111).rotation.y=Math.PI;
  }
  const rig=mountGT3Wheels(T,model,calipers,brakeParts,wheelMotion,modelScale,wheelOutset,wheelLift);
  return {...rig,model,materials:shine,rearLights};
}

function mountGT3Wheels(T,model,calipers,brakeParts,wheelMotion,modelScale,wheelOutset,wheelLift){
  const holder=new T.Group(),body=new T.Group(),wheels=[];
  // The GLB combines all four calipers. Split their triangles by corner so
  // they follow steering, but never rotate with the discs.
  if(calipers){
    const {index,attributes}=calipers.geometry,point=new T.Vector3();
    const corners=Array.from({length:4},()=>[]);
    for(let i=0;i<index.count;i+=3){
      point.fromBufferAttribute(attributes.position,index.getX(i)).applyMatrix4(calipers.matrixWorld);
      corners[(point.x>0?1:0)+(point.z>0?2:0)].push(index.getX(i),index.getX(i+1),index.getX(i+2));
    }
    for(const indices of corners){
      if(!indices.length)continue;
      const part=calipers.clone();
      part.geometry=calipers.geometry.clone();
      part.geometry.setIndex(indices);
      calipers.parent.add(part);
      brakeParts.push(part);
    }
    calipers.removeFromParent();
  }
  model.updateMatrixWorld(true);
  for(const name of ['wheel_rp','wheel_lp','wheel_rn','wheel_ln']){
    const wheel=model.getObjectByName(name);if(!wheel)continue;
    const b=new T.Box3().setFromObject(wheel),center=b.getCenter(new T.Vector3());
    const side=Math.sign(center.x),front=center.z>0;
    const steering=new T.Group(),axle=new T.Group(),pivot=new T.Group();
    const radius=(b.max.y-b.min.y)*.5*modelScale;
    steering.position.copy(center);
    holder.add(steering);steering.add(axle);axle.add(pivot);
    // Camber is already baked into the GT3 vertices. Preserve the resting
    // pose while spinning around the actual hub normal instead of world X.
    axle.rotation.z=side*T.MathUtils.degToRad(front?1:2);
    pivot.attach(wheel);
    steering.position.x+=side*wheelOutset;
    steering.position.y+=wheelLift;
    wheels.push({steering,pivot,front,side,radius,motion:wheelMotion.get(wheel)});
  }
  for(const part of brakeParts){
    const point=new T.Vector3();
    if(part.geometry.index)point.fromBufferAttribute(part.geometry.attributes.position,part.geometry.index.getX(0));
    point.applyMatrix4(part.matrixWorld);
    const corner=wheels.find(w=>w.side===Math.sign(point.x)&&w.front===(point.z>0));
    corner?.steering.attach(part);
  }
  for(const w of wheels)w.steering.position.y-=wheelLift;
  // Roll and dive around a low chassis pivot, leaving tire contact on the road.
  body.position.y=.32;
  model.position.y-=wheelLift+body.position.y;
  body.add(model);holder.add(body);
  holder.rotation.y=Math.PI;holder.scale.setScalar(modelScale);
  return {holder,body,wheels,turn:0,speedEffect:0,lastVelocity:0};
}

function animateGT3(rig,dt,travel,driver,onTrack,active,reduced,impact){
  const {body,holder,wheels}=rig;
  const velocity=active?driver.velocity:0,speed=Math.abs(velocity);
  const steer=active?driver.steer:0,rate=active?(driver.yawRate??steeringRate(velocity,steer,onTrack)):0;
  const acceleration=dt>0?(velocity-rig.lastVelocity)/dt:0;
  rig.lastVelocity=velocity;
  const smooth=(from,to,hz)=>from+(to-from)*(1-Math.exp(-hz*dt));
  const effects=active&&!reduced;
  const load=Math.tanh(rate*velocity/23);
  rig.turn=effects?smooth(rig.turn,load,9):0;
  rig.speedEffect=effects?smooth(rig.speedEffect,Math.min(1,speed/(onTrack?trackTopSpeed:topSpeed)),5):0;
  const dive=.021*Math.tanh(-acceleration/16);
  body.rotation.x=effects?smooth(body.rotation.x,dive+impact,10):0;
  body.rotation.z=-rig.turn*.021;
  // A small slip angle lets the nose lead the direction of travel on fast bends.
  holder.rotation.y=Math.PI-rig.turn*rig.speedEffect*.045;
  const curvature=velocity?rate/velocity:0;
  for(const {steering,pivot,radius,motion,front,side} of wheels){
    // Inside and outside wheels follow concentric arcs. Fade to full steering
    // lock at walking pace, where the game's assisted yaw is strongest.
    const lane=1+side*.76*curvature;
    const lock=frontWheelAngle(steer,speed);
    steering.rotation.y=front?-lock*(1-side*steer*.10):0;
    const rolling=1+(Math.max(.65,Math.min(1.35,lane))-1)*Math.min(1,speed/6);
    const step=travel*rolling/radius;
    pivot.rotation.x=(pivot.rotation.x+step)%(2*Math.PI);
    const blur=Math.min(1,Math.max(0,(speed-2)/10));
    motion.value=active?smooth(motion.value,blur,18):0;
  }
}


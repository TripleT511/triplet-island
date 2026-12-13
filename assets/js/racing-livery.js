function racingNumberGradient(g,top,bottom,compact=false){
  const color=g.createLinearGradient(0,top,0,bottom);
  color.addColorStop(0,'#ffef12');color.addColorStop(.27,'#ffc613');
  color.addColorStop(.56,compact?'#ffab10':'#ff6c06');
  color.addColorStop(.81,compact?'#ff8f15':'#eb2819');color.addColorStop(1,compact?'#f36d13':'#c51310');
  return color;
}

// The wrap uses model-space projections so the artwork follows the curved body panels.
function createRacingLivery(T,texture){
  const rustLetters=[
    [0,'M 4 70 L 16 0 H 53 Q 77 0 74 22 Q 71 40 50 44 L 70 70 H 47 L 29 46 H 25 L 21 70 Z M 31 14 L 28 33 H 47 Q 57 33 59 23 Q 61 14 50 14 Z'],
    [71,'M 13 21 H 30 L 24 51 Q 22 59 30 59 Q 41 59 43 46 L 48 21 H 65 L 56 70 H 39 L 40 64 Q 31 73 19 71 Q 5 69 7 54 Z'],
    [133,'M 13 54 Q 23 62 36 59 Q 40 58 40 55 Q 40 52 33 51 L 25 50 Q 8 46 11 34 Q 13 20 34 20 Q 49 20 58 26 L 50 37 Q 39 30 29 33 Q 26 34 26 36 Q 26 39 32 40 L 40 41 Q 56 44 54 56 Q 52 71 31 71 Q 13 71 5 64 Z'],
    [184,'M 13 21 L 16 7 H 34 L 31 21 H 48 L 45 34 H 28 L 25 51 Q 23 58 30 58 Q 36 58 41 55 L 42 68 Q 33 72 21 71 Q 6 70 8 54 L 12 34 H 4 L 6 21 Z'],
    [230,'M 3 34 H 30 L 27 47 H 0 Z'],
    [263,'M 65 48 H 22 Q 22 59 36 59 Q 45 59 53 54 L 59 64 Q 49 71 34 71 Q 6 71 6 50 Q 6 36 17 27 Q 27 20 42 20 Q 69 20 65 48 Z M 24 39 H 50 Q 51 31 41 31 Q 30 31 24 39 Z'],
    [326,'M 13 21 H 60 L 58 32 L 26 57 H 54 L 52 70 H 3 L 5 59 L 38 34 H 11 Z'],
    [382,'M 65 48 H 22 Q 22 59 36 59 Q 45 59 53 54 L 59 64 Q 49 71 34 71 Q 6 71 6 50 Q 6 36 17 27 Q 27 20 42 20 Q 69 20 65 48 Z M 24 39 H 50 Q 51 31 41 31 Q 30 31 24 39 Z'],
  ];
  const rustWordmark=new Path2D();
  for(const [x,outline] of rustLetters){
    rustWordmark.addPath(new Path2D(outline),new DOMMatrix().translate(x,0));
  }

  function rustEze(g,x,y,scale){
    g.save();g.translate(x,y);g.scale(scale,scale);
    const maroon=g.createLinearGradient(0,-155,0,155);
    maroon.addColorStop(0,'#a52920');maroon.addColorStop(1,'#601117');
    g.beginPath();g.arc(0,0,145,0,Math.PI*2);
    g.fillStyle=maroon;g.fill();g.strokeStyle='#431012';g.lineWidth=12;g.stroke();
    for(const [radius,width,color] of [[144,7,'#f4b72d'],[132,2.5,'#fbd46a']]){
      g.beginPath();g.arc(0,0,radius,0,Math.PI*2);
      g.lineWidth=width;g.strokeStyle=color;g.stroke();
    }
    g.fillStyle='#ffdb76';g.textAlign='center';g.textBaseline='middle';
    g.font='italic bold 27px Georgia';g.fillText('Medicated',0,-92);
    g.font='bold 15px Arial';
    const tagline='REAR END FORMULA';
    for(let i=0;i<tagline.length;i++){
      const angle=(i-(tagline.length-1)/2)*.081;
      g.save();g.rotate(-angle);g.translate(0,113);g.rotate(angle*.28);
      g.fillText(tagline[i],0,0);g.restore();
    }
    g.rotate(-.255);
    const ribbon=new Path2D('M -203 22 L 206 6 L 181 49 L -219 61 Z');
    g.fillStyle='#f2a724';g.strokeStyle='#541016';g.lineWidth=9;g.stroke(ribbon);g.fill(ribbon);
    g.fillStyle='#651815';g.font='900 20px Arial';g.fillText('BUMPER OINTMENT',0,35);
    g.translate(-224,-51);
    g.lineJoin='round';g.strokeStyle='#4e1113';g.lineWidth=12;g.stroke(rustWordmark);
    const wordGold=g.createLinearGradient(0,0,0,76);
    wordGold.addColorStop(0,'#fff098');wordGold.addColorStop(.42,'#ffd23e');wordGold.addColorStop(1,'#f3a526');
    g.fillStyle=wordGold;g.fill(rustWordmark,'evenodd');g.restore();
  }

  const hoodWordmark=new Path2D(
    'M 0 23 C 21 3 47 -8 73 -8 C 102 -8 113 2 111 20 C 109 42 95 55 73 60 '+
    'C 85 73 101 81 121 85 C 111 94 99 100 84 95 C 64 88 49 73 34 62 '+
    'L 32 104 L 7 107 L 8 34 L 32 23 L 33 44 C 54 43 72 34 79 23 '+
    'C 85 12 77 5 62 6 C 42 6 23 14 4 33 Z');
  for(const [x,outline] of rustLetters.slice(1)){
    const transform=x>230
      ?new DOMMatrix().translate(x+11,-22).scale(.92,1.52)
      :new DOMMatrix().translate(x+15,0).scale(.92,1.20);
    hoodWordmark.addPath(new Path2D(outline),transform);
  }

  function hoodBadge(g,x,y){
    g.save();g.translate(x,y);g.scale(.94,.94);
    const red=g.createLinearGradient(0,-160,0,160);
    red.addColorStop(0,'#992620');red.addColorStop(1,'#7a1b18');
    g.lineJoin='round';
    g.beginPath();g.arc(0,0,153,0,Math.PI*2);
    g.fillStyle=red;g.fill();g.strokeStyle='#4c1718';g.lineWidth=12;g.stroke();
    for(const [radius,width,color] of [[154,5,'#faba19'],[142,7,'#ffdf18']]){
      g.beginPath();g.arc(0,0,radius,0,Math.PI*2);
      g.strokeStyle=color;g.lineWidth=width;g.stroke();
    }

    g.fillStyle='#ffdc22';g.textAlign='center';g.textBaseline='middle';
    g.font='bold 14px Arial';
    const formula='REAR END FORMULA';
    for(let i=0;i<formula.length;i++){
      const angle=(i-(formula.length-1)/2)*.066;
      g.save();g.rotate(-angle);g.translate(0,123);g.fillText(formula[i],0,0);g.restore();
    }
    g.rotate(-.42);
    g.font='italic bold 28px Georgia';g.fillText('Medicated',9,-90);
    const ribbon=new Path2D(
      'M -205 45 C -154 82 -81 84 -4 79 C 75 73 148 56 200 37 '+
      'L 197 61 C 133 92 54 105 -19 106 C -102 106 -174 94 -208 72 Z');
    g.fillStyle='#ffcf13';g.strokeStyle='#711e1a';g.lineWidth=12;
    g.stroke(ribbon);g.fill(ribbon);
    g.fillStyle='#811e18';g.font='900 21px Arial';g.fillText('BUMPER OINTMENT',30,85);
    g.translate(-224,-53);
    g.strokeStyle='#7c201b';g.lineWidth=20;g.stroke(hoodWordmark);
    g.strokeStyle='#e2a416';g.lineWidth=4;g.stroke(hoodWordmark);
    g.fillStyle='#ffe019';g.fill(hoodWordmark,'evenodd');
    g.restore();
  }

  const raceDigits=new Path2D(
    'M 30 1 H 67 C 91 1 100 14 95 37 L 87 76 C 82 99 67 110 42 110 H 2 L 7 88 H 42 '+
    'C 53 88 58 82 61 70 L 63 62 C 57 66 50 68 40 68 H 21 C 3 68 -3 57 1 39 L 5 21 C 8 8 17 1 30 1 Z '+
    'M 35 24 Q 29 24 28 29 L 25 42 Q 23 49 31 49 H 47 Q 59 49 63 37 L 65 31 Q 67 24 58 24 Z '+
    'M 108 1 H 191 L 185 23 H 130 L 125 43 H 160 C 181 43 188 55 182 76 L 178 91 '+
    'C 173 104 160 110 140 110 H 91 L 97 87 H 138 C 149 87 153 82 156 71 L 157 67 Q 159 62 150 62 H 101 Z');

  function racingNumber(g,x,y,scaleX,scaleY,compact=false){
    g.save();g.translate(x,y);g.scale(scaleX,scaleY);
    g.transform(1,0,-.12,1,0,0);g.translate(-88,-55);
    g.lineJoin='round';
    if(!compact){
      g.save();g.translate(0,6);
      g.strokeStyle='#21171a';g.lineWidth=13;g.stroke(raceDigits);
      g.fillStyle='#21171a';g.fill(raceDigits,'evenodd');g.restore();
    }
    g.strokeStyle='#281719';g.lineWidth=compact?6:10;g.stroke(raceDigits);
    g.strokeStyle='#fff9e9';g.lineWidth=compact?3:6.1;g.stroke(raceDigits);
    g.fillStyle=racingNumberGradient(g,0,110,compact);g.fill(raceDigits,'evenodd');g.restore();
  }

  function sidePrint(mirrored){
    return texture(2048,600,(g,w)=>{
      const at=x=>mirrored?w-x:x;
      g.save();
      if(mirrored){g.translate(w,0);g.scale(-1,1)}

      // The dot field follows the rear shoulder and falls away toward the taillight.
      const rearField=new Path2D(
        'M 671 263 C 549 231 446 220 348 233 C 287 241 241 258 197 292 '+
        'C 237 319 286 342 346 345 C 441 352 514 377 565 430 L 650 527 Z');
      const heat=g.createLinearGradient(250,0,668,0);
      heat.addColorStop(0,'rgba(255,61,25,0)');heat.addColorStop(.38,'rgba(255,77,24,.20)');
      heat.addColorStop(.76,'rgba(255,123,25,.73)');heat.addColorStop(1,'#ffc636');
      g.fillStyle=heat;g.fill(rearField);
      g.save();g.clip(rearField);
      g.fillStyle='#ffd42c';
      for(let y=226,row=0;y<532;y+=13,row++){
        for(let x=205+(row%2)*7;x<685;x+=14){
          const fade=Math.min(1,Math.max(0,(x-223)/355));
          const size=.54+fade*6.15;
          g.globalAlpha=.16+.84*fade;
          g.beginPath();g.ellipse(x,y,size*1.23,size*.82,0,0,Math.PI*2);g.fill();
        }
      }
      g.restore();

      const bolt=new Path2D(
        'M 1190 529 C 1124 467 1048 373 927 306 L 971 391 '+
        'C 853 322 760 280 605 233 L 636 275 L 557 260 '+
        'C 603 318 638 411 659 508 L 884 558 L 865 502 L 1062 548 L 1037 475 Z');
      g.lineJoin='miter';g.miterLimit=3;
      g.strokeStyle='#281b1d';g.lineWidth=13;g.stroke(bolt);
      g.strokeStyle='#ffeb91';g.lineWidth=3;g.stroke(bolt);
      const gold=g.createLinearGradient(865,260,775,554);
      gold.addColorStop(0,'#ffed34');gold.addColorStop(.56,'#ffe32d');gold.addColorStop(1,'#ffb81b');
      g.fillStyle=gold;g.fill(bolt);
      g.save();g.clip(bolt);
      g.fillStyle='#f15b24';
      g.beginPath();
      for(let y=237,row=0;y<565;y+=11,row++){
        for(let x=558+(row%2)*5.5;x<1195;x+=11){
          const size=1.18+(1195-x)*.0044;
          g.moveTo(x+size,y);g.arc(x,y,size,0,Math.PI*2);
        }
      }
      g.fill();g.restore();
      g.restore();

      racingNumber(g,at(815),394,1.52,1.96);
      rustEze(g,at(267),349,.235);
      g.textAlign='center';g.textBaseline='middle';
      for(const [x,y,width,label,bg,fg] of [
        [1199,298,72,'OCTANE GAIN','#17151d','#ffe73c'],
        [1119,298,79,'PISTON CUP','#37191e','#ffd549'],
        [1197,321,65,'REVOLTING','#921a24','#fff1f1'],
        [1119,323,67,'RPM','#164a96','#ffdb43'],
        [1203,347,59,'CLUTCH AID','#12485e','#e9f5f6'],
        [1127,347,60,'NITROADE','#272630','#fff5d9'],
        [1195,370,58,'VITOLINE','#265530','#e4ffbf'],
        [1128,371,62,'GASK-ITS','#352d78','#fff1db'],
        [1191,394,60,'NO STALL','#d73839','#fff4e2'],
        [1130,395,53,'EASY IDLE','#1d4b74','#e6f8f8'],
      ]){
        const center=at(x);
        g.fillStyle=bg;g.fillRect(center-width/2,y-9,width,18);
        g.strokeStyle='#eee2c2';g.lineWidth=1.2;g.strokeRect(center-width/2,y-9,width,18);
        g.fillStyle=fg;g.font='italic 900 13px Arial';g.fillText(label,center,y+.2,width-4);
      }
    });
  }

  const liveryLeft=sidePrint(false),liveryRight=sidePrint(true);
  const liveryTop=texture(1024,2048,(g,w)=>{
    g.save();g.translate(w/2,830);g.rotate(-Math.PI/2);
    racingNumber(g,0,0,1.47,2.16);
    g.restore();
    hoodBadge(g,w/2,1628);
    // Center the wordmark within the curved wing blade, clear of both edges.
    g.save();g.translate(w/2,116);g.rotate(Math.PI);g.scale(.58,.58);
    g.translate(-225.5,-35.5);g.fillStyle='#ffe069';g.fill(rustWordmark,'evenodd');
    g.restore();
  });

  const liveryNose=texture(1024,256,(g,w)=>{
    // Center each number on the painted panel between the headlamp and splitter.
    for(const side of [-1,1])racingNumber(g,w*(.5+side*.765/2.08),113,.19,.355,true);
  });

  return function paintPanels(mesh,material=mesh.material){
    const positions=mesh.geometry.attributes.position,p=new T.Vector3();
    const coordinates=new Float32Array(positions.count*3);
    for(let i=0;i<positions.count;i++){
      p.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld).toArray(coordinates,i*3);
    }
    mesh.geometry.setAttribute('liveryPosition',new T.BufferAttribute(coordinates,3));
    const normalMatrix=new T.Matrix3().getNormalMatrix(mesh.matrixWorld);
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{
        liveryNormalMatrix:{value:normalMatrix},liveryLeft:{value:liveryLeft},
        liveryRight:{value:liveryRight},liveryTop:{value:liveryTop},liveryNose:{value:liveryNose}
      });
      shader.vertexShader='attribute vec3 liveryPosition; uniform mat3 liveryNormalMatrix; varying vec3 vLivery,vLiveryNormal;\n'+
        shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLivery=liveryPosition; vLiveryNormal=liveryNormalMatrix*normal;');
      shader.fragmentShader='uniform sampler2D liveryLeft,liveryRight,liveryTop,liveryNose; varying vec3 vLivery,vLiveryNormal;\n'+
        shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          vec3 surface=normalize(vLiveryNormal);
          float u=(vLivery.z+2.35)/4.70;
          float v=(vLivery.y-.17)/1.14;
          vec4 side=vLivery.x<0.0?texture2D(liveryLeft,vec2(u,v)):texture2D(liveryRight,vec2(1.0-u,v));
          float topWeight=smoothstep(-.22,.22,abs(surface.y)-abs(surface.x));
          float outside=abs(vLivery.x);
          float wing=step(.995,vLivery.y)*(1.0-step(-1.54,vLivery.z));
          float rearShoulder=(1.0-smoothstep(-.65,-.30,vLivery.z))*smoothstep(.58,.80,outside);
          float sideWeight=(1.0-topWeight*(1.0-.68*rearShoulder))
            *smoothstep(.58,.72,outside)*step(.17,vLivery.y)*(1.0-wing);
          diffuseColor.rgb=mix(diffuseColor.rgb,side.rgb,side.a*sideWeight);
          vec4 deck=texture2D(liveryTop,vec2((vLivery.x+1.04)/2.08,1.0-u));
          float deckWeight=step(.55,vLivery.y);
          if(vLivery.z < -1.70)deckWeight=step(.995,vLivery.y);
          diffuseColor.rgb=mix(diffuseColor.rgb,deck.rgb,deck.a*topWeight*deckWeight);
          // Project from the front so the bumper curve does not squeeze the outer digit.
          const vec2 bumperCenter=vec2(.45,1.94);
          const vec2 frontEye=vec2(1.23,4.14);
          vec2 frontAxis=normalize(frontEye-bumperCenter);
          vec2 frontUp=vec2(frontAxis.y,-frontAxis.x);
          float perspective=length(frontEye-bumperCenter)/max(.1,dot(frontEye-vLivery.yz,frontAxis));
          float frontY=bumperCenter.x+dot(vLivery.yz-bumperCenter,frontUp)*perspective;
          vec2 noseCoord=vec2(.5+vLivery.x*perspective/2.08,(frontY-.17)/.50);
          vec4 nose=texture2D(liveryNose,noseCoord);
          float noseWeight=smoothstep(1.60,1.76,vLivery.z)*smoothstep(.12,.22,surface.z);
          noseWeight*=1.0-smoothstep(.85,.87,outside);
          diffuseColor.rgb=mix(diffuseColor.rgb,nose.rgb,nose.a*noseWeight);`);
    };
    material.customProgramCacheKey=()=>'mcqueen-body';
  };
}

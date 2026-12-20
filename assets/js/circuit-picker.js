const supportsYasModel=location.protocol!=='file:';
function drawCircuitDiagram(){
 const canvas=$('circuitDiagram');
 const g=canvas.getContext('2d');
 const {rows,step,n}=supportsYasModel?getYasModelLandscape(window.THREE):getGPLandscape(window.THREE);
 const {width,height}=canvas;
 const xs=rows.map(p=>p.x),zs=rows.map(p=>p.z);
 const left=Math.min(...xs),right=Math.max(...xs);
 const south=Math.min(...zs),north=Math.max(...zs);
 const scale=Math.min((width-115)/(right-left),(height-72)/(north-south));
 const point=p=>[width/2+(p.x-(left+right)/2)*scale,height/2-(p.z-(south+north)/2)*scale];
 g.clearRect(0,0,width,height);
 function trace(from,to){
   g.beginPath();
   for(let i=from;i<=to;i++){
     const [x,y]=point(rows[i%n]);
     if(i===from)g.moveTo(x,y);
     else g.lineTo(x,y);
   }
 }
 g.lineJoin=g.lineCap='round';
 trace(0,n);
 g.strokeStyle='#070a11';g.lineWidth=19;g.stroke();
 let from=0;
 for(const [end,color] of [[gpSectors[0],'#ff6778'],[gpLength-gpSectors[2],'#70dcff'],[gpLength,'#ffdc7b']]){
   const to=Math.round(end/step);
   trace(from,to);
   g.strokeStyle=color;g.lineWidth=7;g.stroke();
   from=to;
 }
 const [x,y]=point(rows[0]);
 g.fillStyle='#f6f9ff';
 for(let row=0;row<2;row++)for(let col=0;col<4;col++){
   g.fillStyle=(row+col)%2?'#0e1320':'#f6f9ff';
   g.fillRect(x-12+col*6,y-6+row*6,6,6);
 }
}

function circuitTime(ms){
 return Math.floor(ms/60000)+':'+(ms%60000/1000).toFixed(3).padStart(6,'0');
}

let pickerVisit=0,diagramReady=false;
function openCircuitPicker(){
 if(race||circuitPicker.open)return;
 settings.open=weatherMenu.open=false;
 routeTarget=null;
 setCarPosition(...gpEntrance.arrival);
 const visit=++pickerVisit;
 $('circuitStart').disabled=!supportsYasModel;
 $('circuitLite').hidden=supportsYasModel;
 $('circuitLite').disabled=false;
 $('circuitStatus').textContent=supportsYasModel?'Phân hạng tính giờ · Đồng hồ bắt đầu khi qua vạch xuất phát.':
   'Mở qua HTTP để tải Yas Marina 3D. Có thể vào bản dựng nhẹ ngay từ file này.';
 circuitPicker.showModal();
 circuitPicker.scrollTop=0;
 if(!diagramReady){
   drawCircuitDiagram();
   diagramReady=true;
 }
 const best=window.gpTiming.best();
 $('circuitPersonal').textContent=best>0?circuitTime(best):'Chưa có vòng';
 $('circuitLeader').textContent='Đang tải…';
 $('circuitTop').replaceChildren();
 window.gpTiming.standings().then(rows=>{
   if(visit!==pickerVisit||!circuitPicker.open)return;
   $('circuitLeader').textContent=rows?.length?circuitTime(rows[0].ms)+' · '+rows[0].name:
     rows?'Chưa có thành tích':'Chưa kết nối';
   for(const {name,ms,vehicle} of rows??[]){
     const li=document.createElement('li');
     li.textContent=name+' · '+circuitTime(ms);
     const logo=window.gpTiming.badge(vehicle);
     if(logo)li.prepend(logo);
     $('circuitTop').append(li);
   }
 });
}
$('circuitBack').onclick=()=>circuitPicker.close();
async function startYasMarina(lite){
 const start=$('circuitStart'),fallback=$('circuitLite'),visit=pickerVisit;
 start.disabled=fallback.disabled=true;
 $('circuitStatus').textContent=lite?'Đang chuẩn bị đường chạy…':'Đang tải mô hình Yas Marina 3D…';
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 try{
   const model=lite?null:await islandView.prepareCircuit();
   if(visit!==pickerVisit||!circuitPicker.open)return;
   joinCircuit(model);
   circuitPicker.close();
 }catch(error){
   if(visit!==pickerVisit||!circuitPicker.open)return;
   console.error('Yas Marina',error);
   if(race)exitRace();
   $('circuitStatus').textContent=lite?'Chưa mở được Yas Marina. Bạn có thể thử lại.':
     'Chưa tải được mô hình Yas Marina 3D. Có thể thử lại hoặc vào bản dựng nhẹ.';
   start.disabled=!supportsYasModel;
   fallback.disabled=fallback.hidden=false;
 }
}
$('circuitStart').onclick=()=>startYasMarina(false);
$('circuitLite').onclick=()=>startYasMarina(true);

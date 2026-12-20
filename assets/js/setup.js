(()=>{
 const presets=[
   ['Normal','Cân bằng',{},'Dễ làm quen, phù hợp cho cả đường thẳng và đoạn cua liên tiếp.'],
   ['High grip','Bám cua',{front:42,rear:46,finalDrive:103,diff:51,springs:5,balance:5},'Cánh lớn giúp xe ổn định ở cua nhanh. Tỉ số truyền ngắn giúp xe tăng tốc khi thoát cua.'],
   ['Top speed','Đường thẳng',{front:8,rear:10,finalDrive:97,diff:66},'Ít lực cản hơn trên đường thẳng. Hãy phanh sớm và vào cua nhẹ tay hơn.']
 ];
 const tabs=[
   ['Khí động học',['front','rear']],['Truyền động',['finalDrive','diff']],
   ['Hệ treo',['springs','balance']],['Phanh',['pressure','bias']]
 ];
 const fields={
   front:['Cánh trước','Tăng để đầu xe bám tốt hơn trong cua nhanh.'],
   rear:['Cánh sau','Tăng để giữ đuôi xe ổn định, đổi lại xe chịu thêm lực cản.'],
   finalDrive:['Tỉ số truyền cuối','Tăng để lên số sớm và tăng tốc tốt hơn, giảm để kéo dài từng số.','%'],
   diff:['Khóa vi sai khi tăng ga','Tăng để kéo tốt hơn khi ra cua, nhưng xe khó đổi hướng hơn.','%'],
   springs:['Độ cứng lò xo','Cứng hơn giúp đổi hướng nhanh, mềm hơn giúp giữ lực kéo.'],
   balance:['Cân bằng chống lắc','Tăng để xe xoay nhanh hơn, giảm để đuôi xe ổn định hơn.'],
   pressure:['Áp suất phanh','Tăng để phanh mạnh hơn. Khi tắt ABS, bánh dễ bó nếu phanh gấp.','%'],
   bias:['Phân bổ phanh trước','Tăng để dồn lực lên bánh trước. Lệch xa mức chuẩn làm tăng quãng phanh.','%']
 };
 const key=id=>'setup.v1.'+id;
 const same=(a,b)=>Object.keys(setupRanges).every(k=>a[k]===b[k]);
 function load(id){
   try{return JSON.parse(readPreference(key(id)))||{}}catch{return {}}
 }
 for(const id of Object.keys(trackCars))tunedCars[id]=buildTrackCar(id,load(id).active);
 let draft,normal,custom,tab;
 const presetIndex=values=>presets.findIndex(p=>same(values,normalizeSetup(p[2])));
 function badge(){
   $('activeTune').textContent=presets[presetIndex(trackCar().tune)]?.[0]||'Cá nhân';
 }
 settings.addEventListener('toggle',badge);
 badge();

 // Static vector profiles avoid loading another 3D model or rendering a second scene.
 function profile(formula){
   const body=formula?
    'M24 82L53 69 167 47 215 45 232 54 260 48 276 23 302 23 327 46 393 60 436 61 448 35 456 35 450 83 396 90 133 90 109 62 55 78Z':
    'M24 86L32 65 56 53 136 42 188 15Q231 4 290 13L367 42 440 49 453 81 424 89 49 89Z';
   return `<svg viewBox="0 0 480 108" fill="none" stroke="#b3c1d5" stroke-width="1.6">
    <path stroke="#556077" d="M12 102H466M10 106H462"/>
    <path fill="#252d40" d="${body}"/>
    <path d="${formula?'M212 46L207 34 251 33 261 49M137 75L200 56H278L355 70 177 71 153 86H360':'M155 42L200 19 239 16 232 41ZM244 16L288 19 339 41H240ZM154 47L165 79 291 79 329 48M32 65L65 60 53 69H30'}"/>
    <path class="part0" d="${formula?'M8 94L18 81 66 75 72 91ZM422 21L469 17 465 43 427 45Z':'M15 91L69 87 72 95H14ZM396 25H467V32H396ZM425 32L432 49H424L417 32Z'}"/>
    <path class="part1" d="M284 64H348L366 73 349 82H284Z"/>
    <path class="part2" d="M117 72L153 57 140 86ZM377 72L342 57 353 86Z"/>
    ${[105,386].map(x=>`<g transform="translate(${x} 72)">
      <circle r="30" fill="#10141f"/><circle r="25" stroke="#45516a"/><circle r="18"/>
      <path stroke="#8996ad" d="M-18 0H18M0-18V18M-13-13L13 13M-13 13L13-13"/>
      <circle r="9" class="part3"/><circle r="4" fill="#fff"/></g>`).join('')}
   </svg>`;
 }
 function targets(car){
   const corner=v=>v*steeringRate(v,.8,true,car)/9.81;
   const grip=car.launch*car.traction;
   const launch=isFormulaCar(state.vehicle)?grip:Math.min(grip,car.launch,gtDrive(car,car.clutchRPM,car.gears[0]));
   return [car.limit*3.6,corner(220/3.6),corner(90/3.6),launch,
     trackBrakeRate(150/3.6,car)];
 }
 const stats=[
   ['Giới hạn tốc độ','km/h',22],['Cua nhanh · 220','g',.45],['Cua chậm · 90','g',.32],
   ['Lực kéo ban đầu','m/s²',1.6],['Lực phanh · 150','m/s²',5]
 ];
 function preview(){
   const car=buildTrackCar(state.vehicle,draft),base=targets(normal);
   $('pitDeltas').innerHTML=targets(car).map((v,i)=>{
     const [name,unit,scale]=stats[i],d=Number((v-base[i]).toFixed(i?2:1));
     return `<div><span>${name}</span><i><b style="width:${Math.min(50,50*Math.abs(d)/scale)}%;${d<0?'right:50%;background:#ff597b':'left:50%'}"></b></i><strong style="color:${d<0?'#ff7790':d>0?'#50edb3':'#afbbcf'}">${d>0?'+':''}${d} ${unit}</strong></div>`;
   }).join('');
   const index=presetIndex(draft);
   [...$('presets').children].forEach((button,i)=>button.setAttribute('aria-pressed',i===index||(i===3&&index<0&&same(draft,custom))));
   $('pitHint').textContent=presets[index]?.[3]||'Cấu hình cá nhân được lưu riêng cho xe này khi bạn bấm Lưu. Các chỉ số là ước tính trên đường khô.';
 }
 function render(){
   [...$('pitTabs').children].forEach((b,i)=>b.setAttribute('aria-pressed',tab===i));
   $('pitDiagram').dataset.group=tab;
   $('tuneFields').replaceChildren();
   for(const k of tabs[tab][1]){
     const [min,max,standard]=setupRanges[k],[title,help,unit='']=fields[k];
     const box=document.createElement('div');
     box.innerHTML=`<label for="tune-${k}">${title}</label><output for="tune-${k}"></output>
       <p id="help-${k}">${help}</p><div><span>${min}</span><input id="tune-${k}" type="range" min="${min}" max="${max}" aria-describedby="help-${k}" value="${draft[k]}"><span>${max}</span></div>`;
     const slider=box.querySelector('input');
     function paint(){
       box.querySelector('output').textContent=draft[k]+unit;
       slider.style.setProperty('--fill',100*(draft[k]-min)/(max-min)+'%');
       slider.style.setProperty('--normal',100*(standard-min)/(max-min)+'%');
     }
     slider.oninput=()=>{draft[k]=slider.valueAsNumber;paint();preview()};
     paint();
     $('tuneFields').append(box);
   }
   preview();
 }
 function choose(values){draft=normalizeSetup(values);render()}
 $('pitTabs').innerHTML=tabs.map(([name])=>`<button>${name}</button>`).join('');
 [...$('pitTabs').children].forEach((b,i)=>b.onclick=()=>{tab=i;render()});
 function open(){
   const id=state.vehicle,model=garageCars[id];
   settings.open=false;
   pressed.clear();
   islandView?.touchControls.reset();
   tab=0;
   normal=buildTrackCar(id);
   const saved=load(id);
   custom=normalizeSetup(saved.custom);
   $('pitCar').textContent=model.brand+' / '+model.name;
   $('pitDiagram').innerHTML=profile(isFormulaCar(id));
   $('pitNotice').textContent=race?'Đồng hồ vòng vẫn chạy. Lưu sẽ đưa xe về vạch xuất phát.':'Áp dụng trong trường đua Triplet GP.';
   $('pitSave').textContent=race?'Lưu & đua lại →':'Lưu setup →';
   $('presets').innerHTML=[...presets,['Cá nhân',saved.custom?'Bản đã lưu':'Chưa lưu']].map(([name,subtitle],i)=>
     `<button ${i===3&&!saved.custom?'disabled':''}><small>0${i+1} / ${subtitle}</small><b>${name}</b></button>`).join('');
   [...$('presets').children].forEach((b,i)=>b.onclick=()=>choose(presets[i]?.[2]||custom));
   choose(trackCar().tune);
   pit.showModal();
   pit.scrollTop=0;
 }
 $('openSetup').onclick=$('raceSetup').onclick=open;
 $('pitReset').onclick=()=>choose({});
 $('pitBack').onclick=()=>pit.close();
 $('pitSave').onclick=()=>{
   const id=state.vehicle;
   const saved={active:draft,custom:presetIndex(draft)<0?draft:load(id).custom};
   savePreference(key(id),JSON.stringify(saved));
   tunedCars[id]=buildTrackCar(id,draft);
   badge();
   if(race){setAutoGas(false);syncRacingLine();race.reset()}
   pit.close();
 };
})();

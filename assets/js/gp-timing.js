window.gpTiming=(()=>{
  let rows=[],lap=null,revision=0,online=false;
  let driver='',pending=null,sending=null,initialized=false;
  let personalBest=0,personalSectors=[];
  const fileMode=window.location?.protocol==='file:';
  const localLabel=fileMode?'CHỈ MÁY NÀY · CẦN MÁY CHỦ PHP ĐỂ DÙNG BXH CHUNG':'CHỈ TRÊN MÁY NÀY';
  // Resolve the limit only after the scene has loaded. Allow shorter inside lines.
  const validTime=ms=>Number.isSafeInteger(ms)&&ms>=gpLength*1000*.91/trackTopSpeed;
  const normalize=name=>name.normalize('NFC').trim().replace(/ +/g,' ');
  const time=ms=>Math.floor(ms/60000)+':'+((ms%60000)/1000).toFixed(3).padStart(6,'0');
  const valid=name=>typeof name==='string' && /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._-]{0,15}$/u.test(name);
  const vehicleIDs=['gt3','amg','rb22','w17','sf26'];
  const driverKey='yas5281Driver',pendingKey='yas5281Pending',sectorKey='yas5281Sectors',bestKey='yas5281Best';
  const sameName=(a,b)=>a.toLowerCase()===b.toLowerCase();
  const sectorMinimum=i=>gpSectors[i]*800/trackTopSpeed;
  const hasSectors=(sectors,ms)=>Array.isArray(sectors)&&sectors.length===3&&
    sectors.every((split,i)=>Number.isSafeInteger(split)&&split>=Math.floor(sectorMinimum(i)))&&
    sectors.reduce((sum,split)=>sum+split,0)===ms;
  function readJSON(key){
    try{return JSON.parse(readPreference(key))}catch{return null}
  }
  function showDriver(){
    $('gpDriverName').textContent=driver;
    $('gpDriverSettings').hidden=!driver;
  }
  function readBest(){
    const stored=Math.round(Number(readPreference(bestKey))*1000);
    if(validTime(stored)&&(!personalBest||stored<personalBest))personalBest=stored;
    const sectors=readJSON(sectorKey);
    if(Array.isArray(sectors)&&sectors.length===3&&
      sectors.every((v,i)=>Number.isSafeInteger(v)&&v>=Math.floor(sectorMinimum(i)))){
      personalSectors=sectors.map((value,i)=>Math.min(value,personalSectors[i]??Infinity));
    }
  }
  function readDriver(){
    const saved=readPreference(driverKey);
    return valid(saved)&&saved.length<=12?saved:'';
  }
  function readPending(){
    const saved=readJSON(pendingKey);
    return driver&&saved?.name===driver&&validTime(saved.ms)&&hasSectors(saved.sectors,saved.ms)?saved:null;
  }
  function initialize(){
    if(initialized)return;
    initialized=true;
    driver=readDriver();
    readBest();
    pending=readPending();
    showDriver();
  }
  function badge(vehicle){
    if(!vehicleIDs.includes(vehicle))return null;
    const car=garageCars[vehicle];
    const logo=garageBadge(vehicle,()=>{});
    logo.className='gpVehicle';
    logo.setAttribute('role','img');
    logo.setAttribute('aria-label',car.brand+' '+car.name);
    logo.title=car.brand+' '+car.name;
    return logo;
  }
  function rank(entries){
    const best=new Map();
    for(const entry of entries){
      if(typeof entry?.name!=='string'||!validTime(entry.ms))continue;
      const name=normalize(entry.name),key=name.toLowerCase();
      if(!valid(name)||best.get(key)?.ms<=entry.ms)continue;
      const result={name,ms:entry.ms};
      if(vehicleIDs.includes(entry.vehicle))result.vehicle=entry.vehicle;
      if(hasSectors(entry.sectors,entry.ms))result.sectors=entry.sectors;
      best.set(key,result);
    }
    return [...best.values()].sort((a,b)=>a.ms-b.ms).slice(0,10);
  }
  const stripes=['#ff373e','#00d7b6','#ff9000','#408bff','#56d16d','#ba8bff','#38c9ff','#f39ed4','#e3e6ec','#ffd350'];
  function show(list,mode=''){
    rows=list;
    $('gpMode').textContent=mode;
    $('gpRows').replaceChildren(...Array.from({length:10},(_,i)=>{
      const line=document.createElement('li');
      const driver=rows[i];
      const row=document.createElement(driver?'button':'span');
      const pos=document.createElement('b'),code=document.createElement('strong'),clock=document.createElement('span');
      pos.textContent=i+1;
      row.append(pos,code,clock);line.append(row);
      if(!driver){
        code.textContent='—';clock.textContent='–:––.–––';
        return line;
      }
      const {name,ms,vehicle}=driver;
      const gap=i?'+'+((ms-rows[0].ms)/1000).toFixed(3):time(ms);
      const hash=Array.from(name.toLowerCase()).reduce((n,c)=>(n*31+c.codePointAt(0))>>>0,0);
      code.style.borderColor=stripes[hash%stripes.length];
      code.textContent=name;clock.textContent=gap;
      const logo=badge(vehicle);
      if(logo)code.prepend(logo);
      if(name.length>10)code.className='longName';
      const car=logo?' · '+garageCars[vehicle].name:'';
      row.type='button';row.title=name+car+' · '+time(ms);
      row.setAttribute('aria-label','Hạng '+(i+1)+', '+name+car+', '+time(ms)+', '+(i?gap+' giây':'dẫn đầu'));
      row.setAttribute('aria-pressed','false');
      row.onclick=()=>{
        const detail=row.getAttribute('aria-pressed')!=='true';
        row.setAttribute('aria-pressed',String(detail));
        clock.textContent=detail?time(ms):gap;
      };
      return line;
    }));
  }
  // Read, rank and replace in one transaction so two tabs cannot overwrite each other.
  function updateBoard(extra=[],snapshot=false){
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open('triplet-gp-yas5281',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('standings');
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>{
        const db=request.result;
        const tx=db.transaction('standings','readwrite');
        const store=tx.objectStore('standings'),key=snapshot?'sharedTop10':'top10',read=store.get(key);
        let before,after;
        read.onsuccess=()=>{
          before=rank(Array.isArray(read.result)?read.result:[]);
          after=snapshot?extra:rank([...before,...extra]);
          if(JSON.stringify(after)!==JSON.stringify(read.result))store.put(after,key);
        };
        tx.onabort=()=>reject(tx.error);
        tx.oncomplete=()=>{
          resolve({before,after});
        };
        db.close();
      };
    });
  }
  async function requestBoard(entry){
    if(fileMode)throw Error('PHP requires an HTTP server');
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),6000);
    try{
      const response=await fetch('assets/leaderboard/gp.php',{
        cache:'no-store',signal:controller.signal,
        ...(entry?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(entry)}:{})
      });
      if(!response.ok)throw Error('HTTP '+response.status);
      const data=await response.json();
      if(!Array.isArray(data.rows)||typeof data.saved!=='boolean')throw Error('Invalid GP response');
      return {after:rank(data.rows),saved:data.saved};
    }finally{clearTimeout(timer)}
  }
  function shared(list){
    online=true;
    show(list);
    // Private results stay private. A blocked cache must never prevent server saves.
    updateBoard(list,true).catch(()=>{});
  }
  async function refresh(){
    const current=++revision;
    if(!rows.length)show([],'ĐANG TẢI');
    try{
      const {after}=await requestBoard();
      if(current===revision)shared(after);
    }catch{
      if(current!==revision)return;
      online=false;
      try{
        const {after}=await updateBoard();
        if(current===revision)show(after,localLabel);
      }catch{if(current===revision)show([],'MẤT KẾT NỐI')}
    }
  }
  function syncStatus(message,retry=false){
    $('gpSyncStatus').textContent=message;
    $('gpRetry').hidden=!retry;
  }
  function setPending(entry){
    pending=entry;
    savePreference(pendingKey,JSON.stringify(entry));
  }
  function queueResult(entry){
    const stored=readPending();
    if(stored&&(!pending||stored.ms<pending.ms))pending=stored;
    if(!pending||!sameName(pending.name,entry.name)||entry.ms<=pending.ms)setPending(entry);
  }
  async function sendPending(){
    let message='';
    while(pending){
      const entry=pending;
      syncStatus('Đang gửi thành tích…');
      try{
        let saved;
        if(fileMode){
          const {before,after}=await updateBoard([entry]);
          saved=after.some(r=>sameName(r.name,entry.name)&&r.ms===entry.ms)&&
            !before.some(r=>sameName(r.name,entry.name)&&r.ms<=entry.ms);
          revision++;
          show(after,localLabel);
        }else{
          const result=await requestBoard(entry);
          saved=result.saved;
          revision++;
          shared(result.after);
        }
        message=saved?(fileMode?'Đã lưu trên máy này.':'Đã cập nhật BXH chung.'):
          'Tên này đã có vòng bằng hoặc nhanh hơn, hoặc kết quả nằm ngoài Top 10.';
        if(pending===entry){
          setPending(null);
          syncStatus(saved?(fileMode?'Đã lưu trên máy này.':'Đã cập nhật BXH chung.'):'');
        }
      }catch(error){
        if(pending)syncStatus(fileMode?'Chưa lưu được trên máy này.':'Đã giữ kết quả, đang chờ gửi lên BXH.',true);
        throw error;
      }
    }
    return message;
  }
  function flush(){
    if(!sending&&pending)sending=sendPending().finally(()=>{sending=null});
    return sending??Promise.resolve('');
  }
  const retry=()=>flush().catch(()=>{});
  function profile(){
    settings.open=false;
    $('content').innerHTML=`
      <h2 id="panelTitle">Tên tay đua</h2><p id="gpProfileName"></p>
      <p>Bỏ tên đã lưu để dùng tên khác ở lần lưu tới. Kỷ lục cá nhân trên trình duyệt và kết quả đã gửi vẫn được giữ.</p>
      <button class="action" id="gpForget">Bỏ tên đã lưu</button>
      <button class="backToDrive" id="gpProfileBack">Trở lại</button>`;
    $('gpProfileName').textContent=driver;
    $('gpProfileBack').onclick=()=>panel.close();
    $('gpForget').onclick=()=>{
      driver='';
      savePreference(driverKey,'');
      setPending(null);
      syncStatus('');
      showDriver();
      panel.close();
    };
    openPanel();
  }
  document.addEventListener('DOMContentLoaded',()=>{
    initialize();
    $('gpRetry').onclick=retry;
    $('gpDriverSettings').onclick=profile;
    window.addEventListener?.('online',retry);
    window.addEventListener?.('storage',event=>{
      if(event.key==='triplet.'+driverKey){
        driver=readDriver();
        showDriver();
      }
      if(event.key==='triplet.'+driverKey||event.key==='triplet.'+pendingKey){
        const synced=readPending();
        if(!synced||synced.ms!==pending?.ms||synced.name!==pending?.name)pending=synced;
        if(!pending)syncStatus('');
      }
    });
    retry();
    return refresh();
  },{once:true});
  function load(){
    initialize();
    cancel();
    $('gpBoard').open=!window.matchMedia?.('(max-width: 900px), (max-height: 680px)').matches;
    refresh();
    retry();
  }
  function best(){
    initialize();
    return personalBest;
  }
  function clearSectors(){
    for(let step=1;step<=3;step++){
      const tile=$('gpS'+step);
      tile.removeAttribute('data-result');
      tile.removeAttribute('aria-label');
      tile.title='';
      $('gpDelta'+step).textContent='—';
    }
  }
  function cancel(){
    lap=null;
    clearSectors();
  }
  function start(now=performance.now()){
    initialize();
    readBest();
    lap={start:now,at:now,elapsed:0,sectors:[],reference:personalSectors};
  }
  function split(step,now=performance.now()){
    const i=step-1;
    if(!lap||i!==lap.sectors.length||now-lap.at<sectorMinimum(i)){
      cancel();
      return;
    }
    if(step===1)clearSectors();
    const total=Math.round(now-lap.start),ms=total-lap.elapsed;
    lap.sectors.push(ms);
    lap.elapsed=total;
    lap.at=now;
    const reference=lap.reference[i];
    const delta=reference===undefined?null:ms-reference;
    const fieldBest=online?Math.min(...rows.map(row=>row.sectors?.[i]??Infinity)):Infinity;
    const result=Number.isFinite(fieldBest)&&ms<fieldBest?'overall':
      delta<0?'personal':delta>0?'slower':'neutral';
    const status={overall:'Nhanh nhất trong các vòng có sector trên BXH',personal:'Kỷ lục cá nhân mới',
      slower:'Chậm hơn kỷ lục cá nhân',neutral:delta===0?'Bằng kỷ lục cá nhân':'Chưa có mốc so sánh'};
    const display=delta===null?(ms/1000).toFixed(3):(delta>0?'+':'')+(delta/1000).toFixed(3);
    const tile=$('gpS'+step);
    tile.setAttribute('data-result',result);
    tile.title='S'+step+' · '+(ms/1000).toFixed(3)+' giây · '+status[result]+
      (delta===null?'':' · '+display+' giây so với cá nhân');
    tile.setAttribute('aria-label',tile.title);
    $('gpDelta'+step).textContent=display;
  }
  function finish(seconds,resume,now=performance.now()){
    split(3,now);
    const run=lap;
    const ms=Math.round(seconds*1000);
    if(!run||!validTime(ms)||!hasSectors(run.sectors,ms)){
      cancel();
      resume(now);
      return;
    }
    const vehicle=vehicleIDs.includes(state.vehicle)?state.vehicle:undefined;
    const result={ms,vehicle,sectors:run.sectors};
    readBest();
    const improved=!personalBest||ms<personalBest;
    if(improved){
      personalBest=ms;
      savePreference(bestKey,String(ms/1000));
    }
    const nextSectors=run.sectors.map((value,i)=>Math.min(value,personalSectors[i]??Infinity));
    if(nextSectors.some((value,i)=>value!==personalSectors[i])){
      personalSectors=nextSectors;
      savePreference(sectorKey,JSON.stringify(personalSectors));
    }
    if(driver){
      if(improved)queueResult({...result,name:driver});
      retry();
      resume(now);
      return;
    }
    const velocity=state.velocity;
    $('content').innerHTML=`
      <div class="eyebrow">TRIPLET GP · HOÀN THÀNH VÒNG</div>
      <h2 id="panelTitle"></h2><p id="gpMessage" role="status">Lưu tên tay đua trên trình duyệt. Game sẽ tự gửi tên, mẫu xe và thời gian các vòng phá kỷ lục cá nhân lên BXH công khai.</p>
      <form id="gpForm">
        <label id="gpLabel">Tên tay đua
          <input id="gpName" maxlength="12" autocomplete="nickname" placeholder="1–12 ký tự" required>
        </label>
        <button class="action" id="gpSubmit">Lưu vào BXH chung</button>
      </form>
      <button class="backToDrive" id="gpRestart">Đua lại từ vạch xuất phát</button>
      <button class="backToDrive" id="gpContinue">Tiếp tục đua</button>`;
    const title=$('panelTitle'),msg=$('gpMessage'),form=$('gpForm'),input=$('gpName');
    const submit=$('gpSubmit'),restart=$('gpRestart'),next=$('gpContinue');
    title.textContent=time(ms);
    if(fileMode)msg.textContent='Tên và các vòng phá kỷ lục sẽ được lưu trên trình duyệt này.';
    if(fileMode)submit.textContent='Lưu trên máy này';
    restart.onclick=()=>{reset();panel.close()};
    next.onclick=()=>panel.close();
    openPanel();
    panel.addEventListener('close',()=>{
      if(lap===run){state.velocity=velocity;resume()}
    },{once:true});
    form.onsubmit=async e=>{
      e.preventDefault();
      if(submit.disabled)return;
      const name=normalize(input.value);
      if(!valid(name)||name.length>12){
        msg.textContent='Bắt đầu bằng chữ hoặc số. Chỉ dùng chữ, số, khoảng trắng, dấu chấm, gạch ngang hoặc gạch dưới.';
        input.focus();return;
      }
      submit.disabled=true;
      msg.textContent='Đang lưu…';
      driver=name;
      savePreference(driverKey,driver);
      showDriver();
      queueResult({...result,name});
      try{
        const message=await flush();
        if(run!==lap || !panel.open)return;
        form.hidden=true;
        const nickname=readPreference(driverKey)===name?'Đã lưu tên trên máy này.':'Tên được giữ trong phiên hiện tại.';
        msg.textContent=nickname+' '+message;
        restart.focus();
      }catch(error){
        const status=/^HTTP \d{3}$/.test(error.message)?' ('+error.message+')':'';
        if(run!==lap||!panel.open)return;
        msg.textContent=fileMode?'Chưa lưu được thành tích trên máy này.':'Đã giữ kết quả trên máy'+status+'. Bạn có thể gửi lại trong khi đua.';
        submit.textContent='Thử lưu lại';
        submit.disabled=false;
      }
    };
  }
  async function standings(){
    await refresh();
    return online?rows:null;
  }
  return {load,start,split,finish,best,standings,badge,cancel};
})();

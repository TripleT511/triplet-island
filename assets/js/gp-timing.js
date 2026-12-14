window.gpTiming=(()=>{
  let rows=[],lap=null,revision=0,online=false;
  const fileMode=window.location?.protocol==='file:';
  const localLabel=fileMode?'CHỈ MÁY NÀY · CẦN MÁY CHỦ PHP ĐỂ DÙNG BXH CHUNG':'CHỈ TRÊN MÁY NÀY';
  // Resolve the limit only after the scene has loaded. Allow shorter inside lines.
  const validTime=ms=>Number.isSafeInteger(ms)&&ms>=gpLength*1000*.91/trackTopSpeed;
  const normalize=name=>name.normalize('NFC').trim().replace(/ +/g,' ');
  const time=ms=>Math.floor(ms/60000)+':'+((ms%60000)/1000).toFixed(3).padStart(6,'0');
  const valid=name=>typeof name==='string' && /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._-]{0,15}$/u.test(name);
  function rank(entries){
    const best=new Map();
    for(const entry of entries){
      if(typeof entry?.name!=='string'||!validTime(entry.ms))continue;
      const name=normalize(entry.name),key=name.toLowerCase();
      if(!valid(name)||best.get(key)?.ms<=entry.ms)continue;
      best.set(key,{name,ms:entry.ms});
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
      const {name,ms}=driver;
      const gap=i?'+'+((ms-rows[0].ms)/1000).toFixed(3):time(ms);
      const hash=Array.from(name.toLowerCase()).reduce((n,c)=>(n*31+c.codePointAt(0))>>>0,0);
      code.style.borderColor=stripes[hash%stripes.length];
      code.textContent=name;clock.textContent=gap;
      if(name.length>10)code.className='longName';
      row.type='button';row.title=name+' · '+time(ms);
      row.setAttribute('aria-label','Hạng '+(i+1)+', '+name+', '+time(ms)+', '+(i?gap+' giây':'dẫn đầu'));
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
      if(!response.ok)throw Error('GP HTTP '+response.status);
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
  document.addEventListener('DOMContentLoaded',refresh,{once:true});
  function load(){
    lap=null;
    $('gpBoard').open=!window.matchMedia?.('(max-width: 900px), (max-height: 680px)').matches;
    refresh();
  }
  function start(){
    lap={gate:0,at:performance.now()};
  }
  function split(step){
    const now=performance.now();
    if(!lap || step!==lap.gate+1 || now-lap.at<gpSectors[step-1]*1000*.8/trackTopSpeed){lap=null;return}
    lap.gate=step;lap.at=now;
  }
  function finish(seconds,resume){
    split(3);
    const run=lap;
    const ms=Math.round(seconds*1000);
    // Decide at the line, before opening a dialog or changing the car's speed.
    if(!run || !validTime(ms) || (online && rows.length===10 && ms>=rows[9].ms)){
      resume();
      return;
    }
    const velocity=state.velocity;
    $('content').innerHTML=`
      <div class="eyebrow">TRIPLET GP · HOÀN THÀNH VÒNG</div>
      <h2 id="panelTitle"></h2><p id="gpMessage" role="status">Bạn muốn lưu tên và thành tích vào Top 10 công khai?</p>
      <form id="gpForm">
        <label id="gpLabel" hidden>Tên tay đua
          <input id="gpName" maxlength="12" autocomplete="off" placeholder="1–12 ký tự">
        </label>
        <button class="action" id="gpSubmit">Có, lưu kết quả</button>
      </form>
      <button class="backToDrive" id="gpContinue">Không, tiếp tục đua</button>`;
    const title=$('panelTitle'),msg=$('gpMessage'),form=$('gpForm'),input=$('gpName');
    const submit=$('gpSubmit'),label=$('gpLabel'),next=$('gpContinue');
    title.textContent=time(ms);
    if(fileMode)msg.textContent='Mở file trực tiếp chỉ lưu ở trình duyệt này. Muốn dùng BXH chung, hãy mở web qua máy chủ PHP. Bạn có muốn lưu riêng vòng này?';
    next.onclick=()=>panel.close();
    openPanel();
    panel.addEventListener('close',()=>{
      if(lap===run){state.velocity=velocity;resume()}
    },{once:true});
    form.onsubmit=async e=>{
      e.preventDefault();
      if(label.hidden){
        label.hidden=false;submit.textContent='Lưu thành tích';input.focus();return;
      }
      const name=normalize(input.value);
      if(!valid(name)||name.length>12){
        msg.textContent='Bắt đầu bằng chữ hoặc số. Chỉ dùng chữ, số, khoảng trắng, dấu chấm, gạch ngang hoặc gạch dưới.';
        input.focus();return;
      }
      submit.disabled=true;
      msg.textContent='Đang lưu…';
      try{
        let saved,local=false;
        try{
          const result=await requestBoard({name,ms});
          saved=result.saved;
          revision++;
          shared(result.after);
        }catch(error){
          if(online)throw error;
          const {before,after}=await updateBoard([{name,ms}]);
          const sameDriver=r=>r.name.toLowerCase()===name.toLowerCase();
          saved=after.some(sameDriver)&&!before.some(r=>sameDriver(r)&&r.ms<=ms);
          local=true;
          if(!online)show(after,localLabel);
        }
        if(run!==lap || !panel.open)return;
        form.hidden=true;next.textContent='Tiếp tục đua';
        msg.textContent=saved
          ? (local?'Chỉ lưu trên trình duyệt này. Chưa gửi được lên BXH chung.':'Đã lưu thành tích của '+name+' vào BXH chung.')
          : 'Tên này đã có vòng bằng hoặc nhanh hơn, hoặc kết quả nằm ngoài Top 10.';
        next.focus();
      }catch{
        msg.textContent='Chưa xác nhận được kết quả trên BXH chung. Hãy thử lưu lại.';
        submit.disabled=false;
      }
    };
  }
  return {load,start,split,finish,cancel(){lap=null}};
})();

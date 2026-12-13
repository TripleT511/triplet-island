window.gpTiming=(()=>{
  let rows=[],lap=null,ready,canSave=false;
  // Resolve the limit only after the scene has loaded. Allow shorter inside lines.
  const validTime=ms=>Number.isSafeInteger(ms)&&ms>=1740*1000*.91/trackTopSpeed;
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
  function updateBoard(extra=[]){
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open('triplet-gp',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('standings');
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>{
        const db=request.result;
        const tx=db.transaction('standings','readwrite');
        const store=tx.objectStore('standings'),read=store.get('top10');
        let before,after;
        read.onsuccess=()=>{
          before=rank(Array.isArray(read.result)?read.result:[]);
          after=rank([...before,...extra]);
          if(JSON.stringify(after)!==JSON.stringify(read.result))store.put(after,'top10');
        };
        tx.onabort=()=>reject(tx.error);
        tx.oncomplete=()=>{
          show(after);
          resolve({before,after});
        };
        db.close();
      };
    });
  }
  async function prepare(){
    show([],'ĐANG TẢI');
    // Populate the tower from disk immediately, while the static seed loads.
    const local=updateBoard().then(()=>true,()=>false);
    let seed=[];
    try{
      const res=await fetch('assets/gp-top10.json',{cache:'no-cache',signal:AbortSignal.timeout(4000)});
      if(res.ok){
        const data=await res.json();
        if(Array.isArray(data))seed=rank(data);
      }
    }catch{/* A missing seed file must not block local racing. */}
    if(!await local){show(seed,'CHỈ ĐỌC');return false}
    if(seed.length){
      try{await updateBoard(seed)}
      catch{show(rank([...rows,...seed]),'CHỈ ĐỌC');return false}
    }
    return true;
  }
  // app.js defines the HUD helpers later in the deferred script list.
  document.addEventListener('DOMContentLoaded',()=>{ready??=prepare()},{once:true});
  async function load(){
    lap=null;
    $('gpBoard').open=true;
    ready??=prepare();
    canSave=await ready;
    if(canSave){
      // Refresh scores from other tabs without clearing the visible tower.
      try{await updateBoard()}catch{show(rows,'CHỈ ĐỌC');canSave=false}
    }
  }
  function start(){
    lap={gate:0,at:performance.now()};
  }
  function split(step){
    const now=performance.now();
    if(!lap || step!==lap.gate+1 || now-lap.at<580*1000*.8/trackTopSpeed){lap=null;return}
    lap.gate=step;lap.at=now;
  }
  function finish(seconds,resume){
    split(3);
    const run=lap;
    const ms=Math.round(seconds*1000);
    // Decide at the line, before opening a dialog or changing the car's speed.
    if(!run || !canSave || !validTime(ms) || (rows.length===10 && ms>=rows[9].ms)){
      resume();
      return;
    }
    const velocity=state.velocity;
    $('content').innerHTML=`
      <div class="eyebrow">TRIPLET GP · HOÀN THÀNH VÒNG</div>
      <h2 id="panelTitle"></h2><p id="gpMessage" role="status">Bạn muốn lưu thành tích vào top 10?</p>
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
      try{
        const {before,after}=await updateBoard([{name,ms}]);
        const sameDriver=r=>r.name.toLowerCase()===name.toLowerCase();
        const saved=after.some(sameDriver)&&!before.some(r=>sameDriver(r)&&r.ms<=ms);
        if(run!==lap || !panel.open)return;
        form.hidden=true;next.textContent='Tiếp tục đua';
        msg.textContent=saved?'Đã lưu thành tích của '+name+'.':'Tên này đã có vòng tốt hơn hoặc bảng xếp hạng vừa thay đổi.';
        next.focus();
      }catch{
        msg.textContent='Không lưu được kết quả. Hãy kiểm tra quyền lưu dữ liệu.';
        submit.disabled=false;
      }
    };
  }
  return {load,start,split,finish,cancel(){lap=null}};
})();

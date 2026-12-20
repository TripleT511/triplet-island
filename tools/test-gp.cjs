// Run with node tools/test-gp.cjs. Uses an isolated PHP document root.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'triplet-test-'));
const root=path.join(__dirname,'..');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function checkChrome(host){
  // Separate profiles must populate their own IndexedDB from a common PHP server.
  fs.copyFileSync(path.join(root,'assets/js/gp-timing.js'),path.join(dir,'gp-timing.js'));
  // Hold page load until the browser independently reads the committed cache.
  const reports=new Set(),waiting=new Map();
  const listener=require('node:http').createServer((req,res)=>{
    const [,action,id]=req.url.split('/');
    if(action==='wait'&&!reports.has(id)){waiting.set(id,res);return}
    if(action==='pass'){reports.add(id);waiting.get(id)?.end()}
    res.end();
  }).listen(0,'127.0.0.1');
  await once(listener,'listening');
  const callback='http://127.0.0.1:'+listener.address().port;
  try{
    for(const profile of ['first','second']){
      fs.writeFileSync(path.join(dir,'check.html'),`<!doctype html><meta charset="utf-8">
        <img src="${callback}/wait/${profile}"><small id="gpMode"></small><ol id="gpRows"></ol>
        <span id="gpDriverName"></span><button id="gpDriverSettings"></button><button id="gpRetry"></button>
        <script>const $=id=>document.getElementById(id),gpLength=5281,trackTopSpeed=318/3.6,
          gpSectors=[1203,2349,1729],readPreference=key=>localStorage.getItem(key);</script>
        <script src="gp-timing.js"></script>
        <script>
          const poll=setInterval(async()=>{
            if(!$('gpRows').textContent.includes('tâm'))return;
            if(!(await indexedDB.databases()).some(db=>db.name==='triplet-gp-yas5281'))return;
            const open=indexedDB.open('triplet-gp-yas5281');
            open.onsuccess=()=>{
              const get=open.result.transaction('standings').objectStore('standings').get('sharedTop10');
              get.onsuccess=()=>{
                if(get.result?.[0]?.ms===130000){
                  clearInterval(poll);
                  new Image().src='${callback}/pass/${profile}';
                }
                open.result.close();
              };
            };
          },100);
        </script>`);
      const browser=spawn(process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',[
        '--headless=new','--no-first-run','--disable-background-networking','--disable-extensions',
        '--user-data-dir='+path.join(dir,profile),'--timeout=10000','--dump-dom','http://'+host+'/check.html'
      ],{windowsHide:true,stdio:'ignore',timeout:20000});
      await once(browser,'close');
      assert.ok(reports.has(profile),profile+' profile did not cache sharedTop10');
      console.log(profile+' Chrome profile: HUD and IndexedDB sharedTop10 passed.');
    }
  }finally{
    listener.close();
    listener.closeAllConnections();
  }
}
async function test(){
  fs.mkdirSync(path.join(dir,'assets','leaderboard'),{recursive:true});
  for(const file of ['assets/leaderboard/gp.php','assets/leaderboard/seed.json'])fs.copyFileSync(path.join(root,file),path.join(dir,file));
  const socket=require('node:net').createServer().listen(0,'127.0.0.1');
  await once(socket,'listening');
  const host='127.0.0.1:'+socket.address().port;
  socket.close();
  const server=spawn('php',['-S',host,'-t',dir],{windowsHide:true,stdio:'ignore'});
  const request=(url='assets/leaderboard/gp.php',init)=>fetch('http://'+host+'/'+url,init);
  const post=(name,ms)=>request(undefined,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,ms})});
  try{
    await once(server,'spawn');
    for(let i=0;i<50;i++){
      try{if((await request()).ok)break}catch{}
      await wait(50);
    }
    assert.deepEqual((await (await request()).json()).rows,[]);
    const scores=path.join(dir,'assets','leaderboard','data','yas5281.json');
    fs.mkdirSync(path.dirname(scores));
    fs.writeFileSync(scores,'');
    assert.deepEqual(await (await request()).json(),{rows:[],saved:false});
    assert.equal((await (await post('First',140000)).json()).saved,true);
    assert.deepEqual((await (await request()).json()).rows,[{name:'First',ms:140000}]);
    fs.writeFileSync(scores,'[broken');
    assert.equal((await post('First',130000)).status,503);
    assert.equal(fs.readFileSync(scores,'utf8'),'[broken');
    fs.writeFileSync(scores,'\uFEFF  \r\n');
    fs.mkdirSync(path.join(dir,'gp-data'));
    const legacy=[{name:'Legacy',ms:185000}];
    fs.writeFileSync(path.join(dir,'gp-data','yas5281.json'),JSON.stringify(legacy));
    assert.deepEqual((await (await request()).json()).rows,legacy);
    const previous=path.join(dir,'leaderboard','data');
    fs.mkdirSync(previous,{recursive:true});
    const previousRows=[{name:'Previous',ms:180000}];
    fs.writeFileSync(path.join(previous,'yas5281.json'),JSON.stringify(previousRows));
    assert.deepEqual((await (await request()).json()).rows,previousRows);
    function session(preferences=new Map()){
      let time=0,ready,offline=false,prompts=0,posts=0;
      const nodes={},$=id=>nodes[id]??={style:{},attributes:{},append(){},focus(){},replaceChildren(){},
        setAttribute(key,value){this.attributes[key]=value},removeAttribute(key){delete this.attributes[key]}};
      const fetch=(url,init)=>{
        if(init?.method==='POST'){
          posts++;
          if(offline)return Promise.reject(Error('Network offline'));
        }
        return request(url,init);
      };
      const context={window:{},fetch,setTimeout,clearTimeout,AbortController,state:{velocity:40},
        readPreference:key=>preferences.get(key)??null,
        savePreference:(key,value)=>preferences.set(key,value),
        performance:{now:()=>time},
        panel:{open:false,addEventListener(_,fn){this.onclose=fn},close(){this.open=false;this.onclose()}},
        openPanel(){prompts++;context.panel.open=true;context.state.velocity=0},
        reset(){context.window.gpTiming.cancel();context.atGrid=true},$,
        document:{createElement:()=>$('dummy'),addEventListener:(_,cb)=>ready=cb},
        trackTopSpeed:318/3.6,gpLength:5281,gpSectors:[1203,2349,1729]};
      vm.runInNewContext(fs.readFileSync(path.join(root,'assets/js/gp-timing.js'),'utf8'),context);
      return {ready,$,context,preferences,goOffline(){offline=true},get prompts(){return prompts},get posts(){return posts},
        drive(splits=[40000,60000,40000]){
        const gp=context.window.gpTiming;
        gp.start();
        time+=splits[0];gp.split(1);
        time+=splits[1];gp.split(2);
        time+=splits[2];gp.finish(splits.reduce((sum,ms)=>sum+ms,0)/1000,()=>{});
      }};
    }
    const submit=async driver=>{
      driver.drive();
      const form=driver.$('gpForm'),event={preventDefault(){}};
      driver.$('gpName').value='Tâm';
      await form.onsubmit(event);
      return driver.$('gpMessage').textContent;
    };
    const a=session();
    fs.writeFileSync(scores,'[broken');
    await a.ready();
    assert.match(await submit(a),/HTTP 503/);
    assert.equal(a.$('gpSubmit').disabled,false);
    fs.writeFileSync(scores,'');
    await a.$('gpForm').onsubmit({preventDefault(){}});
    assert.match(a.$('gpMessage').textContent,/Đã lưu/);
    assert.equal(a.preferences.get('yas5281Driver'),'Tâm');
    a.$('gpRestart').onclick();
    assert.equal(a.context.atGrid,true);
    assert.equal(a.context.state.velocity,0);
    const migrated=JSON.parse(fs.readFileSync(path.join(dir,'assets','leaderboard','data','yas5281.json'),'utf8'));
    assert.deepEqual(migrated[0].sectors,[40000,60000,40000]);
    assert.deepEqual(migrated[1],previousRows[0]);
    const racing=session(a.preferences);
    await racing.ready();
    assert.equal(racing.$('gpDriverName').textContent,'Tâm');
    racing.drive([41000,59000,42000]);
    assert.equal(racing.prompts,0);
    assert.equal(racing.posts,0);
    assert.equal(racing.$('gpS1').attributes['data-result'],'slower');
    assert.equal(racing.$('gpDelta1').textContent,'+1.000');
    assert.equal(racing.$('gpS2').attributes['data-result'],'overall');
    assert.deepEqual(JSON.parse(a.preferences.get('yas5281Sectors')),[40000,59000,40000]);
    const postSectors=sectors=>request(undefined,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({name:'Rival',ms:148800,sectors})});
    assert.equal((await postSectors([38500,59500,50801])).status,422);
    assert.equal((await (await postSectors([38500,59500,50800])).json()).saved,true);
    const offline=session(a.preferences);
    await offline.ready();
    offline.goOffline();
    offline.drive([39000,60000,40000]);
    assert.equal(offline.prompts,0);
    assert.equal(offline.$('gpS1').attributes['data-result'],'personal');
    assert.equal(offline.$('gpDelta1').textContent,'-1.000');
    assert.equal(offline.$('gpS2').attributes['data-result'],'slower');
    assert.equal(JSON.parse(a.preferences.get('yas5281Pending')).ms,139000);
    const restored=session(a.preferences);
    await restored.ready();
    for(let i=0;i<50&&a.preferences.get('yas5281Pending')!=='null';i++)await wait(20);
    assert.equal(a.preferences.get('yas5281Pending'),'null');
    assert.equal(restored.posts,1);
    assert.deepEqual((await (await request()).json()).rows[0],{name:'Tâm',ms:139000,sectors:[39000,60000,40000]});
    const b=session();await b.ready();
    assert.equal(b.$('gpMode').textContent,'');
    assert.match(await submit(b),/đã có/);
    b.$('gpContinue').onclick();
    assert.equal(b.context.state.velocity,40);
    assert.equal((await (await post('TÂM',150000)).json()).saved,false);
    assert.equal((await (await post('tâm',130000)).json()).saved,true);
    assert.equal((await post('Invalid!',120000)).status,422);
    assert.equal((await post('Short',30000)).status,422);
    await Promise.all(Array.from({length:12},(_,i)=>post('P'+i,140000+i)));
    const {rows}=await (await request()).json();
    assert.equal(rows.length,10);
    assert.deepEqual(rows[0],{name:'tâm',ms:130000});
    assert.equal(rows[9].ms,140008);
    if(process.argv.includes('--chrome'))await checkChrome(host);
    // Empty the test snapshot while both legacy files are present.
    fs.writeFileSync(path.join(dir,'assets','leaderboard','data','yas5281.json'),'[]');
    assert.deepEqual((await (await request()).json()).rows,[]);
    assert.deepEqual((await (await post('New',145000)).json()).rows,[{name:'New',ms:145000}]);
    const postWithCar=vehicle=>request(undefined,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({name:'Driver',ms:140000,vehicle})});
    assert.equal((await postWithCar('unknown')).status,422);
    assert.equal((await (await postWithCar('sf26')).json()).saved,true);
    assert.deepEqual((await (await request()).json()).rows,[
      {name:'Driver',ms:140000,vehicle:'sf26'},{name:'New',ms:145000}
    ]);
    console.log('GP sessions, ranking, validation and persistence passed.');
  }finally{
    if(server.pid&&server.exitCode===null){const closed=once(server,'exit');server.kill();await closed}
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
test().catch(error=>{console.error(error);process.exitCode=1});

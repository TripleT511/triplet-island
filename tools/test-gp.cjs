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
        <script>const $=id=>document.getElementById(id),gpLength=5281,trackTopSpeed=318/3.6;</script>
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
    fs.mkdirSync(path.join(dir,'gp-data'));
    const legacy=[{name:'Legacy',ms:185000}];
    fs.writeFileSync(path.join(dir,'gp-data','yas5281.json'),JSON.stringify(legacy));
    assert.deepEqual((await (await request()).json()).rows,legacy);
    const previous=path.join(dir,'leaderboard','data');
    fs.mkdirSync(previous,{recursive:true});
    const previousRows=[{name:'Previous',ms:180000}];
    fs.writeFileSync(path.join(previous,'yas5281.json'),JSON.stringify(previousRows));
    assert.deepEqual((await (await request()).json()).rows,previousRows);
    function session(){
      let time=0,ready;
      const nodes={},$=id=>nodes[id]??={hidden:id==='gpLabel',style:{},append(){},focus(){},setAttribute(){},replaceChildren(){}};
      const context={window:{},fetch:request,setTimeout,clearTimeout,AbortController,
        performance:{now:()=>time},state:{velocity:0},panel:{open:true,addEventListener(){}},openPanel(){},$,
        document:{createElement:()=>$('dummy'),addEventListener:(_,cb)=>ready=cb},
        trackTopSpeed:318/3.6,gpLength:5281,gpSectors:[1203,2349,1729]};
      vm.runInNewContext(fs.readFileSync(path.join(root,'assets/js/gp-timing.js'),'utf8'),context);
      return {ready,$,drive(){
        const gp=context.window.gpTiming;
        gp.start();time=40000;gp.split(1);time=100000;gp.split(2);time=140000;gp.finish(140,()=>{});
      }};
    }
    const submit=async driver=>{
      driver.drive();
      const form=driver.$('gpForm'),event={preventDefault(){}};
      await form.onsubmit(event);
      driver.$('gpName').value='Tâm';
      await form.onsubmit(event);
      return driver.$('gpMessage').textContent;
    };
    const a=session();await a.ready();
    assert.match(await submit(a),/Đã lưu/);
    const migrated=JSON.parse(fs.readFileSync(path.join(dir,'assets','leaderboard','data','yas5281.json'),'utf8'));
    assert.deepEqual(migrated[1],previousRows[0]);
    const b=session();await b.ready();
    assert.equal(b.$('gpMode').textContent,'');
    assert.match(await submit(b),/đã có/);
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
    console.log('GP sessions, ranking, validation and persistence passed.');
  }finally{
    if(server.pid&&server.exitCode===null){const closed=once(server,'exit');server.kill();await closed}
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
test().catch(error=>{console.error(error);process.exitCode=1});

const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync(path.join(__dirname,'../service-worker.js'),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function worker({marker={ready:true,version:'0.6.0'},version='0.6.1',saved={},storageFails=false}={}) {
  let reloads=0,listener,fetches=0;
  const sandbox={fetch:async()=>{fetches++;if(marker instanceof Error)throw marker;return {ok:true,json:async()=>marker};},chrome:{
    sidePanel:{setPanelBehavior:()=>Promise.resolve()},
    storage:{local:{get:async key=>{if(storageFails)throw Error('unavailable');return {[key]:saved[key]};},set:async data=>{if(storageFails)throw Error('unavailable');Object.assign(saved,data);}}},
    runtime:{onMessage:{addListener(){}},getURL:x=>x,getManifest:()=>({version}),reload(){assert.equal(saved.scoutUpdateReloadAttempt,marker.version,'persist guard before reload');reloads++;}},
    alarms:{onAlarm:{addListener(f){listener=f;}},create(){}}
  }};
  vm.runInNewContext(code,sandbox);
  return {counts:()=>({reloads,fetches}),check:()=>listener({name:'scout-local-update'}),compare:sandbox.compareScoutVersions};
}
(async()=>{
  const old=worker();await tick();old.check();await tick();assert.equal(old.counts().reloads,0);
  for(const marker of [{ready:false,version:'0.6.2'},{ready:true,version:'0.6.1'},{ready:true,version:'0.6.1.0'},{ready:true,version:'broken'},{ready:true,version:'999999.1.1'},new Error('offline')]){
    const x=worker({marker});await tick();assert.equal(x.counts().reloads,0);
  }
  const saved={};const options={marker:{ready:true,version:'0.6.2'},saved};
  const newer=worker(options);newer.check();newer.check();await tick();assert.equal(newer.counts().reloads,1);assert.equal(newer.counts().fetches,1,'concurrent checks coalesce');
  newer.check();await tick();assert.equal(newer.counts().reloads,1);
  const restarted=worker(options);await tick();assert.equal(restarted.counts().reloads,0);
  const next=worker({...options,marker:{ready:true,version:'0.6.3'}});await tick();assert.equal(next.counts().reloads,1,'new target remains eligible');
  const unavailable=worker({...options,saved:{},storageFails:true});await tick();assert.equal(unavailable.counts().reloads,0);
  for(const [a,b,result] of [['0.6.10','0.6.9',1],['1.0.0','0.99.99',1],['0.6.1','0.6.1.0',0],['0.6.1.1','0.6.1',1],['0.6.0','0.6.1',-1],['invalid','0.6.1',null]])assert.equal(old.compare(a,b),result);
  console.log('PASS updater regression: stale/same/incomplete/invalid/offline markers; numeric versions; persisted attempt across worker restarts; concurrency; storage fail-closed; next target');
})().catch(error=>{console.error(error);process.exitCode=1;});

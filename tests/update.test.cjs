const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
(async()=>{
  let reloads=0,listener;
  const sandbox={fetch:async()=>({ok:true,json:async()=>({ready:true,version:'0.5.3'})}),chrome:{sidePanel:{setPanelBehavior:()=>Promise.resolve()},runtime:{onMessage:{addListener(){}},getURL:x=>x,getManifest:()=>({version:'0.5.2'}),reload(){reloads++;}},alarms:{onAlarm:{addListener(f){listener=f;}},create(){}}}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../service-worker.js'),'utf8'),sandbox);
  await new Promise(r=>setTimeout(r,10));assert.equal(reloads,1);
  sandbox.fetch=async()=>({ok:true,json:async()=>({ready:false,version:'0.5.3'})});listener({name:'scout-local-update'});
  await new Promise(r=>setTimeout(r,10));assert.equal(reloads,1);
  sandbox.fetch=async()=>({ok:true,json:async()=>({ready:true,version:'0.5.2'})});listener({name:'scout-local-update'});
  await new Promise(r=>setTimeout(r,10));assert.equal(reloads,1);
  sandbox.fetch=async()=>{throw Error('offline')};listener({name:'scout-local-update'});
  await new Promise(r=>setTimeout(r,10));assert.equal(reloads,1);
  console.log('PASS 4 reload checks: new version, transaction lock, same version, absent marker');
})().catch(e=>{console.error(e);process.exitCode=1;});

const test=require('node:test'),assert=require('node:assert/strict');
const {createClient}=require('../extension/cloud-auth.js');
function setup(responses=[],clock=100000){
  let saved={},calls=[],levels=[];
  const storage={setAccessLevel:async x=>levels.push(x.accessLevel),set:async x=>Object.assign(saved,x),get:async key=>({[key]:saved[key]}),remove:async key=>{delete saved[key];}};
  const client=createClient({storage,now:()=>clock,fetch:async(url,options)=>{calls.push({url,options});const response=responses.shift();if(response instanceof Error)throw response;return Response.json(response?.body||{},{status:response?.status||200});}});
  return {client,calls,levels,get saved(){return saved;}};
}
const login={status:200,body:{access_token:'dummy.user.token',refresh_token:'must-not-persist',expires_in:3600,user:{email_confirmed_at:'2026-11-05',email:'test@example.test'}}};
test('password goes only to fixed Supabase Auth; session contains no password, refresh token or profile',async()=>{
  const x=setup([login]);await x.client.signIn(' test@example.test ','private-test-password');
  assert.equal(x.calls.length,1);assert.equal(x.calls[0].url,'https://ydhnzqeornndahprhbdl.supabase.co/auth/v1/token?grant_type=password');
  assert.deepEqual(JSON.parse(x.calls[0].options.body),{email:'test@example.test',password:'private-test-password'});
  assert.deepEqual(x.saved,{scoutCloudSession:{accessToken:'dummy.user.token',expiresAt:3700000}});
  assert.ok(x.levels.every(x=>x==='TRUSTED_CONTEXTS'));assert.equal(x.calls[0].options.credentials,'omit');assert.equal(x.calls[0].options.redirect,'error');
});
test('connection probe carries only empty JSON and reports auth separately from AI readiness',async()=>{
  const x=setup([login,{status:503,body:{code:'AI_NOT_CONFIGURED'}}]);await x.client.signIn('test@example.test','password');
  assert.deepEqual(await x.client.check(),{authenticated:true,analysisAvailable:false,configurationEnabled:false});
  assert.equal(x.calls[1].options.body,'{}');assert.equal(x.calls[1].options.headers.Authorization,'Bearer dummy.user.token');
  assert.ok(!x.calls.some(x=>x.url.includes('groq.com')));
});
test('configured provider does not make client claim quota or analysis readiness',async()=>{
  const x=setup([login,{status:400,body:{code:'CONSENT_REQUIRED'}}]);await x.client.signIn('test@example.test','password');assert.equal((await x.client.check()).analysisAvailable,false);
});
test('expired/missing sessions never issue network probe',async()=>{
  const x=setup();await assert.rejects(x.client.check(),e=>e.code==='LOGIN_REQUIRED');assert.equal(x.calls.length,0);
});
test('invalid session is cleared; unapproved account remains blocked',async()=>{
  const x=setup([login,{status:401,body:{code:'LOGIN_REQUIRED'}}]);await x.client.signIn('test@example.test','password');await assert.rejects(x.client.check(),e=>e.code==='LOGIN_REQUIRED');assert.deepEqual(x.saved,{});
  const y=setup([login,{status:403,body:{code:'USER_NOT_ALLOWED'}}]);await y.client.signIn('test@example.test','password');await assert.rejects(y.client.check(),e=>e.code==='USER_NOT_ALLOWED');
});
test('upstream error body is never exposed; network failure has no retry',async()=>{
  const x=setup([{status:400,body:{message:'private-upstream-detail'}}]);await assert.rejects(x.client.signIn('test@example.test','password'),e=>e.code==='AUTH_FAILED'&&!e.message.includes('private-upstream-detail'));
  const y=setup([new Error('private-upstream-detail')]);await assert.rejects(y.client.signIn('test@example.test','password'),e=>e.code==='NETWORK_UNAVAILABLE');assert.equal(y.calls.length,1);
});
test('logout removes this session; unavailable trusted storage fails closed',async()=>{
  const x=setup([login]);await x.client.signIn('test@example.test','password');await x.client.signOut();assert.deepEqual(x.saved,{});
  const y=createClient({fetch:()=>{throw Error('must not call');},storage:null});await assert.rejects(y.signIn('test@example.test','password'),e=>e.code==='SESSION_UNAVAILABLE');
});

test('diagnostics are authenticated GET requests without review payload or automatic inference',async()=>{
 const x=setup([login,{body:{ok:true,quota:{enabled:false}}},{body:{ok:true,providerConnection:'verified',modelAvailable:true}}]);await x.client.signIn('test@example.test','password');await x.client.diagnostic('status');await x.client.diagnostic('provider-check');
 for(const request of x.calls.slice(1)){assert.equal(request.options.method,'GET');assert.equal(request.options.body,undefined);assert.equal(request.options.headers.Authorization,'Bearer dummy.user.token');assert.ok(request.url.startsWith('https://ydhnzqeornndahprhbdl.supabase.co/functions/v1/scout-ai/'));}
 assert.equal(x.calls.length,3);await assert.rejects(x.client.diagnostic('analyze'),e=>e.code==='BACKEND_UNAVAILABLE');assert.equal(x.calls.length,3);
});
test('diagnostic401 clears session; failures never expose upstream body',async()=>{
 const x=setup([login,{status:401,body:{private:'must-not-echo'}}]);await x.client.signIn('test@example.test','password');await assert.rejects(x.client.diagnostic('status'),e=>e.code==='LOGIN_REQUIRED');assert.deepEqual(x.saved,{});
 const y=setup([login,{status:502,body:{private:'must-not-echo'}}]);await y.client.signIn('test@example.test','password');await assert.rejects(y.client.diagnostic('provider-check'),e=>e.code==='BACKEND_UNAVAILABLE'&&!e.message.includes('must-not-echo'));
});

test('provider errors show safe backend HTTP/code separately from login, never arbitrary body text',async()=>{
 const x=setup([login,{status:502,body:{code:'PROVIDER_UNAVAILABLE',private:'private credential never echo'}}]);await x.client.signIn('test@example.test','password');await assert.rejects(x.client.diagnostic('provider-check'),e=>e.code==='PROVIDER_UNAVAILABLE'&&e.httpStatus===502&&e.message.includes('HTTP backend 502')&&!e.message.includes('private credential'));assert.ok(x.saved.scoutCloudSession,'provider failure must not clear a valid login');
 const y=setup([login,{status:502,body:{code:'PROVIDER_AUTH_REJECTED',providerHttpStatus:401}}]);await y.client.signIn('test@example.test','password');await assert.rejects(y.client.diagnostic('provider-check'),e=>e.providerHttpStatus===401&&e.message.includes('HTTP Groq 401'));
 const z=setup([login,{status:502,body:{code:'private credential never echo',providerHttpStatus:'secret'}}]);await z.client.signIn('test@example.test','password');await assert.rejects(z.client.diagnostic('provider-check'),e=>e.code==='BACKEND_UNAVAILABLE'&&e.providerHttpStatus===null&&!e.message.includes('private credential'));
});

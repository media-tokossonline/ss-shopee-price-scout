import test from 'node:test';
import assert from 'node:assert/strict';
import {createHandler,validate,MODEL,validateOutput,providerBody} from '../supabase/functions/scout-ai/core.mjs';
const origin='chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const review={id:'R1',text:'Tekstur ringan tetapi kemasan mudah bocor',rating:4};
const payload={requestId:'11111111-1111-4111-8111-111111111111',consent:true,reviews:[review]};
const request=(body=payload,headers={})=>new Request('https://example.test/scout-ai',{method:'POST',headers:{Origin:origin,Authorization:'Bearer user.token','Content-Type':'application/json',...headers},body:JSON.stringify(body)});
function setup(overrides={}) {
  let calls=0,reserved=0,finished=0;
  const deps={origins:[origin],enabled:true,providerKey:'test-key-not-a-credential',authenticate:async()=>({id:'user-1',email_confirmed_at:'2026-11-05'}),authorized:async()=>true,reserve:async()=>{reserved++;},finish:async()=>{finished++;},fetch:async(url,options)=>{calls++;assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');assert.equal(JSON.parse(options.body).model,MODEL);return Response.json({choices:[{message:{content:JSON.stringify({summary:'Keluhan kemasan pada sampel.',groups:[{kind:'complaint',theme:'Kemasan',evidenceIds:['R1'],suggestion:'Uji perlindungan kemasan.'}]})}}]});},...overrides};
  return {run:createHandler(deps),counts:()=>({calls,reserved,finished})};
}
test('authenticated allowed user receives evidence-backed output; code counts samples',async()=>{const x=setup();const r=await x.run(request());assert.equal(r.status,200);const out=await r.json();assert.equal(out.sampleCount,1);assert.equal(out.groups[0].count,1);assert.equal(x.counts().calls,1);});
test('Origin alone cannot authenticate',async()=>{const x=setup();assert.equal((await x.run(request(payload,{Authorization:''}))).status,401);assert.equal(x.counts().calls,0);});
test('invalid session is rejected before provider',async()=>{const x=setup({authenticate:async()=>null});assert.equal((await x.run(request())).status,401);assert.equal(x.counts().calls,0);});
test('valid unapproved user rejected',async()=>{const x=setup({authorized:async()=>false});assert.equal((await x.run(request())).status,403);assert.equal(x.counts().reserved,0);});
test('foreign Origin cannot use even a valid session',async()=>{const x=setup();assert.equal((await x.run(request(payload,{Origin:'https://attacker.test'}))).status,403);assert.equal(x.counts().calls,0);});
test('missing Origin still requires authentication',async()=>{const x=setup();const req=request();req.headers.delete('Origin');req.headers.delete('Authorization');assert.equal((await x.run(req)).status,401);});
test('AI defaults closed without explicit enablement',async()=>{const x=setup({enabled:false});assert.equal((await x.run(request())).status,503);assert.equal(x.counts().calls,0);});

test('empty login probe cannot reserve or infer whether configuration is enabled or disabled',async()=>{for(const enabled of [true,false]){const x=setup({enabled});const r=await x.run(request({}));assert.equal(r.status,enabled?400:503);assert.equal((await r.json()).code,enabled?'CONSENT_REQUIRED':'AI_NOT_CONFIGURED');assert.deepEqual(x.counts(),{calls:0,reserved:0,finished:0});}});
test('credentials and office fields rejected by schema',()=>{for(const field of ['hpp','cookie','officeData','apiKey'])assert.throws(()=>validate({...payload,[field]:'private'}));});
test('personal text and oversized reviews rejected',()=>{for(const text of ['email me buyer@example.test','hubungi 081234567890','a'.repeat(301)])assert.throws(()=>validate({...payload,reviews:[{...review,text}]}));});
test('consent and sample bounds enforced',()=>{assert.throws(()=>validate({...payload,consent:false}));assert.throws(()=>validate({...payload,reviews:[]}));});
test('provider 429 stops without fallback or retry',async()=>{let count=0;const x=setup({fetch:async()=>{count++;return new Response('',{status:429});}});const r=await x.run(request());assert.equal(r.status,429);assert.equal((await r.json()).retryAutomatically,false);assert.equal(count,1);});
test('budget failure cannot trigger inference',async()=>{const x=setup({reserve:async()=>{throw Error('database unavailable');}});assert.equal((await x.run(request())).status,503);assert.equal(x.counts().calls,0);});
test('invented review references rejected',()=>{assert.throws(()=>validateOutput(JSON.stringify({summary:'x',groups:[{kind:'strength',theme:'x',evidenceIds:['R999'],suggestion:'x'}]}),[review]));});
test('provider route/model/tools cannot be selected by client',()=>{assert.throws(()=>validate({...payload,model:'paid-model'}));const body=providerBody([review]);assert.equal(body.model,MODEL);assert.equal(body.tools,undefined);});
test('allowed preflight is credential-free but cannot call provider',async()=>{const x=setup();const r=await x.run(new Request('https://example.test',{method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization, content-type'}}));assert.equal(r.status,204);assert.equal(r.headers.get('Access-Control-Allow-Origin'),origin);assert.equal(x.counts().calls,0);});
test('unknown preflight header rejected',async()=>{const x=setup();assert.equal((await x.run(new Request('https://example.test',{method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'x-unapproved'}}))).status,403);});

test('authenticated status reports internal gates without inference or provider quota claims',async()=>{
const x=setup({enabled:false,quotaStatus:async()=>({ok:true,enabled:false,freeConfirmationValid:false,requestsToday:0,source:'internal_ledger_not_provider_quota'})});
const r=await x.run(new Request('https://example.test/scout-ai/status',{headers:{Origin:origin,Authorization:'Bearer user.token'}}));assert.equal(r.status,200);const out=await r.json();assert.equal(out.environmentEnabled,false);assert.equal(out.quota.enabled,false);assert.equal(out.providerConnection,'not_checked');assert.equal(out.providerRemainingQuota,'unknown');assert.deepEqual(x.counts(),{calls:0,reserved:0,finished:0});
});
test('missing ledger status fails closed instead of reporting ready',async()=>{
const x=setup({quotaStatus:async()=>null});const r=await x.run(new Request('https://example.test/scout-ai/status',{headers:{Authorization:'Bearer user.token'}}));assert.equal(r.status,503);assert.equal((await r.json()).code,'BUDGET_UNAVAILABLE');assert.equal(x.counts().calls,0);
});
test('provider diagnostic only calls GET models, never inference, and does not expose catalog data',async()=>{
let calls=0;const x=setup({enabled:false,fetch:async(url,options)=>{calls++;assert.equal(url,'https://api.groq.com/openai/v1/models');assert.equal(options.method,'GET');assert.equal(options.body,undefined);return Response.json({data:[{id:MODEL,private_detail:'must-not-echo'}],private_detail:'must-not-echo'});}});
const r=await x.run(new Request('https://example.test/scout-ai/provider-check',{headers:{Authorization:'Bearer user.token'}}));assert.equal(r.status,200);const out=await r.json();assert.equal(out.modelAvailable,true);assert.equal(out.inferenceTested,false);assert.equal(out.freeTierVerifiedByProvider,false);assert.equal(JSON.stringify(out).includes('must-not-echo'),false);assert.equal(calls,1);assert.equal(x.counts().reserved,0);
});
test('diagnostics require verified authentication and membership',async()=>{
for(const route of ['status','provider-check'])for(const overrides of [{authenticate:async()=>null},{authorized:async()=>false}]){const x=setup(overrides);const r=await x.run(new Request('https://example.test/scout-ai/'+route,{headers:{Authorization:'Bearer user.token'}}));assert.ok([401,403].includes(r.status));assert.equal(x.counts().calls,0);}
});
test('provider diagnostic quota error stops after one request without retry',async()=>{
let calls=0;const x=setup({fetch:async()=>{calls++;return new Response('',{status:429});}});const r=await x.run(new Request('https://example.test/scout-ai/provider-check',{headers:{Authorization:'Bearer user.token'}}));assert.equal(r.status,429);assert.equal((await r.json()).retryAutomatically,false);assert.equal(calls,1);
});

test('provider HTTP errors preserve only status and fixed codes, never read upstream error body',async()=>{
 for(const [status,code] of [[401,'PROVIDER_AUTH_REJECTED'],[403,'PROVIDER_ACCESS_DENIED'],[429,'PROVIDER_RATE_LIMITED'],[500,'PROVIDER_UNAVAILABLE']]){
 let calls=0;const x=setup({fetch:async()=>{calls++;return {ok:false,status,json(){throw Error('must not read');},text(){throw Error('must not read');}};}});
 const r=await x.run(new Request('https://example.test/scout-ai/provider-check',{headers:{Authorization:'Bearer user.token'}}));const data=await r.json();assert.equal(data.code,code);assert.equal(data.providerHttpStatus,status);assert.equal(data.stage,'provider_catalog');assert.equal(data.retryAutomatically,false);assert.equal(calls,1);assert.deepEqual(x.counts(),{calls:0,reserved:0,finished:0});
 }
});
test('provider timeout and network failure are distinct without echoing private exceptions',async()=>{
 for(const [name,code] of [['TimeoutError','PROVIDER_TIMEOUT'],['TypeError','PROVIDER_CONNECTION_FAILED']]){const error=new Error('private detail must never echo');error.name=name;const x=setup({fetch:async()=>{throw error;}});const r=await x.run(new Request('https://example.test/scout-ai/provider-check',{headers:{Authorization:'Bearer user.token'}}));assert.equal(r.status,503);const data=await r.json();assert.equal(data.code,code);assert.ok(!JSON.stringify(data).includes('private detail'));}
});
test('invalid provider catalog JSON and null entries report format error with HTTP200',async()=>{
 for(const response of [new Response('not JSON',{status:200}),Response.json({data:[null]})]){const x=setup({fetch:async()=>response});const r=await x.run(new Request('https://example.test/scout-ai/provider-check',{headers:{Authorization:'Bearer user.token'}}));assert.equal(r.status,502);const data=await r.json();assert.equal(data.code,'INVALID_PROVIDER_CATALOG');assert.equal(data.providerHttpStatus,200);}
});

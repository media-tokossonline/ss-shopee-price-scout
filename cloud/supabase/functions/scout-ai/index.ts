import { createClient } from 'npm:@supabase/supabase-js@2';
import { createHandler, Fault } from './core.mjs';
const url=Deno.env.get('SUPABASE_URL')!;
const admin=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
async function rpc(name:string,args:Record<string,unknown>) {
  const {data,error}=await admin.rpc(name,args);
  if(error)throw new Fault(503,'BUDGET_UNAVAILABLE');
  return data;
}
Deno.serve(createHandler({
  origins:(Deno.env.get('SCOUT_ALLOWED_ORIGINS')||'').split(',').map(x=>x.trim()).filter(Boolean),
  enabled:Deno.env.get('SCOUT_AI_ENABLED')==='true',
  providerKey:Deno.env.get('GROQ_API_KEY'),
  authenticate:async(auth:string)=>{
    const {data,error}=await admin.auth.getUser(auth.slice(7));
    return error?null:data.user;
  },
  authorized:async(userId:string)=>await rpc('scout_ai_allowed',{p_user:userId})===true,
  quotaStatus:async(userId:string)=>await rpc('scout_ai_status',{p_user:userId}),
  reserve:async(userId:string,requestId:string,tokens:number)=>{
    const result=await rpc('scout_ai_reserve',{p_user:userId,p_request:requestId,p_tokens:tokens});
    if(!result?.ok)throw new Fault(result?.code==='USER_NOT_ALLOWED'?403:429,result?.code||'BUDGET_BLOCKED');
  },
  finish:async(requestId:string,status:string)=>{await rpc('scout_ai_finish',{p_request:requestId,p_status:status});},
  fetch:globalThis.fetch.bind(globalThis),
}));

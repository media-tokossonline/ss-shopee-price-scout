/* Bounded DOM-only scan. No Shopee API, login bypass or pagination. */
(function(root){
  'use strict';
  async function scan(deps,{maxSteps=45,maxMs=60000,maxItems=150}={}){
    const items=new Map(),started=deps.now(),original=deps.position();
    let reason='step_limit',stable=0,lastSize=-1,lastHeight=-1,steps=0;
    const candidates=new Map();
    const canonical=value=>{const m=String(value||'').match(/(?:-i\.|\/product\/)(\d+)[./](\d+)/);return m?m[1]+'.'+m[2]:String(value||'').split(/[?#]/)[0];};
    const diagnostics=()=>{const reasons={};let rejected=0;for(const reason of candidates.values()){if(reason){rejected++;reasons[reason]=(reasons[reason]||0)+1;}}return {found:candidates.size,parsed:candidates.size-rejected,rejected,reasons};};
    try{
      if(deps.stopReason())return {items:[],reason:deps.stopReason(),steps};
      deps.scroll(0);await deps.wait();
      for(;steps<maxSteps;steps++){
        const stopped=deps.stopReason();if(stopped){reason=stopped;break;}
        if(deps.now()-started>=maxMs){reason='time_limit';break;}
        const batch=deps.collect();
        for(const entry of batch.diagnostics?.entries||[]){if(!candidates.has(entry.key)||!entry.reason)candidates.set(entry.key,entry.reason||'');}
        for(const item of batch){
          const key=canonical(item.url||item.id);if(!key)continue;
          if(!items.has(key)&&items.size>=maxItems){reason='item_limit';break;}
          items.set(key,item);if(!batch.diagnostics)candidates.set(key,'');
        }
        deps.onProgress?.({items:[...items.values()],diagnostics:diagnostics(),steps});
        if(reason==='item_limit'||items.size>=maxItems){reason='item_limit';break;}
        const {top,height,viewport}=deps.position();
        const bottom=top+viewport>=height-8;
        stable=bottom&&items.size===lastSize&&height===lastHeight?stable+1:0;
        if(stable>=3&&(items.size||deps.now()-started>=8000)){reason='bottom_observed';break;}
        lastSize=items.size;lastHeight=height;
        const next=Math.min(Math.max(0,height-viewport),top+Math.max(100,viewport*.8));
        deps.scroll(next);await deps.wait();
      }
    }catch(error){if(!items.size)throw error;reason='collect_error';}finally{if(deps.samePage())deps.scroll(original.top);}
    if(!items.size&&reason==='bottom_observed')reason=candidates.size?'all_rejected':'no_cards';
    return {items:[...items.values()],reason,steps,diagnostics:diagnostics()};
  }
  root.ScoutPageScan={scan};
  if(typeof module!=='undefined')module.exports={scan};
})(globalThis);

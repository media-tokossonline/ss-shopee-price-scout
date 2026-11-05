/* Bounded DOM-only scan. No Shopee API, login bypass or pagination. */
(function(root){
  'use strict';
  async function scan(deps,{maxSteps=45,maxMs=60000,maxItems=150}={}){
    const items=new Map(),started=deps.now(),original=deps.position();
    let reason='step_limit',stable=0,lastSize=-1,lastHeight=-1,steps=0;
    try{
      if(deps.stopReason())return {items:[],reason:deps.stopReason(),steps};
      deps.scroll(0);await deps.wait();
      for(;steps<maxSteps;steps++){
        const stopped=deps.stopReason();if(stopped){reason=stopped;break;}
        if(deps.now()-started>=maxMs){reason='time_limit';break;}
        for(const item of deps.collect()){
          const key=item.url||item.id;if(!key)continue;
          if(!items.has(key)&&items.size>=maxItems){reason='item_limit';break;}
          items.set(key,item);
        }
        if(reason==='item_limit'||items.size>=maxItems){reason='item_limit';break;}
        const {top,height,viewport}=deps.position();
        const bottom=top+viewport>=height-8;
        stable=bottom&&items.size===lastSize&&height===lastHeight?stable+1:0;
        if(stable>=3){reason='bottom_observed';break;}
        lastSize=items.size;lastHeight=height;
        const next=Math.min(Math.max(0,height-viewport),top+Math.max(100,viewport*.8));
        deps.scroll(next);await deps.wait();
      }
    }finally{if(deps.samePage())deps.scroll(original.top);}
    if(!items.size&&reason==='bottom_observed')reason='no_cards';
    return {items:[...items.values()],reason,steps};
  }
  root.ScoutPageScan={scan};
  if(typeof module!=='undefined')module.exports={scan};
})(globalThis);

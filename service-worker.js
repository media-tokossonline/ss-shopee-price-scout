chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});

const normalize = (s) => String(s || '').trim().toLocaleLowerCase('id-ID').replace(/\s+/g, ' ');
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== 'ss-scout-add-offer') return;
  chrome.storage.local.get('scoutState', ({ scoutState }) => {
    const state = scoutState || {};
    const incoming = message.offer || {};
    const keyword = String(state.marketKeyword || '').trim();
    const price = Number(incoming.price);
    const qty = Number(incoming.qty);
    if (!keyword) { sendResponse({ok:false,error:'Isi kata kunci produk pada panel dahulu.'}); return; }
    if (!incoming.name || !Number.isFinite(price) || price <= 0 || !Number.isInteger(qty) || qty < 1) {
      sendResponse({ok:false,error:'Nama, harga, dan jumlah pcs listing harus valid.'}); return;
    }
    let url = '';
    try {
      const parsed = new URL(String(incoming.url || ''));
      if (parsed.protocol === 'https:' && /(^|\.)shopee\.co\.id$/i.test(parsed.hostname)) url = parsed.href;
    } catch {}
    const item = {
      id: `${normalize(keyword)}|${url || incoming.name}|${price}`,
      store: String(incoming.store || 'Listing Shopee').slice(0, 100),
      name: String(incoming.name || '').slice(0, 220),
      price,
      url,
      sales: String(incoming.sales || '').slice(0, 70),
      variant: String(incoming.variant || '').slice(0, 120),
      qty,
      researchKeyword: keyword,
      sourcePage: String(sender.tab?.url || '').slice(0, 500),
      included: Boolean(incoming.confirmed),
      capturedAt: Date.now()
    };
    const items = Array.isArray(state.marketItems) ? state.marketItems : [];
    const duplicate = items.some(x => x.id === item.id);
    const next = {
      ...state,
      marketItems: duplicate ? items : [item, ...items],
      updatedBy: 'content',
      updatedAt: Date.now()
    };
    chrome.storage.local.set({scoutState: next}, () => {
      sendResponse({ok:true,duplicate,included:item.included});
    });
  });
  return true;
});

// Local helper marks a complete transaction; never download remote code here.
function compareScoutVersions(left,right) {
  const parse=value=>typeof value==='string'&&/^\d+\.\d+\.\d+(?:\.\d+)?$/.test(value)
    ? value.split('.').map(Number) : null;
  const a=parse(left),b=parse(right);
  if(!a||!b||[...a,...b].some(x=>!Number.isInteger(x)||x>65535))return null;
  for(let i=0;i<4;i++)if((a[i]||0)!==(b[i]||0))return (a[i]||0)>(b[i]||0)?1:-1;
  return 0;
}
let scoutUpdateChecking=false;
async function checkLocalScoutUpdate() {
  if(scoutUpdateChecking)return;
  scoutUpdateChecking=true;
  try {
    const response=await fetch(chrome.runtime.getURL('.scout-ready.json'),{cache:'no-store'});
    if(!response.ok)return;
    const marker=await response.json();
    if(marker.ready!==true||compareScoutVersions(marker.version,chrome.runtime.getManifest().version)!==1)return;
    const key='scoutUpdateReloadAttempt';
    const previous=await chrome.storage.local.get(key);
    if(previous[key]===marker.version)return;
    // Persist before reload so a stale future marker cannot loop after restart.
    await chrome.storage.local.set({[key]:marker.version});
    chrome.runtime.reload();
  } catch { /* Missing/incomplete update or storage unavailable: do not reload. */ }
  finally { scoutUpdateChecking=false; }
}
chrome.alarms.onAlarm.addListener(alarm=>{if(alarm.name==='scout-local-update')checkLocalScoutUpdate();});
chrome.alarms.create('scout-local-update',{periodInMinutes:1});
checkLocalScoutUpdate();

chrome.sidePanel.setPanelBehavior({openPanelOnActionClick:true}).catch(()=>{});
chrome.runtime.onMessage.addListener((m,sender,reply)=>{
 if(m?.type==='intel:open'&&sender.tab){chrome.sidePanel.open({tabId:sender.tab.id}).catch(()=>{});return;}
 if(m?.type!=='intel:read'||sender.tab||sender.url!==chrome.runtime.getURL('panel.html'))return;
 (async()=>{try{const tab=await chrome.tabs.get(m.tabId),u=new URL(tab.url);if(u.protocol!=='https:'||!['shopee.co.id','www.shopee.co.id'].includes(u.hostname))throw Error('Aktifkan tab Shopee dahulu.');const data=await chrome.tabs.sendMessage(tab.id,{type:'intel:collect',kind:m.kind});reply({ok:true,data});}catch{reply({ok:false,error:'Halaman/script belum siap. Refresh tab Shopee, tunggu hasil tampil lalu ulangi.'});}})();return true;
});

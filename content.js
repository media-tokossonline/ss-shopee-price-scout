(() => {
  'use strict';
  if (window.__ssPriceScoutLoaded) return;
  window.__ssPriceScoutLoaded = true;

  const SELECTORS = [
    '[data-sqe="item"]',
    'li.shopee-search-item-result__item',
    'li[class*="search-item-result"]',
    '[class*="product-card"]',
    'a[href*="-i."]',
    'a[href*="/product/"]'
  ].join(',');
  let config = {ownStoreUrl:'https://shopee.co.id/tokossonlineshop',qty:1,feeLow:28,feeHigh:30,feeOps:0,feeAffiliate:0,fixedCost:0,hpp:null,variant:'',productName:'',tiers:[],specialValue:0,specialType:'PERSEN',specialMin:0,specialMax:0};
  let active = null, hideTimer = null;
  chrome.storage.local.get('scoutState',r=>{if(r.scoutState)config={...config,...r.scoutState};});
  chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes.scoutState?.newValue)config={...config,...changes.scoutState.newValue};});

  const money=n=>Number.isFinite(Number(n))?'Rp '+Math.round(Number(n)).toLocaleString('id-ID'):'—';
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm=s=>String(s??'').trim().toLocaleLowerCase('id-ID').replace(/\s+/g,' ');
  const parsePrice=(text)=>{
    const t=String(text||'').replace(/\s+/g,' ');
    const rb=t.match(/(?:Rp\.?\s*)?(\d+(?:[.,]\d+)?)\s*(rb|ribu|k)\b/i);
    if(rb)return Math.round(Number(rb[1].replace(',','.'))*1000);
    const explicit=t.match(/Rp\.?\s*([\d.,]+)/i);
    if(explicit){const digits=explicit[1].replace(/[^\d]/g,'');return digits?Number(digits):0;}
    const formatted=t.match(/(?:^|\s)(\d{1,3}(?:[.,]\d{3})+)(?:\s|$)/);
    if(formatted){const digits=formatted[1].replace(/[^\d]/g,'');return digits?Number(digits):0;}
    return 0;
  };
  const visible=(el)=>Boolean(el&&el.getClientRects&&el.getClientRects().length);
  const getPrice=(card)=>{
    const preferred=[...card.querySelectorAll('[data-sqe="price"],[class*="price"],[class*="Price"]')].filter(visible);
    for(const el of preferred){const p=parsePrice(el.textContent);if(p>0)return p;}
    const m=String(card.innerText||'').match(/Rp\.?\s*[\d.,]+(?:\s*(?:rb|ribu|k))?/i);return m?parsePrice(m[0]):0;
  };
  const getName=(card)=>{
    const candidates=[
      ...card.querySelectorAll('[data-sqe="name"]'),
      ...card.querySelectorAll('[class*="item-name"],[class*="product-name"],[class*="line-clamp"]'),
      ...card.querySelectorAll('[class*="name"]'),
      ...card.querySelectorAll('a[title]'),
      ...card.querySelectorAll('img[alt]')
    ];
    for(const el of candidates){const value=(el.getAttribute('alt')||el.getAttribute('title')||el.textContent||'').trim().replace(/\s+/g,' ');const genericImage=el.tagName==='IMG'&&/^(custom-overlay|flag-label|.*-label|image|product image)$/i.test(value);if(!genericImage&&value.length>5&&value.length<220&&!/^(Rp\s*)?[\d.,]+$/.test(value))return value;}
    const a=card.matches('a')?card:card.querySelector('a[href]');
    const txt=(a?.innerText||'').trim().replace(/\s+/g,' ');
    if(txt&&txt.length<220)return txt;
    return '';
  };
  const getUrl=(card)=>{
    const a=(card.matches('a[href]')?card:null)||card.querySelector('a[href*="-i."],a[href*="/product/"],a[href]');
    try{return new URL(a?.getAttribute('href')||location.href,location.href).href;}catch{return location.href;}
  };
  const getStore=(card)=>{
    for(const el of card.querySelectorAll('[class*="shop-name"],[class*="seller-name"],[data-sqe*="shop"]')){
      const value=(el.textContent||'').trim().replace(/\s+/g,' ');
      if(value.length>1&&value.length<100)return value;
    }
    return '';
  };
  const readCard=(card)=>{
    if(!card||card===document.documentElement||card===document.body)return null;
    const name=getName(card),price=getPrice(card);
    if(!name||!price)return null;
    const image=card.querySelector('img[src],img[data-src]');
    const salesMatch=String(card.innerText||'').match(/([\d.,]+\s*(?:rb|ribu|k|jt|juta)?\+?)\s*terjual/i);
    return {name:name.slice(0,220),store:getStore(card),price,url:getUrl(card),image:image?.currentSrc||image?.src||image?.getAttribute('data-src')||'',sales:salesMatch?salesMatch[1].trim()+' terjual'+(/terjual\s*\/\s*(bln|bulan|mo)/i.test(card.innerText||'')?'/Bln':/30\s*(hari|days)|per bulan|bulan ini/i.test(card.innerText||'')?' · periode tidak boleh dianggap total':''):'',sourcePage:location.href};
  };
  const findCard=(node)=>{
    let el=node instanceof Element?node:node?.parentElement;
    for(let i=0;el&&i<9;i++,el=el.parentElement){
      if(el===document.body||el===document.documentElement||el===host)return null;
      const data=readCard(el);
      if(data)return {el,data};
    }
    const marked=node?.closest?.(SELECTORS);
    if(marked){const data=readCard(marked);if(data)return {el:marked,data};}
    return null;
  };
  const voucherPay=(price)=>{
    const tiers=Array.isArray(config.tiers)?config.tiers:[];
    const t=tiers.filter(x=>Number(x.min)>=0&&Number(x.percent)>0&&price>=Number(x.min)).sort((a,b)=>Number(b.min)-Number(a.min))[0];
    let shop=0;if(t){shop=price*Number(t.percent)/100;if(Number(t.max)>0)shop=Math.min(shop,Number(t.max));shop=Math.min(price,shop);}
    const value=Number(config.specialValue)||0,min=Number(config.specialMin)||0,max=Number(config.specialMax)||0;
    let special=0;if(value>0&&price>=min){special=config.specialType==='PERSEN'?price*value/100:value;if(config.specialType==='PERSEN'&&max>0)special=Math.min(special,max);special=Math.min(Math.max(0,price-shop),special);}
    return Math.max(0,price-shop-special);
  };
  const estimate=(price)=>{
    const q=Math.max(1,Number(config.qty)||1),fixed=Math.max(0,Number(config.fixedCost)||0),buyer=voucherPay(price);
    const rawLow=config.feeLow===null||config.feeLow===''?28:Number(config.feeLow);
    const rawHigh=config.feeHigh===null||config.feeHigh===''?30:Number(config.feeHigh);
    const extra=Number(config.feeOps||0)+Number(config.feeAffiliate||0);
    const minFee=Math.max(0,Math.min(100,Math.min(rawLow,rawHigh)+extra));
    const maxFee=Math.max(0,Math.min(100,Math.max(rawLow,rawHigh)+extra));
    const hpp=Number(config.hpp);
    if(config.hpp!==null&&config.hpp!==''&&Number.isFinite(hpp)&&hpp>=0){
      const total=hpp*q+fixed;
      return {kind:'profit',low:price*(1-maxFee/100)-total,high:price*(1-minFee/100)-total,afterLow:buyer*(1-maxFee/100)-total,afterHigh:buyer*(1-minFee/100)-total,feeLow:minFee,feeHigh:maxFee,buyer,hpp,q,fixed};
    }
    return {kind:'ceiling',low:(buyer*(1-maxFee/100)-fixed)/q,high:(buyer*(1-minFee/100)-fixed)/q,feeLow:minFee,feeHigh:maxFee,buyer,q,fixed};
  };
  const storeMark=()=>{
    try{
      const current=new URL(location.href), base=config.baselineUrl?new URL(config.baselineUrl):null, own=config.ownStoreUrl?new URL(config.ownStoreUrl):null;
      const clean=p=>p.pathname.replace(/\/+$/,'');
      if(base&&current.origin===base.origin&&clean(current)===clean(base))return 'Toko acuan';
      if(own&&current.origin===own.origin&&clean(current)===clean(own))return 'Etalase Anda';
    }catch{}
    return 'Listing Shopee';
  };

  const host=document.createElement('div');
  host.id='ss-price-scout-hover';
  host.style.cssText='position:fixed;z-index:2147483647;display:none;left:0;top:0;pointer-events:auto;';
  const shadow=host.attachShadow({mode:'open'});
  shadow.innerHTML=`<style>
    *{box-sizing:border-box} .box{width:310px;background:#172330;color:#f4f7fa;border:1px solid #42515f;border-radius:12px;box-shadow:0 12px 38px #10182066;padding:12px;font:12px/1.42 "Segoe UI",Arial,sans-serif}
    .top{display:flex;justify-content:space-between;gap:9px;align-items:start}.brand{font-size:9px;letter-spacing:.1em;color:#ff9b70;font-weight:800}.badge{font-size:8px;color:#bdc9d4;border:1px solid #53616d;border-radius:12px;padding:3px 6px;white-space:nowrap}
    .name{font-size:12px;font-weight:800;margin-top:5px;max-height:36px;overflow:hidden}.price{font-size:19px;font-weight:800;margin-top:9px}.sales{font-size:9px;color:#acb8c4;margin-top:1px}.rule{border-top:1px solid #3d4c59;margin:10px 0}.hint{font-size:9px;color:#bdc8d2;line-height:1.5}.val{font-size:14px;color:#fff;font-weight:800;margin-top:3px}.form{display:grid;grid-template-columns:1fr 75px;gap:6px;margin-top:9px}.form input,.form select{width:100%;height:30px;background:#fff;border:0;border-radius:6px;padding:0 7px;font-size:10px;color:#23303c}.check{display:flex;align-items:center;gap:5px;color:#d0d8df;font-size:9px;margin-top:7px}.check input{accent-color:#f05a24}.btn{border:0;border-radius:7px;background:#f05a24;color:white;font-weight:800;font-size:10px;padding:8px 9px;margin-top:8px;width:100%;cursor:pointer}.status{font-size:9px;color:#b8c4cf;min-height:13px;margin-top:5px}.note{font-size:8px;color:#9eacb8;margin-top:8px}
  </style><div class="box" role="status"></div>`;
  const box=shadow.querySelector('.box');
  const place=(x,y)=>{host.style.display='block';const r=host.getBoundingClientRect();let left=x+14,top=y+14;if(left+r.width>innerWidth-8)left=x-r.width-14;if(top+r.height>innerHeight-8)top=innerHeight-r.height-8;host.style.left=Math.max(8,left)+'px';host.style.top=Math.max(8,top)+'px';};
  const show=(data,x,y)=>{
    if(!document.body.contains(host))document.body.appendChild(host);
    active=data;
    box.innerHTML=`<div class="brand">SS PRICE SCOUT</div><div class="name">${esc(data.name)}</div><div class="price">${money(data.price)}</div><div class="sales">Label terjual: ${esc(data.sales||'belum terbaca')} · penjualan 30 hari belum terverifikasi</div><div class="hint">Harga listing tanpa konversi. Atur HPP dan fee di panel.</div><button class="btn">Tambahkan ke daftar riset</button><div class="status" aria-live="polite"></div>`;
    const button=shadow.querySelector('.btn'),status=shadow.querySelector('.status');
    button.addEventListener('click',()=>{
      const keyword=String(config.marketKeyword||'').trim();
      if(!keyword){status.textContent='Isi kata kunci produk di panel sebelum menambah listing.';return;}
      const offer={store:data.store||storeMark(),name:data.name,price:data.price,url:data.url,sales:data.sales,qty:1,confirmed:false};
      chrome.runtime.sendMessage({type:'ss-scout-add-offer',offer},response=>{
        if(chrome.runtime.lastError){status.textContent='Belum tersimpan. Buka ulang panel ekstensi.';return;}
        status.textContent=response?.duplicate?'Listing ini sudah ada di sampel.':response?.included?'Ditambahkan dan masuk statistik.':'Ditambahkan sebagai kandidat; centang di panel setelah verifikasi.';
      });
    });
    place(x,y);
  };
  const hide=()=>{hideTimer=setTimeout(()=>{host.style.display='none';active=null;},180);};
  host.addEventListener('pointerenter',()=>clearTimeout(hideTimer));host.addEventListener('pointerleave',hide);
  document.addEventListener('pointerover',event=>{
    if(host.contains(event.target))return;
    const found=findCard(event.target);if(!found)return;
    const data=found.data;if(active&&active.url===data.url&&host.style.display==='block')return;
    clearTimeout(hideTimer);show(data,event.clientX,event.clientY);
  },true);
  document.addEventListener('pointerout',event=>{
    if(host.contains(event.target))return;
    const from=findCard(event.target);if(!from)return;
    const to=event.relatedTarget;
    if(host.contains(to))return;
    const next=findCard(to);
    if(next&&next.el===from.el)return;
    hide();
  },true);
  document.addEventListener('pointermove',event=>{if(host.style.display==='block'&&active&&!host.matches(':hover')){const r=host.getBoundingClientRect();if(event.clientX>=r.left&&event.clientX<=r.right&&event.clientY>=r.top&&event.clientY<=r.bottom)return;}},true);

  const urlMatches=(page,expected)=>{
    try{const a=new URL(page),b=new URL(expected);if(a.origin!==b.origin)return false;const clean=p=>p.replace(/\/+$/,'');return clean(a.pathname)===clean(b.pathname)||clean(a.pathname).startsWith(clean(b.pathname)+'/')||clean(b.pathname).startsWith(clean(a.pathname)+'/');}catch{return false;}
  };
  const collectVisible=()=>{
    const candidates=new Set(document.querySelectorAll(SELECTORS));
    if(!candidates.size){document.querySelectorAll('a[href*="-i."],a[href*="/product/"]').forEach(a=>{const f=findCard(a);if(f)candidates.add(f.el);});}
    const out=[],seen=new Set();
    for(const node of candidates){if(!visible(node))continue;const data=readCard(node);if(!data)continue;const key=data.url+'|'+data.price;if(seen.has(key))continue;seen.add(key);out.push({...data,id:key});if(out.length>=150)break;}
    return out;
  };
  const collectVisibleReviews=()=>{
    const selectors='.shopee-product-rating,[data-sqe="review"],[class*="product-rating__main"],[class*="review-item"]';
    const cards=[...document.querySelectorAll(selectors)],items=[],seen=new Set();
    const productName=(document.querySelector('h1')?.textContent||document.title||'Listing Shopee').trim().slice(0,180);
    for(const card of cards){
      if(!visible(card))continue;
      const content=card.querySelector('[class*="rating__content"],[class*="review-content"],[data-sqe="review-content"]');
      let text='';
      if(content)text=String(content.innerText||content.textContent||'');
      else {
        const clone=card.cloneNode(true);
        clone.querySelectorAll('[class*="author"],[class*="avatar"],[class*="rating__time"],[class*="review-time"],[class*="seller"],[class*="response"],[class*="reply"],button,video,img').forEach(x=>x.remove());
        text=String(clone.innerText||clone.textContent||'');
      }
      text=text.split(/Respon Penjual:|Respons Penjual:|Seller Response:/i)[0].replace(/\s+/g,' ').trim();
      if(text.length<3||text.length>2000)continue;
      const meta=card.querySelector('[class*="rating__time"],[class*="review-time"]')?.textContent||'';
      const reviewDate=meta.match(/\d{4}-\d{2}-\d{2}(?:\s+\d{2}:\d{2})?/)?.[0]||'';
      const variant=meta.match(/Variasi:\s*(.+)/i)?.[1]?.trim()||'';
      const key=norm(text)+'|'+reviewDate+'|'+variant;if(seen.has(key))continue;seen.add(key);
      const stars=card.querySelectorAll('.icon-rating-solid--active,[class*="star--full"] .icon-rating-solid,[class*="star"][class*="filled"]');
      const label=card.querySelector('[aria-label*="star" i],[aria-label*="bintang" i]')?.getAttribute('aria-label')||'';
      const rating=label.match(/[1-5]/)?.[0]||(stars.length>=1&&stars.length<=5?stars.length:null);
      items.push({productName,text:text.slice(0,500),rating:rating?Number(rating):null,reviewDate,variant});
      if(items.length>=30)break;
    }
    return items;
  };
  let fullPageScanning=false,scanCancelled=false;
  chrome.runtime.onMessage.addListener((message,_sender,sendResponse)=>{
    if(message?.type==='ss-scout-cancel-scan'){scanCancelled=true;sendResponse({ok:true});return;}
    if(message?.type==='ss-scout-scan-reviews'){
      if(!/(^|\.)shopee\.co\.id$/i.test(location.hostname)){sendResponse({ok:false,error:'Buka halaman produk Shopee Indonesia dahulu.'});return;}
      const items=collectVisibleReviews();
      if(!items.length){sendResponse({ok:false,error:'Ulasan belum terbaca pada markup halaman ini. Refresh tab setelah update ekstensi, buka halaman produk dan scroll ke ulasan. Jangan gunakan halaman pencarian.'});return;}
      sendResponse({ok:true,items,productPage:location.href});return;
    }
    if(message?.type!=='ss-scout-scan-results')return;
    if(!/(^|\.)shopee\.co\.id$/i.test(location.hostname)){sendResponse({ok:false,error:'Buka halaman Shopee Indonesia dahulu.'});return;}
    const scope=globalThis.ScoutResearch?.searchContext(location.href,message.keyword);
    if(!scope?.ok){sendResponse({ok:false,error:scope?.reason==='sort'?'Urutan tab ini bukan Terkait. Pilih Terkait di Shopee atau klik Cari di Shopee, lalu ambil ulang. Urutan tidak diubah otomatis.':scope?.reason==='keyword'?'Kata kunci tab Shopee berbeda dari panel. Buka pencarian Terkait untuk kata kunci yang sama dahulu.':'Buka halaman pencarian Shopee Terkait dan refresh tab setelah update ekstensi.'});return;}
    if(message.fullPage===true){
      if(location.pathname!=='/search'){sendResponse({ok:false,error:'Pemindaian satu halaman penuh hanya untuk halaman pencarian Shopee.'});return;}
      if(fullPageScanning){sendResponse({ok:false,error:'Pemindaian masih berjalan. Tunggu atau batalkan dahulu.'});return;}
      if(!globalThis.ScoutPageScan){sendResponse({ok:false,error:'Refresh tab Shopee setelah memperbarui ekstensi.'});return;}
      fullPageScanning=true;scanCancelled=false;
      const pageUrl=location.href;
      const samePage=()=>location.href===pageUrl;
      globalThis.ScoutPageScan.scan({
        now:()=>Date.now(),samePage,
        position:()=>({top:window.scrollY,height:document.scrollingElement?.scrollHeight||document.documentElement.scrollHeight,viewport:window.innerHeight}),
        scroll:top=>window.scrollTo({top,behavior:'instant'}),
        wait:()=>new Promise(resolve=>setTimeout(resolve,1100)),collect:collectVisible,
        stopReason:()=>scanCancelled?'cancelled':!samePage()?'page_changed':document.hidden?'tab_hidden':
          [...document.querySelectorAll('iframe[src*="captcha"],[class*="captcha"],[id*="captcha"]')].some(visible)?'verification_required':null
      }).then(result=>sendResponse({ok:true,...result,pageUrl,captureId:message.captureId,truncated:result.reason!=='bottom_observed'}))
        .catch(()=>sendResponse({ok:false,error:'Pemindaian terhenti. Refresh tab Shopee lalu coba lagi.'}))
        .finally(()=>{fullPageScanning=false;});
      return true;
    }
    const items=collectVisible();
    if(!items.length){sendResponse({ok:false,error:'Tidak ada kartu produk berharga yang terbaca. Tunggu hasil tampil atau scroll halaman, lalu coba lagi.'});return;}
    sendResponse({ok:true,items,pageUrl:location.href,captureId:message.captureId,truncated:items.length>=150});
  });
})();

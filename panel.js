(() => {
  'use strict';
  const R = globalThis.ScoutResearch;
  const $ = (id) => document.getElementById(id);
  const defaults = {marketKeyword:'',salesViewMode:'general',qty:1,hpp:null,feeLow:28,feeHigh:30,fixedCost:0,ownPrice:null,voucherPct:0,voucherRp:0,marketItems:[],reviewItems:[]};
  let state = {...defaults};
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm = (s) => String(s ?? '').trim().toLocaleLowerCase('id-ID').replace(/\s+/g,' ');
  const money = (n) => Number.isFinite(Number(n)) ? 'Rp ' + Math.round(Number(n)).toLocaleString('id-ID') : '—';
  const getNum = (id) => { const v = $(id).value.trim(); return v === '' ? null : Number(v); };
  const quantity = () => { const q = Number($('qty').value); return Number.isInteger(q) && q > 0 ? q : null; };
  const currentItems = () => (Array.isArray(state.marketItems) ? state.marketItems : []).filter(x => norm(x.researchKeyword) === norm($('marketKeyword').value));
  const selectedItems = () => R.selected(currentItems(), $('comparisonTarget').value);
  const parseSoldCount = (value) => {
    const m=String(value??'').match(/([\d.,]+)\s*(rb|ribu|k|jt|juta)?/i); if(!m)return null;
    const suffix=(m[2]||'').toLowerCase();
    if(suffix){const n=Number(m[1].replace(',','.'));return Number.isFinite(n)?Math.round(n*(suffix==='jt'||suffix==='juta'?1000000:1000)):null;}
    const digits=m[1].replace(/[^\d]/g,'');return digits?Number(digits):null;
  };
  const countLabel=(n)=>Number(n||0).toLocaleString('id-ID');
  const storeLabel=(item)=>{
    const value=String(item.store||'').trim();if(value&&value!=='Listing Shopee'&&value!=='Penjual tidak terbaca')return value;
    try{const path=decodeURIComponent(new URL(item.sourcePage).pathname.split('/').filter(Boolean)[0]||'');if(path&&path!=='search'&&path!=='product')return path;}catch{}
    return 'Etalase tidak terbaca';
  };
  const save = () => {
    const q = quantity();
    state = {...state, comparisonTarget:$('comparisonTarget').value.trim(), marketKeyword:$('marketKeyword').value.trim(), salesViewMode:$('salesViewMode').value, qty:q ?? state.qty, hpp:getNum('hpp'), feeLow:Number($('feeLow').value || 0), feeHigh:Number($('feeHigh').value || 0), fixedCost:Number($('fixedCost').value || 0), ownPrice:getNum('ownPrice'), voucherPct:Number($('voucherPct').value || 0), voucherRp:Number($('voucherRp').value || 0), updatedBy:'panel', updatedAt:Date.now()};
    chrome.storage.local.set({scoutState:state});
  };
  const sortedPrices = () => selectedItems().map(x => R.unitPrice(x)).filter(Number.isFinite).sort((a,b)=>a-b);
  const quantile = (values,p) => {
    if (!values.length) return null;
    const pos = (values.length - 1) * p, lo = Math.floor(pos), hi = Math.ceil(pos);
    return values[lo] + (values[hi] - values[lo]) * (pos - lo);
  };
  const renderDistribution = (prices) => {
    const host = $('distribution');
    if (!prices.length) { host.innerHTML=''; return; }
    const min=prices[0], max=prices[prices.length-1], bins=5, counts=Array(bins).fill(0);
    if (min === max) counts[0]=prices.length;
    else prices.forEach(p=>counts[Math.min(bins-1,Math.floor((p-min)/(max-min)*bins))]++);
    const peak=Math.max(...counts,1);
    host.innerHTML=counts.map((count,i)=>{
      const from=min===max?min:min+(max-min)*i/bins, to=min===max?max:min+(max-min)*(i+1)/bins;
      const label=min===max?money(min):`${money(from)}–${money(to)}`;
      return `<div class="bar-row"><span>${esc(label)}</span><div class="bar-track" role="img" aria-label="${count} listing"><div class="bar-fill" style="width:${count/peak*100}%"></div></div><b>${count}</b></div>`;
    }).join('');
  };
  const renderStats = () => {
    const items=currentItems(), prices=sortedPrices();
    $('sampleBadge').textContent=`${prices.length} sampel cocok`;
    $('sampleBadge').className=prices.length?'tag':'tag warn';
    $('typicalRange').textContent=prices.length?`${money(quantile(prices,.25))} – ${money(quantile(prices,.75))}`:'—';
    $('meanPrice').textContent=prices.length?money(prices.reduce((a,b)=>a+b,0)/prices.length):'—';
    $('medianPrice').textContent=prices.length?money(quantile(prices,.5)):'—';
    $('fullRange').textContent=prices.length?`${money(prices[0])} – ${money(prices[prices.length-1])}`:'—';
    renderDistribution(prices);
    $('distributionNote').textContent=prices.length<2?'Tandai listing yang benar-benar sama. Dengan sampel di bawah 2 listing, rentang sebaran belum bermakna.':`Berdasarkan ${prices.length} listing yang Anda tandai cocok. P25–P75 menunjukkan separuh tengah sampel; bukan jaminan harga seluruh pasar.`;
    renderEstimate(selectedItems().map(x=>R.unitPrice(x)*quantity()).sort((a,b)=>a-b));
  };
  const renderEstimate = (prices) => {
    const q=quantity(), hpp=getNum('hpp'), own=getNum('ownPrice');
    const mean=prices.length?prices.reduce((a,b)=>a+b,0)/prices.length:null;
    const lowFee=Math.max(0,Math.min(99,Math.min(Number($('feeLow').value||0),Number($('feeHigh').value||0))));
    const highFee=Math.max(0,Math.min(99,Math.max(Number($('feeLow').value||0),Number($('feeHigh').value||0))));
    const voucherPct=Math.max(0,Math.min(100,Number($('voucherPct').value||0))), voucherRp=Math.max(0,Number($('voucherRp').value||0)), fixed=Math.max(0,Number($('fixedCost').value||0));
    if(!q){$('estimate').textContent='Jumlah isi harus bilangan bulat minimal 1 pcs.';}
    else if(mean===null){$('estimate').textContent='Tandai listing cocok untuk menghitung simulasi dari harga rata-rata.';}
    else {
      const paid=Math.max(0,mean*(1-voucherPct/100)-voucherRp);
      const netLow=paid*(1-highFee/100)-fixed, netHigh=paid*(1-lowFee/100)-fixed;
      if(hpp===null||hpp<0)$('estimate').textContent=`Batas HPP impas / pcs pada harga rata-rata: ${money(netLow/q)} – ${money(netHigh/q)}.`;
      else {const cost=hpp*q;$('estimate').textContent=`Estimasi profit / pesanan pada rata-rata: ${money(netLow-cost)} – ${money(netHigh-cost)} (HPP ${money(hpp)} × ${q} pcs).`;}
    }
    const p25=prices.length?quantile(prices,.25):null,p75=prices.length?quantile(prices,.75):null;
    if(own===null||own<=0||p25===null){$('ownPosition').textContent='';}
    else if(own<p25)$('ownPosition').textContent=`Harga toko Anda ${money(own)} berada di bawah rentang umum ${money(p25)}–${money(p75)}.`;
    else if(own>p75)$('ownPosition').textContent=`Harga toko Anda ${money(own)} berada di atas rentang umum ${money(p25)}–${money(p75)}.`;
    else $('ownPosition').textContent=`Harga toko Anda ${money(own)} berada dalam rentang umum ${money(p25)}–${money(p75)}.`;
  };
  const renderStoreSales = () => {
    const host=$('storeSalesSummary'), raw=selectedItems().filter(x=>R.verified30d(x));
    const latest=new Map();
    raw.forEach(x=>{const key=x.url||`${storeLabel(x)}|${norm(x.name)}`;const old=latest.get(key);if(!old||(x.capturedAt||0)>=(old.capturedAt||0))latest.set(key,x);});
    const items=[...latest.values()];
    $('storeSalesEmpty').style.display=items.length?'none':'block';host.innerHTML='';
    if(!items.length){$('salesInsight').textContent='Belum terverifikasi: ekstraksi bukti periode 30 hari bertanggal belum tersedia. Mode Terlaris bukan bukti periode.';return;}
    const groups=new Map();
    items.forEach(item=>{const store=storeLabel(item),unit=['pcs','karton'].includes(item.salesUnit)?item.salesUnit:'unit listing',key=`${store}|${unit}`;if(!groups.has(key))groups.set(key,{store,unit,total:0,items:[]});const g=groups.get(key);g.total+=Number(item.sales30d);g.items.push(item);});
    const rows=[...groups.values()].sort((a,b)=>b.total-a.total).slice(0,12);
    host.innerHTML=rows.map(g=>{const best=g.items.slice().sort((a,b)=>Number(b.sales30d)-Number(a.sales30d))[0];return `<div class="sale-row"><b>${esc(g.store)} · ${esc(g.unit)}</b><small>${countLabel(g.total)} terjual 30 hari pada ${g.items.length} listing</small><small>Terlaris: ${esc(best.name)} · ${countLabel(best.sales30d)} ${esc(g.unit)} · harga ${money(best.price)}</small></div>`;}).join('');
    const best=items.slice().sort((a,b)=>Number(b.sales30d)-Number(a.sales30d))[0], median=quantile(sortedPrices(),.5);
    let position='';if(median!==null)position=Number(best.price)<median?'di bawah':Number(best.price)>median?'di atas':'setara dengan';
    $('salesInsight').textContent=`Listing dengan angka tertinggi: ${best.name} — ${countLabel(best.sales30d)} ${best.salesUnit||'unit listing'} dalam 30 hari pada harga ${money(best.price)}${position?`; harganya ${position} median sampel ${money(median)}`:''}. Ini menunjukkan asosiasi harga-volume, bukan membuktikan penyebab laku.`;
  };
  const renderReviewSummary = () => {
    const urls=new Set(selectedItems().map(x=>x.url));
    const reviews=(Array.isArray(state.reviewItems)?state.reviewItems:[]).filter(x=>norm(x.researchKeyword)===norm($('marketKeyword').value)&&x.productPage&&urls.has(x.productPage));
    const ratings=reviews.map(x=>Number(x.rating)).filter(x=>Number.isFinite(x)&&x>=1&&x<=5),avg=ratings.length?ratings.reduce((a,b)=>a+b,0)/ratings.length:null;
    const product=/desain|warna|shade|bentuk|ukuran|aroma|wangi|tekstur|formula|aplikator|kualitas|isi produk/i;
    const service=/seller|penjual|admin|respon|respons|chat|ramah|pelayanan|layanan|refund|retur|komplain/i;
    const delivery=/kirim|pengiriman|kurir|packing|bungkus|kemasan|telat|lama|cepat|bocor|rusak|pecah/i;
    const mentions=(rx)=>reviews.filter(x=>rx.test(x.text||'')).length;
    $('reviewCount').textContent=String(reviews.length);$('reviewRating').textContent=avg===null?'—':`${avg.toFixed(1)} / 5`;
    $('reviewDesignCount').textContent=String(mentions(product));$('reviewServiceCount').textContent=String(reviews.filter(x=>service.test(x.text||'')||delivery.test(x.text||'')).length);
    $('reviewSummary').textContent=reviews.length?`${ratings.length} ulasan memiliki rating terbaca; ${ratings.filter(x=>x>=4).length} memberi 4–5 bintang dan ${ratings.filter(x=>x<=2).length} memberi 1–2 bintang. Tema disebut: produk/desain ${mentions(product)}, layanan penjual ${mentions(service)}, pengiriman/kemasan ${mentions(delivery)}. Ini hitungan kata dan rating pada ulasan yang tertangkap, bukan rating toko resmi. Reputasi toko resmi: belum tersedia; sinyal layanan berikut hanya berasal dari ulasan produk terpilih.`:'Belum ada ulasan tertangkap. Sinyal dari ulasan adalah bahan evaluasi, bukan skor operasional resmi toko.';
    $('reviewList').innerHTML=reviews.slice(-30).reverse().map(x=>`<div class="sale-row"><b>${esc(x.productName||'Ulasan listing Shopee')}</b><small>${x.rating?`${esc(x.rating)} / 5 · `:''}${esc(x.collectedAt?new Date(x.collectedAt).toLocaleDateString('id-ID'):'')}</small><small>${esc(x.text)}</small></div>`).join('');
  };
  const ALIBABA_BRIDGE='http://127.0.0.1:38127';
  let alibabaInfo=null;
  const checkAlibaba = async () => {
    const status=$('alibabaStatus'), select=$('alibabaModel'), button=$('analyzeAlibaba');
    button.disabled=true;
    try {
      const healthResponse=await fetch(`${ALIBABA_BRIDGE}/health`,{cache:'no-store'});
      const health=await healthResponse.json();
      if(!healthResponse.ok||!health.ok||!health.ready)throw new Error(health.error||'Bridge lokal belum siap.');
      const catalogResponse=await fetch(`${ALIBABA_BRIDGE}/models`,{cache:'no-store'});
      const catalog=await catalogResponse.json();
      if(!catalogResponse.ok||!catalog.ok||!Array.isArray(catalog.models))throw new Error(catalog.error||'Katalog model Alibaba tidak terbaca.');
      const previous=select.value||health.defaultModel;
      select.replaceChildren();
      catalog.models.forEach(model=>{
        const option=document.createElement('option');
        option.value=String(model.id||'');
        option.textContent=`${String(model.name||model.id||'Model')} · ${String(model.id||'')}`;
        select.appendChild(option);
      });
      if(catalog.models.some(model=>model.id===previous))select.value=previous;
      else if(catalog.models.some(model=>model.id===health.defaultModel))select.value=health.defaultModel;
      alibabaInfo={...health,inferenceAllowed:Boolean(health.inferenceAllowed&&catalog.inferenceAllowed),modelCount:catalog.total};
      button.disabled=!alibabaInfo.inferenceAllowed;
      status.textContent=alibabaInfo.inferenceAllowed
        ?`Terhubung · ${health.region} · ${catalog.total} model teks. Kuota gratis dan Free Quota Only terverifikasi.`
        :`Terhubung · ${health.region} · ${catalog.total} model teks ditemukan. Analisis dikunci: ${health.blockedReason||catalog.blockedReason||'kuota gratis belum diverifikasi'}`;
      return true;
    } catch(error) {
      alibabaInfo=null;
      select.replaceChildren(new Option('Katalog belum tersedia',''));
      status.textContent=`Bridge/katalog Alibaba belum siap. Jalankan Start-Alibaba-Bridge.cmd lalu periksa lagi. ${error?.message||''}`;
      return false;
    }
  };
  const runAlibabaAnalysis = async () => {
    const button=$('analyzeAlibaba'), status=$('alibabaStatus'), result=$('alibabaResult');
    if(!alibabaInfo?.inferenceAllowed){status.textContent=alibabaInfo?.blockedReason||'Inferensi diblokir sampai kuota gratis tersedia dan Free Quota Only aktif.';return;}
    const keyword=$('marketKeyword').value.trim();
    const items=selectedItems();
    const urls=new Set(items.map(x=>x.url));
    const reviews=(Array.isArray(state.reviewItems)?state.reviewItems:[]).filter(x=>norm(x.researchKeyword)===norm(keyword)&&urls.has(x.productPage)&&String(x.text||'').trim()).slice(0,30);
    if(!keyword){status.textContent='Masukkan kata kunci riset dahulu.';return;}
    if(!items.length&&!reviews.length){status.textContent='Pilih minimal satu listing cocok; belum ada ulasan lokal untuk dianalisis.';return;}
    const prices=items.map(x=>R.unitPrice(x)).filter(x=>Number.isFinite(x)&&x>0).sort((a,b)=>a-b);
    const stats=prices.length?{count:prices.length,mean:prices.reduce((a,b)=>a+b,0)/prices.length,median:quantile(prices,.5),p25:quantile(prices,.25),p75:quantile(prices,.75)}:{count:0,mean:null,median:null,p25:null,p75:null};
    const model=$('alibabaModel').value;
    if(!window.confirm(`Kirim sampel listing/ulasan terpilih ke Alibaba Model Studio (${model})? HPP, fee, voucher, dan harga toko sendiri tidak dikirim. Free Quota Only aktif; jika kuota habis, provider harus menolak request tanpa fallback berbayar.`))return;
    button.disabled=true;result.textContent='';status.textContent=`Mengirim sampel terpilih ke ${model}…`;
    const payload={model,keyword,stats:{...stats,priceBasis:'per-pcs'},listings:items.slice(0,60).map(x=>({title:x.name,store:x.store,price:x.comparisonPrice,qty:x.comparisonQty,variant:x.comparisonVariant,sales:x.sales,salesPeriod:'unknown',sales30d:null})),reviews:reviews.map(x=>({productName:x.productName,rating:x.rating,text:String(x.text).slice(0,400)}))};
    try {
      const response=await fetch(`${ALIBABA_BRIDGE}/analyze`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const data=await response.json();
      if(!response.ok||!data.ok)throw new Error(data.error||`Bridge gagal (HTTP ${response.status}).`);
      result.textContent=String(data.text||'').slice(0,6000);
      const usage=data.usage||{};
      const tokenNote=usage.inputTokens||usage.outputTokens?` · ${usage.inputTokens||0} token masuk / ${usage.outputTokens||0} keluar`:'';
      status.textContent=`Analisis ${data.model||model} selesai${tokenNote}. Sampel listing/ulasan saja yang dikirim.`;
    } catch(error) {
      status.textContent=error?.message||'Gagal menghubungi Alibaba Model Studio.';
    } finally { button.disabled=!alibabaInfo?.inferenceAllowed; }
  };
  const safeProductUrl = (value) => { try { const u=new URL(value); return u.protocol==='https:'&&/(^|\.)shopee\.co\.id$/i.test(u.hostname); } catch { return false; } };
  const renderList = () => {
    const items=currentItems();
    $('emptyList').style.display=items.length?'none':'block';
    $('includeAll').disabled=!items.length||items.every(x=>x.included);
    $('excludeAll').disabled=!items.some(x=>x.included);
    $('marketList').innerHTML=items.slice().sort((a,b)=>R.tier(b)-R.tier(a)||(b.capturedAt||0)-(a.capturedAt||0)).map(item=>{
      const url=safeProductUrl(item.url)?`<a href="${esc(item.url)}" target="_blank" rel="noopener">Buka listing ↗</a>`:'';
      return `<article class="item"><div><b>${esc(item.name||'Listing Shopee')}</b><small>${esc(item.store||'Penjual tidak terbaca')} · ${money(item.price)}${item.sales?' · Label terjual: '+esc(item.sales):''}</small><small>Halaman sumber: ${esc(item.sourcePage||'Shopee')}</small><small>Total terjual: ${R.totalSold(item)===null?'belum terverifikasi':countLabel(R.totalSold(item))} · ${R.tier(item)===2?'prioritas ≥1.000':R.tier(item)===1?'lolos ≥500':'belum layak sampel'}. Penjualan 30 hari: belum terverifikasi.</small><div class="sale-controls"><label>Produk + varian setara<input data-edit="comparisonVariant" data-id="${esc(item.id)}" value="${esc(item.comparisonVariant||'')}"></label><label>Isi (pcs)<input type="number" min="1" step="1" data-edit="comparisonQty" data-id="${esc(item.id)}" value="${esc(item.comparisonQty??'')}"></label><label>Harga varian/paket (Rp)<input type="number" min="1" data-edit="comparisonPrice" data-id="${esc(item.id)}" value="${esc(item.comparisonPrice??'')}"></label></div><small>Harga satuan: ${R.unitPrice(item)===null?'belum terverifikasi':money(R.unitPrice(item))+'/pcs'}</small><label class="check"><input type="checkbox" data-confirm="${esc(item.id)}" ${item.matchConfirmed?'checked':''}> Saya memeriksa produk, varian, isi dan harga tanpa promo bersyarat</label><label class="check"><input type="checkbox" data-include="${esc(item.id)}" ${item.included?'checked':''}> Masukkan statistik (hanya jika layak dan cocok target)</label></div>${url}</article>`;
    }).join('');
    $('marketList').querySelectorAll('[data-edit]').forEach(input=>input.addEventListener('change',()=>{
      state.marketItems=state.marketItems.map(x=>x.id===input.dataset.id?{...x,[input.dataset.edit]:input.value,matchConfirmed:false}:x); save();render();
    }));
    $('marketList').querySelectorAll('[data-confirm]').forEach(input=>input.addEventListener('change',()=>{
      state.marketItems=state.marketItems.map(x=>x.id===input.dataset.confirm?{...x,matchConfirmed:input.checked}:x);save();render();
    }));
    $('marketList').querySelectorAll('[data-include]').forEach(box=>box.addEventListener('change',()=>{
      const id=box.dataset.include; state.marketItems=(state.marketItems||[]).map(x=>x.id===id?{...x,included:box.checked}:x); save(); render();
    }));
  };
  const render = () => { renderList(); renderStats(); renderStoreSales(); renderReviewSummary(); };
  const hydrate = () => {
    ['comparisonTarget','marketKeyword','qty','hpp','feeLow','feeHigh','fixedCost','ownPrice','voucherPct','voucherRp'].forEach(id=>{if($(id))$(id).value=state[id]??'';});
    render();
  };
  $('analyzeAlibaba').addEventListener('click',runAlibabaAnalysis);
  $('captureReviews').addEventListener('click',()=>{
    const keyword=$('marketKeyword').value.trim();
    if(!keyword){$('reviewStatus').textContent='Isi kata kunci riset dahulu.';return;}
    save();$('reviewStatus').textContent='Membaca cuplikan ulasan yang terlihat pada tab aktif…';
    chrome.tabs.query({active:true,lastFocusedWindow:true},tabs=>{
      const tab=tabs&&tabs[0];if(!tab?.id){$('reviewStatus').textContent='Tab aktif tidak tersedia.';return;}
      chrome.tabs.sendMessage(tab.id,{type:'ss-scout-scan-reviews'},response=>{
        if(chrome.runtime.lastError){$('reviewStatus').textContent='Buka/refresh halaman produk Shopee, scroll ke ulasan, lalu coba lagi.';return;}
        if(!response?.ok){$('reviewStatus').textContent=response?.error||'Ulasan yang terlihat tidak terbaca.';return;}
        const term=norm(keyword), current=Array.isArray(state.reviewItems)?state.reviewItems:[], map=new Map(current.map(x=>[x.id,x]));
        const incoming=response.items.map(x=>{const text=String(x.text||'').slice(0,500),productName=String(x.productName||'').slice(0,180),id=`${term}|${norm(productName)}|${norm(text)}`;return {id,researchKeyword:keyword,productName,text,rating:x.rating??null,productPage:response.productPage||'',collectedAt:Date.now()};});
        incoming.forEach(x=>map.set(x.id,x));state.reviewItems=[...map.values()];save();render();$('reviewStatus').textContent=`${incoming.length} cuplikan ulasan disimpan lokal. Nama akun tidak disimpan.`;
      });
    });
  });
  $('checkAlibaba').addEventListener('click',checkAlibaba);
  $('openSearch').addEventListener('click',()=>{
    const keyword=$('marketKeyword').value.trim(); if(!keyword){$('captureStatus').textContent='Masukkan kata kunci produk dahulu.';return;}
    save(); chrome.tabs.create({url:`https://shopee.co.id/search?keyword=${encodeURIComponent(keyword)}`});
    $('captureStatus').textContent='Pencarian dibuka. Tunggu hasil Shopee tampil, lalu klik “Ambil hasil yang terlihat”.';
  });
  $('captureResults').addEventListener('click',()=>{
    const keyword=$('marketKeyword').value.trim(); if(!keyword){$('captureStatus').textContent='Isi kata kunci produk sebelum mengambil hasil.';return;}
    save(); $('captureStatus').textContent='Membaca kartu produk pada tab aktif…';
    chrome.tabs.query({active:true,lastFocusedWindow:true},tabs=>{
      const tab=tabs&&tabs[0]; if(!tab?.id){$('captureStatus').textContent='Tab aktif tidak tersedia.';return;}
      chrome.tabs.sendMessage(tab.id,{type:'ss-scout-scan-results'},response=>{
        if(chrome.runtime.lastError){$('captureStatus').textContent='Buka/refresh halaman hasil Shopee, tunggu kartu tampil, lalu coba lagi.';return;}
        if(!response?.ok){$('captureStatus').textContent=response?.error||'Kartu produk tidak terbaca.';return;}
        const term=norm(keyword), current=Array.isArray(state.marketItems)?state.marketItems:[], incoming=response.items.map(item=>{
          const id=`${term}|${item.url||item.id}|${item.price}`;
          return {...item,id,researchKeyword:keyword,included:false,capturedAt:Date.now()};
        });
        const existing=new Map(current.map(x=>[x.id,x]));
        incoming.forEach(x=>{const old=existing.get(x.id);existing.set(x.id,old?{...old,...x,included:Boolean(old.included),matchConfirmed:false}:x);});
        state.marketItems=[...existing.values()]; save(); render();
        $('captureStatus').textContent=`Terbaca ${incoming.length} listing dari halaman ini. Centang yang identik agar masuk statistik.`;
      });
    });
  });
  $('includeAll').addEventListener('click',()=>{
    const items=currentItems(); if(!items.length)return;
    state.marketItems=(state.marketItems||[]).map(x=>norm(x.researchKeyword)===norm($('marketKeyword').value)?{...x,included:R.eligible(x,$('comparisonTarget').value)}:x);
    save(); render(); $('captureStatus').textContent=`${items.length} kandidat diperiksa; hanya listing ≥500 dengan kecocokan terkonfirmasi masuk sampel.`;
  });
  $('excludeAll').addEventListener('click',()=>{
    const items=currentItems(); if(!items.some(x=>x.included))return;
    state.marketItems=(state.marketItems||[]).map(x=>norm(x.researchKeyword)===norm($('marketKeyword').value)?{...x,included:false}:x);
    save(); render(); $('captureStatus').textContent='Semua listing kata kunci ini dikeluarkan dari sampel.';
  });
  $('clearCurrent').addEventListener('click',()=>{
    const keyword=norm($('marketKeyword').value); if(!keyword)return;
    const matches=currentItems(); if(!matches.length)return;
    if(!window.confirm(`Hapus ${matches.length} listing lokal untuk kata kunci ini?`))return;
    state.marketItems=(state.marketItems||[]).filter(x=>norm(x.researchKeyword)!==keyword); save(); render(); $('captureStatus').textContent='Sampel kata kunci ini dihapus dari penyimpanan lokal.';
  });
  ['comparisonTarget','marketKeyword','qty','hpp','feeLow','feeHigh','fixedCost','ownPrice','voucherPct','voucherRp'].forEach(id=>$(id).addEventListener('input',()=>{save();render();}));
  chrome.storage.onChanged.addListener((changes,area)=>{
    const next=changes.scoutState?.newValue;
    if(area==='local'&&next?.updatedBy==='content'){state={...defaults,...next};hydrate();}
  });
  chrome.storage.local.get('scoutState',result=>{state={...defaults,...(result.scoutState||{})};hydrate();});
})();

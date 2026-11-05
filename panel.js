(() => {
  'use strict';
  const R = globalThis.ScoutResearch;
  const $ = (id) => document.getElementById(id);
  const defaults = {marketKeyword:'',salesViewMode:'general',qty:1,hpp:null,feePct:28,feeLow:28,feeHigh:30,fixedCost:0,ownPrice:null,voucherPct:0,voucherRp:0,marketItems:[],reviewItems:[]};
  let state = {...defaults};
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm = (s) => String(s ?? '').trim().toLocaleLowerCase('id-ID').replace(/\s+/g,' ');
  const money = (n) => Number.isFinite(Number(n)) ? 'Rp ' + Math.round(Number(n)).toLocaleString('id-ID') : '—';
  const getNum = (id) => { const v = String($(id).value).trim(); return v === '' ? null : Number(v); };
  const quantity = () => 1;
  const capturedItems = () => R.captureItems(Array.isArray(state.marketItems)?state.marketItems:[],state.currentCapture,$('marketKeyword').value);
  const currentItems = () => capturedItems().filter(R.eligible);
  const selectedItems = () => R.selected(currentItems()).filter(x=>x.matchConfirmed===true);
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
    state = {...state, titleProduct:$('titleProduct').value.trim(), marketKeyword:$('marketKeyword').value.trim(), qty:q ?? state.qty, hpp:getNum('hpp'), feePct:getNum('feePct'), fixedCost:Number($('fixedCost').value || 0), ownPrice:getNum('ownPrice'), voucherPct:Number($('voucherPct').value || 0), voucherRp:Number($('voucherRp').value || 0), updatedBy:'panel', updatedAt:Date.now()};
    chrome.storage.local.set({scoutState:state});
  };
  const sortedPrices = () => R.priceSample(selectedItems()).items.map(x => Number(x.price)).filter(Number.isFinite).sort((a,b)=>a-b);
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
    const sample=R.priceSample(selectedItems()), prices=sortedPrices();
    $('sampleBadge').textContent=`${prices.length} sampel statistik · ${sample.outliers.length} outlier`;
    $('sampleBadge').className=prices.length?'tag':'tag warn';
    $('typicalRange').textContent=prices.length?`${money(quantile(prices,.25))} – ${money(quantile(prices,.75))}`:'—';
    $('meanPrice').textContent=prices.length?money(prices.reduce((a,b)=>a+b,0)/prices.length):'—';
    $('medianPrice').textContent=prices.length?money(quantile(prices,.5)):'—';
    $('fullRange').textContent=prices.length?`${money(prices[0])} – ${money(prices[prices.length-1])}`:'—';
    renderDistribution(prices);
    $('distributionNote').textContent=prices.length<2?'Tandai listing yang benar-benar sama. Dengan sampel di bawah 2 listing, rentang sebaran belum bermakna.':`Berdasarkan ${prices.length} listing yang Anda tandai cocok. P25–P75 menunjukkan separuh tengah sampel; bukan jaminan harga seluruh pasar.`;
    const filterNote=sample.status==='small'?'Filter outlier belum diterapkan: perlu minimal 5 listing terpilih.':sample.status==='flat'?'IQR nol: filter otomatis belum dapat membedakan outlier; tinjau listing manual.':`Filter IQR 1,5×: ${sample.outliers.length} listing dikeluarkan; batas ${money(sample.lower)}–${money(sample.upper)}. Harga tepat pada batas tetap masuk.`;
    $('distributionNote').textContent+=` ${filterNote}`;
    if(sample.outliers.length)$('distributionNote').textContent+=` Harga yang dikeluarkan: ${sample.outliers.map(x=>money(x.price)).join(', ')}. Listing tetap tersimpan; pilihan Anda tidak diubah.`;
    renderEstimate(prices);
  };
  const renderEstimate = (prices) => {
    const q=quantity(), hpp=getNum('hpp'), own=getNum('ownPrice');
    const mean=prices.length?prices.reduce((a,b)=>a+b,0)/prices.length:null;
    const fee=getNum('feePct');
    const voucherPct=Math.max(0,Math.min(100,Number($('voucherPct').value||0))), voucherRp=Math.max(0,Number($('voucherRp').value||0)), fixed=Math.max(0,Number($('fixedCost').value||0));
    if(fee===null||!Number.isFinite(fee)||fee<0||fee>100){$('estimate').textContent='Fee harus angka 0–100%.';}
    else if(mean===null){$('estimate').textContent='Pilih listing untuk menghitung simulasi.';}
    else if(hpp===null){$('estimate').textContent='Masukkan HPP sekali, sesuai satuan harga listing yang Anda bandingkan.';}
    else if(!Number.isFinite(hpp)||hpp<0){$('estimate').textContent='HPP harus angka minimal 0.';}
    else {
      const paid=Math.max(0,mean*(1-voucherPct/100)-voucherRp);
      const profit=paid*(1-fee/100)-fixed-hpp;
      $('estimate').textContent=`Estimasi profit pada harga rata-rata: ${money(profit)} (HPP ${money(hpp)}, fee ${fee}%).`;
    }
    const p25=prices.length?quantile(prices,.25):null,p75=prices.length?quantile(prices,.75):null;
    if(own===null||own<=0||p25===null){$('ownPosition').textContent='';}
    else if(own<p25)$('ownPosition').textContent=`Harga toko Anda ${money(own)} berada di bawah rentang umum ${money(p25)}–${money(p75)}.`;
    else if(own>p75)$('ownPosition').textContent=`Harga toko Anda ${money(own)} berada di atas rentang umum ${money(p25)}–${money(p75)}.`;
    else $('ownPosition').textContent=`Harga toko Anda ${money(own)} berada dalam rentang umum ${money(p25)}–${money(p75)}.`;
  };
  const renderReviewSummary = () => {
    const urls=new Set(selectedItems().map(x=>x.url));
    const reviews=(Array.isArray(state.reviewItems)?state.reviewItems:[]).filter(x=>norm(x.researchKeyword)===norm($('marketKeyword').value)&&x.productPage);
    const ratings=reviews.map(x=>Number(x.rating)).filter(x=>Number.isFinite(x)&&x>=1&&x<=5),avg=ratings.length?ratings.reduce((a,b)=>a+b,0)/ratings.length:null;
    const product=/desain|warna|shade|bentuk|ukuran|aroma|wangi|tekstur|formula|aplikator|kualitas|isi produk/i;
    const service=/seller|penjual|admin|respon|respons|chat|ramah|pelayanan|layanan|refund|retur|komplain/i;
    const delivery=/kirim|pengiriman|kurir|packing|bungkus|kemasan|telat|lama|cepat|bocor|rusak|pecah/i;
    const mentions=(rx)=>reviews.filter(x=>rx.test(x.text||'')).length;
    $('reviewCount').textContent=String(reviews.length);$('reviewRating').textContent=avg===null?'—':`${avg.toFixed(1)} / 5`;
    $('reviewDesignCount').textContent=String(mentions(product));$('reviewServiceCount').textContent=String(reviews.filter(x=>service.test(x.text||'')||delivery.test(x.text||'')).length);
    $('reviewSummary').textContent=reviews.length?`${ratings.length} ulasan memiliki rating terbaca; ${ratings.filter(x=>x>=4).length} memberi 4–5 bintang dan ${ratings.filter(x=>x<=2).length} memberi 1–2 bintang. Tema disebut: produk/desain ${mentions(product)}, layanan penjual ${mentions(service)}, pengiriman/kemasan ${mentions(delivery)}. Ini hitungan kata dan rating pada ulasan yang tertangkap, bukan rating toko resmi. Reputasi toko resmi: belum tersedia; sinyal layanan berikut hanya berasal dari ulasan produk terpilih.`:'Belum ada ulasan tertangkap. Sinyal dari ulasan adalah bahan evaluasi, bukan skor operasional resmi toko.';
    $('reviewList').innerHTML=reviews.slice(-30).reverse().map(x=>`<div class="sale-row"><b>${esc(x.productName||'Ulasan listing Shopee')}</b><small>${x.rating?`${esc(x.rating)} / 5 · `:''}${esc(x.collectedAt?new Date(x.collectedAt).toLocaleDateString('id-ID'):'')}</small><small>${esc(x.text)}</small><small>Tanggal ulasan: ${esc(x.reviewDate||'tidak terbaca')} · Varian: ${esc(x.variant||'tidak terbaca')}</small></div>`).join('');
  };
  const ALIBABA_BRIDGE='http://127.0.0.1:38127';
  const bridgeUrl=(path)=>`${ALIBABA_BRIDGE}${path}?extensionId=${encodeURIComponent(chrome.runtime.id)}`;
  let alibabaInfo=null;
  const checkAlibaba = async () => {
    const status=$('alibabaStatus'), select=$('alibabaModel'), button=$('analyzeAlibaba');
    button.disabled=true;
    try {
      const healthResponse=await fetch(bridgeUrl('/health'),{cache:'no-store'});
      const health=await healthResponse.json();
      if(!healthResponse.ok||!health.ok||!health.ready)throw new Error(health.error||'Bridge lokal belum siap.');
      const catalogResponse=await fetch(bridgeUrl('/models'),{cache:'no-store'});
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
    const items=R.priceSample(selectedItems()).items;
    const urls=new Set(items.map(x=>x.url));
    const reviews=(Array.isArray(state.reviewItems)?state.reviewItems:[]).filter(x=>norm(x.researchKeyword)===norm(keyword)&&R.sameProduct(x.productPage,[...urls])&&String(x.text||'').trim()).slice(0,30);
    if(!keyword){status.textContent='Masukkan kata kunci riset dahulu.';return;}
    if(!items.length&&!reviews.length){status.textContent='Pilih minimal satu listing cocok; belum ada ulasan lokal untuk dianalisis.';return;}
    const prices=items.map(x=>Number(x.price)).filter(x=>Number.isFinite(x)&&x>0).sort((a,b)=>a-b);
    const stats=prices.length?{count:prices.length,mean:prices.reduce((a,b)=>a+b,0)/prices.length,median:quantile(prices,.5),p25:quantile(prices,.25),p75:quantile(prices,.75)}:{count:0,mean:null,median:null,p25:null,p75:null};
    const model=$('alibabaModel').value;
    if(!window.confirm(`Kirim sampel listing/ulasan terpilih ke Alibaba Model Studio (${model})? HPP, fee, voucher, dan harga toko sendiri tidak dikirim. Free Quota Only aktif; jika kuota habis, provider harus menolak request tanpa fallback berbayar.`))return;
    button.disabled=true;result.textContent='';status.textContent=`Mengirim sampel terpilih ke ${model}…`;
    const payload={model,keyword,stats:{...stats,priceBasis:'listing'},listings:items.slice(0,60).map(x=>({title:x.name,store:x.store,price:x.price,sales:x.sales,salesPeriod:'unknown',sales30d:null})),reviews:reviews.map(x=>({productName:x.productName,rating:x.rating,text:String(x.text).slice(0,400)}))};
    try {
      const response=await fetch(bridgeUrl('/analyze'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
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
    const items=capturedItems(),eligible=items.filter(R.eligible),matched=eligible.filter(x=>x.matchConfirmed===true),selected=selectedItems();
    $('emptyList').style.display=items.length?'none':'block';
    $('emptyList').textContent=state.currentCapture?.id?'Tidak ada listing pada pengambilan aktif untuk kata kunci ini. Periksa kata kunci, urutan Terkait, dan hasil pemindaian.':'Belum ada pengambilan Terkait aktif. Data lama tetap disimpan, tetapi tidak dicampur; ambil ulang satu halaman.';
    const unknown=items.filter(x=>R.totalSold(x)===null).length,below=items.filter(x=>R.totalSold(x)!==null&&R.totalSold(x)<500).length;
    $('listingCounts').textContent=`Terdeteksi ${items.length} · lolos total terjual ≥500 dan harga valid ${eligible.length} · dikonfirmasi setara ${matched.length} · dipilih ${selected.length}`;
    $('listingReason').textContent=!items.length?'':!eligible.length?`Belum ada listing lolos: ${unknown} total terjual belum terverifikasi (termasuk label /Bln), ${below} total terjual di bawah 500; harga juga harus valid. Semua hasil tetap terlihat di bawah.`:!matched.length?'Konfirmasikan produk, varian, ukuran, dan isi kemasan yang setara dahulu.':!selected.length?'Listing yang sudah dikonfirmasi belum dipilih untuk statistik.':'';
    $('includeAll').disabled=!matched.length||matched.every(x=>x.included);
    $('excludeAll').disabled=!selected.length;
    $('marketList').innerHTML=items.slice().sort((a,b)=>R.tier(b)-R.tier(a)||(b.capturedAt||0)-(a.capturedAt||0)).map(item=>{
      const url=safeProductUrl(item.url)?`<a href="${esc(item.url)}" target="_blank" rel="noopener">Buka listing ↗</a>`:'';
      return `<article class="item"><div><b>${esc(item.name||'Listing Shopee')}</b><small>${esc(item.store||'Penjual tidak terbaca')} · ${money(item.price)}${item.sales?' · Label terjual: '+esc(item.sales):''}</small><small>Urutan Terkait · Halaman sumber: ${esc(item.sourcePage||'Shopee')}</small><small>Total terjual: ${R.totalSold(item)===null?'belum terverifikasi':countLabel(R.totalSold(item))} · ${R.tier(item)===2?'prioritas ≥1.000 total terjual':R.tier(item)===1?'lolos ≥500 total terjual':'belum layak sampel'}. Penjualan 30 hari: belum terverifikasi.</small><label class="check"><input type="checkbox" data-match="${esc(item.id)}" ${item.matchConfirmed?'checked':''} ${R.eligible(item)?'':'disabled'}> Saya memastikan produk, varian, ukuran, dan isi kemasan setara</label><label class="check"><input type="checkbox" data-include="${esc(item.id)}" ${item.included&&item.matchConfirmed?'checked':''} ${R.eligible(item)&&item.matchConfirmed?'':'disabled'}> Masukkan statistik</label></div>${url}</article>`;
    }).join('');
    $('marketList').querySelectorAll('[data-match]').forEach(box=>box.addEventListener('change',()=>{
      const id=box.dataset.match,allowed=new Set(currentItems().map(x=>x.id));
      state.marketItems=(state.marketItems||[]).map(x=>x.id===id&&allowed.has(id)?{...x,matchConfirmed:box.checked,included:box.checked&&Boolean(x.included)}:x);save();render();
    }));
    $('marketList').querySelectorAll('[data-include]').forEach(box=>box.addEventListener('change',()=>{
      const id=box.dataset.include,allowed=new Set(currentItems().filter(x=>x.matchConfirmed===true).map(x=>x.id)); state.marketItems=(state.marketItems||[]).map(x=>x.id===id&&allowed.has(id)?{...x,included:box.checked}:x); save(); render();
    }));
  };

  const renderKeywords = () => {
    const data=R.keywords(capturedItems());
    $('keywordSummary').textContent=data.count
      ? `Pola dari ${data.count} judul listing pengambilan Terkait aktif, ${data.stores} toko terbaca. Bukan daftar terlaris, volume pencarian, atau bukti top seller resmi.`
      : 'Ambil satu halaman pencarian Terkait untuk melihat pola kata judul. Data pengambilan lama tidak dicampur; frekuensi judul bukan peringkat penjualan.';
    $('keywordList').innerHTML=data.words.map(x=>`<div class="sale-row"><b>${esc(x.term)}</b><small>${x.count} dari ${data.count} listing · ${x.stores} toko terbaca</small></div>`).join('');
    const seed=$('titleProduct').value.trim();
    $('titleIdeas').textContent=seed
      ? R.titleIdeas(seed,data.words).join('\n')
      : 'Isi nama produk Anda untuk membuat draf judul. Spesifikasi dan klaim harus sesuai barang sendiri.';
  };

  const render = () => { renderList(); renderStats(); renderKeywords(); renderReviewSummary(); };
  const hydrate = () => {
    ['titleProduct','marketKeyword','hpp','feePct','fixedCost','ownPrice','voucherPct','voucherRp'].forEach(id=>{if($(id))$(id).value=state[id]??'';});
    render();
  };
  $('openCloudLogin').addEventListener('click',()=>chrome.tabs.create({url:chrome.runtime.getURL('cloud-login.html')}));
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
        const incoming=response.items.map(x=>{const text=String(x.text||'').slice(0,500),productName=String(x.productName||'').slice(0,180),id=`${term}|${R.productKey(response.productPage)}|${norm(text)}|${x.reviewDate||''}|${x.variant||''}`;return {id,researchKeyword:keyword,productName,text,rating:x.rating??null,productPage:response.productPage||'',reviewDate:x.reviewDate||'',variant:x.variant||'',collectedAt:Date.now()};});
        incoming.forEach(x=>map.set(x.id,x));state.reviewItems=[...map.values()];save();render();$('reviewStatus').textContent=`${incoming.length} cuplikan ulasan disimpan lokal. Nama akun tidak disimpan.`;
      });
    });
  });
  $('checkAlibaba').addEventListener('click',checkAlibaba);
  $('openSearch').addEventListener('click',()=>{
    const keyword=$('marketKeyword').value.trim(); if(!keyword){$('captureStatus').textContent='Masukkan kata kunci produk dahulu.';return;}
    save(); chrome.tabs.create({url:`https://shopee.co.id/search?keyword=${encodeURIComponent(keyword)}&page=0&sortBy=relevancy`});
    $('captureStatus').textContent='Pencarian Terkait dibuka. Tunggu hasil Shopee tampil, lalu klik “Ambil satu halaman penuh”.';
  });
  let captureTabId=null,captureRunning=false;
  const finishCapture=()=>{captureRunning=false;captureTabId=null;$('captureResults').disabled=false;$('cancelCapture').disabled=true;};
  $('cancelCapture').addEventListener('click',()=>{
    if(captureTabId===null)return;
    chrome.tabs.sendMessage(captureTabId,{type:'ss-scout-cancel-scan'},()=>{void chrome.runtime.lastError;});
    $('captureStatus').textContent='Menghentikan pemindaian; hasil yang sudah terbaca akan disimpan.';
  });
  $('captureResults').addEventListener('click',()=>{
    if(captureRunning)return;
    const keyword=$('marketKeyword').value.trim(); if(!keyword){$('captureStatus').textContent='Isi kata kunci produk sebelum mengambil hasil.';return;}
    captureRunning=true;$('captureResults').disabled=true;
    save(); $('captureStatus').textContent='Memindai satu halaman dengan scroll bertahap. Biarkan tab Shopee tetap aktif…';
    chrome.tabs.query({active:true,lastFocusedWindow:true},tabs=>{
      const tab=tabs&&tabs[0]; if(!tab?.id){finishCapture();$('captureStatus').textContent='Tab aktif tidak tersedia.';return;}
      captureTabId=tab.id;$('cancelCapture').disabled=false;
      const captureId='scan-'+Date.now()+'-'+Math.random().toString(36).slice(2);
      chrome.tabs.sendMessage(tab.id,{type:'ss-scout-scan-results',fullPage:true,keyword,captureId},response=>{
        finishCapture();
        if(chrome.runtime.lastError){$('captureStatus').textContent='Buka/refresh halaman hasil Shopee, tunggu kartu tampil, lalu coba lagi.';return;}
        if(!response?.ok){$('captureStatus').textContent=response?.error||'Kartu produk tidak terbaca.';return;}
        if(norm(keyword)!==norm($('marketKeyword').value)){$('captureStatus').textContent='Kata kunci berubah selama pemindaian; hasil belum disimpan. Ulangi untuk kata kunci yang dipilih.';return;}
        const scope=R.searchContext(response.pageUrl,keyword);
        if(!scope.ok||response.captureId!==captureId){$('captureStatus').textContent='Halaman atau identitas pengambilan tidak cocok; ambil ulang dari pencarian Terkait.';return;}
        const term=norm(keyword), current=Array.isArray(state.marketItems)?state.marketItems:[], incoming=response.items.map(item=>{
          const id=`${term}|${item.url||item.id}|${item.price}`;
          return {...item,id,researchKeyword:keyword,captureId,sourcePage:scope.url,sourceSort:scope.sort,included:false,matchConfirmed:false,capturedAt:Date.now()};
        });
        const existing=new Map(current.map(x=>[x.id,x]));
        incoming.forEach(x=>{const old=existing.get(x.id);existing.set(x.id,old?{...old,...x,included:Boolean(old.included),matchConfirmed:false}:x);});
        state.currentCapture={id:captureId,keyword,sort:scope.sort,sourcePage:scope.url};
        state.marketItems=[...existing.values()]; save(); render();
        const reasons={bottom_observed:'Bawah halaman teramati stabil; kelengkapan hasil server belum dapat dipastikan.',cancelled:'Dibatalkan; hasil parsial.',page_changed:'Halaman berubah; hasil parsial dari halaman awal.',tab_hidden:'Tab Shopee tidak aktif; hasil parsial.',verification_required:'Shopee meminta verifikasi; pemindaian dihentikan tanpa melewati verifikasi.',time_limit:'Batas waktu tercapai; hasil parsial.',step_limit:'Batas langkah tercapai; hasil parsial.',item_limit:'Batas 150 listing tercapai; hasil parsial.'};
        $('captureStatus').textContent=`Terbaca ${incoming.length} listing unik. ${reasons[response.reason]||'Kelengkapan halaman belum terverifikasi.'} Pilih listing yang sebanding; total terjual minimal 500. Label Terjual/Bln tidak dianggap total terjual.`;
      });
    });
  });
  $('includeAll').addEventListener('click',()=>{
    const items=currentItems(); if(!items.length)return;
    state.marketItems=(state.marketItems||[]).map(x=>norm(x.researchKeyword)===norm($('marketKeyword').value)&&R.eligible(x)?{...x,included:true}:x);
    save(); render(); $('captureStatus').textContent=`${items.length} listing dipilih dan masuk statistik.`;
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
  ['marketKeyword','hpp','feePct','fixedCost','ownPrice','voucherPct','voucherRp'].forEach(id=>$(id).addEventListener('input',()=>{save();render();}));
  chrome.storage.onChanged.addListener((changes,area)=>{
    const next=changes.scoutState?.newValue;
    if(area==='local'&&next?.updatedBy==='content'){state={...defaults,...next};hydrate();}
  });
  chrome.storage.local.get('scoutState',result=>{state={...defaults,...(result.scoutState||{})};hydrate();});
})();

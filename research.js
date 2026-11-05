/* Research eligibility is derived; captured historical records stay unchanged. */
(function (root) {
  'use strict';
  const positive = x => x !== null && x !== '' && Number.isFinite(Number(x)) && Number(x) > 0;
  const norm = x => String(x ?? '').trim().toLocaleLowerCase('id-ID').replace(/\s+/g,' ');
  function totalSold(item) {
    if (item.salesPeriod === '30d' || /30\s*(hari|days)|per bulan|bulan ini|terjual\s*\/\s*(bln|bulan|mo)/i.test(item.sales || '')) return null;
    const m = String(item.sales || '').trim().match(/^([\d.,]+)\s*(rb|ribu|k|jt|juta)?\+?\s*terjual$/i);
    if (!m) return null;
    const suffix = (m[2] || '').toLowerCase();
    const n = suffix ? Number(m[1].replace(',','.')) : Number(m[1].replace(/[.,]/g,''));
    return Number.isFinite(n) && n >= 0 ? Math.floor(n * (suffix ? /^(jt|juta)$/.test(suffix) ? 1000000 : 1000 : 1)) : null;
  }
  function unitPrice(item) {
    return positive(item.comparisonPrice) && Number.isInteger(Number(item.comparisonQty)) && Number(item.comparisonQty) > 0
      ? Number(item.comparisonPrice) / Number(item.comparisonQty) : null;
  }
  function matched(item, target) {
    return Boolean(item.matchConfirmed && norm(target) && norm(item.comparisonVariant) === norm(target) && unitPrice(item) !== null);
  }
  const eligible = item => totalSold(item) !== null && totalSold(item) >= 500 && positive(item.price);
  const tier = item => totalSold(item) === null ? 0 : totalSold(item) >= 1000 ? 2 : totalSold(item) >= 500 ? 1 : 0;
  // This release cannot extract a dated, explicit 30-day period reliably.
  // Preserve raw records, but never treat a mode choice or old flag as evidence.
  const verified30d = () => false;
  function selected(items) { return items.filter(x => x.included && eligible(x)); }
  function searchContext(value,keyword) {
    try {
      const u=new URL(value);
      if(u.protocol!=='https:'||!['shopee.co.id','www.shopee.co.id'].includes(u.hostname)||u.pathname!=='/search')return {ok:false,reason:'page'};
      const sort=u.searchParams.get('sortBy')||'relevancy';
      if(sort!=='relevancy')return {ok:false,reason:'sort'};
      if(!norm(keyword)||norm(u.searchParams.get('keyword'))!==norm(keyword))return {ok:false,reason:'keyword'};
      return {ok:true,keyword:norm(keyword),sort,page:u.searchParams.get('page')||'0',url:u.href};
    }catch{return {ok:false,reason:'page'};}
  }
  function captureItems(items,capture,keyword) {
    if(!capture?.id||!searchContext(capture.sourcePage,keyword).ok||norm(capture.keyword)!==norm(keyword)||capture.sort!=='relevancy')return [];
    return items.filter(x=>x.captureId===capture.id&&x.sourcePage===capture.sourcePage&&x.sourceSort==='relevancy'&&norm(x.researchKeyword)===norm(keyword));
  }

  function productKey(value) {
    try { const u=new URL(value);if(u.protocol!=='https:'||!/(^|\.)shopee\.co\.id$/.test(u.hostname))return '';
      const m=u.pathname.match(/-i\.(\d+)\.(\d+)/)||u.pathname.match(/\/product\/(\d+)\/(\d+)/);
      return m?m[1]+'.'+m[2]:u.origin+u.pathname.replace(/\/+$/,'');
    } catch{return '';}
  }
  const sameProduct=(url,urls)=>Boolean(productKey(url))&&urls.some(x=>productKey(x)===productKey(url));
  function keywords(items) {
    const seen=new Set(), samples=items.filter(x=>{
      try{if(!searchContext(x.sourcePage,new URL(x.sourcePage).searchParams.get('keyword')).ok)return false;}catch{return false;}
      const key=productKey(x.url)||x.id;if(seen.has(key))return false;seen.add(key);return true;
    });
    const stop=new Set('dan dengan untuk yang di ke dari isi jual ready stock stok murah promo diskon gratis free gift original ori official store mall terlaris cod codnya'.split(' '));
    const map=new Map(),stores=new Set();
    samples.forEach(x=>{
      const store=norm(x.store);const known=store&&!/tidak terbaca|listing shopee/.test(store);
      if(known)stores.add(store);
      const tokens=norm(x.name).replace(/[^\p{L}\p{N}\s]/gu,' ').split(/\s+/).filter(t=>t.length>1&&!stop.has(t)&&!/^\d+$/.test(t));
      const terms=new Set(tokens);
      for(let i=0;i<tokens.length-1;i++)terms.add(tokens[i]+' '+tokens[i+1]);
      terms.forEach(term=>{if(!map.has(term))map.set(term,{term,count:0,shops:new Set()});const entry=map.get(term);entry.count++;if(known)entry.shops.add(store);});
    });
    return {count:samples.length,stores:stores.size,words:[...map.values()].filter(x=>x.count>=2).sort((a,b)=>b.count-a.count||b.shops.size-a.shops.size||a.term.localeCompare(b.term)).slice(0,15).map(x=>({term:x.term,count:x.count,stores:x.shops.size}))};
  }
  function titleIdeas(seed,words) {
    const base=String(seed).trim().slice(0,120);
    const suggestions=words.filter(x=>x.term.includes(' ')&&!norm(base).includes(x.term)).slice(0,2);
    return [base,...suggestions.map(x=>base+' · [opsional jika sesuai: '+x.term+']')];
  }

  function priceSample(items) {
    const prices=items.map(x=>Number(x.price)).sort((a,b)=>a-b);
    const q=p=>{const pos=(prices.length-1)*p,lo=Math.floor(pos),hi=Math.ceil(pos);return prices[lo]+(prices[hi]-prices[lo])*(pos-lo);};
    if(prices.length<5)return {items:items.slice(),outliers:[],status:'small',lower:null,upper:null};
    const q1=q(.25),q3=q(.75),iqr=q3-q1;
    if(iqr===0)return {items:items.slice(),outliers:[],status:'flat',lower:null,upper:null};
    const lower=q1-1.5*iqr,upper=q3+1.5*iqr;
    const outside=x=>Number(x.price)<lower||Number(x.price)>upper;
    return {items:items.filter(x=>!outside(x)),outliers:items.filter(outside),status:'filtered',lower,upper};
  }
  root.ScoutResearch = {totalSold,unitPrice,matched,eligible,tier,verified30d,selected,productKey,sameProduct,keywords,titleIdeas,priceSample,searchContext,captureItems};
})(globalThis);

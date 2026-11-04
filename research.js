/* Research eligibility is derived; captured historical records stay unchanged. */
(function (root) {
  'use strict';
  const positive = x => x !== null && x !== '' && Number.isFinite(Number(x)) && Number(x) > 0;
  const norm = x => String(x ?? '').trim().toLocaleLowerCase('id-ID').replace(/\s+/g,' ');
  function totalSold(item) {
    if (item.salesPeriod === '30d' || /30\s*(hari|days)|per bulan|bulan ini/i.test(item.sales || '')) return null;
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
  const eligible = (item, target) => totalSold(item) !== null && totalSold(item) >= 500 && matched(item, target);
  const tier = item => totalSold(item) === null ? 0 : totalSold(item) >= 1000 ? 2 : totalSold(item) >= 500 ? 1 : 0;
  // This release cannot extract a dated, explicit 30-day period reliably.
  // Preserve raw records, but never treat a mode choice or old flag as evidence.
  const verified30d = () => false;
  function selected(items, target) {
    const seen = new Set();
    return items.filter(x => {
      if (!x.included || !eligible(x,target)) return false;
      const key = x.url || x.id;
      if (seen.has(key)) return false;
      seen.add(key); return true;
    });
  }
  root.ScoutResearch = {totalSold,unitPrice,matched,eligible,tier,verified30d,selected};
})(globalThis);

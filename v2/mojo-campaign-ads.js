/* One source for a campaign's ads (Demandbase sample), used by the campaign Creatives tab,
   campaign comparison and the Channels cards. Each ad is judged against its own campaign. */
window.MojoCampaignAds = (() => {
  const ART = [
    ['assets/acme-creative-handoff.svg', 'Make the handoff the easy part', 'Display'],
    ['assets/acme-creative-buyers.svg', 'Every buyer. One flow.', 'Display'],
    ['assets/acme-creative-momentum.svg', 'Keep momentum moving', 'Native']
  ];
  const SHARE = [0.22, 0.17, 0.12], CLICK = [0.24, 0.18, 0.11];
  const OVERRIDE = {'2026-Q4-HC-ICP-NA-Display': [1.12, 1, 0.42]};
  const num = v => Number(String(v ?? '').replace(/[^\d.]/g, '')) || 0;
  const cache = new Map();
  function ads(name, totals = {}) {
    const spend = num(totals.spend ?? totals.spent), impressions = num(totals.impressions), clicks = num(totals.clicks);
    if (!impressions || !clicks) return [];
    const key = `${name}|${impressions}|${clicks}`;
    if (cache.has(key)) return cache.get(key);
    let seed = [...String(name)].reduce((t, c) => (t * 31 + c.charCodeAt(0)) >>> 0, 7);
    const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return (seed & 0x7fffffff) / 0x7fffffff; };
    const short = String(name).replace(/^\d{4}-Q\d-/, '').replace(/[^A-Za-z0-9]+/g, '').slice(0, 18) || 'Campaign';
    const factors = OVERRIDE[name] || SHARE.map(() => 0.8 + rnd() * 0.45);
    const list = ART.map(([img, headline, format], i) => {
      const views = Math.round(impressions * SHARE[i]);
      const c = Math.max(1, Math.round(clicks * CLICK[i] * factors[i]));
      return {id: `${format}_${short}_v${i + 1}`, headline, img, format, spend: spend * SHARE[i], impressions: views, clicks: c, ctr: c / views};
    });
    const avg = list.reduce((t, a) => t + a.clicks, 0) / list.reduce((t, a) => t + a.impressions, 0);
    const best = list.reduce((a, b) => (b.ctr > a.ctr ? b : a));
    list.forEach(a => {
      a.vsAvg = a.ctr / avg;
      a.status = a.impressions < 20000 ? 'Too new to judge' : a.vsAvg < 0.7 ? 'Swap test candidate' : a === best && a.vsAvg >= 1.05 ? 'Doing best' : 'Holding';
    });
    list.avg = avg;
    cache.set(key, list);
    return list;
  }
  ads.statusClass = s => ({'Doing best': 'is-best', 'Swap test candidate': 'is-swap', 'Too new to judge': 'is-new'}[s] || 'is-hold');
  return ads;
})();

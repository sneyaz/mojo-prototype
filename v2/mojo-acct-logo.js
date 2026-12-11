/* Placeholder logos for sample (fictional) accounts: a brand-colored tile with a simple mark,
   so lists read like real companies without using anyone's real logo. */
window.MojoAcctLogo = (() => {
  const COLORS = ['#1f3a8a', '#0f766e', '#b45309', '#6d28d9', '#be123c', '#0369a1', '#4d7c0f', '#1e293b', '#c2410c', '#0e7490', '#7e22ce', '#15803d'];
  const MARKS = {
    cross: '<path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z" fill="#fff"/>',
    pulse: '<path d="M3 12h4l2-4 3 8 2-5 1 1h6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    leaf: '<path d="M5 19C5 10 11 5 19 5c0 8-5 14-14 14Z" fill="#fff"/><path d="M5 19 13 11" stroke="currentColor" stroke-width="1.6"/>',
    rings: '<circle cx="9.5" cy="12" r="5" fill="none" stroke="#fff" stroke-width="2.2"/><circle cx="14.5" cy="12" r="5" fill="none" stroke="#fff" stroke-width="2.2"/>',
    hex: '<path d="M12 3.5 19.5 8v8L12 20.5 4.5 16V8Z" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.4" fill="#fff"/>',
    chev: '<path d="m5 9 7-5 7 5M5 15l7-5 7 5M5 21l7-5 7 5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    bars: '<rect x="4.5" y="13" width="4" height="7" rx="1" fill="#fff"/><rect x="10" y="9" width="4" height="11" rx="1" fill="#fff"/><rect x="15.5" y="4" width="4" height="16" rx="1" fill="#fff"/>',
    sun: '<path d="M4 17a8 8 0 0 1 16 0Z" fill="#fff"/><path d="M2.5 20h19" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>',
    diamond: '<path d="M12 3 21 12 12 21 3 12Z" fill="#fff"/><path d="M12 3v18" stroke="currentColor" stroke-width="1.8"/>',
    wave: '<path d="M3 10c3-3 6 3 9 0s6-3 9 0M3 16c3-3 6 3 9 0s6-3 9 0" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>',
    orbit: '<circle cx="12" cy="12" r="3.2" fill="#fff"/><ellipse cx="12" cy="12" rx="9" ry="4" fill="none" stroke="#fff" stroke-width="1.8" transform="rotate(-25 12 12)"/>',
    peak: '<path d="m2.5 19 6.5-10 4 6 2.5-3.5 6 7.5Z" fill="#fff"/>'
  };
  const HEALTH = ['cross', 'pulse', 'leaf', 'hex'], ALL = Object.keys(MARKS);
  return name => {
    const n = String(name);
    let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const pool = /health|medical|clinic|care|hospital|bio|pharma|med\b/i.test(n) ? HEALTH : ALL;
    const mark = pool[h % pool.length], bg = COLORS[(h >>> 3) % COLORS.length], radius = (h >>> 7) % 3 === 0 ? '50%' : '7px';
    return `<span class="acct-logo" aria-hidden="true" style="background:${bg};color:${bg};border-radius:${radius};display:inline-grid;place-items:center"><svg viewBox="0 0 24 24" style="width:66%;height:66%;display:block">${MARKS[mark]}</svg></span>`;
  };
})();

/* Placeholder logos for sample (fictional) accounts: a colored tile with initials. */
window.MojoAcctLogo = (() => {
  const COLORS = [['#1f2a6b','#fff'],['#0f766e','#fff'],['#b45309','#fff'],['#7c3aed','#fff'],['#be123c','#fff'],['#0369a1','#fff'],['#4d7c0f','#fff'],['#334155','#fff'],['#e8e0f5','#5b3fa0'],['#dff3ea','#1f6b45']];
  const SHAPES = ['8px', '50%', '6px 6px 6px 1px'];
  return name => {
    const words = String(name).replace(/[^A-Za-z ]/g, ' ').trim().split(/\s+/);
    const initials = ((words[0]?.[0] || '') + (words[1]?.[0] || words[0]?.[1] || '')).toUpperCase();
    let h = 0; for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const [bg, fg] = COLORS[h % COLORS.length], radius = SHAPES[(h >> 4) % SHAPES.length];
    return `<span class="acct-logo" aria-hidden="true" style="background:${bg};color:${fg};border-radius:${radius}">${initials}</span>`;
  };
})();

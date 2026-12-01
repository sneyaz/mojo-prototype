/* Creatives (prototype): one library of ads across channels.
   A creative is one message with a version per channel. Mojo manages versions on the account's DSP
   and shows other channels view-only until their APIs allow more. Results stay in each campaign's
   report; readiness problems surface in the Campaigns Feed and are fixed in place.
   Loads on Creatives.html (renders the library) and on campaign pages (drawer + upload only). */
window.MojoCreatives = (() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const slug = t => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const whole = v => new Intl.NumberFormat('en-US').format(Math.round(v));
  const KEY = 'mojo-creatives-v2';
  const campaignHref = name => `Portfolio.html#campaign=${encodeURIComponent(name)}&tab=creatives`;

  /* Channels: adding one (Reddit, Meta…) is a connection plus these flags, not new screens. */
  const CH = {
    dba: {name: 'Demandbase Ads', short: 'Demandbase', logo: 'assets/demandbase.png', manage: true},
    li: {name: 'LinkedIn Ads', short: 'LinkedIn', logo: 'assets/linkedin.png', manage: false, tool: 'Campaign Manager'},
    g: {name: 'Google Ads', short: 'Google', logo: 'assets/google-ads.svg', manage: false, tool: 'Google Ads'}
  };
  const UTM = ch => `utm_source=${{dba: 'demandbase', li: 'linkedin', g: 'google'}[ch]}`;

  const SEED = [
    {name: 'Make the handoff the easy part', sub: 'One place for every revenue team.', img: 'assets/acme-creative-handoff.svg', updated: 'Oct 2', versions: [
      {ch: 'dba', format: 'Display', sizes: [['300×250', 'ok'], ['728×90', 'ok'], ['160×600', 'ok']], landing: 'acme.com/handoff?utm_source=demandbase&utm_medium=display', used: ['2026-Q4-Customer-TryIt-NA', '2026-Q4-ENT-TAL-NA-ABX', '2026-Q4-HC-ICP-NA-Display'], imp: 1184000, clicks: 1658},
      {ch: 'li', format: 'Single image', sizes: [['1200×627', 'ok']], landing: 'acme.com/handoff?utm_source=linkedin&utm_medium=paid_social', used: ['Q4 Enterprise Pipeline'], imp: 107976, clicks: 1168}]},
    {name: 'Every buyer. One flow.', sub: 'Bring the whole buying group along.', img: 'assets/acme-creative-buyers.svg', updated: 'Oct 2', versions: [
      {ch: 'dba', format: 'Display', sizes: [['300×250', 'ok'], ['728×90', 'ok'], ['300×600', 'rejected']], landing: 'acme.com/buying-groups?utm_source=demandbase&utm_medium=display', used: ['2026-Q4-Customer-TryIt-NA', '2026-Q4-FSI-ICP-NA-Display'], imp: 842000, clicks: 977, issue: {kind: 'rejected', size: '300×600', text: '300×600 was rejected: too much text over the image.'}},
      {ch: 'li', format: 'Single image', sizes: [['1200×627', 'ok']], landing: 'acme.com/buying-groups?utm_source=linkedin&utm_medium=paid_social', used: ['Q4 Enterprise Pipeline'], imp: 71984, clicks: 550}]},
    {name: 'Keep momentum moving', sub: 'Turn interest into meetings.', img: 'assets/acme-creative-momentum.svg', updated: 'Oct 9', versions: [
      {ch: 'dba', format: 'Native', sizes: [['1200×627', 'ok'], ['627×627', 'ok']], landing: 'acme.com/momentum?utm_source=demandbase&utm_medium=native', used: ['2026-Q4-HC-ICP-NA-Display', '2026-Q4-Customer-TryIt-NA'], imp: 512000, clicks: 154}]},
    {name: 'Build a stronger Q4 pipeline', sub: 'Connect with teams looking for a better way forward.', search: true, updated: 'Oct 1', versions: [
      {ch: 'g', format: 'Responsive search', sizes: [['12 headlines', 'ok'], ['4 descriptions', 'ok']], landing: 'acme.com/pipeline?utm_source=google&utm_medium=cpc', used: ['Q4 Pipeline Search'], imp: 0, clicks: 0}]},
    {name: 'Get ready for your next growth opportunity', sub: 'Plan the next campaign with a clear path to pipeline.', search: true, updated: 'Sep 24', versions: [
      {ch: 'g', format: 'Responsive search', sizes: [['10 headlines', 'ok'], ['3 descriptions', 'ok']], landing: 'acme.com/go-prep?utm_source=google&utm_medium=cpc', used: ['GO Prep'], imp: 148400, clicks: 1187}]},
    {name: 'Keep the conversation moving', sub: 'A timely reason for buying teams to come back.', tone: 'plum', updated: 'Oct 8', versions: [
      {ch: 'g', format: 'Responsive display', sizes: [['1200×628', 'ok'], ['1200×1200', 'ok']], landing: 'acme.com/demo?utm_source=google&utm_medium=display', used: ['Enterprise Retargeting'], imp: 0, clicks: 0}]},
    {name: 'See your pipeline in one place', sub: 'Marketing and sales, same accounts.', tone: 'teal', updated: 'Oct 14', versions: [
      {ch: 'dba', format: 'Display', sizes: [['300×250', 'ok'], ['728×90', 'ok'], ['160×600', 'ok']], landing: 'acme.com/pipeline?utm_source=demandbase&utm_medium=display', used: ['2026-Q4-MFG-TAL-NA-ABX', '2026-Q4-EMEA-TAL-ABX'], imp: 611000, clicks: 691}]},
    {name: 'Security teams trust Acme', sub: 'SOC 2 Type II. SSO. Audit trails.', tone: 'navy', updated: 'Oct 6', versions: [
      {ch: 'dba', format: 'Display', sizes: [['300×250', 'ok'], ['728×90', 'ok']], landing: 'acme.com/security?utm_source=demandbase&utm_medium=display', used: ['Q4FY26_CSA_Cloud_Path_Security_Display'], imp: 963624, clicks: 1012}]},
    {name: 'The ROI of connected GTM', sub: 'Free eBook: 12 teams, one playbook.', tone: 'sand', updated: 'Oct 20', versions: [
      {ch: 'dba', format: 'Native', sizes: [['1200×627', 'ok']], landing: 'acme.com/ebook/connected-gtm', used: ['2026-Q4-eBook-ConnectedGTM'], imp: 391339, clicks: 364, issue: {kind: 'utm', text: 'The landing page has no UTMs, so visits can’t be tied to this ad.'}},
      {ch: 'li', format: 'Document ad', sizes: [['PDF · 12 pages', 'ok']], landing: 'LinkedIn Lead Gen Form', used: [], imp: 0, clicks: 0}]},
    {name: 'Pricing that scales with you', sub: 'Start small. Grow without surprises.', tone: 'plum', updated: 'Oct 21', versions: [
      {ch: 'dba', format: 'Display', sizes: [['300×250', 'ok'], ['728×90', 'ok']], landing: 'acme.com/pricing?utm_source=demandbase&utm_medium=retargeting', used: ['2026-Q4-Retargeting-Pricing-Page'], imp: 321220, clicks: 241}]},
    {name: 'Mid-market made simple', sub: 'Set up in a week, not a quarter.', tone: 'green', updated: 'Oct 16', versions: [
      {ch: 'dba', format: 'Display', sizes: [['300×250', 'ok'], ['728×90', 'ok'], ['160×600', 'ok']], landing: 'acme.com/mid-market?utm_source=demandbase&utm_medium=display', used: ['2026-Q4-MM-All-NA', '2026-Q4-MM-All-EMEA'], imp: 1165000, clicks: 876}]},
    {name: 'One platform for every team', sub: 'Now with local support in Benelux.', tone: 'teal', updated: 'Oct 23', versions: [
      {ch: 'dba', format: 'Display', sizes: [['300×250', 'ok'], ['728×90', 'ok']], landing: 'acme.com/nl?utm_source=demandbase&utm_medium=display', used: ['2026-Q4-EMEA-Benelux'], imp: 327547, clicks: 223}]},
    {name: 'Plan Q1 before the holidays', sub: 'Lock budgets while teams are focused.', tone: 'sand', updated: 'Nov 18', versions: [
      {ch: 'dba', format: 'Display', sizes: [['300×250', 'ok'], ['728×90', 'ok']], landing: 'acme.com/q1-planning?utm_source=demandbase&utm_medium=display', used: [], imp: 0, clicks: 0},
      {ch: 'li', format: 'Single image', sizes: [['1080×1080', 'ok']], landing: 'acme.com/q1-planning?utm_source=linkedin&utm_medium=paid_social', used: [], imp: 0, clicks: 0}]},
    {name: 'Try Acme free for 14 days', sub: 'No card needed.', tone: 'plum', updated: 'Today', note: 'Uploaded in chat', versions: [
      {ch: 'dba', format: 'Display', sizes: [['300×250', 'review'], ['728×90', 'review'], ['160×600', 'review']], landing: 'acme.com/try?utm_source=demandbase&utm_medium=display', used: [], imp: 0, clicks: 0}]},
    {name: 'Personalize every page', sub: 'Q3 Aster launch.', tone: 'navy', updated: 'Sep 30', archived: true, note: 'Ran in Q3FY26_Aster_Personalization_Display', versions: [
      {ch: 'dba', format: 'Display', sizes: [['300×250', 'ok'], ['728×90', 'ok']], landing: 'acme.com/aster?utm_source=demandbase&utm_medium=display', used: [], imp: 1958746, clicks: 1410}]}
  ].map(c => ({...c, id: slug(c.name)}));

  /* ---------- State ---------- */
  let saved = {added: [], edits: {}};
  try { saved = {added: [], edits: {}, ...(JSON.parse(localStorage.getItem(KEY)) || {})}; } catch {}
  const clone = o => JSON.parse(JSON.stringify(o));
  const items = saved.added.map(clone).concat(SEED.map(clone));
  for (const c of items) {
    const e = saved.edits[c.id]; if (!e) continue;
    if (e.name) c.name = e.name;
    if ('archived' in e) c.archived = e.archived;
    for (const v of c.versions) Object.assign(v, e.v?.[v.ch] || {});
  }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} };
  const addedOf = c => saved.added.find(x => x.id === c.id);
  const editConcept = (c, patch) => { Object.assign(c, patch); const a = addedOf(c); if (a) Object.assign(a, patch); else saved.edits[c.id] = {...(saved.edits[c.id] || {}), ...patch}; persist(); };
  const editVersion = (c, ch, patch) => {
    Object.assign(c.versions.find(x => x.ch === ch), patch);
    const a = addedOf(c);
    if (a) Object.assign(a.versions.find(x => x.ch === ch), patch);
    else { const e = saved.edits[c.id] = saved.edits[c.id] || {}; e.v = e.v || {}; e.v[ch] = {...(e.v[ch] || {}), ...patch}; }
    persist();
  };

  const vStatus = v => v.used.length ? 'live' : v.sizes.some(s => s[1] === 'review') ? 'review' : 'ready';
  const status = c => c.archived ? 'archived' : c.versions.some(v => vStatus(v) === 'live') ? 'live' : c.versions.some(v => vStatus(v) === 'review') ? 'review' : 'ready';
  const issueOf = c => { if (c.archived) return null; const v = c.versions.find(x => x.issue); return v ? {...v.issue, ch: v.ch} : null; };
  const usedAll = c => [...new Set(c.versions.flatMap(v => v.used))];
  const statusLabel = c => { const s = status(c), n = usedAll(c).length; return s === 'live' ? `Live in ${n} campaign${n === 1 ? '' : 's'}` : s === 'review' ? 'In review' : s === 'archived' ? 'Archived' : 'Ready, not in a campaign'; };
  const hasUtm = v => /utm_/.test(v.landing) || !/\./.test(v.landing);

  const thumb = (c, big = false) => c.img
    ? `<img src="${esc(c.img)}" alt="${esc(c.name)} ad">`
    : c.search
      ? `<div class="mcr-tile is-search${big ? ' is-big' : ''}" role="img" aria-label="${esc(c.name)} search ad"><span class="mcr-s-src"><i>A</i>Acme Co · acme.com</span><strong>${esc(c.name)}</strong><small>${esc(c.sub || '')}</small></div>`
      : `<div class="mcr-tile is-${esc(c.tone || 'plum')}${big ? ' is-big' : ''}" role="img" aria-label="${esc(c.name)} ad"><span class="mcr-tile-brand">Acme Co</span><strong>${esc(c.name)}</strong><small>${esc(c.sub || '')}</small><em>Learn more →</em></div>`;
  const logo = ch => `<img class="mcr-ch-logo" src="${CH[ch].logo}" alt="${esc(CH[ch].name)}" title="${esc(CH[ch].name)}">`;

  /* ---------- Library page ---------- */
  const root = document.querySelector('main.mcr');
  const state = {channel: 'all', status: 'all', format: 'all', campaign: 'all', q: '', all: false};
  const PAGE = 12;
  const view = () => { const h = location.hash.replace('#', ''); const [tab, id] = h.split(':'); return {tab: tab === 'best-practices' ? tab : 'library', id}; };

  function render() {
    if (!root) return;
    if (location.hash.startsWith('#feed')) { state.status = 'attention'; history.replaceState(null, '', '#library'); }
    const {tab, id} = view();
    document.querySelectorAll('[data-mcr-tab]').forEach(a => a.dataset.mcrTab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    if (tab === 'best-practices') renderPractices(); else renderLibrary();
    if (id && !drawer) openDrawer(id);
  }


  /* shadcn/ui Select, in vanilla JS: a trigger button + listbox popover over the native <select> (kept for value and change events). */
  const CHEVRON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  let shadUid = 0;
  function shadSelect(sel) {
    const id = `shad-${++shadUid}`, opts = [...sel.options];
    const wrap = document.createElement('div'); wrap.className = 'shad-select';
    const label = sel.closest('label')?.querySelector('span')?.textContent || '';
    wrap.innerHTML = `<button type="button" class="shad-trigger" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="${id}" aria-label="${esc(label)}" data-shad-for="${esc(sel.dataset.mcrF || '')}"><span class="shad-value">${esc(sel.selectedOptions[0]?.text || '')}</span>${CHEVRON}</button>
      <div class="shad-content" id="${id}" role="listbox" tabindex="-1" hidden>${opts.map((o, i) => `<div class="shad-item" role="option" id="${id}-${i}" data-i="${i}" aria-selected="${o.selected}"><span>${esc(o.text)}</span><i>${CHECK}</i></div>`).join('')}</div>`;
    sel.hidden = true; sel.tabIndex = -1; sel.after(wrap);
    const trigger = wrap.querySelector('.shad-trigger'), list = wrap.querySelector('.shad-content'), items = [...list.children];
    let active = sel.selectedIndex;
    const highlight = i => { active = (i + items.length) % items.length; items.forEach((el, j) => el.classList.toggle('is-active', j === active)); list.setAttribute('aria-activedescendant', items[active].id); items[active].scrollIntoView({block: 'nearest'}); };
    const open = () => { if (!list.hidden) return; document.querySelectorAll('.shad-content:not([hidden])').forEach(o => o.previousElementSibling?.click()); list.hidden = false; trigger.setAttribute('aria-expanded', 'true'); highlight(sel.selectedIndex); list.focus(); };
    const close = (refocus = true) => { list.hidden = true; trigger.setAttribute('aria-expanded', 'false'); if (refocus) trigger.focus(); };
    const choose = i => { close(); if (i === sel.selectedIndex) return; sel.selectedIndex = i; sel.dispatchEvent(new Event('change', {bubbles: true})); };
    trigger.addEventListener('click', () => list.hidden ? open() : close());
    trigger.addEventListener('keydown', e => { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); open(); } });
    list.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); highlight(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(active - 1); }
      else if (e.key === 'Home') { e.preventDefault(); highlight(0); }
      else if (e.key === 'End') { e.preventDefault(); highlight(items.length - 1); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === 'Tab') close(false);
      else if (e.key.length === 1) { const k = e.key.toLowerCase(); const n = items.findIndex((el, j) => j > active && el.textContent.trim().toLowerCase().startsWith(k)); const f = n < 0 ? items.findIndex(el => el.textContent.trim().toLowerCase().startsWith(k)) : n; if (f >= 0) highlight(f); }
    });
    list.addEventListener('pointermove', e => { const it = e.target.closest('.shad-item'); if (it) highlight(Number(it.dataset.i)); });
    list.addEventListener('click', e => { const it = e.target.closest('.shad-item'); if (it) choose(Number(it.dataset.i)); });
    document.addEventListener('pointerdown', e => { if (!list.hidden && !wrap.contains(e.target)) close(false); });
  }
  function renderLibrary() {
    const campaigns = [...new Set(items.flatMap(usedAll))].sort();
    const formats = [...new Set(items.flatMap(c => c.versions.map(v => v.format)))].sort();
    const attention = items.filter(issueOf).length;
    const matches = c =>
      (state.status === 'all' ? status(c) !== 'archived' : state.status === 'attention' ? !!issueOf(c) : status(c) === state.status) &&
      (state.channel === 'all' || c.versions.some(v => v.ch === state.channel)) &&
      (state.format === 'all' || c.versions.some(v => v.format === state.format)) &&
      (state.campaign === 'all' || usedAll(c).includes(state.campaign)) &&
      (!state.q || `${c.name} ${c.sub} ${c.versions.map(v => v.landing).join(' ')}`.toLowerCase().includes(state.q.toLowerCase()));
    const shown = items.filter(matches);
    const list = state.all ? shown : shown.slice(0, PAGE);
    const opt = (k, v, l) => `<option value="${esc(v)}"${state[k] === v ? ' selected' : ''}>${esc(l)}</option>`;
    root.innerHTML = `<section class="mcr-page">
      <header class="mcr-head"><div><h1>Creative library</h1><p>Every ad across your channels: where it runs, whether it’s ready, and what to retire.</p></div><span class="mcr-count">${items.filter(c => !c.archived).length} creatives</span></header>
      <div class="mcr-strip"><span class="mcr-strip-label">Channels</span>${Object.values(CH).map(ch => `<span class="mcr-src"><img src="${ch.logo}" alt=""><b>${esc(ch.short)}</b><em>${ch.manage ? 'Managed here' : 'View only'}</em></span>`).join('')}<a class="mcr-add-ch" href="Connections.html">+ Add a channel</a><button type="button" class="mcr-attn${attention ? ' is-warn' : ''}" data-mcr-attn>${attention} need${attention === 1 ? 's' : ''} attention →</button></div>
      <div class="mcr-filters">
        <label><span>Channel</span><select data-mcr-f="channel">${opt('channel', 'all', 'All channels')}${Object.entries(CH).map(([k, ch]) => opt('channel', k, ch.name)).join('')}</select></label>
        <label><span>Status</span><select data-mcr-f="status">${[['all', 'All active'], ['live', 'Live'], ['attention', 'Needs attention'], ['ready', 'Ready, not in a campaign'], ['review', 'In review'], ['archived', 'Archived']].map(([v, l]) => opt('status', v, l)).join('')}</select></label>
        <label><span>Format</span><select data-mcr-f="format">${opt('format', 'all', 'All formats')}${formats.map(f => opt('format', f, f)).join('')}</select></label>
        <label><span>Used in</span><select data-mcr-f="campaign">${opt('campaign', 'all', 'All campaigns')}${campaigns.map(n => opt('campaign', n, n)).join('')}</select></label>
        <label class="mcr-search"><span>Search</span><input type="search" data-mcr-q placeholder="Message or landing page" value="${esc(state.q)}"></label>
      </div>
      ${shown.length ? `<div class="mcr-grid">${list.map(card).join('')}</div>${shown.length > list.length ? `<div class="mcr-more"><span>Showing ${list.length} of ${shown.length}</span><button type="button" class="mcr-btn" data-mcr-all>Show all ${shown.length}</button></div>` : ''}` : `<div class="mcr-empty"><strong>No creatives match</strong><p>Try another channel, status or campaign.</p></div>`}
    </section>`;
    root.querySelectorAll('[data-mcr-f]').forEach(sel => { sel.addEventListener('change', () => { const k = sel.dataset.mcrF; state[k] = sel.value; state.all = false; renderLibrary(); root.querySelector(`[data-shad-for="${k}"]`)?.focus(); }); shadSelect(sel); });
    const q = root.querySelector('[data-mcr-q]');
    q.addEventListener('input', () => { state.q = q.value; const pos = q.selectionStart; renderLibrary(); const n = root.querySelector('[data-mcr-q]'); n.focus(); n.setSelectionRange(pos, pos); });
  }

  const card = c => { const iss = issueOf(c); return `<button type="button" class="mcr-card${c.archived ? ' is-archived' : ''}" data-mcr-open="${esc(c.id)}">
      <span class="mcr-thumb">${thumb(c)}</span>
      <span class="mcr-card-body">
        <strong>${esc(c.name)}</strong>
        <span class="mcr-chs">${c.versions.map(v => `<span>${logo(v.ch)}${esc(v.format)}</span>`).join('')}</span>
        <span class="mcr-status is-${status(c)}"><i></i>${esc(statusLabel(c))}</span>
        ${iss ? `<span class="mcr-issue">${esc(iss.text)}</span>` : ''}
      </span>
    </button>`; };

  function renderPractices() {
    const groups = [
      ['Every channel', [['Landing pages', 'Every version needs UTMs so visits tie back to the ad. Mojo adds them on upload if they’re missing.'], ['Naming', 'Name a creative by its message (“Every buyer. One flow.”), not by campaign, so it can run in many campaigns and channels.'], ['Approval', 'New files go to each publisher or platform for review. Nothing runs until it’s approved.']]],
      ['Demandbase Ads', [['Sizes', '300×250, 728×90 and 160×600 cover most placements. Add 300×600 only if text stays a small part of the image.'], ['Files', 'PNG, JPG or GIF, under 150 KB each.']]],
      ['LinkedIn Ads', [['Single image', '1200×627 or 1080×1080. Keep the intro text short: only the first ~150 characters show before “see more”.']]],
      ['Google Ads', [['Responsive search', 'Up to 15 headlines (30 characters) and 4 descriptions (90 characters). Give Google varied messages to combine.']]]
    ];
    root.innerHTML = `<section class="mcr-page"><header class="mcr-head"><div><h1>Creative best practices</h1><p>What Mojo checks before a creative goes live, by channel.</p></div></header>
      ${groups.map(([g, rules]) => `<section class="mcr-rule-group"><h2>${esc(g)}</h2><ol class="mcr-rules">${rules.map(([t, d]) => `<li><strong>${esc(t)}</strong><p>${esc(d)}</p></li>`).join('')}</ol></section>`).join('')}</section>`;
  }

  /* ---------- Detail drawer (works on any page) ---------- */
  let drawer, onKey;
  function closeDrawer() {
    drawer?.remove(); drawer = null;
    if (onKey) document.removeEventListener('keydown', onKey);
    if (root && view().id) history.replaceState(null, '', `#${view().tab}`);
  }
  function archiveNote(c) {
    const managed = c.versions.filter(v => CH[v.ch].manage);
    const n = managed.reduce((sum, v) => sum + v.used.length, 0);
    const others = c.versions.filter(v => !CH[v.ch].manage).map(v => CH[v.ch].short);
    const first = n ? `This stops it in ${n} ${CH.dba.short} campaign${n === 1 ? '' : 's'}. Their other ads keep running.` : 'It isn’t running in a campaign here.';
    return others.length ? `${first} The ${others.join(' and ')} version${others.length > 1 ? 's stay' : ' stays'} as is.` : first;
  }
  function openDrawer(c, opts = {}) {
    if (typeof c === 'string') c = items.find(i => i.id === c);
    if (!c) return;
    drawer?.remove();
    drawer = document.createElement('div');
    drawer.className = 'mcr-drawer';
    let editing = opts.landing ? {kind: 'landing', ch: opts.landing} : null;
    let confirmArchive = false;
    const draw = () => {
      const iss = issueOf(c);
      const managed = c.versions.some(v => CH[v.ch].manage);
      drawer.innerHTML = `<div class="mcr-scrim" data-mcr-close></div>
        <aside class="mcr-panel" role="dialog" aria-modal="true" aria-labelledby="mcr-d-title">
          <header class="mcr-panel-head"><span class="mcr-status is-${status(c)}"><i></i>${esc(statusLabel(c))}</span><span>${root ? '' : `<a class="mcr-link" href="Creatives.html#library:${esc(c.id)}">Open in library →</a>`}<button type="button" class="mcr-x" data-mcr-close aria-label="Close">×</button></span></header>
          <div class="mcr-panel-body">
            <div class="mcr-preview">${thumb(c, true)}</div>
            <div class="mcr-name-row">${editing?.kind === 'name'
              ? `<form class="mcr-inline" data-mcr-form="name"><label class="sr-only" for="mcr-rn">Creative name</label><input id="mcr-rn" value="${esc(c.name)}"><button class="mcr-btn-primary">Save</button><button type="button" class="mcr-link" data-mcr-cancel>Cancel</button></form>`
              : `<h2 id="mcr-d-title">${esc(c.name)}</h2><button type="button" class="mcr-link" data-mcr-rename>Rename</button>`}</div>
            ${iss ? `<div class="mcr-callout"><p>${logo(iss.ch)}<span>${esc(iss.text)}</span></p><button type="button" class="mcr-link" data-mcr-fix="${iss.kind}">${iss.kind === 'rejected' ? `Replace the ${esc(iss.size)} file` : 'Add UTMs'} →</button></div>` : ''}
            <section class="mcr-where"><h3>Where it runs</h3>
              ${c.versions.map(v => { const ch = CH[v.ch]; const editingThis = editing?.kind === 'landing' && editing.ch === v.ch; return `<article class="mcr-ver">
                <header>${logo(v.ch)}<b>${esc(ch.name)}</b><span class="mcr-cap${ch.manage ? ' is-managed' : ''}">${ch.manage ? 'Managed here' : 'View only'}</span></header>
                <dl>
                  <div><dt>Format</dt><dd>${esc(v.format)}</dd></div>
                  <div><dt>Versions</dt><dd class="mcr-sizes">${v.sizes.map(([s, st]) => `<span class="is-${st}">${esc(s)}${st === 'rejected' ? ' · Rejected' : st === 'review' ? ' · In review' : ''}</span>`).join('')}</dd></div>
                  <div><dt>Landing page</dt><dd>${editingThis
                    ? `<form class="mcr-inline" data-mcr-form="landing" data-ch="${v.ch}"><label class="sr-only" for="mcr-lp">Landing page</label><input id="mcr-lp" value="${esc(v.landing)}"><button class="mcr-btn-primary">Save</button><button type="button" class="mcr-link" data-mcr-cancel>Cancel</button></form>${hasUtm(v) ? '' : '<p class="mcr-hint">Mojo adds UTMs when you save.</p>'}`
                    : `<span class="mcr-landing">${esc(v.landing)}</span>${hasUtm(v) ? '' : '<span class="mcr-warn-text">No UTMs</span>'}${ch.manage ? `<button type="button" class="mcr-link" data-mcr-landing="${v.ch}">Change</button>` : ''}`}</dd></div>
                  <div><dt>Used in</dt><dd>${v.used.length ? `<span class="mcr-used-list">${v.used.map(n => `<a href="${campaignHref(n)}">${esc(n)}</a>`).join('')}</span>` : '<span class="mcr-muted">Not in a campaign</span>'}</dd></div>
                  ${v.imp ? `<div><dt>Delivery</dt><dd class="mcr-muted">${whole(v.imp)} impressions · ${(v.clicks / v.imp * 100).toFixed(2)}% CTR</dd></div>` : ''}
                </dl>
                ${ch.manage ? '' : `<p class="mcr-hint">Edit this version in ${esc(ch.tool)}. Changes sync back here.</p>`}
              </article>`; }).join('')}
              <p class="mcr-hint">Compare ads inside each campaign’s report.</p>
            </section>
          </div>
          <footer class="mcr-panel-foot">${confirmArchive
            ? `<p class="mcr-confirm-text">${esc(archiveNote(c))}</p><button type="button" class="mcr-btn" data-mcr-keep>Keep it</button><button type="button" class="mcr-btn-danger" data-mcr-archive-yes>Archive</button>`
            : `${c.archived ? '<button type="button" class="mcr-btn" data-mcr-restore>Restore</button>' : managed ? '<button type="button" class="mcr-btn" data-mcr-archive>Archive</button>' : ''}<button type="button" class="mcr-btn" data-mcr-ask>Ask Mojo</button>`}</footer>
        </aside>`;
    };
    draw();
    document.body.append(drawer);
    if (root) history.replaceState(null, '', `#${view().tab}:${c.id}`);
    const refresh = () => { draw(); if (root) renderLibrary(); document.dispatchEvent(new CustomEvent('mojo:creatives-updated', {detail: {id: c.id}})); };
    drawer.addEventListener('click', e => {
      const t = e.target;
      if (t.closest('[data-mcr-close]')) return closeDrawer();
      if (t.closest('[data-mcr-ask]')) { closeDrawer(); window.MojoOpenChat?.(`Tell me about the creative “${c.name}”`, true); return; }
      if (t.closest('[data-mcr-rename]')) { editing = {kind: 'name'}; draw(); drawer.querySelector('#mcr-rn')?.select(); return; }
      if (t.closest('[data-mcr-landing]')) { editing = {kind: 'landing', ch: t.closest('[data-mcr-landing]').dataset.mcrLanding}; draw(); drawer.querySelector('#mcr-lp')?.focus(); return; }
      if (t.closest('[data-mcr-cancel]')) { editing = null; draw(); return; }
      if (t.closest('[data-mcr-archive]')) { confirmArchive = true; draw(); return; }
      if (t.closest('[data-mcr-keep]')) { confirmArchive = false; draw(); return; }
      if (t.closest('[data-mcr-archive-yes]')) { confirmArchive = false; editConcept(c, {archived: true}); c.versions.filter(v => CH[v.ch].manage).forEach(v => editVersion(c, v.ch, {used: []})); refresh(); return; }
      if (t.closest('[data-mcr-restore]')) { editConcept(c, {archived: false}); refresh(); return; }
      const fix = t.closest('[data-mcr-fix]');
      if (fix) { const iss = issueOf(c); if (fix.dataset.mcrFix === 'utm') { editing = {kind: 'landing', ch: iss.ch}; draw(); drawer.querySelector('#mcr-lp')?.focus(); } else { closeDrawer(); openUpload({replace: c, ch: iss.ch, size: iss.size}); } }
    });
    drawer.addEventListener('submit', e => {
      e.preventDefault();
      const f = e.target, input = f.querySelector('input');
      if (f.dataset.mcrForm === 'name' && input.value.trim()) editConcept(c, {name: input.value.trim()});
      if (f.dataset.mcrForm === 'landing') {
        const ch = f.dataset.ch, v = c.versions.find(x => x.ch === ch);
        let val = input.value.trim();
        if (val && /\./.test(val) && !/utm_/.test(val)) val += `${val.includes('?') ? '&' : '?'}${UTM(ch)}&utm_medium=${slug(v.format)}`;
        if (val) editVersion(c, ch, {landing: val, ...(v.issue?.kind === 'utm' ? {issue: null} : {})});
      }
      editing = null; refresh();
    });
    onKey = e => { if (e.key === 'Escape' && drawer && !document.querySelector('dialog.mcr-upload[open]')) closeDrawer(); };
    document.addEventListener('keydown', onKey);
    requestAnimationFrame(() => { drawer?.classList.add('is-open'); (editing ? drawer?.querySelector('#mcr-lp') : drawer?.querySelector('.mcr-x'))?.focus(); });
  }

  /* ---------- Upload: same review step as chat ---------- */
  function openUpload({replace, ch = 'dba', size} = {}) {
    if (typeof replace === 'string') replace = items.find(i => i.id === replace);
    const dlg = document.createElement('dialog');
    dlg.className = 'mcr-upload';
    let files = [], channel = ch;
    const draw = () => {
      dlg.innerHTML = `<form method="dialog" class="mcr-up-form">
        <h2>${replace ? `Replace ${esc(size)} for “${esc(replace.name)}”` : 'Upload creative'}</h2>
        <p class="mcr-muted">${replace ? 'The new file goes to the publisher for review. The other sizes keep running.' : 'Mojo checks the files against the channel’s specs, then sends them for review.'}</p>
        ${replace ? '' : `<fieldset class="mcr-ch-pick"><legend>Channel</legend>${Object.entries(CH).map(([k, c]) => `<label class="${c.manage ? '' : 'is-off'}"><input type="radio" name="mcr-ch" value="${k}" ${k === channel ? 'checked' : ''} ${c.manage ? '' : 'disabled'}><img src="${c.logo}" alt=""><span>${esc(c.short)}</span>${c.manage ? '' : `<small>Upload in ${esc(c.tool)} for now</small>`}</label>`).join('')}</fieldset>`}
        ${files.length ? `<ul class="mcr-files">${files.map(f => `<li><span>${esc(f[0])}</span><b>${esc(f[1])}</b><em>${esc(f[2])}</em></li>`).join('')}</ul>` : `<button type="button" class="mcr-drop" data-mcr-pick><strong>Choose files</strong><span>or drop them here · PNG, JPG or GIF</span></button>`}
        ${replace ? '' : `<label class="mcr-field"><span>Name it by its message</span><input data-mcr-up-name value="${files.length ? 'Try Acme free for 14 days' : ''}" placeholder="e.g. Every buyer. One flow."></label>
        <label class="mcr-field"><span>Landing page</span><input data-mcr-up-landing value="${files.length ? 'acme.com/try' : ''}" placeholder="acme.com/…"></label>`}
        ${files.length ? `<ul class="mcr-checks"><li>Sizes match ${esc(CH[channel].short)} specs</li><li>Each file is under 150 KB</li>${replace ? '<li>Text stays a small part of the image</li>' : '<li>UTMs will be added to the landing page</li>'}</ul>` : ''}
        <div class="mcr-up-actions"><button type="button" class="mcr-link" data-mcr-chat>Prefer chat? Ask Mojo</button><span></span><button type="button" class="mcr-btn" data-mcr-up-cancel>Cancel</button><button type="button" class="mcr-btn-primary" data-mcr-up-submit ${files.length ? '' : 'disabled'}>Submit for review</button></div>
      </form>`;
    };
    draw();
    document.body.append(dlg);
    dlg.addEventListener('click', e => {
      const t = e.target;
      if (t.closest('[data-mcr-pick]')) { files = replace ? [[`${slug(replace.name)}-${size.replace('×', 'x')}.png`, size, '96 KB']] : [['trial-300x250.png', '300×250', '84 KB'], ['trial-728x90.png', '728×90', '61 KB'], ['trial-160x600.png', '160×600', '92 KB']]; draw(); return; }
      if (t.closest('[data-mcr-up-cancel]')) { dlg.close(); return; }
      if (t.closest('[data-mcr-chat]')) { dlg.close(); window.MojoOpenChat?.(replace ? `Replace the ${size} file for “${replace.name}”` : 'Upload a new creative', true); return; }
      if (t.closest('[data-mcr-up-submit]')) {
        if (replace) {
          const v = replace.versions.find(x => x.ch === ch);
          editVersion(replace, ch, {sizes: v.sizes.map(([s, st]) => s === size ? [s, 'review'] : [s, st]), issue: null});
          dlg.close(); flash(`Sent the new ${size} for review. Mojo will tell you when it’s approved.`);
          if (root) renderLibrary();
          document.dispatchEvent(new CustomEvent('mojo:creatives-updated', {detail: {id: replace.id}}));
          return;
        }
        const name = dlg.querySelector('[data-mcr-up-name]').value.trim() || 'New creative';
        let landing = dlg.querySelector('[data-mcr-up-landing]').value.trim() || 'acme.com';
        if (!/utm_/.test(landing)) landing += `${landing.includes('?') ? '&' : '?'}${UTM(channel)}&utm_medium=display`;
        let id = slug(name); if (items.some(i => i.id === id)) id += `-${Date.now() % 1000}`;
        const c = {id, name, sub: 'Uploaded just now', tone: 'plum', updated: 'Today', note: 'Uploaded here', versions: [{ch: channel, format: 'Display', sizes: files.map(f => [f[1], 'review']), landing, used: [], imp: 0, clicks: 0}]};
        items.unshift(c); saved.added.unshift(clone(c)); persist();
        dlg.close(); flash(`“${name}” is in review. It shows up as ready once each size is approved.`);
        if (root) { state.status = 'all'; state.channel = 'all'; if (view().tab !== 'library') location.hash = '#library'; else renderLibrary(); }
      }
    });
    dlg.addEventListener('change', e => { if (e.target.name === 'mcr-ch') { channel = e.target.value; draw(); } });
    dlg.addEventListener('close', () => dlg.remove());
    dlg.showModal();
  }

  function flash(text) {
    const n = document.createElement('div');
    n.className = 'mcr-flash'; n.setAttribute('role', 'status');
    n.innerHTML = `<span>✓</span><p>${esc(text)}</p><button type="button" aria-label="Dismiss">×</button>`;
    n.querySelector('button').onclick = () => n.remove();
    document.body.append(n);
    setTimeout(() => n.remove(), 6000);
  }

  /* ---------- Wiring ---------- */
  if (root) {
    root.addEventListener('click', e => {
      const o = e.target.closest('[data-mcr-open]'); if (o) { openDrawer(o.dataset.mcrOpen); return; }
      if (e.target.closest('[data-mcr-all]')) { state.all = true; renderLibrary(); return; }
      if (e.target.closest('[data-mcr-attn]')) { state.status = 'attention'; state.all = false; renderLibrary(); }
    });
    document.querySelector('[data-mcr-upload]')?.addEventListener('click', () => openUpload());
    window.addEventListener('hashchange', () => { if (drawer) { drawer.remove(); drawer = null; } render(); });
    if (!location.hash) history.replaceState(null, '', '#library');
    render();
  }
  /* Any page: [data-creative-open] opens the drawer in place; [data-creative-fix] opens the fix in place. */
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-creative-open]');
    if (o && !o.closest('.mcr-drawer')) { e.preventDefault(); openDrawer(o.dataset.creativeOpen); return; }
    const f = e.target.closest('[data-creative-fix]');
    if (f) {
      e.preventDefault();
      const c = items.find(i => i.id === f.dataset.creativeFix), iss = c && issueOf(c);
      if (!c) return;
      if (!iss) { openDrawer(c); return; }
      if (iss.kind === 'utm') openDrawer(c, {landing: iss.ch}); else openUpload({replace: c, ch: iss.ch, size: iss.size});
    }
  });
  /* Compact visual for feed cards: the ad itself plus the state of each version on the affected channel. */
  function feedVisual(id) {
    const c = items.find(i => i.id === id); if (!c) return '';
    const iss = issueOf(c);
    const v = c.versions.find(x => x.ch === (iss?.ch || 'dba')) || c.versions[0];
    const n = v.used.length;
    const rows = iss?.kind === 'utm'
      ? `<li><span>Landing page</span><b class="${hasUtm(v) ? 'is-ok' : 'is-bad'}">${hasUtm(v) ? 'UTMs added' : 'No UTMs'}</b></li><li><span>Live in</span><b>${n} campaign${n === 1 ? '' : 's'}</b></li>`
      : v.sizes.map(([sz, st]) => `<li><span>${esc(sz)}</span><b class="is-${st === 'ok' ? 'ok' : st === 'rejected' ? 'bad' : 'wait'}">${st === 'ok' ? (n ? `Running in ${n} campaign${n === 1 ? '' : 's'}` : 'Approved') : st === 'rejected' ? 'Rejected' : 'In review'}</b></li>`).join('');
    return `<div class="mcr-fv"><button type="button" class="mcr-fv-thumb" data-creative-open="${esc(c.id)}" aria-label="See ${esc(c.name)}">${thumb(c)}</button><div class="mcr-fv-body"><span class="mcr-fv-ch">${logo(v.ch)}${esc(CH[v.ch].name)} · ${esc(v.format)}</span><ul>${rows}</ul></div></div>`;
  }
  /* Feed cards that point at a creative show the fix as done once it's resolved. */
  document.addEventListener('mojo:creatives-updated', e => {
    document.querySelectorAll(`[data-creative-card="${e.detail.id}"]`).forEach(card => {
      const c = items.find(i => i.id === e.detail.id);
      if (c && !issueOf(c)) { const b = card.querySelector('[data-creative-fix]'); if (b) b.textContent = card.dataset.creativeDone || '✓ Done'; }
      const fv = card.querySelector('.mcr-fv'); if (fv) fv.outerHTML = feedVisual(e.detail.id);
    });
  });
  return {items: () => items, visual: feedVisual, open: openDrawer, upload: openUpload, idFor: slug, issueOf: id => { const c = items.find(i => i.id === id); return c ? issueOf(c) : null; }};
})();

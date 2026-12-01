/* Creatives app (prototype): one library of the ads this account can run on its DSP.
   Performance stays in each campaign's report; this app is for seeing, fixing and adding creatives.
   Upload works here or in chat and ends in the same review step. */
(() => {
  const root = document.querySelector('main.mcr');
  if (!root) return;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const slug = t => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const whole = v => new Intl.NumberFormat('en-US').format(Math.round(v));
  const DSP = 'Demandbase Ads';
  const KEY = 'mojo-creatives-v1';
  const campaignHref = name => `Portfolio.html#campaign=${encodeURIComponent(name)}&tab=creatives`;

  /* ---------- Sample library ---------- */
  const SEED = [
    {headline: 'Make the handoff the easy part', sub: 'One place for every revenue team.', img: 'assets/acme-creative-handoff.svg', format: 'Display', sizes: [['300×250', 'ok'], ['728×90', 'ok'], ['160×600', 'ok']], landing: 'acme.com/handoff?utm_source=demandbase&utm_medium=display', status: 'live', used: ['2026-Q4-Customer-TryIt-NA', '2026-Q4-ENT-TAL-NA-ABX', '2026-Q4-HC-ICP-NA-Display'], imp: 1184000, clicks: 1658, updated: 'Oct 2'},
    {headline: 'Every buyer. One flow.', sub: 'Bring the whole buying group along.', img: 'assets/acme-creative-buyers.svg', format: 'Display', sizes: [['300×250', 'ok'], ['728×90', 'ok'], ['300×600', 'rejected']], landing: 'acme.com/buying-groups?utm_source=demandbase&utm_medium=display', status: 'live', used: ['2026-Q4-Customer-TryIt-NA', '2026-Q4-FSI-ICP-NA-Display'], imp: 842000, clicks: 977, updated: 'Oct 2', issue: {type: 'Fix', title: 'Replace a rejected size on “Every buyer. One flow.”', text: '300×600 was rejected: too much text over the image.', action: 'Replace the 300×600 file'}},
    {headline: 'Keep momentum moving', sub: 'Turn interest into meetings.', img: 'assets/acme-creative-momentum.svg', format: 'Native', sizes: [['1200×627', 'ok'], ['627×627', 'ok']], landing: 'acme.com/momentum?utm_source=demandbase&utm_medium=native', status: 'live', used: ['2026-Q4-HC-ICP-NA-Display', '2026-Q4-Customer-TryIt-NA'], imp: 512000, clicks: 154, updated: 'Oct 9', issue: {type: 'Optimize', title: '“Keep momentum moving” is losing clicks', text: 'Clicks fell to 0.03%, well under its campaigns’ 0.07% average.', action: 'Test a replacement'}},
    {headline: 'See your pipeline in one place', sub: 'Marketing and sales, same accounts.', tone: 'teal', format: 'Display', sizes: [['300×250', 'ok'], ['728×90', 'ok'], ['160×600', 'ok']], landing: 'acme.com/pipeline?utm_source=demandbase&utm_medium=display', status: 'live', used: ['2026-Q4-MFG-TAL-NA-ABX', '2026-Q4-EMEA-TAL-ABX'], imp: 611000, clicks: 691, updated: 'Oct 14'},
    {headline: 'Security teams trust Acme', sub: 'SOC 2 Type II. SSO. Audit trails.', tone: 'navy', format: 'Display', sizes: [['300×250', 'ok'], ['728×90', 'ok']], landing: 'acme.com/security?utm_source=demandbase&utm_medium=display', status: 'live', used: ['Q4FY26_CSA_Cloud_Path_Security_Display'], imp: 963624, clicks: 1012, updated: 'Oct 6'},
    {headline: 'The ROI of connected GTM', sub: 'Free eBook: 12 teams, one playbook.', tone: 'sand', format: 'Native', sizes: [['1200×627', 'ok']], landing: 'acme.com/ebook/connected-gtm', status: 'live', used: ['2026-Q4-eBook-ConnectedGTM'], imp: 391339, clicks: 364, updated: 'Oct 20', issue: {type: 'Fix', title: 'Add UTMs to “The ROI of connected GTM”', text: 'The landing page has no UTMs, so visits can’t be tied to this ad.', action: 'Add UTMs'}},
    {headline: 'Pricing that scales with you', sub: 'Start small. Grow without surprises.', tone: 'plum', format: 'Display', sizes: [['300×250', 'ok'], ['728×90', 'ok']], landing: 'acme.com/pricing?utm_source=demandbase&utm_medium=retargeting', status: 'live', used: ['2026-Q4-Retargeting-Pricing-Page'], imp: 321220, clicks: 241, updated: 'Oct 21'},
    {headline: 'Mid-market made simple', sub: 'Set up in a week, not a quarter.', tone: 'green', format: 'Display', sizes: [['300×250', 'ok'], ['728×90', 'ok'], ['160×600', 'ok']], landing: 'acme.com/mid-market?utm_source=demandbase&utm_medium=display', status: 'live', used: ['2026-Q4-MM-All-NA', '2026-Q4-MM-All-EMEA'], imp: 1165000, clicks: 876, updated: 'Oct 16'},
    {headline: 'One platform for every team', sub: 'Now with local support in Benelux.', tone: 'teal', format: 'Display', sizes: [['300×250', 'ok'], ['728×90', 'ok']], landing: 'acme.com/nl?utm_source=demandbase&utm_medium=display', status: 'live', used: ['2026-Q4-EMEA-Benelux'], imp: 327547, clicks: 223, updated: 'Oct 23'},
    {headline: 'Plan Q1 before the holidays', sub: 'Lock budgets while teams are focused.', tone: 'sand', format: 'Display', sizes: [['300×250', 'ok'], ['728×90', 'ok']], landing: 'acme.com/q1-planning?utm_source=demandbase&utm_medium=display', status: 'unused', used: [], imp: 0, clicks: 0, updated: 'Nov 18'},
    {headline: 'Try Acme free for 14 days', sub: 'No card needed.', tone: 'plum', format: 'Display', sizes: [['300×250', 'review'], ['728×90', 'review'], ['160×600', 'review']], landing: 'acme.com/try?utm_source=demandbase&utm_medium=display', status: 'review', used: [], imp: 0, clicks: 0, updated: 'Today', note: 'Uploaded in chat'},
    {headline: 'Personalize every page', sub: 'Q3 Aster launch.', tone: 'navy', format: 'Display', sizes: [['300×250', 'ok'], ['728×90', 'ok']], landing: 'acme.com/aster?utm_source=demandbase&utm_medium=display', status: 'archived', used: [], imp: 1958746, clicks: 1410, updated: 'Sep 30', note: 'Ran in Q3FY26_Aster_Personalization_Display'}
  ].map(c => ({...c, id: slug(c.headline), name: c.headline}));

  const load = () => {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
    const list = (saved.added || []).concat(SEED.map(c => ({...c})));
    for (const c of list) Object.assign(c, saved.edits?.[c.id] || {});
    return {list, saved: {added: saved.added || [], edits: saved.edits || {}}};
  };
  let {list: items, saved} = load();
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} };
  const edit = (id, patch) => { const c = items.find(i => i.id === id); Object.assign(c, patch); if (saved.added.some(a => a.id === id)) Object.assign(saved.added.find(a => a.id === id), patch); else saved.edits[id] = {...(saved.edits[id] || {}), ...patch}; persist(); };

  const ctr = c => c.imp ? c.clicks / c.imp * 100 : 0;
  const statusLabel = c => c.status === 'live' ? `Live in ${c.used.length} campaign${c.used.length === 1 ? '' : 's'}` : c.status === 'review' ? 'In review' : c.status === 'archived' ? 'Archived' : 'Not used yet';
  const hasUtm = c => /utm_/.test(c.landing);

  /* Thumbnail: real artwork when we have it, otherwise a simple branded tile. */
  const thumb = (c, big = false) => c.img
    ? `<img src="${esc(c.img)}" alt="${esc(c.headline)} ad">`
    : `<div class="mcr-tile is-${esc(c.tone || 'plum')}${big ? ' is-big' : ''}" role="img" aria-label="${esc(c.headline)} ad"><span class="mcr-tile-brand">Acme Co</span><strong>${esc(c.headline)}</strong><small>${esc(c.sub || '')}</small><em>Learn more →</em></div>`;

  /* ---------- Tabs ---------- */
  const view = () => { const h = location.hash.replace('#', ''); const [tab, id] = h.split(':'); return {tab: ['feed', 'library', 'best-practices'].includes(tab) ? tab : 'library', id}; };
  const state = {status: 'all', format: 'all', campaign: 'all', q: ''};

  function render() {
    const {tab, id} = view();
    document.querySelectorAll('[data-mcr-tab]').forEach(a => a.dataset.mcrTab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    if (tab === 'feed') renderFeed();
    else if (tab === 'best-practices') renderPractices();
    else renderLibrary();
    if (id) { const c = items.find(i => i.id === id); if (c) openDrawer(c); }
  }

  function renderLibrary() {
    const campaigns = [...new Set(items.flatMap(c => c.used))].sort();
    const issues = items.filter(c => c.issue && c.status !== 'archived').length;
    const shown = items.filter(c =>
      (state.status === 'all' ? c.status !== 'archived' : state.status === 'attention' ? c.issue && c.status !== 'archived' : c.status === state.status) &&
      (state.format === 'all' || c.format === state.format) &&
      (state.campaign === 'all' || c.used.includes(state.campaign)) &&
      (!state.q || `${c.name} ${c.headline} ${c.landing}`.toLowerCase().includes(state.q.toLowerCase())));
    const live = items.filter(c => c.status === 'live').length;
    root.innerHTML = `<section class="mcr-page">
      <header class="mcr-head"><div><h1>Creative library</h1><p>Every ad you can run. See where each one is used, fix what’s blocked, and add new ones.</p></div><span class="mcr-count">${items.filter(c => c.status !== 'archived').length} creatives</span></header>
      <div class="mcr-strip"><span class="mcr-strip-label">Source</span><b><img src="assets/demandbase.png" alt="">${DSP}</b><span>Synced 12 min ago</span><span class="mcr-strip-sep"></span><span><b>${live}</b> live</span><span><b class="${issues ? 'is-warn' : ''}">${issues}</b> need attention</span><a href="#feed">See what needs attention →</a></div>
      <div class="mcr-filters">
        <label><span>Status</span><select data-mcr-f="status">${[['all', 'All active'], ['live', 'Live'], ['attention', 'Needs attention'], ['unused', 'Not used yet'], ['review', 'In review'], ['archived', 'Archived']].map(([v, l]) => `<option value="${v}"${state.status === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
        <label><span>Format</span><select data-mcr-f="format">${['all', 'Display', 'Native'].map(v => `<option value="${v}"${state.format === v ? ' selected' : ''}>${v === 'all' ? 'All formats' : v}</option>`).join('')}</select></label>
        <label><span>Used in</span><select data-mcr-f="campaign"><option value="all">All campaigns</option>${campaigns.map(v => `<option value="${esc(v)}"${state.campaign === v ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
        <label class="mcr-search"><span>Search</span><input type="search" data-mcr-q placeholder="Name or landing page" value="${esc(state.q)}"></label>
      </div>
      ${shown.length ? `<div class="mcr-grid">${shown.map(card).join('')}</div>` : `<div class="mcr-empty"><strong>No creatives match</strong><p>Try another status or campaign.</p></div>`}
    </section>`;
    root.querySelectorAll('[data-mcr-f]').forEach(sel => sel.addEventListener('change', () => { state[sel.dataset.mcrF] = sel.value; renderLibrary(); }));
    const q = root.querySelector('[data-mcr-q]');
    q.addEventListener('input', () => { state.q = q.value; const pos = q.selectionStart; renderLibrary(); const n = root.querySelector('[data-mcr-q]'); n.focus(); n.setSelectionRange(pos, pos); });
  }

  const card = c => `<button type="button" class="mcr-card${c.status === 'archived' ? ' is-archived' : ''}" data-mcr-open="${esc(c.id)}">
      <span class="mcr-thumb">${thumb(c)}</span>
      <span class="mcr-card-body">
        <strong>${esc(c.name)}</strong>
        <span class="mcr-meta">${esc(c.format)} · ${c.sizes.length} size${c.sizes.length === 1 ? '' : 's'} · ${esc(c.landing.split('?')[0])}</span>
        <span class="mcr-status is-${c.status}"><i></i>${esc(statusLabel(c))}</span>
        ${c.issue && c.status !== 'archived' ? `<span class="mcr-issue is-${c.issue.type.toLowerCase()}">${esc(c.issue.text)}</span>` : ''}
      </span>
    </button>`;

  function renderFeed() {
    const open = items.filter(c => c.issue && c.status !== 'archived');
    const review = items.filter(c => c.status === 'review');
    const unused = items.filter(c => c.status === 'unused');
    const cards = [
      ...open.map(c => ({tag: c.issue.type, title: c.issue.title || c.issue.text, body: c.issue.text, c, action: c.issue.action})),
      ...review.map(c => ({tag: 'Review', title: `“${c.name}” is waiting on publisher approval`, body: `${c.note || 'Uploaded'} · usually approved within a day. Mojo will tell you if a size is rejected.`, c, action: 'View creative'})),
      ...unused.map(c => ({tag: 'Optimize', title: `“${c.name}” isn’t in a campaign yet`, body: 'It’s approved and ready. Add it to a campaign or archive it.', c, action: 'View creative'}))
    ];
    root.innerHTML = `<section class="mcr-page">
      <header class="mcr-head"><div><h1>What needs attention</h1><p>${open.length} creative${open.length === 1 ? '' : 's'} to fix or refresh. Results by campaign live in Campaigns › Report.</p></div></header>
      <div class="mcr-feed">${cards.map(k => `<article class="mcr-feed-card"><span class="mcr-thumb is-small">${thumb(k.c)}</span><div><span class="mcr-tag is-${k.tag.toLowerCase()}">${esc(k.tag)}</span><h2>${esc(k.title)}</h2><p>${esc(k.body)}</p>${k.c.used.length ? `<p class="mcr-used">Used in ${k.c.used.map(n => `<a href="${campaignHref(n)}">${esc(n)}</a>`).join(', ')}</p>` : ''}<div class="mcr-feed-actions"><button type="button" class="mcr-btn-primary" data-mcr-act="${esc(k.c.id)}" data-mcr-action="${esc(k.action)}">${esc(k.action)}</button><button type="button" class="mcr-link" data-mcr-open="${esc(k.c.id)}">Details</button></div></div></article>`).join('')}</div>
    </section>`;
  }

  function renderPractices() {
    const rules = [
      ['Sizes', 'Upload 300×250, 728×90 and 160×600 for display. Add 300×600 only if the text stays under 20% of the image.'],
      ['Files', 'PNG, JPG or GIF, under 150 KB each. Animated files stop after 15 seconds.'],
      ['Landing pages', 'Every creative needs UTMs so visits tie back to the ad. Mojo adds them for you if they’re missing.'],
      ['Naming', 'Name by message, not campaign (“Every buyer. One flow.”), so one creative can run in many campaigns.'],
      ['Refresh', 'Mojo flags a creative when its clicks fall 30% under its campaign’s average for 7 days.'],
      ['Approval', 'New uploads go to the publisher for review first. Nothing runs until each size is approved.']
    ];
    root.innerHTML = `<section class="mcr-page"><header class="mcr-head"><div><h1>Creative best practices</h1><p>The rules Mojo checks on every upload.</p></div></header>
      <ol class="mcr-rules">${rules.map(([t, d]) => `<li><strong>${esc(t)}</strong><p>${esc(d)}</p></li>`).join('')}</ol></section>`;
  }

  /* ---------- Detail drawer ---------- */
  let drawer;
  function closeDrawer() { drawer?.remove(); drawer = null; const v = view(); if (v.id) history.replaceState(null, '', `#${v.tab}`); }
  function openDrawer(c, focus) {
    drawer?.remove();
    drawer = document.createElement('div');
    drawer.className = 'mcr-drawer';
    const draw = () => {
      const liveCount = c.used.length;
      drawer.innerHTML = `<div class="mcr-scrim" data-mcr-close></div>
        <aside class="mcr-panel" role="dialog" aria-modal="true" aria-labelledby="mcr-d-title">
          <header class="mcr-panel-head"><span class="mcr-status is-${c.status}"><i></i>${esc(statusLabel(c))}</span><button type="button" class="mcr-x" data-mcr-close aria-label="Close">×</button></header>
          <div class="mcr-panel-body">
            <div class="mcr-preview">${thumb(c, true)}</div>
            <div class="mcr-name-row"><h2 id="mcr-d-title">${esc(c.name)}</h2><button type="button" class="mcr-link" data-mcr-rename>Rename</button></div>
            ${c.issue && c.status !== 'archived' ? `<div class="mcr-callout is-${c.issue.type.toLowerCase()}"><p>${esc(c.issue.text)}</p><button type="button" class="mcr-link" data-mcr-act="${esc(c.id)}" data-mcr-action="${esc(c.issue.action)}">${esc(c.issue.action)} →</button></div>` : ''}
            <dl class="mcr-facts">
              <div><dt>Format</dt><dd>${esc(c.format)}</dd></div>
              <div><dt>Sizes</dt><dd class="mcr-sizes">${c.sizes.map(([s, st]) => `<span class="is-${st}">${esc(s)}${st === 'rejected' ? ' · Rejected' : st === 'review' ? ' · In review' : ''}</span>`).join('')}</dd></div>
              <div><dt>Landing page</dt><dd><span class="mcr-landing">${esc(c.landing)}</span>${hasUtm(c) ? '' : '<span class="mcr-warn-text">No UTMs</span>'}<button type="button" class="mcr-link" data-mcr-landing>Change</button></dd></div>
              <div><dt>Updated</dt><dd>${esc(c.updated)}${c.note ? ` · ${esc(c.note)}` : ''}</dd></div>
            </dl>
            <section class="mcr-used-in"><h3>Used in ${liveCount ? `${liveCount} campaign${liveCount === 1 ? '' : 's'}` : 'no campaigns'}</h3>
              ${liveCount ? `<ul>${c.used.map(n => `<li><a href="${campaignHref(n)}">${esc(n)}</a><span>See results →</span></li>`).join('')}</ul>` : `<p class="mcr-muted">${c.status === 'review' ? 'Add it to a campaign once the publisher approves it.' : 'Add it to a campaign from Build.'}</p>`}
              ${c.imp ? `<p class="mcr-muted">${whole(c.imp)} impressions · ${ctr(c).toFixed(2)}% CTR across campaigns. Compare ads inside each campaign’s report.</p>` : ''}
            </section>
          </div>
          <footer class="mcr-panel-foot">
            ${c.status === 'archived' ? '<button type="button" class="mcr-btn" data-mcr-restore>Restore</button>' : `<button type="button" class="mcr-btn" data-mcr-archive>Archive</button>`}
            <button type="button" class="mcr-btn" data-mcr-ask>Ask Mojo</button>
          </footer>
        </aside>`;
    };
    draw();
    document.body.append(drawer);
    history.replaceState(null, '', `#${view().tab}:${c.id}`);
    const panel = () => drawer.querySelector('.mcr-panel');
    drawer.addEventListener('click', e => {
      if (e.target.closest('[data-mcr-close]')) return closeDrawer();
      if (e.target.closest('[data-mcr-ask]')) { closeDrawer(); window.MojoOpenChat?.(`Tell me about the creative “${c.name}”`, true); return; }
      if (e.target.closest('[data-mcr-rename]')) {
        const row = drawer.querySelector('.mcr-name-row');
        row.innerHTML = `<form class="mcr-inline" data-mcr-rename-form><label class="sr-only" for="mcr-rn">Creative name</label><input id="mcr-rn" value="${esc(c.name)}"><button class="mcr-btn-primary">Save</button><button type="button" class="mcr-link" data-mcr-cancel>Cancel</button></form>`;
        row.querySelector('input').select(); return;
      }
      if (e.target.closest('[data-mcr-landing]')) {
        const dd = e.target.closest('dd');
        dd.innerHTML = `<form class="mcr-inline" data-mcr-landing-form><label class="sr-only" for="mcr-lp">Landing page</label><input id="mcr-lp" value="${esc(c.landing)}"><button class="mcr-btn-primary">Save</button><button type="button" class="mcr-link" data-mcr-cancel>Cancel</button></form>${hasUtm(c) ? '' : '<p class="mcr-hint">Mojo adds UTMs when you save.</p>'}`;
        dd.querySelector('input').focus(); return;
      }
      if (e.target.closest('[data-mcr-cancel]')) { draw(); return; }
      if (e.target.closest('[data-mcr-archive]')) {
        const foot = drawer.querySelector('.mcr-panel-foot');
        foot.innerHTML = c.used.length
          ? `<p class="mcr-confirm-text">Archiving stops it in ${c.used.length} live campaign${c.used.length === 1 ? '' : 's'}. Their other ads keep running.</p><button type="button" class="mcr-btn" data-mcr-cancel>Keep it</button><button type="button" class="mcr-btn-danger" data-mcr-archive-yes>Archive</button>`
          : `<p class="mcr-confirm-text">It isn’t running anywhere. You can restore it later.</p><button type="button" class="mcr-btn" data-mcr-cancel>Keep it</button><button type="button" class="mcr-btn-danger" data-mcr-archive-yes>Archive</button>`;
        return;
      }
      if (e.target.closest('[data-mcr-archive-yes]')) { edit(c.id, {status: 'archived', note: c.used.length ? `Stopped in ${c.used.length} campaigns` : c.note, used: []}); draw(); render(); return; }
      if (e.target.closest('[data-mcr-restore]')) { edit(c.id, {status: 'unused'}); draw(); render(); return; }
      const act = e.target.closest('[data-mcr-act]'); if (act) { closeDrawer(); runAction(c, act.dataset.mcrAction); }
    });
    drawer.addEventListener('submit', e => {
      e.preventDefault();
      if (e.target.matches('[data-mcr-rename-form]')) { const v = e.target.querySelector('input').value.trim(); if (v) edit(c.id, {name: v}); }
      if (e.target.matches('[data-mcr-landing-form]')) {
        let v = e.target.querySelector('input').value.trim();
        if (v && !/utm_/.test(v)) v += `${v.includes('?') ? '&' : '?'}utm_source=demandbase&utm_medium=${c.format.toLowerCase()}`;
        if (v) edit(c.id, {landing: v, ...(c.issue?.action === 'Add UTMs' ? {issue: null} : {})});
      }
      draw(); render();
    });
    const onKey = e => { if (e.key === 'Escape' && drawer) { closeDrawer(); document.removeEventListener('keydown', onKey); } };
    document.addEventListener('keydown', onKey);
    requestAnimationFrame(() => { drawer?.classList.add('is-open'); (focus ? drawer.querySelector(focus) : drawer.querySelector('.mcr-x'))?.focus(); });
  }

  function runAction(c, action) {
    if (action === 'Add UTMs') { openDrawer(c); drawer.querySelector('[data-mcr-landing]')?.click(); return; }
    if (action === 'Replace the 300×600 file') { openUpload({replace: c, size: '300×600'}); return; }
    if (action === 'Test a replacement') { window.MojoOpenChat?.(`Draft a replacement for the creative “${c.name}” and test it in ${c.used[0] || 'its campaign'}`, true); return; }
    openDrawer(c);
  }

  /* ---------- Upload (same review step as chat) ---------- */
  function openUpload({replace, size} = {}) {
    const dlg = document.createElement('dialog');
    dlg.className = 'mcr-upload';
    let files = [];
    const draw = () => {
      dlg.innerHTML = `<form method="dialog" class="mcr-up-form">
        <h2>${replace ? `Replace ${esc(size)} for “${esc(replace.name)}”` : 'Upload creative'}</h2>
        <p class="mcr-muted">${replace ? 'The new file goes to the publisher for review. The other sizes keep running.' : 'Mojo checks sizes, file weight and UTMs, then sends it for publisher review.'}</p>
        ${files.length ? `<ul class="mcr-files">${files.map(f => `<li><span>${esc(f[0])}</span><b>${esc(f[1])}</b><em>${esc(f[2])}</em></li>`).join('')}</ul>` : `<button type="button" class="mcr-drop" data-mcr-pick><strong>Choose files</strong><span>or drop them here · PNG, JPG or GIF</span></button>`}
        ${replace ? '' : `<label class="mcr-field"><span>Name</span><input data-mcr-up-name value="${files.length ? 'Try Acme free for 14 days' : ''}" placeholder="What the ad says"></label>
        <label class="mcr-field"><span>Landing page</span><input data-mcr-up-landing value="${files.length ? 'acme.com/try' : ''}" placeholder="acme.com/…"></label>`}
        ${files.length ? `<ul class="mcr-checks"><li>Sizes match publisher specs</li><li>Each file is under 150 KB</li>${replace ? '<li>Text stays under 20% of the image</li>' : '<li>UTMs will be added to the landing page</li>'}</ul>` : ''}
        <div class="mcr-up-actions"><button type="button" class="mcr-link" data-mcr-chat>Prefer chat? Ask Mojo</button><span></span><button type="button" class="mcr-btn" data-mcr-up-cancel>Cancel</button><button type="button" class="mcr-btn-primary" data-mcr-up-submit ${files.length ? '' : 'disabled'}>Submit for review</button></div>
      </form>`;
    };
    draw();
    document.body.append(dlg);
    dlg.addEventListener('click', e => {
      if (e.target.closest('[data-mcr-pick]')) { files = replace ? [[`${slug(replace.name)}-300x600.png`, size, '96 KB']] : [['trial-300x250.png', '300×250', '84 KB'], ['trial-728x90.png', '728×90', '61 KB'], ['trial-160x600.png', '160×600', '92 KB']]; draw(); return; }
      if (e.target.closest('[data-mcr-up-cancel]')) { dlg.close(); return; }
      if (e.target.closest('[data-mcr-chat]')) { dlg.close(); window.MojoOpenChat?.(replace ? `Replace the ${size} file for “${replace.name}”` : 'Upload a new creative', true); return; }
      if (e.target.closest('[data-mcr-up-submit]')) {
        if (replace) {
          edit(replace.id, {sizes: replace.sizes.map(([s, st]) => s === size ? [s, 'review'] : [s, st]), issue: null, note: `${size} replacement in review`});
          dlg.close(); flash(`Sent the new ${size} for review. Mojo will tell you when it’s approved.`); render(); return;
        }
        const name = dlg.querySelector('[data-mcr-up-name]').value.trim() || 'New creative';
        let landing = dlg.querySelector('[data-mcr-up-landing]').value.trim() || 'acme.com';
        if (!/utm_/.test(landing)) landing += `${landing.includes('?') ? '&' : '?'}utm_source=demandbase&utm_medium=display`;
        let id = slug(name); if (items.some(i => i.id === id)) id += `-${Date.now() % 1000}`;
        const c = {id, name, headline: name, sub: 'Uploaded just now', tone: 'plum', format: 'Display', sizes: files.map(f => [f[1], 'review']), landing, status: 'review', used: [], imp: 0, clicks: 0, updated: 'Today', note: 'Uploaded here'};
        items.unshift(c); saved.added.unshift(c); persist();
        dlg.close(); state.status = 'all'; location.hash = '#library'; render(); flash(`“${name}” is in review. It shows up here as soon as each size is approved.`);
      }
    });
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
  root.addEventListener('click', e => {
    const o = e.target.closest('[data-mcr-open]'); if (o) { const c = items.find(i => i.id === o.dataset.mcrOpen); if (c) openDrawer(c); return; }
    const a = e.target.closest('[data-mcr-act]'); if (a) { const c = items.find(i => i.id === a.dataset.mcrAct); if (c) runAction(c, a.dataset.mcrAction); }
  });
  document.querySelector('[data-mcr-upload]')?.addEventListener('click', () => openUpload());
  window.addEventListener('hashchange', () => { drawer?.remove(); drawer = null; render(); });
  if (!location.hash) history.replaceState(null, '', '#library');
  render();
  window.MojoCreatives = {items: () => items, idFor: headline => slug(headline)};
})();

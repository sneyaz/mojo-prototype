/* Audience side panel: see an audience without leaving the page (Plan blueprint, campaign accounts).
   Elements with data-audience-open="<key>" open a preset; MojoAudiencePanel.open(spec) opens any spec. */
window.MojoAudiencePanel = (() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ROLES = ['Marketing', 'Sales', 'IT', 'Finance', 'Security'];
  const EXCLUDED = [['Customers', '1,204'], ['Open opportunities', '86'], ['Competitors', '12'], ['Do not contact', '31']];
  const SAMPLE = ['Harborline Health', 'Northwind Analytics', 'Summitgate Systems', 'Clearpath Financial', 'Ironforge Security', 'Beaconstone Software', 'Cedarwave Cloud', 'Meridianfield Bio'];

  const PRESETS = {
    buying_group: {name: 'Engaged accounts with one buyer reached', count: '1,146', criteria: [['Engagement', 'Engaged with Q4 campaigns'], ['Buyer roles', 'Only one role reached so far'], ['Channel', 'Demandbase Ads']], have: ['Marketing'], focus: ['Finance', 'Security'], why: 'Most engaged accounts heard from only one buyer. Reaching finance and security adds the roles that usually join late.'},
    buying_group_owner: {name: 'Evaluation accounts missing finance or security', count: '412', criteria: [['Journey stage', 'Evaluation'], ['Missing roles', 'Finance or Security'], ['Channel', 'Demandbase Ads']], have: ['Marketing', 'IT'], focus: ['Finance', 'Security'], why: 'These accounts are already evaluating, but finance or security hasn’t seen anything from you yet.'},
    buying_group_search: {name: 'In-market accounts showing relevant intent', count: 'Up to 412', criteria: [['Intent', 'Researching evaluation topics'], ['Journey stage', 'Evaluation'], ['Channel', 'Demandbase Ads']], have: ['Marketing'], focus: ['Finance', 'Security'], why: 'Intent shows which evaluating accounts are researching now, so spend goes where interest is live.'},
    regional: {name: 'EMEA and Manufacturing evaluation accounts', count: '520', criteria: [['Journey stage', 'Evaluation'], ['Region / industry', 'EMEA · Manufacturing'], ['Held out', '52 accounts, to measure lift']], have: ['Marketing', 'IT'], focus: ['Finance', 'Security'], why: 'These cohorts returned the most pipeline per dollar in Q4. A held-out group shows whether it repeats.'},
    regional_mfg: {name: 'Manufacturing evaluation accounts', count: '208', criteria: [['Journey stage', 'Evaluation'], ['Industry', 'Manufacturing'], ['Held out', '21 accounts, to measure lift']], have: ['Marketing', 'IT'], focus: ['Finance', 'Security'], why: 'Manufacturing returned strong pipeline per dollar in Q4. A focused test checks whether an industry message helps.'},
    capture: {name: 'Target accounts comparing vendors', count: '~180', criteria: [['Intent', 'Researching alternatives and comparisons'], ['Fit', 'Target account list'], ['Channels', 'Google Ads · Demandbase Ads']], why: 'These accounts are comparing vendors now. Clear comparison proof plus paid capture keeps Acme in the shortlist.'},
    capture_answer: {name: 'Target accounts comparing vendors', count: '~180', criteria: [['Intent', 'Researching alternatives and comparisons'], ['Fit', 'Target account list'], ['Channel', 'Google Ads']], why: 'AI comparison answers mention Acme in only 1 of 4. Fixing those answers first helps every account that asks.'},
    capture_search: {name: 'Accounts showing comparison intent', count: '~180', criteria: [['Intent', 'Comparison and pricing searches'], ['Fit', 'Target account list'], ['Channels', 'Google Ads · Demandbase Ads']], why: 'These accounts are searching comparisons now. Paid search and retargeting meet them at that moment.'},
    customer_growth: {name: 'Customers ready to expand', count: '146', criteria: [['Status', 'Current customer'], ['Signal', 'Interest from another team or an active champion'], ['Channel', 'Demandbase Ads']], why: 'These customers show signs another team could use Acme. Reaching that team starts the expansion conversation.', excl: 'Accounts with an open expansion opportunity, competitors and do-not-contact accounts are always left out.'},
    customer_growth_cross_sell: {name: 'Customers with interest from another team', count: '92', criteria: [['Status', 'Current customer'], ['Signal', 'A second team is researching'], ['Channel', 'Demandbase Ads']], why: 'Another team at these customers is researching use cases Acme covers.', excl: 'Accounts with an open expansion opportunity, competitors and do-not-contact accounts are always left out.'},
    customer_growth_advocacy: {name: 'Customers with active champions', count: '64', criteria: [['Status', 'Current customer'], ['Signal', 'Active champion engaged this quarter'], ['Channel', 'Demandbase Ads']], why: 'Champions are engaged here. Proof for their next use case gives them something to share internally.', excl: 'Accounts with an open expansion opportunity, competitors and do-not-contact accounts are always left out.'},
    regional_emea: {name: 'EMEA evaluation accounts', count: '312', criteria: [['Journey stage', 'Evaluation'], ['Region', 'EMEA'], ['Held out', '31 accounts, to measure lift']], have: ['Marketing', 'IT'], focus: ['Finance', 'Security'], why: 'EMEA returned 10.2× pipeline per dollar in Q4. A focused test checks whether it holds.'}
  };

  /* Splits for quick segmenting (sample distributions; in the product these come from account data). */
  const SPLITS = {
    region: ['Region', [['North America', .58], ['EMEA', .31], ['APAC', .11]]],
    industry: ['Industry', [['Software', .34], ['Financial services', .22], ['Healthcare', .18], ['Manufacturing', .14], ['Other', .12]]],
    size: ['Company size', [['Under 1,000 employees', .26], ['1,000–10,000', .48], ['10,000+', .26]]],
    roles: ['Roles reached', [['1 role', .54], ['2 roles', .31], ['3 or more', .15]]],
    stage: ['Journey stage', [['Awareness', .22], ['Consideration', .41], ['Evaluation', .27], ['Decision', .10]]]
  };
  const num = v => Number(String(v ?? '').replace(/[^\d]/g, '')) || 0;
  const fmt = n => new Intl.NumberFormat('en-US').format(n);
  const A = ['North', 'Bright', 'Summit', 'Clear', 'Iron', 'Harbor', 'Pine', 'Atlas', 'Beacon', 'Cedar', 'Keystone', 'Meridian', 'Sterling', 'Tidal', 'Ridge', 'Apex'];
  const B = ['line', 'path', 'stone', 'field', 'wave', 'gate', 'point', 'forge', 'crest'];
  const C = ['Systems', 'Health', 'Analytics', 'Software', 'Financial', 'Cloud', 'Networks', 'Security'];
  const fakeNames = (n, seed) => Array.from({length: n}, (_, i) => `${A[(i + seed) % A.length]}${B[Math.floor((i + seed) / A.length) % B.length]} ${C[(i * 5 + seed) % C.length]}`);

  let panel, onKey, lastFocus;
  function close() { panel?.remove(); panel = null; if (onKey) document.removeEventListener('keydown', onKey); lastFocus?.focus?.(); }
  function open(spec) {
    if (typeof spec === 'string') spec = PRESETS[spec] || PRESETS[spec.split('_')[0]] || null;
    if (!spec) return;
    close();
    lastFocus = document.activeElement;
    const total = spec.count || (spec.accounts ? String(spec.accounts.length) : '');
    /* Every account, each with a deterministic slot in every split so filters and counts agree. */
    const N0 = spec.accounts ? spec.accounts.length : num(total);
    const names = spec.accounts ? spec.accounts.slice() : [...SAMPLE, ...fakeNames(Math.max(0, N0 - SAMPLE.length), 3)].slice(0, N0);
    const attr = (i, key) => { const rows = SPLITS[key][1]; const x = ((i * 7919) % N0 + 0.5) / N0; let acc = 0; for (const [l, p] of rows) { acc += p; if (x <= acc) return l; } return rows[rows.length - 1][0]; };
    const all = names.map((n, i) => ({name: n, i}));
    panel = document.createElement('div');
    panel.className = 'map';
    panel.innerHTML = `<div class="map-scrim" data-map-close></div>
      <aside class="map-panel" role="dialog" aria-modal="true" aria-labelledby="map-title">
        <header class="map-head"><span class="map-kicker">Audience</span><span><a class="map-link" href="${esc(spec.href || 'AppWorkspace.html?app=audience-builder#dashboards')}">Open in Audiences →</a><button type="button" class="map-x" data-map-close aria-label="Close">×</button></span></header>
        <div class="map-body">
          <div><h2 id="map-title">${esc(spec.name)}</h2>${total ? `<p class="map-count"><b>${esc(total)}</b> accounts${spec.note ? ` · ${esc(spec.note)}` : ''}<button type="button" class="map-split-link" data-map-seg-toggle>Split this audience</button></p>` : ''}</div>
          <section class="map-seg" data-map-seg hidden><label class="map-split-by"><span>Split by</span><select data-map-split-select>${Object.entries(SPLITS).filter(([k]) => !(k === 'stage' && spec.criteria?.some(c => /stage/i.test(c[0])))).map(([k, [label]]) => `<option value="${k}">${esc(label)}</option>`).join('')}</select></label><div data-map-split-body></div></section>
          ${spec.why ? `<p class="map-why">${esc(spec.why)}</p>` : ''}
          ${spec.criteria?.length ? `<p class="map-rules-line">${spec.criteria.map(([, v]) => `<span>${esc(v)}</span>`).join('')}${spec.focus ? `<span class="is-focus">Adds ${esc(spec.focus.join(' and '))}</span>` : ''}</p>` : ''}
          <section class="map-sample"><h3>Accounts</h3><ul class="map-accts" data-map-list></ul><nav class="map-pager" data-map-pager aria-label="Account pages"></nav></section>
          <p class="map-excl">${esc(spec.excl || 'Customers, open opportunities, competitors and do-not-contact accounts are always left out.')}</p>
        </div>
        <footer class="map-foot" data-map-foot></footer>
      </aside>`;
    document.body.append(panel);
    const totalN = num(total);
    const seg = {split: null, picked: new Set(), saving: false, saved: null, page: 1};
    const filtered = () => seg.split && seg.picked.size ? all.filter(a => seg.picked.has(attr(a.i, seg.split))) : all;
    const pickedCount = () => seg.split && seg.picked.size ? filtered().length : 0;
    const countOf = label => all.filter(a => attr(a.i, seg.split) === label).length;
    const PER = 10;
    const drawList = () => {
      const list = filtered(), pages = Math.max(1, Math.ceil(list.length / PER));
      seg.page = Math.min(seg.page, pages);
      const start = (seg.page - 1) * PER, rows = list.slice(start, start + PER);
      const tagKey = seg.split || 'industry';
      panel.querySelector('[data-map-list]').innerHTML = rows.map(a => `<li><span class="acct-name">${window.MojoAcctLogo ? window.MojoAcctLogo(a.name) : ''}${esc(a.name)}</span><small>${esc(attr(a.i, tagKey))}</small></li>`).join('');
      panel.querySelector('[data-map-pager]').innerHTML = list.length > PER ? `<span>${fmt(start + 1)}–${fmt(start + rows.length)} of ${fmt(list.length)}</span><button type="button" data-map-page="-1" aria-label="Previous page" ${seg.page === 1 ? 'disabled' : ''}>‹</button><button type="button" data-map-page="1" aria-label="Next page" ${seg.page === pages ? 'disabled' : ''}>›</button>` : '';
    };
    const drawSplit = () => {
      const body = panel.querySelector('[data-map-split-body]');
      if (!seg.split) { body.innerHTML = ''; return; }
      const rows = SPLITS[seg.split][1];
      body.innerHTML = `<ul class="map-split">${rows.map(([l, p]) => { const n = countOf(l); return `<li><label><input type="checkbox" data-map-pick="${esc(l)}" ${seg.picked.has(l) ? 'checked' : ''}><span class="map-split-l">${esc(l)}</span><span class="map-split-bar"><b style="width:${Math.round(p / rows[0][1] * 100) > 100 ? 100 : Math.round(p / Math.max(...rows.map(r => r[1])) * 100)}%"></b></span><span class="map-split-n">${fmt(n)}</span></label></li>`; }).join('')}</ul>`;
    };
    const drawFoot = () => {
      const foot = panel.querySelector('[data-map-foot]');
      const n = pickedCount();
      if (seg.saved) { foot.innerHTML = `<div class="map-saved" role="status"><span aria-hidden="true">✓</span><p><b>Saved “${esc(seg.saved.name)}”</b> · ${fmt(seg.saved.accountNames.length)} accounts, ready to use</p></div><button type="button" class="map-btn" data-map-use>Use in a new campaign</button>`; return; }
      if (seg.saving) { foot.innerHTML = `<form class="map-save" data-map-save><label class="sr-only" for="map-nm">Audience name</label><input id="map-nm" value="${esc(spec.name)} · ${esc([...seg.picked].join(', '))}"><button type="button" class="map-btn" data-map-cancel>Cancel</button><button class="map-btn-primary">Save</button></form>`; panel.querySelector('#map-nm').select(); return; }
      foot.innerHTML = n ? `<span class="map-sel">${fmt(n)} of ${fmt(totalN)} selected</span><button type="button" class="map-btn" data-map-clear>Clear</button><button type="button" class="map-btn-primary" data-map-save-open>Save ${fmt(n)} as audience</button>` : '<button type="button" class="map-btn" data-map-ask>Ask Mojo to adjust</button>';
    };
    drawSplit(); drawFoot(); drawList();
    panel.addEventListener('change', e => {
      if (e.target.matches('[data-map-split-select]')) { seg.split = e.target.value; seg.picked.clear(); seg.saved = null; seg.saving = false; seg.page = 1; drawSplit(); drawFoot(); drawList(); const cnt = panel.querySelector('.map-count b'); if (cnt) cnt.textContent = total; return; }
      const c = e.target.closest('[data-map-pick]'); if (!c) return;
      c.checked ? seg.picked.add(c.dataset.mapPick) : seg.picked.delete(c.dataset.mapPick);
      seg.saved = null; seg.saving = false; seg.page = 1; drawFoot(); drawList();
      const cnt = panel.querySelector('.map-count b'); if (cnt) cnt.textContent = seg.picked.size ? `${fmt(pickedCount())} of ${fmt(totalN)}` : total;
    });
    panel.addEventListener('submit', e => {
      if (!e.target.matches('[data-map-save]')) return;
      e.preventDefault();
      const name = panel.querySelector('#map-nm').value.trim() || spec.name;
      const draft = {id: `seg-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now() % 100000}`, name, accountNames: filtered().map(a => a.name), definition: `${spec.name}, ${SPLITS[seg.split][0].toLowerCase()}: ${[...seg.picked].join(', ')}`, type: 'Segment', source: `Split from ${spec.name}`, created: 'Today', status: 'Active'};
      try { const list = JSON.parse(localStorage.getItem('mojo-selected-audience-drafts-v1') || '[]'); list.push(draft); localStorage.setItem('mojo-selected-audience-drafts-v1', JSON.stringify(list)); } catch {}
      seg.saving = false; seg.saved = draft; drawFoot();
    });
    panel.addEventListener('click', e => {
      if (e.target.closest('[data-map-close]')) return close();
      if (e.target.closest('[data-map-ask]')) { close(); window.MojoOpenChat?.(`Adjust the audience “${spec.name}”`, true); return; }
      if (e.target.closest('[data-map-seg-toggle]')) {
        const box = panel.querySelector('[data-map-seg]'), btn = e.target.closest('[data-map-seg-toggle]');
        box.hidden = !box.hidden; btn.textContent = box.hidden ? 'Split this audience' : 'Hide split';
        seg.split = box.hidden ? null : panel.querySelector('[data-map-split-select]').value; seg.picked.clear(); seg.saved = null; seg.saving = false;
        seg.page = 1; drawSplit(); drawFoot(); drawList(); const cnt = panel.querySelector('.map-count b'); if (cnt) cnt.textContent = total; return;
      }
      const pg = e.target.closest('[data-map-page]'); if (pg && !pg.disabled) { seg.page += Number(pg.dataset.mapPage); drawList(); return; }
      if (e.target.closest('[data-map-clear]')) { seg.picked.clear(); seg.page = 1; drawSplit(); drawFoot(); drawList(); const cnt = panel.querySelector('.map-count b'); if (cnt) cnt.textContent = total; return; }
      if (e.target.closest('[data-map-save-open]')) { seg.saving = true; drawFoot(); return; }
      if (e.target.closest('[data-map-cancel]')) { seg.saving = false; drawFoot(); return; }
      if (e.target.closest('[data-map-use]')) { const n = seg.saved.name; close(); window.MojoOpenChat?.(`Draft a campaign for the “${n}” audience`, true); }
    });
    onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    requestAnimationFrame(() => { panel?.classList.add('is-open'); panel?.querySelector('.map-x')?.focus(); });
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-audience-open]');
    if (!t || t.closest('.map')) return;
    e.preventDefault();
    let spec = t.dataset.audienceOpen;
    if (spec.startsWith('{')) { try { spec = JSON.parse(spec); } catch {} }
    if (typeof spec === 'string' && t.dataset.audienceName && PRESETS[spec]) spec = {...PRESETS[spec], name: t.dataset.audienceName};
    open(spec);
  });
  return {open, close, presets: PRESETS};
})();

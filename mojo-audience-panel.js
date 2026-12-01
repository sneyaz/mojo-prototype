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
    regional_emea: {name: 'EMEA evaluation accounts', count: '312', criteria: [['Journey stage', 'Evaluation'], ['Region', 'EMEA'], ['Held out', '31 accounts, to measure lift']], have: ['Marketing', 'IT'], focus: ['Finance', 'Security'], why: 'EMEA returned 10.2× pipeline per dollar in Q4. A focused test checks whether it holds.'}
  };

  let panel, onKey, lastFocus;
  function close() { panel?.remove(); panel = null; if (onKey) document.removeEventListener('keydown', onKey); lastFocus?.focus?.(); }
  function open(spec) {
    if (typeof spec === 'string') spec = PRESETS[spec] || {name: spec};
    if (!spec) return;
    close();
    lastFocus = document.activeElement;
    const accounts = (spec.accounts || SAMPLE).slice(0, 8);
    const total = spec.count || (spec.accounts ? String(spec.accounts.length) : '');
    panel = document.createElement('div');
    panel.className = 'map';
    panel.innerHTML = `<div class="map-scrim" data-map-close></div>
      <aside class="map-panel" role="dialog" aria-modal="true" aria-labelledby="map-title">
        <header class="map-head"><span class="map-kicker">Audience</span><span><a class="map-link" href="${esc(spec.href || 'AppWorkspace.html?app=audience-builder#dashboards')}">Open in Audiences →</a><button type="button" class="map-x" data-map-close aria-label="Close">×</button></span></header>
        <div class="map-body">
          <div><h2 id="map-title">${esc(spec.name)}</h2>${total ? `<p class="map-count"><b>${esc(total)}</b> accounts${spec.note ? ` · ${esc(spec.note)}` : ''}</p>` : ''}</div>
          ${spec.why ? `<p class="map-why">${esc(spec.why)}</p>` : ''}
          ${spec.criteria?.length ? `<section><h3>Who’s in it</h3><dl class="map-rules">${spec.criteria.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>` : ''}
          ${spec.have ? `<section><h3>Buyer roles reached</h3><ul class="map-roles">${ROLES.map(r => `<li class="${spec.have.includes(r) ? 'is-on' : spec.focus?.includes(r) ? 'is-focus' : ''}"><i></i>${esc(r)}${spec.focus?.includes(r) ? '<small>this campaign</small>' : ''}</li>`).join('')}</ul></section>` : ''}
          <section><h3>Always left out</h3><p class="map-ex">${EXCLUDED.map(([k, v]) => `<span>${esc(k)} <b>${v}</b></span>`).join('')}</p></section>
          <section><h3>Sample accounts</h3><ul class="map-accts">${accounts.map((a, i) => `<li><span class="acct-name">${window.MojoAcctLogo ? window.MojoAcctLogo(a) : ''}${esc(a)}</span><small>${spec.have ? `${spec.have.length + (i % 2)} of 5 roles` : ''}</small></li>`).join('')}</ul></section>
        </div>
        <footer class="map-foot"><button type="button" class="map-btn" data-map-ask>Ask Mojo to adjust</button></footer>
      </aside>`;
    document.body.append(panel);
    panel.addEventListener('click', e => {
      if (e.target.closest('[data-map-close]')) return close();
      if (e.target.closest('[data-map-ask]')) { close(); window.MojoOpenChat?.(`Adjust the audience “${spec.name}”`, true); }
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
    open(spec);
  });
  return {open, close, presets: PRESETS};
})();

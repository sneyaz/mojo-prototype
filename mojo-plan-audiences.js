/* Plan › Audiences: build an audience for a campaign, or reuse one from a current or previous campaign. */
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const LOGO = {'Demandbase Ads':'assets/demandbase.png','Google Ads':'assets/google-ads.svg','LinkedIn Ads':'assets/linkedin.png'};
  const logo = ch => `<img src="${LOGO[ch]}" alt="${esc(ch)}" title="${esc(ch)}">`;
  /* Sample data. In the product these come from connected campaigns and account data. */
  const DATA = {
    current: {
      recs: [
        {key:'buying_group', tag:'Buyer gap', chs:['Demandbase Ads'], from:['2026-Q4-ENT-TAL-NA-ABX','2026-Q4-EMEA-TAL-ABX'], why:'Engaged with this quarter’s ads, but only one buyer role has seen you.'},
        {key:'buying_group_owner', tag:'Evaluating now', chs:['LinkedIn Ads'], from:['Q4 Enterprise Pipeline'], why:'Evaluating now, with finance or security still missing.'},
        {key:'capture_search', tag:'Searching now', chs:['Google Ads'], from:['Q4 Pipeline Search'], why:'Searching comparisons now. Retarget them on Demandbase.'}
      ],
      rows: [
        {campaign:'2026-Q4-ENT-TAL-NA-ABX', ch:'Demandbase Ads', audience:'Enterprise target accounts · NA', count:'1,240', status:'Live'},
        {campaign:'2026-Q4-EMEA-TAL-ABX', ch:'Demandbase Ads', audience:'EMEA target accounts', count:'860', status:'Live'},
        {campaign:'2026-Q4-MFG-TAL-NA-ABX', ch:'Demandbase Ads', audience:'Manufacturing target accounts · NA', count:'640', status:'Live'},
        {campaign:'2026-Q4-Customer-TryIt-NA', ch:'Demandbase Ads', audience:'Customers trying new features', count:'612', status:'Live'},
        {campaign:'Q4 Enterprise Pipeline', ch:'LinkedIn Ads', audience:'Enterprise finance and IT leaders', count:'412', unit:'companies', status:'Live'},
        {campaign:'Q4 Pipeline Search', ch:'Google Ads', audience:'Comparison and pricing searches', count:'—', unit:'keyword-based', status:'Live'}
      ]
    },
    previous: {
      recs: [
        {key:'regional', tag:'10× return', chs:['LinkedIn Ads'], from:['EMEA evaluation','Manufacturing buyers'], why:'Both cohorts returned about 10× pipeline per dollar. Worth repeating together.'},
        {key:'regional_mfg', tag:'Still evaluating', chs:['LinkedIn Ads'], from:['Manufacturing buyers'], why:'Still in Evaluation after the campaign ended.'},
        {key:'customer_growth_cross_sell', tag:'Expansion signal', chs:['Demandbase Ads'], from:['Enterprise ABX'], why:'Customers where a second team started researching.'}
      ],
      rows: [
        {campaign:'Enterprise ABX', ch:'Demandbase Ads', audience:'Enterprise evaluation accounts', count:'980', status:'Ended Nov 15'},
        {campaign:'EMEA evaluation', ch:'LinkedIn Ads', audience:'EMEA evaluation accounts', count:'312', status:'Ended Nov 8'},
        {campaign:'Manufacturing buyers', ch:'LinkedIn Ads', audience:'Manufacturing evaluation accounts', count:'208', status:'Ended Oct 31'}
      ]
    }
  };
  let when = 'current';
  const preset = key => window.MojoAudiencePanel?.presets?.[key] || {name:key};
  const useInCampaign = (name, count) => window.MojoOpenCampaignCreator?.({id:'custom', type:'From Audiences', title:'New campaign', evidence:`Audience: ${name}${count ? ` (${count} accounts)` : ''}. Fill in the rest, or ask Mojo.`, name:'', goal:'', audience:name, creative:'', channels:['Demandbase Ads'], budget:'', duration:14, success:'', stop:''});
  const num = v => Number(String(v).replace(/[^0-9]/g, '')) || 0;
  const roles = p => p.have ? `<div class="mpa-roles" aria-label="Buyer roles">${p.have.map(r => `<span class="is-have" title="${esc(r)} reached">${esc(r)}</span>`).join('')}${p.focus.map(r => `<span class="is-gap" title="${esc(r)} not reached yet">${esc(r)}</span>`).join('')}</div>` : `<div class="mpa-roles"><span class="is-crit">${esc(p.criteria?.[0]?.[1] || '')}</span></div>`;
  function render(host) {
    if (!host) return;
    const d = DATA[when], max = Math.max(...d.rows.map(r => num(r.count)));
    host.innerHTML = `<div class="mpa-head"><div><h1>Audiences</h1><p>Build one for a campaign, or reuse one you’ve run.</p></div>
        <button type="button" class="mpa-link mpa-create" data-mpa-create>+ Create new audience</button></div>
      <p class="mpa-from">Showing audiences from <span class="mpa-pick"><button type="button" class="mpa-pick-trigger" aria-haspopup="listbox" aria-expanded="false">${when === 'current' ? 'current campaigns' : 'previous campaigns'}</button><span class="mpa-pick-menu" role="listbox" aria-label="Show audiences from" hidden>${[['current','Current campaigns'],['previous','Previous campaigns']].map(([k, l]) => `<button type="button" role="option" data-mpa-when="${k}" aria-selected="${when === k}">${l}</button>`).join('')}</span></span></p>
      <section class="mpa-section" id="mpa-recs" aria-labelledby="mpa-recs-h"><h2 id="mpa-recs-h"><span class="mpa-spark" aria-hidden="true">✦</span> Recommended by Mojo</h2>
        <ul class="mpa-recs">${d.recs.map(r => { const p = preset(r.key); return `<li class="mpa-rec" title="${esc(r.why)}">
          <div class="mpa-rec-top"><span class="mpa-tag">${esc(r.tag)}</span><span class="mpa-src" title="From ${esc(r.from.join(' and '))}">${r.chs.map(logo).join('')}${r.from.length > 1 ? `${r.from.length} campaigns` : esc(r.from[0])}</span></div>
          <b class="mpa-big">${esc(p.count || '')}</b><strong>${esc(p.name)}</strong>
          ${roles(p)}
          <div class="mpa-actions"><button type="button" class="mpa-link is-quiet" data-audience-open="${esc(r.key)}">View accounts</button><button type="button" class="mpa-link" data-mpa-use="${esc(p.name)}" data-mpa-count="${esc(p.count || '')}">Use in campaign →</button></div></li>`; }).join('')}</ul>
      </section>
      <section class="mpa-section" aria-labelledby="mpa-by-h"><h2 id="mpa-by-h">By campaign</h2>
        <div class="mpa-table-wrap"><table class="mpa-table"><thead><tr><th>Campaign</th><th>Audience</th><th>Accounts</th><th></th></tr></thead><tbody>${d.rows.map(r => `<tr><td><span class="mpa-camp">${logo(r.ch)}<span>${when === 'current' ? `<a class="mpa-camp-link" href="Portfolio.html#campaign=${encodeURIComponent(r.campaign)}&tab=overview">${esc(r.campaign)}</a>` : `<button type="button" class="mpa-camp-link" data-mpa-ended="${esc(r.campaign)}" title="Ask Mojo how this campaign did">${esc(r.campaign)}</button>`}<small class="${/Live/.test(r.status) ? 'is-live' : ''}">${esc(r.status)}</small></span></span></td><td>${esc(r.audience)}</td><td class="mpa-size">${num(r.count) ? `<span class="mpa-bar"><i style="width:${Math.max(6, Math.round(num(r.count) / max * 100))}%"></i></span><span>${esc(r.count)}${r.unit ? ` <small>${esc(r.unit)}</small>` : ''}</span>` : `<small>${esc(r.unit || '')}</small>`}</td><td><div class="mpa-row-actions">${num(r.count) ? `<button type="button" class="mpa-link" data-audience-open='${esc(JSON.stringify({name:r.audience, count:r.count}))}'>View</button>` : ''}<button type="button" class="mpa-link" data-mpa-use="${esc(r.audience)}" data-mpa-count="${esc(num(r.count) ? r.count : '')}">Reuse</button></div></td></tr>`).join('')}</tbody></table></div>
      </section>`;
  }
  document.addEventListener('click', e => {
    const host = e.target.closest('#mcp-audiences'); if (!host) return;
    if (e.target.closest('[data-mpa-create]')) { window.MojoOpenChat?.('Help me build an audience for a campaign. I want to reach ', true); return; }
    if (e.target.closest('[data-mpa-recs]')) { const s = host.querySelector('#mpa-recs'); s.scrollIntoView({behavior:'smooth', block:'start'}); s.classList.add('mpa-flash'); setTimeout(() => s.classList.remove('mpa-flash'), 1400); return; }
    const ended = e.target.closest('[data-mpa-ended]'); if (ended) { window.MojoOpenChat?.(`How did ${ended.dataset.mpaEnded} perform, and who did it reach?`, true); return; }
    const pt = e.target.closest('.mpa-pick-trigger'); if (pt) { const m = pt.nextElementSibling; m.hidden = !m.hidden; pt.setAttribute('aria-expanded', String(!m.hidden)); if (!m.hidden) m.querySelector('[aria-selected="true"]')?.focus(); return; }
    const w = e.target.closest('[data-mpa-when]'); if (w) { when = w.dataset.mpaWhen; render(host); host.querySelector('.mpa-pick-trigger')?.focus(); return; }
    const u = e.target.closest('[data-mpa-use]'); if (u) { useInCampaign(u.dataset.mpaUse, u.dataset.mpaCount); }
  });
  document.addEventListener('pointerdown', e => { document.querySelectorAll('.mpa-pick-menu:not([hidden])').forEach(m => { if (!m.parentElement.contains(e.target)) { m.hidden = true; m.previousElementSibling.setAttribute('aria-expanded', 'false'); } }); });
  document.addEventListener('keydown', e => { const m = e.target.closest?.('.mpa-pick'); if (!m) return; const menu = m.querySelector('.mpa-pick-menu'); if (e.key === 'Escape' && !menu.hidden) { menu.hidden = true; m.querySelector('.mpa-pick-trigger').focus(); } if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !menu.hidden) { e.preventDefault(); const opts = [...menu.children], i = opts.indexOf(document.activeElement); opts[(i + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length].focus(); } });
  window.MojoPlanAudiences = {render};
})();

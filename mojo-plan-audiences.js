/* Plan › Audiences: build an audience for a campaign, or reuse one from a current or previous campaign. */
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const LOGO = {'Demandbase Ads':'assets/demandbase.png','Google Ads':'assets/google-ads.svg','LinkedIn Ads':'assets/linkedin.png'};
  const logo = ch => `<img src="${LOGO[ch]}" alt="${esc(ch)}" title="${esc(ch)}">`;
  /* Sample data. In the product these come from connected campaigns and account data. */
  const DATA = {
    current: {
      recs: [
        {key:'buying_group', from:['2026-Q4-ENT-TAL-NA-ABX','2026-Q4-EMEA-TAL-ABX'], why:'Engaged with this quarter’s ads, but only one buyer role has seen you.'},
        {key:'buying_group_owner', from:['Q4 Enterprise Pipeline'], why:'Evaluating now, with finance or security still missing.'},
        {key:'capture_search', from:['Q4 Pipeline Search'], why:'Searching comparisons now. Retarget them on Demandbase.'}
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
        {key:'regional', from:['EMEA evaluation','Manufacturing buyers'], why:'Both cohorts returned about 10× pipeline per dollar. Worth repeating together.'},
        {key:'regional_mfg', from:['Manufacturing buyers'], why:'Still in Evaluation after the campaign ended.'},
        {key:'customer_growth_cross_sell', from:['Enterprise ABX'], why:'Customers where a second team started researching.'}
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
  function render(host) {
    if (!host) return;
    const d = DATA[when];
    host.innerHTML = `<div class="mpa-head"><h1>Audiences</h1><p>Build an audience for your next campaign, or reuse one from a campaign you’ve run.</p></div>
      <div class="mpa-start">
        <button type="button" class="mpa-start-card" data-mpa-create><span class="mpa-start-icon" aria-hidden="true">+</span><span><strong>Create new</strong><small>Describe who you want to reach. Mojo builds it with you in chat.</small></span></button>
        <button type="button" class="mpa-start-card" data-mpa-recs><span class="mpa-start-icon is-mojo" aria-hidden="true">✦</span><span><strong>Use a Mojo recommendation</strong><small>Built from what your current and previous campaigns reached.</small></span></button>
      </div>
      <div class="mpa-when" role="group" aria-label="Show audiences from"><span>From</span><div class="mrm-switch">${[['current','Current campaigns'],['previous','Previous campaigns']].map(([k, l]) => `<button type="button" data-mpa-when="${k}" aria-pressed="${when === k}">${l}</button>`).join('')}</div></div>
      <section class="mpa-section" id="mpa-recs" aria-labelledby="mpa-recs-h"><h2 id="mpa-recs-h">Recommended by Mojo</h2>
        <ul class="mpa-recs">${d.recs.map(r => { const p = preset(r.key); return `<li class="mpa-rec"><div class="mpa-rec-copy"><strong>${esc(p.name)}</strong><span class="mpa-count">${esc(p.count || '')} accounts</span><p>${esc(r.why)}</p><small>From ${r.from.map(esc).join(' and ')}</small></div><div class="mpa-actions"><button type="button" class="mpa-link" data-audience-open="${esc(r.key)}">View</button><button type="button" class="mpa-btn" data-mpa-use="${esc(p.name)}" data-mpa-count="${esc(p.count || '')}">Use in campaign</button></div></li>`; }).join('')}</ul>
      </section>
      <section class="mpa-section" aria-labelledby="mpa-by-h"><h2 id="mpa-by-h">By campaign</h2>
        <div class="mpa-table-wrap"><table class="mpa-table"><thead><tr><th>Campaign</th><th>Audience</th><th class="num">Size</th><th></th></tr></thead><tbody>${d.rows.map(r => `<tr><td><span class="mpa-camp">${logo(r.ch)}<span><b>${esc(r.campaign)}</b><small>${esc(r.status)}</small></span></span></td><td>${esc(r.audience)}</td><td class="num">${esc(r.count)}${r.unit ? ` <small>${esc(r.unit)}</small>` : r.count !== '—' ? ' <small>accounts</small>' : ''}</td><td><div class="mpa-row-actions">${r.count !== '—' ? `<button type="button" class="mpa-link" data-audience-open='${esc(JSON.stringify({name:r.audience, count:r.count, note:`Used in ${r.campaign}`}))}'>View</button>` : ''}<button type="button" class="mpa-link" data-mpa-use="${esc(r.audience)}" data-mpa-count="${esc(r.count === '—' ? '' : r.count)}">Reuse</button></div></td></tr>`).join('')}</tbody></table></div>
      </section>`;
  }
  document.addEventListener('click', e => {
    const host = e.target.closest('#mcp-audiences'); if (!host) return;
    if (e.target.closest('[data-mpa-create]')) { window.MojoOpenChat?.('Help me build an audience for a campaign. I want to reach ', true); return; }
    if (e.target.closest('[data-mpa-recs]')) { const s = host.querySelector('#mpa-recs'); s.scrollIntoView({behavior:'smooth', block:'start'}); s.classList.add('mpa-flash'); setTimeout(() => s.classList.remove('mpa-flash'), 1400); return; }
    const w = e.target.closest('[data-mpa-when]'); if (w) { when = w.dataset.mpaWhen; render(host); return; }
    const u = e.target.closest('[data-mpa-use]'); if (u) { useInCampaign(u.dataset.mpaUse, u.dataset.mpaCount); }
  });
  window.MojoPlanAudiences = {render};
})();

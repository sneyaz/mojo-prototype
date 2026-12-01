/* Report › Impact: what advertising accomplished across channels, beyond delivery.
   Uses only outcome data the prototype already has (Quarterly Review's Q4 numbers and its
   per-channel breakdowns), so it adds no new data sources. */
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const LOGO = {'Demandbase Ads': 'assets/demandbase.png', 'LinkedIn Ads': 'assets/linkedin.png', 'Google Ads': 'assets/google-ads.svg'};
  const Q = {target: 6400, reached: 5312, engaged: 1378, opps: 57, pipeline: 2.1e6, pipelineGoal: 2.5e6, spend: 304e3, budget: 350e3, costGoal: 5000};
  /* Per channel, from Quarterly Review: LinkedIn = EMEA + Manufacturing; Demandbase = Enterprise + CTV; Google = Search. */
  const CHANNELS = [
    {name: 'LinkedIn Ads', spend: 104e3, reached: null, reachedNote: 'LinkedIn reports companies, not your target-account list.', engaged: null, opps: 26, pipeline: 1.05e6},
    {name: 'Google Ads', spend: 70e3, reached: null, reachedNote: 'Google Ads doesn’t report accounts. Mojo links search clicks to accounts through site visits.', engaged: 186, opps: 18, pipeline: 565e3},
    {name: 'Demandbase Ads', spend: 130e3, reached: 5312, engaged: 1192, opps: 13, pipeline: 485e3}
  ];
  const KNOWN = {
    'Observed exposure': ['is-exposure', 'The ad platform reported the ad was shown to this account or company.'],
    'Account association': ['is-association', 'Ad exposure matched to CRM accounts. It shows timing, not cause.'],
    'Identifiable engagement': ['is-engagement', 'An identified account clicked or visited your site.']
  };
  const FINDINGS = [
    ['318 of 412 accounts reached on both Demandbase and LinkedIn never clicked LinkedIn. A click report counts none of that reach.', 'Account association', 'Channels', '#channels'],
    ['72% of the 548 LinkedIn companies Mojo can name never clicked, yet received 66% of those companies’ impressions.', 'Observed exposure', 'Channels', '#channels'],
    ['42% of Demandbase impressions went to accounts outside your target lists.', 'Observed exposure', 'Audiences', 'AppWorkspace.html?app=audience-builder#dashboards'],
    ['Reached accounts spent 41 days in Evaluation on average, against 58 for target accounts no ad reached.', 'Account association', 'Campaigns', '#campaigns'],
    ['CTV used a third of spend but is associated with 5% of pipeline.', 'Account association', 'Channels', '#channels'],
    ['61% of stalled Evaluation accounts had fewer than three buyer roles engaged.', 'Identifiable engagement', 'Audiences', 'AppWorkspace.html?app=audience-builder#strategy'],
    ['87 of Demandbase’s top 200 domains map to more than one account, so Mojo counts per domain to avoid double counting.', 'Identifiable engagement', 'Channels', '#channels']
  ];
  const n0 = v => new Intl.NumberFormat('en-US').format(Math.round(v));
  const k = v => v >= 1e6 ? `$${(v / 1e6).toFixed(v % 1e6 ? 2 : 1).replace(/0$/, '')}M` : `$${Math.round(v / 1e3)}K`;
  const k1 = v => `$${(v / 1e3).toFixed(1)}K`;
  const pct = v => `${Math.round(v * 100)}%`;
  const tip = t => `<span class="mri-i" tabindex="0" data-tip="${esc(t)}" aria-label="${esc(t)}">i</span>`;
  const badge = (t, kind) => `<span class="mri-badge ${kind}">${t}</span>`;

  function html() {
    const tot = CHANNELS.reduce((t, c) => ({spend: t.spend + c.spend, opps: t.opps + c.opps, pipeline: t.pipeline + c.pipeline}), {spend: 0, opps: 0, pipeline: 0});
    const ranked = [...CHANNELS].sort((a, b) => a.spend / a.opps - b.spend / b.opps);
    const best = ranked[0], worst = ranked[ranked.length - 1];
    const known = kind => `<span class="mri-known ${KNOWN[kind][0]}" tabindex="0" data-tip="${esc(KNOWN[kind][1])}">${esc(kind)}</span>`;
    const metric = (value, label, sub, bar, kind) => `<div class="mri-m"><strong>${value}</strong><span>${label}</span>${bar != null ? `<i class="mri-mbar"><b style="width:${Math.min(100, bar * 100).toFixed(1)}%"></b></i>` : ''}<small>${sub}</small>${kind ? known(kind) : ''}</div>`;
    return `<div class="mri">
      <div class="mri-head"><div><h1>Impact</h1><p>What your advertising accomplished <span data-mri-period-phrase>this quarter</span>, beyond impressions and clicks.</p></div><div class="mri-head-actions">${lookbackControl()}</div></div>
      <p class="mri-period-note" data-mri-period-note hidden></p>

      <p class="mri-answer">Your ads reached <b>${pct(Q.reached / Q.target)} of target accounts</b>. Those accounts went on to open <b>${Q.opps} opportunities</b> worth <b>${k(Q.pipeline)}</b> in pipeline.</p>

      <div class="mri-two">
        <section class="mri-panel" aria-labelledby="mri-influence">
          <header><span class="mri-eyebrow">Influence</span><h2 id="mri-influence">Did we reach and move the right accounts?</h2></header>
          <div class="mri-ms">
            ${metric(n0(Q.reached), 'target accounts saw your ads', `${pct(Q.reached / Q.target)} of ${n0(Q.target)}`, Q.reached / Q.target, 'Observed exposure')}
            ${metric(n0(Q.engaged), 'engaged', 'Clicked an ad or visited your site', Q.engaged / Q.target, 'Identifiable engagement')}
            ${metric('41 days', 'to move through Evaluation', '58 days for accounts no ad reached', null, 'Account association')}
          </div>
          <p class="mri-panel-note"><b>Most reach never shows up as a click.</b> 318 of 412 accounts reached on both Demandbase and LinkedIn never clicked LinkedIn, so a click report misses them.</p>
        </section>
        <section class="mri-panel" aria-labelledby="mri-impact">
          <header><span class="mri-eyebrow">Impact</span><h2 id="mri-impact">Did it turn into pipeline?</h2></header>
          <div class="mri-ms">
            ${metric(String(Q.opps), 'opportunities', 'Opened after the account saw an ad', null, 'Account association')}
            ${metric(k(Q.pipeline), 'in pipeline', `${pct(Q.pipeline / Q.pipelineGoal)} of the ${k(Q.pipelineGoal)} goal`, Q.pipeline / Q.pipelineGoal, 'Account association')}
            ${metric(`~${k1(Q.spend / Q.opps)}`, 'per opportunity', `${k1(Q.costGoal)} goal · ${k(Q.spend)} spent`, null, null)}
          </div>
          <p class="mri-panel-note"><b>Most of it is expansion.</b> Only 18% of these opportunities are new business. Customers buy expansion anyway, so read this as association, not proof the ads caused it.</p>
        </section>
      </div>

      <section class="mri-card">
        <div class="mri-card-head"><h2>By channel</h2><p>Each opportunity is counted once, under the first channel the account saw.</p></div>
        <div class="mri-table-wrap"><table class="mri-table" data-pagination-managed="true"><thead><tr>
          <th>Channel</th><th class="num">Spend</th><th class="num">Accounts reached</th><th class="num">Engaged</th><th class="num">Opportunities</th><th class="num">Pipeline</th><th class="num">Cost per opportunity</th></tr></thead>
          <tbody>${CHANNELS.map(c => `<tr><th scope="row"><a class="mri-ch mri-ch-link" href="#channels" data-mri-channel="${esc(c.name)}" title="See ${esc(c.name)} on Channels"><img src="${LOGO[c.name]}" alt="">${esc(c.name)}</a></th>
            <td class="num">${k(c.spend)}</td>
            <td class="num">${c.reached != null ? n0(c.reached) : `<span class="mri-na" tabindex="0" data-tip="${esc(c.reachedNote)}">Not reported</span>`}</td>
            <td class="num">${c.engaged != null ? n0(c.engaged) : `<span class="mri-na" tabindex="0" data-tip="${esc(c.reachedNote)}">Not reported</span>`}</td>
            <td class="num">${c.opps}</td><td class="num">${k(c.pipeline)}</td>
            <td class="num ${c === best ? 'is-best' : c === worst ? 'is-worst' : ''}">${k1(c.spend / c.opps)}</td></tr>`).join('')}</tbody>
          <tfoot><tr><th scope="row">All channels</th><td class="num">${k(tot.spend)}</td><td class="num">${n0(Q.reached)}</td><td class="num">${n0(Q.engaged)}</td><td class="num">${tot.opps}</td><td class="num">${k(tot.pipeline)}</td><td class="num">${k1(tot.spend / tot.opps)}</td></tr></tfoot>
        </table></div>
      </section>

      <section class="mri-card">
        <div class="mri-card-head"><h2>What to do next</h2></div>
        <div class="mri-dos">
          <article><span class="mri-do-n">1</span><div><h3>Prove the lift</h3><p>Hold out a slice of Enterprise Intent on every channel. Next quarter you can show what the ads changed, not just what happened after them.</p><a href="AppWorkspace.html?app=audience-builder#dashboards:enterprise-intent">Set up a holdout →</a></div></article>
          <article><span class="mri-do-n">2</span><div><h3>Reach the people who decide</h3><p>61% of stalled Evaluation accounts have fewer than three buyer roles engaged. Add the budget owner and evaluator to your LinkedIn targeting.</p><a href="AppWorkspace.html?app=audience-builder#strategy">See buying group gaps →</a></div></article>
          <article><span class="mri-do-n">3</span><div><h3>Move budget toward what converts</h3><p>${esc(best.name.replace(/ Ads$/, ''))} costs ${k1(best.spend / best.opps)} per opportunity; ${esc(worst.name.replace(/ Ads$/, ''))} costs ${k1(worst.spend / worst.opps)}, mostly because CTV took a third of spend for 5% of pipeline.</p><a href="#channels">Compare channels →</a></div></article>
        </div>
      </section>

      <details class="mri-more">
        <summary>See all ${FINDINGS.length} findings and how each is known</summary>
        <div class="mri-table-wrap"><table class="mri-table mri-findings" data-pagination-managed="true"><thead><tr><th>Finding</th><th>How it’s known</th><th>See</th></tr></thead><tbody>
          ${FINDINGS.map(([text, kind, label, href]) => `<tr><td>${esc(text)}</td><td>${known(kind)}</td><td><a href="${esc(href)}">${esc(label)} →</a></td></tr>`).join('')}
        </tbody></table></div>
      </details>
      <p class="mri-foot">Opportunities and pipeline come from matching ad exposure to Salesforce accounts. An ad seen before an opportunity opened is useful context, not proof the ad caused it.</p>
    </div>`;
  }

  /* Lookback windows that match how B2B pipeline matures: short windows show early signals, longer ones catch opportunities that open weeks after exposure. */
  const LOOKBACKS = [
    {id:'30d', label:'Last 30 days', hint:'Nov 1 – Dec 1', phrase:'in the last 30 days'},
    {id:'90d', label:'Last 90 days', hint:'Sep 2 – Dec 1', phrase:'in the last 90 days'},
    {id:'cq', label:'Current quarter', hint:'Oct 1 – Dec 1', phrase:'this quarter'},
    {id:'lq', label:'Last quarter', hint:'Jul 1 – Sep 30', phrase:'last quarter'},
    {id:'l2q', label:'Last 2 quarters', hint:'Jul 1 – Dec 1', phrase:'over the last 2 quarters'},
    {id:'ytd', label:'Year to date', hint:'Jan 1 – Dec 1', phrase:'this year'}
  ];
  let refreshedAt = Date.now() - 2 * 60 * 60 * 1000;
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} hr ago`; };
  function lookbackControl() {
    return `<div class="mri-lookback"><button type="button" class="mri-lookback-trigger" aria-haspopup="listbox" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/></svg><span data-mri-lookback-label>Current quarter</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><div class="mri-lookback-menu" role="listbox" aria-label="Lookback period" hidden>${LOOKBACKS.map(l => `<button type="button" role="option" data-lookback="${l.id}" aria-selected="${l.id === 'cq'}"><span>${l.label}</span><small>${l.hint}</small></button>`).join('')}</div></div><button type="button" class="mri-refresh" data-mri-refresh title="Refresh data"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 4v5h-5"/></svg><span data-mri-updated>Updated ${ago(refreshedAt)}</span></button>`;
  }
  function bindLookback(panel) {
    const wrap = panel.querySelector('.mri-lookback'); if (!wrap) return;
    const trigger = wrap.querySelector('.mri-lookback-trigger'), menu = wrap.querySelector('.mri-lookback-menu');
    const setOpen = open => { menu.hidden = !open; trigger.setAttribute('aria-expanded', String(open)); };
    trigger.addEventListener('click', () => setOpen(menu.hidden));
    document.addEventListener('pointerdown', e => { if (!wrap.contains(e.target)) setOpen(false); });
    wrap.addEventListener('keydown', e => { if (e.key === 'Escape') { setOpen(false); trigger.focus(); } });
    menu.addEventListener('click', e => {
      const opt = e.target.closest('[data-lookback]'); if (!opt) return;
      const l = LOOKBACKS.find(x => x.id === opt.dataset.lookback);
      menu.querySelectorAll('[data-lookback]').forEach(b => b.setAttribute('aria-selected', String(b === opt)));
      wrap.querySelector('[data-mri-lookback-label]').textContent = l.label;
      panel.querySelector('[data-mri-period-phrase]').textContent = l.phrase;
      const note = panel.querySelector('[data-mri-period-note]');
      note.hidden = l.id === 'cq'; note.textContent = l.id === '30d' ? 'Sample shows current-quarter figures. Opportunities often open weeks after accounts first see ads, so short windows show fewer.' : 'Sample shows current-quarter figures for every window.';
      setOpen(false); trigger.focus();
    });
    const refresh = panel.querySelector('[data-mri-refresh]'), updated = panel.querySelector('[data-mri-updated]');
    refresh.addEventListener('click', () => {
      if (refresh.classList.contains('is-busy')) return;
      refresh.classList.add('is-busy'); updated.textContent = 'Refreshing…';
      setTimeout(() => { refreshedAt = Date.now(); refresh.classList.remove('is-busy'); updated.textContent = `Updated ${ago(refreshedAt)}`; }, 1200);
    });
    setInterval(() => { if (!refresh.classList.contains('is-busy')) updated.textContent = `Updated ${ago(refreshedAt)}`; }, 60000);
  }

  function render() {
    const panel = document.querySelector('#ia-panel-impact');
    if (!panel || panel.dataset.impactReady) return;
    panel.dataset.impactReady = 'true';
    panel.innerHTML = html();
    bindLookback(panel);
    document.dispatchEvent(new Event('mojo:report-channels-rendered'));
  }
  const start = () => { render(); new MutationObserver(render).observe(document.body, {childList: true, subtree: true}); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true}); else start();
})();
/* Impact › By channel: channel names open that channel's card on the Channels tab. */
document.addEventListener('click', e => {
  const a = e.target.closest('[data-mri-channel]'); if (!a) return;
  e.preventDefault();
  const name = a.dataset.mriChannel;
  if (location.hash !== '#channels') location.hash = '#channels';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let tries = 0;
  const go = () => {
    const card = document.querySelector(`#ia-panel-channels .mrc-card[data-channel="${CSS.escape(name)}"], .mrc-card[data-channel="${CSS.escape(name)}"]`);
    if (card && card.offsetParent) { card.scrollIntoView({behavior: reduce ? 'auto' : 'smooth', block: 'start'}); card.classList.add('mrc-flash'); setTimeout(() => card.classList.remove('mrc-flash'), 1400); return; }
    if (tries++ < 30) setTimeout(go, 100);
  };
  setTimeout(go, 50);
});


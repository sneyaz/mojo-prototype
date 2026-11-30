/* Campaign detail for Google Ads and LinkedIn Ads campaigns, laid out like the Demandbase view:
   sentence, results row, accounts + daily spend, and a rail with Mojo's read and routines. */
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num = v => Number(String(v ?? '').replace(/[^\d.]/g, '')) || 0;
  const whole = v => new Intl.NumberFormat('en-US', {maximumFractionDigits: 0}).format(v);
  const money = v => v ? new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD', maximumFractionDigits: 0}).format(v) : '—';
  const compact = v => new Intl.NumberFormat('en-US', {notation: 'compact', maximumFractionDigits: 1}).format(v);
  const LOGO = {'Google Ads': 'assets/google-ads.svg', 'LinkedIn Ads': 'assets/linkedin.png'};

  /* Sample delivery for campaigns whose source record has no delivery detail. */
  const EXTRA = {
    'Q4 Enterprise Pipeline': {budget: 30800, spend: 28013, impressions: 179960, clicks: 1718, conversions: 64, daily: [3600, 3820, 4010, 3940, 4150, 4210, 4283], creative: ['Enterprise pipeline post A', 'Enterprise pipeline post B'], flight: 'Oct 1–Dec 31', finding: 'On track at 91% of budget with leads coming mostly from Director+ marketing roles.', decision: 'No decision waiting. Mojo flags it if spend pulls ahead of plan.'}
  };
  const COPY = {
    'GO Prep': [['Get Ready for Your Next Growth Opportunity', 'Plan the next campaign with a clear path from interest to pipeline.'], ['Turn Buying Signals Into Action', 'Reach the right accounts with a focused go-to-market plan.']],
    'Q4 Pipeline Search': [['Build a Stronger Q4 Pipeline', 'Connect with teams actively looking for a better way forward.'], ['Reach Buyers Ready to Move', 'Put your solution in front of high-intent searches this quarter.']],
    'Enterprise Retargeting': [['Keep the Conversation Moving', 'Give buying teams a timely reason to return and learn more.'], ['Stay Visible to Key Accounts', 'Reconnect with decision-makers already exploring your solution.']],
    'Q4 Enterprise Pipeline': [['See every buyer on one page', 'How enterprise teams line up marketing and sales around the same accounts.'], ['Your pipeline, without the guesswork', 'A short guide to finding the accounts that are ready to talk.']]
  };
  const SPLIT = [[0.6, 0.68], [0.4, 0.32]]; // [impression share, click share] per ad
  /* Which joins are connected in this prototype. Flip to false to see the gaps. */
  const CONNECTED = {site: true, crm: true};
  /* LinkedIn reports job function and seniority for the whole campaign, not per company. */
  const LI_ROLES = {'Q4 Enterprise Pipeline': [['Marketing', 46], ['Operations', 21], ['Sales', 14], ['IT', 9]]};
  const LI_SENIORITY = {'Q4 Enterprise Pipeline': ['Director+', 61]};
  const src = t => `<span class="pd-src">${t}</span>`;

  function render({body, tab, name, record, sample}) {
    const x = {...(EXTRA[name] || {}), ...(sample || {})};
    const platform = record.platform;
    const search = platform === 'Google Ads';
    const budget = x.budget || num(record.budget), spend = x.spend || num(record.spent);
    const remaining = budget ? budget - spend : 0, used = budget ? Math.round(spend / budget * 100) : 0;
    const impressions = x.impressions || 0, clicks = x.clicks || 0, conv = x.conversions || 0;
    const ctr = impressions && clicks ? `${(clicks / impressions * 100).toFixed(2)}%` : '—';
    const cpc = clicks ? `$${(spend / clicks).toFixed(2)}` : '—';
    const acct = window.MojoCampaignAccounts?.[name];
    const stat = label => acct?.stats.find(s => s[0] === label)?.[1];
    const ended = record.flightEnd ? new Date(record.flightEnd + 'T12:00:00') : null;
    const endLabel = ended ? ended.toLocaleDateString('en-US', {month: 'short', day: 'numeric'}) : '';
    const v = t => `<b class="dbo-v">${esc(t)}</b>`;

    if (tab === 'creatives') {
      const titles = x.creative || [`${name} ad A`, `${name} ad B`];
      const copy = COPY[name] || titles.map(t => [t, 'A clear next step for teams evaluating a change.']);
      const avg = impressions ? clicks / impressions : 0;
      const ads = titles.map((title, i) => {
        const imp = Math.round(impressions * SPLIT[i][0]), c = Math.round(clicks * SPLIT[i][1]);
        const rate = imp ? c / imp : 0, vs = avg ? rate / avg : 0;
        return {title, headline: copy[i][0], text: copy[i][1], imp, c, rate, status: !imp ? 'No data yet' : vs >= 1.05 ? 'Doing best' : vs < 0.7 ? 'Swap test candidate' : 'Holding'};
      });
      const preview = (a, i) => search
        ? `<div class="pd-ad pd-search"><div class="pd-search-src"><span class="pd-fav">A</span><span><b>Acme Co</b><small>acme.example › solutions</small></span><em>Sponsored</em></div><strong>${esc(a.headline)}</strong><p>${esc(a.text)}</p></div>`
        : `<div class="pd-ad pd-li"><div class="pd-li-head"><span class="pd-fav">A</span><span><b>Acme Co</b><small>Promoted</small></span></div><p>${esc(a.text)}</p><img src="${['assets/acme-creative-handoff.svg', 'assets/acme-creative-buyers.svg'][i] || 'assets/acme-creative-handoff.svg'}" alt=""><div class="pd-li-foot"><b>${esc(a.headline)}</b><span>Learn more</span></div></div>`;
      body.innerHTML = `<section class="dbcd-view pd">
        <div class="dbcd-section-head"><h2>Creatives</h2><p>The ads in this campaign, each compared with the campaign’s own average CTR (${avg ? (avg * 100).toFixed(2) + '%' : '—'}).</p></div>
        <div class="pd-ads">${ads.map((a, i) => `<article class="pd-ad-card">${preview(a, i)}<div class="pd-ad-meta"><div><b>${esc(a.title)}</b><span class="md-ad-status ${window.MojoCampaignAds?.statusClass(a.status) || ''}">${esc(a.status)}</span></div><dl><div><dt>Impressions</dt><dd>${a.imp ? whole(a.imp) : '—'}</dd></div><div><dt>Clicks</dt><dd>${a.c ? whole(a.c) : '—'}</dd></div><div><dt>CTR</dt><dd>${a.rate ? (a.rate * 100).toFixed(2) + '%' : '—'}</dd></div></dl></div></article>`).join('')}</div>
        <p class="dbcd-footnote">Illustrative ad copy and split. Ad-level files aren’t linked to this snapshot yet.</p>
      </section>`;
      return;
    }

    /* ---------- Overview ---------- */
    const target = acct?.targets?.[0];
    const sentence = search
      ? `Search ads${target && !/Not set/.test(target[1]) ? ` for ${v(target[1].split(' · ')[0])}` : ''} on ${v('Google')}. It spent ${v(money(spend))} of ${v(money(budget))}${endLabel ? ` before the flight ended ${v(endLabel)}` : ''}.`
      : `Sponsored posts reaching ${v((acct?.targets?.find(t => t[0] === 'Roles')?.[1] || 'your buyers').split(',')[0])} at ${v(target ? target[1].split(' · ')[0] : 'target')} accounts on ${v('LinkedIn')}. It has spent ${v(money(spend))} of ${v(money(budget))}.`;
    const engagedSub = search ? 'Visited your site after a click' : 'Engaged on LinkedIn or visited after';
    const steps = [
      ['Engaged accounts', CONNECTED.site ? stat('Engaged accounts') : null, engagedSub, 'Connect Demandbase site tracking to see this', search ? 'Demandbase site visits' : 'LinkedIn + Demandbase'],
      ['Opportunities', CONNECTED.crm ? stat('Opportunities') : null, 'Opened after engagement', 'Connect Salesforce to see this', 'Salesforce'],
      ['Pipeline', CONNECTED.crm ? stat('Pipeline') : null, 'From those opportunities', 'Connect Salesforce to see this', 'Salesforce']];
    const maxN = num(steps[0][1]) || 1;
    const days = x.daily || [];
    const dayLabels = ['Oct 24', 'Oct 25', 'Oct 26', 'Oct 27', 'Oct 28', 'Oct 29', 'Oct 30'];
    const maxDay = Math.max(1, ...days);
    const chart = days.length ? `<div class="pd-bars" role="img" aria-label="Spend by day: ${days.map((d, i) => `${dayLabels[i]} ${money(d)}`).join(', ')}">${days.map((d, i) => `<div class="pd-bar"><span>${money(d)}</span><i style="height:${Math.round(d / maxDay * 100)}%"></i><small>${dayLabels[i].replace('Oct ', '')}</small></div>`).join('')}</div>` : '<p class="dbcd-footnote">No daily delivery in this snapshot.</p>';
    const decision = record.group === 'Three ending flights'
      ? `<p>${esc(record.scope || '')}</p><a class="pd-link" href="HomeSystem.html#finding-flights">Open the $40k decision →</a>`
      : `<p>${esc(x.decision || 'No decision waiting on this campaign.')}</p>`;
    const key = `mojo-dbo-alerts-${name}`;
    let alerts = {pacing: true, rejected: true, digest: false};
    try { alerts = Object.assign(alerts, JSON.parse(localStorage.getItem(key)) || {}); } catch {}
    const toggle = (id, routine, slug, what) => `<label class="dbo-alert" title="${esc(what)}"><span><a href="Routines.html#${slug}">${esc(routine)}</a><small>${esc(what)}</small></span><input type="checkbox" role="switch" data-dbo-alert="${id}" aria-label="${esc(routine)} on this campaign" ${alerts[id] ? 'checked' : ''}><i aria-hidden="true"></i></label>`;

    body.innerHTML = `<section class="dbcd-view dbo pd">
      <p class="dbo-sentence">${sentence}</p>
      <p class="dbo-status"><span class="dbo-live is-snapshot">Snapshot</span>Numbers from the Oct 30 ${esc(platform)} snapshot${sample || EXTRA[name] ? ' · sample detail' : ''}.</p>
      <section class="dbo-results" aria-label="Results">
        <div class="dbo-spend"><span>Spent ${src(`· ${esc(search ? 'Google Ads' : 'LinkedIn')}`)}</span><strong>${money(spend)}</strong><small>${budget ? `${used}% of ${money(budget)} · ${money(remaining)} left` : 'No budget in the data'}</small>${budget ? `<i class="dbo-bar pd-pace"><b style="width:${Math.min(100, used)}%"></b></i>` : ''}
          <dl class="dbo-mini"><div><dt>Impressions</dt><dd>${impressions ? compact(impressions) : '—'}</dd></div><div><dt>Clicks</dt><dd>${clicks ? whole(clicks) : '—'}</dd></div><div><dt>CTR</dt><dd>${ctr}</dd></div><div><dt><span class="pd-tip" title="${search ? 'Conversion actions as set up in Google Ads, such as form fills. Not sales outcomes.' : 'Lead Gen Form submissions on LinkedIn. Not sales outcomes.'}">${search ? 'Conversions' : 'Lead form submits'}</span></dt><dd>${conv ? whole(conv) : '—'}</dd></div></dl></div>
        <div class="dbo-funnel pd-funnel">${steps.map(([label, val, sub, gap, from], i) => `<div class="dbo-step is-static${val ? '' : ' is-gap'}"><span>${esc(label)}</span><strong>${esc(val || '—')}</strong><small>${esc(val ? sub : gap)}</small>${val ? `<em class="pd-from">via ${esc(from)}</em>` : ''}${i < 2 && val ? `<i class="dbo-bar"><b style="width:${Math.max(3, Math.round(num(val) / maxN * 100))}%"></b></i>` : '<i class="dbo-bar pd-bar-none"></i>'}</div>`).join('')}</div>
      </section>
      <div class="dbo-layout">
        <div class="dbo-main">
          <div class="dbo-card dbo-accounts">${acct ? (search ? `<div class="dba-head"><div class="dbo-card-headline"><h3>Accounts that visited after a click</h3><p>Google Ads doesn’t report companies. Demandbase matched these from site visits after an ad click; stage and opportunity come from Salesforce.</p></div>${acct.listHref ? `<a class="pd-link" href="${esc(acct.listHref)}">See the audience →</a>` : ''}</div>
            <div class="dbcd-table-wrap"><table class="dba-table" data-pagination-managed="true"><thead><tr><th>Account</th><th>Last visit</th><th>Stage</th><th class="num">Opportunity</th></tr></thead><tbody>${acct.top.map(([a, , last, stage, opp]) => `<tr><th scope="row"><span class="acct-name">${window.MojoAcctLogo ? window.MojoAcctLogo(a) : ''}${esc(a)}</span></th><td>${esc(last)}</td><td>${esc(stage)}</td><td class="num">${opp ? esc(opp) : '<span class="dba-zero">—</span>'}</td></tr>`).join('')}</tbody></table></div>
            <p class="dbcd-footnote">${src('Sources: Demandbase site visits · Salesforce')} ${esc(acct.note)} A visit before an opportunity opened is context, not proof the ad caused it.</p>`
          : `<div class="dba-head"><div class="dbo-card-headline"><h3>Companies engaged on LinkedIn <span class="pd-badge">LinkedIn estimate</span></h3><p>From LinkedIn’s company report, based on members’ profiles. Counts are approximate and can include companies outside your target list.</p></div>${acct.listHref ? `<a class="pd-link" href="${esc(acct.listHref)}">See the audience →</a>` : ''}</div>
            ${LI_ROLES[name] ? `<div class="pd-roles"><span>Who clicked, campaign-wide</span>${LI_ROLES[name].map(([r, pct]) => `<b>${esc(r)} <em>${pct}%</em></b>`).join('')}${LI_SENIORITY[name] ? `<i class="pd-div"></i><b>${esc(LI_SENIORITY[name][0])} <em>${LI_SENIORITY[name][1]}%</em></b>` : ''}</div>` : ''}
            <div class="dbcd-table-wrap"><table class="dba-table" data-pagination-managed="true"><thead><tr><th>Company</th><th>On your target list</th><th>Last engaged</th><th>Stage</th><th class="num">Opportunity</th></tr></thead><tbody>${acct.top.map(([a, , last, stage, opp], i) => `<tr><th scope="row"><span class="acct-name">${window.MojoAcctLogo ? window.MojoAcctLogo(a) : ''}${esc(a)}</span></th><td>${[3, 7].includes(i) ? '<span class="pd-off">Not on list</span>' : '<span class="pd-on">Yes</span>'}</td><td>${esc(last)}</td><td>${esc(stage)}</td><td class="num">${opp ? esc(opp) : '<span class="dba-zero">—</span>'}</td></tr>`).join('')}</tbody></table></div>
            <p class="dbcd-footnote">${src('Sources: LinkedIn company report · Salesforce')} LinkedIn reports roles for the whole campaign, not per company. An ad seen before an opportunity opened is context, not proof the ad caused it.</p>`) : '<div class="dbcd-empty"><strong>No account data yet</strong><p>Connect account reporting to see which accounts engaged.</p></div>'}</div>
          <div class="dbo-card"><div class="dbo-card-head"><h3>Spend by day</h3><span class="pd-muted">Last 7 days · CPC ${cpc} · ${esc(search ? 'Google Ads' : 'LinkedIn')}</span></div>${chart}</div>
        </div>
        <aside class="dbo-rail">
          <div class="dbo-card"><h3>Mojo’s read</h3><p class="pd-read">${esc(record.finding || x.finding || 'No finding recorded for this campaign.')}</p>
            <div class="pd-decision"><span>${record.group === 'Three ending flights' ? 'Decision waiting' : 'Decision'}</span>${decision}</div>
            <button type="button" class="pd-ask" data-pd-ask>Ask Mojo about this campaign</button></div>
          <div class="dbo-card dbo-routines"><div class="dbo-card-head"><h3>Routines</h3><a href="Routines.html">All routines →</a></div>
            <div class="dbo-alerts dbo-alerts-compact">${toggle('pacing', 'Pacing watch', 'pacing-watch', 'Tells you if spend falls 15% behind plan.')}${toggle('rejected', 'Creative fatigue watch', 'creative-fatigue-watch', 'Tells you if an ad is rejected or stops working.')}${toggle('digest', 'Weekly report writer', 'weekly-report-writer', 'Drafts a Monday summary for Slack. Nothing is sent without you.')}</div></div>
        </aside>
      </div>
    </section>`;
    body.querySelector('[data-pd-ask]').addEventListener('click', () => window.MojoOpenChat?.(`What should I do next with ${name}?`, true));
    body.querySelectorAll('[data-dbo-alert]').forEach(input => input.addEventListener('change', () => { alerts[input.dataset.dboAlert] = input.checked; try { localStorage.setItem(key, JSON.stringify(alerts)); } catch {} }));
  }
  window.MojoPlatformDetail = {render, platforms: Object.keys(LOGO)};
})();

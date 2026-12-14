/* One campaign, one space.
   When you open a single campaign, the all-campaigns tabs (Feed, Plan, Build, Report) step aside.
   The header becomes "Campaigns / <name>" and the tabs are about this campaign only:
   Overview, Journey, Creatives, Results, Optimize. Results and Optimize carry the Vision work:
   what really works (lift vs. held-back accounts), how sure Mojo is, and a review before any change. */
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const params = () => new URLSearchParams(location.hash.slice(1));
  const isSingle = () => /(^#|&)campaign=/.test(location.hash) || location.hash.startsWith('#campaign=');
  const route = (name, tab) => '#campaign=' + encodeURIComponent(name) + '&tab=' + tab;
  const OURS = ['journey', 'results', 'optimize'];

  const CH = name => /linkedin/i.test(name) ? 'LinkedIn' : /google|search|prep/i.test(name) ? 'Google Ads' : 'Demandbase';
  function model(name, platform) {
    const ch = /LinkedIn/.test(platform) ? 'LinkedIn' : /Google/.test(platform) ? 'Google Ads' : /Demandbase/.test(platform) ? 'Demandbase' : CH(name);
    const search = ch === 'Google Ads';
    return {
      ch,
      read: search
        ? 'Search is finding accounts already in market, but it adds less than it looks: most of these accounts were researching anyway. The money works harder on the 12 accounts that searched your brand twice.'
        : 'This campaign reaches the right accounts, and the ones it reached booked meetings more often than similar accounts it didn’t reach. The gap is the buying group: most accounts have only one role engaged.',
      next: search
        ? [['Budget', 'Move $8k from generic keywords to accounts that searched your brand twice', 'About 2 more opportunities this quarter', 'b1'], ['Audience', 'Exclude the 140 accounts already in an open opportunity', 'Saves about $3k; sales is already talking to them', 'a1'], ['Message', 'Retire the two headlines with falling click rates', 'Click rate down 38% since Oct 1', 'm1']]
        : [['Audience', 'Add finance and IT roles at the 31 accounts with only one person engaged', '3 to 6 more meetings this quarter', 'a1'], ['Budget', 'Shift $6k from the broad list to surging accounts', 'Lower cost per opportunity: about $1,600 from $2,900', 'b1'], ['Message', 'Lead with the customer result instead of the feature list', 'The result ad gets 2.3× the clicks from CFOs', 'm1']],
      steps: search
        ? [['Search ads on 14 keywords', 'Oct 1', 'done', '1,187 clicks'], ['Retarget site visitors on LinkedIn', 'Oct 8', 'done', '212 reached'], ['AE email to accounts that visited pricing', 'Oct 15', 'done', '38% opened'], ['SDR call within 4 hours', 'Ongoing', 'live', '6 meetings'], ['Case study follow-up', 'Dec 16', 'plan', 'Planned']]
        : [['Ads to the buying group', 'Nov 1', 'done', '212 reached'], ['Email from their AE', 'Nov 3', 'done', '96 opened'], ['SDR call', 'Nov 8', 'live', '14 meetings'], ['New ads for each role', 'Dec 15', 'plan', 'Planned'], ['AE follow-up', 'Dec 18', 'plan', 'Planned']],
      lift: search
        ? [['Brand search, repeat visitors', 31, 19, 'Very sure'], ['Competitor keywords', 18, 7, 'Fairly sure'], ['Generic category keywords', 24, 2, 'Fairly sure'], ['Retargeting after a click', 22, 3, 'Early read']]
        : [['Ads to 2+ buying-group roles', 28, 16, 'Very sure'], ['Ads to a single role', 19, 4, 'Fairly sure'], ['AE email after the ad', 33, 12, 'Fairly sure'], ['Broad list, no intent', 12, 1, 'Fairly sure']],
      reach: search ? [148400, 'impressions', 1187, 'clicks', 10, 'accounts engaged', 2, 'opportunities'] : [212, 'accounts reached', 118, 'engaged', 22, 'meetings', 9, 'opportunities']
    };
  }

  function css() {
    if ($('#mcs-css')) return;
    const s = document.createElement('style'); s.id = 'mcs-css';
    s.textContent = `
body.mcs-single nav.modulenav, body.mcs-single .mcs-hide{display:none!important}
body.mcs-single .ia-campaign-back, body.mcs-single nav.ia-campaign-tabs{display:none!important}
.mcs-crumb{display:inline-flex;align-items:center;gap:8px}.mcs-crumb a{color:#8a8494;text-decoration:none}.mcs-crumb a:hover{color:#5b3fa0}.mcs-crumb i{color:#cfc8d6;font-style:normal}
nav.mcs-tabs{display:flex;gap:4px;padding:0 24px;border-bottom:1px solid #ebe8ee;background:#fff}
nav.mcs-tabs a{padding:12px 12px 11px;font:500 14px Inter,system-ui,sans-serif;color:#6f6878;text-decoration:none;border-bottom:2px solid transparent;margin-bottom:-1px}
nav.mcs-tabs a:hover{color:#2b2140}nav.mcs-tabs a.on{color:#2b2140;border-bottom-color:#6b4bc4}
.mcs-wrap{display:flex;flex-direction:column;gap:20px;margin-top:6px}
.mcs-card{padding:20px 22px;border:1px solid #ebe8ee;border-radius:16px;background:#fff}
.mcs-k{display:block;margin-bottom:10px;font:600 11.5px Inter,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#8a8494}
.mcs-k small{margin-left:8px;font:400 13px Inter,sans-serif;letter-spacing:0;text-transform:none;color:#8a8494}
.mcs-tell{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0;padding:0;overflow:hidden}
.mcs-tell > div{padding:20px 22px}.mcs-tell > div:first-child{background:#faf8f3;border-right:1px solid #efe7da}
.mcs-tell p.lead{margin:0;font:400 19px/1.45 Lora,Georgia,serif;color:#2b2140}
.mcs-nx{display:grid;grid-template-columns:80px minmax(0,1fr);gap:4px 14px;padding:12px 0;border-top:1px solid #f2eff4}.mcs-nx:first-of-type{border-top:0;padding-top:2px}
.mcs-nx span{font:500 12.5px Inter,sans-serif;color:#8a8494;padding-top:2px}
.mcs-nx button{justify-self:start;padding:0;border:0;background:none;text-align:left;font:600 14px/1.4 Inter,sans-serif;color:#5b3fa0;cursor:pointer}.mcs-nx button:hover{text-decoration:underline}
.mcs-nx small{grid-column:2;font:400 12.5px Inter,sans-serif;color:#6f6878}
.mcs-steps{display:flex;flex-direction:column}
.mcs-st{display:grid;grid-template-columns:28px minmax(0,1fr) 90px 130px;gap:14px;align-items:center;padding:12px 0;border-top:1px solid #f2eff4;font:400 14px Inter,sans-serif;color:#4a4453}.mcs-st:first-child{border-top:0}
.mcs-st i{display:grid;place-items:center;width:24px;height:24px;border-radius:50%;font:600 12px Inter,sans-serif;font-style:normal;background:#f3f0f7;color:#6f6878}
.mcs-st.done i{background:#6b4bc4;color:#fff}.mcs-st.live i{background:#2f8f6a;color:#fff}
.mcs-st b{font-weight:600;color:#2b2140}.mcs-st.plan b{font-weight:500;color:#6f6878}.mcs-st em{font-style:normal;text-align:right;color:#6f6878}
.mcs-today{display:flex;align-items:center;gap:10px;margin:2px 0;font:600 11px Inter,sans-serif;letter-spacing:.06em;color:#c26a32}.mcs-today::before,.mcs-today::after{content:"";flex:1;height:1px;background:#f0d4bf}
.mcs-add{margin-top:10px;padding:0;border:0;background:none;font:600 13px Inter,sans-serif;color:#5b3fa0;cursor:pointer}
.mcs-answer{margin:0;font:400 19px/1.5 Lora,Georgia,serif;color:#2b2140}.mcs-answer b{font-weight:600}
.mcs-chain{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.mcs-chain div{padding:12px 14px;border-radius:12px;background:#faf9fb;display:flex;flex-direction:column;gap:2px}
.mcs-chain b{font:400 26px/1.1 Lora,Georgia,serif;color:#2b2140}.mcs-chain small{font:400 12.5px Inter,sans-serif;color:#6f6878}
.mcs-lf{display:grid;grid-template-columns:220px minmax(0,1fr) 90px;gap:16px;align-items:center;padding:10px 0;border-top:1px solid #f2eff4}.mcs-lf:first-of-type{border-top:0}
.mcs-lf > span{display:flex;flex-direction:column;gap:2px;font:600 13.5px Inter,sans-serif;color:#2b2140}.mcs-lf > span small{font:400 12px Inter,sans-serif;color:#8a8494}
.mcs-bars{display:flex;flex-direction:column;gap:4px}.mcs-bars i{position:relative;display:block;height:16px;border-radius:5px;min-width:4px}
.mcs-bars i.raw{background:#e6e0d6}.mcs-bars i.add{background:#7b62c9}
.mcs-bars em{position:absolute;top:0;line-height:16px;white-space:nowrap;font:500 11.5px Inter,sans-serif;font-style:normal;color:#4a4453}
.mcs-bars i.raw em{left:8px}.mcs-bars i.add em{left:100%;padding-left:8px;font-weight:600;color:#4e3590}
.mcs-lf > b{text-align:right;font:600 13px Inter,sans-serif;color:#6f6878}.mcs-lf > b.ok{color:#2f7a52}.mcs-lf > b.warn{color:#b4581a}
.mcs-take{margin-top:14px;padding:12px 14px;border-radius:10px;background:#faf8ff;font:400 13.5px/1.55 Inter,sans-serif;color:#4a4453}.mcs-take b{color:#2b2140}
.mcs-take button{padding:0;border:0;background:none;font:600 13.5px Inter,sans-serif;color:#5b3fa0;cursor:pointer}
.mcs-sure{display:grid;grid-template-columns:auto 1fr;gap:8px 12px;align-items:center;padding:12px 14px;border-radius:10px;background:#faf9fb;font:400 12.5px Inter,sans-serif;color:#6f6878}
.mcs-kind{justify-self:start;padding:2px 8px;border-radius:999px;font:600 11px Inter,sans-serif}.mcs-kind.exp{background:#eef3fb;color:#2c5c99}.mcs-kind.assoc{background:#fbf1e6;color:#9a5418}.mcs-kind.eng{background:#eaf5ef;color:#2f7a52}
.mcs-wi{display:grid;grid-template-columns:1fr 1fr;gap:24px;align-items:center}
.mcs-wi label{display:flex;flex-direction:column;gap:12px;font:400 14px/1.5 Inter,sans-serif;color:#4a4453}.mcs-wi input{width:100%;accent-color:#6b4bc4}
.mcs-wo{padding:14px 16px;border-radius:12px;background:#faf9fb;display:flex;flex-direction:column;gap:4px}.mcs-wo b{font:400 24px/1.1 Lora,Georgia,serif;color:#2b2140}.mcs-wo span{font:500 13px Inter,sans-serif;color:#4a4453}
.mcs-dec{display:grid;grid-template-columns:90px minmax(0,1fr) auto;gap:14px;align-items:center;padding:14px 0;border-top:1px solid #f2eff4}.mcs-dec:first-of-type{border-top:0}
.mcs-dec span{font:600 11.5px Inter,sans-serif;color:#8a8494;text-transform:uppercase;letter-spacing:.05em}.mcs-dec b{font:600 14px Inter,sans-serif;color:#2b2140}.mcs-dec small{display:block;margin-top:2px;font:400 12.5px Inter,sans-serif;color:#6f6878}
.mcs-dec button{padding:0;border:0;background:none;font:600 13.5px Inter,sans-serif;color:#5b3fa0;cursor:pointer;white-space:nowrap}.mcs-dec button:hover{text-decoration:underline}
.mcs-ov{position:fixed;inset:0;z-index:90;background:rgba(30,20,50,.18);display:flex;justify-content:flex-end}
.mcs-dr{width:min(520px,92vw);height:100%;overflow:auto;background:#fff;box-shadow:-20px 0 50px rgba(30,20,50,.12);padding:24px 26px;display:flex;flex-direction:column;gap:18px;font-family:Inter,sans-serif;animation:mcsin .2s ease-out}
@keyframes mcsin{from{transform:translateX(30px);opacity:0}}
.mcs-dr header{display:flex;align-items:flex-start;gap:12px}.mcs-dr header div{flex:1}.mcs-dr h3{margin:0 0 4px;font:400 22px Lora,Georgia,serif;color:#2b2140}.mcs-dr header p{margin:0;font:400 13px Inter,sans-serif;color:#8a8494}
.mcs-dr header button{border:0;background:none;font-size:22px;color:#8a8494;cursor:pointer}
.mcs-dr h4{margin:0;font:400 19px/1.35 Lora,Georgia,serif;color:#2b2140}
.mcs-why{padding:14px 16px;border-radius:12px;background:#faf8ff;border:1px solid #e9e2f7}
.mcs-why .ch{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0 10px}.mcs-why .ch span{padding:5px 10px;border-radius:8px;background:#fff;border:1px solid #e3dbf3;font:500 12.5px Inter,sans-serif;color:#2b2140}.mcs-why .ch i{color:#b9a8e6;font-style:normal}
.mcs-why p{margin:0 0 10px;font:400 13.5px/1.55 Inter,sans-serif;color:#4a4453}
.mcs-why dl{display:grid;grid-template-columns:100px 1fr;gap:6px 12px;margin:0;font:400 13px/1.5 Inter,sans-serif}.mcs-why dt{color:#8a8494}.mcs-why dd{margin:0;color:#4a4453}.mcs-why dd b{color:#2f7a52}
.mcs-foot{display:flex;justify-content:flex-end;align-items:center;gap:16px;margin-top:auto;padding-top:14px;border-top:1px solid #f2eff4}
.mcs-foot .go{padding:9px 16px;border:0;border-radius:9px;background:#6b4bc4;color:#fff;font:600 13.5px Inter,sans-serif;cursor:pointer}
.mcs-foot .no{border:0;background:none;font:500 13.5px Inter,sans-serif;color:#6f6878;cursor:pointer}
.mcs-done{font:600 13px Inter,sans-serif;color:#2f7a52}
@media (max-width:1100px){.mcs-tell,.mcs-wi{grid-template-columns:1fr}.mcs-chain{grid-template-columns:1fr 1fr}.mcs-lf{grid-template-columns:1fr}}
`;
    document.head.appendChild(s);
  }

  const WHY = {
    Budget: [['More spend on the right accounts', 'More roles engaged', 'More meetings'], '+38%', 'Accounts that got this extra spend booked meetings 2.1× as often as similar accounts Mojo held back. Both groups were already researching, so intent doesn’t explain the gap.', '1 to 4 more opportunities this quarter', 'Fairly sure · 240 accounts held back', 'Sales may chase the same accounts harder. Mojo counted only meetings sales didn’t source.'],
    Audience: [['Reach more of the buying group', 'More people pushing for the deal', 'Faster to a meeting'], '+2.2×', 'Accounts with 2 or more roles engaged reached a meeting 2.2× as often as accounts with one, comparing accounts with the same intent.', '3 to 6 more meetings this quarter', 'Very sure · 410 accounts since July', 'Bigger accounts have more roles. Mojo compared accounts of similar size.'],
    Message: [['Lead with a customer result', 'More clicks from finance buyers', 'More visits to pricing'], '+2.3× clicks', 'In a split test, the customer-result ad got 2.3× the clicks from CFOs at the same spend.', '15 to 25 more pricing-page visits a month', 'Fairly sure · split test, 4 weeks', 'Novelty fades. Mojo re-checks the gap every two weeks.']
  };
  function drawer(tag, what, exp, name, btn) {
    const w = WHY[tag] || WHY.Budget;
    const ov = document.createElement('div'); ov.className = 'mcs-ov';
    ov.innerHTML = `<aside class="mcs-dr" role="dialog" aria-label="Review this change"><header><div><h3>Review this change</h3><p>${esc(name)} · ${esc(tag)} · nothing happens until you confirm</p></div><button type="button" aria-label="Close" data-x>×</button></header><h4>${esc(what)}</h4><div><span class="mcs-k">What to expect</span><p style="margin:0;font:400 14px/1.55 Inter,sans-serif;color:#4a4453">${esc(exp)}. Mojo checks in 2 weeks against accounts it held back, and tells you whether it worked.</p></div><section class="mcs-why"><span class="mcs-k">Why Mojo thinks this works</span><div class="ch">${w[0].map((c, n) => (n ? '<i>→</i>' : '') + '<span>' + esc(c) + '</span>').join('')}</div><p>${esc(w[2])}</p><dl><dt>Adds</dt><dd><b>${esc(w[1])}</b> compared with doing nothing</dd><dt>Expect</dt><dd>${esc(w[3])}</dd><dt>How sure</dt><dd>${esc(w[4])}</dd><dt>Could also be</dt><dd>${esc(w[5])}</dd></dl></section><p style="margin:0;font:400 12.5px Inter,sans-serif;color:#8a8494">You can undo it for 24 hours. It goes in the activity log either way.</p><div class="mcs-foot"><button type="button" class="no" data-x>Cancel</button><button type="button" class="go" data-go>Make this change</button></div></aside>`;
    document.body.appendChild(ov);
    const close = () => ov.remove();
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-x]')) close(); });
    $('[data-go]', ov).addEventListener('click', () => { close(); if (btn) btn.outerHTML = '<span class="mcs-done">Done. Mojo will report back in 2 weeks</span>'; });
  }

  function overviewExtra(name, m) {
    return `<section class="mcs-card mcs-tell"><div><span class="mcs-k">What this tells you</span><p class="lead">${esc(m.read)}</p></div><div><span class="mcs-k">What to do next</span>${m.next.map(n => `<div class="mcs-nx"><span>${esc(n[0])}</span><button type="button" data-mcs-nx="${esc(n[0])}" data-exp="${esc(n[2])}">${esc(n[1])} →</button><small>${esc(n[2])}</small></div>`).join('')}</div></section>`;
  }
  function journey(name, m) {
    let today = false;
    return `<div class="mcs-wrap"><section class="mcs-card"><span class="mcs-k">Every touch in ${esc(name)} <small>In order. Mojo sends the next one when the last one lands.</small></span><div class="mcs-steps">${m.steps.map((s, n) => { let t = ''; if (s[2] === 'plan' && !today) { today = true; t = '<div class="mcs-today">TODAY</div>'; } return t + `<div class="mcs-st ${s[2]}"><i>${s[2] === 'done' ? '✓' : n + 1}</i><b>${esc(s[0])}</b><span>${esc(s[1])}</span><em>${esc(s[3])}</em></div>`; }).join('')}</div><button type="button" class="mcs-add" data-mcs-ask>+ Add a step</button></section></div>`;
  }
  function results(name, m) {
    const r = m.reach, f = n => Number(n).toLocaleString();
    return `<div class="mcs-wrap"><p class="mcs-answer">${esc(name)} reached <b>${f(r[0])} ${esc(r[1])}</b> and led to <b>${r[6]} ${esc(r[7])}</b>. Below: which parts of it actually caused that, and which only showed up next to it.</p>
    <section class="mcs-card"><span class="mcs-k">From reach to pipeline</span><div class="mcs-chain">${[0, 2, 4, 6].map(i => `<div><b>${f(r[i])}</b><small>${esc(r[i + 1])}</small></div>`).join('')}</div></section>
    <section class="mcs-card"><span class="mcs-k">Looks like vs. actually adds <small>Gray: what a normal report shows. Purple: the extra meetings it caused, compared with similar accounts that didn’t get it.</small></span>${m.lift.map(x => `<div class="mcs-lf"><span>${esc(x[0])}<small>${esc(x[3])}</small></span><span class="mcs-bars"><i class="raw" style="width:${x[1] * 2.4}%"><em>${x[1]}% look</em></i><i class="add" style="width:${x[2] * 2.4}%"><em>+${x[2]} pts real</em></i></span><b class="${x[2] >= 8 ? 'ok' : x[2] <= 3 ? 'warn' : ''}">${x[2] >= 8 ? 'Keep' : x[2] <= 3 ? 'Cut or fix' : 'Watch'}</b></div>`).join('')}<div class="mcs-take"><b>What to do with this.</b> ${esc(m.next[0][1])}. <button type="button" data-mcs-nx="${esc(m.next[0][0])}" data-exp="${esc(m.next[0][2])}" data-what="${esc(m.next[0][1])}">Review the change →</button></div></section>
    <section class="mcs-card"><span class="mcs-k">Try a change before you make it <small>Estimated from measured lift, not from last-touch credit</small></span><div class="mcs-wi"><label><span>Move <output data-wv>$6k</output> to the best-performing part of ${esc(name)}</span><input type="range" min="0" max="15" value="6" data-wi aria-label="Amount to move, in thousands"></label><div class="mcs-wo"><b data-wo>+2 opportunities</b><span data-wr>likely between +0 and +4 this quarter</span></div></div></section>
    <section class="mcs-card"><span class="mcs-k">How sure Mojo is <small>Every number in Mojo carries one of these</small></span><div class="mcs-sure"><span class="mcs-kind exp">Saw the ad</span><span>The ad platform says the ad was shown to this account.</span><span class="mcs-kind assoc">Lined up in time</span><span>Ad exposure matched to Salesforce accounts. Shows timing, not cause.</span><span class="mcs-kind eng">Engaged</span><span>An identified account clicked or visited your site.</span></div></section></div>`;
  }
  function optimize(name, m) {
    return `<div class="mcs-wrap"><section class="mcs-card"><span class="mcs-k">What Mojo would change in ${esc(name)} <small>Each one opens a review first. Nothing changes until you confirm.</small></span>${m.next.map(n => `<div class="mcs-dec"><span>${esc(n[0])}</span><div><b>${esc(n[1])}</b><small>${esc(n[2])}</small></div><button type="button" data-mcs-nx="${esc(n[0])}" data-exp="${esc(n[2])}">Review →</button></div>`).join('')}</section><section class="mcs-card"><span class="mcs-k">Running on its own <small>Inside your rules; it tells you after</small></span><div class="mcs-dec"><span>Nightly</span><div><b>Pauses ads whose clicks fall 40% below the campaign average</b><small>Paused 1 last week</small></div><span></span></div><div class="mcs-dec"><span>Daily</span><div><b>Checks UTMs and conversion tracking on every link</b><small>All passing today</small></div><span></span></div></section></div>`;
  }

  function apply() {
    css();
    const drill = $('.ia-campaign-workspace');
    const single = isSingle() && drill && !drill.hidden && $('h1', drill);
    document.body.classList.toggle('mcs-single', !!single);
    const title = $('.topbar .wtitle');
    const nav = $('nav.modulenav');
    let tabs = $('nav.mcs-tabs');
    if (!single) {
      if (tabs) tabs.remove();
      if (title && title.dataset.mcs) { title.textContent = title.dataset.mcs; delete title.dataset.mcs; }
      $$('.mcs-hide').forEach(e => e.classList.remove('mcs-hide'));
      return;
    }
    const name = $('h1', drill).textContent.trim();
    const platform = ($('.ia-campaign-head p', drill) || {}).textContent || '';
    const m = model(name, platform);
    const p = params(), tab = p.get('tab') || 'overview';
    if (title) { if (!title.dataset.mcs) title.dataset.mcs = title.textContent; title.innerHTML = `<span class="mcs-crumb"><a href="#campaigns">Campaigns</a><i>/</i>${esc(name)}</span>`; }
    $$('.topbar a, .topbar button, .work > div a, .work > div button').forEach(b => { if (/Best Practices|Create new campaign/.test(b.textContent)) b.classList.add('mcs-hide'); });
    const own = $$('nav.ia-campaign-tabs a', drill).map(a => { const u = new URLSearchParams((a.getAttribute('href') || '').replace(/^#/, '')); return [u.get('tab') || 'overview', a.textContent.trim()]; });
    const list = [own[0] || ['overview', 'Overview'], ['journey', 'Journey']].concat(own.slice(1).filter(t => !/Tasks|Performance|Accounts/.test(t[1]))).concat([['results', 'Results'], ['optimize', 'Optimize']]);
    const sig = name + '|' + tab + '|' + list.map(t => t[0]).join(',');
    if (!tabs) { tabs = document.createElement('nav'); tabs.className = 'mcs-tabs'; tabs.setAttribute('aria-label', name + ' views'); if (nav) nav.after(tabs); else { const w = $('.work'); if (w) w.prepend(tabs); } }
    if (tabs.dataset.sig !== sig) { tabs.dataset.sig = sig; tabs.innerHTML = list.map(t => `<a href="${route(name, t[0])}"${t[0] === tab || (tab === 'creative' && t[0] === 'creatives') ? ' class="on" aria-current="page"' : ''}>${esc(t[1])}</a>`).join(''); }
    const body = $('.ia-campaign-content', drill);
    if (!body) return;
    if (OURS.includes(tab)) {
      if (body.dataset.mcs !== sig) { body.dataset.mcs = sig; body.innerHTML = tab === 'journey' ? journey(name, m) : tab === 'results' ? results(name, m) : optimize(name, m); wire(body, name); }
    } else if (tab === 'overview' && !$('.mcs-tell', drill)) {
      const head = $('.ia-campaign-head', drill);
      const box = document.createElement('div'); box.innerHTML = overviewExtra(name, m); head.after(box.firstElementChild);
      wire(drill, name);
    }
  }
  function wire(root, name) {
    $$('[data-mcs-nx]', root).forEach(b => { if (b.dataset.w) return; b.dataset.w = 1; b.addEventListener('click', () => drawer(b.dataset.mcsNx, b.dataset.what || b.textContent.replace(/\s*→$/, ''), b.dataset.exp, name, b)); });
    const r = $('[data-wi]', root);
    if (r && !r.dataset.w) { r.dataset.w = 1; const upd = () => { const v = +r.value, o = v <= 10 ? Math.round(v * 0.3) : Math.round(3 + (v - 10) * 0.12); $('[data-wv]', root).textContent = '$' + v + 'k'; $('[data-wo]', root).textContent = (o ? '+' + o : 'No change in') + ' opportunit' + (o === 1 ? 'y' : 'ies'); $('[data-wr]', root).textContent = o ? 'likely between +' + Math.max(0, o - 2) + ' and +' + (o + 2) + ' this quarter' : 'Move something to see the estimate'; }; r.addEventListener('input', upd); upd(); }
    const ask = $('[data-mcs-ask]', root); if (ask && !ask.dataset.w) { ask.dataset.w = 1; ask.addEventListener('click', () => { const c = [...document.querySelectorAll('button,a')].find(x => /^Chat$/.test(x.textContent.trim())); if (c) c.click(); }); }
  }
  let t = 0; const later = () => { clearTimeout(t); t = setTimeout(apply, 60); };
  window.addEventListener('hashchange', later);
  document.addEventListener('DOMContentLoaded', () => { later(); new MutationObserver(later).observe(document.body, { childList: true, subtree: true }); });
  if (document.readyState !== 'loading') { later(); new MutationObserver(later).observe(document.body, { childList: true, subtree: true }); }
})();

/* Keep the established Quarterly Review in Report's view switcher. */
(() => {
  const evidence = {
    pipeline: ['Pipeline from target accounts', 'The account match associates Q4 campaigns with $2.1M in pipeline.', 'Demandbase accounts and Salesforce opportunities', 'Confirm the account match and compare against a holdout.'],
    reach: ['Target accounts reached', 'Ads reached 5,312 of 6,400 target accounts.', 'Demandbase Ads delivery and target account lists', 'Check the accounts that did not receive ads.'],
    spend: ['Spend versus budget', '$304K of the $350K Q4 budget was spent.', 'Connected ad platform spend', 'Confirm final platform totals.'],
    cost: ['Cost per opportunity', '$304K in spend divided by 57 opportunities is about $5.3K per opportunity.', 'Ad platform spend and Salesforce opportunities', 'Confirm which opportunities can be linked to the campaigns.'],
    enterprise: ['Demandbase Enterprise', '$30K spend, 10 opportunities, and $380K in associated pipeline.', 'Demandbase Ads and Salesforce', 'Check whether the same accounts would have progressed without the ads.'],
    emea: ['LinkedIn EMEA', '$55K spend, 14 opportunities, and $560K in associated pipeline.', 'LinkedIn Ads and Salesforce', 'Verify opportunity dates and account matches.'],
    manufacturing: ['LinkedIn Manufacturing', '$49K spend, 12 opportunities, and $490K in associated pipeline.', 'LinkedIn Ads and Salesforce', 'Verify opportunity dates and account matches.'],
    search: ['Google Ads Search', '$70K spend and 18 associated opportunities.', 'Google Ads and Salesforce', 'Review account matches before changing spend.'],
    pacing: ['CTV pacing', 'CTV used 33% of spend and accounted for 5% of associated pipeline.', 'Demandbase Ads delivery and Salesforce', 'Confirm final spend and the flight dates.'],
    journey: ['Buying group coverage', '61% of stalled Evaluation accounts had fewer than three buyer roles engaged.', 'Demandbase buying groups and journey stages', 'Find the missing roles before expanding spend.'],
    answers: ['Comparison answer visibility', 'Acme appeared in one of four comparison answers.', 'AI answer checks', 'Update comparison proof, then check the answers again.']
  };
  const triggers = {
    pipeline:'A provisional account join associates campaign exposure with opportunities totaling $2.1M.',
    reach:'5,312 of 6,400 target accounts received ads in Q4.',
    spend:'Connected platform totals show $46K less spend than the Q4 budget.',
    cost:'The provisional opportunity count makes the spend per opportunity about $5.3K.',
    enterprise:'The Enterprise cohort has 10 associated opportunities in the provisional match.',
    emea:'The EMEA cohort has 14 associated opportunities in the provisional match.',
    manufacturing:'The Manufacturing cohort has 12 associated opportunities in the provisional match.',
    search:'Search spend is associated with 18 opportunities before final account validation.',
    pacing:'CTV took one-third of Q4 spend but only 5% of provisionally associated pipeline.',
    journey:'Most stalled Evaluation accounts have fewer than three buyer roles engaged.',
    answers:'Three of the four checked comparison answers did not mention Acme.'
  };

  function addQuarterComparison(report) {
    const scorecard = report.querySelector('#lookbook-scorecard');
    const cards = scorecard?.querySelector('.mso-lb-scorecard');
    if (!cards) return;
    const measures = [
      {name:'Pipeline from target accounts', prior:'~$1.8M', current:'$2.1M', change:'+18%', priorWidth:85, currentWidth:100, context:'$2.5M goal'},
      {name:'Target accounts reached', prior:'~4.9K', current:'5,312', change:'+9%', priorWidth:92, currentWidth:100, context:'of 6,400'},
      {name:'Spend', prior:'~$327K', current:'$304K', change:'−7%', priorWidth:100, currentWidth:93, context:'of $350K budget', tone:'caution'},
      {name:'Cost per opportunity', prior:'~$6.0K', current:'~$5.3K', change:'−12%', priorWidth:100, currentWidth:88, context:'$5K goal · $304K ÷ 57 opps'}
    ];
    const toolbar = document.createElement('div');
    toolbar.className = 'mqr-compare-toolbar';
    toolbar.innerHTML = '<span class="mqr-review-period">Q4 2026 review</span>'
      + '<div class="mqr-compare"><button type="button" class="mqr-compare-btn" aria-haspopup="listbox" aria-expanded="false"><span class="mqr-compare-btn-label">Compare with a completed quarter</span><svg viewBox="0 0 20 20" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 8 4 4 4-4"/></svg></button>'
      + '<button type="button" class="mqr-compare-clear" aria-label="Stop comparing" data-tip="Stop comparing" hidden><svg viewBox="0 0 20 20" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15"/></svg></button>'
      + '<div class="mqr-compare-menu" role="listbox" aria-label="Completed periods" hidden></div></div>'
      + '<label class="mqr-quarter-picker" hidden>Compare to <select aria-label="Compare Q4 2026 to quarter" data-unit="quarter" data-progress="Q4 2026|Ends Dec 31"><option value="q3-2026">Q3 2026</option><option value="q2-2026">Q2 2026</option><option value="q1-2026">Q1 2026</option></select></label>'
      + '<button type="button" class="mqr-compare-toggle" aria-expanded="false" aria-controls="mqr-quarter-comparison" hidden>Show comparison </button>';
    scorecard.prepend(toolbar);
    const cardNodes = [...cards.querySelectorAll('article')];
    cardNodes.forEach((card, index) => {
      const measure = measures[index];
      if (!measure) return;
      const context = card.querySelector('p');
      if (context) context.textContent = measure.context;
      const trend = document.createElement('div');
      trend.className = 'mqr-card-trend';
      card.append(trend);
    });
    const comparison = document.createElement('section');
    comparison.className = 'mqr-quarter-comparison';
    comparison.id = 'mqr-quarter-comparison';
    comparison.setAttribute('aria-live', 'polite');
    comparison.hidden = true;
    cards.after(comparison);
    const picker = toolbar.querySelector('select');
    const toggle = toolbar.querySelector('.mqr-compare-toggle');
    const render = () => {
      if (!picker.selectedOptions[0]) { comparison.hidden = true; report.classList.remove('mqr-comparison-open'); cardNodes.forEach(card => { const t = card.querySelector('.mqr-card-trend'); if (t) t.innerHTML = ''; }); return; }
      const label = picker.selectedOptions[0].textContent;
      const available = picker.value === 'q3-2026';
      comparison.setAttribute('aria-label', `Q4 2026 compared with ${label}`);
      cardNodes.forEach((card, index) => {
        const trend = card.querySelector('.mqr-card-trend');
        if (!trend || !measures[index]) return;
        const measure = measures[index];
        trend.innerHTML = available ? `<span class="mqr-prior">Q3 estimate ${measure.prior}</span><span class="${measure.tone === 'caution' ? 'mqr-trend-caution' : 'mqr-trend-gain'}">${measure.change} vs Q3</span>` : `<span class="mqr-prior">No ${label} comparison data</span>`;
      });
      comparison.innerHTML = available
        ? `<div class="mqr-compare-heading"><h3>Q4 vs Q3 2026</h3><p>Pipeline and reach increased. Spend fell; check delivery before treating that as an improvement.</p></div><div class="mqr-compare-legend"><span><i class="mqr-legend-prior"></i>Q3 estimate</span><span><i class="mqr-legend-current"></i>Q4 result</span></div><div class="mqr-compare-list">${measures.map(measure => `<div class="mqr-compare-row"><div class="mqr-compare-row-top"><strong>${measure.name}</strong><span class="${measure.tone === 'caution' ? 'mqr-trend-caution' : 'mqr-trend-gain'}">${measure.change} vs Q3</span></div><div class="mqr-compare-bar"><span>Q3</span><i><b class="mqr-bar-prior" style="width:${measure.priorWidth}%"></b></i><strong>${measure.prior}</strong></div><div class="mqr-compare-bar"><span>Q4</span><i><b class="mqr-bar-current" style="width:${measure.currentWidth}%"></b></i><strong>${measure.current}</strong></div></div>`).join('')}</div><p class="mqr-compare-note">Q3 values are estimates calculated from rounded changes in this review. Pipeline and cost per opportunity remain provisional.</p>`
        : `<div class="mqr-compare-empty"><h3>No comparison data for ${label}</h3><p>This prototype only has Q3 2026 figures to compare with Q4. Choose Q3 to see the quarter comparison.</p></div>`;
    };
    picker.addEventListener('mqr-refresh', () => render());
    picker.addEventListener('change', () => {
      comparison.hidden = false;
      report.classList.add('mqr-comparison-open');
      toggle.setAttribute('aria-expanded', 'true');
      toggle.classList.add('is-open');
      toggle.firstChild.textContent = 'Hide comparison ';
      render();
    });
    toggle.addEventListener('click', () => {
      const open = comparison.hidden;
      comparison.hidden = !open;
      report.classList.toggle('mqr-comparison-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.classList.toggle('is-open', open);
      toggle.firstChild.textContent = open ? 'Hide comparison ' : 'Show comparison ';
    });
    /* Compare only with completed periods: the menu lists finished periods and shows the in-progress one as unavailable. */
    const RANGES = {'q3-2026':'Jul 1 – Sep 30','q2-2026':'Apr 1 – Jun 30','q1-2026':'Jan 1 – Mar 31','q4-2025':'Oct 1 – Dec 31, 2025','oct-2026':'Oct 1 – Oct 31','sep-2026':'Sep 1 – Sep 30','aug-2026':'Aug 1 – Aug 31'};
    const btn = toolbar.querySelector('.mqr-compare-btn'), btnLabel = btn.querySelector('.mqr-compare-btn-label'), clear = toolbar.querySelector('.mqr-compare-clear'), menu = toolbar.querySelector('.mqr-compare-menu');
    let compared = null;
    const unitName = () => ({quarter: 'quarter', month: 'month', ytd: 'year'}[picker.dataset.unit] || 'period');
    const setMenu = open => { menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); };
    const buildMenu = () => {
      const [progressLabel, progressNote] = (picker.dataset.progress || '').split('|');
      menu.innerHTML = `<div class="mqr-compare-menu-head"><strong>Compare with a completed ${unitName()}</strong><small>Only finished periods from the last 12 months. They have final numbers, so the comparison is fair.</small></div>`
        + (picker.options.length ? '' : `<p class="mqr-compare-none">No completed ${unitName()} in the last 12 months to compare with.</p>`)
        + [...picker.options].map(o => `<button type="button" role="option" class="mqr-compare-opt" data-compare="${o.value}" aria-selected="${compared === o.value}"><span>${o.textContent}</span><small>${RANGES[o.value] || ''} · Completed</small></button>`).join('')
        + (progressLabel ? `<div class="mqr-compare-opt is-disabled" role="option" aria-disabled="true"><span>${progressLabel}</span><small>In progress · ${progressNote}</small></div>` : '');
    };
    const showLabel = () => {
      const opt = compared && [...picker.options].find(o => o.value === compared);
      btnLabel.textContent = opt ? `Compared with ${opt.textContent}` : `Compare with a completed ${unitName()}`;
      btn.classList.toggle('is-active', !!opt); clear.hidden = !opt;
    };
    btn.addEventListener('click', () => { buildMenu(); setMenu(menu.hidden); });
    menu.addEventListener('click', e => {
      const opt = e.target.closest('[data-compare]'); if (!opt) return;
      compared = opt.dataset.compare; picker.value = compared; setMenu(false); showLabel();
      picker.dispatchEvent(new Event('change'));
    });
    clear.addEventListener('click', () => {
      compared = null; showLabel();
      comparison.hidden = true; report.classList.remove('mqr-comparison-open');
      toggle.setAttribute('aria-expanded', 'false'); toggle.classList.remove('is-open'); toggle.firstChild.textContent = 'Show comparison ';
      cardNodes.forEach(card => { const t = card.querySelector('.mqr-card-trend'); if (t) t.innerHTML = ''; });
      btn.focus();
    });
    picker.addEventListener('mqr-refresh', () => { if (compared && ![...picker.options].some(o => o.value === compared)) clear.click(); else showLabel(); });
    document.addEventListener('pointerdown', e => { if (!toolbar.contains(e.target)) setMenu(false); });
    toolbar.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); btn.focus(); } });
    render();
    cardNodes.forEach(card => { const t = card.querySelector('.mqr-card-trend'); if (t) t.innerHTML = ''; });
  }

  /* "What held us back": See why explains Mojo's reasoning for calling each one a blocker, not only the numbers behind it. */
  const held = {
    pacing: {
      title: 'CTV spend outpaced pipeline',
      verdict: 'CTV is here because its spend bought much less pipeline than the money did elsewhere, not just because it was a large line item.',
      reasons: [
        ['Spend share was 6× its pipeline share', 'CTV took 33% of Q4 spend (about $100K) and is associated with 5% of provisional pipeline (about $105K). It returned about 1× its spend. Every other channel returned at least 4×.'],
        ['The same money worked harder elsewhere', 'Enterprise, EMEA and Manufacturing produced $1.43M on $134K. Moving part of the CTV budget there would likely have added pipeline.'],
        ['It also under-delivered on its own terms', '9 of 22 flights were behind pace, so the spend didn’t buy the reach the plan expected either.']
      ],
      notReason: 'High spend alone doesn’t put a channel here. A channel that takes most of the budget is fine if its pipeline keeps up.',
      rule: 'Mojo flags a channel when its share of spend is at least 2× its share of pipeline for the quarter.',
      caveat: 'Pipeline is matched at the account level and still provisional. CTV can influence early stages that the match doesn’t capture. Compare against a holdout before cutting it.',
      numbers: [['CTV spend', '$100K of $304K', '33%'], ['CTV pipeline', '$105K of $2.1M', '5%'], ['Flights behind pace', '9 of 22', '41%'], ['Focused cohorts', '$134K → $1.43M', '10.7×']],
      source: 'Demandbase Ads delivery, connected ad platform spend and Salesforce opportunities',
      ask: 'Why is CTV spend holding us back in Q4? Walk me through the reasoning, not just the totals.',
      next: ['Review the proposed CTV pause', 'Strategy.html#campaign-options']
    },
    journey: {
      title: 'Stalled accounts missed key buyers',
      verdict: 'Mojo counts this as a blocker because the buyer-role gap lines up with where accounts stopped moving.',
      reasons: [
        ['Pipeline stalled at Evaluation', '96 accounts stalled in Evaluation this quarter while 412 moved forward a stage.'],
        ['Stalled accounts were thinly covered', '61% of stalled accounts had fewer than 3 buyer roles engaged. That was true of 22% of the accounts that moved forward.'],
        ['The missing roles were the same ones', 'Finance and security were the roles most often missing. They usually sign off at this stage.']
      ],
      notReason: 'Low contact counts alone don’t trigger this. It’s flagged because the gap is concentrated in the accounts that stalled.',
      rule: 'Mojo flags a stage when more accounts stall there than usual and one gap explains most of them.',
      caveat: 'Buyer roles come from Demandbase buying groups, so roles that engaged outside tracked channels may be missing.',
      numbers: [['Moved forward a stage', '412 accounts', ''], ['Stalled in Evaluation', '96 accounts', ''], ['Stalled with <3 roles', '59 of 96', '61%'], ['Advanced with <3 roles', '91 of 412', '22%']],
      source: 'Demandbase buying groups and journey stages',
      ask: 'Why are stalled accounts with missing buyers holding us back? Which roles are we missing?',
      next: ['Review the buying-group test', 'Strategy.html#campaign-options']
    },
    answers: {
      title: 'Most AI answers missed Acme',
      verdict: 'Mojo counts this as a blocker because these answers come at shortlisting, when buyers convert at the highest rate.',
      reasons: [
        ['Buyers compare options here', 'The four checked answers are for comparison questions buyers ask while they build a shortlist.'],
        ['Acme was missing from 3 of 4', 'Competitors appeared in every answer. Acme appeared in one.'],
        ['This moment converts', 'Comparison visitors who were retargeted had a 2× meeting rate. Missing the answer means missing the people most likely to meet.']
      ],
      notReason: 'One missing answer wouldn’t be flagged. It’s here because Acme missed most answers at a stage that drives meetings.',
      rule: 'Mojo flags answer visibility when Acme is missing from most answers to a question asked at a stage that converts.',
      caveat: 'Four answers is a small sample, and answers change often. Re-check them after the comparison page is updated.',
      numbers: [['Comparison answers checked', '4', ''], ['Answers that included Acme', '1 of 4', '25%'], ['Meeting rate, retargeted comparison visitors', '2× baseline', '']],
      source: 'AI answer checks and website visit data',
      ask: 'Why does missing AI comparison answers hold us back? Which answers left Acme out?',
      next: ['Check the answers in AEO', 'AppWorkspace.html?app=aeo&from=campaign#dashboards:best-chatgpt']
    }
  };

  function renderHeldWhy(button) {
    const chapter = button.closest('.mso-lb-chapter');
    const grid = chapter?.querySelector('.mso-lb-blockers');
    const item = held[button.dataset.lbWhy];
    if (!grid || !item) return;
    const open = button.getAttribute('aria-expanded') === 'true';
    chapter.querySelector('#mqr-held-why')?.remove();
    grid.querySelectorAll('[data-lb-why]').forEach(b => { b.setAttribute('aria-expanded', 'false'); b.textContent = 'See why'; b.closest('article')?.classList.remove('is-why-open'); });
    if (open) { button.focus(); return; }
    const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const why = document.createElement('section');
    why.id = 'mqr-held-why';
    why.className = 'mqr-held-why';
    why.setAttribute('aria-label', `Why Mojo flagged: ${item.title}`);
    why.innerHTML = `<div class="mqr-held-why-head"><div><span class="mqr-held-why-k">Why this held us back</span><h4>${esc(item.title)}</h4></div><button type="button" class="mqr-held-why-close" aria-label="Close">×</button></div>
      <p class="mqr-held-why-verdict">${esc(item.verdict)}</p>
      <ol class="mqr-held-why-reasons">${item.reasons.map(([h, p]) => `<li><strong>${esc(h)}</strong><p>${esc(p)}</p></li>`).join('')}</ol>
      <div class="mqr-held-why-side">
        <div class="mqr-held-why-note"><span>Not the reason</span><p>${esc(item.notReason)}</p></div>
        <div class="mqr-held-why-note"><span>The rule Mojo used</span><p><span class="mojo-why-kind">Mojo Brain</span>${esc(item.rule)}</p></div>
        <div class="mqr-held-why-note is-caveat"><span>How sure Mojo is</span><p>${esc(item.caveat)}</p></div>
      </div>
      <details class="mqr-held-why-numbers"><summary>The numbers behind it</summary><table><tbody>${item.numbers.map(([a, b, c]) => `<tr><th scope="row">${esc(a)}</th><td>${esc(b)}</td><td>${esc(c)}</td></tr>`).join('')}</tbody></table><p class="mqr-held-why-src">Source: ${esc(item.source)}</p></details>
      <div class="mqr-held-why-actions"><button type="button" class="mqr-held-why-ask" data-ask="${esc(item.ask)}"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M4 4.5h12v8H9l-3.5 3v-3H4z"/></svg>Ask Mojo about this</button><a href="${esc(item.next[1])}">${esc(item.next[0])} <span aria-hidden="true">→</span></a></div>`;
    grid.after(why);
    button.setAttribute('aria-expanded', 'true');
    button.textContent = 'Hide why';
    button.closest('article')?.classList.add('is-why-open');
    why.querySelector('.mqr-held-why-close').addEventListener('click', () => renderHeldWhy(button));
    why.querySelector('.mqr-held-why-ask').addEventListener('click', event => window.MojoOpenChat?.(event.currentTarget.dataset.ask, false));
    why.scrollIntoView({block:'nearest', behavior:'smooth'});
  }

  function bind(panel) {
    panel.addEventListener('click', event => {
      const heldWhy = event.target.closest('[data-lb-why]');
      if (heldWhy) { renderHeldWhy(heldWhy); return; }
      const source = event.target.closest('[data-lb-source]');
      if (source) {
        const item = evidence[source.dataset.lbSource];
        if (item) window.MojoSeeWhy?.open({title:item[0],reason:item[1],source:item[2],triggerType:'Mojo Brain',triggerReason:triggers[source.dataset.lbSource],nextStep:item[3],href:'Portfolio.html#quarterly',linkLabel:'Return to Quarterly Review'});
        return;
      }
      if (event.target.closest('[data-lb-repeat],[data-lb-approve]')) {
        location.href = 'Strategy.html#campaign-options';
        return;
      }
      if (event.target.closest('[data-lb-cmo]')) {
        window.MojoOpenChat?.('', false);
        const body = document.querySelector('.chatpane .chatbody');
        if (body) {
          const line = document.createElement('p');
          line.className = 'mqr-chat-note';
          line.textContent = 'I can turn the Q4 results into a short leadership summary. Which result should lead?';
          body.append(line);
          line.scrollIntoView({block:'nearest',behavior:'smooth'});
        }
      }
    });
  }

  /* Executive Review period: the sample holds Q4 2026 figures, so other periods relabel the review and its comparison choices. */
  const PERIODS = [
    {id:'quarter', label:'Quarter', title:'Q4 2026 review', unit:'quarter', progress:'Q4 2026|Ends Dec 31', compare:[['q3-2026','Q3 2026'],['q2-2026','Q2 2026'],['q1-2026','Q1 2026']]},
    {id:'month', label:'Month', title:'November 2026 review', unit:'month', progress:'December 2026|Ends Dec 31', note:'Figures shown are Q4 to date in this sample.', compare:[['oct-2026','October 2026'],['sep-2026','September 2026'],['aug-2026','August 2026']]},
    {id:'ytd', label:'Year to date', title:'2026 year to date', unit:'ytd', progress:'2026|Ends Dec 31', note:'Figures shown are Q4 in this sample.', compare:[]}
  ];
  function bindPeriod(heading, report) {
    const trigger = heading.querySelector('.mqr-period-trigger'), menu = heading.querySelector('.mqr-period-menu');
    const setOpen = open => { menu.hidden = !open; trigger.setAttribute('aria-expanded', String(open)); };
    trigger.addEventListener('click', () => setOpen(menu.hidden));
    document.addEventListener('pointerdown', e => { if (!heading.contains(e.target)) setOpen(false); });
    heading.addEventListener('keydown', e => { if (e.key === 'Escape') { setOpen(false); trigger.focus(); } });
    menu.addEventListener('click', e => {
      const opt = e.target.closest('[data-period]'); if (!opt) return;
      const period = PERIODS.find(p => p.id === opt.dataset.period);
      menu.querySelectorAll('[data-period]').forEach(b => b.setAttribute('aria-selected', String(b === opt)));
      trigger.textContent = period.label; setOpen(false); trigger.focus();
      const label = report.querySelector('.mqr-review-period');
      if (label) label.innerHTML = `${period.title}${period.note ? `<small class="mqr-period-note">${period.note}</small>` : ''}`;
      const picker = report.querySelector('.mqr-quarter-picker select');
      if (picker) { picker.dataset.unit = period.unit; picker.dataset.progress = period.progress; picker.innerHTML = period.compare.map(([v, t]) => `<option value="${v}">${t}</option>`).join(''); picker.setAttribute('aria-label', `Compare ${period.title} to`); picker.dispatchEvent(new Event('mqr-refresh')); }
    });
  }

  async function mount() {
    const panel = document.querySelector('#ia-panel-quarterly');
    if (!panel) return;
    panel.innerHTML = '<p class="mqr-loading" role="status">Loading Executive Review…</p>';
    try {
      const response = await fetch(new URL('mojo-strategy-outcome.html?v=20261216why1', document.baseURI));
      if (!response.ok) throw new Error('Quarterly Review unavailable');
      const reportDocument = new DOMParser().parseFromString(await response.text(), 'text/html');
      const report = reportDocument.querySelector('#mso-lookbook');
      if (!report) throw new Error('Quarterly Review missing');
      report.removeAttribute('hidden');
      report.removeAttribute('id');
      report.removeAttribute('role');
      report.classList.add('mqr-report');
      report.querySelector('.mso-budget-planner')?.remove();
      const heading = document.createElement('div');
      heading.className = 'mqr-page-heading';
      heading.innerHTML = '<h1>Review by <span class="mqr-period"><button type="button" class="mqr-period-trigger" aria-haspopup="listbox" aria-expanded="false">Quarter</button><span class="mqr-period-menu" role="listbox" aria-label="Review period" hidden>' + PERIODS.map((p, i) => `<button type="button" role="option" data-period="${p.id}" aria-selected="${i === 0}">${p.label}</button>`).join('') + '</span></span></h1>';
      bindPeriod(heading, report);
      report.prepend(heading);
      addQuarterComparison(report);
      panel.replaceChildren(report);
      bind(panel);
      document.dispatchEvent(new Event('mojo:report-channels-rendered'));
    } catch (error) {
      panel.innerHTML = '<p class="mqr-loading" role="status">Executive Review could not load. Refresh to try again.</p>';
      console.error(error);
    }
  }
  document.addEventListener('DOMContentLoaded', mount);
})();

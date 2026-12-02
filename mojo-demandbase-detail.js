/* A focused, campaign-scoped view of Demandbase reporting. */
(() => {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const number = value => Number(String(value ?? '').replace(/[^\d.]/g, '')) || 0;
  const whole = value => new Intl.NumberFormat('en-US', {maximumFractionDigits:0}).format(value);
  const money = value => value ? new Intl.NumberFormat('en-US', {style:'currency',currency:'USD',maximumFractionDigits:0}).format(value) : '—';
  const metric = (label, value, note = '') => `<div class="dbcd-metric"><span>${escape(label)}</span><strong>${escape(value)}</strong>${note ? `<small>${escape(note)}</small>` : ''}</div>`;
  const head = (title, text = '') => `<div class="dbcd-section-head"><h2>${escape(title)}</h2>${text ? `<p>${escape(text)}</p>` : ''}</div>`;
  const empty = (title, text) => `<div class="dbcd-empty"><strong>${escape(title)}</strong><p>${escape(text)}</p></div>`;
  const bar = (label, value, max, note) => `<div class="dbcd-bar-row"><span>${escape(label)}</span><strong>${value ? whole(value) : '—'}</strong><i><b style="width:${max ? Math.max(2,Math.min(100,value/max*100)) : 0}%"></b></i><small>${escape(note)}</small></div>`;
  const table = (columns, rows, label) => `<div class="dbcd-table-wrap"><table aria-label="${escape(label)}"><thead><tr>${columns.map(column => `<th scope="col">${escape(column)}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map((cell,index) => `<${index ? 'td' : 'th'}${index ? '' : ' scope="row"'}>${escape(cell)}</${index ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  function chart(total, label) {
    const share = [0.12, 0.29, 0.51, 0.73, 1];
    const values = share.map(part => Math.round(total * part));
    const points = values.map((value,index) => [54 + index * 145, 181 - value / total * 140]);
    const polyline = points.map(point => point.join(',')).join(' ');
    return `<div class="dbcd-chart" role="img" aria-label="Illustrative weekly ${escape(label.toLowerCase())} trend ending at ${whole(total)}"><svg viewBox="0 0 680 215" aria-hidden="true"><line x1="54" y1="181" x2="635" y2="181"/><line x1="54" y1="111" x2="635" y2="111"/><line x1="54" y1="41" x2="635" y2="41"/><polyline points="${polyline}"/>${points.map(([x,y]) => `<circle cx="${x}" cy="${y}" r="4"/>`).join('')}<text x="12" y="185">0</text><text x="8" y="115">${whole(total/2)}</text><text x="8" y="45">${whole(total)}</text>${['Oct 5','Oct 12','Oct 19','Oct 26','Nov 2'].map((date,index) => `<text x="${43 + index * 145}" y="205">${date}</text>`).join('')}</svg></div>`;
  }
  function render({body,tab,name,record,sample}) {
    const spend = number(record.spent) || sample?.spend || 0;
    const impressions = number(record.impressions) || sample?.impressions || 0;
    const clicks = number(record.clicks) || sample?.clicks || 0;
    const reached = number(record.reached);
    const clicked = number(record.clickedAccounts);
    const lifted = number(record.liftedAccounts);
    const ctr = record.ctr || (impressions && clicks ? `${(clicks/impressions*100).toFixed(3)}%` : '—');
    const reportNote = record.scenarioExport ? 'Oct 2–Nov 2' : 'Campaign snapshot';
    const mountAccounts = host => {
      if(!reached){ host.innerHTML = empty('No account list yet','Connect campaign-level account reporting to see which accounts were reached.'); return; }
      /* Deterministic sample accounts whose counts match the campaign totals. */
      const A = ['North','Bright','Blue','Summit','Clear','Iron','Silver','Harbor','Pine','Granite','Atlas','Beacon','Cedar','Vector','Lumen','Orbit','Keystone','Meridian','Nimbus','Sterling','Tidal','Quarry','Ridge','Willow','Apex'];
      const B = ['line','path','stone','field','wave','gate','bridge','point','forge','works','leaf','crest'];
      const C = ['Systems','Health','Analytics','Labs','Software','Financial','Logistics','Cloud','Networks','Bio','Security','Energy'];
      const STAGES = ['Awareness','Consideration','Decision','Customer'];
      let seed = [...name].reduce((t, c) => t + c.charCodeAt(0), 0);
      const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
      const rows = Array.from({length: reached}, (_, i) => ({name: `${A[i % 25]}${B[Math.floor(i / 25) % 12]} ${C[(i * 7) % 12]}`, w: Math.pow(rnd(), 2.2) + 0.02}));
      const wSum = rows.reduce((t, r) => t + r.w, 0);
      rows.forEach(r => { r.impressions = Math.round(r.w / wSum * impressions); });
      rows.sort((x, y) => y.impressions - x.impressions);
      rows.forEach((r, i) => { r.lifted = i < lifted * 1.6 && rnd() < lifted / (lifted * 1.6); });
      let liftedCount = rows.filter(r => r.lifted).length;
      for (const r of rows) { if (liftedCount >= lifted) break; if (!r.lifted) { r.lifted = true; liftedCount++; } }
      for (const r of [...rows].reverse()) { if (liftedCount <= lifted) break; if (r.lifted) { r.lifted = false; liftedCount--; } }
      const order = rows.map((r, i) => [r, (r.lifted ? 0.6 : 0) + (1 - i / rows.length) * 0.5 + rnd() * 0.5]).sort((x, y) => y[1] - x[1]).map(x => x[0]);
      order.forEach((r, i) => { r.clicked = i < clicked; });
      const clickers = rows.filter(r => r.clicked), cw = clickers.reduce((t, r) => t + r.impressions, 0);
      let clickLeft = clicks;
      clickers.forEach((r, i) => { r.clicks = i === clickers.length - 1 ? Math.max(1, clickLeft) : Math.max(1, Math.round(r.impressions / cw * clicks)); clickLeft -= r.clicks; });
      rows.forEach(r => { if (!r.clicked) r.clicks = 0; r.visits = r.clicked ? Math.max(1, Math.round(r.clicks * (0.4 + rnd()))) : (rnd() < 0.15 ? 1 : 0); r.stage = r.lifted ? STAGES[1 + Math.floor(rnd() * 2)] : STAGES[Math.floor(rnd() * 2)]; });
      const warmth = r => (r.lifted && r.clicked ? 0 : r.clicked ? 1 : r.lifted ? 2 : 3);
      const display = [...rows].sort((x, y) => warmth(x) - warmth(y) || y.clicks - x.clicks || y.visits - x.visits || y.impressions - x.impressions);
      const state = {seg: 'all', q: '', page: 1, all: false};
      const SEGS = [['all','All reached',() => true],['clicked','Clicked',r => r.clicked],['lifted','Lifted',r => r.lifted],['quiet','No response',r => !r.clicked && !r.visits]];
      const draw = () => {
        const test = SEGS.find(x => x[0] === state.seg)[2];
        const q = state.q.toLowerCase();
        const shown = display.filter(r => test(r) && (!q || r.name.toLowerCase().includes(q)));
        const PER = state.all || q ? 25 : 10;
        const pages = Math.max(1, Math.ceil(shown.length / PER)); state.page = Math.min(state.page, pages);
        const start = (state.page - 1) * PER, list = shown.slice(start, start + PER);
        host.querySelector('[data-dba-segs]').innerHTML = SEGS.map(([id, label]) => `<button type="button" class="${state.seg === id ? 'is-on' : ''}" data-dba-seg="${id}" aria-pressed="${state.seg === id}">${escape(label)}</button>`).join('');
        host.dispatchEvent(new CustomEvent('dba:seg', {detail: state.seg}));
        const segRows = display.filter(test);
        host.querySelector('[data-dba-save]').innerHTML = state.seg === 'quiet' && segRows.length && !state.stopped ? `<button type="button" class="dba-save-btn" data-dba-stop="${segRows.length}">Stop spending on these ${whole(segRows.length)} →</button>` : state.seg === 'quiet' && state.stopped ? '<span class="dba-applied">✓ Excluded from this campaign</span>' : '';
        if (state.saving && state.saving !== state.seg) { state.saving = null; host.querySelector('[data-dba-save-panel]').innerHTML = ''; }
        host.querySelector('[data-dba-rows]').innerHTML = list.length ? list.map(r => `<tr><th scope="row"><span class="acct-name">${(window.MojoAcctLogo?window.MojoAcctLogo(r.name):'')}${escape(r.name)}</span></th><td>${escape(r.stage)}</td><td class="num">${whole(r.impressions)}</td><td class="num">${r.clicks ? whole(r.clicks) : '<span class="dba-zero">0</span>'}</td><td class="num">${r.visits ? whole(r.visits) : '<span class="dba-zero">0</span>'}</td><td>${r.lifted ? '<span class="dba-lift">Lifted</span>' : '<span class="dba-zero">—</span>'}</td></tr>`).join('') : `<tr><td colspan="6" class="dba-empty">No accounts match.</td></tr>`;
        const nums = [...new Set([1, pages, state.page - 1, state.page, state.page + 1].filter(n => n >= 1 && n <= pages))].sort((x, y) => x - y);
        let prev = 0; const btns = [];
        nums.forEach(n => { if (n - prev > 1) btns.push('<span class="dba-gap">…</span>'); btns.push(`<button type="button" data-dba-page="${n}" class="${n === state.page ? 'is-on' : ''}">${n}</button>`); prev = n; });
        const showAll = !state.all && !q && shown.length > PER;
        host.querySelector('[data-dba-pager]').innerHTML = showAll ? `<span>Warmest ${list.length} of ${whole(shown.length)} accts</span><button type="button" class="dba-all" data-dba-all>Show all ${whole(shown.length)}</button>` : `<span>${shown.length ? `${start + 1}–${start + list.length} of ${whole(shown.length)} accts` : '0 accts'}</span><div><button type="button" data-dba-page="${state.page - 1}" ${state.page <= 1 ? 'disabled' : ''} aria-label="Previous page">‹</button>${btns.join('')}<button type="button" data-dba-page="${state.page + 1}" ${state.page >= pages ? 'disabled' : ''} aria-label="Next page">›</button></div>`;
      };
      host.innerHTML = `<section class="dba">
        <div class="dba-head"><div class="dbo-card-headline"><h3>Accounts</h3><p>Warmest first.</p></div><div class="dba-head-actions"><span data-dba-save></span><label class="dba-search"><input type="search" placeholder="Find an account" aria-label="Find an account" data-dba-search></label></div></div>
        <div class="dba-filter" role="group" aria-label="Show accounts" data-dba-segs></div>
        <div data-dba-save-panel></div>
        <div class="dbcd-table-wrap"><table class="dba-table" data-pagination-managed="true"><thead><tr><th>Account</th><th>Journey stage</th><th class="num">Impressions</th><th class="num">Ad clicks</th><th class="num">Site visits</th><th><span tabindex="0" data-tip="Demandbase marks an account lifted when its engagement rose after seeing ads. It shows interest, not proof the ads caused it.">Lift</span></th></tr></thead><tbody data-dba-rows></tbody></table></div>
        <nav class="dba-pager" data-dba-pager aria-label="Account pages"></nav>
        <p class="dbcd-footnote">Sample accounts.</p>
      </section>`;
      const SEG_LABEL = {clicked: 'Clicked', lifted: 'Lifted', quiet: 'No response'};
      const shortName = String(name).replace(/^2026-Q4-/, '');
      const savePanel = () => host.querySelector('[data-dba-save-panel]');
      const openSave = () => {
        const segRows = display.filter(SEGS.find(x => x[0] === state.seg)[2]);
        state.saving = state.seg;
        savePanel().innerHTML = `<form class="dba-save-form" data-dba-save-form>
          <div class="dba-save-top"><strong>Create an audience from ${whole(segRows.length)} ${escape(SEG_LABEL[state.seg].toLowerCase())} accounts</strong><button type="button" class="dba-save-x" data-dba-save-cancel aria-label="Cancel">×</button></div>
          <label class="dba-save-field"><span>Name</span><input name="name" value="${escape(shortName)} · ${escape(SEG_LABEL[state.seg])}"></label>
          <fieldset class="dba-save-mode"><legend>Membership</legend>
            <label><input type="radio" name="mode" value="live" checked><span><b>Keep updated</b><small>${({clicked:'Adds accounts as they click an ad in this campaign.',lifted:'Adds accounts as they show lift from this campaign.',quiet:'Adds accounts that see ads but don’t respond. Removes them once they do.'})[state.seg]}</small></span></label>
            <label><input type="radio" name="mode" value="snapshot"><span><b>Snapshot</b><small>Only these ${whole(segRows.length)} accounts. It won’t change.</small></span></label>
          </fieldset>
          <p class="dba-save-note">Customers, open opportunities and do-not-contact accounts are left out automatically.</p>
          <div class="dba-save-actions"><button type="button" class="dba-save-cancel" data-dba-save-cancel>Cancel</button><button type="submit" class="dba-save-primary">Create audience</button></div>
        </form>`;
        savePanel().querySelector('input[name="name"]').select();
      };
      host.addEventListener('submit', e => {
        if (!e.target.matches('[data-dba-save-form]')) return;
        e.preventDefault();
        const data = new FormData(e.target), seg = state.saving;
        const segRows = display.filter(SEGS.find(x => x[0] === seg)[2]);
        const audName = String(data.get('name') || '').trim() || `${shortName} · ${SEG_LABEL[seg]}`;
        const live = data.get('mode') === 'live';
        const draft = {id: `seg-${audName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now() % 100000}`, name: audName, accountNames: segRows.map(r => r.name), definition: `Accounts ${seg === 'quiet' ? 'with no response' : SEG_LABEL[seg].toLowerCase()} in ${name}${live ? ', kept updated' : ', snapshot'}`, type: live ? 'Campaign segment · kept updated' : 'Campaign segment · snapshot', source: `Made from ${name}`, created: 'Today', status: 'Active'};
        state.lastSaved = draft;
        try { const list = JSON.parse(localStorage.getItem('mojo-selected-audience-drafts-v1') || '[]'); list.push(draft); localStorage.setItem('mojo-selected-audience-drafts-v1', JSON.stringify(list)); } catch {}
        state.saving = null;
        savePanel().innerHTML = `<div class="dba-save-done" role="status"><span class="dba-save-check" aria-hidden="true">✓</span><div><strong>“${escape(audName)}” is ready to use</strong><p>${whole(segRows.length)} accounts${live ? ', kept updated' : ''}, exclusions applied. <button type="button" class="dba-save-view" data-dba-view>View audience</button></p></div><div class="dba-save-next">${seg === 'quiet' ? `<button type="button" class="dba-save-primary" data-dba-exclude="${segRows.length}">Exclude from this campaign</button>` : ''}<button type="button" class="${seg === 'quiet' ? 'dba-save-cancel' : 'dba-save-primary'}" data-dba-use="${escape(audName)}">Use in a new campaign</button></div><button type="button" class="dba-save-x" data-dba-save-cancel aria-label="Dismiss">×</button></div>`;
      });
      host.addEventListener('click', e => {
        if (e.target.closest('[data-dba-save-open]')) { openSave(); return; }
        const stop = e.target.closest('[data-dba-stop]'); if (stop) { host.dbaPropose?.('quiet', Number(stop.dataset.dbaStop), () => { state.stopped = true; draw(); }); return; }
        if (e.target.closest('[data-dba-save-cancel]')) { state.saving = null; savePanel().innerHTML = ''; return; }
        if (e.target.closest('[data-dba-view]')) { const d = state.lastSaved; if (d) window.MojoAudiencePanel?.open({name: d.name, count: whole(d.accountNames.length), note: d.type.replace('Campaign segment · ', ''), why: `Made from ${name}. ${d.definition}.`, criteria: [['Source', name], ['Membership', d.type.replace('Campaign segment · ', '')], ['Status', 'Ready to use']], accounts: d.accountNames}); return; }
        const ex = e.target.closest('[data-dba-exclude]');
        if (ex) { ex.closest('.dba-save-next').innerHTML = `<span class="dba-save-applied">✓ Excluded ${whole(Number(ex.dataset.dbaExclude))} accounts from this campaign. Spend shifts to accounts still engaging.</span>`; return; }
        const use = e.target.closest('[data-dba-use]'); if (use) { window.MojoOpenChat?.(`Draft a campaign for the “${use.dataset.dbaUse}” audience`, true); return; }
        const seg = e.target.closest('[data-dba-seg]'); if (seg) { state.seg = seg.dataset.dbaSeg; state.page = 1; draw(); return; }
        if (e.target.closest('[data-dba-all]')) { state.all = true; state.page = 1; draw(); return; }
        const pg = e.target.closest('[data-dba-page]'); if (pg && !pg.disabled) { state.page = Number(pg.dataset.dbaPage); draw(); }
      });
      host.dbaSetSeg = seg => { state.seg = seg; state.page = 1; draw(); };
      host.querySelector('[data-dba-search]').addEventListener('input', e => { state.q = e.target.value.trim(); state.page = 1; draw(); });
      draw();
    };
    if(tab === 'overview' || tab === 'accounts') {
      const parts = String(name).split('-');
      const SEG = {ENT:'Enterprise', HC:'Healthcare', MM:'Mid-market', SMB:'Small business', Customer:'customer'};
      const LIST = {TAL:'target accounts', ICP:'ICP accounts', ABX:'target accounts'};
      const REG = {NA:'North America', AMER:'the Americas', EMEA:'EMEA', APAC:'APAC'};
      const seg = parts.map(p => SEG[p]).find(Boolean) || 'your';
      const list = parts.map(p => LIST[p]).find(Boolean) || 'target accounts';
      const region = parts.map(p => REG[p]).find(Boolean);
      const v = t => `<b class="dbo-v">${escape(t)}</b>`;
      const clickedPct = reached ? Math.round(clicked / reached * 100) : 0, liftedPct = reached ? Math.round(lifted / reached * 100) : 0;
      /* One proposed move per funnel stage: fixes to this campaign open as a change to review; new campaigns open a filled-in plan. */
      const noClick = Math.max(0, reached - clicked), kUsd = n => `~$${Math.max(1, Math.round(n / 500) / 2)}K`;
      const followBudget = Math.round(clicked * 9 / 500) * 500, groupBudget = Math.round(lifted * 27 / 500) * 500;
      const props = {
        all: noClick ? [`Try a new message on the ${whole(noClick)} that didn’t click`, 'Review change'] : null,
        clicked: clicked ? [`Follow up with a demo offer · ${kUsd(followBudget)} · 3 weeks`, 'Review plan'] : null,
        lifted: lifted ? [`Reach the rest of their buying group · ${kUsd(groupBudget)} · 4 weeks`, 'Review plan'] : null
      };
      const key = `mojo-dbo-alerts-${name}`;
      let alerts = {pacing: true, rejected: true, digest: false};
      try { alerts = Object.assign(alerts, JSON.parse(localStorage.getItem(key)) || {}); } catch {}
      const tile = (label, value, sub, barPct, note) => `<div class="dbo-tile"><span>${escape(label)}</span><strong>${escape(value)}</strong><small>${sub}</small>${barPct != null ? `<i class="dbo-bar"><b style="width:${Math.max(2, Math.min(100, barPct))}%"></b></i>` : ''}${note ? `<em>${escape(note)}</em>` : ''}</div>`;
      const accounts = [['Harborline Health','Decision',7,'Today'],['Northwind Analytics','Decision',6,'Yesterday'],['Summitgate Systems','Consideration',5,'2 days ago'],['Clearpath Financial','Consideration',4,'4 days ago'],['Ironforge Security','Awareness',2,'1 week ago']];
      const log = [
        {id:'c9', date:'Nov 1', week:'Week of Oct 27', type:'Publishers', title:'Paused two low-viewability publishers', from:'Active', to:'Paused', why:'Under 40% viewable for 7 days.', undo:true},
        {id:'c8', date:'Oct 29', week:'Week of Oct 27', type:'Bids', title:'Lowered Awareness-stage bids to $8.40 CPM', from:'$9.80 CPM', to:'$8.40 CPM', why:'Most had seen 6+ ads without engaging.', undo:true},
        {id:'c7', date:'Oct 27', week:'Week of Oct 27', type:'Ads', title:'Gave “Make the handoff the easy part” more impressions', from:'33% of impressions', to:'45% of impressions', why:'Its CTR is 1.4× the campaign average.', undo:true},
        {id:'c6', date:'Oct 24', week:'Week of Oct 20', type:'Frequency', title:'Capped frequency at 6 ads per account a week', from:'9 per week', to:'6 per week', why:'Accounts stopped clicking after 6 views.', undo:true},
        {id:'c5', date:'Oct 21', week:'Week of Oct 20', type:'Publishers', title:'Added three publishers from your industry list', from:'14 publishers', to:'17 publishers', why:'More Decision-stage reach per dollar.', undo:true},
        {id:'c4', date:'Oct 16', week:'Week of Oct 13', type:'Budget moves', title:'Moved 12% of budget to ad group B', from:'Ad group B 40%', to:'Ad group B 52%', why:'It reaches new accounts for less.', undo:true},
        {id:'c3', date:'Oct 12', week:'Week of Oct 6', type:'Bids', title:'Raised Decision-stage bids to $10.20 CPM', from:'$8.40 CPM', to:'$10.20 CPM', why:'They were losing key auctions.', undo:true},
        {id:'c2', date:'Oct 7', week:'Week of Oct 6', type:'Ads', title:'Paused a rejected 300×600 ad', why:'A publisher flagged its text-to-image ratio.', note:'Fix the file to resubmit'},
        {id:'c1', date:'Oct 2', week:'Week of Sep 29', title:'Launched', why:'3 ads across 14 publishers.'}
      ];
      const toggle = (id, routine, slug, what) => `<label class="dbo-alert" title="${escape(what)}"><span><a href="Routines.html#${slug}">${escape(routine)}</a><small>${escape(what)}</small></span><input type="checkbox" role="switch" data-dbo-alert="${id}" aria-label="${escape(routine)} on this campaign" ${alerts[id] ? 'checked' : ''}><i aria-hidden="true"></i></label>`;
      body.innerHTML = `<section class="dbcd-view dbo">
        <p class="dbo-sentence">Reaching ${v(`${seg} ${list}`)}${region ? ` in ${v(region)}` : ''} with display ads. It spent ${v(money(spend))} between ${v('Oct 2')} and ${v('Nov 2')}.</p>
        <p class="dbo-status"><span class="dbo-live is-snapshot">Snapshot</span>Oct 2–Nov 2 Demandbase export.</p>
        <section class="dbo-results" aria-label="Results">
          <div class="dbo-spend"><span>Spent</span><strong>${money(spend)}</strong><small>No budget set · <a href="#" data-dbo-ask="Set a budget for ${escape(name)} so you can track pacing">Add one</a></small>
            <dl class="dbo-mini"><div><dt>Impressions</dt><dd>${impressions ? new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1}).format(impressions) : '—'}</dd></div><div><dt>Ad clicks</dt><dd>${clicks ? whole(clicks) : '—'}</dd></div><div><dt>CTR</dt><dd>${escape(ctr)}</dd></div></dl></div>
          <div class="dbo-funnel" role="group" aria-label="Accounts funnel. Pick a step to filter the accounts list.">
            ${[['all','Reached',reached,'Saw at least one ad',100,''],['clicked','Clicked',clicked,`${clickedPct}% of reached`,clickedPct,''],['lifted','Lifted',lifted,`${liftedPct}% of reached`,liftedPct,'Demandbase marks an account lifted when its engagement rose after seeing ads. It shows interest, not proof the ads caused it.']].map(([id,label,val,sub,pct,tip])=>`<div role="button" tabindex="0" class="dbo-step" data-dbo-step="${id}" aria-pressed="${id==='all'}" aria-label="Show ${label.toLowerCase()} accounts"><span${tip?` class="dbo-tip" title="${escape(tip)}"`:''}>${label}</span><strong>${val ? whole(val) : '—'}</strong><small>${escape(sub)}</small><i class="dbo-bar"><b style="width:${Math.max(2,Math.min(100,pct))}%"></b></i>${props[id] ? `<p class="dbo-prop" data-dbo-prop="${id}">${escape(props[id][0])}</p><button type="button" class="dbo-step-cta" data-dbo-cta="${id}">${props[id][1]} →</button>` : ''}</div>`).join('')}
          </div>
        </section>
        <div class="dbo-layout">
          <div class="dbo-main">
            <div class="dbo-card dbo-accounts" data-dbo-accounts></div>
            <div class="dbo-card"><div class="dbo-card-head"><h3>Delivery by week</h3><div class="dbcd-segment dbo-seg" role="group" aria-label="Chart metric">${[['impressions','Impressions',impressions],['spend','Spend',spend],['clicks','Clicks',clicks]].map(([id,label,total],i)=>`<button type="button" data-dbo-trend="${id}" aria-pressed="${i===0}" ${total?'':'disabled'}>${label}</button>`).join('')}</div></div>
              <div data-dbo-chart>${impressions ? chart(impressions, 'Impressions') : empty('No delivery yet', 'Impressions show here once the campaign serves.')}</div>
              <p class="dbcd-footnote">Illustrative weekly shape.</p></div>
          </div>
          <aside class="dbo-rail">
            <div class="dbo-card"><h3>What Mojo changed</h3><div data-mcl-rail>${window.MojoChangeLog ? window.MojoChangeLog.rail(name, log) : ''}</div>
              <p class="dbo-foot">Mojo asks before changing audience, budget or dates.</p></div>
            <div class="dbo-card dbo-routines"><div class="dbo-card-head"><h3>Routines</h3><a href="Routines.html">All routines →</a></div>
              <div class="dbo-alerts dbo-alerts-compact">${toggle('pacing', 'Pacing watch', 'pacing-watch', 'Tells you if spend falls 15% behind plan.')}${toggle('rejected', 'Creative fatigue watch', 'creative-fatigue-watch', 'Tells you if an ad is rejected or stops working.')}${toggle('digest', 'Weekly report writer', 'weekly-report-writer', 'Drafts a Monday summary for Slack. Nothing is sent without you.')}</div></div>
          </aside>
        </div>
      </section>`;
      const acctHost = body.querySelector('[data-dbo-accounts]');
      mountAccounts(acctHost);
      const railHost = body.querySelector('[data-mcl-rail]');
      railHost?.addEventListener('click', e => { if (e.target.closest('[data-mcl-open]')) window.MojoChangeLog.open(name, log); });
      const refreshRail = e => { if (e.detail?.name === name && railHost?.isConnected) railHost.innerHTML = window.MojoChangeLog.rail(name, log); };
      document.addEventListener('mojo:change-log-updated', refreshRail);
      const steps = body.querySelectorAll('[data-dbo-step]');
      acctHost.addEventListener('dba:seg', e => steps.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.dboStep === e.detail))));
      const short = name.replace(/^\d{4}-Q\d-/, '');
      const ads = window.MojoCampaignAds ? window.MojoCampaignAds(name, {spend, impressions, clicks}) : [];
      const bestAd = (ads.find(a => a.status === 'Doing best') || ads[0])?.headline || 'Make the handoff the easy part';
      const altAd = ads.find(a => a.headline !== bestAd)?.headline || 'Every buyer. One flow.';
      const weekly = n => money(Math.round(spend / 4.4 * n / Math.max(1, reached) / 50) * 50);
      const changes = {
        all: n => ({kind: 'Ads', title: `Show a new message to the ${whole(n)} accounts that didn’t click`, from: `“${bestAd}”`, to: `“${altAd}”`, why: 'They’ve seen your ads but haven’t clicked. A different message is the cheapest thing to test.', watch: 'Clicks from these accounts over 2 weeks. Mojo switches back if they drop.', applied: 'New message running for accounts that didn’t click'}),
        quiet: n => ({kind: 'Budget moves', title: `Stop spending on ${whole(n)} accounts with no response`, from: 'Included', to: 'Excluded from this campaign', why: 'They’ve seen ads for weeks with no clicks or site visits.', watch: `About ${weekly(n)} a week goes to accounts that are responding instead.`, applied: `Excluded ${whole(n)} accounts with no response`})
      };
      const propose = (key, n, done) => {
        const c = changes[key](n);
        const dlg = document.createElement('dialog'); dlg.className = 'dbp'; dlg.setAttribute('aria-labelledby', 'dbp-t');
        dlg.innerHTML = `<form method="dialog"><p class="dbp-kicker">Change to this campaign</p><h2 id="dbp-t">${escape(c.title)}</h2>
          <dl class="dbp-rows"><div><dt>Change</dt><dd>${escape(c.from)} <span aria-hidden="true">→</span><span class="sr-only">to</span> ${escape(c.to)}</dd></div><div><dt>Why</dt><dd>${escape(c.why)}</dd></div><div><dt>Watch</dt><dd>${escape(c.watch)}</dd></div></dl>
          <p class="dbp-note">You can undo it in What Mojo changed.</p>
          <div class="dbp-actions"><button value="cancel" class="dbp-btn">Cancel</button><button value="apply" class="dbp-primary">Apply change</button></div></form>`;
        document.body.append(dlg); dlg.showModal(); dlg.querySelector('.dbp-primary').focus();
        dlg.addEventListener('close', () => {
          if (dlg.returnValue === 'apply') {
            log.unshift({id: `p${Date.now()}`, date: 'Today', week: 'This week', type: c.kind, title: c.applied, from: c.from, to: c.to, why: c.why, undo: true});
            document.dispatchEvent(new CustomEvent('mojo:change-log-updated', {detail: {name}}));
            done?.(c);
          }
          dlg.remove();
        });
      };
      acctHost.dbaPropose = propose;
      const plan = key => {
        const n = whole(key === 'clicked' ? clicked : lifted);
        const p = key === 'clicked'
          ? {title: 'Follow up with accounts that clicked', name: `${short} · Follow-up`, goal: 'Turn clicks into demo requests', audience: `${short} · Clicked (${n} accounts)`, creative: 'See it with your data: book a 20-minute demo', channels: ['Demandbase Ads', 'LinkedIn Ads'], budget: followBudget, duration: 21, success: `15 demo requests from these ${n} accounts`, stop: 'CTR under 0.1% after the first week', evidence: `${n} accounts clicked an ad in ${name}. A follow-up with one clear next step gives them somewhere to go.`}
          : {title: 'Reach the rest of the buying group', name: `${short} · Buying group`, goal: 'Reach buyer roles these accounts haven’t seen yet', audience: `${short} · Lifted (${n} accounts) · roles not reached yet`, creative: 'How finance and security teams evaluate Acme', channels: ['LinkedIn Ads', 'Demandbase Ads'], budget: groupBudget, duration: 28, success: `35 of these ${n} accounts reach a third buyer role`, stop: 'No new roles reached after 2 weeks', evidence: `${n} accounts showed lift in ${name}. When you launch, Mojo also sends them to their Salesforce owners.`};
        window.MojoOpenCampaignCreator?.({id: 'custom', type: `From ${short}`, ...p});
      };
      body.querySelectorAll('[data-dbo-cta]').forEach(cta => cta.addEventListener('click', e => {
        e.stopPropagation();
        const key = cta.dataset.dboCta;
        if (key === 'all') propose('all', noClick, c => { const prop = body.querySelector('[data-dbo-prop="all"]'); prop.textContent = `✓ ${c.applied}`; prop.classList.add('is-done'); cta.remove(); });
        else plan(key);
      }));
      steps.forEach(b => b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === b) { e.preventDefault(); b.click(); } }));
      steps.forEach(b => b.addEventListener('click', () => { acctHost.dbaSetSeg?.(b.dataset.dboStep); acctHost.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start'}); }));
      const ROUTINE_NAMES = {pacing: 'Pacing watch', rejected: 'Creative fatigue watch', digest: 'Weekly report writer'};
      const sumRoutines = () => { const el = body.querySelector('[data-dbo-routine-sum]'); if (!el) return; const on = Object.keys(ROUTINE_NAMES).filter(k => alerts[k]); el.innerHTML = on.length ? `<b>${on.length} watching:</b> ${on.map(k => escape(ROUTINE_NAMES[k])).join(', ')}.` : 'No routines are watching this campaign.'; };
      sumRoutines();
      const trendTotals = {impressions:[impressions,'Impressions'], spend:[spend,'Spend'], clicks:[clicks,'Clicks']};
      body.querySelectorAll('[data-dbo-trend]').forEach(btn => btn.addEventListener('click', () => { const [total,label] = trendTotals[btn.dataset.dboTrend]; body.querySelectorAll('[data-dbo-trend]').forEach(b => b.setAttribute('aria-pressed', String(b === btn))); body.querySelector('[data-dbo-chart]').innerHTML = chart(total, label); }));
      body.querySelectorAll('[data-dbo-ask]').forEach(el => el.addEventListener('click', e => { e.preventDefault(); window.MojoOpenChat?.(el.dataset.dboAsk, true); }));
      body.querySelector('[data-dbo-form]')?.addEventListener('submit', e => { e.preventDefault(); const q = e.target.querySelector('input').value.trim(); if (q) window.MojoOpenChat?.(`${q} (${name})`, true); });
      body.querySelectorAll('[data-dbo-alert]').forEach(input => input.addEventListener('change', () => { alerts[input.dataset.dboAlert] = input.checked; try { localStorage.setItem(key, JSON.stringify(alerts)); } catch {} sumRoutines(); }));
      return;
    }
    if(tab === 'performance') {
      body.innerHTML = `<section class="dbcd-view">${head('Performance',reportNote)}<div class="dbcd-metrics">${metric('Spend',money(spend))}${metric('Impressions',impressions ? whole(impressions) : '—')}${metric('Ad clicks',clicks ? whole(clicks) : '—')}${metric('CTR',ctr)}</div>${reached ? `<div class="dbcd-panel"><h3>From reach to response</h3><div class="dbcd-bars">${bar('Reached',reached,reached,'accounts')}${bar('Clicked',clicked,reached,'accounts')}${bar('Marked lifted',lifted,reached,'accounts')}</div></div>` : empty('Account results are not available yet','Connect campaign-level account reporting to see who responded.')}</section>`;
      return;
    }
    if(tab === 'influence') {
      const rate = reached && lifted ? Math.round(lifted/reached*100) : 0;
      body.innerHTML = `<section class="dbcd-view">${head('Influence','How reached accounts responded.')}<div class="dbcd-metrics dbcd-metrics-three">${metric('Accounts reached',reached ? whole(reached) : '—')}${metric('Accounts clicked',clicked ? whole(clicked) : '—')}${metric('Marked lifted',lifted ? whole(lifted) : '—',rate ? `${rate}% of reached accounts` : '')}</div>${reached ? `<div class="dbcd-panel"><h3>Account response</h3><div class="dbcd-bars">${bar('Reached',reached,reached,'accounts')}${bar('Clicked',clicked,reached,'accounts')}${bar('Marked lifted',lifted,reached,'accounts')}</div></div>` : empty('Account influence is not available yet','This campaign has no account-level response totals in the current report.')}<div class="dbcd-next"><div><strong>Did this create pipeline?</strong><p>Sales opportunities are not linked to this campaign yet.</p></div><a href="Connections.html">Review connections →</a></div></section>`;
      return;
    }
    if(tab === 'trends') {
      const options = [['impressions','Impressions',impressions],['spend','Spend',spend],['clicks','Clicks',clicks]];
      body.innerHTML = `<section class="dbcd-view">${head('Trends','See how delivery built over the campaign.')}<div class="dbcd-trend-panel"><div class="dbcd-trend-top"><div class="dbcd-segment" role="group" aria-label="Trend metric">${options.map(([id,label,total],index) => `<button type="button" data-dbcd-trend="${id}" aria-pressed="${index===0}" ${total ? '' : 'disabled'}>${label}</button>`).join('')}</div><strong data-dbcd-total></strong></div><div data-dbcd-chart></div><p class="dbcd-footnote">Illustrative weekly shape.</p></div></section>`;
      const update = id => {
        const choice = options.find(([key]) => key === id) || options[0];
        body.querySelectorAll('[data-dbcd-trend]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.dbcdTrend===choice[0])));
        body.querySelector('[data-dbcd-total]').textContent = choice[0]==='spend' ? money(choice[2]) : choice[2] ? whole(choice[2]) : '—';
        body.querySelector('[data-dbcd-chart]').innerHTML = choice[2] ? chart(choice[2],choice[1]) : empty('No trend available','This campaign has no delivery total to chart.');
      };
      body.querySelectorAll('[data-dbcd-trend]').forEach(button => button.addEventListener('click',() => update(button.dataset.dbcdTrend)));
      update(options.find(([, , total]) => total)?.[0] || 'impressions');
      return;
    }
    if(tab === 'publishers') {
      const publisherRows = impressions ? [['dailymail.com',0.065,0.079],['theguardian.com',0.046,0.061],['marca.com',0.029,0.042]].map(([domain,share,clickShare]) => {const views=Math.round(impressions*share), visits=Math.round(clicks*clickShare);return [domain,'Web',whole(views),whole(visits),views ? `${(visits/views*100).toFixed(3)}%` : '—'];}) : [];
      body.innerHTML = `<section class="dbcd-view">${head('Publishers','Where ads could appear.')}<div class="dbcd-panel dbcd-table-panel"><div class="dbcd-panel-head"><h3>Top placements</h3><span>Preview</span></div>${publisherRows.length ? table(['Publisher','Environment','Impressions','Clicks','CTR'],publisherRows,`${name} publisher preview`) : empty('Publisher detail is not available yet','Connect a placement report to compare sites for this campaign.')}</div>${publisherRows.length ? '<p class="dbcd-footnote">Sample placements.</p>' : ''}</section>`;
      return;
    }
    if(tab === 'creatives') {
      const list = window.MojoCampaignAds ? window.MojoCampaignAds(name, {spend, impressions, clicks}) : [];
      const pctf = v => `${(v * 100).toFixed(3)}%`;
      const cards = list.map((a, i) => `<figure class="dbcd-creative-tile dbcr-tile"><img src="${a.img}" alt="Illustrative Acme Co ad: ${escape(a.headline)}" ${i ? 'loading="lazy"' : ''}><figcaption><strong>${escape(a.headline)}</strong><span>${a.format} · v${i + 1}</span><span class="dbcr-ctr"><b>${pctf(a.ctr)}</b> CTR · ${a.vsAvg >= 1 ? '+' : '−'}${Math.abs(Math.round((a.vsAvg - 1) * 100))}% vs campaign</span><em class="dbcr-status ${window.MojoCampaignAds.statusClass(a.status)}">${escape(a.status)}</em><button type="button" class="dbcr-lib" data-creative-open="${a.headline.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}">Details →</button></figcaption></figure>`).join('');
      const swap = list.find(a => a.status === 'Swap test candidate');
      body.innerHTML = `<section class="dbcd-view">${head('Creatives','Each ad vs. the campaign average.')}
        ${swap ? `<div class="dbcr-note"><p><b>${escape(swap.headline)}</b> gets ${Math.round((1 - swap.vsAvg) * 100)}% fewer clicks than average. Test a replacement.</p><button type="button" class="mp-btn mp-btn-secondary" data-dbcr-swap>Test a replacement</button></div>` : ''}
        ${list.length ? `<div class="dbcd-creative-gallery" aria-label="Ads in this campaign">${cards}</div>` : ''}
        <div class="dbcd-panel dbcd-table-panel"><div class="dbcd-panel-head"><h3>Ad groups</h3><span>Campaign average CTR ${list.length ? pctf(list.avg) : '—'}</span></div>${list.length ? table(['Ad group','Spend','Impressions','Clicks','CTR','Status'], list.map(a => [a.id, money(a.spend), whole(a.impressions), whole(a.clicks), pctf(a.ctr), a.status]), `${name} ads`) : empty('Creative detail is not available yet','Connect ad group reporting to compare this campaign’s creatives.')}</div>
        ${list.length ? '<p class="dbcd-footnote">Sample creative.</p>' : ''}</section>`;
      body.querySelector('[data-dbcr-swap]')?.addEventListener('click', () => window.MojoOpenChat?.(`Draft a replacement for "${swap.headline}" in ${name}, tested against the same audience`, true));
    }
  }
  window.MojoDemandbaseDetail = {render};
})();

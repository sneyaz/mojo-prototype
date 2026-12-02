/* Plan › Audiences — campaign-centric (not a second Audiences app):
   1. Create a new audience (chat asks which channel first)
   2. Reuse an audience from a past campaign
   3. Edit a current or past campaign audience, including taking it to another channel */
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const CHANNELS = ['Demandbase Ads', 'LinkedIn Ads', 'Google Ads'];
  const LOGO = {'Demandbase Ads':'assets/demandbase.png','Google Ads':'assets/google-ads.svg','LinkedIn Ads':'assets/linkedin.png'};
  const logo = ch => `<img src="${LOGO[ch]}" alt="${esc(ch)}" title="${esc(ch)}">`;
  const num = v => Number(String(v).replace(/[^0-9]/g, '')) || 0;
  const fmt = n => Math.round(n).toLocaleString('en-US');

  /* Sample data. In the product these come from connected campaigns and account data. */
  const ROWS = {
    current: [
      {campaign:'2026-Q4-ENT-TAL-NA-ABX', ch:'Demandbase Ads', audience:'Enterprise target accounts · NA', count:'1,240', status:'Live', did:['$612K','pipeline','86% reached · 24% lifted'], drift:{n:37, what:'now in open opportunities', tone:'excl'}},
      {campaign:'2026-Q4-EMEA-TAL-ABX', ch:'Demandbase Ads', audience:'EMEA target accounts', count:'860', status:'Live', did:['$140K','pipeline','21% reached · 75% of those clicked'], drift:{n:12, what:'became customers', tone:'excl'}},
      {campaign:'2026-Q4-MFG-TAL-NA-ABX', ch:'Demandbase Ads', audience:'Manufacturing target accounts · NA', count:'640', status:'Live', did:['$210K','pipeline','78% reached · 29% lifted']},
      {campaign:'2026-Q4-Customer-TryIt-NA', ch:'Demandbase Ads', audience:'Customers trying new features', count:'612', status:'Live', did:['$96K','pipeline','100% reached · 31% lifted'], drift:{n:54, what:'went quiet in the last 30 days', tone:'quiet'}},
      {campaign:'Q4 Enterprise Pipeline', ch:'LinkedIn Ads', audience:'Enterprise finance and IT leaders', count:'412', status:'Live', did:['27','leads','1,718 clicks · 0.95% CTR'], drift:{n:9, what:'now in open opportunities', tone:'excl'}},
      {campaign:'Q4 Pipeline Search', ch:'Google Ads', audience:'Comparison and pricing searches', count:'', unit:'Keyword-based', status:'Live', did:['4,212','clicks','1.35% CTR']}
    ],
    previous: [
      {campaign:'Enterprise ABX', ch:'Demandbase Ads', audience:'Enterprise evaluation accounts', count:'980', status:'Ended Nov 15', did:['$410K','pipeline','81% reached · 22% lifted'], drift:{n:82, what:'now in open opportunities or customers', tone:'excl'}},
      {campaign:'EMEA evaluation', ch:'LinkedIn Ads', audience:'EMEA evaluation accounts', count:'312', status:'Ended Nov 8', did:['$170K','pipeline','About 10× return on spend'], drift:{n:21, what:'now in open opportunities', tone:'excl'}},
      {campaign:'Manufacturing buyers', ch:'LinkedIn Ads', audience:'Manufacturing evaluation accounts', count:'208', status:'Ended Oct 31', did:['$128K','pipeline','About 10× return on spend'], drift:{n:14, what:'went quiet since it ended', tone:'quiet'}}
    ]
  };
  const KEY = 'mojo-plan-audience-edits-v1';
  let edits = {}; try { edits = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
  const saveEdits = () => { try { localStorage.setItem(KEY, JSON.stringify(edits)); } catch {} };
  const copies = () => (edits.__copies || []);
  const rowOf = campaign => [...ROWS.current, ...ROWS.previous, ...copies()].find(r => r.campaign === campaign);
  const MATCH_MS = 20000; /* prototype: platforms take about a day; here matching finishes after 20 seconds */
  const matchState = r => Object.entries(r.matching || {}).map(([ch, t]) => ({ch, ready: Date.now() - t > MATCH_MS}));
  const toast = (html) => { document.querySelector('.mpa-toast')?.remove(); const t = document.createElement('div'); t.className = 'mpa-toast'; t.setAttribute('role', 'status'); t.innerHTML = html; document.body.append(t); setTimeout(() => t.classList.add('is-out'), 6000); setTimeout(() => t.remove(), 6600); };
  const view = r => { const v = {...r, ...(edits[r.campaign] || {})}; v.channels = edits[r.campaign]?.channels || r.channels || [r.ch]; matchState(v).forEach(m => { if (m.ready && !v.channels.includes(m.ch)) v.channels = [...v.channels, m.ch]; }); return v; };
  let when = 'current';
  const FOMO_KEY = 'mojo-plan-audiences-fomo-dismissed-v1';
  let fomoDismissed = false; /* Prototype: dismissal lasts until the page reloads, so demos always show it. */
  try { localStorage.removeItem(FOMO_KEY); } catch (e) {}
  const fomoHidden = () => fomoDismissed;
  /* Ended audiences go stale: intent and engagement fade in the weeks after a campaign stops. */
  const TODAY = new Date('2026-12-02T12:00:00');
  const daysSince = status => { const m = /Ended (\w+ \d+)/.exec(status || ''); if (!m) return null; const d = new Date(`${m[1]}, 2026 12:00`); return Math.round((TODAY - d) / 864e5); };
  const freshness = days => days == null ? null : days <= 20 ? {tone:'fresh', label:`Ended ${days} days ago · reuse within ~2 weeks`} : days <= 30 ? {tone:'soon', label:`Ended ${days} days ago · reuse soon`} : {tone:'stale', label:`Ended ${days} days ago · going stale`};

  /* How an account audience carries to each channel (match behaviour is real; the numbers are sample estimates). */
  const fit = (ch, accounts) => {
    if (!accounts) return {size:'Keyword-based', how:'Built from search terms, not an account list. Pick accounts first to take it to another channel.', ok:false};
    if (ch === 'Demandbase Ads') return {size:`${fmt(accounts)} accounts`, how:'Matched by account. Everyone on the list is eligible.', ok:true};
    if (ch === 'LinkedIn Ads') { const n = accounts * .78; return {size:`About ${fmt(n)} companies`, how:'LinkedIn matches company names, usually 70–85%. Needs at least 300.', ok:n >= 300}; }
    const n = accounts * 3; return {size:`About ${fmt(n)} contacts`, how:'Google reaches people at these accounts through Customer Match. Needs 1,000+ contacts and Customer Match access.', ok:n >= 1000};
  };

  function render(host) {
    if (!host) return;
    const money = r => /^\$/.test(r.did?.[0] || '') ? Number(r.did[0].replace(/[^0-9.]/g, '')) * (/M$/.test(r.did[0]) ? 1e6 : 1e3) : -1;
    const rows = [...copies().filter(c => c.when === when), ...ROWS[when].map(view).sort((a, b) => money(b) - money(a))].map(view), top = rows[0] && money(rows[0]) > 0 ? rows[0].campaign : '';
    host.innerHTML = `<div class="mpa-head mpa-head-row"><div><h1>Audiences</h1><p>Build a new one, or start from an audience a campaign already used.</p></div><button type="button" class="mpa-btn mpa-create" data-mpa-create>+ New audience</button></div>
      <section class="mpa-section" id="mpa-list" aria-labelledby="mpa-list-h">
        <div class="mpa-list-head"><div><h2 id="mpa-list-h" class="mpa-list-title">From your campaigns</h2><span class="mpa-sorted">Use one as is, or edit it and run it on another channel. Best results first.</span></div>
          <p class="mpa-from">From <span class="mpa-pick"><button type="button" class="mpa-pick-trigger" aria-haspopup="listbox" aria-expanded="false">${when === 'current' ? 'current campaigns' : 'ended campaigns'}</button><span class="mpa-pick-menu" role="listbox" aria-label="Show audiences from" hidden>${[['current','Current campaigns'],['previous','Ended campaigns']].map(([k, l]) => `<button type="button" role="option" data-mpa-when="${k}" aria-selected="${when === k}">${l}</button>`).join('')}</span></span></p></div>
        ${when === 'previous' && !fomoHidden() ? (() => { const ended = ROWS.previous.map(view), total = ended.reduce((t, r) => t + (/^\$/.test(r.did?.[0] || '') ? parseFloat(r.did[0].slice(1)) : 0), 0), best = ended.slice().sort((a, b) => parseFloat((b.did?.[0] || '$0').slice(1)) - parseFloat((a.did?.[0] || '$0').slice(1)))[0]; return `<div class="mpa-fomo" role="note"><div><strong>These audiences drove $${fmt(total)}K in pipeline, and they’re cooling off.</strong><span>Interest fades in the weeks after a campaign ends, and accounts move on. The best time to reuse them is now.</span></div><button type="button" class="mpa-btn" data-mpa-reuse="${esc(best.campaign)}">Reuse the top one</button><button type="button" class="mpa-fomo-x" data-mpa-fomo-x aria-label="Dismiss" data-tip="Dismiss">×</button></div>`; })() : ''}
        <div class="mpa-table-wrap"><table class="mpa-table mpa-table-v6"><thead><tr><th>Audience</th><th class="num">Accounts</th><th>Runs on</th><th>Result</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${rows.map(r => {
          const n = num(r.count);
          const camp = r.copyOf ? esc(r.copyOf) : when === 'current' ? `<a class="mpa-camp-link" href="Portfolio.html#campaign=${encodeURIComponent(r.campaign)}&tab=overview">${esc(r.campaign)}</a>` : `<button type="button" class="mpa-camp-link" data-mpa-ended="${esc(r.campaign)}" title="Ask Mojo how this campaign did">${esc(r.campaign)}</button>`;
          return `<tr${r.justSaved ? ' class="is-saved"' : ''}>
            <td><span class="mpa-aud">${esc(r.audience)}</span><small class="mpa-from-camp">From ${camp}${/^Live$/.test(r.status) || /^Ended/.test(r.status) ? '' : ` · ${esc(r.status)}`}</small>${(() => { const f = freshness(daysSince(r.status)); return f ? `<span class="mpa-fresh is-${f.tone}">${esc(f.label)}</span>` : ''; })()}${r.drift ? `<span class="mpa-drift is-${r.drift.tone}" tabindex="0" data-tip="${r.drift.tone === 'excl' ? 'Mojo leaves them out when you reuse or edit this audience.' : 'Still in the audience. You can leave them out in Edit.'}">${fmt(r.drift.n)} ${esc(r.drift.what)}</span>` : ''}</td>
            <td class="num">${n ? `<button type="button" class="mpa-count-link" data-mpa-accounts="${esc(r.campaign)}" aria-label="View ${esc(r.count)} accounts in ${esc(r.audience)}">${esc(r.count)}</button>` : `<small>${esc(r.unit || '')}</small>`}</td>
            <td><span class="mpa-chs">${r.channels.map(logo).join('')}${matchState(r).filter(m => !m.ready).map(m => `<span class="mpa-ch-pending" tabindex="0" role="img" aria-label="${esc(m.ch)}: matching, ready in about a day" data-tip="${esc(m.ch.replace(' Ads', ''))} is matching. Ready in about a day.">${logo(m.ch).replace(/ title="[^"]*"/, '')}</span>`).join('')}</span></td>
            <td>${r.did ? `<span class="mpa-did" title="${esc(r.did[2])}"><b>${esc(r.did[0])}</b> ${esc(r.did[1])}</span>` : '—'}</td>
            <td><div class="mpa-row-actions"><button type="button" class="mpa-btn mpa-use" data-mpa-reuse="${esc(r.campaign)}">Use in new campaign</button><button type="button" class="mpa-link" data-mpa-edit="${esc(r.campaign)}">Edit or add channel</button></div></td></tr>`;
        }).join('')}</tbody></table></div>
      </section>`;
  }

  /* 1. Create new: open chat, and Mojo's first question is the channel. */
  function askChannel() {
    window.MojoOpenChat?.('', false);
    const body = document.querySelector('.chatpane .chatbody'); if (!body) return;
    body.querySelector('.mpa-ask')?.remove();
    const b = document.createElement('section'); b.className = 'mso-chat-flow mpa-ask';
    b.innerHTML = `<div class="mso-chat-message"><p>Which channel is this audience for?</p><div class="mpa-ask-chips">${CHANNELS.map(ch => `<button type="button" data-mpa-ask-ch="${esc(ch)}">${logo(ch)}${esc(ch.replace(' Ads', ''))}</button>`).join('')}</div><p class="mpa-ask-note">Each one matches accounts differently, so I’ll build it to fit.</p></div>`;
    body.append(b); b.scrollIntoView({block:'end'});
  }

  /* 2. Reuse: a new campaign draft with this audience as Who, on its channel. */
  function reuse(campaign) {
    const r = view(rowOf(campaign)); if (!r) return;
    window.MojoOpenCampaignCreator?.({back:{label:'Audiences', href:'Strategy.html#audiences'}, id:'custom', type:'Reused audience', title:'New campaign', evidence:`Audience from ${r.campaign}: ${r.audience}${r.count ? ` (${r.count})` : ''}.${r.drift?.tone === 'excl' ? ` ${fmt(r.drift.n)} that ${r.drift.what.replace(/^now /, 'are now ')} are left out.` : ''} Fill in the rest, or ask Mojo.`, name:'', goal:'', audience:r.audience, creative:'', channels:[r.channels[r.channels.length - 1]], budget:'', duration:14, success:'', stop:''});
  }

  /* 3. Edit: side panel with the audience and the channel it runs on. */
  let drawer;
  function openEdit(campaign, addChannel = '') {
    const base = rowOf(campaign); if (!base) return;
    const r = view(base); let accounts = num(base.count) - (r.drift?.tone === 'excl' ? r.drift.n : 0);
    const adding = new Set(addChannel ? [addChannel] : []);
    drawer?.remove();
    drawer = document.createElement('div'); drawer.className = 'mpe-scrim';
    drawer.innerHTML = `<aside class="mpe" role="dialog" aria-modal="true" aria-labelledby="mpe-t">
      <header class="mpe-head"><div class="mpe-title"><h2 id="mpe-t" data-mpe-title>${esc(r.audience)}</h2><button type="button" class="mpe-rename" data-mpe-rename aria-label="Rename audience" title="Rename">✎</button><input class="mpe-name-input" data-mpe-name value="${esc(r.audience)}" aria-label="Audience name" hidden></div><button type="button" class="mpe-x" data-mpe-close aria-label="Close">×</button></header>
      <p class="mpe-from">From ${esc(r.campaign)}${r.did ? ` · ${esc(r.did[0])} ${esc(r.did[1])}` : ''}</p>
      <div class="mpe-body">
        <section class="mpe-sec"><h3>Who’s in it</h3>
          <p class="mpe-who"><b data-mpe-count></b> accounts <button type="button" class="mpa-link" data-mpe-view>View</button></p>
          ${r.drift ? `<p class="mpe-note">${r.drift.tone === 'excl' ? `${fmt(r.drift.n)} ${esc(r.drift.what)} are left out.` : `<label><input type="checkbox" data-mpe-drop> Leave out ${fmt(r.drift.n)} that ${esc(r.drift.what)}</label>`}</p>` : ''}
        </section>
        <section class="mpe-sec mpe-apply" data-mpe-apply hidden><h3>Apply this change to</h3>
          <label class="mpe-radio"><input type="radio" name="mpe-apply" value="campaign" checked><span><strong>${esc(r.campaign)}</strong><small>Updates who the live campaign targets. Logged in What Mojo changed, with Undo.</small></span></label>
          <label class="mpe-radio"><input type="radio" name="mpe-apply" value="copy"><span><strong>A new audience</strong><small>The campaign keeps running as is.</small></span></label>
        </section>
        <section class="mpe-sec"><h3>Where it can run</h3>
          <ul class="mpe-chlist" data-mpe-chlist></ul>
          <p class="mpe-note">Adding a channel creates the audience there. Nothing runs until you use it in a campaign.</p>
        </section>
      </div>
      <footer class="mpe-foot"><button type="button" class="mpe-btn" data-mpe-close>Cancel</button><button type="button" class="mpe-primary" data-mpe-save>Done</button></footer>
    </aside>`;
    document.body.append(drawer);
    const paint = () => {
      drawer.querySelector('[data-mpe-count]').textContent = fmt(accounts);
      drawer.querySelector('[data-mpe-chlist]').innerHTML = CHANNELS.map(ch => {
        const f = fit(ch, accounts), on = r.channels.includes(ch), add = adding.has(ch), pending = matchState(r).find(m => m.ch === ch && !m.ready);
        const state = on ? '<span class="mpe-on">✓ Running</span>' : pending ? '<span class="mpe-pending">Matching…</span>' : !f.ok ? '<span class="mpe-warn" title="' + esc(f.how) + '">Too small</span>' : `<button type="button" class="mpe-toggle" role="switch" aria-checked="${add}" data-mpe-add="${esc(ch)}" aria-label="Add ${esc(ch)}"><i></i></button>`;
        return `<li class="${add ? 'is-adding' : ''}">${logo(ch)}<span><strong>${esc(ch.replace(' Ads', ''))}</strong><small title="${esc(f.how)}">${esc(f.size)}</small></span>${state}</li>`;
      }).join('');
      const names = [...adding].map(c => c.replace(' Ads', ''));
      const dropped = !!drawer.querySelector('[data-mpe-drop]')?.checked, isLive = /Live/.test(r.status) && !r.copyOf;
      const apply = drawer.querySelector('[data-mpe-apply]'); apply.hidden = !(isLive && dropped);
      const mode = apply.hidden ? '' : drawer.querySelector('input[name="mpe-apply"]:checked').value;
      drawer.querySelector('[data-mpe-save]').textContent = mode === 'campaign' ? 'Update campaign' : mode === 'copy' ? 'Save new audience' : names.length ? `Add to ${names.join(' and ')}` : dropped ? 'Save' : 'Done';
    };
    paint();
    const close = () => { drawer.remove(); drawer = null; document.querySelector(`[data-mpa-edit="${CSS.escape(campaign)}"]`)?.focus(); };
    drawer.addEventListener('click', e => {
      if (e.target === drawer || e.target.closest('[data-mpe-close]')) { close(); return; }
      const ad = e.target.closest('[data-mpe-add]'); if (ad) { const c = ad.dataset.mpeAdd; adding.has(c) ? adding.delete(c) : adding.add(c); paint(); drawer.querySelector(`[data-mpe-add="${CSS.escape(c)}"]`)?.focus(); return; }
      const drop = e.target.closest('[data-mpe-drop]'); if (drop) { accounts = num(base.count) - (drop.checked ? r.drift.n : 0); paint(); return; }
      if (e.target.closest('input[name="mpe-apply"]')) { paint(); return; }
      if (e.target.closest('[data-mpe-rename]')) { const t = drawer.querySelector('[data-mpe-title]'), inp = drawer.querySelector('[data-mpe-name]'); t.hidden = true; e.target.closest('[data-mpe-rename]').hidden = true; inp.hidden = false; inp.focus(); inp.select(); return; }
      if (e.target.closest('[data-mpe-view]')) { window.MojoAudiencePanel?.open({name: drawer.querySelector('[data-mpe-name]').value, count: fmt(accounts)}); return; }
      if (e.target.closest('[data-mpe-use]')) { const name = drawer.querySelector('[data-mpe-name]').value; close(); window.MojoOpenCampaignCreator?.({back:{label:'Audiences', href:'Strategy.html#audiences'}, id:'custom', type:'Edited audience', title:'New campaign', evidence:`Audience from ${r.campaign}: ${name}.`, name:'', goal:'', audience:name, creative:'', channels:[...r.channels, ...adding], budget:'', duration:14, success:'', stop:''}); return; }
      if (e.target.closest('[data-mpe-save]')) {
        const name = drawer.querySelector('[data-mpe-name]').value.trim() || r.audience;
        const dropped = !!drawer.querySelector('[data-mpe-drop]')?.checked, apply = drawer.querySelector('[data-mpe-apply]');
        const mode = apply.hidden ? '' : drawer.querySelector('input[name="mpe-apply"]:checked').value;
        const added = CHANNELS.filter(c => adding.has(c) && !r.channels.includes(c)), now = Date.now();
        const matching = Object.fromEntries(added.map(c => [c, now]));
        const msgs = [];
        Object.values(edits).forEach(x => { if (x && typeof x === 'object' && !Array.isArray(x)) delete x.justSaved; });
        (edits.__copies || []).forEach(x => delete x.justSaved);
        if (mode === 'copy') {
          const id = `copy-${now}`;
          edits.__copies = [{campaign:id, copyOf:r.campaign, when, audience: name === r.audience ? `${r.audience} · without quiet accounts` : name, count: fmt(accounts), status:'New · not in a campaign yet', ch:r.channels[0], channels:[...r.channels], matching, justSaved:true}, ...copies()];
          msgs.push('Saved as a new audience. The campaign keeps running as is.');
        } else {
          const e0 = edits[campaign] || {};
          edits[campaign] = {...e0, audience: name, channels: [...r.channels], matching: {...(e0.matching || {}), ...matching}, justSaved: true};
          if (dropped) {
            edits[campaign].count = fmt(accounts); edits[campaign].drift = null;
            if (mode === 'campaign') {
              try { const k = 'mojo-campaign-change-requests-v1', list = JSON.parse(localStorage.getItem(k) || '[]'); list.unshift({campaign, id:`a${now}`, date:'Today', week:'This week', type:'Audience', title:`Left out ${fmt(r.drift.n)} accounts that ${r.drift.what}`, from:`${base.count} accounts`, to:`${fmt(accounts)} accounts`, why:'They stopped engaging, so spend moves to accounts that still respond.', undo:true}); localStorage.setItem(k, JSON.stringify(list.slice(0, 20))); } catch {}
              msgs.push(`Updated ${esc(campaign)}. <a href="Portfolio.html#campaign=${encodeURIComponent(campaign)}&tab=overview">See it in What Mojo changed →</a>`);
            }
          }
        }
        if (added.length) {
          const target = mode === 'copy' ? edits.__copies[0] : view(rowOf(campaign));
          makeDrafts(target, added, accounts);
          msgs.push(`Matching on ${added.map(c => c.replace(' Ads', '')).join(' and ')} (about a day). ${added.length > 1 ? 'Drafts are' : 'A draft is'} waiting in <a href="CampaignLifecycle.html?view=build">Build › Draft</a>.`);
        }
        saveEdits();
        close(); render(document.querySelector('#mcp-audiences'));
        if (msgs.length) toast(msgs.join(' '));
        if (added.length) tick();
      }
    });
    drawer.addEventListener('keydown', e => { if (e.key === 'Escape') close(); if (e.key === 'Enter' && e.target.matches('[data-mpe-name]')) { const t = drawer.querySelector('[data-mpe-title]'); t.textContent = e.target.value || base.audience; t.hidden = false; e.target.hidden = true; drawer.querySelector('[data-mpe-rename]').hidden = false; } });
    (drawer.querySelector('[data-mpe-add]') || drawer.querySelector('[data-mpe-save]')).focus();
  }

  document.addEventListener('click', e => {
    const chip = e.target.closest('[data-mpa-ask-ch]');
    if (chip) {
      chip.closest('.mpa-ask')?.querySelectorAll('[data-mpa-ask-ch]').forEach(b => b.classList.toggle('is-picked', b === chip));
      const q = [...document.querySelectorAll('.chatpane textarea, .mc-trust-chat textarea')].find(el => el.offsetParent);
      if (q) { q.value = `Build a ${chip.dataset.mpaAskCh} audience. I want to reach `; q.dispatchEvent(new Event('input', {bubbles:true})); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
      return;
    }
    const host = e.target.closest('#mcp-audiences'); if (!host) return;
    if (e.target.closest('[data-mpa-create]')) { askChannel(); return; }
    const jump = e.target.closest('[data-mpa-jump]');
    if (jump) { when = jump.dataset.mpaJump; render(host); const s = host.querySelector('#mpa-list'); s.scrollIntoView({behavior:'smooth', block:'start'}); s.classList.add('mpa-flash'); setTimeout(() => s.classList.remove('mpa-flash'), 1400); return; }
    const ended = e.target.closest('[data-mpa-ended]'); if (ended) { window.MojoOpenChat?.(`How did ${ended.dataset.mpaEnded} perform, and who did it reach?`, true); return; }
    const pt = e.target.closest('.mpa-pick-trigger'); if (pt) { const m = pt.nextElementSibling; m.hidden = !m.hidden; pt.setAttribute('aria-expanded', String(!m.hidden)); if (!m.hidden) m.querySelector('[aria-selected="true"]')?.focus(); return; }
    const w = e.target.closest('[data-mpa-when]'); if (w) { when = w.dataset.mpaWhen; render(host); host.querySelector('.mpa-pick-trigger')?.focus(); return; }
    const path = e.target.closest('[data-mpa-path]');
    if (path) { const t = host.querySelector('.mpa-table'); t.classList.remove('mpa-show-reuse', 'mpa-show-channel'); void t.offsetWidth; t.classList.add(`mpa-show-${path.dataset.mpaPath}`); host.querySelector('#mpa-list').scrollIntoView({behavior:'smooth', block:'start'}); setTimeout(() => t.classList.remove(`mpa-show-${path.dataset.mpaPath}`), 2200); return; }
    const ac2 = e.target.closest('[data-mpa-accounts]'); if (ac2) { const r = view(rowOf(ac2.dataset.mpaAccounts)); window.MojoAudiencePanel?.open({name: r.audience, count: r.count, note: `From ${r.copyOf || r.campaign}`, excl: r.drift?.tone === 'excl' ? `${fmt(r.drift.n)} ${r.drift.what} are left out when you reuse it. Customers, competitors and do-not-contact accounts are always left out.` : undefined}); return; }
    const ed = e.target.closest('[data-mpa-edit]'); if (ed) { openEdit(ed.dataset.mpaEdit); return; }
    const ac = e.target.closest('[data-mpa-addch]'); if (ac) { openEdit(ac.dataset.mpaAddch, ac.dataset.ch); return; }
    const fx = e.target.closest('[data-mpa-fomo-x]'); if (fx) { fomoDismissed = true; const b = fx.closest('.mpa-fomo'); b.classList.add('is-leaving'); setTimeout(() => b.remove(), 180); return; }
    const ru = e.target.closest('[data-mpa-reuse]'); if (ru) { reuse(ru.dataset.mpaReuse); }
  });
  document.addEventListener('pointerdown', e => { document.querySelectorAll('.mpa-pick-menu:not([hidden])').forEach(m => { if (!m.parentElement.contains(e.target)) { m.hidden = true; m.previousElementSibling.setAttribute('aria-expanded', 'false'); } }); });
  document.addEventListener('keydown', e => { const m = e.target.closest?.('.mpa-pick'); if (!m) return; const menu = m.querySelector('.mpa-pick-menu'); if (e.key === 'Escape' && !menu.hidden) { menu.hidden = true; m.querySelector('.mpa-pick-trigger').focus(); } if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !menu.hidden) { e.preventDefault(); const opts = [...menu.children], i = opts.indexOf(document.activeElement); opts[(i + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length].focus(); } });
  /* Adding a channel leaves a campaign draft in Build, so the work has a home until it's used. */
  const DRAFT_KEY = 'mojo-created-campaign-drafts-v1';
  function makeDrafts(r, chans, accounts) {
    let drafts = []; try { drafts = JSON.parse(localStorage.getItem(DRAFT_KEY) || '[]'); } catch {}
    if (!Array.isArray(drafts)) drafts = [];
    chans.forEach(ch => {
      const size = fit(ch, accounts).size, short = ch.replace(' Ads', ''), id = `aud-${r.campaign}-${short}`.replace(/[^a-z0-9-]+/gi, '-');
      const target = `${r.audience} (${size.replace(/^About /, '~')})`;
      const item = {id, source:'audiences', name:`${r.audience} · ${short}`, goal:'', audience:target, creative:'', channels:[ch], channelPlans:{[ch]:{target, message:'', budget:0, stop:''}}, budget:0, start:'', duration:0, success:'', stop:'', fromAudience:r.campaign, savedAt:new Date().toISOString()};
      drafts = [item, ...drafts.filter(d => d.id !== id)];
    });
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts.slice(0, 20))); } catch {}
  }
  const readyChannels = () => [...ROWS.current, ...ROWS.previous, ...copies()].flatMap(base => { const r = view(base); return matchState(r).filter(m => m.ready).map(m => ({campaign: r.copyOf || r.campaign, audience: r.audience, ch: m.ch, size: fit(m.ch, num(r.count) - (r.drift?.tone === 'excl' ? r.drift.n : 0)).size, draftId: `aud-${r.campaign}-${m.ch.replace(' Ads', '')}`.replace(/[^a-z0-9-]+/gi, '-')})); });
  let ticking = 0;
  function tick() { clearInterval(ticking); ticking = setInterval(() => { const host = document.querySelector('#mcp-audiences'); if (!host || host.hidden) return; const pending = [...ROWS.current, ...ROWS.previous, ...copies()].map(view).some(r => matchState(r).some(m => !m.ready)); render(host); if (!pending) clearInterval(ticking); }, 4000); }
  if ([...ROWS.current, ...ROWS.previous].some(r => Object.keys(edits[r.campaign]?.matching || {}).length) || copies().some(c => Object.keys(c.matching || {}).length)) tick();
  window.MojoPlanAudiences = {render, readyChannels, ranked: () => [...ROWS.current, ...ROWS.previous].map(view).filter(r => num(r.count)).sort((a, b) => (/^\$/.test(b.did?.[0]) ? parseFloat(b.did[0].slice(1)) : 0) - (/^\$/.test(a.did?.[0]) ? parseFloat(a.did[0].slice(1)) : 0))};
})();

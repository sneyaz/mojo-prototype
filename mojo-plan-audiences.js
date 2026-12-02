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
  const rowOf = campaign => [...ROWS.current, ...ROWS.previous].find(r => r.campaign === campaign);
  const view = r => ({...r, ...(edits[r.campaign] || {}), channels: edits[r.campaign]?.channels || [r.ch]});
  let when = 'current';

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
    const rows = ROWS[when].map(view).sort((a, b) => money(b) - money(a)), top = rows[0] && money(rows[0]) > 0 ? rows[0].campaign : '';
    host.innerHTML = `<div class="mpa-head mpa-head-row"><div><h1>Audiences</h1><p>Three ways to get the audience for your next campaign.</p></div></div>
      <div class="mpa-paths" role="list">
        <button type="button" role="listitem" class="mpa-path" data-mpa-create><span class="mpa-path-n">1</span><span><strong>Start a new one</strong><small>Mojo asks which channel, then builds it in chat</small></span><span class="mpa-path-go" aria-hidden="true">+ New audience</span></button>
        <button type="button" role="listitem" class="mpa-path" data-mpa-path="reuse"><span class="mpa-path-n">2</span><span><strong>Reuse one that worked</strong><small>Best results are at the top</small></span><span class="mpa-path-go is-chip" aria-hidden="true">Use in campaign</span></button>
        <button type="button" role="listitem" class="mpa-path" data-mpa-path="channel"><span class="mpa-path-n">3</span><span><strong>Edit it or add a channel</strong><small>Take a Demandbase audience to LinkedIn or Google</small></span><span class="mpa-path-go is-add" aria-hidden="true">+ Add</span></button>
      </div>
      <section class="mpa-section" id="mpa-list" aria-labelledby="mpa-list-h">
        <div class="mpa-list-head"><h2 id="mpa-list-h" class="sr-only">Campaign audiences</h2><span class="mpa-sorted">Best results first</span>
          <p class="mpa-from">From <span class="mpa-pick"><button type="button" class="mpa-pick-trigger" aria-haspopup="listbox" aria-expanded="false">${when === 'current' ? 'current campaigns' : 'previous campaigns'}</button><span class="mpa-pick-menu" role="listbox" aria-label="Show audiences from" hidden>${[['current','Current campaigns'],['previous','Previous campaigns']].map(([k, l]) => `<button type="button" role="option" data-mpa-when="${k}" aria-selected="${when === k}">${l}</button>`).join('')}</span></span></p></div>
        <div class="mpa-table-wrap"><table class="mpa-table"><thead><tr><th>Campaign</th><th>Audience</th>${CHANNELS.map(ch => `<th class="mpa-chcol">${logo(ch)}<span>${esc(ch.replace(' Ads', ''))}</span></th>`).join('')}<th>How it did</th><th></th></tr></thead><tbody>${rows.map(r => {
          const n = num(r.count);
          return `<tr${edits[r.campaign]?.justSaved ? ' class="is-saved"' : ''}><td><span class="mpa-camp"><span>${when === 'current' ? `<a class="mpa-camp-link" href="Portfolio.html#campaign=${encodeURIComponent(r.campaign)}&tab=overview">${esc(r.campaign)}</a>` : `<button type="button" class="mpa-camp-link" data-mpa-ended="${esc(r.campaign)}" title="Ask Mojo how this campaign did">${esc(r.campaign)}</button>`}<small class="${/Live/.test(r.status) ? 'is-live' : ''}">${esc(r.status)}</small></span></span></td>
            <td><span class="mpa-aud">${esc(r.audience)}</span><small class="mpa-aud-size">${n ? `${esc(r.count)} accounts` : esc(r.unit || '')}</small>${r.drift ? `<span class="mpa-drift is-${r.drift.tone}" tabindex="0" data-tip="${r.drift.tone === 'excl' ? 'Mojo leaves them out when you reuse or edit this audience.' : 'Still in the audience. Consider leaving them out or changing the message.'}">${fmt(r.drift.n)} ${esc(r.drift.what)}</span>` : ''}</td>
            ${CHANNELS.map(ch => {
              if (r.channels.includes(ch)) return `<td class="mpa-chcell"><span class="mpa-on" title="Running on ${esc(ch)}" aria-label="Running on ${esc(ch)}">✓</span></td>`;
              if (!n) return `<td class="mpa-chcell"><span class="mpa-na" title="Keyword-based. Pick accounts first.">—</span></td>`;
              const f = fit(ch, n - (r.drift?.tone === 'excl' ? r.drift.n : 0));
              return `<td class="mpa-chcell"><button type="button" class="mpa-add" data-mpa-addch="${esc(r.campaign)}" data-ch="${esc(ch)}" data-tip="${esc(f.size)}${f.ok ? '' : ' · too small to run'}" aria-label="Add ${esc(r.audience)} to ${esc(ch)}: ${esc(f.size)}">+ Add</button></td>`;
            }).join('')}
            <td>${r.did ? `<span class="mpa-did"><span><b>${esc(r.did[0])}</b> ${esc(r.did[1])}${r.campaign === top ? ' <em class="mpa-top">Top performer</em>' : ''}</span><small>${esc(r.did[2])}</small></span>` : '—'}</td>
            <td><div class="mpa-row-actions"><button type="button" class="mpa-btn mpa-use" data-mpa-reuse="${esc(r.campaign)}">Use in campaign</button><button type="button" class="mpa-link is-quiet" data-mpa-edit="${esc(r.campaign)}">Edit</button></div></td></tr>`;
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
    window.MojoOpenCampaignCreator?.({id:'custom', type:'Reused audience', title:'New campaign', evidence:`Audience from ${r.campaign}: ${r.audience}${r.count ? ` (${r.count})` : ''}.${r.drift?.tone === 'excl' ? ` ${fmt(r.drift.n)} that ${r.drift.what.replace(/^now /, 'are now ')} are left out.` : ''} Fill in the rest, or ask Mojo.`, name:'', goal:'', audience:r.audience, creative:'', channels:[r.channels[r.channels.length - 1]], budget:'', duration:14, success:'', stop:''});
  }

  /* 3. Edit: side panel with the audience and the channel it runs on. */
  let drawer;
  function openEdit(campaign, addChannel = '') {
    const base = rowOf(campaign); if (!base) return;
    const r = view(base); let accounts = num(base.count) - (r.drift?.tone === 'excl' ? r.drift.n : 0);
    let pick = addChannel || r.channels[r.channels.length - 1];
    drawer?.remove();
    drawer = document.createElement('div'); drawer.className = 'mpe-scrim';
    drawer.innerHTML = `<aside class="mpe" role="dialog" aria-modal="true" aria-labelledby="mpe-t">
      <header class="mpe-head"><span>Edit audience</span><button type="button" class="mpe-x" data-mpe-close aria-label="Close">×</button></header>
      <div class="mpe-body">
        <label class="mpe-field"><span>Name</span><input id="mpe-t" data-mpe-name value="${esc(r.audience)}"></label>
        <p class="mpe-from">From ${esc(r.campaign)} · ${esc(r.status)}${r.did ? ` · ${esc(r.did[0])} ${esc(r.did[1])}` : ''}</p>
        ${r.drift ? `<p class="mpe-drift is-${r.drift.tone}">${fmt(r.drift.n)} ${esc(r.drift.what)}. ${r.drift.tone === 'excl' ? 'Mojo leaves them out.' : 'They’re still in. Leave them out?'}${r.drift.tone === 'quiet' ? ` <label><input type="checkbox" data-mpe-drop> Leave out</label>` : ''}</p>` : ''}
        <div class="mpe-field"><span>Run it on</span><div class="mrm-switch mpe-chs" role="group" aria-label="Channel">${CHANNELS.map(ch => `<button type="button" data-mpe-ch="${esc(ch)}" aria-pressed="${ch === pick}">${logo(ch)}${esc(ch.replace(' Ads', ''))}</button>`).join('')}</div></div>
        <div class="mpe-fit" data-mpe-fit></div>
        <button type="button" class="mpa-link" data-mpe-view>View accounts</button>
      </div>
      <footer class="mpe-foot"><button type="button" class="mpa-link" data-mpe-use>Use in new campaign</button><span></span><button type="button" class="mpe-btn" data-mpe-close>Cancel</button><button type="button" class="mpe-primary" data-mpe-save>Save</button></footer>
    </aside>`;
    document.body.append(drawer);
    const paint = () => {
      const f = fit(pick, accounts), moving = !r.channels.includes(pick);
      drawer.querySelector('[data-mpe-fit]').innerHTML = `<div class="mpe-fit-top">${logo(pick)}<strong>${esc(f.size)}</strong>${f.ok ? '' : '<span class="mpe-warn">Too small to run</span>'}</div><p>${esc(f.how)}</p>${moving ? `<p class="mpe-move">Saving adds ${esc(pick.replace(' Ads', ''))} to this audience. ${esc(r.channels.map(c => c.replace(' Ads', '')).join(' and '))} keeps running as is.</p>` : ''}`;
      drawer.querySelectorAll('[data-mpe-ch]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mpeCh === pick)));
      drawer.querySelector('[data-mpe-save]').textContent = moving ? `Save for ${pick.replace(' Ads', '')}` : 'Save';
      drawer.querySelector('[data-mpe-save]').disabled = !f.ok && moving;
    };
    paint();
    const close = () => { drawer.remove(); drawer = null; document.querySelector(`[data-mpa-edit="${CSS.escape(campaign)}"]`)?.focus(); };
    drawer.addEventListener('click', e => {
      if (e.target === drawer || e.target.closest('[data-mpe-close]')) { close(); return; }
      const ch = e.target.closest('[data-mpe-ch]'); if (ch) { pick = ch.dataset.mpeCh; paint(); return; }
      const drop = e.target.closest('[data-mpe-drop]'); if (drop) { accounts = num(base.count) - (drop.checked ? r.drift.n : 0); paint(); return; }
      if (e.target.closest('[data-mpe-view]')) { window.MojoAudiencePanel?.open({name: drawer.querySelector('[data-mpe-name]').value, count: base.count}); return; }
      if (e.target.closest('[data-mpe-use]')) { const name = drawer.querySelector('[data-mpe-name]').value; close(); window.MojoOpenCampaignCreator?.({id:'custom', type:'Edited audience', title:'New campaign', evidence:`Audience from ${r.campaign}: ${name}.`, name:'', goal:'', audience:name, creative:'', channels:[pick], budget:'', duration:14, success:'', stop:''}); return; }
      if (e.target.closest('[data-mpe-save]')) {
        const name = drawer.querySelector('[data-mpe-name]').value.trim() || base.audience;
        const channels = r.channels.includes(pick) ? r.channels : [...r.channels, pick];
        Object.values(edits).forEach(x => delete x.justSaved);
        edits[campaign] = {audience: name, channels, justSaved: true}; saveEdits();
        close(); render(document.querySelector('#mcp-audiences'));
      }
    });
    drawer.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    (addChannel ? drawer.querySelector(`[data-mpe-ch="${CSS.escape(pick)}"]`) : drawer.querySelector('[data-mpe-name]')).focus();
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
    const ed = e.target.closest('[data-mpa-edit]'); if (ed) { openEdit(ed.dataset.mpaEdit); return; }
    const ac = e.target.closest('[data-mpa-addch]'); if (ac) { openEdit(ac.dataset.mpaAddch, ac.dataset.ch); return; }
    const ru = e.target.closest('[data-mpa-reuse]'); if (ru) { reuse(ru.dataset.mpaReuse); }
  });
  document.addEventListener('pointerdown', e => { document.querySelectorAll('.mpa-pick-menu:not([hidden])').forEach(m => { if (!m.parentElement.contains(e.target)) { m.hidden = true; m.previousElementSibling.setAttribute('aria-expanded', 'false'); } }); });
  document.addEventListener('keydown', e => { const m = e.target.closest?.('.mpa-pick'); if (!m) return; const menu = m.querySelector('.mpa-pick-menu'); if (e.key === 'Escape' && !menu.hidden) { menu.hidden = true; m.querySelector('.mpa-pick-trigger').focus(); } if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !menu.hidden) { e.preventDefault(); const opts = [...menu.children], i = opts.indexOf(document.activeElement); opts[(i + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length].focus(); } });
  window.MojoPlanAudiences = {render};
})();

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
    host.innerHTML = `<div class="mpa-head mpa-head-row"><div><h1>Audiences</h1><p>Start a new audience, reuse one that worked, or edit one.</p></div></div>
      <div class="mpa-paths mpa-options" role="list">
        <button type="button" role="listitem" class="mpa-path" data-mpa-create><span class="mpa-path-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></span><span><strong>New audience</strong><small>Mojo asks which channel, then builds it in chat</small></span></button>
        <button type="button" role="listitem" class="mpa-path" data-mpa-path="reuse"><span class="mpa-path-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg></span><span><strong>Reuse one that worked</strong><small>Pick from the list below, best results first</small></span></button>
        <button type="button" role="listitem" class="mpa-path" data-mpa-path="channel"><span class="mpa-path-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z"/></svg></span><span><strong>Edit or add a channel</strong><small>Change who’s in it, or run it somewhere new</small></span></button>
      </div>
      <section class="mpa-section" id="mpa-list" aria-labelledby="mpa-list-h">
        <div class="mpa-list-head"><h2 id="mpa-list-h" class="sr-only">Campaign audiences</h2><span class="mpa-sorted">Best results first</span>
          <p class="mpa-from">From <span class="mpa-pick"><button type="button" class="mpa-pick-trigger" aria-haspopup="listbox" aria-expanded="false">${when === 'current' ? 'current campaigns' : 'previous campaigns'}</button><span class="mpa-pick-menu" role="listbox" aria-label="Show audiences from" hidden>${[['current','Current campaigns'],['previous','Previous campaigns']].map(([k, l]) => `<button type="button" role="option" data-mpa-when="${k}" aria-selected="${when === k}">${l}</button>`).join('')}</span></span></p></div>
        <div class="mpa-table-wrap"><table class="mpa-table mpa-table-v6"><thead><tr><th>Audience</th><th class="num">Accounts</th><th>Runs on</th><th>Result</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${rows.map(r => {
          const n = num(r.count);
          const camp = when === 'current' ? `<a class="mpa-camp-link" href="Portfolio.html#campaign=${encodeURIComponent(r.campaign)}&tab=overview">${esc(r.campaign)}</a>` : `<button type="button" class="mpa-camp-link" data-mpa-ended="${esc(r.campaign)}" title="Ask Mojo how this campaign did">${esc(r.campaign)}</button>`;
          return `<tr${edits[r.campaign]?.justSaved ? ' class="is-saved"' : ''}>
            <td><span class="mpa-aud">${esc(r.audience)}</span><small class="mpa-from-camp">From ${camp} · ${esc(r.status)}</small>${r.drift ? `<span class="mpa-drift is-${r.drift.tone}" tabindex="0" data-tip="${r.drift.tone === 'excl' ? 'Mojo leaves them out when you reuse or edit this audience.' : 'Still in the audience. You can leave them out in Edit.'}">${fmt(r.drift.n)} ${esc(r.drift.what)}</span>` : ''}</td>
            <td class="num">${n ? esc(r.count) : `<small>${esc(r.unit || '')}</small>`}</td>
            <td><span class="mpa-chs">${r.channels.map(logo).join('')}</span></td>
            <td>${r.did ? `<span class="mpa-did" title="${esc(r.did[2])}"><b>${esc(r.did[0])}</b> ${esc(r.did[1])}</span>` : '—'}</td>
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
    const adding = new Set(addChannel ? [addChannel] : []);
    drawer?.remove();
    drawer = document.createElement('div'); drawer.className = 'mpe-scrim';
    drawer.innerHTML = `<aside class="mpe" role="dialog" aria-modal="true" aria-labelledby="mpe-t">
      <header class="mpe-head"><span>Edit audience</span><button type="button" class="mpe-x" data-mpe-close aria-label="Close">×</button></header>
      <div class="mpe-body">
        <label class="mpe-field"><span>Name</span><input id="mpe-t" data-mpe-name value="${esc(r.audience)}"></label>
        <p class="mpe-from">From ${esc(r.campaign)} · ${esc(r.status)}${r.did ? ` · ${esc(r.did[0])} ${esc(r.did[1])}` : ''}</p>
        ${r.drift ? `<p class="mpe-drift is-${r.drift.tone}">${fmt(r.drift.n)} ${esc(r.drift.what)}. ${r.drift.tone === 'excl' ? 'Mojo leaves them out.' : 'They’re still in. Leave them out?'}${r.drift.tone === 'quiet' ? ` <label><input type="checkbox" data-mpe-drop> Leave out</label>` : ''}</p>` : ''}
        <div class="mpe-field"><span>Channels</span><ul class="mpe-chlist" data-mpe-chlist></ul></div>

        <button type="button" class="mpa-link" data-mpe-view>View accounts</button>
      </div>
      <footer class="mpe-foot"><button type="button" class="mpa-link" data-mpe-use>Use in new campaign</button><span></span><button type="button" class="mpe-btn" data-mpe-close>Cancel</button><button type="button" class="mpe-primary" data-mpe-save>Save</button></footer>
    </aside>`;
    document.body.append(drawer);
    const paint = () => {
      drawer.querySelector('[data-mpe-chlist]').innerHTML = CHANNELS.map(ch => {
        const f = fit(ch, accounts), on = r.channels.includes(ch), add = adding.has(ch);
        const state = on ? '<span class="mpe-on">Running</span>' : !f.ok ? '<span class="mpe-warn">Too small</span>' : `<button type="button" class="${add ? 'mpe-primary' : 'mpe-btn'} mpe-add" data-mpe-add="${esc(ch)}" aria-pressed="${add}">${add ? 'Adding ✓' : 'Add'}</button>`;
        return `<li class="${add ? 'is-adding' : ''}">${logo(ch)}<span><strong>${esc(ch)}</strong><small>${esc(f.size)} · ${esc(f.how)}</small></span>${state}</li>`;
      }).join('');
      const names = [...adding].map(c => c.replace(' Ads', ''));
      drawer.querySelector('[data-mpe-save]').textContent = names.length ? `Save · add ${names.join(' and ')}` : 'Save';
    };
    paint();
    const close = () => { drawer.remove(); drawer = null; document.querySelector(`[data-mpa-edit="${CSS.escape(campaign)}"]`)?.focus(); };
    drawer.addEventListener('click', e => {
      if (e.target === drawer || e.target.closest('[data-mpe-close]')) { close(); return; }
      const ad = e.target.closest('[data-mpe-add]'); if (ad) { const c = ad.dataset.mpeAdd; adding.has(c) ? adding.delete(c) : adding.add(c); paint(); drawer.querySelector(`[data-mpe-add="${CSS.escape(c)}"]`)?.focus(); return; }
      const drop = e.target.closest('[data-mpe-drop]'); if (drop) { accounts = num(base.count) - (drop.checked ? r.drift.n : 0); paint(); return; }
      if (e.target.closest('[data-mpe-view]')) { window.MojoAudiencePanel?.open({name: drawer.querySelector('[data-mpe-name]').value, count: base.count}); return; }
      if (e.target.closest('[data-mpe-use]')) { const name = drawer.querySelector('[data-mpe-name]').value; close(); window.MojoOpenCampaignCreator?.({id:'custom', type:'Edited audience', title:'New campaign', evidence:`Audience from ${r.campaign}: ${name}.`, name:'', goal:'', audience:name, creative:'', channels:[...r.channels, ...adding], budget:'', duration:14, success:'', stop:''}); return; }
      if (e.target.closest('[data-mpe-save]')) {
        const name = drawer.querySelector('[data-mpe-name]').value.trim() || base.audience;
        const channels = [...r.channels, ...CHANNELS.filter(c => adding.has(c) && !r.channels.includes(c))];
        Object.values(edits).forEach(x => delete x.justSaved);
        edits[campaign] = {audience: name, channels, justSaved: true}; saveEdits();
        close(); render(document.querySelector('#mcp-audiences'));
      }
    });
    drawer.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    drawer.querySelector('[data-mpe-name]').focus();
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

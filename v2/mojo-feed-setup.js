/* Feed › Getting started: pulls one-time setup cards (initiatives, ICP, company rules)
   out of the campaign task stream into their own section above it, with progress. */
(() => {
  if (location.pathname.split('/').pop() !== 'HomeSystem.html') return;
  const COLLAPSE_KEY = 'mojo-feed-setup-collapsed-v1';
  const SETUP = '.mojo-initiative-check, .seq-teach-feed-card, .mfd-terms-card';
  /* Team terms: what this company calls the things Mojo plans around. */
  const TERMS_KEY = 'mojo-team-terms-v1';
  const TERMS = [
    {id: 'initiative', mojo: 'Initiatives', hint: 'Goals your plans roll up to', options: ['Initiatives', 'Strategic pillars', 'Programs', 'OKRs', 'Priorities']},
    {id: 'motion', mojo: 'Motions', hint: 'e.g. land, expand, retain', options: ['Motions', 'GTM motions', 'Plays', 'Strategies']},
    {id: 'group', mojo: 'Buying groups', hint: 'People who decide on a purchase', options: ['Buying groups', 'Buying committees', 'Decision-making units (DMUs)', 'Account teams']}
  ];
  const readTerms = () => { try { return JSON.parse(localStorage.getItem(TERMS_KEY) || 'null'); } catch (e) { return null; } };
  const escHtml = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const termsMarkup = () => {
    const saved = readTerms();
    if (saved) {
      const summary = TERMS.map(t => `${escHtml(t.mojo)} → <b>${escHtml(saved[t.id] || t.mojo)}</b>`).join(' · ');
      return `<div class="mfd-terms-receipt mfd-quick-receipt" role="status"><span class="mfd-quick-check" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M5 12l5 5L20 7"></path></svg></span><div><strong>Saved to Best Practices</strong><p>${summary}</p><div class="mfd-terms-links"><button type="button" data-mfd-setup-discuss="Help me change our GTM terminology. ">Edit in chat</button><button type="button" data-mfd-terms-undo>Undo</button></div></div></div>`;
    }
    return `<form class="mfd-terms-form" data-mfd-terms-form>${TERMS.map(t => `<div class="mfd-terms-row"><div><strong>${escHtml(t.mojo)}</strong><small>${escHtml(t.hint)}</small></div><label><span class="mfd-terms-label">Your label</span><select name="${t.id}">${t.options.map(o => `<option>${escHtml(o)}</option>`).join('')}<option value="__other">Custom label…</option></select><input name="${t.id}-other" placeholder="Enter your label" hidden></label></div>`).join('')}<div class="mfd-terms-actions"><button type="submit" class="mfd-terms-save">Save terminology →</button></div></form>`;
  };
  const termsCard = () => {
    const card = document.createElement('article');
    card.className = 'mfd-terms-card';
    card.innerHTML = termsMarkup();
    return card;
  };
  const isDone = card => card.matches('.mfd-terms-card') ? !!readTerms() : card.matches('.mojo-initiative-check')
    ? !!card.querySelector('.mic-confirmation:not([hidden])')
    : card.classList.contains('seq-saved-receipt-card');
  const order = card => card.matches('.mfd-terms-card') ? 2 : card.matches('.mojo-initiative-check') ? 0 : 1 + Number((card.dataset.seqCard || 'teach-9').slice(6));
  const keyOf = card => card.matches('.mfd-terms-card') ? 'terms' : card.matches('.mojo-initiative-check') ? 'initiatives' : card.dataset.seqCard;
  const ROWS = {
    initiatives: ['Confirm your initiatives', 'Plans, budgets and reports roll up to these. Mojo found 4 in your campaigns.'],
    'teach-0': ['Confirm your ICP', 'Mojo prioritizes accounts and audiences against it. It found 2 candidates in your target account lists.'],
    terms: ['Align Mojo to your GTM terminology', 'So plans and reports speak your team’s language.'],
    'teach-2': ['Campaign naming rule', 'Campaign names include their end date.']
  };
  const open = new Set();
  const itemFor = (list, card) => {
    const key = keyOf(card);
    let item = list.querySelector(`.mfd-setup-item[data-key="${key}"]`);
    if (!item) {
      item = document.createElement('div');
      item.className = 'mfd-setup-item';
      item.dataset.key = key;
      const [title, sub] = ROWS[key] || [card.querySelector('h2')?.textContent || 'Setup', ''];
      item.innerHTML = `<button type="button" class="mfd-setup-row" data-mfd-setup-row aria-expanded="false"><span class="mfd-setup-check" aria-hidden="true"></span><span class="mfd-setup-text"><strong>${title}</strong><small>${sub}</small></span><span class="mfd-setup-cta"></span><svg class="mfd-setup-chev" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button><div class="mfd-setup-body"></div>`;
      list.append(item);
    }
    const body = item.querySelector('.mfd-setup-body');
    if (card.parentElement !== body) { body.replaceChildren(card); }
    return item;
  };
  const collapsedPref = () => { try { return sessionStorage.getItem(COLLAPSE_KEY); } catch (e) { return null; } };

  /* Completed setup is recorded once, then shown in Recently Completed and in Best Practices. */
  const DONE_KEY = 'mojo-setup-completed-v1';
  const readDone = () => { try { return JSON.parse(localStorage.getItem(DONE_KEY) || '{}') || {}; } catch (e) { return {}; } };
  const DONE_META = {
    initiatives: {title: 'Confirmed your initiatives', area: 'reporting', applies: 'Plans, Build and Report', link: 'Portfolio.html#goals', label: 'View initiatives'},
    'teach-0': {title: 'Confirmed your ICP', area: 'accounts', applies: 'Campaigns, Audiences and AEO', link: 'BestPractices.html', label: 'View in Best Practices'},
    terms: {title: 'Set your GTM terminology', area: 'other', applies: 'Plans, briefs and executive reporting', link: 'BestPractices.html', label: 'View in Best Practices'}
  };
  const summaryFor = (key, card) => {
    if (key === 'initiatives') { const names = [...card.querySelectorAll('.mic-preview-item')].map(e => e.textContent.trim()).filter(Boolean); return names.length ? names.join(' · ') : 'Initiatives confirmed.'; }
    if (key === 'terms') { const t = readTerms() || {}; return TERMS.map(x => `${x.mojo} → ${t[x.id] || x.mojo}`).join(' · '); }
    return card.querySelector('.seq-receipt-decision p')?.textContent.trim() || 'Confirmed.';
  };
  const recordDone = (key, card, done) => {
    if (!DONE_META[key]) return;
    const data = readDone();
    if (done) { const summary = summaryFor(key, card); if (data[key]?.summary === summary) return; data[key] = {...DONE_META[key], summary, at: data[key]?.at || Date.now()}; }
    else { if (!data[key]) return; delete data[key]; }
    try { localStorage.setItem(DONE_KEY, JSON.stringify(data)); } catch (e) {}
  };
  const renderReceipts = () => {
    const list = document.querySelector('#mf-receipts .brief-done-list'); if (!list) return;
    const data = readDone();
    list.querySelectorAll(':scope > li.mfd-setup-receipt').forEach(li => { if (!data[li.dataset.setupKey]) li.remove(); });
    Object.entries(data).sort((a, b) => a[1].at - b[1].at).forEach(([key, d]) => {
      let li = list.querySelector(`:scope > li.mfd-setup-receipt[data-setup-key="${key}"]`);
      const html = `<div class="mfr-body"><small>Setup</small><strong>${escHtml(d.title)}.</strong><p>${escHtml(d.summary)}</p></div><div class="mfr-actions"><a href="${d.link}">${escHtml(d.label)} →</a></div>`;
      if (!li) { li = document.createElement('li'); li.className = 'mfr-card mfd-setup-receipt'; li.dataset.setupKey = key; list.prepend(li); }
      if (li.dataset.html !== html) { li.dataset.html = html; li.innerHTML = html; }
    });
  };
  const hide = (el, v) => { if (el.hidden !== v) el.hidden = v; };
  const setText = (el, v) => { if (el.textContent !== v) el.textContent = v; };
  let busy = false;
  function sync() {
    const section = document.querySelector('#mf-insights .mfc-section');
    const controls = document.querySelector('#mf-insights .mfd-unified-controls');
    if (!section?.dataset.seqReady || !controls) return;
    busy = true;
    let box = document.querySelector('.mfd-setup');
    if (!box) {
      box = document.createElement('section');
      box.className = 'mfd-setup';
      box.setAttribute('aria-label', 'Getting started');
      box.innerHTML = `<header class="mfd-setup-head">
          <div><h2>Getting started</h2><p>These shape every recommendation, plan and report.</p></div>
          <div class="mfd-setup-progress"><span class="mfd-setup-count"></span><span class="mfd-setup-bar" aria-hidden="true"><i></i></span><button type="button" class="mfd-setup-toggle" data-mfd-setup-toggle aria-expanded="true">Hide</button></div>
        </header>
        <p class="mfd-setup-done" hidden><span aria-hidden="true">✓</span> Setup is done. Mojo is using your initiatives, ICP and rules. <a href="BestPractices.html">Edit in Best Practices</a></p>
        <div class="mfd-setup-cards"></div>`;
      controls.before(box);
      const dock = document.createElement('div');
      dock.className = 'mfd-setup-dock';
      dock.innerHTML = `<div class="mfd-setup-dock-bar" role="region" aria-label="Getting started"><span class="mfd-setup-dock-title"><strong>Getting started</strong><span class="mfd-setup-dock-msg">Confirm 3 answers so Mojo’s recommendations fit your business.</span></span><span class="mfd-setup-count"></span><span class="mfd-setup-bar" aria-hidden="true"><i></i></span><button type="button" class="mfd-setup-toggle" data-mfd-setup-review>Review</button></div>`;
      controls.before(dock);
      // Dock appears only once the panel has scrolled out of view.
      new IntersectionObserver(([entry]) => { dock.classList.toggle('is-docked', !entry.isIntersecting && entry.boundingClientRect.top < 0); }).observe(box);
      const label = document.createElement('h2');
      label.className = 'mfd-tasks-heading';
      label.textContent = 'Campaign tasks';
      controls.before(label);
    }
    const list = box.querySelector('.mfd-setup-cards');
    // New or re-rendered setup cards land in the task stream; move them here, replacing older copies.
    // The budget-approval question isn't part of setup any more; keep it out of the Feed.
    section.querySelectorAll(':scope > [data-seq-card="teach-1"]').forEach(card => { if (!card.hidden) card.hidden = true; });
    list.querySelector('.mfd-setup-item[data-key="teach-1"]')?.remove();
    if (!list.querySelector('.mfd-terms-card')) itemFor(list, termsCard());
    // Same card tools as the other setup cards: Discuss, Share, More.
    const tools = document.querySelector('.seq-teach-feed-card .mfc-utility-group');
    const addTools = (host, prompt) => {
      if (!tools || !host) return;
      const existing = host.querySelector(':scope > .mfc-utility-group');
      if (existing) { if (existing.querySelector('.mojo-card-more') || !tools.querySelector('.mojo-card-more')) return; existing.remove(); }
      const copy = tools.cloneNode(true);
      copy.classList.add('mfd-setup-tools');
      copy.querySelectorAll('[data-mfc-action="snooze"], [data-mfd-action="snooze"]').forEach(b => b.remove());
      const discuss = copy.querySelector('[data-seq^="discuss"]');
      if (discuss) { discuss.removeAttribute('data-seq'); discuss.setAttribute('data-mfd-setup-discuss', prompt); }
      host.append(copy);
    };
    const terms = list.querySelector('.mfd-terms-card');
    if (terms) {
      const formActions = terms.querySelector('.mfd-terms-actions');
      if (formActions) addTools(formActions, 'Help me map our GTM terminology for initiatives, motions and buying groups. ');
      else { let foot = terms.querySelector(':scope > .mfd-terms-tools'); if (!foot) { foot = document.createElement('div'); foot.className = 'mfc-actions mfd-terms-tools'; terms.append(foot); } addTools(foot, 'Help me map our GTM terminology for initiatives, motions and buying groups. '); }
    }
    const initiatives = list.querySelector('.mojo-initiative-check');
    if (initiatives) initiatives.querySelectorAll('.mic-card-actions, .mic-saved-actions').forEach(host => addTools(host, 'Help me review how my campaigns are grouped into initiatives. '));
    section.querySelectorAll(`:scope > :is(${SETUP}):not([data-seq-card="teach-1"])`).forEach(card => {
      card.classList.remove('mfd-filtered-out');
      itemFor(list, card);
    });
    const items = [...list.querySelectorAll(':scope > .mfd-setup-item')].filter(item => item.querySelector(SETUP));
    const cards = items.map(item => item.querySelector(SETUP));
    items.sort((a, b) => order(a.querySelector(SETUP)) - order(b.querySelector(SETUP))).forEach((item, i) => {
      if (list.children[i] !== item) list.insertBefore(item, list.children[i] || null);
      const card = item.querySelector(SETUP), d = isDone(card), isOpen = open.has(item.dataset.key);
      if (!card.classList.contains('mfd-setup-card')) card.classList.add('mfd-setup-card');
      if (item.classList.contains('is-done') !== d) item.classList.toggle('is-done', d);
      recordDone(item.dataset.key, card, d);
      if (item.classList.contains('is-open') !== isOpen) item.classList.toggle('is-open', isOpen);
      const row = item.querySelector('.mfd-setup-row');
      if (row.getAttribute('aria-expanded') !== String(isOpen)) row.setAttribute('aria-expanded', String(isOpen));
      setText(item.querySelector('.mfd-setup-cta'), isOpen ? '' : d ? 'Saved' : 'Review');
    });
    const done = cards.filter(isDone).length, total = cards.length, all = total > 0 && done === total;
    // Confirmations say where the answer lives: link 'Best Practices' in each receipt title.
    box.querySelectorAll('.mic-saved-content > strong, .seq-receipt-content > strong, .mfd-terms-receipt strong').forEach(t => {
      if (t.textContent.trim() === 'Saved to Best Practices' && !t.querySelector('a')) t.innerHTML = 'Saved to <a href="BestPractices.html">Best Practices</a>';
    });
    hide(box, total === 0 || all);
    renderReceipts();
    // Setup is a one-time job: once everything is saved, the section goes away.
    document.querySelectorAll('.mfd-setup .mfd-setup-count, .mfd-setup-dock .mfd-setup-count').forEach(el => setText(el, `${done} of ${total} done`));
    document.querySelectorAll('.mfd-setup .mfd-setup-bar i, .mfd-setup-dock .mfd-setup-bar i').forEach(el => { el.style.width = total ? `${(done / total) * 100}%` : '0'; });
    const dock = document.querySelector('.mfd-setup-dock');
    if (dock && dock.classList.contains('is-off') !== all) dock.classList.toggle('is-off', all);
    // Greeting: lead with setup while it's incomplete.
    const summary = document.querySelector('.mfd-greeting-summary');
    let note = summary?.querySelector('.mfd-greet-setup');
    if (summary && !all && !note) { summary.insertAdjacentHTML('afterbegin', '<button type="button" class="mfd-greet-setup" data-mfd-setup-review>Finish setup.</button> '); }
    if (note && all) { note.nextSibling?.nodeType === 3 && note.nextSibling.remove(); note.remove(); }
    const pref = collapsedPref();
    const collapsed = pref ? pref === '1' : all;
    box.classList.toggle('is-collapsed', collapsed);
    box.classList.toggle('is-complete', all);
    hide(box.querySelector('.mfd-setup-done'), !(all && collapsed));
    const toggle = box.querySelector('[data-mfd-setup-toggle]');
    setText(toggle, collapsed ? (all ? 'Show' : 'Review') : 'Hide');
    toggle.setAttribute('aria-expanded', String(!collapsed));
    busy = false;
  }

  document.addEventListener('change', e => {
    const sel = e.target.closest('.mfd-terms-form select'); if (!sel) return;
    const other = sel.form.querySelector(`[name="${sel.name}-other"]`);
    other.hidden = sel.value !== '__other'; if (!other.hidden) other.focus();
  });
  document.addEventListener('submit', e => {
    const form = e.target.closest('[data-mfd-terms-form]'); if (!form) return;
    e.preventDefault();
    const data = {};
    TERMS.forEach(t => { const v = form.elements[t.id].value; data[t.id] = v === '__other' ? (form.elements[`${t.id}-other`].value.trim() || t.mojo) : v; });
    try { localStorage.setItem(TERMS_KEY, JSON.stringify(data)); } catch (err) {}
    form.closest('.mfd-terms-card').innerHTML = termsMarkup();
    sync();
  });
  document.addEventListener('click', e => {
    const sd = e.target.closest('[data-mfd-setup-discuss]'); if (sd) { window.MojoOpenChat?.(sd.dataset.mfdSetupDiscuss, false); return; }
    const undo = e.target.closest('[data-mfd-terms-undo]');
    if (undo) { try { localStorage.removeItem(TERMS_KEY); } catch (err) {} undo.closest('.mfd-terms-card').innerHTML = termsMarkup(); sync(); return; }
    const rv = e.target.closest('[data-mfd-setup-review]');
    if (rv) {
      try { sessionStorage.setItem(COLLAPSE_KEY, '0'); } catch (err) {}
      sync();
      const box = document.querySelector('.mfd-setup');
      const firstOpen = box?.querySelector('.mfd-setup-item:not(.is-done)');
      if (firstOpen && !open.size) { open.add(firstOpen.dataset.key); sync(); }
      box?.scrollIntoView({block: 'start', behavior: 'smooth'});
      return;
    }
    const r = e.target.closest('[data-mfd-setup-row]');
    if (r) { const key = r.closest('.mfd-setup-item').dataset.key; open.has(key) ? open.delete(key) : open.add(key); sync(); return; }
    const t = e.target.closest('[data-mfd-setup-toggle]');
    if (!t) return;
    const box = t.closest('.mfd-setup');
    try { sessionStorage.setItem(COLLAPSE_KEY, box.classList.contains('is-collapsed') ? '0' : '1'); } catch (err) {}
    sync();
  });
  let queued = false;
  const schedule = () => { if (busy || queued) return; queued = true; requestAnimationFrame(() => { queued = false; sync(); }); };
  const start = () => { new MutationObserver(schedule).observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class']}); schedule(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.addEventListener('mojo:initiative-review-saved', schedule);
})();

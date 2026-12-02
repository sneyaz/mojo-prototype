/* Feed › Getting started: pulls one-time setup cards (initiatives, ICP, company rules)
   out of the campaign task stream into their own section above it, with progress. */
(() => {
  if (location.pathname.split('/').pop() !== 'HomeSystem.html') return;
  const COLLAPSE_KEY = 'mojo-feed-setup-collapsed-v1';
  const SETUP = '.mojo-initiative-check, .seq-teach-feed-card';
  const isDone = card => card.matches('.mojo-initiative-check')
    ? !!card.querySelector('.mic-confirmation:not([hidden])')
    : card.classList.contains('seq-saved-receipt-card');
  const order = card => card.matches('.mojo-initiative-check') ? 0 : 1 + Number((card.dataset.seqCard || 'teach-9').slice(6));
  const collapsedPref = () => { try { return sessionStorage.getItem(COLLAPSE_KEY); } catch (e) { return null; } };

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
          <div><h2>Getting started</h2><p>Confirm what Mojo learned about Acme. You only do these once, and Mojo uses them across Campaigns, Audiences and AEO.</p></div>
          <div class="mfd-setup-progress"><span class="mfd-setup-count"></span><span class="mfd-setup-bar" aria-hidden="true"><i></i></span><button type="button" class="mfd-setup-toggle" data-mfd-setup-toggle aria-expanded="true">Hide</button></div>
        </header>
        <p class="mfd-setup-done" hidden><span aria-hidden="true">✓</span> Setup is done. Mojo is using your initiatives, ICP and rules. <a href="BestPractices.html">Edit in Best Practices</a></p>
        <div class="mfd-setup-cards"></div>`;
      controls.before(box);
      const label = document.createElement('h2');
      label.className = 'mfd-tasks-heading';
      label.textContent = 'Campaign tasks';
      controls.before(label);
    }
    const list = box.querySelector('.mfd-setup-cards');
    // New or re-rendered setup cards land in the task stream; move them here, replacing older copies.
    section.querySelectorAll(`:scope > :is(${SETUP})`).forEach(card => {
      const id = card.dataset.seqCard;
      if (id) list.querySelector(`[data-seq-card="${id}"]`)?.remove();
      card.classList.remove('mfd-filtered-out');
      list.append(card);
    });
    const cards = [...list.children].filter(c => c.matches(SETUP)).sort((a, b) => order(a) - order(b));
    cards.forEach((card, i) => {
      if (list.children[i] !== card) list.insertBefore(card, list.children[i] || null);
      if (!card.classList.contains('mfd-setup-card')) card.classList.add('mfd-setup-card');
      const tag = card.querySelector('.mic-tag, .mfc-area-tag');
      if (tag && tag.textContent !== 'Setup') { tag.textContent = 'Setup'; if (tag.tagName === 'A') tag.href = 'BestPractices.html'; }
    });
    const done = cards.filter(isDone).length, total = cards.length, all = total > 0 && done === total;
    hide(box, total === 0);
    setText(box.querySelector('.mfd-setup-count'), `${done} of ${total} done`);
    box.querySelector('.mfd-setup-bar i').style.width = total ? `${(done / total) * 100}%` : '0';
    const pref = collapsedPref();
    const collapsed = pref ? pref === '1' : all;
    box.classList.toggle('is-collapsed', collapsed);
    box.classList.toggle('is-complete', all);
    hide(box.querySelector('.mfd-setup-done'), !(all && collapsed));
    const toggle = box.querySelector('[data-mfd-setup-toggle]');
    setText(toggle, collapsed ? 'Show' : 'Hide');
    toggle.setAttribute('aria-expanded', String(!collapsed));
    busy = false;
  }

  document.addEventListener('click', e => {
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

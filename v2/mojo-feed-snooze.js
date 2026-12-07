/* Feed › Snoozed: snoozing a task moves it to the Snoozed tab (below Tasks) until the user brings it back. */
(() => {
  if (location.pathname.split('/').pop() !== 'HomeSystem.html') return;
  const KEY = 'mojo-feed-snoozed-cards-v1';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
  const write = data => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} };
  const SNOOZE = '[data-mfc-action="snooze"], [data-mfd-action="snooze"]';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const section = () => document.querySelector('#mf-insights .mfc-section');
  const ensureView = () => {
    const stream = document.querySelector('#mf-insights .mf-stream');
    if (!stream) return null;
    let view = stream.querySelector(':scope > .mfs-view');
    if (!view) {
      view = document.createElement('div');
      view.className = 'mfs-view';
      view.innerHTML = '<div class="mfs-head"><h2>Snoozed</h2><p>Tasks you set aside. They stay here until you bring them back.</p></div><div class="mfs-list" data-mf-snoozed-list></div><p class="mfs-empty" data-mf-snoozed-empty>Nothing snoozed. Use Snooze on any task to set it aside for later.</p>';
      stream.prepend(view);
    }
    return view;
  };
  const list = () => ensureView()?.querySelector('[data-mf-snoozed-list]');
  const titleOf = card => card.querySelector('h2, h3')?.textContent.trim().replace(/\s+/g, ' ') || 'Task';
  const keyOf = card => card.dataset.seqCard ? `seq:${card.dataset.seqCard}`
    : card.dataset.findingId ? `finding:${card.dataset.findingId}`
    : card.dataset.decisionId ? `decision:${card.dataset.decisionId}`
    : `title:${titleOf(card)}`;
  const when = at => { const days = Math.floor((Date.now() - at) / 864e5); return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`; };

  let busy = false;
  const park = (card, data) => {
    const host = list(); if (!host) return;
    const key = keyOf(card);
    host.querySelector(`.mfs-item[data-key="${CSS.escape(key)}"]`)?.remove();
    const item = document.createElement('div');
    item.className = 'mfs-item';
    item.dataset.key = key;
    item.innerHTML = `<div class="mfs-item-bar"><span>Snoozed ${esc(when(data.at))}</span><button type="button" class="mfs-wake" data-mfs-wake>Move back to Tasks</button></div>`;
    card.hidden = false;
    card.classList.remove('mfd-filtered-out');
    item.append(card);
    host.prepend(item);
  };
  const updateCount = () => {
    const n = list()?.querySelectorAll('.mfs-item').length || 0;
    document.querySelectorAll('[data-mf-snooze-count]').forEach(el => { const t = String(n); if (el.textContent !== t) el.textContent = t; if (el.hidden !== !n) el.hidden = !n; });
    const empty = document.querySelector('[data-mf-snoozed-empty]');
    if (empty && empty.hidden !== !!n) empty.hidden = !!n;
  };
  const sync = () => {
    const sec = section(); if (!sec || !list()) return;
    busy = true;
    const data = read();
    sec.querySelectorAll(':scope > article').forEach(card => { const k = keyOf(card); if (data[k]) park(card, data[k]); });
    updateCount();
    busy = false;
  };

  let toastTimer;
  const toast = (title, key) => {
    document.querySelector('.mfs-toast')?.remove();
    const t = document.createElement('div');
    t.className = 'mfs-toast'; t.setAttribute('role', 'status');
    t.innerHTML = `<span>Snoozed “${esc(title.length > 48 ? title.slice(0, 47) + '…' : title)}”</span><button type="button" data-mfs-open>View Snoozed</button><button type="button" data-mfs-undo="${esc(key)}">Undo</button>`;
    document.body.append(t);
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), 6000);
  };
  const wake = key => {
    const data = read(); delete data[key]; write(data);
    const item = list()?.querySelector(`.mfs-item[data-key="${CSS.escape(key)}"]`);
    const card = item?.querySelector('article');
    if (card && section()) {
      section().prepend(card);
      card.classList.add('mfs-returned'); setTimeout(() => card.classList.remove('mfs-returned'), 1600);
    }
    item?.remove();
    updateCount();
  };

  document.addEventListener('click', e => {
    const btn = e.target.closest(SNOOZE);
    if (btn) {
      const card = btn.closest('#mf-insights .mfc-section > article');
      if (!card) return; // not a task card (setup, snoozed list): leave alone
      e.preventDefault(); e.stopImmediatePropagation();
      const data = read(), key = keyOf(card), title = titleOf(card);
      data[key] = {title, at: Date.now()}; write(data);
      btn.closest('details')?.removeAttribute('open');
      park(card, data[key]); updateCount(); toast(title, key);
      return;
    }
    const wk = e.target.closest('[data-mfs-wake]');
    if (wk) { wake(wk.closest('.mfs-item').dataset.key); return; }
    const undo = e.target.closest('[data-mfs-undo]');
    if (undo) { wake(undo.dataset.mfsUndo); undo.closest('.mfs-toast')?.remove(); return; }
    if (e.target.closest('[data-mfs-open]')) { document.querySelector('[data-mf-tab="snoozed"]')?.click(); e.target.closest('.mfs-toast')?.remove(); }
  }, true);

  let queued = false;
  const schedule = () => { if (busy || queued) return; queued = true; requestAnimationFrame(() => { queued = false; sync(); }); };
  const start = () => { new MutationObserver(schedule).observe(document.body, {childList: true, subtree: true}); schedule(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

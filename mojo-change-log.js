/* Change history: the rail shows the latest few changes; "See all" opens a drawer with
   filters, from → to, why, Undo and Ask why. Changes needing approval live in the Feed, not here. */
window.MojoChangeLog = (() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const TYPES = ['Bids', 'Budget moves', 'Frequency', 'Publishers', 'Ads'];
  const undoneKey = name => `mojo-change-undone-${name}`;
  const readUndone = name => { try { return new Set(JSON.parse(localStorage.getItem(undoneKey(name))) || []); } catch { return new Set(); } };
  const saveUndone = (name, set) => { try { localStorage.setItem(undoneKey(name), JSON.stringify([...set])); } catch {} };

  function rail(name, items, shown = 3) {
    const undone = readUndone(name);
    return `<ol class="dbo-timeline">${items.slice(0, shown).map(i => `<li class="${undone.has(i.id) ? 'is-undone' : ''}"><time>${esc(i.date)}</time><p>${esc(i.title)}</p></li>`).join('')}</ol>
      ${items.length > shown ? `<button type="button" class="mcl-all" data-mcl-open>See all ${items.length} changes</button>` : ''}`;
  }

  let drawer, lastFocus, onKey;
  function open(name, items) {
    close();
    lastFocus = document.activeElement;
    const undone = readUndone(name);
    let filter = 'All';
    drawer = document.createElement('div');
    drawer.className = 'mcl';
    drawer.innerHTML = `<div class="mcl-scrim" data-mcl-close></div>
      <aside class="mcl-panel" role="dialog" aria-modal="true" aria-labelledby="mcl-title">
        <header class="mcl-head"><div><h2 id="mcl-title">Change history</h2><p>${esc(name)} · ${items.length} changes by Mojo</p></div><button type="button" class="mcl-x" data-mcl-close aria-label="Close change history">×</button></header>
        <div class="mcl-filters" role="group" aria-label="Filter changes"></div>
        <div class="mcl-list"></div>
        <p class="mcl-foot">Mojo only tunes delivery within your budget. Audience, budget and date changes wait for your approval in the Feed.</p>
      </aside>`;
    document.body.append(drawer);
    const draw = () => {
      const counts = Object.fromEntries(TYPES.map(t => [t, items.filter(i => i.type === t).length]));
      drawer.querySelector('.mcl-filters').innerHTML = ['All', ...TYPES.filter(t => counts[t])].map(t => `<button type="button" class="${t === filter ? 'is-on' : ''}" aria-pressed="${t === filter}" data-mcl-filter="${esc(t)}">${esc(t)}${t === 'All' ? '' : ` <span>${counts[t]}</span>`}</button>`).join('');
      const list = items.filter(i => filter === 'All' || i.type === filter);
      const weeks = [...new Set(list.map(i => i.week))];
      drawer.querySelector('.mcl-list').innerHTML = weeks.map(w => `<section><h3>${esc(w)}</h3>${list.filter(i => i.week === w).map(i => {
        const off = undone.has(i.id);
        return `<article class="mcl-row${off ? ' is-undone' : ''}"><div class="mcl-row-top"><time>${esc(i.date)}</time><span class="mcl-type">${esc(i.type || 'Setup')}</span>${off ? '<span class="mcl-undone">Undone</span>' : ''}</div>
          <strong>${esc(i.title)}</strong>
          ${i.from ? `<p class="mcl-diff"><s>${esc(i.from)}</s><span aria-hidden="true">→</span><b>${esc(i.to)}</b></p>` : ''}
          ${i.why ? `<p class="mcl-why">${esc(i.why)}</p>` : ''}
          <div class="mcl-actions">${i.undo ? `<button type="button" data-mcl-undo="${esc(i.id)}">${off ? 'Restore' : 'Undo'}</button>` : i.note ? `<span>${esc(i.note)}</span>` : ''}${i.type ? `<button type="button" data-mcl-ask="${esc(i.id)}">Ask why</button>` : ''}</div></article>`;
      }).join('')}</section>`).join('');
    };
    draw();
    drawer.addEventListener('click', e => {
      if (e.target.closest('[data-mcl-close]')) return close();
      const f = e.target.closest('[data-mcl-filter]'); if (f) { filter = f.dataset.mclFilter; draw(); drawer.querySelector(`[data-mcl-filter="${filter}"]`)?.focus(); return; }
      const u = e.target.closest('[data-mcl-undo]');
      if (u) { const id = u.dataset.mclUndo; undone.has(id) ? undone.delete(id) : undone.add(id); saveUndone(name, undone); draw(); document.dispatchEvent(new CustomEvent('mojo:change-log-updated', {detail: {name}})); return; }
      const a = e.target.closest('[data-mcl-ask]');
      if (a) { const item = items.find(i => i.id === a.dataset.mclAsk); close(); window.MojoOpenChat?.(`Why did Mojo do this on ${name} (${item.date}): ${item.title}?`, true); }
    });
    onKey = e => { if (e.key === 'Escape' && drawer) { e.preventDefault(); close(); } };
    document.addEventListener('keydown', onKey);
    drawer.addEventListener('keydown', e => {
      if (e.key === 'Tab') { const f = [...drawer.querySelectorAll('button')]; const first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
    });
    requestAnimationFrame(() => { drawer?.classList.add('is-open'); drawer?.querySelector('.mcl-x').focus(); });
  }
  function close() { if (onKey) document.removeEventListener('keydown', onKey); onKey = null; if (!drawer) return; drawer.remove(); drawer = null; lastFocus?.focus?.(); }
  return {rail, open, close};
})();

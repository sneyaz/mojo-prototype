/* V2 environment: keeps V2's saved state separate from V1 and labels the pages. */
(() => {
  const PREFIX = 'v2:';
  const SHARED = new Set(['mojo-proto-unlocked-v1']);
  // Patch the Storage prototype (assigning methods on localStorage itself would store them as items).
  try {
    const proto = Storage.prototype;
    if (!proto.__v2) {
      const get = proto.getItem, set = proto.setItem, del = proto.removeItem;
      const k = key => SHARED.has(String(key)) ? String(key) : PREFIX + key;
      proto.getItem = function (key) { return get.call(this, k(key)); };
      proto.setItem = function (key, value) { return set.call(this, k(key), value); };
      proto.removeItem = function (key) { return del.call(this, k(key)); };
      Object.defineProperty(proto, '__v2', {value: true});
    }
  } catch (e) {}
  const label = () => {
    if (!/^V2 · /.test(document.title)) document.title = `V2 · ${document.title}`;
    document.querySelectorAll('.wtitle').forEach(t => { if (!t.querySelector('.v2-badge')) t.insertAdjacentHTML('beforeend', ' <span class="v2-badge" title="Prototype V2">V2</span>'); });
  };
  const style = document.createElement('style');
  style.textContent = '.v2-badge{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:99px;background:#efe9f8;color:#5b3fa0;font:600 11px/1.6 Inter,Arial,sans-serif;vertical-align:1px}';
  document.head.append(style);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', label); else label();
  new MutationObserver(label).observe(document.documentElement, {childList: true, subtree: true});
})();

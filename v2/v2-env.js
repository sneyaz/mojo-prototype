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
  // Discreet marker for demos: tiny muted 'v2' in the bottom-left corner (not in the title or the tab name).
  const label = () => {
    if (document.body && !document.querySelector('.v2-mark')) document.body.insertAdjacentHTML('beforeend', '<span class="v2-mark" aria-hidden="true" title="Prototype V2">v2</span>');
  };
  const style = document.createElement('style');
  style.textContent = '.v2-mark{position:fixed;left:10px;bottom:6px;z-index:9999;color:rgba(38,38,38,.28);font:500 10px/1 Inter,Arial,sans-serif;letter-spacing:.02em;pointer-events:none;user-select:none}';
  document.head.append(style);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', label); else label();
})();

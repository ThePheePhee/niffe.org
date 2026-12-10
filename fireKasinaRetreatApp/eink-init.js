// Apply the saved preference before first paint, including when /house/ loads the app's assets.
(() => {
  const root = document.documentElement;
  const scope = new URL('./', document.currentScript.src).pathname;
  const key = 'fire-kasina:' + scope + ':eink';
  const theme = document.querySelector('meta[name="theme-color"]');
  const standardColor = theme.content;
  function read() {
    try { return localStorage.getItem(key) === '1'; } catch { return false; }
  }
  function apply(enabled) {
    const changed = root.hasAttribute('data-eink') !== enabled;
    root.toggleAttribute('data-eink', enabled);
    const color = enabled ? '#ffffff' : standardColor;
    if (theme.content !== color) theme.content = color;
    for (const control of document.querySelectorAll('input[data-eink-toggle]')) {
      if (control.checked !== enabled) control.checked = enabled;
    }
    if (changed) window.dispatchEvent(new Event('retreat-appearance-change'));
  }
  apply(read());
  document.addEventListener('change', event => {
    if (!event.target.matches('input[data-eink-toggle]')) return;
    const enabled = event.target.checked;
    try {
      if (enabled) localStorage.setItem(key, '1');
      else localStorage.removeItem(key);
    } catch { /* The preference still applies for this visit. */ }
    apply(enabled);
  });
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) apply(read());
  });
})();

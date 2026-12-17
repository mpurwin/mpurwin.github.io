// Light or dark for the whole site. Light by default; the moon/sun in the nav switches it, and the choice is remembered.
// The pools (homepage, footers, About band) turn to night water in dark mode. Loaded in <head> so the page never flashes.
(function () {
  const root = document.documentElement, KEY = 'mp-theme';
  const saved = () => { try { return localStorage.getItem(KEY) === 'dark'; } catch (e) { return false; } };
  function apply(dark) {
    root.classList.toggle('dark', dark);
    const b = document.getElementById('themeBtn');
    if (b) { b.setAttribute('aria-pressed', dark); b.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode'); }
  }
  function flip() {
    const dark = !root.classList.contains('dark');
    try { localStorage.setItem(KEY, dark ? 'dark' : 'light'); } catch (e) {}
    root.classList.add('theme-fade'); clearTimeout(flip.t); flip.t = setTimeout(() => root.classList.remove('theme-fade'), 900);
    apply(dark);
  }
  apply(saved());
  addEventListener('storage', e => { if (e.key === KEY) apply(saved()); });   // switched in another tab
  addEventListener('pageshow', () => apply(saved()));                         // back/forward
  // the switch: an <a> in the nav so it picks up each page's own link styles (colour over films, the highlighter on hover)
  function addButton() {
    const ul = document.querySelector('nav .nav-links'); if (!ul || document.getElementById('themeBtn')) return;
    const li = document.createElement('li'), a = document.createElement('a');
    a.id = 'themeBtn'; a.href = '#'; a.className = 'theme-btn'; a.setAttribute('role', 'button');
    a.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle class="tb-sun" cx="8" cy="8" r="3.2"/><g class="tb-rays"><path d="M8 1.2v1.6M8 13.2v1.6M1.2 8h1.6M13.2 8h1.6M3.2 3.2l1.1 1.1M11.7 11.7l1.1 1.1M3.2 12.8l1.1-1.1M11.7 4.3l1.1-1.1"/></g><path class="tb-moon" d="M13.2 10.1A5.6 5.6 0 0 1 5.9 2.8a5.6 5.6 0 1 0 7.3 7.3z"/></svg>';
    a.addEventListener('click', e => { e.preventDefault(); flip(); });
    a.addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); flip(); } });
    li.appendChild(a); ul.appendChild(li); apply(root.classList.contains('dark'));
  }
  function addTint() { if (document.querySelector('.safari-tint')) return; const d = document.createElement('div'); d.className = 'safari-tint'; d.setAttribute('aria-hidden', 'true'); document.body.appendChild(d); }   // see theme.css
  const ready = () => { addButton(); addTint(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();

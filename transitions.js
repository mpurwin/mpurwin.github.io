// ── page changes: remember which link was clicked; if it carries a film, that film becomes the next page's header ──
(() => {
  if (!('onpageswap' in window)) return;
  let last = null;
  addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href]'); last = a || null; }, true);
  addEventListener('pageswap', e => {
    if (!e.viewTransition) return;
    const media = last && last.querySelector('.card-media, .pnav-bg');
    document.documentElement.classList.add('vt-leaving');
    if (media) { media.style.viewTransitionName = 'hero'; media.style.transition = 'none'; media.style.transform = 'none'; media.style.boxShadow = 'none'; }
    e.viewTransition.finished.finally(() => { document.documentElement.classList.remove('vt-leaving'); if (media) { media.style.viewTransitionName = ''; media.style.transition = media.style.transform = media.style.boxShadow = ''; } });
  });
  // coming back to a page from the browser's cache: clear what we set on the way out
  addEventListener('pageshow', () => { document.documentElement.classList.remove('vt-leaving'); document.querySelectorAll('[style*="view-transition-name"]').forEach(el => { el.style.viewTransitionName = ''; el.style.transition = el.style.transform = el.style.boxShadow = ''; }); });
})();

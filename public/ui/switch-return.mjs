// Preserve the position of the tuning card, including in Studio's scrolling main pane.
const key = 'keylog-switch-return';
const main = document.querySelector('#main');
function scroller() {
  return main && ['auto','scroll'].includes(getComputedStyle(main).overflowY) ? main : document.scrollingElement;
}
if (main) {
  main.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (link.matches('.switch-product-link')) {
      const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (saved?.detail === location.pathname && saved.list === link.pathname) {
        saved.restore = true;
        sessionStorage.setItem(key, JSON.stringify(saved));
      }
    } else if (/\/tunings\/[^/]+\/$/.test(link.pathname)) {
      sessionStorage.setItem(key, JSON.stringify({list:location.pathname,detail:link.pathname,
        scroll:scroller().scrollTop,offset:link.getBoundingClientRect().top}));
    }
  });
  function restore(event) {
    const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (!saved || saved.list !== location.pathname || (!saved.restore && !event.persisted &&
        performance.getEntriesByType('navigation')[0]?.type !== 'back_forward')) return;
    const target = [...main.querySelectorAll('a[href]')].find(a => a.pathname === saved.detail);
    requestAnimationFrame(() => {
      const pane = scroller();
      pane.scrollTop = target ? pane.scrollTop + target.getBoundingClientRect().top - saved.offset : saved.scroll;
    });
    sessionStorage.removeItem(key);
  }
  window.addEventListener('pageshow', restore);
}

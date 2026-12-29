/* Smooth jumps to anchors, clears the loader and pauses off-screen loops. Runs before the scene scripts. */
window.TownSparrow = window.TownSparrow || {};
(() => {
  const root = document.documentElement;
  const { gsap } = window;

  if (gsap) gsap.ticker.fps(60);

  /* The browser scrolls by itself, on its own thread, so scrolling stays smooth while pages animate */
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]'), target = link && link.hash.length > 1 && document.getElementById(link.hash.slice(1));
    if (!target || link.classList.contains('skip') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: 'smooth' });
    window.history.pushState(null, '', link.hash);
  });

  /* Once the page is ready, fetch the pictures further down too, so a fast scroll never meets an empty frame */
  window.addEventListener('load', () => setTimeout(() => {
    const later = [...document.querySelectorAll('img[loading="lazy"]')];
    /* one at a time, and never while the visitor is scrolling */
    const next = () => {
      if (window.TownSparrow.busy?.()) { setTimeout(next, 400); return; }
      const img = later.shift();
      if (!img) return;
      img.loading = 'eager';
      (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => setTimeout(next, 180));
    };
    next();
  }, 1200));

  if (root.classList.contains('is-loading')) {
    try { sessionStorage.tsSeen = '1'; } catch { /* private mode */ }
    setTimeout(() => root.classList.remove('is-loading'), 2750);
  }

})();

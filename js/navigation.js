/* Header behaviour and the mobile menu drawer. */
(() => {
  const header = document.querySelector('[data-header]');
  const button = document.querySelector('[data-menu]');
  const nav = document.getElementById('site-nav');
  if (!header || !button || !nav) return;
  const label = button.querySelector('.menu-btn__label');
  const outside = [document.getElementById('main'), document.querySelector('.footer')];
  let lastY = window.scrollY;

  const onScroll = () => {
    const y = window.scrollY;
    header.classList.toggle('is-solid', y > 40);
    if (Math.abs(y - lastY) > 6) {
      header.classList.toggle('is-hidden', y > lastY && y > 500 && !nav.classList.contains('is-open'));
      lastY = y;
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const setMenu = (open) => {
    nav.classList.toggle('is-open', open);
    button.setAttribute('aria-expanded', String(open));
    label.textContent = open ? 'Close' : 'Menu';
    document.documentElement.style.overflow = open ? 'hidden' : '';
    outside.forEach((el) => { if (el) el.inert = open; });
    document.dispatchEvent(new CustomEvent('menu', { detail: open }));
  };
  button.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); button.focus(); }
  });
  window.matchMedia('(min-width: 1024px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });
})();

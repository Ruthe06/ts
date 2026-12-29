/* Home page: the row of client logos and the changing testimonials. Both rest when out of sight. */
(() => {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const watch = (el, change) => new IntersectionObserver((entries) => change(entries.at(-1).isIntersecting)).observe(el);

  /* Logos travel right to left (css/scenes.css) */
  const row = document.querySelector('[data-marquee]');
  if (row && !calm) {
    row.classList.add('is-live');
    watch(row, (seen) => row.classList.toggle('is-away', !seen));
  }

  /* Testimonials: one at a time. They change by themselves until the visitor takes over. */
  const box = document.querySelector('[data-quotes]');
  if (!box) return;
  const quotes = [...box.querySelectorAll('.quote')], count = box.querySelector('[data-quote-count]'), EVERY = 6500;
  if (quotes.length < 2) return;
  let at = 0, timer = 0, seen = false, held = false, auto = !calm;
  const show = (n, step) => {
    const old = quotes[at];
    at = (n + quotes.length) % quotes.length;
    box.style.setProperty('--from', step);
    quotes.forEach((q) => { q.classList.toggle('is-active', q === quotes[at]); q.classList.toggle('is-gone', q === old && q !== quotes[at]); });
    count.textContent = `${at + 1} of ${quotes.length}`;
  };
  const plan = () => { clearTimeout(timer); if (auto && seen && !held) timer = setTimeout(() => { show(at + 1, 1); plan(); }, EVERY); };
  box.classList.add('is-live');
  show(0, 1);
  box.querySelector('.quotes__nav').hidden = false;
  box.querySelectorAll('[data-quote]').forEach((b) => b.addEventListener('click', () => {
    auto = false; clearTimeout(timer);
    box.querySelector('.quotes__stage').setAttribute('aria-live', 'polite');
    show(at + Number(b.dataset.quote), Number(b.dataset.quote));
  }));
  const hold = (on) => () => { held = on; plan(); };
  box.querySelectorAll('.quote blockquote p, .quotes__nav').forEach((el) => { el.addEventListener('pointerenter', hold(true)); el.addEventListener('pointerleave', hold(false)); });
  box.addEventListener('focusin', hold(true)); box.addEventListener('focusout', hold(false));
  watch(box, (on) => { seen = on; plan(); });
})();

/* Small rewards for playing: feathers on a click, cards that lean towards the pointer, buttons that reach for it. */
(() => {
  const { TownSparrow } = window;
  if (!TownSparrow || TownSparrow.calm) return;
  const rand = (a, b) => a + Math.random() * (b - a);

  /* A few feathers float down from a point on the screen */
  const FEATHER = (fill) => `<svg viewBox="0 0 40 120" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M20 4C38 22 38 58 27 84L31 88L24 90L20 98C6 84 2 66 6 58L2 52L8 46C6 30 10 14 20 4Z" fill="${fill}" stroke="#17191c" stroke-width="3"/><path d="M21 22C22 52 21 84 17 116" stroke="#17191c" stroke-width="3"/></svg>`;
  let falling = 0;
  TownSparrow.feathers = (x, y, count = 3) => {
    for (let n = 0; n < count && falling < 14; n += 1) {
      const el = document.createElement('i'), side = n % 2 ? 1 : -1, wide = rand(24, 60) * side, start = rand(-60, 60);
      el.className = 'feather';
      el.setAttribute('aria-hidden', 'true');
      el.innerHTML = FEATHER(n % 3 === 1 ? '#fff' : '#e85d27');
      document.body.append(el);
      falling += 1;
      const at = (dx, dy, turn) => `translate(${(x + dx).toFixed(1)}px,${(y + dy).toFixed(1)}px) rotate(${turn.toFixed(1)}deg)`;
      el.animate([
        { transform: at(0, 0, start), opacity: 1 },
        { transform: at(wide * 0.8, -rand(30, 70), start + 50 * side), opacity: 1, offset: 0.18, easing: 'ease-in-out' },
        { transform: at(-wide * 0.5, 40, start - 30 * side), opacity: 1, offset: 0.48, easing: 'ease-in-out' },
        { transform: at(wide, 120, start + 40 * side), opacity: 1, offset: 0.76, easing: 'ease-in-out' },
        { transform: at(wide * 0.2, 200, start - 10 * side), opacity: 0 },
      ], { duration: rand(1700, 2500), easing: 'ease-out' }).onfinish = () => { el.remove(); falling -= 1; };
    }
  };
  document.addEventListener('click', (e) => {
    if (!e.detail || e.target.closest('a,button,input,select,textarea,label,summary,[data-parade],.deck__card,.guide,.chat')) return;
    TownSparrow.feathers(e.clientX, e.clientY);
  });

  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const follow = (selector, move, reset) => document.querySelectorAll(selector).forEach((el) => {
    let box = null;
    el.addEventListener('pointerenter', () => { box = el.getBoundingClientRect(); });
    el.addEventListener('pointermove', (e) => { if (box) move(el, ((e.clientX - box.left) / box.width) * 2 - 1, ((e.clientY - box.top) / box.height) * 2 - 1); });
    el.addEventListener('pointerleave', () => { box = null; reset(el); });
  });
  /* Pictures lean towards the pointer */
  follow('.project__media,.team__photo,.panel--bird,.crew__panel', (el, x, y) => {
    el.classList.add('leans');
    el.parentElement.style.perspective = '1100px';
    el.style.rotate = `${(-y).toFixed(2)} ${x.toFixed(2)} 0 ${(Math.min(1, Math.hypot(x, y)) * 5).toFixed(2)}deg`;
  }, (el) => { el.style.rotate = ''; });
  /* Buttons reach for the pointer */
  follow('.btn:not(.form .btn)', (el, x, y) => { el.style.translate = `${(x * 6).toFixed(1)}px ${(y * 5).toFixed(1)}px`; }, (el) => { el.style.translate = ''; });
})();

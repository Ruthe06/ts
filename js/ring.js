/* Hero gallery: brand work on the inside of a slowly turning ring.
   It keeps turning by itself. Drag or swipe to spin it, use Tab to step through.
   Without JavaScript it is an ordinary side-scrolling row. */
(() => {
  const ring = document.querySelector('[data-ring]');
  if (!ring) return;
  const stage = ring.querySelector('[data-ring-stage]');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const originals = [...stage.children];
  if (!originals.length) return;

  /* Repeat the set until the ring is full; copies are hidden from assistive technology */
  const cards = [...originals];
  const SLOTS = Math.max(1, Math.round(20 / originals.length)) * originals.length;
  while (cards.length < SLOTS) {
    const copy = originals[cards.length % originals.length].cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    copy.querySelector('a').tabIndex = -1;
    stage.append(copy);
    cards.push(copy);
  }
  const STEP = 360 / SLOTS;
  ring.style.setProperty('--w', `calc(var(--r) * ${(2 * Math.tan((STEP * Math.PI) / 360) * 0.955).toFixed(4)})`);
  ring.style.setProperty('--h', `calc(var(--r) * 0.47)`);
  ring.classList.add('is-live');

  /* the radius in pixels: 1.8 viewing distances, see --r */
  let radius = 0;
  const measure = () => { radius = Math.round(parseFloat(getComputedStyle(ring).perspective) * 1.8); };
  measure();
  window.addEventListener('resize', () => { measure(); seat(); });

  const SPEED = 5, TURN = 360 / SPEED * 1000; /* degrees per second, one full turn in milliseconds */
  let angle = STEP / 2, velocity = 0, target = null;
  const paused = calm;
  let hovering = false, visible = true, frame = 0, timer = 0, last = 0;
  let drag = null, moved = false;
  const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

  /* The browser turns the whole ring by itself; the script steps in only for dragging and stopping */
  const at = (deg) => ({ transform: `translateZ(var(--p)) rotateY(${deg}deg)` });
  const spin = stage.animate([at(0), at(360)], { duration: TURN, iterations: Infinity });
  spin.pause();
  const seat = () => cards.forEach((card, i) => { card.style.transform = `rotateY(${(-i * STEP).toFixed(2)}deg) translateZ(${-radius}px)`; });
  const show = () => { spin.currentTime = ((((angle % 360) + 360) % 360) / 360) * TURN; };

  /* Which cards can be seen */
  const render = () => {
    cards.forEach((card, i) => {
      const off = Math.abs(wrap(i * STEP - angle)), shown = off < 77;
      if (card.shown !== shown) { card.shown = shown; card.style.display = shown ? '' : 'none'; }
      const video = card.querySelector('video');
      if (video) { if (shown && visible && !paused) { if (video.paused) video.play().catch(() => {}); } else if (!video.paused) video.pause(); }
    });
  };

  const tick = (now) => {
    frame = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (spin.playState === 'running') angle = ((spin.currentTime % TURN) / TURN) * 360;
    const cruise = !visible || paused || hovering || ring.contains(document.activeElement) ? 0 : SPEED;
    if (target === null && !drag && Math.abs(velocity - cruise) < 0.3) { /* steady: hand over to the browser */
      velocity = cruise;
      if (cruise) { if (spin.playState !== 'running') { show(); spin.play(); } timer = setTimeout(wake, 280); } else spin.pause();
      render();
      return;
    }
    if (spin.playState === 'running') spin.pause();
    if (target !== null) {
      const gap = wrap(target - angle);
      angle += gap * Math.min(1, dt * 7);
      if (Math.abs(gap) < 0.1) { angle = target; target = null; velocity = 0; }
    } else if (!drag) {
      velocity += (cruise - velocity) * Math.min(1, dt * 3.5);
      angle += velocity * dt;
    }
    show();
    render();
    wake();
  };
  const wake = () => { clearTimeout(timer); if (!frame) { if (performance.now() - last > 60) last = performance.now() - 16; frame = requestAnimationFrame(tick); } };

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }).observe(ring);

  /* Drag */
  const degreesPerPixel = () => 57.3 / parseFloat(getComputedStyle(ring).perspective);
  ring.addEventListener('dragstart', (e) => e.preventDefault());
  ring.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    drag = { id: e.pointerId, x: e.clientX, start: e.clientX, time: e.timeStamp };
    moved = false; target = null; velocity = 0;
    wake();
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!moved && Math.abs(e.clientX - drag.start) > 6) { moved = true; ring.classList.add('is-dragging'); ring.setPointerCapture(e.pointerId); }
    if (!moved) return;
    const turn = -(e.clientX - drag.x) * degreesPerPixel();
    velocity = Math.max(-140, Math.min(140, (turn / Math.max(8, e.timeStamp - drag.time)) * 1000));
    angle += turn;
    drag.x = e.clientX; drag.time = e.timeStamp;
  });
  const release = (e) => { if (drag && e.pointerId === drag.id) { drag = null; ring.classList.remove('is-dragging'); wake(); } };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  ring.addEventListener('click', (e) => { if (moved) { e.preventDefault(); moved = false; } }, true);

  /* Hold still under the mouse, bring focused work to the centre */
  ring.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') hovering = Boolean(e.target.closest('.ring__card')); wake(); });
  ring.addEventListener('pointerleave', () => { hovering = false; wake(); });
  ring.addEventListener('focusout', () => wake());
  ring.addEventListener('focusin', (e) => {
    const card = e.target.closest('.ring__card');
    ring.scrollLeft = 0; stage.scrollLeft = 0;
    if (card && e.target.matches(':focus-visible')) { target = cards.indexOf(card) * STEP; wake(); }
  });

  seat(); show(); render(); wake();
})();

/* Process: one scroll, one stage. The sparrow flaps from pole to pole and never skips a stop.
   Extra scrolling is held only while the section is pinned, and released at both ends. */
(() => {
  const root = document.querySelector('[data-process]');
  const { TownSparrow, gsap } = window;
  if (!root || !TownSparrow || TownSparrow.calm || !gsap) return;
  root.classList.add('is-live');
  const pin = root.querySelector('.process__pin'), world = root.querySelector('.process__world'), camera = root.querySelector('[data-camera]'), sheet = world.querySelector('svg');
  const steps = [...root.querySelectorAll('.process__step')], dots = [...root.querySelectorAll('[data-goto]')];
  const poles = JSON.parse(world.dataset.poles), LAST = poles.length - 1;
  const area = camera.getBBox();
  area.y = Math.min(area.y, -40); area.height = 1100;
  sheet.setAttribute('viewBox', `${area.x} ${area.y} ${area.width} ${area.height}`);
  /* The sparrow has its own small layer above the town, so its wing beats never repaint the town */
  const plane = document.createElement('div'), air = document.createElement('div');
  plane.className = 'process__sheet'; air.className = 'process__air';
  sheet.replaceWith(plane);
  plane.append(sheet, air);
  const bird = new TownSparrow.Bird(air, { size: 112, x: poles[0].x, y: poles[0].y });
  bird.box.classList.add('scene-bird');
  let at = 0, goal = 0, moving = false, steering = 0;
  const view = { x: poles[0].x, y: poles[0].y };

  const show = (n) => {
    steps.forEach((el, i) => { el.classList.toggle('is-active', i === n); el.classList.toggle('is-past', i < n); });
    dots.forEach((el, i) => { if (i === n) el.setAttribute('aria-current', 'step'); else el.removeAttribute('aria-current'); });
    root.dataset.stage = n;
  };
  const go = async () => {
    if (moving) { if (bird.path) bird.path.time = Math.min(bird.path.time, 0.6); return; } /* hurry when the visitor is ahead */
    moving = true;
    while (at !== goal) {
      const next = at + Math.sign(goal - at), behind = Math.abs(goal - at);
      show(next);
      await bird.flyTo(poles[next].x, poles[next].y, { duration: behind > 1 ? 0.5 : 0.95, lift: 120 });
      at = next;
    }
    bird.dir = 1;
    moving = false;
  };
  show(0);

  /* The camera follows the bird. The world is drawn in its own units and scaled to the screen */
  const layout = () => {
    const b = world.getBoundingClientRect(), wide = window.innerWidth >= 1024;
    const k = Math.min(b.height / 620, wide ? 1.25 : 0.95);
    return { w: b.width, h: b.height, k, fx: wide ? 0.66 : 0.5, fy: wide ? 0.46 : 0.52 };
  };
  let size, drawn = '';
  const fit = () => { size = layout(); sheet.style.width = `${area.width * size.k}px`; sheet.style.height = `${area.height * size.k}px`; air.style.transform = `scale(${size.k}) translate(${-area.x}px,${-area.y}px)`; };
  fit();
  window.addEventListener('resize', fit);
  TownSparrow.whileVisible(root, (dt) => {
    bird.update(dt);
    const ease = Math.min(1, dt * 6.5);
    const target = bird.flying ? bird : poles[at];
    view.x += (target.x - view.x) * ease;
    view.y += (target.y - 30 - view.y) * ease;
    /* the town is one drawn sheet that slides under the window */
    const move = `translate3d(${(size.w * size.fx - (view.x - area.x) * size.k).toFixed(1)}px,${(size.h * size.fy - (view.y - area.y) * size.k).toFixed(1)}px,0)`;
    const slid = move !== drawn;
    if (slid) { drawn = move; plane.style.transform = move; }
    return slid || bird.flying;
  });

  /* Scroll position decides the goal */
  const range = () => { const top = root.getBoundingClientRect().top + window.scrollY; return { top, length: root.offsetHeight - window.innerHeight }; };
  const stageAt = (y) => { const r = range(); return Math.max(0, Math.min(LAST, Math.round(((y - r.top) / r.length) * LAST))); };
  const inside = () => { const b = root.getBoundingClientRect(); return b.top <= 2 && b.bottom >= window.innerHeight - 2; };
  const scrollToStage = (n) => {
    /* the bird leaves at once; the page catches up underneath */
    steering = performance.now() + 760;
    if (n !== goal) { goal = n; go(); }
    const r = range(), y = r.top + (r.length * n) / LAST;
    window.scrollTo({ top: y, behavior: 'smooth' });
  };
  let touched = false, holding = false, settle = 0;
  const from = { y: -1, stage: 0 };
  /* Touch: once the finger is up and the page has slowed, stand still at a stage */
  const settleSoon = () => {
    clearTimeout(settle);
    if (!touched || holding || !inside() || performance.now() < steering - 200) return;
    settle = setTimeout(() => {
      if (!inside()) return;
      const moved = window.scrollY - from.y, n = stageAt(window.scrollY);
      /* a short swipe still counts as one step */
      const next = from.y >= 0 && n === from.stage && Math.abs(moved) > 24 ? Math.max(0, Math.min(LAST, n + Math.sign(moved))) : n;
      from.y = -1;
      const r = range();
      if (Math.abs(r.top + (r.length * next) / LAST - window.scrollY) > 2) scrollToStage(next);
    }, 130);
  };
  window.addEventListener('scroll', () => {
    const n = stageAt(window.scrollY);
    if (n !== goal && (performance.now() > steering || !inside())) { goal = n; go(); }
    settleSoon();
  }, { passive: true });
  window.addEventListener('touchstart', () => {
    touched = holding = true;
    clearTimeout(settle);
    if (inside()) { from.y = window.scrollY; from.stage = stageAt(window.scrollY); } else from.y = -1;
  }, { passive: true });
  ['touchend', 'touchcancel'].forEach((type) => window.addEventListener(type, (e) => { holding = e.touches.length > 0; settleSoon(); }, { passive: true }));

  /* Wheel and trackpad: a gesture moves exactly one stage */
  let lockedUntil = 0, lastWheel = 0, lastSize = 0, current = null, wasInside = false;
  window.addEventListener('wheel', () => { touched = true; }, { passive: true });
  root.addEventListener('wheel', (e) => { /* only this section listens, the rest of the page scrolls untouched */
    if (!e.cancelable) { wasInside = false; lastWheel = performance.now(); lastSize = Math.abs(e.deltaY); return; }
    if (e.ctrlKey || Math.abs(e.deltaY) < 2) return;
    const now = performance.now(), here = inside(), down = e.deltaY > 0;
    const amount = Math.abs(e.deltaY);
    const wheel = e.deltaMode === 1 || (amount >= 60 && amount === lastSize); /* a mouse wheel turns in equal steps; trackpad momentum fades */
    const fresh = now - lastWheel > 120 || amount > lastSize * 1.6 + 8 || (wheel && wasInside);
    lastWheel = now; lastSize = amount;
    if (!here) { wasInside = false; current = null; return; }
    if (!wasInside) { /* arriving mid-gesture settles on the first or last stage; a new gesture flies on */
      wasInside = true;
      current = stageAt(window.scrollY);
      const edge = down ? 0 : LAST;
      if (Math.abs(current - edge) <= 1) { current = edge; if (!fresh) { scrollToStage(edge); lockedUntil = now + 480; } }
    }
    const next = current + (down ? 1 : -1);
    if ((next < 0 || next > LAST) && now > lockedUntil + 150 && fresh && !moving) { wasInside = false; return; } /* leave only with a new gesture, once the bird has landed */
    e.preventDefault();
    e.stopImmediatePropagation();
    if (next < 0 || next > LAST || now < lockedUntil || (!fresh && now - lockedUntil < 420)) return;
    current = next;
    lockedUntil = now + 540;
    scrollToStage(next);
  }, { passive: false });

  dots.forEach((dot, i) => dot.addEventListener('click', () => { current = i; scrollToStage(i); }));
  TownSparrow.process = { get stage() { return at; }, get goal() { return goal; } };
})();

/* Our Portfolio on the home page: like a fortune teller's bird, the sparrow goes from card to card by itself,
   pulls one out with its beak, carries it over and turns it round. Every small card already shows its project.
   Without JavaScript, or with reduced motion, all cards simply lie open in a grid. */
(() => {
  const deck = document.querySelector('[data-deck]');
  const { TownSparrow, gsap } = window;
  if (!deck || !TownSparrow || TownSparrow.calm || !gsap) return;
  const stage = deck.querySelector('.deck__stage'), cards = [...deck.querySelectorAll('.deck__card')], next = deck.querySelector('[data-deck-next]'), status = deck.querySelector('[data-deck-status]');
  const EVERY = 4600, turnOf = (c) => c.querySelector('.deck__turn');
  deck.classList.add('is-live');
  next.hidden = false;
  cards.forEach((c) => { c.querySelector('.deck__back').hidden = false; c.querySelector('.deck__face').inert = true; });

  const bird = new TownSparrow.Bird(stage, { size: window.innerWidth < 768 ? 84 : 122 });
  bird.box.classList.add('scene-bird');
  let W, H, w, h, k, slots, show, shown = -1, picking = false, carried = null, due = 500, held = 0, wanted = null;
  /* marks the place of the card that is open now */
  const slot = document.createElement('div');
  slot.className = 'deck__slot'; slot.textContent = 'Showing'; slot.setAttribute('aria-hidden', 'true');
  stage.prepend(slot);
  const mark = () => { slot.classList.toggle('is-on', shown >= 0); if (shown >= 0) slot.style.transform = `translate(${slots[shown].x}px,${slots[shown].y}px) translate(-50%,-50%) rotate(${slots[shown].turn}deg)`; };
  const hint = (n) => cards.forEach((c, i) => c.classList.toggle('is-next', i === n));
  const measure = () => {
    W = stage.clientWidth; H = stage.clientHeight; w = cards[0].offsetWidth; h = cards[0].offsetHeight;
    const wide = W >= 860, gap = wide ? 18 : 9, room = wide ? W * 0.46 : W - 28;
    k = Math.min(wide ? 0.375 : 0.34, (room - gap * 2) / 3 / w);
    const cw = w * k, ch = h * k, left = (wide ? W * 0.045 : (W - cw * 3 - gap * 2) / 2) + cw / 2, foot = H - (wide ? 40 : 20) - ch / 2, rows = Math.ceil(cards.length / 3);
    slots = cards.map((_, i) => ({ x: left + (i % 3) * (cw + gap), y: foot - (rows - 1 - Math.floor(i / 3)) * (ch + gap), turn: 0 }));
    slot.style.width = `${cw}px`; slot.style.height = `${ch}px`;
    show = wide ? { x: W * 0.755, y: H - 36 - h / 2 } : { x: W / 2, y: H - rows * (h * k + gap) - 26 - h / 2 };
  };
  const top = (i) => slots[i].y - (h * k) / 2 + 4;
  const place = () => {
    measure();
    cards.forEach((c, i) => {
      const s = i === shown ? { ...show, turn: 0 } : slots[i];
      gsap.set(c, { x: s.x - w / 2, y: s.y - h / 2, scale: i === shown ? 1 : k, rotation: s.turn, zIndex: i === shown ? 10 : i + 1 });
      gsap.set(turnOf(c), { rotationY: i === shown ? 0 : 180 });
    });
    mark();
    const p = shown < 0 ? { x: slots[1].x, y: top(1) } : { x: show.x - w * 0.22, y: show.y - h / 2 };
    bird.path = null; bird.pose(false); bird.x = p.x; bird.y = p.y; bird.dir = 1; bird.draw();
  };
  place();
  document.fonts.ready.then(() => { if (!picking) place(); });
  let width = window.innerWidth;
  window.addEventListener('resize', () => { if (window.innerWidth === width) return; width = window.innerWidth; if (!picking) place(); });

  const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });
  const back = (i) => {
    const c = cards[i], s = slots[i];
    c.classList.remove('is-shown');
    c.querySelector('.deck__face').inert = true; c.querySelector('.deck__back').disabled = false;
    gsap.to(turnOf(c), { rotationY: 180, duration: 0.55, ease: 'power2.inOut' });
    return gsap.to(c, { x: s.x - w / 2, y: s.y - h / 2, scale: k, rotation: s.turn, duration: 0.75, ease: 'power3.inOut', onComplete: () => gsap.set(c, { zIndex: i + 1 }) });
  };
  const pick = async (n, asked) => {
    if (picking) { if (asked) wanted = [n, asked]; return; }
    if (n === shown) return;
    picking = true;
    hint(n);
    const c = cards[n], old = shown;
    shown = n;
    if (old >= 0) back(old);
    /* over to the card, a good look, a tug */
    await bird.flyTo(slots[n].x - w * k * 0.2, top(n), { duration: old < 0 ? 0.7 : 0.95, lift: 70 });
    bird.dir = 1; bird.idle.wanted = 16; bird.idle.land();
    gsap.to(c, { y: '-=16', duration: 0.26, ease: 'back.out(3)' });
    await pause(320);
    TownSparrow.sound?.call(stage.getBoundingClientRect().left + bird.x, 0.5);
    gsap.set(c, { zIndex: 10 });
    hint(-1); mark();
    carried = c;
    await bird.flyTo(show.x - w * 0.22, show.y - h / 2, { duration: 1.25, lift: 90 });
    carried = null;
    bird.dir = 1;
    gsap.to(c, { x: show.x - w / 2, y: show.y - h / 2, scale: 1, rotation: 0, duration: 0.6, ease: 'back.out(1.25)' });
    await gsap.to(turnOf(c), { rotationY: 0, duration: 0.7, ease: 'power2.inOut' });
    bird.idle.sing(4);
    c.classList.add('is-shown');
    c.querySelector('.deck__face').inert = false; c.querySelector('.deck__back').disabled = true;
    if (asked) { status.textContent = `Now showing: ${c.querySelector('h3').textContent}`; if (asked === 'card') c.querySelector('a').focus({ preventScroll: true }); }
    picking = false;
    due = asked ? EVERY * 1.5 : EVERY;
    if (wanted) { const [m, by] = wanted; wanted = null; pick(m, by); }
  };
  const other = () => (shown + 1) % cards.length;
  next.addEventListener('click', () => pick(other(), 'button'));
  cards.forEach((c, i) => c.querySelector('.deck__back').addEventListener('click', () => pick(i, 'card')));
  /* pointing at the open card gives time to read it, but it never stops the show for good */
  cards.forEach((c) => { c.addEventListener('pointerenter', (e) => { held = e.pointerType === 'mouse' && c.classList.contains('is-shown') ? 8 : 0; }); c.addEventListener('pointerleave', () => { held = 0; }); });

  TownSparrow.whileVisible(stage, (dt) => {
    bird.update(dt);
    if (carried) { /* the card hangs from the beak and grows as it comes closer */
      const t = bird.path ? bird.path.t : 1, s = k + (0.62 - k) * t, dir = Math.sign(bird.turn) || 1;
      const half = (w * s) / 2 + 8, x = Math.min(W - half, Math.max(half, bird.x + dir * 78 * bird.scale));
      gsap.set(carried, { x: x - w / 2, y: bird.y - 4 * bird.scale + (h * s) / 2 - h / 2, scale: s, rotation: Math.sin(t * 9) * 5 * (1 - t) });
    }
    /* by itself, but only while the guide is here as this bird, and not while someone reads */
    const here = deck.classList.contains('is-led') || !document.documentElement.classList.contains('has-guide');
    const reading = shown >= 0 && cards[shown].contains(document.activeElement) && document.activeElement.matches(':focus-visible');
    held = Math.max(0, held - dt);
    if (here && !picking && !held && !reading) {
      due -= dt * 1000;
      if (due < 1300 && shown >= 0) hint(other()); /* shows which one comes next */
      if (due < 0) pick(other());
    }
    return bird.flying || Boolean(carried);
  });
})();

/* Hero: teams of sparrows carry our work across the page, each in its own way: by the beak, two together,
   alone, three with one pushing from behind, and one with a passenger. TEAMS below describes them.
   Point at a picture and its sparrows wait in the air; drag or swipe to move the line; Tab brings each one to the middle.
   Without JavaScript, or with reduced motion, it is an ordinary side-scrolling row. */
(() => {
  const parade = document.querySelector('[data-parade]');
  const { Sparrow } = window;
  if (!parade || !Sparrow || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const row = parade.querySelector('ul'), birds = [...row.children];
  const uri = (w, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 240" ${Sparrow.attrs}>${body}</svg>`)}")`;
  /* one wing beat, twelve drawings side by side; every bird uses the same strip */
  const light = (s) => s.replace(/(data-part="(?:near|far|tail)"[^>]*?)stroke="[^"]*" stroke-width="4"/g, '$1stroke="#f7f5f0" stroke-width="5" paint-order="stroke"');
  parade.style.setProperty('--strip', uri(2400, Array.from({ length: 12 }, (_, i) => `<g transform="translate(${i * 200 + 100} 134)">${light(Sparrow.flying('', [i / 12, 0]))}</g>`).join('')));

  /* The teams. Everything is measured in drawing units (--u). A bird's box is 200 by 240: it faces left,
     its beak is at 22,128 and its toes at 100,176. A string runs from one of those points to the card. */
  const TEAMS = [
    { name: 'beak', w: 295, h: 412, card: [0, 188, 235], birds: [[95, 0]], strings: [[117, 128, 34, 194], [117, 128, 201, 194]], grip: 117 },
    { name: 'duo', w: 370, h: 460, card: [30, 224, 310, '16 / 10'], birds: [[-12, 8, 'feet'], [172, -10, 'feet']], strings: [[88, 184, 48, 230], [88, 184, 140, 230], [272, 166, 228, 230], [272, 166, 322, 230]] },
    { name: 'solo', w: 224, h: 426, card: [0, 226, 224], birds: [[12, 0, 'feet']], strings: [[112, 176, 34, 232], [112, 176, 190, 232]], grip: 112 },
    { name: 'crew', w: 500, h: 440, card: [60, 206, 262], birds: [[62, 14], [208, -14, 'feet'], [298, 196, 'push']], strings: [[84, 142, 84, 212], [308, 162, 296, 212]] },
    { name: 'rider', w: 295, h: 412, card: [0, 188, 235], birds: [[95, 0]], strings: [[117, 128, 34, 194], [117, 128, 201, 194]], grip: 117, rider: [-4, 97] },
  ];
  /* how far each one uses the free sky beside the headline, and the free room below it: no two alike */
  const HIGH = [0.3, 0.12, 0.24, 0.08, 0.2], LOW = [0.1, 0.6, 0, 0.5, 0.3];
  const px = (n) => `calc(${n} * var(--u))`;
  const FEET = `<svg viewBox="-20 0 40 30" ${Sparrow.attrs}><path d="M-7 0L-2 24M8 0L2 24M-8 25H8" stroke="#f7f5f0" stroke-width="11"/><path d="M-7 0L-2 24M8 0L2 24M-8 25H8" stroke="${Sparrow.ORANGE}" stroke-width="5"/></svg>`;
  let made = 0;
  birds.forEach((li, i) => {
    const team = TEAMS[i % TEAMS.length], bob = li.querySelector('.carrier__bob'), load = li.querySelector('.carrier__load'), a = li.querySelector('a');
    li.classList.add(`by-${team.name}`);
    li.style.width = px(team.w); li.style.height = px(team.h);
    li.style.setProperty('--d', `${-(i * 0.83).toFixed(2)}s`);
    a.style.cssText = `left:${px(team.card[0])};top:${px(team.card[1])};width:${px(team.card[2])}`;
    if (team.card[3]) a.querySelector('.carrier__pic').style.aspectRatio = team.card[3];
    if (team.grip) { load.classList.add('is-loose'); load.style.transformOrigin = `${px(team.grip)} ${px(team.strings[0][1])}`; }
    load.insertAdjacentHTML('beforeend', `<svg class="carrier__strings" viewBox="0 0 ${team.w} ${team.h}" fill="none" stroke="#f7f5f0" stroke-width="3.5" stroke-linecap="round" aria-hidden="true"><path d="${team.strings.map((s) => `M${s[0]} ${s[1]}L${s[2]} ${s[3]}`).join('')}"/></svg>`);
    if (team.rider) load.insertAdjacentHTML('beforeend', `<div class="carrier__rider" style="left:${px(team.rider[0])};top:${px(team.rider[1])}">${Sparrow.markup('perched')}</div>`);
    bob.insertAdjacentHTML('beforeend', team.birds.map(([x, y, job = '']) => { made += 1; return `<div class="carrier__bird${job === 'push' ? ' is-pushing' : ''}" style="left:${px(x)};top:${px(y)}" aria-hidden="true"><i style="animation-duration:${(0.38 + (made % 4) * 0.045).toFixed(3)}s;animation-delay:-${(made * 0.137).toFixed(3)}s"></i>${job === 'feet' ? FEET : ''}</div>`; }).join(''));
  });
  parade.classList.add('is-live');

  const SPEED = 62; /* pixels per second */
  let trips = [], clock = 0, total = 1, time = 1, start = 0, pointed = false, focused = false, seen = true, drag = null, moved = false;
  let ahead = []; /* how far along each one is, in pixels, compared with the first */
  const seat = () => trips.forEach((a, i) => { a.currentTime = (((clock + (ahead[i] / total) * time) % time) + time) % time; });
  const read = () => { if (trips[0]?.currentTime != null) clock = Number(trips[0].currentTime); };
  const go = () => { const run = seen && !pointed && !focused && !drag; trips.forEach((a) => (run ? a.play() : a.pause())); };
  const words = [...document.querySelectorAll('.hero__title .line, .hero__text .lead, .hero .actions')];
  /* Each one flies its own way: up beside the words where the sky is free, down underneath them. */
  const lay = () => {
    read();
    const share = clock / time, wide = parade.clientWidth, room = parade.clientHeight, sizes = birds.map((li) => [li.offsetWidth, li.offsetHeight]);
    trips.forEach((a) => a.cancel());
    /* layout positions, not what is on screen: the opening animation may still be moving things */
    const stage = parade.closest('.hero__stage'), left = stage.getBoundingClientRect().left;
    const topOf = (el) => { let y = 0; for (let e = el; e && e !== stage; e = e.offsetParent) y += e.offsetTop; return y; };
    const floor = topOf(parade), sky = 6 - floor;
    const boxes = words.map((el) => { const g = document.createRange(); g.selectNodeContents(el); const r = g.getBoundingClientRect(); return { l: r.left - left - 14, r: r.right - left + 14, b: topOf(el) + el.offsetHeight - floor }; });
    start = wide + 20;
    const gap = Math.max(wide * 0.17, 90), sum = sizes.reduce((n, [w]) => n + w + gap, 0);
    total = Math.max(sum, start + Math.max(...sizes.map(([w]) => w)) + 40);
    const spare = (total - sum) / birds.length;
    let run = 0;
    ahead = sizes.map(([w], i) => { if (i) run += w + gap + spare; return run; });
    time = (total / SPEED) * 1000;
    clock = share * time;
    const STEP = 24, n = Math.ceil(total / STEP), REACH = 5;
    trips = birds.map((li, i) => {
      const [w, h] = sizes[i], low = LOW[i % LOW.length] * Math.max(0, room - h - 12);
      const X = (k) => start - (k / n) * total - Math.sin((k / n) * Math.PI * 6 + i * 2) * Math.min(20, wide * 0.014);
      const free = Array.from({ length: n + 1 }, (_, k) => { const x = X(k); return Math.max(sky, ...boxes.filter((b) => x < b.r && x + w > b.l).map((b) => Math.min(0, b.b - 6))); });
      /* the lowest ceiling nearby, then smoothed, so a curve never cuts through the words */
      const lid = free.map((_, k) => Math.max(...free.slice(Math.max(0, k - REACH), k + REACH + 1)));
      const soft = lid.map((_, k) => { const part = lid.slice(Math.max(0, k - REACH), k + REACH + 1); return part.reduce((a, b) => a + b, 0) / part.length; });
      return li.animate(soft.map((y, k) => ({ transform: `translate3d(${X(k).toFixed(1)}px,${(low * (1 - Math.min(1, y / sky)) + y * HIGH[i % HIGH.length]).toFixed(1)}px,0)` })), { duration: time, iterations: Infinity });
    });
    seat(); go();
  };
  lay();
  document.fonts.ready.then(lay);
  let width = window.innerWidth;
  window.addEventListener('resize', () => { if (window.innerWidth !== width) { width = window.innerWidth; lay(); } });

  new IntersectionObserver((list) => { seen = list[list.length - 1].isIntersecting; parade.classList.toggle('is-away', !seen); parade.querySelectorAll('video').forEach((v) => (seen ? v.play().catch(() => {}) : v.pause())); go(); }).observe(parade);
  /* listened for on the whole page, so leaving a picture is never missed */
  document.addEventListener('pointerover', (e) => {
    const on = e.pointerType === 'mouse' && Boolean(e.target.closest?.('.carrier a'));
    if (on !== pointed) { pointed = on; go(); }
  });
  document.documentElement.addEventListener('pointerleave', () => { pointed = false; go(); });
  parade.addEventListener('focusin', (e) => {
    if (!e.target.matches(':focus-visible')) return;
    const li = e.target.closest('li'), i = birds.indexOf(li);
    parade.scrollLeft = 0; row.scrollLeft = 0;
    /* fly the line forward until this one hangs in the middle */
    clock = ((start - (parade.clientWidth - li.offsetWidth) / 2) / total) * time - (ahead[i] / total) * time;
    focused = true; go(); seat();
  });
  parade.addEventListener('focusout', () => { focused = false; go(); });

  parade.addEventListener('dragstart', (e) => e.preventDefault());
  parade.addEventListener('pointerdown', (e) => { if (!e.button) { drag = { id: e.pointerId, x: e.clientX, from: e.clientX }; moved = false; } });
  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!moved && Math.abs(e.clientX - drag.from) > 6) { moved = true; read(); go(); parade.setPointerCapture(e.pointerId); }
    if (!moved) return;
    clock -= ((e.clientX - drag.x) / total) * time;
    drag.x = e.clientX;
    seat();
  });
  const drop = (e) => { if (drag && e.pointerId === drag.id) { drag = null; go(); } };
  window.addEventListener('pointerup', drop);
  window.addEventListener('pointercancel', drop);
  parade.addEventListener('click', (e) => { if (moved) { e.preventDefault(); moved = false; } }, true);
})();

/* The guide: one sparrow that shows the way. Every scroll sends it across the screen, left to right,
   then right to left on the next one, always flying forward. Wherever the page stops, it lands on a heading, button or picture close by, sits still and says which part this is.
   Where nothing is free to sit on, it brings its own twig. In the drawing and process scenes it turns into
   the bird that works there, and comes back when the scene is over.
   Built to cost nothing while scrolling: the wing beat is a strip of ready-drawn frames, and every
   flight is one ready-made path on its own layer, played by the graphics chip. The page is measured once, after it has stopped.
   Lines come from data-hint in tools/pages.mjs; "|" starts the next line. */
(() => {
  const { TownSparrow, Sparrow } = window;
  if (!TownSparrow || TownSparrow.calm) return;
  const HOLD = 3600, LAST_HOLD = 9000, SETTLE = 230; /* milliseconds */
  const root = document.documentElement;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

  /* Wing beat: twelve drawings side by side, moved one step at a time by CSS */
  const FRAMES = 12, BOX = { w: 200, h: 240 };
  const svg = (w, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${BOX.h}" ${Sparrow.attrs}>${body}</svg>`)}")`;
  const light = (s) => s.replace(/(data-part="(?:near|far|tail)"[^>]*?)stroke="[^"]*" stroke-width="4"/g, '$1stroke="#f7f5f0" stroke-width="5" paint-order="stroke"');
  const strip = svg(BOX.w * FRAMES, Array.from({ length: FRAMES }, (_, i) => `<g transform="translate(${i * BOX.w + 100} ${134 + Math.sin((i / FRAMES) * Math.PI * 2) * 4})">${light(Sparrow.flying('', [i / FRAMES, 0]))}</g>`).join(''));
  const beak = svg(BOX.w, `<g transform="translate(138 121) rotate(26 22 7)"><path d="M22 6L36 6L23 12Z" fill="${Sparrow.ORANGE}" stroke="${Sparrow.INK}" stroke-width="3"/></g>`);

  /* Sitting: the usual perched sparrow, feet 62 units below the middle of the flight, plus the twig */
  const FEET = 0.5;
  const seat = `<svg class="guide__seat" viewBox="-104 -188 200 240" ${Sparrow.attrs}><g class="guide__twig"><path d="M-62 6C-30 1 30 3 66 -3M34 1L52 14" stroke="#f7f5f0" stroke-width="13"/><path d="M-62 6C-30 1 30 3 66 -3M34 1L52 14" stroke="${Sparrow.INK}" stroke-width="7"/><path d="M52 14C64 10 72 16 74 26C62 28 54 24 52 14Z" fill="${Sparrow.ORANGE}" stroke="${Sparrow.INK}" stroke-width="3"/></g>${light(Sparrow.perched(''))}</svg>`;

  const layer = document.createElement('div');
  layer.className = 'guide';
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = `<div class="guide__at"><div class="guide__bob"><div class="guide__turn"><div class="guide__view"><i class="guide__wings"></i><i class="guide__beak"></i>${seat}</div></div></div><p class="guide__note"></p></div>`;
  document.body.append(layer);
  const $ = (c) => layer.querySelector(`.guide__${c}`);
  const body = $('at'), turn = $('turn'), wings = $('wings'), note = $('note');
  wings.style.backgroundImage = strip;
  $('beak').style.backgroundImage = beak;

  let W, H, size, phone, tall, gap = 0.62; /* tall: height of the bird that talks, gap: the room above it */
  const fit = () => {
    W = root.clientWidth; H = window.innerHeight; phone = W < 768;
    size = phone ? 62 : clamp(W * 0.07, 84, 108); /* height of a sitting sparrow; wings reach further */
    tall = size; layer.style.setProperty('--s', `${size / 125}`);
  };
  fit();

  const at = { x: -size * 2, y: H * 0.4, face: 1 };
  let trip = 0;
  let flap = null;
  const beat = (rate) => { flap ||= wings.getAnimations?.()[0]; if (flap) flap.playbackRate = rate; };
  /* A flight is a curve from here to there; it can be interrupted at any point */
  let flight = null, course = null;
  const spot = (c, t) => {
    const e = t * t * (3 - 2 * t), v = 1 - e;
    return { x: v * v * c.x0 + 2 * v * e * c.mx + e * e * c.x1, y: v * v * c.y0 + 2 * v * e * c.my + e * e * c.y1 };
  };
  const now = () => (flight && flight.playState === 'running' ? spot(course, clamp(flight.currentTime / course.ms, 0, 1)) : { x: at.x, y: at.y });
  const css = (p) => `translate3d(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px,0)`;
  const put = (x, y, ms = 0) => {
    const from = now(), lift = Math.min(110, Math.hypot(x - from.x, y - from.y) * 0.22);
    course = { x0: from.x, y0: from.y, x1: x, y1: y, mx: from.x + (x - from.x) * 0.5, my: Math.max(size, (from.y + y) / 2 - lift), ms };
    const old = flight;
    body.style.transform = css({ x, y });
    flight = ms ? body.animate(Array.from({ length: 17 }, (_, i) => ({ transform: css(spot(course, i / 16)) })), { duration: ms }) : null;
    old?.cancel();
    at.x = x; at.y = y;
  };
  const fly = (x, y, face, slow = 1) => {
    const from = now(), dx = x - from.x, dy = y - from.y, far = Math.hypot(dx, dy);
    const mine = ++trip;
    if (far < 14) { look(face, sitting ? 0 : -5); if (far) put(x, y, 160); return 0; }
    rise();
    const ms = clamp(620 + far * 0.95, 750, 1500) * slow;
    look(Math.abs(dx) > 50 ? Math.sign(dx) : face, clamp((dy / (Math.abs(dx) + 120)) * 40, -26, 24));
    beat(1.45);
    put(x, y, ms);
    setTimeout(() => { if (mine === trip) { look(face, -9); beat(1.2); } }, ms * 0.78);
    return ms;
  };
  let sitting = false, perch = null, landing = 0;
  const rise = () => { clearTimeout(landing); sitting = false; layer.classList.remove('is-sitting', 'on-twig'); };
  const sit = () => { sitting = true; layer.classList.toggle('on-twig', !perch); layer.classList.add('is-sitting'); look(at.face, 0); follow(); weigh(); };
  /* What it lands on gives way a little */
  const weigh = () => {
    const dip = [{ translate: '0 0' }, { translate: '0 7px', offset: 0.3 }, { translate: '0 -2px', offset: 0.65 }, { translate: '0 0' }], how = { duration: 420, easing: 'ease-out' };
    $('bob').animate(dip, how);
    if (sitting && perch) perch.el.animate(dip, how);
  };
  /* Clicked: a loop in the air, a few feathers and an answer */
  const REPLIES = ['Whee! Again?', 'That tickles!', 'Small bird, big tricks.', 'Did you see that?'];
  let reply = 0, looping = false;
  const trick = () => {
    if (!sitting || looping || host) return;
    looping = true;
    const r = clamp((at.y - size * 0.6) / 2, 34, size * 0.85), mine = ++talk; /* the loop stays on the screen */
    layer.classList.remove('is-sitting', 'is-talking');
    beat(1.9);
    TownSparrow.sound?.flight(at.x, 0.4, false);
    TownSparrow.feathers?.(at.x, at.y, 5);
    note.textContent = REPLIES[reply++ % REPLIES.length];
    hug(); attach();
    note.classList.add('is-on');
    shownAt = performance.now();
    index = lines.length; told.set(part, shownAt);
    setTimeout(() => { if (mine === talk) note.classList.remove('is-on'); }, 3200);
    const steps = Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return { transform: `translate(${(Math.sin(a) * r * at.face).toFixed(1)}px,${(-(1 - Math.cos(a)) * r).toFixed(1)}px) rotate(${((-a * 180) / Math.PI * at.face).toFixed(1)}deg)` }; });
    $('bob').animate(steps, { duration: 950, easing: 'cubic-bezier(.4, .1, .5, 1)' }).onfinish = () => { looping = false; beat(1); if (sitting) { layer.classList.add('is-sitting'); weigh(); } };
  };
  const look = (face, tilt) => { at.face = face; turn.style.transform = `scaleX(${face}) rotate(${tilt}deg)`; };

  /* ---- What is on screen, and where is it empty? Read once, when the page stands still ---- */
  const parts = [...document.querySelectorAll('[data-hint]')];
  const here = () => {
    let best = null, most = 0;
    parts.forEach((el) => {
      const r = el.getBoundingClientRect(), seen = Math.min(r.bottom, H) - Math.max(r.top, 0);
      const middle = r.top < H * 0.5 && r.bottom > H * 0.5 ? H : 0;
      if (seen + middle > most && seen > 0) { most = seen + middle; best = el; }
    });
    return best;
  };
  const WORDS = 'h1,h2,h3,p,li,.wire__birds span,.stairs a,dt,dd,summary,label,.label,.btn,.link,.filters button,.crew__tabs button';
  const SOLID = 'input,select,textarea,.btn,.filters button,.crew__tabs button,.header__logo,.nav,.menu-btn,.scene-bird,.flyer,.process__dots,.marquee__track,.quotes__nav,.chat__open,.find__map,.missing';
  const PICTURES = '.wall,.wire__birds .bird,.stamp,.carrier,.deck__card,.pack__art,.project__media,.panel,.mark__logo,.nest-art,.crew__panel > .bird,.tool,.wide,.case-gallery figure,.team__photo,.journey__line i';
  /* the browser keeps the list of what is in view, so nothing has to be searched for later */
  const inView = new Map(), kind = new Map();
  const watch = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) inView.set(e.target, kind.get(e.target)); else inView.delete(e.target); }), { rootMargin: '60px' });
  const enlist = (selector, type) => document.querySelectorAll(selector).forEach((el) => {
    if (layer.contains(el) || kind.has(el) || (type === 'words' && el.querySelector('p,li,h2,h3'))) return;
    kind.set(el, type); watch.observe(el);
  });
  const survey = () => { enlist(SOLID, 'solid'); enlist(PICTURES, 'picture'); enlist(WORDS, 'words'); enlist('.promise__text span', 'words'); enlist('.hatch__art,.crew__panels', 'edge'); };
  /* Text and pictures slide in from the side: count them where they will come to rest */
  const shift = (el) => { const s = el.closest('[data-sliding]'); return s ? Number(window.gsap.getProperty(s, 'x')) || 0 : 0; };
  const moved = (r, dx) => (dx ? new DOMRect(r.x - dx, r.y, r.width, r.height) : r);
  const obstacles = () => {
    const list = [], range = document.createRange();
    let owner;
    const add = (box, cost, pad) => { const r = moved(box, owner.dx); if (r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < H && r.right > 0 && r.left < W) list.push([r.left - pad, r.top - pad, r.right + pad, r.bottom + pad, cost, owner.el]); };
    inView.forEach((type, el) => {
      if (type === 'edge') return; /* only something to sit on */
      const hidden = el.closest('.crew__panel:not(.is-active), .process__step:not(.is-active), .quote:not(.is-active), .deck__card:not(.is-shown)');
      if (hidden && hidden.closest('.is-live')) return;
      owner = { el, dx: shift(el) };
      if (type === 'words') { range.selectNodeContents(el); [...range.getClientRects()].forEach((r) => add(r, 10, 6)); } else add(el.getBoundingClientRect(), type === 'solid' ? 10 : 1.2, type === 'solid' ? 4 : 0);
    });
    return list;
  };
  /* The bubble stands above, beside or below the bird */
  const bubble = (side, x, y, w, h) => {
    const k = tall;
    if (side === 'left') return [x - k * 0.72 - w, y - h * 0.8];
    if (side === 'right') return [x + k * 0.72, y - h * 0.8];
    const left = clamp(x - w * 0.5, 12, W - w - 12);
    return [left, side === 'above' ? y - k * gap - h : y + k * 0.74];
  };
  /* Places to sit: letters of a heading (tall and small letters have different heights) and the top edge of things */
  const EDGES = '.btn,.panel,.project__media,.hatch__art,.crew__panels,.mark__logo,.wide,.case-gallery figure,.stairs a,.team__photo';
  const TALL = /[A-Zbdfhijklt0-9!?]/;
  const seats = () => {
    const list = [], k = size, range = document.createRange();
    const add = (el, x, y, face = 0, tail = 0) => { if (y > k + 12 && y < H - 24 && x > k * 0.8 && x < W - k * 0.8) list.push({ el, x, y, face, tail }); };
    document.querySelectorAll('main :is(h1,h2):not([data-perch], .sr-only)').forEach((el) => {
      const box = el.getBoundingClientRect();
      const em = parseFloat(getComputedStyle(el).fontSize), letters = [];
      if (box.bottom < 0 || box.top > H || !box.width || em < 28) return;
      const dx = shift(el);
      const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let done = false;
      while (!done && texts.nextNode()) {
        const node = texts.currentNode;
        for (let i = 0; i < node.length; i += 1) {
          if (!node.data[i].trim()) continue;
          range.setStart(node, i); range.setEnd(node, i + 1);
          const r = range.getBoundingClientRect();
          if (letters.length && r.top > letters[0].t + em * 0.5) { done = true; break; }
          letters.push({ l: r.left - dx, r: r.right - dx, t: r.top, y: r.top + em * (TALL.test(node.data[i]) ? 0.284 : 0.49) });
        }
      }
      letters.forEach((a) => {
        const x = (a.l + a.r) / 2, under = letters.filter((b) => b.r > x - k * 0.1 && b.l < x + k * 0.2);
        const y = Math.min(...under.map((b) => b.y));
        /* the tail hangs a little below the feet, so it should point away from the words */
        if (under.every((b) => b.y - y < 3)) [1, -1].forEach((face) => add(el, x - k * 0.04 * face, y, face, letters.some((b) => (face > 0 ? b.r > x - k * 0.6 && b.r < x - k * 0.2 : b.l < x + k * 0.6 && b.l > x + k * 0.2)) ? 600 : 0));
      });
    });
    inView.forEach((type, el) => {
      if (!el.matches(EDGES) || el.closest('.header,.footer,[hidden]')) return;
      const r = moved(el.getBoundingClientRect(), shift(el)), inset = el.matches('.btn') ? k * 0.3 : k * 0.7;
      for (let x = r.left + inset; x <= r.right - inset; x += k * 0.5) add(el, x, r.top);
    });
    return list;
  };
  const place = (w, h) => {
    const blocks = obstacles(), right = at.x > W / 2;
    /* first choice is the side it was flying to, so the next scroll can cross the screen again */
    const near = perchIn(w, h, blocks, right);
    if (near) return near;
    const twig = free(w, h, blocks, right);
    if (twig && twig.over < 700) return twig;
    return perchIn(w, h, blocks) || free(w, h, blocks);
  };
  const perchIn = (w, h, blocks, right) => {
    const k = size;
    const clash = (l, t, r, b, own) => blocks.reduce((sum, o) => { const x = Math.min(r, o[2]) - Math.max(l, o[0]), y = Math.min(b, o[3]) - Math.max(t, o[1]); return x > 0 && y > 0 && o[5] !== own ? sum + (x * y + 260) * o[4] : sum; }, 0);
    let best = null;
    seats().forEach((s) => {
      if (!part?.contains(s.el) || (right !== undefined && right !== s.x > W / 2)) return;
      const x = s.x, y = s.y - k * FEET;
      const body = clash(x - k * 0.62, y - k * 0.36, x + k * 0.62, y + k * 0.42, s.el);
      if (body > 700) return;
      const base = body + Math.hypot(x - at.x, y - at.y) * 0.5 + Math.abs(y - H * 0.4) * 0.5 + s.tail;
      if (best && base > best.cost) return;
      ['left', 'right', 'above'].forEach((side, n) => {
        const [l, t] = bubble(side, x, y, w, h);
        if (l < 10 || l + w > W - 10 || t < 10 || t + h > H - 10) return;
        const over = clash(l, t, l + w, t + h), total = base + over + (n === 2 ? 24 : 0) + (s.face && side === (s.face > 0 ? 'left' : 'right') ? 90 : 0);
        if (over < 500 && (!best || total < best.cost)) best = { x, y, side, cost: total, el: s.el, face: s.face };
      });
    });
    return best;
  };
  /* Stay on the thing it sits on when that moves a little (a filter, an opened question) */
  const hold = (el) => { const r = moved(el.getBoundingClientRect(), shift(el)); return { el, x: r.left, y: r.top }; };
  const follow = () => {
    if (!sitting || !perch || scrolling) return;
    const r = hold(perch.el), dx = r.x - perch.x, dy = r.y - perch.y;
    if (!perch.el.isConnected || !perch.el.getClientRects().length || Math.hypot(dx, dy) > 40) { settle(); return; }
    if (Math.hypot(dx, dy) < 1) return;
    perch = r;
    put(at.x + dx, at.y + dy, 160);
  };
  const free = (w, h, blocks, right) => {
    const k = size, step = Math.max(30, k * 0.56);
    const cost = (l, t, r, b) => blocks.reduce((sum, o) => { const x = Math.min(r, o[2]) - Math.max(l, o[0]), y = Math.min(b, o[3]) - Math.max(t, o[1]); return x > 0 && y > 0 ? sum + (x * y + 260) * o[4] : sum; }, 0);
    let best = null;
    for (let y = k * 0.95; y < H - k * 0.6; y += step) {
      for (let x = k * 0.95; x < W - k * 0.85; x += step) {
        if (right !== undefined && right !== x > W / 2) continue;
        const body = cost(x - k * 0.7, y - k * 0.86, x + k * 0.62, y + k * 0.62);
        /* close by is better than far away, and the sides are better than the middle */
        const base = body + Math.hypot(x - at.x, y - at.y) * 1.1 + Math.min(x, W - x) * 1.6 + Math.abs(y - H * 0.45) * 0.5;
        if (best && base > best.cost) continue;
        ['left', 'right', 'above', 'below'].forEach((side, n) => {
          const [bl, bt] = bubble(side, x, y, w, h);
          if (bl < 10 || bl + w > W - 10 || bt < 10 || bt + h > H - 10) return;
          const words = cost(bl, bt, bl + w, bt + h), total = base + words + n * 12;
          if (!best || total < best.cost) best = { x, y, side, cost: total, over: body + words };
        });
      }
    }
    return best;
  };

  /* ---- Talking. Every line appears complete and stays long enough to read ---- */
  let part = null, lines = [], index = 0, talk = 0, shownAt = 0, side = 'left';
  const told = new Map();
  /* the room a whole set of lines needs, so the bird keeps its place while it talks */
  const sizes = new Map();
  const measure = (set) => {
    const key = set.join();
    if (sizes.has(key)) return sizes.get(key);
    note.style.visibility = 'hidden';
    const wide = note.style.width; note.style.width = '';
    const now = note.textContent, need = set.reduce((m, line) => { note.textContent = line; return { w: Math.max(m.w, note.offsetWidth), h: Math.max(m.h, note.offsetHeight) }; }, { w: 0, h: 0 });
    note.textContent = now; note.style.width = wide; note.style.visibility = '';
    sizes.set(key, need);
    return need;
  };
  /* the bubble is exactly as wide as its words */
  const hug = () => {
    note.style.width = '';
    const range = document.createRange(); range.selectNodeContents(note);
    const rows = [...range.getClientRects()], zoom = note.getBoundingClientRect().width / note.offsetWidth || 1;
    if (rows.length) note.style.width = `${Math.ceil((Math.max(...rows.map((r) => r.right)) - Math.min(...rows.map((r) => r.left))) / zoom) + (phone ? 30 : 38)}px`;
  };
  const attach = () => {
    const w = note.offsetWidth, h = note.offsetHeight, [l, t] = bubble(side, at.x, at.y, w, h);
    note.dataset.side = side;
    note.style.setProperty('--tip', `${clamp(at.x - l, 16, w - 16)}px`);
    note.style.translate = `${Math.round(l - at.x)}px ${Math.round(t - at.y)}px`;
  };
  const chatter = async (mine, count) => {
    layer.classList.add('is-talking');
    for (let i = 0; i < count && mine === talk; i += 1) { TownSparrow.sound?.word(at.x); await wait(130 + Math.random() * 110); }
    if (mine === talk) layer.classList.remove('is-talking');
  };
  const hush = () => { talk += 1; layer.classList.remove('is-talking'); note.classList.remove('is-on'); };
  const speak = async () => {
    const mine = ++talk;
    for (; index < lines.length; index += 1) {
      if (note.classList.contains('is-on')) { note.classList.remove('is-on'); await wait(180); if (mine !== talk) return; }
      note.textContent = lines[index];
      hug();
      attach();
      note.classList.add('is-on');
      if (riding) track();
      shownAt = performance.now();
      chatter(mine, clamp(Math.round(lines[index].length / 5), 3, 8));
      await wait(index === lines.length - 1 ? LAST_HOLD : HOLD);
      if (mine !== talk) return;
    }
    told.set(part, performance.now());
    note.classList.remove('is-on');
  };

  /* ---- Becoming the bird of a scene ---- */
  let scene = null, riding = false, tracking = false;
  const actor = (el) => {
    const svg = el.querySelector('.scene-bird'), b = svg.getBoundingClientRect(), k = (b.height / 340) * 125;
    const perched = svg.querySelector('[data-pose="fly"]').style.display === 'none';
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 - (perched ? k * 0.5 : 0), k, perched };
  };
  const move = (x, y) => { at.x = x; at.y = y; body.style.transform = css(at); };
  const join = (el) => {
    const from = now(), start = performance.now();
    scene = el; trip += 1;
    clearTimeout(crossing); crossing = 0;
    rise();
    perch = null;
    put(from.x, from.y);
    note.getAnimations().forEach((a) => { if (a.id === 'ride') a.cancel(); });
    side = 'above';
    if (note.classList.contains('is-on')) attach();
    beat(1.5);
    const step = () => {
      if (scene !== el) return;
      const t = Math.min(1, (performance.now() - start) / 760), e = t * t * (3 - 2 * t), to = actor(el);
      const x = from.x + (clamp(to.x, -size, W + size) - from.x) * e, y = from.y + (to.y - from.y) * e - Math.sin(t * Math.PI) * 50;
      if (Math.abs(to.x - at.x) > 20) look(Math.sign(to.x - at.x), -6);
      move(x, y);
      if (note.classList.contains('is-on')) attach();
      if (t < 1) { requestAnimationFrame(step); return; }
      riding = true;
      el.classList.add('is-led');
      layer.classList.add('is-riding');
      track();
    };
    step();
  };
  /* while it talks, the bubble stays with the working bird */
  const track = () => {
    if (tracking) return;
    tracking = true;
    let was = { x: -1e4, y: 0, line: '' };
    const step = () => {
      if (!riding || !note.classList.contains('is-on')) { tracking = false; return; }
      const p = actor(scene);
      /* standing still: look again a little later instead of on every frame */
      if (Math.abs(p.x - was.x) + Math.abs(p.y - was.y) < 0.5 && was.line === note.textContent) { setTimeout(step, scrolling ? 16 : 90); return; }
      was = { x: p.x, y: p.y, line: note.textContent };
      const h = note.offsetHeight;
      tall = p.k; gap = p.perched ? 0.6 : 0.95;
      /* above the bird, or below it when that would cover the scene's own words or leave the screen */
      const w = note.offsetWidth, texts = [...scene.querySelectorAll('h2,.draw__text p,.is-active h3,.is-active p,.deck__say h3,.deck__say p,.is-shown h3,.is-shown p')].map((el) => el.getBoundingClientRect());
      const bad = (s) => { const [l, t] = bubble(s, p.x, p.y, w, h); return (t < 12 || t + h > H - 12 ? 1 : 0) + texts.filter((r) => l < r.right && l + w > r.left && t < r.bottom && t + h > r.top).length * 2; };
      const over = { above: bad('above'), below: bad('below') };
      side = over.below < over.above ? 'below' : 'above';
      note.style.opacity = over[side] > 1 ? 0 : '';
      move(clamp(p.x, 12, W - 12), Math.max(p.y, 12 - tall * 0.74));
      attach();
      requestAnimationFrame(step);
    };
    step();
  };
  const leave = (el) => {
    if (scene !== el) return;
    const p = riding ? actor(el) : at;
    note.style.opacity = '';
    scene = null; riding = false; tall = size; gap = 0.62;
    layer.classList.remove('is-riding');
    el.classList.remove('is-led');
    hush();
    put(clamp(p.x, -size, W + size), clamp(p.y, -size, H + size));
    if (scrolling) cross(window.scrollY >= stood, true); else { clearTimeout(timer); timer = setTimeout(settle, 60); }
  };
  const stages = [...document.querySelectorAll('[data-draw],[data-process],[data-deck]')].filter((el) => el.querySelector('.scene-bird')), onStage = new Set();
  const middle = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
    if (isIntersecting) onStage.add(target); else onStage.delete(target);
    if (!alive || host) return;
    if (!isIntersecting) leave(target); else if (scene !== target) join(target);
  }), { rootMargin: '-50% 0px -50% 0px' });

  /* ---- Sitting on the chat window while it is open ---- */
  let host = null;
  const visit = (el) => {
    if (!alive) { host = el; return; }
    clearTimeout(timer); clearTimeout(crossing); crossing = 0; scrolling = false;
    if (!el) { host = null; layer.classList.remove('is-away'); onStage.forEach(join); settle(); return; }
    if (scene) leave(scene);
    clearTimeout(timer);
    host = el;
    hush();
    const left = el.offsetLeft, top = el.offsetTop, x = left + size * 0.95, y = top - size * FEET; /* where the window rests after it has opened */
    if (y < size * 0.6) { rise(); layer.classList.add('is-away'); return; } /* no room above it on small screens */
    const ms = fly(x, y, 1);
    perch = { el, x: left, y: top };
    clearTimeout(landing);
    landing = setTimeout(sit, ms);
  };
  const chirps = (n) => { if (host && sitting) chatter(++talk, n); };

  /* ---- Scrolling and stopping ---- */
  let scrolling = false, timer = 0, lastY = window.scrollY, stood = lastY, alive = false;
  let crossing = 0;
  const cross = (down, landed = sitting) => {
    const from = now();
    /* a landed bird goes to the other side; one still in the air keeps its direction */
    const right = landed || crossing ? from.x < W / 2 : at.x > W / 2;
    const x = right ? W - size * 0.95 : size * 0.95;
    const ms = fly(x, H * (down ? 0.5 : 0.36), right ? 1 : -1);
    clearTimeout(crossing);
    /* still scrolling at the far side: turn round and come back */
    crossing = setTimeout(() => { if (scrolling && !scene) cross(down); }, Math.max(ms, 200));
    side = 'above';
    carry(from, ms);
  };
  /* A line still being read rides along with the bird and never leaves the screen */
  const carry = (from, ms) => {
    note.getAnimations().forEach((a) => { if (a.id === 'ride') a.cancel(); });
    if (!note.classList.contains('is-on')) return;
    const w = note.offsetWidth, h = note.offsetHeight, a = bubble('above', from.x, from.y, w, h), b = bubble(side, at.x, at.y, w, h);
    attach();
    if (ms) note.animate(Array.from({ length: 17 }, (_, i) => { const t = i / 16, e = t * t * (3 - 2 * t), mix = (p, q) => p + (q - p) * e; return { translate: `${mix(a[0] - from.x, b[0] - at.x)}px ${mix(a[1] - from.y, b[1] - at.y)}px` }; }), { duration: ms, id: 'ride' });
  };
  const settle = () => {
    if (host) return;
    scrolling = false;
    clearTimeout(crossing); crossing = 0;
    if (document.querySelector('.nav.is-open')) return;
    const time = performance.now(), next = scene || here();
    if (!next) return;
    const changed = next !== part, silent = !note.classList.contains('is-on');
    if (changed) { part = next; lines = next.dataset.hint.split('|'); index = 0; }
    else if (silent && time - (told.get(part) || 0) > 2500) index = 0; /* stopped here again: say it again */
    if (scene) { stood = window.scrollY; if (changed || silent) talkAfter(0, silent, time); return; }
    const need = measure(lines), spot = place(need.w, need.h);
    if (!spot) return;
    side = spot.side;
    const face = spot.face || (side === 'left' ? -1 : side === 'right' ? 1 : spot.x > W / 2 ? -1 : 1);
    const from = now(), ms = fly(spot.x, spot.y, face);
    carry(from, ms);
    perch = spot.el ? hold(spot.el) : null;
    clearTimeout(landing);
    landing = setTimeout(sit, ms);
    stood = window.scrollY;
    if (ms > 900) TownSparrow.sound?.flight(spot.x, 0.3, false);
    if (silent || changed) talkAfter(ms, silent, time);
  };
  const talkAfter = (ms, silent, time) => { /* still talking: just come along */
    if (index >= lines.length) return;
    /* a line that just appeared may be read to the end before the next one replaces it */
    const left = silent ? 0 : 3000 - (time - shownAt);
    if (left <= 0) hush();
    const mine = ++talk;
    layer.classList.remove('is-talking');
    const start = () => { if (mine !== talk) return; if ((sitting || riding) && !scrolling) speak(); else setTimeout(start, 120); };
    setTimeout(start, Math.max(ms, left)); /* first land, then talk */
  };
  window.addEventListener('scroll', () => {
    if (!alive) return;
    if (host) { stood = lastY = window.scrollY; return; }
    const y = window.scrollY;
    clearTimeout(timer);
    timer = setTimeout(settle, SETTLE);
    if (!scrolling && Math.abs(y - stood) > 12) { scrolling = true; if (!scene) cross(y > lastY); }
    /* what was said stays up for its full time, even if the visitor moves on */
    if (scrolling && note.classList.contains('is-on') && performance.now() - shownAt > HOLD) hush();
    lastY = y;
  }, { passive: true });
  document.addEventListener('click', () => setTimeout(follow, 480));
  let width = window.innerWidth;
  window.addEventListener('resize', () => { if (window.innerWidth === width) return; width = window.innerWidth; fit(); sizes.clear(); clearTimeout(timer); timer = setTimeout(settle, 300); });
  document.addEventListener('visibilitychange', () => layer.classList.toggle('is-paused', document.hidden));

  TownSparrow.guide = { visit, talk: chirps, get x() { return at.x; }, get y() { return at.y; }, get size() { return size; }, get line() { return note.classList.contains('is-on') ? note.textContent : ''; }, get part() { return part; }, get riding() { return riding; }, get sitting() { return sitting; }, get perch() { return perch && perch.el; } };
  $('seat').addEventListener('click', trick);
  survey();
  root.classList.add('has-guide');
  stages.forEach((el) => middle.observe(el));
  put(at.x, at.y);
  look(1, -5);
  document.fonts.ready.then(() => setTimeout(() => { alive = true; lastY = window.scrollY; layer.classList.add('is-on'); if (host) { visit(host); return; } onStage.forEach(join); settle(); }, root.classList.contains('is-loading') ? 3700 : 1500));
})();

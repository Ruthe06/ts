/* Brings the sparrows to life.
   - .bird[data-bird]   a perched drawing that blinks, looks at the pointer, hops and chirps
   - [data-flock]       birds that fly between perches: letters ([data-perch]) and edges ([data-ledge])
                        point at them, or click near them, and the group takes off with a flutter
   TownSparrow.Bird is reused by process.js and animations.js. */
window.TownSparrow = window.TownSparrow || {};
(() => {
  const { Sparrow, TownSparrow } = window;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pointer = { x: -999, y: -999, moved: 0 };
  window.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; pointer.x = e.clientX; pointer.y = e.clientY; pointer.moved = performance.now(); }, { passive: true });

  /* While the page scrolls, everything that only decorates holds still, so scrolling gets the whole computer */
  let scrolledAt = -999;
  window.addEventListener('scroll', () => { scrolledAt = performance.now(); }, { passive: true });
  const busy = () => performance.now() - scrolledAt < 160;

  /* One shared clock. Asking for a frame makes the browser redraw, even if nothing moved, so it asks
     only as often as needed: 60 times a second while something travels (a job returns true), about
     20 times for small idle movements, and not at all when nothing is on screen. */
  const jobs = new Set();
  let timer = 0, frame = 0, last = 0;
  const tick = (now) => {
    frame = 0;
    const dt = Math.min(0.06, (now - last) / 1000 || 0.016);
    last = now;
    let fast = false;
    jobs.forEach((job) => { if (job(dt, now / 1000) === true) fast = true; });
    if (jobs.size) timer = setTimeout(ask, fast ? 9 : busy() ? 120 : 48);
  };
  const ask = () => { timer = 0; if (!frame) frame = requestAnimationFrame(tick); };
  const hurry = () => { if (timer) { clearTimeout(timer); last = performance.now() - 16; ask(); } };
  const start = (job) => { const first = !jobs.size; jobs.add(job); if (first && !timer && !frame) { last = performance.now(); ask(); } else hurry(); };
  const stop = (job) => jobs.delete(job);
  const whileVisible = (el, job, margin = '0px') => new IntersectionObserver((entries) => (entries.at(-1).isIntersecting ? start(job) : stop(job)), { rootMargin: margin }).observe(el);

  /* Write an attribute only when it changes: unchanged writes still cost a repaint */
  const put = (el, value, name = 'transform') => { if (el && el[`_${name}`] !== value) { el[`_${name}`] = value; el.setAttribute(name, value); } };

  /* Small living movements for a perched drawing */
  class Idle {
    constructor(root) {
      this.root = root;
      this.part = (n) => root.querySelector(`[data-part="${n}"]`);
      this.head = this.part('head'); this.eye = this.part('eye'); this.jaw = this.part('jaw'); this.torso = this.part('torso'); this.tail = this.part('tail'); this.arm = this.part('arm'); this.time = rand(0, 9);
      this.tilt = 0; this.wanted = 0; this.blink = rand(0.5, 4); this.next = rand(1, 4); this.hop = 0; this.chirp = 0; this.squash = 0; this.flick = 0;
    }
    jump() { this.hop = 0.001; }
    sing(times = 3) { this.chirp = times * 0.16; }
    land() { this.squash = 1; }
    update(dt, near) {
      this.next -= dt;
      if (this.next < 0) {
        const r = Math.random();
        if (r < 0.45) this.wanted = pick([-14, -8, 0, 9, 16]);
        else if (r < 0.62) this.sing(pick([2, 3]));
        else if (r < 0.78) this.flick = 1;
        else if (r < 0.9) this.jump();
        this.next = rand(0.9, 3.4);
      }
      if (near !== undefined) this.wanted = near;
      this.tilt += (this.wanted - this.tilt) * Math.min(1, dt * 14);
      put(this.head, `rotate(${this.tilt.toFixed(1)})`);
      /* The working wing: each job has its own gesture */
      if (this.arm) {
        this.time += dt;
        const t = this.time, { job, pivot } = this.arm.dataset;
        const swing = { megaphone: this.chirp > 0 ? Math.sin(t * 22) * 1.6 - 5 : Math.sin(t * 1.3) * 2.5, beret: Math.sin(t * 3.1) * 7, pencil: Math.sin(t * 5) * 5 * Math.max(0, Math.sin(t * 0.9)), crown: Math.sin(t * 1.7) * 5, glasses: Math.sin(t * 1.2) * 5, letter: Math.sin(t * 2.2) * 5 }[job] ?? Math.sin(t * 1.4) * 2.5;
        put(this.arm, `rotate(${swing.toFixed(1)} ${pivot})`);
      }
      this.blink -= dt;
      const shut = this.blink < 0.11;
      if (this.blink < 0) this.blink = rand(1.6, 5);
      put(this.eye, shut ? 'translate(0 -2.7) scale(1 .12)' : '');
      if (this.chirp > 0) { this.chirp -= dt; put(this.jaw, Math.sin(this.chirp * 40) > 0 ? 'rotate(24 22 7)' : ''); } else put(this.jaw, '');
      if (this.flick > 0) { this.flick = Math.max(0, this.flick - dt * 3.2); put(this.tail, `rotate(${(Math.sin(this.flick * 12) * 9 * this.flick).toFixed(1)} -24 -20)`); }
      if (this.hop > 0) { this.hop += dt * 3.6; if (this.hop >= 1) { this.hop = 0; this.squash = 0.7; } }
      this.squash = Math.max(0, this.squash - dt * 4.5);
      const s = Math.sin(this.squash * Math.PI) * 0.13;
      put(this.torso, `scale(${(1 + s * 0.7).toFixed(3)} ${(1 - s).toFixed(3)})`);
      return this.hop > 0 ? Math.sin(this.hop * Math.PI) * 20 : 0; /* height of the hop */
    }
  }

  /* A bird that can perch and fly. Inside an <svg> it is a group of that drawing; inside an HTML
     element it gets its own small <svg> on its own layer, so moving it never repaints the page. */
  class Bird {
    constructor(parent, { x = 0, y = 0, size = 70, prop = '', dir = 1 } = {}) {
      this.g = document.createElementNS(NS, 'g');
      this.g.innerHTML = `<g ${Sparrow.attrs}><g data-pose="perch">${Sparrow.perched(prop)}</g><g data-pose="fly">${Sparrow.flying(prop)}</g></g>`;
      if (!(parent instanceof SVGElement)) {
        this.base = size / 125;
        const side = 340 * this.base, box = document.createElementNS(NS, 'svg');
        box.setAttribute('viewBox', '-170 -170 340 340');
        box.setAttribute('class', 'flyer');
        box.style.cssText = `width:${side}px;height:${side}px;left:${-side / 2}px;top:${-side / 2}px`;
        box.append(this.g);
        parent.append(box);
        this.box = box;
      } else parent.append(this.g);
      [this.perchArt, this.flyArt] = this.g.firstElementChild.children;
      this.near = this.flyArt.querySelector('[data-part="near"]'); this.far = this.flyArt.querySelector('[data-part="far"]'); this.bar = this.flyArt.querySelector('[data-part="bar"]');
      this.idle = new Idle(this.perchArt);
      this.scale = size / 125;
      Object.assign(this, { x, y, dir, turn: dir, phase: Math.random(), glide: 0, pitch: 0, path: null, flying: false });
      this.pose(false);
      this.draw();
    }
    pose(flying) { this.flying = flying; this.perchArt.style.display = flying ? 'none' : ''; this.flyArt.style.display = flying ? '' : 'none'; }
    /* Fly along a curve to a perch. Coordinates are where the feet will stand. */
    flyTo(x, y, { duration, lift, land = true } = {}) {
      const s = this.scale, from = { x: this.x, y: this.flying ? this.y : this.y - 38 * s }, to = { x, y: land ? y - 38 * s : y };
      const dist = Math.hypot(to.x - from.x, to.y - from.y);
      const up = lift ?? clamp(dist * 0.32, 50 * s, 190);
      const c1 = { x: from.x + (to.x - from.x) * 0.22, y: Math.min(from.y, to.y) - up }, c2 = { x: from.x + (to.x - from.x) * 0.78, y: to.y - up * 0.75 };
      this.path = { p: [from, c1, c2, to], t: 0, time: duration ?? clamp(dist / 330, 0.9, 3.4), land, feet: y };
      this.x = from.x; this.y = from.y;
      this.pose(true);
      hurry();
      return new Promise((done) => { this.path.done = done; });
    }
    wings() {
      const n = Sparrow.wing(this.phase % 1, this.glide, false), r = Sparrow.wing(this.phase % 1, this.glide, true);
      this.near.setAttribute('d', n.shape); this.bar.setAttribute('d', n.bar); this.far.setAttribute('d', r.shape);
    }
    flap(dt, rate, glide = 0) {
      this.phase += dt * rate; this.glide += (glide - this.glide) * Math.min(1, dt * 8);
      this.beat = (this.beat || 0) + dt; /* feathers are redrawn 30 times a second, the flight itself stays at full rate */
      if (this.beat > 0.03) { this.beat = 0; this.wings(); }
    }
    update(dt, look) {
      let raise = 0;
      if (this.path) {
        const f = this.path;
        f.t = Math.min(1, f.t + dt / f.time);
        const u = f.t < 0.5 ? 2 * f.t * f.t * 0.7 + f.t * 0.3 : 1 - ((1 - f.t) ** 2 * 1.4 + (1 - f.t) * 0.3), v = 1 - u, [a, b, c, d] = f.p;
        const at = (k) => v * v * v * a[k] + 3 * v * v * u * b[k] + 3 * v * u * u * c[k] + u * u * u * d[k];
        const nx = at('x'), ny = at('y'), dx = nx - this.x, dy = ny - this.y;
        if (Math.abs(dx) > 0.05) this.dir = Math.sign(dx);
        const flare = f.land && f.t > 0.86;
        const angle = flare ? -30 : clamp((Math.atan2(dy, Math.abs(dx) + 0.4) * 180) / Math.PI, -42, 34);
        this.pitch += (angle - this.pitch) * Math.min(1, dt * 9);
        const climbing = dy < -0.2 || f.t < 0.22 || flare;
        this.flap(dt, climbing ? 5.6 : 3.8, !climbing && f.t > 0.5 && f.t < 0.74 && f.time > 1.3 ? 1 : 0);
        this.x = nx; this.y = ny + Math.sin(this.phase * Math.PI * 2) * 3.5 * this.scale;
        if (f.t === 1) {
          this.path = null; this.pitch = 0;
          if (f.land) { this.y = f.feet; this.pose(false); this.idle.land(); }
          f.done();
        }
      } else if (!this.flying) {
        this.rest = (this.rest || 0) + dt;
        if (this.rest > 0.045) { this.raise = this.idle.update(this.rest, look); this.rest = 0; }
        raise = this.raise || 0;
      }
      this.turn += (this.dir - this.turn) * Math.min(1, dt * 11);
      this.draw(raise);
    }
    draw(raise = 0) {
      const flip = Math.abs(this.turn) < 0.12 ? 0.12 * this.dir : this.turn;
      if (this.box) {
        const k = this.scale / this.base, move = `translate3d(${this.x.toFixed(1)}px,${(this.y - raise * this.scale).toFixed(1)}px,0) scale(${(flip * k).toFixed(3)},${k.toFixed(3)})${this.flying ? ` rotate(${this.pitch.toFixed(1)}deg)` : ''}`;
        if (move !== this.move) { this.move = move; this.box.style.transform = move; }
        return;
      }
      put(this.g, `translate(${this.x.toFixed(1)} ${(this.y - raise * this.scale).toFixed(1)}) scale(${(flip * this.scale).toFixed(3)} ${this.scale.toFixed(3)})${this.flying ? ` rotate(${this.pitch.toFixed(1)})` : ''}`);
    }
  }
  Object.assign(TownSparrow, { put, Bird, Idle, start, stop, whileVisible, calm, busy, hurry });
  if (calm) return;

  /* Perched drawings in the page */
  document.querySelectorAll('.bird[data-bird]').forEach((svg) => {
    const idle = new Idle(svg);
    svg.idle = idle;
    const lifted = [...svg.children];
    let rest = 0, height = 0;
    const panel = svg.closest('.crew__panel');
    whileVisible(svg, (step, now) => {
      if (busy() || (panel && !panel.classList.contains('is-active'))) return;
      rest += step;
      if (rest < 0.045) return;
      const dt = rest;
      rest = 0;
      let look;
      if (now * 1000 - pointer.moved < 1500) {
        const b = svg.getBoundingClientRect(), dx = pointer.x - (b.left + b.width * 0.6), dy = pointer.y - (b.top + b.height * 0.4);
        if (Math.hypot(dx, dy) < 420) look = clamp((dy / (Math.abs(dx) + 120)) * 24, -22, 22);
      }
      const h = idle.update(dt, look);
      if (h !== height) { height = h; lifted.forEach((n) => { n.style.transform = h ? `translateY(${-h}px)` : ''; }); }
    });
  });

  /* Where can a bird land? Tops of letters, measured from the font itself */
  const ruler = document.createElement('canvas').getContext('2d');
  const letterTops = (el, box) => {
    const style = getComputedStyle(el), spots = [], range = document.createRange();
    ruler.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      [...node.data].forEach((ch, i) => {
        if (/[\s.,?']/.test(ch)) return;
        range.setStart(node, i); range.setEnd(node, i + 1);
        const r = range.getBoundingClientRect(), m = ruler.measureText(ch);
        if (r.width) spots.push({ x: r.left + r.width / 2 - box.left, y: r.top + m.fontBoundingBoxAscent - m.actualBoundingBoxAscent - box.top, line: Math.round(r.top) });
      });
    }
    /* Lower lines are only free where no line sits directly above */
    const lines = [...new Set(spots.map((s) => s.line))].sort((a, b) => a - b);
    return spots.filter((s) => {
      const above = lines[lines.indexOf(s.line) - 1];
      if (above === undefined) return true;
      const xs = spots.filter((o) => o.line === above).map((o) => o.x);
      return s.x < Math.min(...xs) - 46 || s.x > Math.max(...xs) + 46;
    });
  };

  TownSparrow.letterTops = letterTops;

  /* A few loose feathers where a startled bird took off */
  const puff = (layer, x, y, k) => {
    for (let i = 0; i < 3; i += 1) {
      const f = document.createElementNS(NS, 'svg');
      f.setAttribute('class', 'puff');
      f.setAttribute('viewBox', '-8 -13 16 28');
      f.innerHTML = `<path d="M0 9C-6 3-5-6 1-11C6-5 6 3 0 9ZM0 14V-3" fill="${i % 2 ? '#17191c' : Sparrow.ORANGE}"/>`;
      layer.append(f);
      const side = rand(-46, 46) * k, drop = rand(50, 110) * k, turn = rand(-160, 160), at = (dx, dy, r) => `translate(${x + dx}px, ${y - 26 * k + dy}px) rotate(${r}deg) scale(${k})`;
      const move = f.animate([{ transform: at(0, 0, turn), opacity: 1 }, { transform: at(side, -22 * k, turn + 60), opacity: 1, offset: 0.3 }, { transform: at(side * 1.5, drop, turn + 190), opacity: 0 }], { duration: rand(1100, 1700), easing: 'ease-out' });
      move.onfinish = () => f.remove();
    }
  };

  document.querySelectorAll('[data-flock]').forEach((host) => {
    const layer = document.createElement('div');
    layer.className = 'flock';
    layer.setAttribute('aria-hidden', 'true');
    host.append(layer);
    const small = window.innerWidth < 768;
    const count = Number(small ? host.dataset.flockSmall || 2 : host.dataset.flock);
    const size = Number(host.dataset.size || 40) * (small ? 0.8 : 1);
    let W = 0, H = 0, perches = [], birds = [], ready = false;

    const measure = () => {
      const box = host.getBoundingClientRect();
      W = box.width; H = box.height;
      perches = [...host.querySelectorAll('[data-perch]')].flatMap((el) => letterTops(el, box));
      /* telephone wires: the curve is y = sag * 4t(1 - t) */
      host.querySelectorAll('[data-wire]').forEach((el) => {
        const r = el.getBoundingClientRect(), [from, sag] = el.dataset.wire.split(' ').map(Number);
        for (let x = size; x < r.width - size; x += size * 0.7) { const t = x / r.width; perches.push({ x: x + r.left - box.left, y: r.top - box.top + r.height * (from + sag * 4 * t * (1 - t)) }); }
      });
      perches = perches.filter((p) => p.x > size * 0.5 && p.x < W - size * 0.5);
    };
    const freeSpot = (bird) => {
      const box = host.getBoundingClientRect(), from = bird.spot;
      const open = perches.filter((p) => p !== from && birds.every((b) => b === bird || !b.spot || Math.hypot(b.spot.x - p.x, b.spot.y - p.y) > size * 1.15)
        && Math.hypot(pointer.x - box.left - p.x, pointer.y - box.top - p.y) > 130);
      if (!open.length) return null;
      /* an ordinary move is a short hop along the wire, away from the words */
      if (from) return pick(open.sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y)).slice(0, 5));
      /* newcomers take a place on their own side */
      const side = open.filter((p) => (p.x < W / 2) === (bird.x < W / 2));
      return pick(side.length ? side : open);
    };
    /* on a wire they come and go low along the wire, so nobody flies across the words */
    const wired = Boolean(host.querySelector('[data-wire]'));
    const travel = async (bird, scared) => {
      if (bird.busy) return;
      bird.busy = true;
      if (scared) { /* leave by the nearer side, come back a little later */
        const out = bird.x < W / 2 ? -1 : 1, x = out < 0 ? -size * 1.5 : W + size * 1.5;
        const y = wired ? bird.y - 30 : clamp(bird.y - rand(40, 160), 30, H);
        bird.spot = null;
        await bird.flyTo(x, y, { land: false, lift: wired ? 16 : 70, duration: rand(0.9, 1.4) });
        await new Promise((done) => { setTimeout(done, rand(1500, 3600)); });
      }
      const spot = freeSpot(bird);
      if (spot) { bird.spot = spot; await bird.flyTo(spot.x, spot.y, wired ? { lift: 18 } : scared ? {} : { lift: 34 }); }
      bird.wait = rand(6, 18);
      bird.busy = false;
    };
    /* One bird is startled, its neighbours follow a moment later */
    const scare = (x, y, reach) => {
      birds.filter((b) => !b.busy && !b.alarm && !b.flying).map((b) => ({ b, d: Math.hypot(x - b.x, y - b.y + size * 0.4) })).filter(({ d }) => d < reach).sort((p, q) => p.d - q.d).forEach(({ b }, i) => {
        b.alarm = true;
        setTimeout(() => {
          b.alarm = false;
          if (b.busy) return;
          TownSparrow.sound?.flight(b.x, 0.9, i < 4);
          if (i < 3) puff(layer, b.x, b.y, b.scale * 1.5);
          travel(b, true);
        }, i * rand(50, 100));
      });
    };
    const near = (e, reach) => { const box = host.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top; return birds.some((b) => !b.busy && !b.flying && Math.hypot(x - b.x, y - b.y + size * 0.4) < reach) && [x, y]; };
    window.addEventListener('click', (e) => { const p = ready && e.clientX && near(e, 150); if (p) scare(...p, 900); });
    let checked = 0;
    host.addEventListener('pointermove', (e) => {
      if (!ready || e.pointerType === 'touch' || e.timeStamp - checked < 80) return;
      checked = e.timeStamp;
      const p = near(e, size * 0.7 + 26);
      if (p) scare(...p, 420);
    }, { passive: true });

    const populate = () => {
      if (ready) return;
      ready = true;
      measure();
      birds = Array.from({ length: count }, (_, i) => {
        const left = i % 2 === 0;
        const b = new Bird(layer, { size: size * rand(0.9, 1.12), x: left ? -size * 1.5 : W + size * 1.5, y: wired && perches.length ? perches[0].y - 30 : H * 0.4, dir: left ? 1 : -1 });
        b.pose(true); b.wait = 0.2 + i * 0.3;
        return b;
      });
    };
    whileVisible(host, (dt) => {
      if (!ready) return;
      const rest = busy();
      birds.forEach((b) => {
        if (rest && !b.flying) return; /* sitting birds wait until the page is still */
        if (!b.busy && !b.alarm) { b.wait -= dt; if (b.wait < 0) travel(b, false); }
        b.update(dt);
      });
      return birds.some((b) => b.flying && b.path);
    });
    const wait = document.documentElement.classList.contains('is-loading') ? 3900 : 1700;
    new IntersectionObserver((entries, io) => { if (entries.at(-1).isIntersecting) { io.disconnect(); document.fonts.ready.then(() => setTimeout(populate, host.dataset.flockNow === undefined ? wait : 250)); } }, { threshold: 0.12 }).observe(host);
    let width = window.innerWidth;
    window.addEventListener('resize', () => {
      if (!ready || window.innerWidth === width) return;
      width = window.innerWidth;
      measure();
      birds.forEach((b) => { b.spot = null; b.wait = rand(0, 1); });
    });
  });
})();

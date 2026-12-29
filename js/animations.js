/* Scroll scenes. GSAP plays them; the browser's own observer says when. Every element is visible without this file. */
(() => {
  const { gsap, TownSparrow, Sparrow } = window;
  if (!gsap || !TownSparrow) return;
  /* Play an animation once, when its element has come `rise` percent up from the bottom of the screen */
  const when = (el, rise, motion) => {
    motion.pause();
    new IntersectionObserver((entries, io) => { if (entries.at(-1).isIntersecting) { io.disconnect(); motion.play(); } }, { rootMargin: `0px 0px -${rise}% 0px` }).observe(el);
  };
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const ease = 'power3.out';
  const loading = document.documentElement.classList.contains('is-loading');
  const calm = TownSparrow.calm;

  document.addEventListener('filtered', ({ detail }) => {
    if (calm) gsap.set(detail, { opacity: 1, y: 0 });
    else gsap.fromTo(detail, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.06, ease, overwrite: true });
  });

  /* The pencil sparrow draws one long line as the page scrolls */
  const draw = $('[data-draw]');
  if (draw) {
    const svg = $('.draw__art', draw);
    const routes = {
      wide: { box: '0 0 1600 900', d: 'M-120 300C120 120 420 120 560 300C690 470 900 470 960 320C1010 190 880 110 800 210C700 340 860 600 1090 560C1330 520 1480 330 1370 210C1280 110 1150 210 1210 350C1280 510 1500 560 1430 690C1370 800 1180 800 1010 760', size: 124 },
      tall: { box: '0 0 800 1500', d: 'M-120 260C80 120 260 110 380 210C500 310 400 430 300 370C200 300 330 130 520 160C720 190 760 380 640 520C520 640 380 560 420 460C460 380 640 440 610 620C580 760 400 820 240 760', size: 150 },
    };
    const air = document.createElement('div');
    air.className = 'draw__bird';
    svg.after(air);
    let bird, line, length, progress = calm ? 1 : 0, shape = '';
    /* points along the line, worked out once */
    let table = [];
    const STEPS = 420, point = (t) => { const i = Math.max(0, Math.min(STEPS, t * STEPS)), a = table[Math.floor(i)], b = table[Math.ceil(i)], k = i % 1; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; };
    const place = () => {
      const p = point(progress), q = point(progress + 0.004), o = point(progress - 0.004);
      line.style.strokeDashoffset = length * (1 - progress);
      const dx = q.x - o.x, dy = q.y - o.y;
      if (Math.abs(dx) > 2) bird.dir = Math.sign(dx);
      bird.wantedPitch = Math.max(-38, Math.min(34, (Math.atan2(dy, Math.abs(dx) + 4) * 180) / Math.PI));
      bird.x = p.x - bird.dir * 62 * bird.scale * 1.3; bird.y = p.y - 6;
    };
    /* the bird flies on its own layer, laid exactly over the drawing */
    const frame = () => {
      const m = svg.getScreenCTM(), b = svg.getBoundingClientRect();
      air.style.transform = `translate(${m.e - b.left}px,${m.f - b.top}px) scale(${m.a})`;
    };
    const build = () => {
      const next = window.innerWidth / window.innerHeight > 1 ? 'wide' : 'tall';
      if (next === shape) { frame(); return; }
      shape = next;
      const route = routes[shape];
      svg.setAttribute('viewBox', route.box);
      svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
      svg.innerHTML = `<path d="${route.d}" stroke="${Sparrow.ORANGE}" stroke-width="13"/>`;
      line = svg.firstElementChild;
      length = line.getTotalLength();
      table = Array.from({ length: STEPS + 1 }, (_, i) => { const { x, y } = line.getPointAtLength((length * i) / STEPS); return { x, y }; });
      line.style.strokeDasharray = length;
      air.replaceChildren();
      bird = new TownSparrow.Bird(air, { size: route.size, prop: 'pencil' });
      bird.box.classList.add('scene-bird');
      frame();
      bird.pose(true);
      bird.glide = calm ? 1 : 0;
      bird.wings();
      place(); bird.draw();
    };
    build();
    window.addEventListener('resize', build);
    if (!calm) {
      draw.classList.add('is-live');
      /* how far the section has scrolled, read only when the page moves */
      let goal = 0;
      const read = () => {
        const b = draw.getBoundingClientRect(), H = window.innerHeight;
        goal = Math.max(0, Math.min(1, (H * 0.55 - b.top) / (b.height - H * 0.45)));
        TownSparrow.hurry();
      };
      new IntersectionObserver((entries) => {
        window.removeEventListener('scroll', read);
        if (entries.at(-1).isIntersecting) window.addEventListener('scroll', read, { passive: true });
        read();
      }).observe(draw);
      TownSparrow.whileVisible(draw, (dt) => {
        const gap = goal - progress, moving = Math.abs(gap) > 0.0005;
        if (moving) { progress += gap * Math.min(1, dt * 6); place(); }
        bird.flap(dt, 3.6);
        bird.pitch += ((bird.wantedPitch || 0) - bird.pitch) * Math.min(1, dt * 8);
        bird.turn += (bird.dir - bird.turn) * Math.min(1, dt * 11);
        bird.draw();
        return moving || Math.abs(bird.dir - bird.turn) > 0.05;
      });
    }
  }
  if (calm) return;

  /* Hero */
  const hero = $('[data-hero]');
  if (hero) {
    gsap.timeline({ delay: loading ? 2.1 : 0.1 })
      .from('.hero__sun', { yPercent: 70, duration: 2, ease: 'power3.out' }, 0)
      .from('.hero__title .line', { yPercent: 115, duration: 1.2, stagger: 0.12, ease: 'power4.out' }, 0.15)
      .from('.hero__text > *', { y: 28, opacity: 0, duration: 0.9, stagger: 0.12, ease }, 0.6)
      .from('.hero__wires', { opacity: 0, duration: 0.8 }, 0.8)
      .from('[data-ring]', { yPercent: 50, opacity: 0, duration: 1.4, ease, clearProps: 'transform,opacity' }, 0.5);
  }

  /* Text and pictures come in from their own side of the page, then stay still.
     What stands in the middle takes turns: left, right, left, right. */
  const blocks = $$('main :is(.section, .stage) :is(.section-head, [data-lines], .prose, .rows, .panel, .hatch__text, .hatch__art, .crew__panels, .project, .mark__logo, .mark__notes, .origin__folds, .pair > *, .stage__grid > *, .team__list > li, .journey__line > li), .clients [data-lines]')
    .filter((el, i, all) => !el.closest('.process') && !all.some((other) => other !== el && other.contains(el)));
  const middle = blocks.map((el) => { const b = el.getBoundingClientRect(); return (b.left + b.width / 2) / window.innerWidth; });
  const far = Math.min(170, window.innerWidth * 0.14);
  let turn = 1;
  blocks.forEach((el, i) => {
    const from = middle[i] < 0.42 ? -1 : middle[i] > 0.58 ? 1 : (turn = -turn);
    el.dataset.sliding = '';
    when(el, 4, gsap.from(el, { x: from * far, duration: 1, ease, clearProps: 'transform', onComplete: () => delete el.dataset.sliding }));
  });


  /* Nest: the egg rocks, cracks and hatches */
  const nest = $('[data-hatch]');
  if (nest) {
    const chick = $('[data-chick-body]', nest), cap = $('[data-shell-top]', nest), egg = $('[data-egg]', nest), rise = { y: 408 };
    const part = (n) => $(`[data-chick="${n}"]`, nest);
    const lift = () => chick.setAttribute('transform', `translate(396 ${rise.y.toFixed(1)}) scale(1.15)`);
    cap.removeAttribute('display');
    lift();
    gsap.set($$('[data-leaf]', nest), { scale: 0, transformOrigin: '50% 100%' });
    when(nest, 45, gsap.timeline()
      .to($$('[data-leaf]', nest), { scale: 1, duration: 0.7, stagger: 0.15, ease: 'back.out(2)' }, 0)
      .to(egg, { keyframes: [{ rotation: -5, duration: 0.12 }, { rotation: 5, duration: 0.16 }, { rotation: -3, duration: 0.14 }, { rotation: 0, duration: 0.12 }], svgOrigin: '400 392' }, 0.3)
      .to(egg, { keyframes: [{ rotation: 7, duration: 0.12 }, { rotation: -8, duration: 0.16 }, { rotation: 5, duration: 0.14 }, { rotation: 0, duration: 0.12 }], svgOrigin: '400 392' }, 1.25)
      .to(cap, { y: -26, rotation: 4, duration: 0.16, svgOrigin: '400 262' }, 2.1)
      .to(cap, { x: 250, y: -170, rotation: 150, duration: 0.55, ease: 'power2.out' }, 2.3)
      .to(cap, { x: 390, y: 520, rotation: 330, duration: 0.7, ease: 'power2.in' }, 2.85)
      .to(rise, { y: 300, duration: 0.8, ease: 'back.out(2.6)', onUpdate: lift }, 2.3)
      .set(cap, { display: 'none' }, 3.6));
    /* The chick blinks, looks around and calls */
    const idle = { t: 0 };
    let slow = 0;
    TownSparrow.whileVisible(nest, (dt) => {
      idle.t += dt; slow += dt;
      if (slow < 0.05 || TownSparrow.busy()) return;
      slow = 0;
      const t = idle.t, call = t % 5 > 3.7;
      part('head').setAttribute('transform', `rotate(${(call ? -16 : Math.sin(t * 0.9) * 9).toFixed(1)})`);
      part('eye').setAttribute('transform', t % 2.7 < 0.11 ? 'translate(0 -2.7) scale(1 .12)' : '');
      part('jaw').setAttribute('transform', call && Math.sin(t * 34) > 0 ? 'rotate(26 22 7)' : '');
    });
  }

  /* Our Journey: the sparrow grows from left to right */
  $$('.journey__line').forEach((el) => when(el, 18, gsap.from($$('svg', el), { scale: 0, duration: 0.8, stagger: 0.2, delay: 0.25, ease: 'back.out(1.9)', clearProps: 'transform' })));

  /* Panels: the sun rises behind the tool, then the tool drops into place */
  $$('.panel:not(.panel--bird)').forEach((el) => {
    when(el, 12, gsap.timeline()
      .from($$('.panel__sun', el), { yPercent: 60, scale: 0.7, duration: 1.1, ease, clearProps: 'transform' }, 0)
      .from($$('.tool', el), { y: -70, rotation: -28, duration: 0.9, ease: 'back.out(1.6)', clearProps: 'transform' }, 0.12));
  });

  /* Inner page heroes: the sun comes up, the page's own artwork follows */
  if ($('.dawn')) {
    gsap.timeline({ delay: 0.05 })
      .from($$('.dawn__sun'), { yPercent: 55, duration: 1.7, ease }, 0)
      .from('.dawn__content > *', { y: 44, opacity: 0, duration: 0.9, stagger: 0.09, ease, clearProps: 'transform,opacity' }, 0.1)
      .from($$('.dawn [data-rise]'), { y: 150, opacity: 0, duration: 1.05, stagger: 0.08, ease: 'back.out(1.3)', clearProps: 'transform,opacity' }, 0.35);
  }

  $$('.sky').forEach((sky) => when(sky, 30, gsap.from($('.sky__sun', sky), { yPercent: 75, scale: 0.6, duration: 1.5, ease })));
})();

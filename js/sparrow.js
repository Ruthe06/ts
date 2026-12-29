/* The Town Sparrow character: one vector rig, drawn from the logo's three colours.
   Sparrow.markup() returns SVG for a pose. Sparrow.wing() bends a wing at the shoulder and wrist.
   Used by the page generator for still drawings and by js/flock.js for live birds. */
(() => {
  const INK = '#17191c', ORANGE = '#e85d27', WHITE = '#fff', GREY = '#55514b';
  const f = (n) => Math.round(n * 10) / 10;

  /* Wing keyframes, like an animator's key poses. Points: wrist, tip, inner feather, root.
     A flap runs up > spread > down (slow and broad), then folds on the way back up (quick and narrow). */
  const KEYS = {
    near: { up: [-10, -60, -36, -122, -56, -52, -42, -4], spread: [-20, 6, -84, 34, -66, 14, -42, 2], down: [0, 24, -14, 90, -42, 40, -38, 2], fold: [-16, -26, -92, -44, -62, -8, -40, 0], glide: [-18, -38, -78, -84, -64, -30, -42, -3], S: [8, -13] },
    far: { up: [18, -64, 22, -128, -16, -64, -24, -18], spread: [28, -36, 62, -62, 6, -42, -20, -16], down: [16, 14, 6, 68, -14, 26, -22, -8], fold: [10, -40, -40, -66, -28, -36, -24, -16], glide: [22, -46, 32, -98, -8, -50, -24, -17], S: [16, -18] },
  };
  const ORDER = ['up', 'spread', 'down', 'fold', 'up'], STOPS = [0, 0.3, 0.56, 0.8, 1];
  const mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);

  /* phase: 0..1 through one flap. glide: 0 flapping, 1 wings held open. */
  function wing(phase, glide, far) {
    const K = far ? KEYS.far : KEYS.near, S = K.S;
    let i = 0;
    while (i < 3 && phase >= STOPS[i + 1]) i++;
    const t = (phase - STOPS[i]) / (STOPS[i + 1] - STOPS[i]);
    const eased = i === 1 ? t * (2 - t) : i === 0 ? t * t * (1.6 - 0.6 * t) : t * t * (3 - 2 * t);
    const v = mix(mix(K[ORDER[i]], K[ORDER[i + 1]], eased), K.glide, glide);
    const W = [v[0], v[1]], T = [v[2], v[3]], mid = [v[4], v[5]], root = [v[6], v[7]];
    const at = (p, q, u) => mix(p, q, u);
    const lead = (p, q, bulge) => { const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, side = dy < 0 ? 1 : -1; return [(p[0] + q[0]) / 2 - (dy / l) * bulge * side * (dy < 0 ? 1 : 1), (p[1] + q[1]) / 2 + (dx / l) * bulge * side]; };
    const l1 = lead(S, W, 6), l2 = lead(W, T, 8);
    let d = `M${f(S[0])} ${f(S[1])}Q${f(l1[0])} ${f(l1[1])} ${f(W[0])} ${f(W[1])}Q${f(l2[0])} ${f(l2[1])} ${f(T[0])} ${f(T[1])}`;
    const edge = [T, at(T, mid, 0.34), at(T, mid, 0.68), mid, at(mid, root, 0.5), root];
    for (let n = 1; n < edge.length; n++) {
      const p = edge[n - 1], q = edge[n], c = at(p, q, 0.6);
      const ox = c[0] - (S[0] * 0.4 + W[0] * 0.6), oy = c[1] - (S[1] * 0.4 + W[1] * 0.6), l = Math.hypot(ox, oy) || 1;
      d += `Q${f(c[0] + (ox / l) * 12)} ${f(c[1] + (oy / l) * 12)} ${f(q[0])} ${f(q[1])}`;
    }
    const b0 = at(S, root, 0.42), b1 = at(W, mid, 0.4), b2 = at(b1, at(T, mid, 0.3), 0.5);
    return { shape: `${d}Z`, bar: `M${f(b0[0])} ${f(b0[1])}Q${f(b1[0] + 3)} ${f(b1[1])} ${f(b2[0])} ${f(b2[1])}` };
  }

  /* Accessories sit in head space (centre of the head is 0,0) or body space */
  const wear = {
    crown: { head: `<path d="M-19 -23L-22 -45L-10 -34L-1 -49L8 -34L20 -44L16 -22Q-2 -29 -19 -23Z" fill="${ORANGE}" stroke="${INK}" stroke-width="4"/>` },
    beret: { head: `<path d="M-27 -15C-36 -38 2 -49 21 -31C29 -23 22 -17 16 -18C2 -25 -14 -22 -27 -15Z" fill="${INK}"/><path d="M0 -38L3 -47" stroke="${INK}" stroke-width="5"/>` },
    glasses: { head: `<circle cx="12" cy="-3" r="11" fill="#fff" fill-opacity=".25" stroke="${INK}" stroke-width="4"/><path d="M1 -4L-22 -8M23 -4L28 -4" stroke="${INK}" stroke-width="4"/>` },
    megaphone: { head: `<path d="M27 0L58 -20V26L27 10Z" fill="${ORANGE}" stroke="${INK}" stroke-width="4"/><path d="M58 -22V28" stroke="${INK}" stroke-width="8"/>` },
    camera: { body: `<path d="M-6 -56L30 -36M40 -58L30 -36" stroke="${INK}" stroke-width="3"/><rect x="14" y="-40" width="38" height="26" rx="5" fill="${INK}"/><circle cx="33" cy="-27" r="8" fill="${WHITE}"/><circle cx="33" cy="-27" r="3.5" fill="${ORANGE}"/><rect x="22" y="-45" width="12" height="7" rx="2" fill="${INK}"/>` },
    headphones: { head: `<path d="M-9 0C-13 -16 -9 -27 1 -31" fill="none" stroke="${INK}" stroke-width="7"/><rect x="-16" y="-6" width="17" height="23" rx="8" fill="${ORANGE}" stroke="${INK}" stroke-width="4"/>` },
    pencil: { head: `<g transform="translate(34 5) rotate(24)"><path d="M-20 -4H26L36 1L26 6H-20Z" fill="${ORANGE}" stroke="${INK}" stroke-width="3.5"/><path d="M30 -2L36 1L30 4Z" fill="${INK}"/></g>` },
    letter: { head: `<g transform="translate(46 12) rotate(-6)"><rect x="-18" y="-6" width="44" height="30" rx="2" fill="${WHITE}" stroke="${INK}" stroke-width="4"/><path d="M-17 -4L4 11L25 -4" fill="none" stroke="${INK}" stroke-width="3.5"/><circle cx="4" cy="11" r="4.5" fill="${ORANGE}"/></g>` },
  };

  /* Work held in a wing. The wing is the hand: shoulder S, elbow E, hand H; three feathers close around the handle */
  const deg = Math.PI / 180, out = `stroke="${INK}" stroke-width="4"`;
  const blade = (x, y, angle, len, w) => {
    const c = Math.cos(angle), s = Math.sin(angle), p = (u, v) => `${f(x + c * u - s * v)} ${f(y + s * u + c * v)}`;
    return `M${p(0, -w * 0.6)}C${p(len * 0.5, -w)} ${p(len, -w)} ${p(len, 0)}C${p(len, w)} ${p(len * 0.5, w)} ${p(0, w * 0.6)}Z`;
  };
  const jobs = {
    crown: { E: [20, -18], H: [62, -34], turn: -55, item: `<g transform="translate(62 -28)">${[INK, '#8b857d', WHITE, ORANGE].map((c, n) => `<g transform="rotate(${-8 + n * 24})"><rect x="-8.5" y="-56" width="17" height="62" rx="2" fill="${WHITE}" stroke="${INK}" stroke-width="3.5"/><rect x="-4.5" y="-52" width="9" height="34" fill="${c}"${c === WHITE ? ` stroke="${INK}" stroke-width="1.5"` : ''}/></g>`).join('')}</g>` },
    beret: { E: [18, -20], H: [60, -42], turn: -50, item: `<g transform="translate(60 -42) rotate(24)" ${out}><path d="M-3.5 26V-16H3.500V26Q0 32 -3.5 26Z" fill="${ORANGE}"/><path d="M-5 -16V-27H5V-16Z" fill="${WHITE}"/><path d="M-6 -27C-9 -40 -1 -45 1 -56C8 -44 9 -37 6 -27Z" fill="${INK}"/></g>` },
    glasses: { E: [22, -18], H: [66, -36], turn: -75, item: `<g transform="translate(78 -72) rotate(18)"><path d="M0 22V56" ${out} stroke-width="11"/><path d="M0 24V54" stroke="${ORANGE}" stroke-width="5"/><circle r="22" fill="${WHITE}" ${out} stroke-width="13"/><circle r="22" stroke="${ORANGE}" stroke-width="6"/><path d="M-6 -6L-12 0L-6 6M6 -6L12 0L6 6" ${out} stroke-width="3.5"/></g>` },
    megaphone: { E: [24, -20], H: [74, -46], turn: -78, item: `<g transform="translate(69 -70) rotate(-8)"><g class="fx-wave" stroke="${INK}" stroke-width="4.5"><path d="M54 -12Q61 0 54 12"/><path d="M63 -19Q74 0 63 19"/></g><path d="M8 6L6 25H15L17 8Z" fill="${INK}" ${out}/><path d="M-6 -8H6V8H-6Z" fill="${INK}" ${out}/><path d="M6 -8L42 -27V27L6 8Z" fill="${ORANGE}" ${out}/><path d="M42 -29V29" stroke="${INK}" stroke-width="9"/><path d="M42 -27V27" stroke="${WHITE}" stroke-width="3"/></g>` },
    camera: { E: [22, -20], H: [64, -46], turn: -100, item: `<g transform="translate(76 -68)"><path class="fx-flash" d="M-10 -34L-15 -47M0 -36V-51M10 -34L15 -47" stroke="${INK}" stroke-width="4.5"/><path d="M-9 -18V-28H9V-18" fill="${WHITE}" ${out}/><rect x="-25" y="-19" width="50" height="37" rx="5" fill="${WHITE}" ${out}/><path d="M-23 -9H23V8H-23Z" fill="${INK}"/><circle cx="4" cy="0" r="13" fill="${ORANGE}" ${out}/><circle cx="4" cy="0" r="5" fill="${INK}"/><circle cx="7" cy="-4" r="2.5" fill="${WHITE}"/></g>` },
    headphones: { E: [22, -18], H: [68, -42], turn: -95, item: `<g transform="translate(74 -72)" ${out}><path d="M-2 14V34" stroke-width="11"/><circle cx="-10" cy="-27" r="12" fill="${WHITE}"/><circle cx="16" cy="-29" r="14" fill="${WHITE}"/><circle cx="-10" cy="-27" r="3" fill="${INK}"/><circle cx="16" cy="-29" r="3.5" fill="${INK}"/><path d="M26 -6L44 -14V13L26 5Z" fill="${WHITE}"/><rect x="-22" y="-16" width="49" height="31" rx="4" fill="${ORANGE}"/><path d="M-14 -5H4" stroke-width="5"/><circle class="fx-rec" cx="17" cy="-6" r="4" fill="${WHITE}" stroke="none"/></g>` },
    pencil: { E: [18, -20], H: [60, -42], turn: -50, item: `<g transform="translate(60 -42) rotate(28)" ${out}><path d="M-6 -42H6V18L0 32L-6 18Z" fill="${ORANGE}"/><path d="M-6 -42V-52Q0 -57 6 -52V-42Z" fill="${WHITE}"/><path d="M-2 27L0 32L2 27Z" fill="${INK}"/></g>` },
    letter: { E: [18, -18], H: [60, -38], turn: -40, item: `<g transform="translate(78 -54) rotate(-8)"><rect x="-26" y="-18" width="54" height="38" rx="2" fill="${WHITE}" ${out}/><path d="M-25 -16L1 5L27 -16" ${out}/><circle cx="1" cy="5" r="6" fill="${ORANGE}"/></g>` },
  };
  const SHOULDER = [-10, -56];
  function hand({ E, H, turn, item }, prop) {
    const S = SHOULDER, pt = (t) => { const v = 1 - t; return [v * v * S[0] + 2 * v * t * E[0] + t * t * H[0], v * v * S[1] + 2 * v * t * E[1] + t * t * H[1]]; };
    const dir = (t) => { const v = 1 - t; return Math.atan2(2 * v * (E[1] - S[1]) + 2 * t * (H[1] - E[1]), 2 * v * (E[0] - S[0]) + 2 * t * (H[0] - E[0])); };
    let feathers = '';
    for (let n = 0; n < 5; n++) { const t = 0.07 + n * 0.16, [x, y] = pt(t); feathers += blade(x, y, dir(t) + (100 - n * 5) * deg, 28 - n * 3.4, 7); }
    const a = [], b = [];
    for (let n = 0; n <= 8; n++) { const t = n / 8, [x, y] = pt(t), d = dir(t), w = 11 - t * 6; a.push(`${f(x + Math.sin(d) * w)} ${f(y - Math.cos(d) * w)}`); b.unshift(`${f(x - Math.sin(d) * w)} ${f(y + Math.cos(d) * w)}`); }
    const p = pt(0.1), q = pt(0.36), r = pt(0.62), c = [2 * q[0] - (p[0] + r[0]) / 2, 2 * q[1] - (p[1] + r[1]) / 2];
    const grip = [-1, 0, 1].map((n) => `<path d="${blade(H[0] - Math.sin(turn * deg) * n * 6.5, H[1] + Math.cos(turn * deg) * n * 6.5, (turn + n * 9) * deg, 15 - Math.abs(n) * 2, 4)}" fill="${INK}" stroke="${WHITE}" stroke-width="1.8"/>`).join('');
    return `<g data-part="arm" data-job="${prop}" data-pivot="${S.join(' ')}">${item}<path data-part="sleeve" d="${feathers}M${S[0] - 12} ${S[1]}a12 12 0 1 1 24 0a12 12 0 1 1 -24 0ZM${a.join('L')}L${b.join('L')}Z" fill="${INK}" stroke="${INK}" stroke-width="4"/><path d="M${f(p[0])} ${f(p[1])}Q${f(c[0])} ${f(c[1])} ${f(r[0])} ${f(r[1])}" stroke="${ORANGE}" stroke-width="6"/>${grip}</g>`;
  }
  /* These stay on the head; everything else is held */
  const worn = ['crown', 'beret', 'glasses', 'headphones'];

  const head = (prop) => `<g data-part="head"><circle r="25" fill="${WHITE}"/>
<path d="M24 -8C20 -30 -20 -34 -25 -4C-26 4 -22 14 -17 18C-13 8 -13 -2 -2 -5C8 -7 16 -5 24 -8Z" fill="${ORANGE}"/>
<path d="M23 7C24 20 15 27 5 24C6 13 13 8 23 7Z" fill="${INK}"/>
<path d="M22 6L36 6L23 12Z" fill="${ORANGE}" stroke="${INK}" stroke-width="3" data-part="jaw"/>
<path d="M22 -7L43 3L22 8Z" fill="${ORANGE}" stroke="${INK}" stroke-width="3"/>
<g data-part="eye"><circle cx="12" cy="-3" r="6" fill="${INK}"/><circle cx="14" cy="-5.2" r="2" fill="${WHITE}"/></g>
${prop && wear[prop]?.head ? wear[prop].head : ''}</g>`;

  function perched(prop) {
    const job = jobs[prop];
    const body = 'M-38 -20C-42 -52 -22 -82 8 -84C36 -84 44 -58 38 -36C32 -14 10 -7 -8 -9C-24 -10 -36 -10 -38 -20Z';
    return `<g data-part="legs" stroke="${ORANGE}" stroke-width="4" fill="none"><path d="M-3 -10L-1 -1M-9 0H8M13 -12L15 -1M7 0H24"/></g>
<g data-part="torso"><path data-part="tail" d="M-26 -30L-76 -4L-70 9L-22 -10Z" fill="${INK}" stroke="${INK}" stroke-width="4"/>
<path d="${body}" stroke="${INK}" stroke-width="8"/><circle cx="17" cy="-77" r="25" stroke="${INK}" stroke-width="8"/>
<path d="${body}" fill="${WHITE}"/>
${job ? '' : `<g data-part="fold"><path d="M-10 -62C10 -60 15 -38 -2 -26C-18 -16 -42 -14 -62 -4C-54 -26 -36 -60 -10 -62Z" fill="${INK}"/><path d="M-9 -49C-20 -46 -28 -36 -33 -26" stroke="${ORANGE}" stroke-width="6" fill="none"/></g>`}
<g transform="translate(17 -77)">${head(!job || worn.includes(prop) ? prop : '')}</g>${job ? hand(job, prop) : ''}</g>`;
  }

  function flying(prop, pose = [0, 0.35]) {
    const n = wing(...pose, false), r = wing(...pose, true);
    const body = 'M46 6C34 27 2 28 -42 2C-30 -20 8 -33 34 -27Z';
    return `<path data-part="far" d="${r.shape}" fill="${GREY}" stroke="${INK}" stroke-width="4"/>
<path data-part="tail" d="M-30 -8L-76 -14L-80 -2L-73 10L-28 9Z" fill="${INK}" stroke="${INK}" stroke-width="4"/>
<path d="${body}" stroke="${INK}" stroke-width="8"/><circle cx="38" cy="-13" r="25" stroke="${INK}" stroke-width="8"/>
<path d="${body}" fill="${WHITE}"/><g transform="translate(38 -13)">${head(prop)}</g>
<path data-part="near" d="${n.shape}" fill="${INK}" stroke="${INK}" stroke-width="4"/><path data-part="bar" d="${n.bar}" stroke="${ORANGE}" stroke-width="6" fill="none"/>`;
  }

  const attrs = 'fill="none" stroke-linecap="round" stroke-linejoin="round"';
  /* Wing beats repeat, so each drawn position is kept and reused */
  const drawn = new Map();
  const beat = (phase, glide, far) => {
    const p = Math.round(phase * 36) % 36, g = Math.round(glide * 6), key = p * 100 + g * 2 + (far ? 1 : 0);
    if (!drawn.has(key)) drawn.set(key, wing(p / 36, g / 6, far));
    return drawn.get(key);
  };
  globalThis.Sparrow = {
    INK, ORANGE, WHITE, wing: beat, tool: (prop) => jobs[prop].item, perched, flying, attrs,
    /* A still drawing. The perched bird stands on the bottom edge of its box. */
    markup(kind = 'perched', prop = '', cls = '') {
      const box = kind === 'perched' ? (jobs[prop] ? '-82 -134 234 136' : '-82 -134 164 136') : '-120 -130 240 260';
      return `<svg class="bird ${cls}" viewBox="${box}" preserveAspectRatio="xMidYMax meet" ${attrs} aria-hidden="true"${kind === 'perched' ? ` data-bird="${prop}"` : ''}><g>${kind === 'perched' ? perched(prop) : flying(prop)}</g></svg>`;
    },
  };
})();

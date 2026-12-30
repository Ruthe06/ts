// Vector scenes drawn around the sparrow character in js/sparrow.js.
import '../js/sparrow.js';
const { Sparrow } = globalThis;
const { INK, ORANGE, WHITE } = Sparrow;
const BEIGE = '#eee8dd', IVORY = '#f7f5f0', TAN = '#d8cbb4';

export const bird = (prop = '', cls = '') => Sparrow.markup('perched', prop, cls);
export const flyer = (prop = '', cls = '') => Sparrow.markup('flying', prop, cls);
export const crew = { branding: 'crown', 'creative-design': 'beret', 'web-development': 'glasses', 'digital-marketing': 'megaphone', 'content-creation': 'camera', 'video-production': 'headphones' };

/** The tool a sparrow holds, on its own as large artwork. */
const frames = { crown: '41 -90 80 77', beret: '37 -101 58 93', glasses: '44 -106 70 98', megaphone: '54 -113 92 78', camera: '46 -124 60 79', headphones: '47 -120 76 87', pencil: '35 -98 61 92', letter: '45 -81 69 55' };
export const tool = (prop) => `<svg class="tool" viewBox="${frames[prop]}" ${Sparrow.attrs} aria-hidden="true">${Sparrow.tool(prop).replace(/stroke-width="4"( stroke-width="\d+")/g, '$1')}</svg>`;

/** A flat colour panel: a sun with one tool in front of it. */
export const panel = (tone, prop, cls = '') => `<div class="panel panel--${tone} ${cls}"><div class="panel__sun"></div>${tool(prop)}</div>`;

export const plume = (cls = '', tone = ORANGE) => `<svg class="plume-mark ${cls}" viewBox="0 0 40 120" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 4C38 22 38 58 27 84L31 88L24 90L20 98C6 84 2 66 6 58L2 52L8 46C6 30 10 14 20 4Z" fill="${tone}"/><path d="M21 22C22 52 21 84 17 116" stroke="${INK}" stroke-width="3"/></svg>`;

/** Nest on a branch, with an egg that js/animations.js hatches. Without motion the chick is already out. */
const twigs = (() => {
  let seed = 11; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let out = '';
  for (let i = 0; i < 34; i++) {
    const t = i / 33, y = 318 + t * 118, half = 214 - t * t * 118, x0 = 400 - half * (0.82 + r() * 0.3), x1 = 400 + half * (0.82 + r() * 0.3), sag = 26 + r() * 34;
    out += `<path d="M${x0 | 0} ${(y - 14 + r() * 26) | 0}Q400 ${(y + sag) | 0} ${x1 | 0} ${(y - 14 + r() * 26) | 0}" stroke="${[INK, '#55514b', '#8b857d', ORANGE, INK, '#55514b', '#8b857d'][i % 7]}" stroke-width="${(4 + r() * 5).toFixed(1)}"/>`;
  }
  return out;
})();
const chick = Sparrow.perched('').replace(/data-part="/g, 'data-chick="');
export const nestScene = () => `<svg class="nest-art" viewBox="0 0 900 640" fill="none" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="A baby sparrow hatching from an egg in a nest" data-hatch>
<path d="M900 420C760 452 660 440 560 462C420 492 250 476 96 520" stroke="${INK}" stroke-width="20"/><path d="M250 486C196 526 176 560 170 604M640 448C700 494 716 530 716 580" stroke="${INK}" stroke-width="11"/>
<g data-leaf><path d="M170 604C130 588 122 552 134 530C164 540 178 570 170 604Z" fill="${ORANGE}"/></g><g data-leaf><path d="M716 580C688 560 682 526 700 500C728 520 736 552 716 580Z" fill="${ORANGE}"/></g><g data-leaf><path d="M96 520C60 520 38 496 36 470C70 472 96 490 96 520Z" fill="${ORANGE}"/></g>
<path d="M196 318Q400 262 604 318L590 350H210Z" fill="#55514b"/>
<g data-egg><g data-chick-body transform="translate(396 300) scale(1.15)">${chick}</g>
<path data-shell-base d="M306 262L328 284L350 260L374 288L400 262L426 288L450 260L472 284L494 262C500 336 462 392 400 392C338 392 300 336 306 262Z" fill="${WHITE}" stroke="${INK}" stroke-width="8"/>
<path data-shell-top display="none" d="M306 262C314 178 356 126 400 126C444 126 486 178 494 262L472 284L450 260L426 288L400 262L374 288L350 260L328 284Z" fill="${WHITE}" stroke="${INK}" stroke-width="8"/>
<g data-spots fill="${ORANGE}"><circle cx="352" cy="318" r="9"/><circle cx="440" cy="336" r="12"/><circle cx="392" cy="350" r="6"/></g></g>
${twigs}</svg>`;

/** Five small drawings for "Our Journey": egg, hatching, feather, perched, flying. */
const SHELL = 'M306 262L328 284L350 260L374 288L400 262L426 288L450 260L472 284L494 262';
const shell = (d) => `<path d="${d}" fill="${WHITE}" stroke="${INK}" stroke-width="9"/><g fill="${ORANGE}"><circle cx="352" cy="318" r="9"/><circle cx="440" cy="336" r="12"/><circle cx="392" cy="350" r="6"/></g>`;
const eggBox = (body) => `<svg viewBox="270 112 260 294" ${Sparrow.attrs} aria-hidden="true">${body}</svg>`;
export const growth = () => [
  eggBox(shell('M400 126C462 126 500 208 500 280C500 350 460 392 400 392C340 392 300 350 300 280C300 208 338 126 400 126Z')),
  eggBox(`<g transform="translate(396 300) scale(1.15)">${Sparrow.perched('')}</g>${shell(`${SHELL}C500 336 462 392 400 392C338 392 300 336 306 262Z`)}`),
  plume(),
  Sparrow.markup('perched', '').replace(' data-bird=""', ''),
  flyer(''),
];

/** Town poles for the process scene. Pole tops are the perches. */
export const poles = [0, 1, 2, 3, 4].map((i) => ({ x: 300 + i * 760, y: 420 - i * 74 }));
const house = (x, y, w, h, wall, roof, lit) => `<g stroke="${INK}" stroke-width="5"><rect x="${x}" y="${y - h}" width="${w}" height="${h + 500}" fill="${wall}"/><path d="M${x - 16} ${y - h}L${x + w / 2} ${y - h - w * 0.42}L${x + w + 16} ${y - h}Z" fill="${roof}"/><rect x="${x + w * 0.2}" y="${y - h + 26}" width="${w * 0.22}" height="34" fill="${lit}"/><rect x="${x + w * 0.58}" y="${y - h + 26}" width="${w * 0.22}" height="34" fill="${lit}"/></g>`;
export const town = () => {
  let s = `<circle class="process__sun" cx="${poles[4].x + 40}" cy="${poles[4].y + 60}" r="250" fill="${IVORY}"/>`;
  poles.slice(0, 4).forEach((p, i) => {
    const g = p.y + 300;
    s += house(p.x + 190, g - 10, 130, 46, IVORY, ORANGE, INK) + house(p.x + 345, g - 26, 96, 92, WHITE, INK, ORANGE) + (i % 2 ? house(p.x + 480, g - 40, 150, 38, IVORY, INK, INK) : house(p.x + 474, g - 40, 118, 64, IVORY, ORANGE, INK));
  });
  const ends = [-62, 62];
  poles.forEach((p, i) => {
    const q = poles[i + 1] ?? { x: p.x + 760, y: p.y - 74 }, o = i ? null : { x: p.x - 760, y: p.y + 74 };
    ends.forEach((e) => {
      s += `<path d="M${p.x + e} ${p.y + 40}Q${(p.x + q.x) / 2 + e} ${(p.y + q.y) / 2 + 140} ${q.x + e} ${q.y + 40}" stroke="${INK}" stroke-width="3"/>`;
      if (o) s += `<path d="M${p.x + e} ${p.y + 40}Q${(p.x + o.x) / 2 + e} ${(p.y + o.y) / 2 + 140} ${o.x + e} ${o.y + 40}" stroke="${INK}" stroke-width="3"/>`;
    });
    s += `<path d="M${p.x} ${p.y + 5}V${p.y + 900}" stroke="${INK}" stroke-width="16"/><path d="M${p.x - 72} ${p.y + 56}H${p.x + 72}" stroke="${INK}" stroke-width="11"/><path d="M${p.x - 62} ${p.y + 42}v12M${p.x + 62} ${p.y + 42}v12" stroke="${ORANGE}" stroke-width="13"/>`;
  });
  return s;
};

/** The town at sunrise, for the About page: a street of small houses. */
export const street = () => {
  const row = [[-30, 210, 120, IVORY, ORANGE, INK], [205, 150, 196, WHITE, '#55514b', ORANGE], [380, 250, 92, BEIGE, INK, INK], [660, 170, 156, ORANGE, IVORY, INK], [856, 220, 104, IVORY, '#55514b', ORANGE], [1102, 140, 212, WHITE, ORANGE, INK], [1268, 236, 128, BEIGE, INK, ORANGE], [1530, 170, 170, IVORY, ORANGE, INK]];
  return `<svg viewBox="0 0 1600 430" preserveAspectRatio="xMidYMax slice" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${row.map(([x, w, h, ...c]) => house(x, 430, w, h, ...c)).join('')}</svg>`;
};

/** A town seen from above, shown on the contact page until the real address is known. */
export const plan = () => {
  const roads = 'M-20 130H1620M-20 420H1620M240 -20V620M620 -20V620M1010 -20V620M1390 -20V620M-20 620C300 520 520 330 760 280S1300 160 1640 -30';
  const blocks = [[60, 180, 130, 90], [300, 30, 120, 60], [470, 180, 100, 70], [300, 480, 220, 80], [690, 30, 230, 60], [880, 470, 90, 90], [1070, 220, 210, 70], [1080, 480, 130, 80], [1240, 340, 110, 50], [1450, 190, 110, 130], [1450, 470, 110, 90], [60, 460, 120, 100]];
  return `<svg viewBox="0 0 1600 600" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true"><rect width="1600" height="600" fill="${BEIGE}"/><circle cx="430" cy="290" r="76" fill="${ORANGE}" opacity=".3"/><path d="${roads}" stroke="${IVORY}" stroke-width="34"/>${blocks.map(([x, y, w, h], i) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${i % 3 ? '#e0d5c2' : TAN}"/>`).join('')}</svg>`;
};

/* ---- Posters used as portfolio artwork and in the hero ring (rendered to images) ---- */
const place = (kind, prop, x, y, k, flip = 1, pose) => `<g transform="translate(${x} ${y}) scale(${k * flip} ${k})" ${Sparrow.attrs}>${kind === 'fly' ? Sparrow.flying(prop, pose) : Sparrow.perched(prop)}</g>`;
export const posters = {
  'poster-flight': `<rect width="1600" height="1200" fill="${INK}"/><circle cx="800" cy="600" r="410" fill="${ORANGE}"/>${place('fly', '', 800, 690, 4.1, 1, [0.02, 0.1])}`,
  'poster-crew': (() => { let s = `<rect width="1600" height="1200" fill="${INK}"/>`; const p = ['crown', '', 'beret', 'camera', 'glasses', 'headphones', '', 'pencil', 'letter']; for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) { const ox = 150 + x * 270 + (y % 2) * -60; s += `<circle cx="${ox}" cy="${150 + y * 235}" r="98" fill="${(x + y) % 2 ? ORANGE : BEIGE}"/>${place('perch', p[(x * 2 + y * 3) % 9], ox, 205 + y * 235, 1.05, (x + y) % 3 ? 1 : -1)}`; } return s; })(),
  'poster-wire': `<rect width="1600" height="1200" fill="${IVORY}"/><circle cx="800" cy="1200" r="520" fill="${ORANGE}"/><g fill="none" stroke="${INK}" stroke-width="8"><path d="M0 470Q800 640 1600 470M0 760Q800 930 1600 760"/></g>${place('perch', '', 560, 549, 1.9)}${place('perch', '', 850, 555, 1.9, -1)}${place('perch', 'crown', 700, 844, 1.9)}${place('perch', '', 1010, 841, 1.9, -1)}`,
  'poster-nest': `<rect width="1600" height="1200" fill="${TAN}"/><g transform="translate(200 210) scale(1.48)" fill="none" stroke-linecap="round" stroke-linejoin="round">${nestScene().replace(/<svg[^>]*>|<\/svg>/g, '').replace(/<path data-shell-top[^>]*>/, '')}</g>`,
};

/** A parcel for each package: one sparrow on a small box, two lifting a bigger one, three lifting the biggest. */
const pale = (s) => s.replace(/(data-part="(?:near|far|tail)"[^>]*?)stroke="[^"]*" stroke-width="4"/g, `$1stroke="${IVORY}" stroke-width="5" paint-order="stroke"`);
const box = (x, y, w, h) => `<g stroke="${INK}" stroke-width="5"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${TAN}"/><path d="M${x} ${y + h * 0.24}H${x + w}"/><rect x="${x + w / 2 - 15}" y="${y}" width="30" height="${h}" fill="${IVORY}"/></g><circle cx="${x + w / 2}" cy="${y + h * 0.6}" r="${h * 0.23}" fill="${ORANGE}" stroke="${INK}" stroke-width="5"/><g transform="translate(${x + w / 2 - h * 0.055} ${y + h * 0.44}) scale(${h * 0.0027})"><path d="M20 4C38 22 38 58 27 84L31 88L24 90L20 98C6 84 2 66 6 58L2 52L8 46C6 30 10 14 20 4Z" fill="${WHITE}"/><path d="M21 22C22 52 21 84 17 116" stroke="${INK}" stroke-width="5"/></g>`;
const aloft = (x, y, k, beat, tone) => { const s = Sparrow.flying('', [beat, 0]); return `<g transform="translate(${x} ${y}) scale(${k})">${tone ? pale(s) : s}<path d="M-7 36L-2 58M8 36L2 58" stroke="${ORANGE}" stroke-width="5"/></g>`; };
const cord = (list, tone) => `<path d="${list.map(([a, b, c, d]) => `M${a} ${b}L${c} ${d}`).join('')}" stroke="${tone}" stroke-width="4"/>`;
export const parcel = (size) => `<svg viewBox="0 0 400 300" ${Sparrow.attrs} aria-hidden="true">${[
  () => `<path d="M40 262H360" stroke="${INK}" stroke-width="5"/>${box(132, 158, 136, 104)}<g transform="translate(196 157) scale(.92)">${Sparrow.perched('')}</g>`,
  () => cord([[134, 142, 128, 184], [272, 130, 272, 184]], INK) + box(110, 184, 180, 100) + aloft(134, 106, 0.64, 0.02) + aloft(272, 94, 0.64, 0.3),
  () => cord([[92, 156, 100, 188], [204, 118, 200, 188], [316, 144, 300, 188]], IVORY) + box(84, 188, 232, 98).replace(/stroke="#17191c"/g, 'stroke="#0c0d0f"') + aloft(92, 122, 0.58, 0.3, 1) + aloft(204, 84, 0.58, 0.02, 1) + aloft(316, 110, 0.58, 0.62, 1),
][size]()}</svg>`;

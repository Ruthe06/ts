/* The graphs of a client: every day, every week, every video, and pies. Drawn as SVG; every graph also has its numbers as a table. */
import { h, $, api, day, num, sum, acts, rate, cap, modal, STATS, PLACES, placesOf } from '/panel/shared.js';
export const HUES = { orange: '#e85d27', blue: '#2a78d6', green: '#14936a', ink: '#17191c', grey: '#8a857c' };
/* a platform, an action and a kind keep their colour in every graph */
export const PLACE_HUE = { instagram: HUES.orange, facebook: HUES.blue, youtube: HUES.green, other: HUES.ink };
const ACT_HUE = { likes: HUES.orange, comments: HUES.blue, shares: HUES.green, saves: HUES.ink }, KIND_HUE = { Reel: HUES.orange, Video: HUES.blue, Poster: HUES.green, Ad: HUES.ink };
export const short = (n) => { const f = (v, s) => `${v >= 100 ? Math.round(v) : Number(v.toFixed(1))}${s}`; return n >= 1e7 ? f(n / 1e7, 'Cr') : n >= 1e5 ? f(n / 1e5, 'L') : n >= 1e3 ? f(n / 1e3, 'K') : String(Math.round(n)); };
const plus = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10), monday = (d) => plus(d, -((new Date(d).getUTCDay() + 6) % 7));
const S = (t, a = {}, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const [k, v] of Object.entries(a)) if (v != null) e.setAttribute(k, v); e.append(...kids.flat(9).filter((x) => x != null && x !== false)); return e; };
const put = (x, y, s, a = {}) => S('text', { x, y, ...a }, s);
/* round steps for the scale; counts have no half steps */
const steps = (max) => { const raw = Math.max(1, max) / 3, p = 10 ** Math.floor(Math.log10(raw)), s = Math.max(1, [1, 2, 5, 10].find((k) => k * p >= raw) * p); return Array.from({ length: Math.ceil(Math.max(1, max) / s) + 1 }, (_, i) => i * s); };

/* a graph that fills its card, with a note that follows the pointer or the arrow keys. paint(width) gives { svg, marks: [{ x, y, el, words, open }], flat } */
const plot = (label, paint) => {
  const tip = h('div', { class: 'tip', hidden: true }), box = h('div', { class: 'plot', tabIndex: 0, role: 'group', 'aria-label': `${label}. Use the arrow keys to read it.` }), live = h('span', { class: 'sr', 'aria-live': 'polite' }); let g, wide = 0, on = -1;
  const pick = (i, tell) => { if (g.marks[on]) g.marks[on].el.classList.remove('is-on'); on = i; const m = g.marks[i]; box.classList.toggle('is-lit', Boolean(m)); tip.hidden = !m; if (!m) return; m.el.classList.add('is-on'); tip.replaceChildren(h('strong', {}, m.words[0]), ...m.words.slice(1).filter(Boolean).map((w) => h('span', {}, w))); if (tell) live.textContent = m.words.filter(Boolean).join(', '); tip.style.left = `${Math.min(Math.max(m.x, tip.offsetWidth / 2), wide - tip.offsetWidth / 2)}px`; tip.style.top = `${m.y - tip.offsetHeight - 12 < -30 ? m.y + 16 : m.y - tip.offsetHeight - 12}px`; };
  const near = (e) => { const r = box.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = -1, far = g.flat ? Infinity : 44; g.marks.forEach((m, i) => { const d = g.flat ? Math.abs(m.x - x) : Math.hypot(m.x - x, m.y - y); if (d < far) { far = d; best = i; } }); return best; };
  box.addEventListener('pointermove', (e) => { const i = near(e); if (i !== on) pick(i); }); box.addEventListener('pointerleave', () => pick(-1)); box.addEventListener('blur', () => pick(-1));
  box.addEventListener('click', (e) => { const i = near(e); pick(i); g.marks[i]?.open?.(); });
  box.addEventListener('keydown', (e) => { const n = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (n && g.marks.length) { e.preventDefault(); pick(Math.max(0, Math.min(g.marks.length - 1, on < 0 ? (n > 0 ? 0 : g.marks.length - 1) : on + n)), true); } else if (e.key === 'Enter') g.marks[on]?.open?.(); });
  new ResizeObserver(([r]) => { const w = Math.floor(r.contentRect.width); if (!w || w === wide) return; wide = w; on = -1; tip.hidden = true; g = paint(w); g.svg.setAttribute('aria-hidden', 'true'); box.replaceChildren(g.svg, tip, live); }).observe(box);
  return box;
};
const frame = (w, H, max, left = 44) => { const t = steps(max), top = t.at(-1), y = (v) => H - 26 - (v / top) * (H - 26 - 22); return { y, left, svg: S('svg', { width: w, height: H, viewBox: `0 0 ${w} ${H}` }, t.map((v) => [S('line', { x1: left, x2: w, y1: y(v), y2: y(v), class: v ? 'grid' : 'base' }), put(left - 8, y(v) + 4, short(v), { 'text-anchor': 'end' })])) }; };
/* columns: [{ label, value (null: not known), words }] */
const columns = (label, list, { H = 230, color = HUES.orange, values = false } = {}) => plot(label, (w) => {
  const f = frame(w, H, Math.max(...list.map((d) => d.value || 0))), slot = (w - f.left) / list.length, bw = Math.min(40, Math.max(2, slot - Math.max(2, slot * 0.28))), every = Math.ceil(list.length / Math.max(2, Math.floor((w - f.left) / 58)));
  const marks = list.map((d, i) => { const x = f.left + slot * (i + 0.5), y = f.y(d.value || 0), b = f.y(0), r = Math.min(4, bw / 2, b - y), el = S('path', { class: 'mark', fill: color, d: d.value ? `M${x - bw / 2} ${b}V${y + r}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${b}Z` : '' }); f.svg.append(el); if ((list.length - 1 - i) % every === 0) f.svg.append(put(Math.min(x, w - 22), H - 6, d.label, { 'text-anchor': 'middle' })); if (values && d.value && slot > 34) f.svg.append(put(x, y - 7, short(d.value), { 'text-anchor': 'middle', class: 'val' })); return { x, y, el, words: d.words }; });
  return { svg: f.svg, marks, flat: true };
});
/* a line of totals over days: [{ date, value, words }] */
const line = (label, list, { H = 220, color = HUES.orange } = {}) => plot(label, (w) => {
  const f = frame(w, H, Math.max(...list.map((d) => d.value))), a = Date.parse(list[0].date), z = Date.parse(list.at(-1).date), x = (d) => f.left + 10 + ((Date.parse(d) - a) / (z - a || 1)) * (w - f.left - 24), p = list.map((d) => [x(d.date), f.y(d.value)]), path = p.map(([u, v], i) => `${i ? 'L' : 'M'}${u} ${v}`).join('');
  f.svg.append(S('path', { d: `${path}L${p.at(-1)[0]} ${f.y(0)}L${p[0][0]} ${f.y(0)}Z`, fill: color, opacity: 0.1 }), S('path', { d: path, fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linejoin': 'round' }), put(p[0][0], H - 6, day(list[0].date), { 'text-anchor': 'start' }), put(w - 4, H - 6, day(list.at(-1).date), { 'text-anchor': 'end' }));
  const marks = list.map((d, i) => { const el = S('circle', { cx: p[i][0], cy: p[i][1], r: list.length > 20 && i < list.length - 1 ? 0 : 4, fill: color, class: 'mark mark--dot' }); f.svg.append(el); return { x: p[i][0], y: p[i][1], el, words: d.words }; });
  return { svg: f.svg, marks, flat: true };
});
/* one dot for each work: [{ date, value, color, words, open }] */
const dots = (label, list, { from, to, H = 260 }) => plot(label, (w) => {
  const f = frame(w, H, Math.max(...list.map((d) => d.value))), a = Date.parse(from), z = Date.parse(to), x = (d) => f.left + 12 + ((Date.parse(d) - a) / (z - a || 1)) * (w - f.left - 26), n = Math.max(2, Math.min(6, Math.floor(w / 110)));
  for (let i = 0; i < n; i += 1) { const d = new Date(a + ((z - a) * i) / (n - 1)).toISOString().slice(0, 10); f.svg.append(put(x(d), H - 6, day(d), { 'text-anchor': i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle' })); }
  const marks = list.map((d) => { const el = S('circle', { cx: x(d.date), cy: f.y(d.value), r: 7, fill: d.color, class: 'mark mark--dot' }); f.svg.append(el); return { x: x(d.date), y: f.y(d.value), el, words: d.words, open: d.open }; });
  return { svg: f.svg, marks };
});
/* a pie with a hole; the total stands in it, and a list beside it names each part */
const pie = (parts, unit) => {
  const l = parts.filter((p) => p.value > 0), all = sum(l, 'value'), pc = (v) => { const n = (v / all) * 100; return n < 1 ? '<1%' : `${Math.round(n)}%`; }; if (!all) return none();
  const big = h('strong', {}, short(all)), small = h('small', {}, unit), key = h('ul', { class: 'pie__key' }); let at = -Math.PI / 2;
  const svg = S('svg', { viewBox: '0 0 180 180', 'aria-hidden': 'true' }), P = (r, t) => `${90 + r * Math.cos(t)} ${90 + r * Math.sin(t)}`;
  const rows = l.map((p) => { const t = (p.value / all) * Math.PI * 2, e = at + Math.min(t, Math.PI * 2 - 0.0001), far = t > Math.PI ? 1 : 0, el = S('path', { class: 'mark', fill: p.color, stroke: '#fff', 'stroke-width': l.length > 1 ? 2 : 0, d: `M${P(86, at)}A86 86 0 ${far} 1 ${P(86, e)}L${P(54, e)}A54 54 0 ${far} 0 ${P(54, at)}Z` }); at += t; svg.append(el); const dot = h('i'); dot.style.background = p.color; const row = h('li', {}, dot, h('span', {}, p.name), h('b', {}, pc(p.value)), h('small', {}, num(p.value)));
    const lit = (on) => () => { box.classList.toggle('is-lit', on); el.classList.toggle('is-on', on); row.classList.toggle('is-on', on); big.textContent = on ? pc(p.value) : short(all); small.textContent = on ? p.name : unit; }; for (const x of [el, row]) { x.addEventListener('pointerenter', lit(true)); x.addEventListener('pointerleave', lit(false)); } return row; });
  key.append(...rows); const box = h('div', { class: 'pie' }, h('div', { class: 'pie__ring' }, svg, h('p', {}, big, small)), key); return box;
};
/* lying bars with their names: [{ name, note, value, color, open }] */
const lying = (list) => { const max = Math.max(1, ...list.map((d) => d.value || 0)); return h('ol', { class: 'lying' }, list.map((d) => { const bar = h('i'); bar.style.width = `${Math.max(0.6, ((d.value || 0) / max) * 100)}%`; bar.style.background = d.color || HUES.orange; const inner = [h('span', { dir: 'auto' }, d.name), h('b', {}, d.value == null ? '–' : num(d.value)), h('em', {}, bar)]; return h('li', {}, d.open ? h('button', { type: 'button', onclick: d.open, 'aria-label': `${d.name}, ${num(d.value)}. Open its graphs` }, inner) : h('div', {}, inner)); })); };
const none = (s = 'No numbers yet') => h('p', { class: 'nograph' }, s);
const card = (title, graph, rows, cls = '') => {
  const flip = rows?.length > 1 && h('button', { class: 'link', type: 'button', 'aria-pressed': 'false', 'aria-label': `${title}: show as a table`, onclick: () => { const on = flip.getAttribute('aria-pressed') !== 'true'; flip.setAttribute('aria-pressed', String(on)); flip.textContent = on ? 'Graph' : 'Table'; body.replaceChildren(on ? h('div', { class: 'graph__table' }, h('table', {}, h('thead', {}, h('tr', {}, rows[0].map((c) => h('th', { scope: 'col' }, c)))), h('tbody', {}, rows.slice(1).map((r) => h('tr', {}, r.map((c, i) => h(i ? 'td' : 'th', i ? {} : { scope: 'row' }, typeof c === 'number' || c === null ? num(c) : c))))))) : graph); } }, 'Table'), body = h('div', {}, graph);
  return h('section', { class: `card graph ${cls}` }, h('div', { class: 'graph__head' }, h('h2', {}, title), flip), body);
};
const picks = (label, list, now, go) => h('div', { class: 'picks', role: 'group', 'aria-label': label }, list.map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(k === now), onclick: () => go(k) }, l)));
const legend = (used) => used.length > 1 && h('p', { class: 'legend' }, used.map((k) => { const i = h('i'); i.style.background = PLACE_HUE[k]; return h('span', {}, i, PLACES[k]); }));
const gone = (r) => r.since && Date.parse(r.date) - Date.parse(r.since) > 864e5 && `Since ${day(r.since)}`;
const mainPlace = (i, key) => [...(i.posts || [])].sort((a, b) => (b[key] || 0) - (a[key] || 0))[0]?.platform || 'other';

/* everything about one video */
export const workGraphs = async (i, url) => {
  const rows = await api('GET', url), box = h('div', { class: 'stack' }); let key = STATS.find((k) => i[k] != null) || 'views';
  const draw = () => {
    const used = Object.keys(PLACES).filter((k) => i.posts.some((p) => p.platform === k)), l = rows.filter((r) => r[key] != null).map((r) => ({ date: r.date, value: r[key], words: [day(r.date, true), `${num(r[key])} ${key}`] })), gain = l.slice(1).map((r, n) => ({ label: day(r.date), value: Math.max(0, r.value - l[n].value), words: [day(r.date, true), `+${num(Math.max(0, r.value - l[n].value))} ${key}`, gone({ date: r.date, since: l[n].date })] }));
    box.replaceChildren(h('dl', { class: 'tiles tiles--small' }, STATS.map((k) => h('div', {}, h('dt', {}, cap(k)), h('dd', {}, num(i[k]))))), picks('What to show', STATS.filter((k) => i[k] != null).map((k) => [k, cap(k)]), key, (k) => { key = k; draw(); }),
      h('div', { class: 'graphs graphs--in' }, card(`${cap(key)}, total`, l.length > 1 ? line(`${cap(key)} in total`, l) : none('Grows from the second day'), [['Day', cap(key)], ...l.map((r) => [day(r.date, true), r.value])], 'graph--wide'), card(`${cap(key)}, each day`, gain.length ? columns(`${cap(key)} each day`, gain.slice(-60), { H: 200 }) : none('Grows from the second day'), null, 'graph--wide'),
        card('Where', pie(used.map((k) => ({ name: PLACES[k], color: PLACE_HUE[k], value: sum(i.posts.filter((p) => p.platform === k), key) })), key), null), card('What people did', pie(STATS.slice(1).map((k) => ({ name: cap(k), color: ACT_HUE[k], value: i[k] || 0 })), 'in all'), null)), placesOf(i));
  };
  draw(); modal(i.title, box, 'modal--graphs');
};

/* the whole board. days: what every day brought, by platform; one(item): the address of one work's days */
const kept = { span: 30, key: 'views' };
export const board = ({ items, days = [], today }, one) => {
  const box = h('div', { class: 'board' }), live = items.filter((i) => i.stage === 5);
  const draw = () => {
    const { span, key } = kept, K = cap(key), from = span ? plus(today, 1 - span) : live.map((i) => i.post_date).filter(Boolean).sort()[0] || today, l = live.filter((i) => i.post_date >= from && i.post_date <= today), posts = l.flatMap((i) => i.posts || []), used = Object.keys(PLACES).filter((k) => posts.some((p) => p.platform === k)), open = (i) => () => workGraphs(i, one(i)).catch(() => {});
    const by = new Map(); for (const r of days) { const d = by.get(r.date) || { date: r.date, since: r.since, value: 0 }; d.value += r[key] || 0; if (r.since < d.since) d.since = r.since; by.set(r.date, d); }
    const n = Math.min(90, Math.max(7, Math.round((Date.parse(today) - Date.parse(from)) / 864e5) + 1)), daily = Array.from({ length: n }, (_, i) => { const d = plus(today, i + 1 - n), r = by.get(d); return { label: day(d), date: d, value: r ? r.value : null, words: [day(d, true), r ? `+${num(r.value)} ${key}` : 'Not noted', r && gone(r)] }; });
    const w0 = monday(today), weeks = Array.from({ length: 12 }, (_, i) => { const a = plus(w0, (i - 11) * 7), z = plus(a, 6), in_ = [...by.values()].filter((r) => r.date >= a && r.date <= z), v = in_.length ? sum(in_, 'value') : null; return { label: day(a), value: v, words: [`${day(a)} to ${day(z)}`, v == null ? 'Not noted' : `+${num(v)} ${key}`], a, z }; });
    const ranked = l.filter((i) => i[key] != null).sort((a, b) => b[key] - a[key]), known = daily.some((d) => d.value != null), KINDS = [...new Set(l.map((i) => (KIND_HUE[i.kind] ? i.kind : 'Other')))];
    box.replaceChildren(h('div', { class: 'board__bar' }, picks('Time', [[7, '7 days'], [30, '30 days'], [90, '90 days'], [0, 'All']], span, (k) => { kept.span = k; draw(); }), picks('What to show', STATS.map((k) => [k, cap(k)]), key, (k) => { kept.key = k; draw(); })),
      h('dl', { class: 'tiles tiles--board' }, [['Posted', num(l.length)], ...STATS.map((k) => [cap(k), short(sum(l, k))]), ['Engagement', rate(l)]].map(([k, v]) => h('div', { class: k === K ? 'is-on' : '' }, h('dt', {}, k), h('dd', {}, v)))),
      h('div', { class: 'graphs' },
        card(`${K}, day by day`, known ? columns(`${K} day by day`, daily) : none('Starts from the second day of numbers'), known && [['Day', K], ...daily.filter((d) => d.value != null).map((d) => [day(d.date, true), d.value])], 'graph--wide'),
        card(`${K}, week by week`, weeks.some((d) => d.value != null) ? columns(`${K} week by week, last 12 weeks`, weeks, { color: HUES.blue, values: true }) : none('Starts from the second day of numbers'), weeks.some((d) => d.value != null) && [['Week', K], ...weeks.filter((d) => d.value != null).map((d) => [d.words[0], d.value])], 'graph--half'),
        card(`${K}, each video`, l.some((i) => i[key] != null) ? h('div', {}, legend(used.filter((k) => ranked.some((i) => mainPlace(i, key) === k))), dots(`${K} of each video by the day it was posted`, ranked.map((i) => ({ date: i.post_date, value: i[key], color: PLACE_HUE[mainPlace(i, key)], words: [i.title, `${num(i[key])} ${key}`, day(i.post_date, true)], open: open(i) })).sort((a, b) => a.date.localeCompare(b.date)), { from, to: today, H: used.length > 1 ? 200 : 230 })) : none(), [['Video', 'Posted', K], ...ranked.map((i) => [i.title, day(i.post_date, true), i[key]])], 'graph--half'),
        card('Platforms', pie(used.map((k) => ({ name: PLACES[k], color: PLACE_HUE[k], value: sum(posts.filter((p) => p.platform === k), key) })), key)),
        card('What people did', pie(STATS.slice(1).map((k) => ({ name: cap(k), color: ACT_HUE[k], value: sum(l, k) })), 'in all')),
        card('Type of work', pie(KINDS.map((k) => ({ name: k, color: KIND_HUE[k] || HUES.grey, value: sum(l.filter((i) => (KIND_HUE[i.kind] ? i.kind : 'Other') === k), key) })), key)),
        card(`Top videos by ${key}`, ranked.length ? lying(ranked.slice(0, 8).map((i) => ({ name: i.title, value: i[key], open: open(i) }))) : none(), null, 'graph--wide')));
  };
  draw(); return box;
};

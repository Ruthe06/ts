/* The monthly report as a real PDF file, made in the browser. Pages are drawn on a canvas, so Tamil and every other script come out right. */
import { inMonth, monthName, day, num, sum, acts, rate, STATS, PLACES } from '/panel/shared.js';
import { PLACE_HUE, HUES, short } from '/panel/charts.js';
const W = 1000, H = 1414, K = 1.7, M = 64, INK = '#17191c', ORANGE = '#e85d27', GREY = '#55514b', LINE = '#d9d2c5';
const load = (src) => new Promise((ok) => { if (!src) { ok(null); return; } const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

const pdf = async (pages) => {
  const enc = new TextEncoder(), parts = [], at = []; let size = 0;
  const put = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); size += b.length; };
  const obj = (n, ...x) => { at[n] = size; put(`${n} 0 obj\n`); x.forEach(put); put('\nendobj\n'); };
  const PW = 595.28, PH = 841.89, s = PW / W, esc = (u) => u.replace(/[\\()]/g, '\\$&').replace(/[^\x20-\x7e]/g, encodeURIComponent);
  put('%PDF-1.4\n%\u00e2\u00e3\n');
  obj(1, '<</Type/Catalog/Pages 2 0 R>>');
  obj(2, `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
  for (const [i, { canvas, links }] of pages.entries()) {
    const n = 3 + i * 3, jpg = new Uint8Array(await (await new Promise((ok) => { canvas.toBlob(ok, 'image/jpeg', 0.93); })).arrayBuffer()), draw = `q ${PW} 0 0 ${PH} 0 0 cm /P Do Q`;
    const notes = links.map((l) => `<</Type/Annot/Subtype/Link/Border[0 0 0]/Rect[${[l.x * s, PH - (l.y + l.h) * s, (l.x + l.w) * s, PH - l.y * s].map((v) => v.toFixed(1)).join(' ')}]/A<</S/URI/URI(${esc(l.url)})>>>>`).join('');
    obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${PW} ${PH}]/Resources<</XObject<</P ${n + 2} 0 R>>>>/Contents ${n + 1} 0 R/Annots[${notes}]>>`);
    obj(n + 1, `<</Length ${draw.length}>>stream\n${draw}\nendstream`);
    obj(n + 2, `<</Type/XObject/Subtype/Image/Width ${canvas.width}/Height ${canvas.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>stream\n`, jpg, '\nendstream');
  }
  const xref = size;
  put(`xref\n0 ${at.length}\n0000000000 65535 f \n${at.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size ${at.length}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
};

export const make = async ({ client, items, campaigns = [], days = [], month, today, logo }) => {
  await Promise.all(['700 40px "Space Grotesk"', '600 20px "Space Grotesk"', '400 20px Inter', '600 20px Inter'].map((f) => document.fonts.load(f)));
  const [ours, theirs] = await Promise.all([load('/assets/logo/town-sparrow-logo.webp'), load(client.logo && logo)]);
  const { posted, shoots, delivered, planned } = inMonth(items, month), pages = [];
  let c, y;
  const text = (s, x, yy, font, color = INK, { max = 0, right = false } = {}) => {
    c.font = font; c.fillStyle = color; c.textAlign = right ? 'right' : 'left';
    let t = String(s);
    if (max && c.measureText(t).width > max) { const l = [...t]; while (l.length && c.measureText(`${l.join('')}…`).width > max) l.pop(); t = `${l.join('')}…`; }
    c.fillText(t, x, yy);
    return c.measureText(t).width;
  };
  const head = (s, n) => `${n} ${s}px "Space Grotesk", "Nirmala UI", "Noto Sans Tamil", sans-serif`, body = (s, n = 400) => `${n} ${s}px Inter, "Nirmala UI", "Noto Sans Tamil", sans-serif`;
  const fit = (img, x, yy, w, hh, right) => { const k = Math.min(w / img.width, hh / img.height), iw = img.width * k, ih = img.height * k; c.drawImage(img, right ? x + w - iw : x, yy + (hh - ih) / 2, iw, ih); return iw; };
  const rule = (yy, color = LINE, t = 1) => { c.fillStyle = color; c.fillRect(M, yy, W - 2 * M, t); };
  const page = () => { const canvas = document.createElement('canvas'); canvas.width = W * K; canvas.height = H * K; c = canvas.getContext('2d'); c.scale(K, K); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.textBaseline = 'alphabetic'; pages.push({ canvas, links: [] }); y = M; };
  const room = (n, again) => { if (y + n > H - 90) { page(); again?.(); } };

  page();
  if (ours) fit(ours, W - M - 150, 48, 150, 86, true);
  let x = M; if (theirs) x += fit(theirs, M, 52, 130, 78) + 20;
  text(client.business, x, 88, head(26, 600), INK, { max: 560 - (x - M) }); text('Monthly report', x, 116, body(17), GREY);
  text(monthName(month), M, 226, head(58, 700)); rule(254, ORANGE, 5);
  const boxes = [['Posted', num(posted.length)], ['Views', num(sum(posted, 'views'))], ['Engagement', num(posted.reduce((n, i) => n + acts(i), 0))], ['Engagement rate', rate(posted)]], bw = (W - 2 * M - 42) / 4;
  boxes.forEach(([k, v], i) => { const bx = M + i * (bw + 14); c.fillStyle = '#f7f5f0'; c.fillRect(bx, 284, bw, 112); text(k, bx + 18, 318, body(15), GREY); text(v, bx + 18, 368, head(36, 700), INK, { max: bw - 30 }); });
  y = 458;

  /* the month in pictures: the best works, the platforms, every day */
  const best = [...posted].filter((i) => i.views).sort((a, b) => b.views - a.views).slice(0, 6), parts = Object.keys(PLACES).map((k) => [k, sum(posted.flatMap((i) => i.posts || []).filter((p) => p.platform === k), 'views')]).filter(([, v]) => v), all = parts.reduce((n, [, v]) => n + v, 0);
  if (best.length) {
    const L = 500, x0 = M + 580, cy = y + 116; text('Most watched', M, y, head(26, 700)); if (all) text('Platforms', x0, y, head(26, 700));
    best.forEach((i, n) => { const by = y + 46 + n * 46; text(i.title, M, by, body(15, 600), INK, { max: L - 90 }); text(num(i.views), M + L, by, body(15, 600), INK, { right: true }); c.fillStyle = '#eee8dd'; c.fillRect(M, by + 9, L, 10); c.fillStyle = HUES.orange; c.fillRect(M, by + 9, Math.max(3, (i.views / best[0].views) * L), 10); });
    let a = -Math.PI / 2; for (const [k, v] of parts) { const e = a + (v / all) * Math.PI * 2; c.beginPath(); c.arc(x0 + 82, cy + 24, 80, a, e); c.arc(x0 + 82, cy + 24, 48, e, a, true); c.closePath(); c.fillStyle = PLACE_HUE[k]; c.fill(); if (parts.length > 1) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); } a = e; }
    parts.forEach(([k, v], n) => { const ky = cy - 14 + n * 46; c.fillStyle = PLACE_HUE[k]; c.fillRect(x0 + 184, ky - 11, 12, 12); text(PLACES[k], x0 + 204, ky, body(15, 600)); text(`${((v / all) * 100).toFixed(0)}%`, x0 + 204, ky + 19, body(14), GREY); });
    y += 46 + Math.max(best.length * 46, 210) + 34;
  }
  const by = new Map(); for (const r of days) if (r.date.startsWith(month)) by.set(r.date, (by.get(r.date) || 0) + (r.views || 0));
  if ([...by.values()].some(Boolean)) {
    const n = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate(), top = Math.max(...by.values()), slot = (W - 2 * M) / n, base = y + 190; text('Views, day by day', M, y, head(26, 700)); rule(base, INK);
    for (let d = 1; d <= n; d += 1) { const v = by.get(`${month}-${String(d).padStart(2, '0')}`) || 0, bh = (v / top) * 130; c.fillStyle = HUES.orange; c.fillRect(M + (d - 1) * slot + 3, base - bh, slot - 6, bh); if (d === 1 || d % 5 === 0) { text(d, M + (d - 1) * slot + 3, base + 20, body(13), GREY); } if (v === top) text(short(v), Math.min(M + (d - 1) * slot + 3, W - M - 40), base - bh - 8, body(14, 600)); }
    y = base + 74;
  }

  const cols = STATS.map((k, i) => [k, W - M - (STATS.length - 1 - i) * 92]);
  const top = () => { text('Posted work', M, y, body(14, 600), GREY); cols.forEach(([k, cx]) => text(k[0].toUpperCase() + k.slice(1), cx, y, body(14, 600), GREY, { right: true })); y += 14; rule(y, INK, 2); };
  room(150); text('What we posted', M, y, head(26, 700)); y += 40;
  if (posted.length) {
    top();
    for (const i of posted) {
      room(66, top);
      const w = text(i.title, M, y + 30, head(18, 600), INK, { max: 370 });
      if (i.link) { c.fillStyle = ORANGE; c.fillRect(M, y + 35, w, 1.5); pages.at(-1).links.push({ x: M, y: y + 10, w, h: 30, url: i.link }); }
      text(`${i.kind}, ${day(i.post_date)}`, M, y + 54, body(14), GREY);
      cols.forEach(([k, cx]) => text(num(i[k]), cx, y + 36, body(16), INK, { right: true }));
      y += 68; rule(y);
    }
    room(60); text('Total', M, y + 34, head(18, 700)); cols.forEach(([k, cx]) => text(num(sum(posted, k)), cx, y + 34, body(16, 600), INK, { right: true })); y += 60;
    const noted = posted.map((i) => i.stats_date).filter(Boolean).sort();
    if (noted.length) { const a = noted[0], b = noted.at(-1); text(`Numbers noted ${a === b ? `on ${day(a, true)}` : `between ${day(a, true)} and ${day(b, true)}`}. Engagement is likes, comments, shares and saves together.`, M, y + 12, body(14), GREY); y += 40; }
  } else { text('Nothing was posted in this month.', M, y, body(17), GREY); y += 40; }

  const at = posted.flatMap((i) => i.posts || []), used = Object.keys(PLACES).filter((k) => at.some((p) => p.platform === k));
  if (used.length) {
    room(150); y += 44; text('By platform', M, y, head(26, 700)); y += 34; text('Platform', M, y, body(14, 600), GREY); text('Posts', M + 330, y, body(14, 600), GREY, { right: true }); cols.forEach(([k, cx]) => text(k[0].toUpperCase() + k.slice(1), cx, y, body(14, 600), GREY, { right: true })); y += 14; rule(y, INK, 2);
    for (const k of used) { const l = at.filter((p) => p.platform === k); room(48); text(PLACES[k], M, y + 31, head(18, 600)); text(num(l.length), M + 330, y + 31, body(16), INK, { right: true }); cols.forEach(([s, cx]) => text(l.some((p) => p[s] != null) ? num(sum(l, s)) : '–', cx, y + 31, body(16), INK, { right: true })); y += 48; rule(y); }
  }
  for (const [title, list, key] of [['Shoots', shoots, 'shoot_date'], ['Delivered', delivered, 'delivered_date'], ['Still to be posted', planned, 'post_date'], ['Campaigns', campaigns.filter((x) => x.start_date && x.start_date.slice(0, 7) <= month && (!x.end_date || x.end_date.slice(0, 7) >= month)).map((x) => ({ start_date: x.start_date, title: x.name, kind: `${num(x.reach)} reach, ${num(x.engagement)} engagement, ${num(x.leads)} leads` })), 'start_date']]) {
    if (!list.length) continue;
    room(120); y += 44; text(title, M, y, head(26, 700)); y += 16;
    for (const i of [...list].sort((a, b) => a[key].localeCompare(b[key]))) { room(44); text(day(i[key]), M, y + 28, body(16), GREY); text(i.title, M + 110, y + 28, body(16, 600), INK, { max: 560 }); text(i.kind, W - M, y + 28, body(15), GREY, { right: true }); y += 42; rule(y); }
  }
  pages.forEach((p, i) => { c = p.canvas.getContext('2d'); rule(H - 66); text(`Town Sparrow Branding Co. Made on ${day(today, true)}.`, M, H - 38, body(13), GREY); text(`${i + 1} of ${pages.length}`, W - M, H - 38, body(13), GREY, { right: true }); });
  return pdf(pages);
};
export const download = async (o) => {
  const url = URL.createObjectURL(await make(o)), name = o.client.business.normalize('NFC').replace(/[\\/:*?"<>|\s]+/g, '-');
  const a = document.createElement('a'); a.href = url; a.download = `${name}-report-${o.month}.pdf`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
};

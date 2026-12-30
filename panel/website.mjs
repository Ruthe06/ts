// The website editor of the admin panel: changes content/*.json, adds pictures and builds the site again.
// With Supabase the changes stand in the database and the pictures in its storage; the site is then built again from them (tools/vercel.mjs).
// On your own computer without Supabase it works on this folder. With DATA_DIR set (online) it keeps everything in DATA_DIR/website, so an update of the program never overwrites it.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { SITE, CATEGORIES } from './public/site-fields.js';

const root = path.resolve(import.meta.dirname, '..');
export const website = ({ need, text, email, link, body, read, json, DATA, online, PICTURES, sky, turn, later, one: row, all, run }) => {
  const own = online || sky ? path.join(DATA, 'website') : '', history = path.join(DATA, 'website-history');
  const source = (part) => { const mine = own && path.join(own, 'content', `${part}.json`); return mine && fs.existsSync(mine) ? mine : path.join(root, 'content', `${part}.json`); };
  const raw = (part) => (sky ? row('SELECT value FROM site WHERE part = ?', part)?.value ?? fs.readFileSync(path.join(root, 'content', `${part}.json`), 'utf8') : fs.readFileSync(source(part), 'utf8')), load = (part) => JSON.parse(raw(part));
  const target = (part) => path.join(own || root, 'content', `${part}.json`);
  const put = (part, words) => { if (sky) { run('INSERT INTO site VALUES (?, ?) ON CONFLICT DO UPDATE SET value = excluded.value', part, words); return; } const to = target(part); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(`${to}.new`, words); fs.renameSync(`${to}.new`, to); };
  const images = () => ({ ...JSON.parse(fs.readFileSync(path.join(root, 'content/images.json'), 'utf8')), ...load('images') });
  const imageDir = own ? path.join(own, 'images') : path.join(root, 'assets/images');
  const dist = () => { const mine = own && path.join(own, 'dist'); return mine && fs.existsSync(path.join(mine, 'index.html')) ? mine : path.join(root, 'dist'); };
  const rev = (part) => crypto.createHash('sha1').update(raw(part)).digest('hex').slice(0, 12);

  const tool = (name, ...args) => new Promise((ok, no) => {
    const p = spawn(process.execPath, [path.join(root, 'tools', name), ...args], { cwd: root, env: { ...process.env, SITE_DATA: own }, windowsHide: true, timeout: 120000 }); let out = '';
    p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; }); p.on('error', no); p.on('close', (c) => (c === 0 ? ok() : no(new Error(out.slice(-1500)))));
  });
  /* with Supabase: the site is made again from the database. On Vercel by a new build there, on your own computer in DATA_DIR/website. */
  let making = Promise.resolve();
  const rebuild = () => { making = making.then(async () => {
    if (process.env.VERCEL) { const to = process.env.VERCEL_DEPLOY_HOOK; if (!to) { console.error('VERCEL_DEPLOY_HOOK is missing: the change shows after the next deployment.'); return; } const r = await fetch(to, { method: 'POST', signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`The deploy hook answered ${r.status}.`); return; }
    const { rows, files } = await turn(() => ({ rows: all('SELECT * FROM site'), files: all('SELECT name FROM site_files').map((f) => f.name) })); if (!rows.length && !files.length) { fs.rmSync(path.join(own, 'dist'), { recursive: true, force: true }); return; }
    fs.rmSync(path.join(own, 'content'), { recursive: true, force: true }); for (const d of ['content', 'images']) fs.mkdirSync(path.join(own, d), { recursive: true }); for (const r of rows) fs.writeFileSync(path.join(own, 'content', `${r.part}.json`), r.value);
    for (const f of files) { const to = path.join(own, 'images', f); if (fs.existsSync(to)) continue; const r = await sky.store.get(`website/images/${f}`); if (r) fs.writeFileSync(to, Buffer.from(await r.arrayBuffer())); } await tool('build.mjs', '--dist');
  }).catch((e) => console.error(`The website could not be built: ${e.message}`)); return making; };
  /* one change at a time; with Supabase every request already is */
  let line = Promise.resolve();
  const inOrder = sky ? (fn) => fn() : (fn) => { const p = line.then(fn); line = p.catch(() => {}); return p; };
  const past = () => (fs.existsSync(history) ? fs.readdirSync(history).filter((f) => f.endsWith('.json')).sort() : []);
  /* files: { part: new value }. If the site cannot be built, everything goes back as it was. */
  const publish = async (files, what) => {
    if (sky) { const old = Object.fromEntries(Object.keys(files).map((p) => [p, raw(p)])); for (const [p, v] of Object.entries(files)) put(p, typeof v === 'string' ? v : `${JSON.stringify(v, null, 2)}\n`); if (what) { run('INSERT INTO site_past (what, files) VALUES (?, ?)', what, JSON.stringify(old)); run('DELETE FROM site_past WHERE id <= (SELECT max(id) FROM site_past) - 40'); } sky.after(rebuild); return; }
    const old = Object.fromEntries(Object.keys(files).map((p) => [p, raw(p)]));
    try { for (const [p, v] of Object.entries(files)) put(p, typeof v === 'string' ? v : `${JSON.stringify(v, null, 2)}\n`); await tool('build.mjs', '--dist'); } catch (e) {
      console.error(e); for (const [p, v] of Object.entries(old)) put(p, v); await tool('build.mjs', '--dist').catch(() => {}); need(false, 'The website could not be built, so nothing was changed.', 500);
    }
    if (what) { fs.mkdirSync(history, { recursive: true }); fs.writeFileSync(path.join(history, `${Date.now()}.json`), JSON.stringify({ what, files: old })); for (const f of past().slice(0, -40)) fs.rmSync(path.join(history, f)); }
  };

  const slugOf = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
  const pages = () => [['portfolio.html', 'Our Portfolio'], ['services.html', 'Services'], ['packages.html', 'Packages'], ['about.html', 'About'], ['contact.html', 'Contact'], ...load('projects').map((p) => [`projects/${p.slug}.html`, p.title])];
  const optionsOf = (o) => (o === 'categories' ? CATEGORIES : o === 'services' ? load('services').map((s) => [s.title, s.title]) : o === 'pages' ? pages() : o.map((v) => [v, v]));
  /* the pages are plain HTML: angle brackets never get in */
  const safe = (v, max, name) => text(v, max, name).replace(/</g, '‹').replace(/>/g, '›');
  const list = (v, name) => { need(v == null || (Array.isArray(v) && v.length <= 30), `${name} is not valid.`); return v || []; };
  const upload = (v, name) => { const s = text(v, 200, name); need(!s || (/^assets\/images\/[\w.-]+$/.test(s) && ((sky ? row('SELECT 1 FROM site_files WHERE name = ?', path.basename(s)) : fs.existsSync(path.join(imageDir, path.basename(s)))) || fs.existsSync(path.join(root, s)))), `${name}: this picture was not found.`); return s; };
  const picture = (v, name) => { const s = text(v, 120, name); need(!s || Object.hasOwn(images(), s), `${name}: choose a picture.`); return s; };
  const clean = (f, v) => {
    const n = f.label, max = f.max || (f.kind === 'long' ? 1500 : 200);
    if (f.kind === 'yes') return v === true;
    if (f.kind === 'pick') { const o = optionsOf(f.options); need(o.some(([k]) => k === v), `${n}: choose one.`); return v; }
    if (f.kind === 'ticks') { const o = optionsOf(f.options); return o.map(([k]) => k).filter((k) => list(v, n).includes(k)); }
    if (f.kind === 'lines') return list(v, n).map((s) => safe(s, 300, n)).filter(Boolean);
    if (f.kind === 'pairs') return list(v, n).map((p) => [safe(p?.[0], 80, n), safe(p?.[1], 300, n)]).filter(([a, b]) => { need(!a === !b, `${n}: fill in both boxes.`); return a; });
    if (f.kind === 'pictures') return list(v, n).map((p) => { const a = picture(p?.[0], n), b = safe(p?.[1], 200, n); need(a && b, `${n}: say what each picture shows.`); return [a, b]; });
    if (f.kind === 'picture') return picture(v, n);
    if (f.kind === 'upload') return upload(v, n);
    if (f.kind === 'mail') return email(v, n);
    if (f.kind === 'url') return link(v, n);
    return safe(v, max, n);
  };
  const cleaned = (def, b, old) => {
    const v = structuredClone(old);
    for (const f of def.fields) { const [a, c] = f.key.split('.'), x = clean(f, c ? b[f.key] ?? '' : b[a]); need(!f.must || (Array.isArray(x) ? x.length : x), `Fill in: ${f.label}.`); if (c) v[a][c] = x; else v[a] = x; }
    return v;
  };
  const partOf = (part) => { need(Object.hasOwn(SITE, part), 'Not found.', 404); return SITE[part]; };
  const fresh = (part, b) => need(b.rev === rev(part), 'This was changed in another window. Close this and open it again.', 409);
  const at = (l, i) => { const n = Number(i); need(Number.isInteger(n) && l[n], 'This is not there any more.', 404); return n; };
  const kept = (part) => ({ rev: rev(part), value: load(part) });

  if (!sky) if (own && fs.existsSync(path.join(own, 'content'))) inOrder(() => tool('build.mjs', '--dist')).catch((e) => console.error(`The website could not be built: ${e.message}`));

  /* a new picture shows before the site is built again */
  const picked = (name) => (sky && row('SELECT 1 FROM site_files WHERE name = ?', name) ? `website/images/${name}` : '');
  return { dist, picked, begin: () => { if (sky && !process.env.VERCEL) later(rebuild); }, routes: [
    ['GET', '/api/site/:part', 2, (q, res, [part]) => { partOf(part); const last = sky ? row('SELECT what FROM site_past ORDER BY id DESC LIMIT 1') : past().at(-1); json(res, { ...kept(part), images: Object.entries(images()).map(([name, i]) => ({ name, src: `/assets/images/${name}-${i.widths[0]}.webp` })), services: optionsOf('services'), pages: pages(), undo: !last ? '' : sky ? last.what : JSON.parse(fs.readFileSync(path.join(history, last), 'utf8')).what, later: Boolean(sky) }); }],
    /* { rev, i, value } changes one, without i it adds one; { rev, i, to } moves one */
    ['PUT', '/api/site/:part', 2, async (q, res, [part]) => {
      const def = partOf(part), b = await body(q);
      await inOrder(async () => {
        fresh(part, b); const all = load(part);
        if (def.single) { await publish({ [part]: cleaned(def, b.value ?? {}, all) }, `Changed ${def.name}`); return; }
        if (b.to != null) { const i = at(all, b.i), to = at(all, b.to), [x] = all.splice(i, 1); all.splice(to, 0, x); await publish({ [part]: all }, `Moved "${x[def.title]}"`); return; }
        need(b.value && typeof b.value === 'object', 'Not valid.');
        const i = b.i == null ? -1 : at(all, b.i);
        if (i < 0) { need(def.add, 'Nothing can be added here.', 403); need(all.length < (def.max || 200), `There can be up to ${def.max || 200} here.`); }
        const v = cleaned(def, b.value, i < 0 ? (part === 'projects' ? { slug: '' } : part === 'hero' ? { position: '50% 50%', video: '' } : {}) : all[i]);
        if (part === 'projects' && !v.slug) { const s = slugOf(v.title) || 'project'; let n = 1; v.slug = s; while (v.slug === 'case-study-template' || all.some((p) => p.slug === v.slug)) v.slug = `${s}-${n += 1}`; }
        if (part === 'testimonials') v.sample = false;
        if (part === 'packages' && v.suggested) all.forEach((p) => { p.suggested = false; });
        if (i < 0) { if (part === 'projects') all.unshift(v); else all.push(v); } else all[i] = v;
        await publish({ [part]: all }, `${i < 0 ? 'Added' : 'Changed'} "${v[def.title]}"`);
      });
      json(res, { ok: true });
    }],
    ['DELETE', '/api/site/:part', 2, async (q, res, [part]) => {
      const def = partOf(part), b = await body(q);
      await inOrder(async () => {
        fresh(part, b); need(def.add, 'This cannot be deleted.', 403); const all = load(part), i = at(all, b.i); need(all.length > def.min, `Keep at least ${def.min} here.`);
        const [x] = all.splice(i, 1), files = { [part]: all };
        /* hero pictures that opened this project now open the portfolio */
        if (part === 'projects') files.hero = load('hero').map((h) => (h.link === `projects/${x.slug}.html` ? { ...h, link: 'portfolio.html' } : h));
        await publish(files, `Deleted "${x[def.title]}"`);
      });
      json(res, { ok: true });
    }],
    ['POST', '/api/site-undo', 2, async (q, res) => { let what; await inOrder(async () => { if (sky) { const h = row('SELECT * FROM site_past ORDER BY id DESC LIMIT 1'); need(h, 'There is nothing to undo.', 409); what = h.what; await publish(JSON.parse(h.files), ''); run('DELETE FROM site_past WHERE id = ?', h.id); return; } const last = past().at(-1); need(last, 'There is nothing to undo.', 409); const h = JSON.parse(fs.readFileSync(path.join(history, last), 'utf8')); what = h.what; await publish(h.files, ''); fs.rmSync(path.join(history, last)); }); json(res, { what }); }],
    /* a picture for the pages (several sizes), or ?one=1 for a logo or portrait */
    ['POST', '/api/site-image', 2, async (q, res) => {
      const data = await read(q, 20 * 1048576), ext = data.length > 12 && Object.keys(PICTURES).find((k) => PICTURES[k](data)); need(ext, 'Choose a PNG, JPG or WebP picture.');
      let given; try { given = decodeURIComponent(q.headers['x-file-name'] || ''); } catch { given = ''; }
      const name = `${slugOf(path.parse(given).name).slice(0, 40) || 'picture'}-${crypto.randomBytes(3).toString('hex')}`, one = q.query.get('one') === '1';
      if (sky) {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'picture-'));
        try {
          let size; try { const { make } = await import('../tools/images.mjs'); size = await make(data, name, dir, one ? 640 : 0); } catch (e) { console.error(e); need(false, 'This picture could not be read. Try another one.'); }
          const made = fs.readdirSync(dir).map((f) => [f, fs.readFileSync(path.join(dir, f))]);
          await turn(() => { for (const [f, d] of made) { sky.keep(`website/images/${f}`, d); run('INSERT INTO site_files VALUES (?)', f); } if (!one) put('images', `${JSON.stringify({ ...load('images'), [name]: size }, null, 2)}\n`); });
          json(res, one ? { path: `assets/images/${name}.webp` } : { name, src: `/assets/images/${name}-${size.widths[0]}.webp` }, 201); return;
        } finally { fs.rmSync(dir, { recursive: true, force: true }); }
      }
      const tmp = path.join(DATA, `${name}.${ext}`);
      try { fs.writeFileSync(tmp, data); await inOrder(() => tool('images.mjs', ...(one ? ['--one=640'] : []), tmp)); } catch (e) { console.error(e); need(false, 'This picture could not be read. Try another one.'); } finally { fs.rmSync(tmp, { force: true }); }
      /* already on the site, so the panel can show it before it is used; online the site first gets a folder of its own */
      if (own && !fs.existsSync(path.join(own, 'dist/index.html'))) await inOrder(() => tool('build.mjs', '--dist'));
      const made = one ? [`${name}.webp`] : images()[name].widths.flatMap((w) => [`${name}-${w}.webp`, `${name}-${w}.avif`]), to = path.join(dist(), 'assets/images');
      fs.mkdirSync(to, { recursive: true }); for (const f of made) fs.copyFileSync(path.join(imageDir, f), path.join(to, f));
      json(res, one ? { path: `assets/images/${name}.webp` } : { name, src: `/assets/images/${made[0]}` }, 201);
    }, 'free'],
  ] };
};

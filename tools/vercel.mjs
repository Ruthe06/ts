// The build on Vercel: the website with everything the admin changed in the panel (from Supabase), and the pages of the panels.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..'), dist = path.resolve(process.env.OUT || path.join(root, 'dist')), site = `${dist}-site`;
const env = (...l) => l.map((k) => process.env[k]?.trim()).find(Boolean) || '';
const url = env('SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL').replace(/\/+$/, ''), key = env('SUPABASE_KEY', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY');
for (const d of [site, dist]) fs.rmSync(d, { recursive: true, force: true });
for (const d of ['content', 'images']) fs.mkdirSync(path.join(site, d), { recursive: true });

if (url && key) {
  const get = (p) => fetch(`${url}${p}`, { headers: { apikey: key, ...(key.startsWith('ey') ? { authorization: `Bearer ${key}` } : {}) }, signal: AbortSignal.timeout(60000) });
  /* a table that is not there yet only means that nothing was changed yet */
  const rows = async (t) => { const r = await get(`/rest/v1/${t}?select=*`); if (r.status === 404) return []; if (!r.ok) throw new Error(`Supabase answered ${r.status} for ${t}.`); return r.json(); };
  const parts = await rows('site'), files = (await rows('site_files')).map((f) => f.name).filter((n) => /^[\w-]+\.(webp|avif)$/.test(n));
  for (const { part, value } of parts) if (/^[a-z]+$/.test(part)) fs.writeFileSync(path.join(site, 'content', `${part}.json`), value);
  const todo = [...files]; await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length) { const f = todo.pop(), r = await get(`/storage/v1/object/panel/website/images/${f}`); if (!r.ok) throw new Error(`The picture ${f} is missing in Supabase (${r.status}).`); fs.writeFileSync(path.join(site, 'images', f), Buffer.from(await r.arrayBuffer())); } }));
  console.log(`From Supabase: ${parts.length} changed parts, ${files.length} pictures`);
} else console.warn('SUPABASE_URL and SUPABASE_KEY are not set: the website is built, but the panel will not work.');

const made = spawnSync(process.execPath, [path.join(root, 'tools/build.mjs'), '--dist'], { cwd: root, stdio: 'inherit', env: { ...process.env, SITE_DATA: site } });
if (made.status !== 0) process.exit(1);
fs.cpSync(path.join(site, 'dist'), dist, { recursive: true });
fs.cpSync(path.join(root, 'panel/public'), path.join(dist, 'panel'), { recursive: true });
/* the pages of the panels may only talk to this very site and to the own Supabase project */
if (url) for (const f of ['admin.html', 'staff.html', 'client.html']) { const to = path.join(dist, 'panel', f), html = fs.readFileSync(to, 'utf8'); fs.writeFileSync(to, html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="connect-src 'self' ${url} ${url.replace(/^http/, 'ws')}">`)); }
fs.rmSync(site, { recursive: true, force: true });
console.log('Ready in dist/');

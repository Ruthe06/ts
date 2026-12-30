// With Supabase set up, Supabase is the database. Any number of servers may run at once (Vercel starts and stops them as it likes):
// each keeps a copy in memory, brings it up to date before every request, and answers only after the changes are saved in Supabase.
// If another server saved something in between, the request is simply done again on the new data.
// Needs SUPABASE_URL, SUPABASE_KEY (secret key, server only) and SUPABASE_PUBLIC_KEY (publishable key, for live messages), or url, key and public in DATA_DIR/supabase.json.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import { DatabaseSync } from 'node:sqlite';
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); }), q = (s) => `"${s.replace(/"/g, '""')}"`, BUCKET = 'panel', OWN = ['cloud_outbox', 'cloud_meta', 'cloud_files'];
/* the names are also the ones the Supabase integration of Vercel fills in by itself */
const envOf = (...l) => l.map((k) => process.env[k]?.trim()).find(Boolean) || '';

export const connect = async (DATA) => {
  const conf = path.join(DATA, 'supabase.json'); let c = {}; try { c = JSON.parse(fs.readFileSync(conf, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw new Error(`${conf} cannot be read: ${e.message}`); }
  const URL_ = (envOf('SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL') || c.url || '').replace(/\/+$/, ''), KEY = envOf('SUPABASE_KEY', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY') || c.key || ''; if (!URL_ || !KEY) return null;
  let PUBLIC = envOf('SUPABASE_PUBLIC_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY') || c.public || '';
  /* the browser gets this one, so a secret key must never stand here by mistake */
  if (PUBLIC === KEY || PUBLIC.startsWith('sb_secret_') || (PUBLIC.startsWith('ey') && !Buffer.from(PUBLIC.split('.')[1] || '', 'base64url').toString().includes('"anon"'))) { console.error('SUPABASE_PUBLIC_KEY is not the publishable key, so it is not used.'); PUBLIC = ''; }
  const auth = { apikey: KEY, ...(KEY.startsWith('ey') ? { authorization: `Bearer ${KEY}` } : {}) };
  const call = async (method, where, data, more = {}, ms = 30000) => {
    const raw = Buffer.isBuffer(data); let r; try { r = await fetch(`${URL_}${where}`, { method, headers: { ...auth, ...(data === undefined ? {} : { 'content-type': raw ? 'application/octet-stream' : 'application/json' }), ...more }, body: raw ? data : data === undefined ? undefined : JSON.stringify(data), signal: AbortSignal.timeout(ms) }); } catch (e) { throw new Error(`Supabase cannot be reached (${e.cause?.code || e.name}).`); }
    if (r.ok) return r; const t = (await r.text()).slice(0, 300); throw Object.assign(new Error(`Supabase answered ${r.status}: ${t}`), { status: r.status, moved: t.includes('panel_moved') });
  };
  const rpc = async (name, args) => { try { const t = await (await call('POST', `/rest/v1/rpc/${name}`, args)).text(); return t ? JSON.parse(t) : null; } catch (e) { if (e.status === 404) throw new Error('The database is not prepared yet. Run panel/supabase.sql once in the SQL editor of Supabase.'); throw e; } };
  const obj = (p, kind = 'object') => `/storage/v1/${kind}/${BUCKET}/${p.split('/').map(encodeURIComponent).join('/')}`;
  const store = {
    put: (p, data) => call('POST', obj(p), data, { 'x-upsert': 'true' }, 120000),
    get: async (p) => { try { return await call('GET', obj(p), undefined, {}, 120000); } catch (e) { if ([400, 404].includes(e.status)) return null; throw e; } },
    /* uploads that were never used */
    tidy: async () => { const l = await (await call('POST', `/storage/v1/object/list/${BUCKET}`, { prefix: 'tmp', limit: 100 })).json(); for (const f of l) if (f.created_at && Date.now() - Date.parse(f.created_at) > 864e5) await store.drop(`tmp/${f.name}`); },
    drop: (p) => call('DELETE', obj(p)).catch((e) => { if (![400, 404].includes(e.status)) console.error(`File ${p}: ${e.message}`); }),
  };

  /* ---- The copy in memory ---- */
  let db, tables = new Map(), version = null, shape = '', at = '';
  const all = (s, ...a) => db.prepare(s).all(...a), has = (t) => all("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?", t).length > 0;
  const look = () => {
    tables = new Map(all("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").filter((t) => !OWN.includes(t.name)).map(({ name }) => { const i = all(`PRAGMA table_info(${q(name)})`), pk = i.filter((x) => x.pk).sort((a, b) => a.pk - b.pk).map((x) => x.name); if (!pk.length) throw new Error(`The table ${name} needs a primary key.`); return [name, { pk, cols: Object.fromEntries(i.map((x) => [x.name, /INT/i.test(x.type) ? 'bigint' : /REAL|FLOA|DOUB/i.test(x.type) ? 'double' : 'text'])) }]; }));
    for (const [t, { pk }] of tables) {
      const key = (r) => `json_array(${pk.map((k) => `${r}.${q(k)}`).join()})`, add = (r) => `INSERT INTO cloud_outbox (t, k) VALUES ('${t}', ${key(r)});`;
      for (const [n, sql] of [['i', `AFTER INSERT ON ${q(t)} BEGIN ${add('NEW')} END`], ['u', `AFTER UPDATE ON ${q(t)} BEGIN ${add('NEW')} END`], ['k', `AFTER UPDATE ON ${q(t)} WHEN ${key('NEW')} <> ${key('OLD')} BEGIN ${add('OLD')} END`], ['d', `AFTER DELETE ON ${q(t)} BEGIN ${add('OLD')} END`]]) db.exec(`DROP TRIGGER IF EXISTS cloud_${t}_${n}; CREATE TRIGGER cloud_${t}_${n} ${sql}`);
    }
  };
  const ddlOf = () => all("SELECT sql FROM sqlite_master WHERE type IN ('table', 'index') AND sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND tbl_name NOT IN ('cloud_outbox', 'cloud_meta', 'cloud_files') ORDER BY type DESC, rowid").map((r) => r.sql);
  const setSeq = (seq) => { for (const [t, n] of Object.entries(seq || {})) if (has(t) && !db.prepare('UPDATE sqlite_sequence SET seq = ? WHERE name = ?').run(n, t).changes) db.prepare('INSERT INTO sqlite_sequence (name, seq) VALUES (?, ?)').run(t, n); };
  /* what other servers saved comes in as it is: no checks, no triggers' notes */
  const apply = (d) => {
    db.exec('PRAGMA foreign_keys = OFF; BEGIN');
    try {
      if (d.full) for (const t of tables.keys()) db.exec(`DELETE FROM ${q(t)}`);
      const known = d.tables.filter((x) => tables.has(x.t));
      for (const { t, keys } of known) if (keys) { const s = db.prepare(`DELETE FROM ${q(t)} WHERE ${tables.get(t).pk.map((p) => `${q(p)} = ?`).join(' AND ')}`); for (const k of keys) s.run(...k); }
      for (const { t, up } of known) if (up.length) { const cols = Object.keys(tables.get(t).cols).filter((k) => k in up[0]), s = db.prepare(`INSERT INTO ${q(t)} (${cols.map(q).join()}) VALUES (${cols.map(() => '?').join()})`); for (const r of up) s.run(...cols.map((k) => r[k])); }
      setSeq(d.seq); db.exec('DELETE FROM cloud_outbox; COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; } finally { db.exec('PRAGMA foreign_keys = ON'); }
    version = d.version;
  };
  const pull = async () => {
    const d = await rpc('panel_sync', { p_since: version }); at = new Date().toISOString(); if (d.version === version && !d.full) return;
    if (shape && JSON.stringify(d.ddl) !== shape) throw Object.assign(new Error('A newer version of the panel is running. Reload the page.'), { status: 503 });
    apply(d);
  };
  const clean = (r) => { for (const k in r) if (typeof r[k] === 'string') { if (r[k].includes('\0')) r[k] = r[k].replaceAll('\0', ''); r[k] = r[k].toWellFormed(); } return r; };
  /* the rows that changed here, as they are now */
  const changes = (limit = Infinity) => {
    const m = new Map(), seen = new Set(); let size = 0, last = 0;
    for (const x of all('SELECT * FROM cloud_outbox ORDER BY seq')) {
      if (size > limit) break; last = x.seq; const id = `${x.t} ${x.k}`, d = tables.get(x.t); if (!d || seen.has(id)) continue; seen.add(id);
      const k = JSON.parse(x.k), row = db.prepare(`SELECT * FROM ${q(x.t)} WHERE ${d.pk.map((p) => `${q(p)} = ?`).join(' AND ')}`).get(...k); if (!m.has(x.t)) m.set(x.t, { t: x.t, pk: d.pk, up: [], del: [] });
      if (row) { m.get(x.t).up.push(clean({ ...row })); size += JSON.stringify(row).length; } else m.get(x.t).del.push(Object.fromEntries(d.pk.map((p, i) => [p, k[i]])));
    }
    return { list: [...m.values()], last };
  };
  const push = async (list, ddl = null) => rpc('panel_save', { p_version: version, p_changes: list, p_ddl: ddl, p_seq: Object.fromEntries(all("SELECT name, seq FROM sqlite_sequence WHERE name != 'cloud_outbox'").map((r) => [r.name, r.seq])), p_writer: 'app' });

  /* ---- One request after the other; everything of a request is saved together ---- */
  let ctx = null, line = Promise.resolve(), waits = (p) => p; const fresh = () => ({ files: [], drops: [], notes: [], after: [] });
  const once = async (fn) => {
    for (let n = 0; ; n += 1) {
      await pull(); ctx = fresh(); const mine = ctx; let v, saved = [];
      db.exec('BEGIN');
      try {
        v = await fn(); const { list } = changes();
        if (list.length) { saved = mine.files.map((f) => f.path); await Promise.all(mine.files.map((f) => store.put(f.path, f.data))); const to = await push(list); db.exec('DELETE FROM cloud_outbox'); version = to; }
        db.exec('COMMIT');
      } catch (e) {
        if (db.isTransaction) db.exec('ROLLBACK'); ctx = null; await Promise.all(saved.map(store.drop));
        if (e.moved && n < 15) { await wait(Math.random() * 40 * (n + 1)); continue; } throw e;
      }
      ctx = null; await Promise.all([...mine.drops.map((p) => store.drop(p)), tell(mine.notes)]); for (const f of mine.after) later(f); return v;
    }
  };
  const turn = (fn) => { const p = line.then(() => once(fn)); line = p.catch(() => {}); return p; };
  /* work that goes on after the answer; Vercel is told to wait for it */
  const later = (fn) => { waits(Promise.resolve().then(fn).catch((e) => console.error(e))); };
  /* messages to open browsers, over Supabase Realtime */
  const tell = async (notes) => { if (!PUBLIC || !notes.length) return; const one = notes.filter((m, i) => m.payload.t !== 'news' || notes.findIndex((x) => x.topic === m.topic && x.payload.t === 'news') === i); try { await call('POST', '/realtime/v1/api/broadcast', { messages: one.map((m) => ({ topic: m.topic, event: 'm', payload: m.payload, private: false })) }, {}, 8000); } catch (e) { console.error(`Live messages: ${e.message}`); } };

  /* ---- The start ---- */
  const open = async () => {
    let d; for (let n = 0; ; n += 1) { try { d = await rpc('panel_sync', { p_since: null }); break; } catch (e) { if (n > 2 || (e.status && e.status < 500)) throw e; await wait(500 * (n + 1)); } }
    db = new DatabaseSync(':memory:'); db.exec('CREATE TABLE cloud_outbox (seq INTEGER PRIMARY KEY AUTOINCREMENT, t TEXT NOT NULL, k TEXT NOT NULL)');
    const mine = path.join(DATA, 'panel.db'); let move = null;
    /* a panel that ran on this computer before: its data goes up once, unless Supabase is already in use */
    if (!process.env.VERCEL && fs.existsSync(mine)) {
      const old = new DatabaseSync(mine, { readOnly: true }); let moved, data; const inOld = (t) => old.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(t);
      try {
        moved = fs.existsSync(path.join(DATA, 'moved-to-supabase.txt')); data = inOld('admin') && old.prepare('SELECT 1 FROM admin').get();
        if (data && !moved) {
          const known = inOld('cloud_meta') && old.prepare("SELECT value FROM cloud_meta WHERE key = 'holder'").get()?.value || c.holder, ours = !d.ddl || (d.writer && d.writer === known);
          if (ours || process.env.CLOUD_TAKE === 'local') {
            move = { ddl: old.prepare("SELECT sql FROM sqlite_master WHERE type IN ('table', 'index') AND sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND tbl_name NOT IN ('cloud_outbox', 'cloud_meta', 'cloud_files') ORDER BY type DESC, rowid").all().map((r) => r.sql), tables: [], seq: inOld('sqlite_sequence') ? Object.fromEntries(old.prepare("SELECT name, seq FROM sqlite_sequence WHERE name != 'cloud_outbox'").all().map((r) => [r.name, r.seq])) : {} };
            for (const { name: t } of old.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all()) if (!OWN.includes(t)) move.tables.push({ t, up: old.prepare(`SELECT * FROM ${q(t)}`).all() });
          } else if (process.env.CLOUD_TAKE !== 'cloud') throw new Error(`This folder has data of its own (${mine}), and Supabase is already in use with other data. Nothing was changed. Start once with CLOUD_TAKE=cloud to use the data of Supabase (the file here stays), or CLOUD_TAKE=local to replace the data of Supabase with the data here.`);
        }
      } finally { old.close(); }
    }
    const from = move || d; db.exec('BEGIN'); for (const sql of from.ddl || []) if (!/^CREATE TABLE "?cloud_files/i.test(sql)) db.exec(sql); db.exec('COMMIT');
    look(); shape = ''; apply({ ...from, full: false, version: d.version, tables: from.tables || [] });
    if (move) { /* all of it is new for Supabase; what only Supabase has goes away there */
      for (const { t, up } of d.tables || []) if (tables.has(t)) for (const r of up) db.prepare('INSERT INTO cloud_outbox (t, k) VALUES (?, ?)').run(t, JSON.stringify(tables.get(t).pk.map((k) => r[k])));
      for (const [t, { pk }] of tables) db.exec(`INSERT INTO cloud_outbox (t, k) SELECT '${t}', json_array(${pk.map(q).join()}) FROM ${q(t)}`);
    }
    start = { d, move }; return db;
  };
  let start = null;
  /* after the program has added its new tables and columns */
  const attach = async () => {
    const before = new Map([...tables].map(([t, x]) => [t, Object.keys(x.cols).join()])); db.exec('BEGIN'); look(); db.exec('COMMIT'); const ddl = ddlOf(), text = JSON.stringify(ddl);
    /* a new column has a first value in every row */
    for (const [t, { pk, cols }] of tables) if (before.has(t) && before.get(t) !== Object.keys(cols).join()) db.exec(`INSERT INTO cloud_outbox (t, k) SELECT '${t}', json_array(${pk.map(q).join()}) FROM ${q(t)}`);
    const other = text !== JSON.stringify(start.d.ddl);
    if (other || start.move) await rpc('panel_tables', { p_tables: [...tables].map(([t, v]) => ({ t, ...v })) });
    if (start.move) { const dir = path.join(DATA, 'files'), l = fs.existsSync(dir) ? fs.readdirSync(dir) : []; console.log(`Sending the data and ${l.length} files of this computer to Supabase…`); while (l.length) await Promise.all(l.splice(0, 5).map((f) => store.put(`files/${f}`, fs.readFileSync(path.join(dir, f))))); }
    for (let first = other; ;) {
      const { list, last } = changes(1500000); if (!list.length && !first) break;
      try { version = await push(list, other ? ddl : null); db.prepare('DELETE FROM cloud_outbox WHERE seq <= ?').run(last); first = false; } catch (e) {
        /* another server was faster: with the same tables its data counts, otherwise this one starts again */
        const s = e.moved && await rpc('panel_sync', { p_since: null }); if (!s || start.move || JSON.stringify(s.ddl) !== text) throw e; apply(s); break;
      }
    }
    shape = text; if (start.move) fs.writeFileSync(path.join(DATA, 'moved-to-supabase.txt'), `The data of this computer went to Supabase on ${new Date().toISOString()}. The panel now works with Supabase; panel.db is only an old copy.\n`);
    start = null; console.log(`Supabase is connected: ${new URL(URL_).hostname}${PUBLIC ? '' : '. Without SUPABASE_PUBLIC_KEY messages come a few seconds later'}`);
  };
  return {
    open, attach, turn, later, store, url: URL_, public: PUBLIC, waitUntil: (f) => { waits = f; },
    keep: (p, data) => { ctx.files.push({ path: p, data }); }, drop: (p) => { ctx.drops.push(p); }, note: (topic, payload) => { ctx.notes.push({ topic, payload }); }, after: (f) => { ctx.after.push(f); },
    /* a place where the browser can put a large file straight into the storage */
    ticket: async () => { const name = `tmp/${crypto.randomBytes(24).toString('base64url')}`, r = await (await call('POST', obj(name, 'object/upload/sign'), {})).json(); return { name, to: `${URL_}/storage/v1${r.url}` }; },
    stream: (r) => Readable.fromWeb(r.body), status: () => ({ ok: true, waiting: 0, at, error: '' }),
  };
};

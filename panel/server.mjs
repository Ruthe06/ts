// Admin panel (/admin), staff (/staff) and client panel (/client/<secret link>), served together with the website in dist/.
//   npm run panel        No packages needed: Node's own web server and SQLite.
// On Vercel the same program runs as a function (api/index.mjs); its data then stands in Supabase (cloud.mjs).
// Settings (environment): PORT, HOST, DATA_DIR, TRUST_PROXY=1 when it runs behind a proxy that adds X-Forwarded-*.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { DatabaseSync } from 'node:sqlite';
import { team, PLAN } from './team.mjs';
import { website } from './website.mjs';
import { numbers, platformOf } from './numbers.mjs';
import { handling } from './handling.mjs';
import { chat } from './chat.mjs';
import { desk } from './desk.mjs';
import { calls, TABLES as CALL_TABLES } from './calls.mjs';
import { connect } from './cloud.mjs';
import { flow, jobFrom, stageOf } from './flow.mjs';

const here = import.meta.dirname, PUBLIC = path.join(here, 'public');
const VERCEL = Boolean(process.env.VERCEL), DATA = path.resolve(process.env.DATA_DIR || (VERCEL ? path.join(os.tmpdir(), 'panel') : path.join(here, 'data'))), FILES = path.join(DATA, 'files');
const PORT = Number(process.env.PORT || 4000), HOST = process.env.HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1'), PROXY = VERCEL || process.env.TRUST_PROXY === '1';
if (!VERCEL) fs.mkdirSync(FILES, { recursive: true });

/* ---------- Data ---------- */
/* with Supabase set up, that is the database and this program only holds a copy in memory */
const halt = (e) => { if (VERCEL) throw e; console.error(`\nThe panel did not start. ${e.message}\n`); process.exit(1); };
let sky = null, db; try { sky = await connect(DATA); if (VERCEL && !sky) throw new Error('The panel is not connected to Supabase yet. Add SUPABASE_URL, SUPABASE_KEY and SUPABASE_PUBLIC_KEY in Vercel (Settings, Environment Variables) and deploy again.'); db = sky ? await sky.open() : new DatabaseSync(path.join(DATA, 'panel.db'), { timeout: 5000 }); } catch (e) { halt(e); }
/* without Supabase there is one server and one file: a turn is just the work itself */
const turn = sky ? sky.turn : async (fn) => fn(), later = (fn) => { if (sky) sky.after(fn); else Promise.resolve().then(fn).catch((e) => console.error(e)); };
db.exec(`PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS admin (id INTEGER PRIMARY KEY CHECK (id = 1), email TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS clients (id INTEGER PRIMARY KEY, business TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '',
  instagram TEXT NOT NULL DEFAULT '', youtube TEXT NOT NULL DEFAULT '', facebook TEXT NOT NULL DEFAULT '', website TEXT NOT NULL DEFAULT '', about TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
  logo TEXT NOT NULL DEFAULT '', token TEXT NOT NULL UNIQUE, shared INTEGER NOT NULL DEFAULT 1, created TEXT NOT NULL DEFAULT (date('now')));
CREATE TABLE IF NOT EXISTS items (id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE, title TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'Reel', stage INTEGER NOT NULL DEFAULT 0,
  script TEXT NOT NULL DEFAULT '', file TEXT NOT NULL DEFAULT '', file_name TEXT NOT NULL DEFAULT '', shoot_date TEXT NOT NULL DEFAULT '', post_date TEXT NOT NULL DEFAULT '', delivered_date TEXT NOT NULL DEFAULT '',
  link TEXT NOT NULL DEFAULT '', views INTEGER, likes INTEGER, comments INTEGER, shares INTEGER, saves INTEGER, stats_date TEXT NOT NULL DEFAULT '');
CREATE INDEX IF NOT EXISTS items_client ON items(client_id);
CREATE TABLE IF NOT EXISTS staff (id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL, role TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', salt TEXT NOT NULL, hash TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, face_id TEXT NOT NULL DEFAULT '', face_key TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS client_staff (client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE, staff_id INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE, lead INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (client_id, staff_id));
CREATE TABLE IF NOT EXISTS planned (client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE, month TEXT NOT NULL, PRIMARY KEY (client_id, month));
CREATE TABLE IF NOT EXISTS campaigns (id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE, name TEXT NOT NULL, platform TEXT NOT NULL DEFAULT '', goal TEXT NOT NULL DEFAULT '', start_date TEXT NOT NULL DEFAULT '', end_date TEXT NOT NULL DEFAULT '', link TEXT NOT NULL DEFAULT '', paused INTEGER NOT NULL DEFAULT 0, budget INTEGER, spent INTEGER, reach INTEGER, clicks INTEGER, leads INTEGER, updated TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS tasks (id INTEGER PRIMARY KEY, staff_id INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE, client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL, title TEXT NOT NULL, details TEXT NOT NULL DEFAULT '', due TEXT NOT NULL DEFAULT '', status INTEGER NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT '', link TEXT NOT NULL DEFAULT '', submitted_at TEXT NOT NULL DEFAULT '', feedback TEXT NOT NULL DEFAULT '', created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS reports (staff_id INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE, date TEXT NOT NULL, text TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (staff_id, date));
CREATE TABLE IF NOT EXISTS attendance (staff_id INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE, date TEXT NOT NULL, in_at TEXT NOT NULL DEFAULT '', out_at TEXT NOT NULL DEFAULT '', leave INTEGER NOT NULL DEFAULT 0, by_admin INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (staff_id, date));
CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY, staff_id INTEGER REFERENCES staff(id) ON DELETE CASCADE, client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE, text TEXT NOT NULL, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS track (staff_id INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE, date TEXT NOT NULL, slot INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 0, idle INTEGER NOT NULL DEFAULT 0, away INTEGER NOT NULL DEFAULT 0, whole INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (staff_id, date, slot));
CREATE TABLE IF NOT EXISTS task_files (id INTEGER PRIMARY KEY, task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE, file TEXT NOT NULL, name TEXT NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS docs (id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE, file TEXT NOT NULL, name TEXT NOT NULL, size INTEGER NOT NULL, by_name TEXT NOT NULL DEFAULT '', at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS posts (id INTEGER PRIMARY KEY, item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE, platform TEXT NOT NULL, link TEXT NOT NULL, at TEXT NOT NULL DEFAULT '', views INTEGER, likes INTEGER, comments INTEGER, shares INTEGER, saves INTEGER, checked TEXT NOT NULL DEFAULT '', trouble TEXT NOT NULL DEFAULT '', UNIQUE (item_id, platform));
CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY, item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE, who TEXT NOT NULL, text TEXT NOT NULL, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS talk (id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE, side TEXT NOT NULL, kind TEXT NOT NULL, who TEXT NOT NULL, text TEXT NOT NULL, at TEXT NOT NULL, follow TEXT NOT NULL DEFAULT '', seen INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS talk_client ON talk(client_id);
CREATE TABLE IF NOT EXISTS teams (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS team_staff (team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE, staff_id INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE, PRIMARY KEY (team_id, staff_id));
CREATE TABLE IF NOT EXISTS meetings (id INTEGER PRIMARY KEY AUTOINCREMENT, team_id INTEGER REFERENCES teams(id) ON DELETE CASCADE, title TEXT NOT NULL, link TEXT NOT NULL, start TEXT NOT NULL, minutes INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS meeting_in (meeting_id INTEGER NOT NULL REFERENCES meetings(id) ON DELETE CASCADE, person INTEGER NOT NULL, at TEXT NOT NULL, PRIMARY KEY (meeting_id, person));
CREATE TABLE IF NOT EXISTS chat (id INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT NOT NULL, from_id INTEGER NOT NULL, who TEXT NOT NULL, text TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'text', meeting_id INTEGER, at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS chat_room ON chat(room, id);
CREATE TABLE IF NOT EXISTS chat_seen (room TEXT NOT NULL, person INTEGER NOT NULL, last INTEGER NOT NULL, PRIMARY KEY (room, person));
CREATE TABLE IF NOT EXISTS alert_seen (chat_id INTEGER NOT NULL REFERENCES chat(id) ON DELETE CASCADE, person INTEGER NOT NULL, PRIMARY KEY (chat_id, person));
CREATE TABLE IF NOT EXISTS daily (post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE, date TEXT NOT NULL, views INTEGER, likes INTEGER, comments INTEGER, shares INTEGER, saves INTEGER, PRIMARY KEY (post_id, date));
CREATE TABLE IF NOT EXISTS asks (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, from_id INTEGER NOT NULL, from_name TEXT NOT NULL, from_team INTEGER REFERENCES teams(id) ON DELETE SET NULL, to_key TEXT NOT NULL, title TEXT NOT NULL, urgent INTEGER NOT NULL DEFAULT 0, start TEXT NOT NULL DEFAULT '', until TEXT NOT NULL DEFAULT '', state INTEGER NOT NULL DEFAULT 0, taker TEXT NOT NULL DEFAULT '', at TEXT NOT NULL, touched TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ask_words (id INTEGER PRIMARY KEY AUTOINCREMENT, ask_id INTEGER NOT NULL REFERENCES asks(id) ON DELETE CASCADE, from_id INTEGER NOT NULL, who TEXT NOT NULL, text TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'text', at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS ask_words_ask ON ask_words(ask_id, id);
CREATE TABLE IF NOT EXISTS ask_seen (ask_id INTEGER NOT NULL REFERENCES asks(id) ON DELETE CASCADE, person INTEGER NOT NULL, last INTEGER NOT NULL, PRIMARY KEY (ask_id, person));
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS beats (staff_id INTEGER PRIMARY KEY REFERENCES staff(id) ON DELETE CASCADE, at INTEGER NOT NULL, minute INTEGER NOT NULL, date TEXT NOT NULL, slot INTEGER NOT NULL, state TEXT NOT NULL, whole INTEGER NOT NULL, since INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS tries (k TEXT PRIMARY KEY, n INTEGER NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS site (part TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS site_past (id INTEGER PRIMARY KEY AUTOINCREMENT, what TEXT NOT NULL, files TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS site_files (name TEXT PRIMARY KEY);
${CALL_TABLES}`);
/* an older database gets the new columns; a copy of it is kept first */
const lacks = (table, column) => !db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column);
if ((lacks('clients', 'plan_reels') || lacks('attendance', 'in_place') || lacks('tasks', 'proof') || lacks('items', 'step') || lacks('attendance', 'breaks')) && db.prepare('SELECT (SELECT count(*) FROM clients) + (SELECT count(*) FROM staff) n').get().n) db.exec(`VACUUM INTO '${path.join(DATA, `before-update-${Date.now()}.db`).replace(/'/g, "''")}'`);
if (lacks('attendance', 'in_place')) db.exec("BEGIN; ALTER TABLE attendance ADD COLUMN in_place TEXT NOT NULL DEFAULT ''; ALTER TABLE attendance ADD COLUMN out_place TEXT NOT NULL DEFAULT ''; COMMIT;");
/* tasks became a to-do list: done or not done; staff save their face again, now with the camera */
if (lacks('tasks', 'proof')) db.exec("BEGIN; ALTER TABLE tasks ADD COLUMN proof INTEGER NOT NULL DEFAULT 0; ALTER TABLE tasks ADD COLUMN done_at TEXT NOT NULL DEFAULT ''; UPDATE tasks SET status = CASE WHEN status >= 2 THEN 3 ELSE 0 END; ALTER TABLE staff ADD COLUMN face_photo TEXT NOT NULL DEFAULT ''; UPDATE staff SET face_id = '', face_key = ''; ALTER TABLE attendance ADD COLUMN in_photo TEXT NOT NULL DEFAULT ''; ALTER TABLE attendance ADD COLUMN out_photo TEXT NOT NULL DEFAULT ''; ALTER TABLE attendance ADD COLUMN photo_at INTEGER NOT NULL DEFAULT 0; COMMIT;");
if (lacks('clients', 'plan_reels')) {
  db.exec(`BEGIN; ${[...Object.keys(PLAN), 'plan_auto'].map((k) => `ALTER TABLE clients ADD COLUMN ${k} INTEGER NOT NULL DEFAULT 0;`).join('')} ALTER TABLE clients ADD COLUMN lead_days INTEGER NOT NULL DEFAULT 5; ALTER TABLE clients ADD COLUMN start_date TEXT NOT NULL DEFAULT ''; ALTER TABLE sessions ADD COLUMN staff_id INTEGER REFERENCES staff(id) ON DELETE CASCADE; COMMIT;`);
}
/* minutes between a check-out and coming back on the same day */
if (lacks('attendance', 'breaks')) db.exec('ALTER TABLE attendance ADD COLUMN breaks INTEGER NOT NULL DEFAULT 0');
/* works got their steps, staff their job, and a work can be posted in several places */
if (lacks('items', 'step')) {
  db.exec("BEGIN; ALTER TABLE items ADD COLUMN step INTEGER NOT NULL DEFAULT 0; ALTER TABLE items ADD COLUMN writer_id INTEGER REFERENCES staff(id) ON DELETE SET NULL; ALTER TABLE items ADD COLUMN editor_id INTEGER REFERENCES staff(id) ON DELETE SET NULL; ALTER TABLE items ADD COLUMN footage TEXT NOT NULL DEFAULT ''; ALTER TABLE items ADD COLUMN cut TEXT NOT NULL DEFAULT ''; ALTER TABLE items ADD COLUMN back TEXT NOT NULL DEFAULT ''; ALTER TABLE items ADD COLUMN back_by TEXT NOT NULL DEFAULT ''; UPDATE items SET step = CASE WHEN stage = 5 THEN 7 WHEN stage = 4 THEN 6 WHEN stage = 3 OR (stage > 0 AND (script != '' OR file != '')) THEN 3 ELSE 0 END; ALTER TABLE staff ADD COLUMN job TEXT NOT NULL DEFAULT 'other'; ALTER TABLE clients ADD COLUMN whatsapp TEXT NOT NULL DEFAULT ''; ALTER TABLE clients ADD COLUMN address TEXT NOT NULL DEFAULT ''; ALTER TABLE clients ADD COLUMN links TEXT NOT NULL DEFAULT '[]'; ALTER TABLE campaigns ADD COLUMN engagement INTEGER;");
  for (const s of db.prepare('SELECT id, role FROM staff').all()) db.prepare('UPDATE staff SET job = ? WHERE id = ?').run(jobFrom(s.role), s.id);
  for (const i of db.prepare("SELECT * FROM items WHERE link != ''").all()) db.prepare('INSERT INTO posts (item_id, platform, link, views, likes, comments, shares, saves, checked) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(i.id, platformOf(i.link), i.link, i.views, i.likes, i.comments, i.shares, i.saves, i.stats_date);
  db.exec('COMMIT;');
}
const one = (sql, ...a) => db.prepare(sql).get(...a), all = (sql, ...a) => db.prepare(sql).all(...a), run = (sql, ...a) => db.prepare(sql).run(...a);

/* ---------- Helpers ---------- */
class Stop extends Error { constructor(status, message) { super(message); this.status = status; } }
const need = (ok, message, status = 400) => { if (!ok) throw new Stop(status, message); };
const secret = (n = 24) => crypto.randomBytes(n).toString('base64url');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const scrypt = promisify(crypto.scrypt);
const hashOf = async (password, salt) => (await scrypt(password, salt, 64)).toString('hex');
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
/* the studio is in India: "today" is the date there, wherever the server stands */
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: process.env.TIME_ZONE || 'Asia/Kolkata' }).format(new Date());
const text = (v, max, name) => { need(v == null || typeof v === 'string', `${name} is not valid.`); const s = (v ?? '').trim(); need(s.length <= max, `${name} is too long.`); return s; };
const date = (v, name) => { const s = text(v, 10, name); need(!s || (/^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s)), `${name} is not a valid date.`); return s; };
const link = (v, name) => {
  let s = text(v, 600, name);
  if (!s) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = `https://${s}`;
  let u; try { u = new URL(s); } catch { /* below */ }
  need(u && /^https?:$/.test(u.protocol) && u.hostname.includes('.'), `${name} is not a valid link.`);
  return u.href;
};
const count = (v, name) => { if (v === '' || v == null) return null; const n = Number(v); need(Number.isSafeInteger(n) && n >= 0, `${name} must be a whole number.`); return n; };

const tooBig = (max) => new Stop(413, `That file is too large. The limit is ${Math.round(max / 1048576)} MB.`);
const read = (req, max) => req.raw ? (req.raw.length > max ? Promise.reject(tooBig(max)) : Promise.resolve(req.raw)) : new Promise((ok, no) => {
  const parts = []; let size = 0;
  req.on('data', (c) => { size += c.length; if (size > max) { no(tooBig(max)); req.resume(); parts.length = 0; } else parts.push(c); });
  req.on('end', () => ok(Buffer.concat(parts))); req.on('error', no);
});
const body = async (req) => {
  need(/^application\/json/.test(req.headers['content-type'] || ''), 'Send JSON.', 415);
  let v; try { v = JSON.parse((await read(req, 1048576)).toString('utf8')); } catch (e) { if (e instanceof Stop) throw e; }
  need(v && typeof v === 'object' && !Array.isArray(v), 'The request could not be read.');
  return v;
};

/* ---------- Signing in ---------- */
const DAYS = 14;
/* two panels, two sign-ins: the admin's is never used on the staff page, nor the other way round.
   The page says which one it is; a plain link (a picture, a download) says nothing and may use either. */
const panelOf = (req) => (['admin', 'staff'].includes(req.headers['x-panel']) ? req.headers['x-panel'] : '');
const cookieOf = (req, panel) => new RegExp(`(?:^|;\\s*)ts_${panel}=([\\w-]+)`).exec(req.headers.cookie || '')?.[1] || '';
const secure = (req) => PROXY && req.headers['x-forwarded-proto'] === 'https';
const setCookie = (req, res, panel, value, age) => res.setHeader('set-cookie', `ts_${panel}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure(req) ? '; Secure' : ''}`);
/* null, { admin: true } or { staff: … } */
const whoIs = (req, panel = panelOf(req)) => {
  if (!panel) return whoIs(req, 'admin') || whoIs(req, 'staff');
  const c = cookieOf(req, panel), row = c && one('SELECT staff_id FROM sessions WHERE id = ? AND expires > ?', sha(c), Date.now());
  if (!row || (row.staff_id == null) !== (panel === 'admin')) return null;
  if (row.staff_id == null) return { admin: true };
  const staff = one('SELECT * FROM staff WHERE id = ? AND active = 1', row.staff_id);
  return staff ? { staff } : null;
};
const hostOf = (req) => (PROXY && req.headers['x-forwarded-host']) || req.headers.host;
const start = (req, res, staff = null) => { const id = secret(32); run('DELETE FROM sessions WHERE expires < ?', Date.now()); run('INSERT INTO sessions (id, expires, staff_id) VALUES (?, ?, ?)', sha(id), Date.now() + DAYS * 864e5, staff); setCookie(req, res, staff ? 'staff' : 'admin', id, DAYS * 86400); };
/* five wrong passwords for one account from one address, or thirty from one address, then a fifteen minute wait */
const from = (req) => (PROXY && (req.headers['x-forwarded-for'] || '').split(',').at(-1).trim()) || req.socket.remoteAddress;
const keys = (req, name) => [[sha(`${from(req)}|${String(name).toLowerCase().slice(0, 160)}`), 5], [sha(`${from(req)}`), 30]];
const gate = (req, name = '') => { for (const [k, max] of keys(req, name)) { const t = one('SELECT * FROM tries WHERE k = ? AND at > ?', k, Date.now() - 9e5); need(!t || t.n < max, 'Too many tries. Wait 15 minutes and try again.', 429); } };
const missed = (req, name = '') => { run('DELETE FROM tries WHERE at <= ?', Date.now() - 9e5); for (const [k] of keys(req, name)) run('INSERT INTO tries VALUES (?, 1, ?) ON CONFLICT DO UPDATE SET n = n + 1, at = excluded.at', k, Date.now()); };
/* the very first account can only be made with the code shown in this window */
/* easy to read and type (no 0/O or 1/I), and the same after a restart until the account exists */
const CODE = path.join(DATA, 'setup-code.txt'), plain = (v) => String(v ?? '').split('setup=').pop().toUpperCase().replace(/[^A-Z0-9]/g, '');
let setupCode = '';
/* on your own computer nobody else can reach the panel, so no code is asked there; online it always is */
const atHome = (req) => HOST === '127.0.0.1' && !PROXY && !req.headers['x-forwarded-for'] && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '');
if (VERCEL) setupCode = plain(process.env.SETUP_CODE);
else if (!one('SELECT 1 FROM admin')) {
  if (fs.existsSync(CODE)) setupCode = plain(fs.readFileSync(CODE, 'utf8'));
  if (setupCode.length !== 8) { setupCode = Array.from({ length: 8 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[crypto.randomInt(32)]).join(''); fs.writeFileSync(CODE, setupCode); }
}
const password = (v) => { need(typeof v === 'string' && v.length >= 10 && v.length <= 200, 'Use a password with at least 10 characters.'); return v; };
const email = (v, name = 'Email') => { const s = text(v, 160, name); need(!s || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s), `${name} is not valid.`); return s; };

/* ---------- Clients and their work ---------- */
export const KINDS = ['Reel', 'Video', 'Short', 'Story', 'Post', 'Poster', 'Ad', 'Photo shoot'];
/* a staff member only reaches the clients they are allocated to */
const client = (id, me = { admin: true }) => { const c = one('SELECT * FROM clients WHERE id = ?', Number(id)); need(c && (me.admin || one('SELECT 1 FROM client_staff WHERE client_id = ? AND staff_id = ?', c.id, me.staff.id)), 'This client was not found.', 404); return c; };
const item = (id, me = { admin: true }) => { const i = one('SELECT * FROM items WHERE id = ?', Number(id)); need(i, 'This work was not found.', 404); client(i.client_id, me); return i; };
const teamOf = (id) => all('SELECT staff.id, name, role, job, lead FROM client_staff JOIN staff ON staff.id = staff_id WHERE client_id = ? ORDER BY lead DESC, name', id);
const campaignsOf = (id) => all("SELECT * FROM campaigns WHERE client_id = ? ORDER BY start_date DESC, id DESC", id).map(({ client_id, ...c }) => c);
const log = (req, clientId, words) => run('INSERT INTO activity (staff_id, client_id, text, at) VALUES (?, ?, ?, ?)', req.me.staff?.id ?? null, clientId, words, new Date().toISOString());
const setting = (key) => one('SELECT value FROM settings WHERE key = ?', key)?.value || '';
const itemsOf = (id) => all("SELECT * FROM items WHERE client_id = ? ORDER BY COALESCE(NULLIF(post_date, ''), NULLIF(shoot_date, ''), '9999') DESC, id DESC", id);
const outItem = ({ file, client_id, ...i }) => ({ ...i, has_file: Boolean(file) });
const withPosts = (list, clientId) => { const m = posts.postsOf(clientId); return list.map((i) => ({ ...i, posts: (m.get(i.id) || []).map(({ item_id, ...p }) => p) })); };
const extra = (v) => { try { return JSON.parse(v); } catch { return []; } };
const outClient = ({ logo, ...c }) => ({ ...c, links: extra(c.links), shared: Boolean(c.shared), plan_auto: Boolean(c.plan_auto), logo: logo ? logo.slice(0, 8) : '' });
/* what the client sees: no private notes, no phone or email, no secret */
const forClient = ({ business, contact, about, instagram, youtube, facebook, website, logo, links, ...c }) => ({ links: extra(links), ...Object.fromEntries(Object.keys(PLAN).map((k) => [k, c[k]])), business, contact, about, instagram, youtube, facebook, website, logo: logo ? logo.slice(0, 8) : '' });
/* more pages of a client, one on each line: "LinkedIn: https://…" or only the address */
const linkList = (v) => text(v, 6000, 'Other links').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 20).map((l) => { const m = /^([^:/]{1,40}):\s*(?!\/\/)(\S+)$/.exec(l), url = link(m && !/^https?$/i.test(m[1]) ? m[2] : l, `"${l.slice(0, 40)}"`); return { name: m && !/^https?$/i.test(m[1]) ? m[1].trim() : new URL(url).hostname.replace(/^www\./, ''), url }; });
const clientFields = (b) => {
  const f = { business: text(b.business, 120, 'Business name'), contact: text(b.contact, 100, 'Contact person'), phone: text(b.phone, 30, 'Phone'), whatsapp: text(b.whatsapp, 30, 'WhatsApp'), address: text(b.address, 400, 'Address'), links: JSON.stringify(linkList(b.links)), email: email(b.email), instagram: link(b.instagram, 'Instagram'), youtube: link(b.youtube, 'YouTube'), facebook: link(b.facebook, 'Facebook'), website: link(b.website, 'Website'), about: text(b.about, 1000, 'About'), notes: text(b.notes, 4000, 'Private notes') };
  need(f.business, 'Enter the business name.');
  return f;
};
/* only what was sent is changed, and only what this person may change; everything else belongs to the flow */
const itemFields = (b, allowed) => {
  const f = {}, of = { title: () => { const t = text(b.title, 160, 'Title'); need(t, 'Enter a title.'); return t; }, kind: () => (KINDS.includes(b.kind) ? b.kind : 'Reel'), script: () => text(b.script, 60000, 'Script'), shoot_date: () => date(b.shoot_date, 'Shoot date'), post_date: () => date(b.post_date, 'Schedule date'), footage: () => link(b.footage, 'Footage link'), cut: () => link(b.cut, 'Finished video link') };
  for (const k of allowed) if (Object.hasOwn(b, k)) f[k] = of[k]();
  return f;
};
const insert = (table, f) => { const k = Object.keys(f); return Number(run(`INSERT INTO ${table} (${k.join()}) VALUES (${k.map(() => '?').join()})`, ...Object.values(f)).lastInsertRowid); };
const update = (table, id, f) => run(`UPDATE ${table} SET ${Object.keys(f).map((k) => `${k} = ?`).join()} WHERE id = ?`, ...Object.values(f), id);
const drop = (name) => { if (name) { if (sky) sky.drop(`files/${name}`); else fs.rmSync(path.join(FILES, name), { force: true }); } };

const DOCS = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', txt: 'text/plain; charset=utf-8', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };
/* files of tasks and of clients: opened only as a download, pictures also on the page */
const ANY = { ...DOCS, webp: 'image/webp', gif: 'image/gif', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', csv: 'text/csv; charset=utf-8', ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', zip: 'application/zip', psd: 'application/octet-stream', ai: 'application/octet-stream', mp4: 'video/mp4', mov: 'video/quicktime', mp3: 'audio/mpeg' };
const PICTURES = { png: (b) => b.readUInt32BE(0) === 0x89504e47, jpg: (b) => b.readUInt16BE(0) === 0xffd8, webp: (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' };
const keep = (data, ext) => { const name = `${secret(12)}.${ext}`; if (sky) sky.keep(`files/${name}`, data); else fs.writeFileSync(path.join(FILES, name), data); return name; };
/* a file goes out: from this folder, or from the storage of Supabase */
const send = (res, name, head) => {
  if (sky) { res.from = `files/${name}`; res.writeHead(200, head); res.end(); return; }
  const full = path.join(FILES, name), stat = fs.statSync(full, { throwIfNoEntry: false }); need(stat, 'This file is not here any more.', 404);
  res.writeHead(200, { ...head, 'content-length': stat.size }); fs.createReadStream(full).on('error', () => res.destroy()).pipe(res);
};

/* ---------- Answers ---------- */
const json = (res, value, status = 200) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(value)); };
const sendDoc = (res, i) => {
  need(i.file, 'There is no file here.', 404);
  const ext = i.file.split('.').pop();
  send(res, i.file, { 'content-type': DOCS[ext] || 'application/octet-stream', 'content-disposition': `attachment; filename="script.${ext}"; filename*=UTF-8''${encodeURIComponent(i.file_name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`, 'cache-control': 'private, no-store' });
};
/* the file of an upload: { data, ext, name } */
const takeFile = async (q, max) => {
  let name; try { name = path.basename(decodeURIComponent(q.headers['x-file-name'] || '')).slice(-160); } catch { name = ''; }
  const ext = name.split('.').pop().toLowerCase(); need(name.includes('.') && Object.hasOwn(ANY, ext), 'This kind of file cannot be added. Use a picture, PDF, Word, Excel, PowerPoint, text, zip, audio or video file.');
  const data = await read(q, max * 1048576); need(data.length, 'That file is empty.'); return { data, ext, name };
};
const sendAny = (res, f, inline) => {
  const ext = f.file.split('.').pop();
  send(res, f.file, { 'content-type': ANY[ext] || 'application/octet-stream', 'content-disposition': `${inline && /^(png|jpe?g|webp|gif)$/.test(ext) ? 'inline' : 'attachment'}; filename="file.${ext}"; filename*=UTF-8''${encodeURIComponent(f.name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`, 'cache-control': 'private, no-store' });
};
const docsOf = (id) => all('SELECT id, name, size, by_name, at FROM docs WHERE client_id = ? ORDER BY id DESC', id);
const sendLogo = (res, c) => {
  need(c.logo, 'There is no logo here.', 404);
  const ext = c.logo.split('.').pop();
  send(res, c.logo, { 'content-type': `image/${ext === 'jpg' ? 'jpeg' : ext}`, 'cache-control': 'private, max-age=86400' });
};
const viewed = (token) => { const c = one('SELECT * FROM clients WHERE token = ? AND shared = 1', token); need(c, 'This link does not work any more. Ask Town Sparrow for a new one.', 404); return c; };

const posts = numbers({ all, one, run, need, link, text, count, setting, today, zone: process.env.TIME_ZONE || 'Asia/Kolkata', turn });
const way = flow({ one, all, run, insert, update, need, text, body, json, client, item, log, today, viewed, posts, turn, later });
const boss = (id, me) => { const c = client(id, me); way.boss(c.id, me); return c; };
const care = handling({ one, all, run, insert, need, text, date, body, json, client, boss, manages: way.manages, viewed, today, log });
const crew = team({ posts, way, boss, one, all, run, insert, update, need, text, date, count, link, today, sky: () => sky?.status?.() || null, secret, hashOf, body, json, client, outItem, log, setting, read, keep, drop, takeFile, sendAny, turn, later });
const clock = () => new Intl.DateTimeFormat('sv-SE', { timeZone: process.env.TIME_ZONE || 'Asia/Kolkata', dateStyle: 'short', timeStyle: 'short' }).format(new Date()).replace(' ', 'T');
const hub = calls({ sky, turn, whoIs, need, body, json, crew, one, all, run, setting, secret });
const mail = desk({ hub, one, all, run, insert, update, need, text, date, body, json, today });
const talk = chat({ one, all, run, insert, update, need, text, count, link, body, json, clock, crew, mail, hub });
hub.with(talk);
const web = website({ need, text, email, link, body, read, json, DATA, online: Boolean(process.env.DATA_DIR), PICTURES, sky, turn, later: sky?.later, one, all, run });

/* [method, path, who (0 anyone, 1 staff and admin, 2 admin only), what to do] */
const routes = [
  ['GET', '/api/me', 0, (q, res) => json(res, { setup: !one('SELECT 1 FROM admin'), code: !atHome(q), in: Boolean(q.me), role: q.me?.admin ? 'admin' : q.me ? 'staff' : '', name: q.me?.staff?.name || '', id: q.me?.staff?.id || 0, job: q.me?.staff?.job || '', unread: care.waiting(q.me) })],
  ['POST', '/api/setup', 0, async (q, res) => {
    gate(q);
    const b = await body(q);
    need(!one('SELECT 1 FROM admin'), 'The admin account already exists.', 409);
    if (!atHome(q) && (setupCode.length < 8 || !same(sha(plain(b.code)), sha(setupCode)))) { missed(q); need(false, 'The setup code is not right. It is shown in the window where the panel was started.', 403); }
    const mail = email(b.email); need(mail, 'Enter your email.');
    const salt = secret(16), hash = await hashOf(password(b.password), salt);
    need(!one('SELECT 1 FROM admin'), 'The admin account already exists.', 409);
    run('INSERT INTO admin VALUES (1, ?, ?, ?)', mail, salt, hash);
    fs.rmSync(CODE, { force: true });
    start(q, res); json(res, { ok: true });
  }],
  /* an email address is the admin, a staff ID is a staff member */
  ['POST', '/api/login', 0, async (q, res) => {
    const b = await body(q), name = String(b.email ?? '').trim(), mail = name.includes('@'), panel = panelOf(q);
    need(panel !== 'staff' || !mail, 'This page is for staff. Sign in with your staff ID.'); need(panel !== 'admin' || mail, 'This page is for the admin. Staff sign in on the staff page.');
    gate(q, name);
    const a = mail ? one('SELECT * FROM admin') : one('SELECT * FROM staff WHERE code = ? COLLATE NOCASE AND active = 1', name.replace(/^ts-?0*(\d+)$/i, (m, n) => `TS-${n.padStart(3, '0')}`));
    const hash = await hashOf(typeof b.password === 'string' ? b.password.slice(0, 200) : '', a?.salt || 'none');
    if (!a || !same(hash, a.hash) || (mail && name.toLowerCase() !== a.email.toLowerCase())) { missed(q, name); need(false, 'The ID or password is not right.', 401); }
    run('DELETE FROM tries WHERE k = ?', keys(q, name)[0][0]); start(q, res, mail ? null : a.id); json(res, { ok: true });
  }],
  ['POST', '/api/logout', 1, (q, res) => { const p = q.me.staff ? 'staff' : 'admin'; run('DELETE FROM sessions WHERE id = ?', sha(cookieOf(q, p))); setCookie(q, res, p, '', 0); json(res, { ok: true }); }],
  ['POST', '/api/password', 1, async (q, res) => {
    const me = q.me.staff, name = me ? me.code : 'admin'; gate(q, name);
    const b = await body(q), a = me || one('SELECT * FROM admin');
    if (!same(await hashOf(String(b.old ?? '').slice(0, 200), a.salt), a.hash)) { missed(q, name); need(false, 'The current password is not right.', 403); }
    const salt = secret(16), hash = await hashOf(password(b.password), salt);
    if (me) { update('staff', me.id, { salt, hash }); run('DELETE FROM sessions WHERE staff_id = ?', me.id); } else { run('UPDATE admin SET salt = ?, hash = ?', salt, hash); run('DELETE FROM sessions WHERE staff_id IS NULL'); }
    start(q, res, me ? me.id : null); json(res, { ok: true });
  }],
  ['GET', '/api/overview', 1, (q, res) => {
    const own = q.me.admin ? '' : ` WHERE clients.id IN (SELECT client_id FROM client_staff WHERE staff_id = ${Number(q.me.staff.id)})`, now = today();
    json(res, {
      today: now,
      clients: all(`SELECT * FROM clients${own} ORDER BY business COLLATE NOCASE`).map((c) => ({ id: c.id, business: c.business, contact: c.contact, logo: outClient(c).logo, manage: way.manages(c.id, q.me), ...(way.manages(c.id, q.me) ? { unread: care.unread(c.id), follows: care.follows(c.id) } : {}), team: teamOf(c.id), plan: Object.fromEntries(Object.entries(PLAN).map(([k, kind]) => [kind, c[k]])), running: campaignsOf(c.id).filter((x) => !x.paused && x.start_date && x.start_date <= now && (!x.end_date || x.end_date >= now)).length })),
      items: withPosts(all(`SELECT items.*, clients.business, w.name writer, e.name editor FROM items JOIN clients ON clients.id = client_id LEFT JOIN staff w ON w.id = writer_id LEFT JOIN staff e ON e.id = editor_id${own}`).map(({ script, ...i }) => ({ ...outItem(i), has_script: Boolean(script), client: i.client_id }))),
      tasks: crew.tasksOf(q.me),
      ...(q.me.admin ? {
        staff: all('SELECT staff.id, name, role, job, in_at, out_at, leave, in_place FROM staff LEFT JOIN attendance ON attendance.staff_id = staff.id AND date = ? WHERE active = 1 ORDER BY name COLLATE NOCASE', now).map((s) => ({ ...s, live: crew.live(s.id), work: crew.worked(s) })),
        over: crew.over(), office: Boolean(setting('office')), missed: crew.missed(),
        reports: all('SELECT staff_id, name, text, at FROM reports JOIN staff ON staff.id = staff_id WHERE date = ? ORDER BY at DESC', now),
        activity: all('SELECT activity.text, activity.at, name, business FROM activity LEFT JOIN staff ON staff.id = staff_id LEFT JOIN clients ON clients.id = client_id ORDER BY activity.id DESC LIMIT 12'),
      } : {}),
    });
  }],
  ['POST', '/api/clients', 2, async (q, res) => json(res, { id: insert('clients', { ...clientFields(await body(q)), token: secret(), start_date: today() }) }, 201)],
  ['GET', '/api/clients/:id', 1, (q, res, [id]) => {
    const c = client(id, q.me), o = outClient(c), manage = way.manages(c.id, q.me); o.unread = manage ? care.unread(c.id) : 0; if (!manage) { delete o.notes; delete o.token; }
    json(res, { today: today(), manage, ...(manage ? { days: posts.days(c.id) } : {}), auto: { youtube: Boolean(setting('youtube_key')), meta: Boolean(setting('meta_token')) }, client: o, items: withPosts(itemsOf(c.id).map(outItem), c.id), campaigns: manage ? campaignsOf(c.id) : [], docs: docsOf(c.id), tasks: crew.tasksOf(q.me, c.id), team: teamOf(c.id), ...(manage ? { staff: all('SELECT id, name, role, job FROM staff WHERE active = 1 ORDER BY name COLLATE NOCASE') } : {}), activity: all('SELECT activity.text, activity.at, name FROM activity LEFT JOIN staff ON staff.id = staff_id WHERE client_id = ? ORDER BY activity.id DESC LIMIT 12', c.id) });
  }],
  ['PUT', '/api/clients/:id', 1, async (q, res, [id]) => { boss(id, q.me); update('clients', Number(id), clientFields(await body(q))); json(res, { ok: true }); }],
  ['DELETE', '/api/clients/:id', 2, (q, res, [id]) => { const c = client(id), files = [c.logo, ...itemsOf(c.id).map((i) => i.file), ...all('SELECT file FROM docs WHERE client_id = ?', c.id).map((d) => d.file)]; run('DELETE FROM clients WHERE id = ?', c.id); files.forEach(drop); json(res, { ok: true }); }],
  ['POST', '/api/clients/:id/link', 1, async (q, res, [id]) => { boss(id, q.me); const b = await body(q); if (b.renew) update('clients', Number(id), { token: secret(), shared: 1 }); else update('clients', Number(id), { shared: b.shared ? 1 : 0 }); json(res, outClient(client(id))); }],
  ['GET', '/api/clients/:id/logo', 1, (q, res, [id]) => sendLogo(res, client(id, q.me))],
  ['POST', '/api/clients/:id/logo', 1, async (q, res, [id]) => {
    boss(id, q.me);
    const data = await read(q, 3 * 1048576), ext = data.length > 12 && Object.keys(PICTURES).find((k) => PICTURES[k](data));
    need(ext, 'Choose a PNG, JPG or WebP picture.');
    const old = client(id).logo; update('clients', Number(id), { logo: keep(data, ext) }); drop(old); json(res, { ok: true });
  }],
  /* managers add anything; a content creator adds ideas */
  ['POST', '/api/clients/:id/items', 1, async (q, res, [id]) => {
    const c = client(id, q.me), b = await body(q), boss_ = way.manages(c.id, q.me); need(boss_ || q.me.staff.job === 'writer', 'Works are added by the digital marketer or the content creator.', 403);
    let f = { title: '', kind: 'Reel', ...itemFields(b, ['title', 'kind', 'script', 'shoot_date', 'post_date']), step: 0 }; need(f.title, 'Enter a title.');
    f.writer_id = boss_ ? (b.writer_id ? way.give(c.id, b.writer_id) : null) : q.me.staff.id; if (boss_ && b.editor_id) f.editor_id = way.give(c.id, b.editor_id);
    const n = insert('items', f = { client_id: c.id, ...f }); log(q, c.id, `added "${f.title}"`); json(res, { id: n }, 201);
  }],
  ['PUT', '/api/items/:id', 1, async (q, res, [id]) => {
    const b = await body(q), i = item(id, q.me), boss_ = way.manages(i.client_id, q.me), f = itemFields(b, boss_ ? ['title', 'kind', 'script', 'shoot_date', 'post_date', 'footage', 'cut'] : [...(way.mayWrite(i, q.me) ? ['title', 'kind', 'script'] : []), ...(way.mayMake(i, q.me) ? ['footage', 'cut'] : [])]);
    if (boss_) {
      for (const k of ['writer_id', 'editor_id']) if (Object.hasOwn(b, k)) f[k] = b[k] ? way.give(i.client_id, b[k]) : null;
      /* put on another step by hand; "posted" needs a link */
      if (Number.isInteger(b.step) && b.step !== i.step) { need(b.step >= 0 && b.step <= 6, 'Add the link of the post, then it counts as posted.'); need(i.step < 7, 'A posted work stays posted while it has a link.'); f.step = b.step; f.back = ''; f.back_by = ''; if (b.step === 6 && !i.delivered_date) f.delivered_date = today(); }
    }
    need(Object.keys(f).length, 'This work is not with you right now.', 403);
    f.stage = stageOf({ ...i, ...f }); update('items', i.id, f); log(q, i.client_id, `updated "${f.title || i.title}"`); json(res, { ok: true });
  }],
  /* moved on the calendar */
  ['PUT', '/api/items/:id/date', 1, async (q, res, [id]) => { const b = await body(q), i = item(id, q.me); way.boss(i.client_id, q.me); const k = b.what === 'shoot' ? 'shoot_date' : 'post_date', d = date(b.date, 'Date'); need(d || i.stage < 5, 'A posted work keeps its date.'); update('items', i.id, { [k]: d, ...(k === 'shoot_date' ? { stage: stageOf({ ...i, shoot_date: d }) } : {}) }); log(q, i.client_id, `${d ? 'moved' : 'took the date off'} "${i.title}"${d ? ` to ${d.split('-').reverse().join('.')}` : ''}`); json(res, { ok: true }); }],
  /* scripts and documents of a client: they stay until someone deletes them */
  ['POST', '/api/clients/:id/docs', 1, async (q, res, [id]) => { const c = client(id, q.me), f = await takeFile(q, 25); insert('docs', { client_id: c.id, file: keep(f.data, f.ext), name: f.name, size: f.data.length, by_name: q.me.staff?.name || 'Admin', at: new Date().toISOString() }); log(q, c.id, `added the file "${f.name}"`); json(res, { ok: true }, 201); }],
  ['GET', '/api/docs/:id', 1, (q, res, [id]) => { const d = one('SELECT * FROM docs WHERE id = ?', Number(id)); need(d, 'This file was not found.', 404); client(d.client_id, q.me); sendAny(res, d); }],
  ['DELETE', '/api/docs/:id', 1, (q, res, [id]) => { const d = one('SELECT * FROM docs WHERE id = ?', Number(id)); need(d, 'This file was not found.', 404); need(way.manages(d.client_id, q.me) || d.by_name === q.me.staff.name, 'Only the digital marketer or the admin can delete this file.', 403); client(d.client_id, q.me); run('DELETE FROM docs WHERE id = ?', d.id); drop(d.file); log(q, d.client_id, `deleted the file "${d.name}"`); json(res, { ok: true }); }],
  ['GET', '/api/view/:token/doc/:id', 0, (q, res, [t, id]) => { const c = viewed(t), d = one('SELECT * FROM docs WHERE id = ? AND client_id = ?', Number(id), c.id); need(d, 'This file was not found.', 404); sendAny(res, d); }],
  ['DELETE', '/api/items/:id', 1, (q, res, [id]) => { const i = item(id, q.me); way.boss(i.client_id, q.me); run('DELETE FROM items WHERE id = ?', i.id); drop(i.file); json(res, { ok: true }); }],
  ['GET', '/api/items/:id/file', 1, (q, res, [id]) => sendDoc(res, item(id, q.me))],
  ['POST', '/api/items/:id/file', 1, async (q, res, [id]) => {
    item(id, q.me);
    let name; try { name = path.basename(decodeURIComponent(q.headers['x-file-name'] || '')).slice(-160); } catch { name = ''; }
    const ext = name.split('.').pop().toLowerCase();
    need(name && Object.hasOwn(DOCS, ext), 'Choose a PDF, Word, text, PNG or JPG file.');
    const data = await read(q, 15 * 1048576); need(data.length, 'That file is empty.');
    const old = item(id, q.me); need(way.mayWrite(old, q.me), 'The script is not with you any more.', 403); update('items', old.id, { file: keep(data, ext), file_name: name }); drop(old.file); log(q, old.client_id, `uploaded the script of "${old.title}"`); json(res, { ok: true });
  }],
  ['DELETE', '/api/items/:id/file', 1, (q, res, [id]) => { const i = item(id, q.me); need(way.mayWrite(i, q.me), 'The script is not with you any more.', 403); update('items', i.id, { file: '', file_name: '' }); drop(i.file); json(res, { ok: true }); }],
  /* the client's own page: look, and answer when asked */
  ['GET', '/api/view/:token', 0, (q, res, [t]) => { const c = viewed(t); json(res, { today: today(), days: posts.days(c.id), client: forClient(c), items: (() => { const m = posts.postsOf(c.id); return itemsOf(c.id).map((i) => way.forView(i, m.get(i.id))); })(), campaigns: campaignsOf(c.id), docs: docsOf(c.id).map(({ by_name, ...d }) => d), talk: care.forClient(c.id), lead: teamOf(c.id).find((s) => s.lead)?.name || '' }); }],
  ['GET', '/api/view/:token/days/:id', 0, (q, res, [t, id]) => { const c = viewed(t), i = item(id); need(i.client_id === c.id, 'This work was not found.', 404); json(res, posts.daysOf(i.id)); }],
  ['GET', '/api/items/:id/days', 1, (q, res, [id]) => { const i = item(id, q.me); need(way.manages(i.client_id, q.me), 'This work was not found.', 404); json(res, posts.daysOf(i.id)); }],
  ['GET', '/api/view/:token/logo', 0, (q, res, [t]) => sendLogo(res, viewed(t))],
  ['GET', '/api/view/:token/file/:id', 0, (q, res, [t, id]) => { const c = viewed(t), i = item(id); need(i.client_id === c.id && i.step >= 2, 'This work was not found.', 404); sendDoc(res, i); }],
  /* a large file goes from the browser straight into the storage, because Vercel takes only 4.5 MB in one request; the request itself then names it (x-stored) */
  ['POST', '/api/upload', 1, async (q, res) => json(res, VERCEL ? await sky.ticket() : {}), 'free'],
  /* the regular work: asked for by open panels, and once a day by Vercel itself */
  ['POST', '/api/tick', 1, (q, res) => { const due = crew.due(); if (due) later(() => crew.round()); json(res, { due }); }],
  ['GET', '/api/tick', 0, async (q, res) => { const k = process.env.CRON_SECRET || ''; need(k.length >= 16 && same(sha(q.headers.authorization || ''), sha(`Bearer ${k}`)), 'Not found.', 404); await crew.round(true); await sky?.store.tidy(); json(res, { ok: true }); }, 'free'],
  ...crew.routes, ...way.routes, ...care.routes, ...talk.routes, ...mail.routes, ...hub.routes, ...web.routes,
].map(([m, p, a, f, free]) => [m, new RegExp(`^${p.replace(/:id/g, '(\\d{1,12})').replace(/:token/g, '([\\w-]{20,64})').replace(/:room/g, '(all|(?:team|dm)-\\d{1,9})').replace(/:part/g, '([a-z]+)')}$`), a, f, free]);

/* ---------- Pages and files ---------- */
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', woff2: 'font/woff2', mp4: 'video/mp4', txt: 'text/plain; charset=utf-8', xml: 'application/xml', bin: 'application/octet-stream', wasm: 'application/wasm' };
const file = (res, root, name, cache, status = 200) => {
  const full = path.resolve(root, `.${path.posix.normalize(`/${name}`)}`);
  if (full !== root && !full.startsWith(root + path.sep)) return false;
  const stat = fs.statSync(full, { throwIfNoEntry: false });
  if (!stat?.isFile()) return false;
  res.writeHead(status, { 'content-type': TYPES[path.extname(full).slice(1).toLowerCase()] || 'application/octet-stream', 'content-length': stat.size, 'cache-control': cache });
  fs.createReadStream(full).on('error', () => res.destroy()).pipe(res);
  return true;
};
const PANEL = "default-src 'self'; img-src 'self' blob: data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'" + (sky?.public ? `; connect-src 'self' ${sky.url} ${sky.url.replace(/^http/, 'ws')}` : '');

/* ---------- With Supabase: the whole body first, then the work in one turn, then the answer ---------- */
const slurp = (req, max) => new Promise((ok, no) => { const l = []; let n = 0; req.on('data', (c) => { n += c.length; if (n > max) { no(tooBig(max)); req.resume(); l.length = 0; } else l.push(c); }); req.on('end', () => ok(Buffer.concat(l))); req.on('error', no); });
/* an answer that is held back until everything is saved */
class Answer { status = 200; head = {}; data = ''; from = ''; headersSent = false; setHeader(k, v) { this.head[k] = v; } writeHead(s, h) { this.status = s; Object.assign(this.head, h); this.headersSent = true; } end(d = '') { this.data = d; } }
const flush = async (a, res) => {
  if (a.from) { const r = await sky.store.get(a.from); if (!r) { json(res, { error: 'This file is not here any more.' }, 404); return; } const n = r.headers.get('content-length'); res.writeHead(a.status, { ...a.head, ...(n && !r.headers.get('content-encoding') ? { 'content-length': n } : {}) }); sky.stream(r).on('error', () => res.destroy()).pipe(res); return; }
  res.writeHead(a.status, a.head); res.end(a.data);
};

export const waitUntil = (f) => sky?.waitUntil(f);
export const handle = async (req, res) => {
  try {
    let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { throw new Stop(400, 'Bad address.'); }
    need(!p.includes('\0'), 'Bad address.');
    res.setHeader('x-content-type-options', 'nosniff');
    if (/^\/(api|admin|staff|client|panel)(\/|$)/.test(p)) { res.setHeader('content-security-policy', PANEL); res.setHeader('referrer-policy', 'no-referrer'); res.setHeader('x-robots-tag', 'noindex, nofollow'); }
    if (p.startsWith('/api/')) {
      /* a change must come from a page of this very site */
      if (req.method !== 'GET') { let o = ''; try { o = new URL(req.headers.origin).host; } catch { /* missing */ } need(o && o === hostOf(req), 'This request did not come from the panel.', 403); }
      const hit = routes.map(([m, re, a, f, free]) => [m, re.exec(p), a, f, free]).find(([m, x]) => x && m === req.method);
      need(hit, 'Not found.', 404);
      req.query = new URL(req.url, 'http://x').searchParams;
      const enter = () => {
        req.me = whoIs(req);
        need(!hit[2] || req.me, 'Please sign in again.', 401);
        need(hit[2] < 2 || req.me.admin, 'Only the admin can do this.', 403);
        /* the attendance page comes first: until the check-in nothing else opens */
        need(!hit[2] || !req.me.staff || /^\/api\/(logout|password|today|track|leave|face\/\w+|staff\/\d+\/photo)$/.test(p) || crew.onDuty(req.me.staff), 'Check in first. After that everything opens.', 403);
      };
      if (!sky) { enter(); await hit[3](req, res, hit[1].slice(1)); return; }
      const big = /^tmp\/[\w-]{32}$/.exec(req.headers['x-stored'] || '')?.[0]; req.raw = req.method === 'GET' ? Buffer.alloc(0) : await slurp(req, 52 * 1048576);
      if (big) { const r = await sky.store.get(big); need(r, 'The upload did not arrive. Try again.'); req.raw = Buffer.from(await r.arrayBuffer()); }
      try {
        if (hit[4]) { await turn(enter); await hit[3](req, res, hit[1].slice(1)); return; }
        /* a refusal is an answer too: what was noted until then (a wrong password) stays */
        const answer = await turn(async () => { const a = new Answer(); try { enter(); await hit[3](req, a, hit[1].slice(1)); } catch (e) { if (!(e instanceof Stop)) throw e; a.from = ''; json(a, { error: e.message }, e.status); } return a; });
        await flush(answer, res);
      } finally { if (big) await sky.store.drop(big); }
      return;
    }
    need(req.method === 'GET' || req.method === 'HEAD', 'Not allowed.', 405);
    /* the face check of the staff page is a WebAssembly program of our own */
    if (/^\/staff\/?$/.test(p)) res.setHeader('content-security-policy', `${PANEL}; script-src 'self' 'wasm-unsafe-eval'`);
    if (/^\/(admin|staff)\/?$/.test(p)) { file(res, PUBLIC, p.startsWith('/staff') ? 'staff.html' : 'admin.html', 'no-store'); return; }
    if (/^\/client\/[\w-]+\/?$/.test(p)) { file(res, PUBLIC, 'client.html', 'no-store'); return; }
    if (p.startsWith('/panel/') && file(res, PUBLIC, p.slice(7), p.startsWith('/panel/face/') ? 'public, max-age=604800' : 'no-cache')) return;
    const made = sky && /^\/assets\/images\/([\w.-]+)$/.exec(p); if (made && !(VERCEL ? '' : fs.existsSync(path.join(web.dist(), p)))) { const from = web.picked(made[1]) || await turn(() => web.picked(made[1])); if (from) { const a = new Answer(); a.from = from; a.head = { 'content-type': TYPES[path.extname(p).slice(1)] || 'application/octet-stream', 'cache-control': 'public, max-age=3600' }; await flush(a, res); return; } }
    if (VERCEL) throw new Stop(404, 'Not found.');
    if (file(res, web.dist(), p.endsWith('/') ? `${p}index.html` : p, 'no-cache')) return;
    if (file(res, web.dist(), '404.html', 'no-cache', 404)) return;
    throw new Stop(404, 'Not found. Run "npm run dist" first to build the website.');
  } catch (e) {
    if (!(e instanceof Stop) && !e.moved && e.status !== 503) console.error(e);
    if (res.headersSent) { res.destroy(); return; }
    if (e.status === 413) res.setHeader('connection', 'close');
    json(res, { error: e instanceof Stop || e.status === 503 ? e.message : e.moved ? 'Many people are saving right now. Please try again.' : 'Something went wrong on the server.' }, e instanceof Stop ? e.status : e.moved || e.status === 503 ? 503 : 500);
  }
};
if (sky) try { await sky.attach(); } catch (e) { halt(e); }
if (!VERCEL) {
const server = http.createServer(handle);
server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. The panel may already be running.` : e.message); process.exit(1); });
/* the regular work also goes on while no panel is open */
web.begin(); crew.round(true).catch((e) => console.error(e)); setInterval(() => { crew.round().catch((e) => console.error(e)); }, 6e5).unref();
server.listen(PORT, HOST, () => {
  console.log(`\nTown Sparrow is running.\n  Website  http://localhost:${PORT}/\n  Admin    http://localhost:${PORT}/admin\n  Staff    http://localhost:${PORT}/staff`);
  if (setupCode && HOST === '127.0.0.1' && !PROXY) console.log('\nFirst time: open the Admin address above and make your account.\n');
  else if (setupCode) console.log(`\nFirst time: open this address to make your admin account.\n  http://localhost:${PORT}/admin#setup=${setupCode}\n\n  Setup code: ${setupCode.slice(0, 4)}-${setupCode.slice(4)}   (capital or small letters, both work)\n`);
});
}

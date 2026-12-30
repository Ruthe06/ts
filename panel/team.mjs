// Staff, attendance, tasks, monthly plans, campaigns and YouTube numbers. server.mjs hands over its helpers.
import crypto from 'node:crypto';
import * as face from './faceid.mjs';
import { tasksFrom } from './sheet.mjs';
import { JOBS } from './flow.mjs';

export const PLAN = { plan_reels: 'Reel', plan_videos: 'Video', plan_ads: 'Ad', plan_posters: 'Poster' };
const addDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const nextMonth = (m) => { const [y, n] = m.split('-').map(Number); return n === 12 ? `${y + 1}-01` : `${y}-${String(n + 1).padStart(2, '0')}`; };

/* Works for one month: the kinds are mixed, the dates spread evenly, Sundays are left free (shoots too). Posters have no shoot. Only what is missing is added. */
const shootOn = (post, before, today) => { let d = addDays(post, -before); if (d < today) d = today; if (new Date(d).getUTCDay()) return d; const sat = addDays(d, -1); return sat < today ? addDays(d, 1) : sat; };
export const monthPlan = (c, month, have, today) => {
  const last = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate(), all = Array.from({ length: last }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`).filter((d) => new Date(d).getUTCDay());
  const from = [c.start_date, today].filter(Boolean).sort().at(-1), days = all.filter((d) => d >= from);
  if (!days.length) return [];
  /* a client who starts in the middle of the month gets a fair share of it */
  const share = c.start_date.startsWith(month) ? all.filter((d) => d >= c.start_date).length / all.length : 1, list = [];
  for (const [k, kind] of Object.entries(PLAN)) {
    const n = Math.round(c[k] * share), old = have.filter((i) => i.kind === kind && i.post_date.startsWith(month)).length;
    for (let j = old; j < n; j++) list.push({ kind, at: (j + 0.5) / n, title: `${kind} ${j + 1}, ${new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' }).format(new Date(`${month}-01`))}` });
  }
  list.sort((a, b) => a.at - b.at);
  return list.map(({ kind, title }, i) => { const post_date = days[Math.min(days.length - 1, Math.floor(((i + 0.5) * days.length) / list.length))], shot = kind !== 'Poster'; return { kind, title, post_date, shoot_date: shot ? shootOn(post_date, c.lead_days, today) : '', stage: shot ? 2 : 0 }; });
};


export const team = (x) => {
  const { one, all, run, insert, update, need, text, date, count, link, today, sky, secret, hashOf, body, json, client, log, setting, read, keep, drop, takeFile, sendAny, posts, way, boss, turn, later } = x;
  const now = () => new Intl.DateTimeFormat('en-GB', { timeZone: process.env.TIME_ZONE || 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
  const staffOf = (id) => { const s = one('SELECT * FROM staff WHERE id = ?', Number(id)); need(s, 'This staff member was not found.', 404); return s; };
  const outStaff = ({ salt, hash, face_key, face_id, face_photo, ...s }) => ({ ...s, active: Boolean(s.active), face: Boolean(face_key) });
  const clock = (v, name) => { const s = text(v, 5, name); need(!s || /^([01]\d|2[0-3]):[0-5]\d$/.test(s), `${name} is not a valid time.`); return s; };
  /* the job decides what somebody can do; the words are only shown */
  const jobOf = (b) => { const job = Object.hasOwn(JOBS, b.job) ? b.job : 'other', role = text(b.role, 80, 'Role'); return { job, role: job === 'other' ? role : JOBS[job] }; };
  const easy = () => Array.from({ length: 10 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[crypto.randomInt(31)]).join('');
  const month = (q) => { const m = q.query.get('month') || today().slice(0, 7); need(/^\d{4}-(0[1-9]|1[0-2])$/.test(m), 'This month is not valid.'); return m; };
  const onlyStaff = (q) => { need(q.me.staff, 'Sign in with a staff ID for this.', 403); return q.me.staff; };
  const taskSql = 'SELECT tasks.*, staff.name staff_name, clients.business FROM tasks JOIN staff ON staff.id = tasks.staff_id LEFT JOIN clients ON clients.id = tasks.client_id';
  const task = (id) => { const t = one('SELECT * FROM tasks WHERE id = ?', Number(id)); need(t, 'This task was not found.', 404); return t; };
  const taskFields = (b) => { const f = { staff_id: staffOf(b.staff_id).id, client_id: b.client_id ? client(b.client_id).id : null, title: text(b.title, 200, 'Task'), details: text(b.details, 4000, 'Details'), due: date(b.due, 'Date'), proof: b.proof ? 1 : 0 }; need(f.title, 'Write what has to be done.'); return f; };
  /* a daily task only names the client; running a client is given under "Client handling" */
  /* files and pictures of finished work, and the camera pictures of check-ins, live for one day */
  const DAY = 864e5;
  const expire = () => {
    const old = Date.now() - DAY;
    for (const f of all('SELECT id, file FROM task_files WHERE at <= ?', old)) { drop(f.file); run('DELETE FROM task_files WHERE id = ?', f.id); }
    for (const a of all("SELECT staff_id, date, in_photo, out_photo FROM attendance WHERE photo_at <= ? AND (in_photo != '' OR out_photo != '')", old)) { drop(a.in_photo); drop(a.out_photo); run("UPDATE attendance SET in_photo = '', out_photo = '' WHERE staff_id = ? AND date = ?", a.staff_id, a.date); }
  };
  const sweep = () => { try { expire(); } catch (e) { console.error(e); } };
  const withFiles = (list) => { const l = all('SELECT id, task_id, name, at FROM task_files WHERE at > ?', Date.now() - DAY); return list.map((t) => ({ ...t, files: l.filter((f) => f.task_id === t.id).map((f) => ({ id: f.id, name: f.name, left: Math.max(1, Math.ceil((f.at + DAY - Date.now()) / 36e5)) })) })); };
  const ORDER = "ORDER BY tasks.due = '', tasks.due, tasks.id";
  /* for the calendars */
  const tasksOf = (me, clientId) => all(`${taskSql} WHERE tasks.due != '' ${me.admin ? '' : `AND tasks.staff_id = ${Number(me.staff.id)}`} ${clientId ? `AND tasks.client_id = ${Number(clientId)}` : ''} ${ORDER}`).map(({ id, title, due, status, staff_name, business }) => ({ id, title, due, done: status === 3, staff_name, business }));
  const campaign = (id, me) => { const c = one('SELECT * FROM campaigns WHERE id = ?', Number(id)); need(c, 'This campaign was not found.', 404); boss(c.client_id, me); return c; };
  const campaignFields = (b) => {
    const f = { name: text(b.name, 160, 'Campaign name'), platform: text(b.platform, 60, 'Platform'), goal: text(b.goal, 400, 'Goal'), start_date: date(b.start_date, 'Start date'), end_date: date(b.end_date, 'End date'), link: link(b.link, 'Link'), paused: b.paused ? 1 : 0, updated: today() };
    need(f.name, 'Enter the campaign name.'); need(!f.start_date || !f.end_date || f.end_date >= f.start_date, 'The end date is before the start date.');
    for (const k of ['budget', 'spent', 'reach', 'engagement', 'clicks', 'leads']) f[k] = count(b[k], k[0].toUpperCase() + k.slice(1));
    return f;
  };
  const assign = (clientId, b) => {
    const lead = b.lead ? staffOf(b.lead).id : 0, ids = new Set([...(Array.isArray(b.team) ? b.team : []).map((i) => staffOf(i).id), ...(lead ? [lead] : [])]);
    run('DELETE FROM client_staff WHERE client_id = ?', clientId);
    for (const i of ids) run('INSERT INTO client_staff VALUES (?, ?, ?)', clientId, i, i === lead ? 1 : 0);
  };
  const planFor = (c, m) => {
    const list = monthPlan(c, m, all('SELECT kind, post_date FROM items WHERE client_id = ?', c.id), today());
    for (const i of list) insert('items', { client_id: c.id, ...i });
    run('INSERT OR IGNORE INTO planned VALUES (?, ?)', c.id, m);
    return list.length;
  };
  /* every month by itself: this month, and from the 25th the next one too */
  const planAll = () => {
    const t = today(), m = t.slice(0, 7);
    for (const c of all('SELECT * FROM clients WHERE plan_auto = 1 AND plan_reels + plan_videos + plan_ads + plan_posters > 0')) for (const w of +t.slice(8) >= 25 ? [m, nextMonth(m)] : [m]) {
      if (w >= c.start_date.slice(0, 7) && !one('SELECT 1 FROM planned WHERE client_id = ? AND month = ?', c.id, w)) planFor(c, w);
    }
  };
  /* ---- Attendance: the working day, the place and what happened ---- */
  const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const rowOf = (s, d) => one('SELECT * FROM attendance WHERE staff_id = ? AND date = ?', s.id, d);
  /* someone who works past midnight is still in yesterday's day until six in the morning */
  const workDay = (s) => { const d = today(), y = addDays(d, -1); if (now() >= '06:00' || rowOf(s, d)?.in_at) return d; const r = rowOf(s, y); return r?.in_at && !r.out_at ? y : d; };
  const onDuty = (s) => { const r = rowOf(s, workDay(s)); return Boolean(r?.in_at && !r.out_at); };
  const dayEnd = () => setting('day_end') || '19:00', over = () => now() >= dayEnd() || now() < '06:00';
  const office = () => { const o = setting('office'); return o ? JSON.parse(o) : null; };
  /* minutes between two clock times, also past midnight */
  const between = (a, b) => (minutes(b) - minutes(a) + 1440) % 1440, workedOn = (r) => (r?.in_at && r.out_at ? Math.max(0, between(r.in_at, r.out_at) - r.breaks) : null);
  /* seconds worked today so far, and whether the clock is running */
  const worked = (s) => { const r = rowOf(s, workDay(s)); if (!r?.in_at) return null; if (r.out_at) return { seconds: workedOn(r) * 60, on: false, since: r.in_at }; return { seconds: Math.max(0, (between(r.in_at, now()) - r.breaks) * 60 + new Date().getUTCSeconds()), on: true, since: r.in_at }; };
  const outRow = (r) => (r ? { ...r, worked: workedOn(r), in_photo: Boolean(r.in_photo), out_photo: Boolean(r.out_photo), photo_at: undefined, in_place: r.in_place ? JSON.parse(r.in_place) : null, out_place: r.out_place ? JSON.parse(r.out_place) : null } : null);
  /* metres between two points on the earth */
  const metres = (a, b) => { const r = Math.PI / 180, x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2; return Math.round(12742000 * Math.asin(Math.sqrt(x))); };
  const spot = (p, name = 'Location') => { const lat = p?.lat, lng = p?.lng; need(typeof lat === 'number' && typeof lng === 'number' && Math.abs(lat) <= 90 && Math.abs(lng) <= 180, `${name} is missing. Allow location on this device and try again.`); return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) }; };
  const placeOf = (p) => { const at = spot(p), acc = Number.isFinite(p.acc) ? Math.round(Math.min(1e6, Math.max(0, p.acc))) : 0, o = office(); if (!o) return { ...at, acc }; const far = metres(at, o); return { ...at, acc, far, away: far - Math.min(acc, 2000) > o.radius }; };
  const missed = (id) => all(`SELECT attendance.date, in_at, staff_id, name, (SELECT max(slot) FROM track WHERE track.staff_id = attendance.staff_id AND track.date = attendance.date) slot FROM attendance JOIN staff ON staff.id = staff_id WHERE in_at != '' AND out_at = '' AND date < ? AND date >= ? AND active = 1${id ? ' AND staff_id = ?' : ''} ORDER BY date DESC`, today(), addDays(today(), -14), ...(id ? [id] : [])).filter((r) => workDay({ id: r.staff_id }) !== r.date).map(({ slot, ...r }) => ({ ...r, seen: slot == null ? '' : `${String(Math.floor((slot + 1) / 4) % 24).padStart(2, '0')}:${String(((slot + 1) % 4) * 15).padStart(2, '0')}` }));

  /* ---- Activity while checked in: one short message a minute, only "active", "idle" or "away" (never keys, places of the mouse, or screens) ---- */
  const RANK = { away: 0, idle: 1, active: 2 };
  const live = (id) => { const b = one('SELECT * FROM beats WHERE staff_id = ?', id); return b && Date.now() - b.at < 150000 ? { state: b.state, since: Math.floor((Date.now() - b.since) / 60000), whole: Boolean(b.whole) } : { state: 'closed' }; };
  const beat = (s, state, whole) => {
    const t = Date.now(), minute = Math.floor(t / 60000), old = one('SELECT * FROM beats WHERE staff_id = ?', s.id), same = old?.minute === minute;
    /* two open windows count once: the busier one */
    if (same && RANK[state] <= RANK[old.state]) return;
    const d = same ? old.date : workDay(s), slot = same ? old.slot : Math.floor(minutes(now()) / 15);
    if (same) run(`UPDATE track SET ${old.state} = ${old.state} - 1 WHERE staff_id = ? AND date = ? AND slot = ?`, s.id, d, slot);
    run(`INSERT INTO track (staff_id, date, slot, ${state}, whole) VALUES (?, ?, ?, 1, ?) ON CONFLICT DO UPDATE SET ${state} = ${state} + 1, whole = max(whole, excluded.whole)`, s.id, d, slot, whole ? 1 : 0);
    run('INSERT OR REPLACE INTO beats (staff_id, at, minute, date, slot, state, whole, since) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', s.id, t, minute, d, slot, state, whole ? 1 : 0, old && old.state === state && t - old.at < 150000 ? old.since : t);
  };
  const trackOf = (id, like) => all('SELECT date, slot, active, idle, away, whole FROM track WHERE staff_id = ? AND date LIKE ? ORDER BY date DESC, slot', id, like);

  /* the regular work: old files go, the plan of the month is made, and the numbers are fetched. Any server may be asked to do it, so the time of the last round stands in the data. */
  const HOUR = 36e5, last = (k) => Number(setting(k)) || 0, due = () => Date.now() - last('last_round') >= HOUR;
  const round = async (force) => {
    const what = await turn(() => { if (!force && !due()) return null; const note = (k) => run('INSERT INTO settings VALUES (?, ?) ON CONFLICT DO UPDATE SET value = excluded.value', k, String(Date.now())), numbers = force || Date.now() - last('last_numbers') >= 6 * HOUR - 6e5; note('last_round'); if (numbers) note('last_numbers'); sweep(); try { planAll(); } catch (e) { console.error(e); } return { numbers }; });
    if (what?.numbers) try { await posts.fetchAll(); } catch (e) { console.error(`Numbers: ${e.message}`); } return what;
  };

  const login = (s, password) => `Staff ID: ${s.code}\nPassword: ${password}`;

  return { round, due, sweep, worked, assign, planFor, planAll, tasksOf, onDuty, over, missed, live, routes: [
    /* ---- Staff ---- */
    ['GET', '/api/staff', 2, (q, res) => json(res, all('SELECT * FROM staff ORDER BY active DESC, name COLLATE NOCASE').map((s) => ({ ...outStaff(s), clients: all('SELECT clients.id, business, lead FROM client_staff JOIN clients ON clients.id = client_id WHERE staff_id = ? ORDER BY business', s.id), open: one('SELECT count(*) n FROM tasks WHERE staff_id = ? AND status < 3', s.id).n, late: one("SELECT count(*) n FROM tasks WHERE staff_id = ? AND status < 3 AND due != '' AND due < ?", s.id, today()).n, here: outRow(rowOf(s, today())), work: worked(s), live: live(s.id), over: over() })))],
    ['POST', '/api/staff', 2, async (q, res) => {
      const b = await body(q), f = { name: text(b.name, 100, 'Name'), ...jobOf(b), phone: text(b.phone, 30, 'Phone') }; need(f.name, 'Enter the name.');
      const n = one("SELECT max(CAST(substr(code, 4) AS INTEGER)) n FROM staff").n || 0, password = easy(), salt = secret(16), hash = await hashOf(password, salt), s = { ...f, code: `TS-${String(n + 1).padStart(3, '0')}`, salt, hash };
      const id = insert('staff', s); json(res, { id, code: s.code, password, message: login(s, password) }, 201);
    }],
    ['GET', '/api/staff/:id', 2, (q, res, [id]) => { const s = staffOf(id), m = month(q); json(res, { today: today(), month: m, staff: outStaff(s), clients: all('SELECT clients.id, business, lead FROM client_staff JOIN clients ON clients.id = client_id WHERE staff_id = ? ORDER BY business', s.id), live: live(s.id), over: over(), track: trackOf(s.id, `${m}-%`), attendance: all('SELECT * FROM attendance WHERE staff_id = ? AND date LIKE ? ORDER BY date DESC', s.id, `${m}-%`).map(outRow), reports: all('SELECT * FROM reports WHERE staff_id = ? AND date LIKE ? ORDER BY date DESC', s.id, `${m}-%`), tasks: withFiles(all(`${taskSql} WHERE tasks.staff_id = ? AND (tasks.status < 3 OR tasks.done_at >= ?) ${ORDER}`, s.id, addDays(today(), -14))), activity: all('SELECT activity.*, clients.business FROM activity LEFT JOIN clients ON clients.id = client_id WHERE staff_id = ? ORDER BY activity.id DESC LIMIT 30', s.id) }); }],
    ['PUT', '/api/staff/:id', 2, async (q, res, [id]) => { const s = staffOf(id), b = await body(q), f = { name: text(b.name, 100, 'Name'), ...jobOf(b), phone: text(b.phone, 30, 'Phone'), active: b.active === false ? 0 : 1 }; need(f.name, 'Enter the name.'); update('staff', s.id, f); if (!f.active) { run('DELETE FROM sessions WHERE staff_id = ?', s.id); drop(s.face_photo); update('staff', s.id, { face_id: '', face_key: '', face_photo: '' }); } json(res, { ok: true }); }],
    ['POST', '/api/staff/:id/password', 2, async (q, res, [id]) => { const s = staffOf(id), password = easy(), salt = secret(16); update('staff', s.id, { salt, hash: await hashOf(password, salt) }); run('DELETE FROM sessions WHERE staff_id = ?', s.id); json(res, { code: s.code, password, message: login(s, password) }); }],
    ['POST', '/api/staff/:id/face', 2, (q, res, [id]) => { const s = staffOf(id); drop(s.face_photo); update('staff', s.id, { face_id: '', face_key: '', face_photo: '' }); json(res, { ok: true }); }],
    /* the saved face, or with ?date= and ?when=in|out the picture of a check-in; the admin only, or the person */
    ['GET', '/api/staff/:id/photo', 1, (q, res, [id]) => { const s = staffOf(id); need(q.me.admin || q.me.staff.id === s.id, 'Not found.', 404); const d = q.query.get('date'), file = d ? rowOf(s, date(d, 'Date'))?.[q.query.get('when') === 'out' ? 'out_photo' : 'in_photo'] : s.face_photo; need(file, 'There is no picture any more.', 404); sendAny(res, { file, name: 'face.jpg' }, true); }],

    /* ---- Attendance ---- */
    ['GET', '/api/attendance', 2, (q, res) => { const m = month(q); json(res, { today: today(), month: m, staff: all('SELECT * FROM staff ORDER BY name COLLATE NOCASE').map(outStaff), over: over(), rows: all('SELECT * FROM attendance WHERE date LIKE ?', `${m}-%`).map(outRow) }); }],
    ['PUT', '/api/attendance', 2, async (q, res) => {
      const b = await body(q), s = staffOf(b.staff_id), d = date(b.date, 'Date'); need(d && d <= today() || (d && b.leave), 'Choose a day up to today.');
      const f = { in_at: b.leave ? '' : clock(b.in_at, 'In time'), out_at: b.leave ? '' : clock(b.out_at, 'Out time') }; need(!f.out_at || (f.in_at && (f.out_at >= f.in_at || f.out_at < '06:00')), 'The out time is before the in time.');
      if (!b.leave && !f.in_at) run('DELETE FROM attendance WHERE staff_id = ? AND date = ?', s.id, d); else run('INSERT INTO attendance (staff_id, date, in_at, out_at, leave, by_admin) VALUES (?, ?, ?, ?, ?, 1) ON CONFLICT DO UPDATE SET in_at = excluded.in_at, out_at = excluded.out_at, leave = excluded.leave, by_admin = 1', s.id, d, f.in_at, f.out_at, b.leave ? 1 : 0);
      json(res, { ok: true });
    }],
    ['POST', '/api/face/setup', 1, async (q, res) => { const s = onlyStaff(q), b = await body(q); need(!s.face_key, 'Your face is already saved. Ask the admin to reset it.', 409); const key = face.enrol(b.faces), pic = face.snapshot(b.photo); need(key && pic, 'Your face could not be saved. Look straight at the camera, in good light, and try again.', 422); update('staff', s.id, { face_id: 'camera', face_key: key, face_photo: keep(pic, 'jpg') }); log(q, null, 'saved their face for attendance'); json(res, { ok: true }); }],
    ['POST', '/api/face/mark', 1, async (q, res) => {
      const s = onlyStaff(q), b = await body(q), d = workDay(s), row = rowOf(s, d), o = office(); need(['in', 'out'].includes(b.why), 'Not valid.');
      const p = placeOf(b.place), place = JSON.stringify(p);
      need(b.why === 'out' || !p.away || o.anywhere, `You are ${p.far >= 1000 ? `${(p.far / 1000).toFixed(1)} km` : `${p.far} m`} from the office. Check in when you are there, or ask the admin.`, 403);
      need(s.face_key, 'Save your face first.', 409); const pic = face.snapshot(b.photo); need(pic && face.matches(b.face, s.face_key), 'This face does not match.', 422);
      const photo = () => { const k = b.why === 'in' ? 'in_photo' : 'out_photo'; drop(rowOf(s, d)[k]); run(`UPDATE attendance SET ${k} = ?, photo_at = ? WHERE staff_id = ? AND date = ?`, keep(pic, 'jpg'), Date.now(), s.id, d); };
      if (b.why === 'in') {
        need(!row?.in_at || row.out_at, 'You are already checked in.', 409);
        /* coming back after checking out: the day goes on, the first time in stays */
        if (row?.in_at) run("UPDATE attendance SET breaks = breaks + ?, out_at = '', out_place = '' WHERE staff_id = ? AND date = ?", between(row.out_at, now()), s.id, d);
        else run('INSERT INTO attendance (staff_id, date, in_at, in_place) VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET in_at = excluded.in_at, in_place = excluded.in_place, leave = 0, by_admin = 0', s.id, d, now(), place);
        log(q, null, row?.in_at ? 'came back and checked in again' : `checked in${p.away ? ', away from the office' : ''}`);
      } else { need(row?.in_at, 'Check in first.', 409); need(!row.out_at, 'You are already checked out.', 409); run('UPDATE attendance SET out_at = ?, out_place = ? WHERE staff_id = ? AND date = ?', now(), place, s.id, d); run('DELETE FROM beats WHERE staff_id = ?', s.id); log(q, null, `checked out${p.away ? ', away from the office' : ''}`); }
      photo(); json(res, { ok: true });
    }],

    ['POST', '/api/track', 1, async (q, res) => { const s = onlyStaff(q), b = await body(q); need(Object.hasOwn(RANK, b.state), 'Not valid.'); const on = onDuty(s); if (on) beat(s, b.state, b.whole === true); json(res, { on, over: over() }); }],

    /* ---- Tasks and daily reports ---- */
    ['GET', '/api/tasks', 2, (q, res) => json(res, { today: today(), tasks: withFiles(all(`${taskSql} WHERE tasks.status < 3 OR tasks.done_at >= ? ${ORDER}`, addDays(today(), -7))), staff: all('SELECT * FROM staff WHERE active = 1 ORDER BY name COLLATE NOCASE').map(outStaff), clients: all('SELECT id, business FROM clients ORDER BY business COLLATE NOCASE'), reports: all('SELECT reports.*, staff.name FROM reports JOIN staff ON staff.id = staff_id ORDER BY date DESC, name LIMIT 60') })],
    /* a whole to-do list at once: all of it, or nothing */
    ['POST', '/api/tasks', 2, async (q, res) => { const b = await body(q), rows = Array.isArray(b.rows) ? b.rows : [b]; need(rows.length && rows.length <= 300, 'Write at least one task.'); const list = rows.map((r) => taskFields(r ?? {})); for (const f of list) insert('tasks', { ...f, created: today() }); json(res, { n: list.length }, 201); }],
    /* an Excel or CSV list is only read here, never stored; the admin looks at it before giving the tasks */
    ['POST', '/api/tasks/sheet', 2, async (q, res) => {
      const rows = tasksFrom(await read(q, 5 * 1048576), Number(today().slice(0, 4))); need(rows, 'This file could not be read. Save it as .xlsx or .csv and try again.'); need(rows.length, 'No tasks were found. Put the tasks in a column called "Task".');
      const low = (v) => String(v).trim().toLowerCase(), staff = all('SELECT id, code, name FROM staff WHERE active = 1'), clients = all('SELECT id, business FROM clients'), only = (l) => (l.length === 1 ? l[0].id : null);
      json(res, rows.map((r) => ({ ...r, staff_id: r.staff ? staff.find((s) => low(s.code) === low(r.staff))?.id ?? only(staff.filter((s) => low(s.name) === low(r.staff))) ?? only(staff.filter((s) => low(s.name).split(/\s+/)[0] === low(r.staff))) : null, client_id: r.client ? only(clients.filter((c) => low(c.business) === low(r.client))) : null })));
    }],
    ['PUT', '/api/tasks/:id', 2, async (q, res, [id]) => { const t = task(id), f = taskFields(await body(q)); update('tasks', t.id, { ...f, proof: f.proof ? Math.max(1, t.proof) : 0 }); json(res, { ok: true }); }],
    ['DELETE', '/api/tasks/:id', 2, (q, res, [id]) => { const t = task(id), files = all('SELECT file FROM task_files WHERE task_id = ?', t.id); run('DELETE FROM tasks WHERE id = ?', t.id); files.forEach((f) => drop(f.file)); json(res, { ok: true }); }],
    /* the admin asks for a screenshot, or sends a finished task back with a word */
    ['POST', '/api/tasks/:id/ask', 2, async (q, res, [id]) => { const t = task(id), b = await body(q); if (b.back) { const v = text(b.feedback, 2000, 'Message'); need(v, 'Write what should change.'); update('tasks', t.id, { status: 0, done_at: '', feedback: v }); } else update('tasks', t.id, { proof: 1 }); json(res, { ok: true }); }],
    /* the staff member ticks it, or takes the tick away */
    ['POST', '/api/tasks/:id/done', 1, async (q, res, [id]) => {
      const s = onlyStaff(q), t = task(id), b = await body(q); need(t.staff_id === s.id, 'This task was not found.', 404);
      if (b.done === false) update('tasks', t.id, { status: 0, done_at: '' });
      else { const note = text(b.note ?? t.note, 4000, 'Note'), l = link(b.link ?? t.link, 'Link'); need(t.proof !== 1 || one('SELECT 1 FROM task_files WHERE task_id = ?', t.id), 'Add a screenshot of this work first.', 409); update('tasks', t.id, { status: 3, note, link: l, submitted_at: today(), done_at: today(), feedback: '' }); if (t.status < 3) log(q, t.client_id, `finished the task "${t.title}"`); }
      json(res, { ok: true });
    }],
    ['POST', '/api/tasks/:id/file', 1, async (q, res, [id]) => { const s = onlyStaff(q); need(task(id).staff_id === s.id, 'This task was not found.', 404); need(one('SELECT count(*) n FROM task_files WHERE task_id = ?', Number(id)).n < 10, 'Up to 10 files for one task.'); const f = await takeFile(q, 50), t = task(id); insert('task_files', { task_id: t.id, file: keep(f.data, f.ext), name: f.name, at: Date.now() }); if (t.proof === 1) update('tasks', t.id, { proof: 2 }); json(res, { ok: true }, 201); }],
    ['GET', '/api/task-file/:id', 1, (q, res, [id]) => { const f = one('SELECT task_files.*, staff_id FROM task_files JOIN tasks ON tasks.id = task_id WHERE task_files.id = ? AND at > ?', Number(id), Date.now() - DAY); need(f && (q.me.admin || f.staff_id === q.me.staff.id), 'This file is not here any more. Files of finished work are kept for one day.', 404); sendAny(res, f, true); }],
    ['PUT', '/api/report', 1, async (q, res) => { const s = onlyStaff(q), b = await body(q), v = text(b.text, 6000, 'Report'); need(v, 'Write what you did today.'); run('INSERT INTO reports VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET text = excluded.text, at = excluded.at', s.id, workDay(s), v, now()); json(res, { ok: true }); }],
    ['GET', '/api/today', 1, (q, res) => {
      const s = onlyStaff(q), d = workDay(s), o = office();
      json(res, { today: d, staff: outStaff(s), duty: onDuty(s), over: over(), work: worked(s), end: dayEnd(), missed: missed(s.id), office: Boolean(o), anywhere: !o || o.anywhere, track: trackOf(s.id, d), here: outRow(rowOf(s, d)), attendance: all('SELECT * FROM attendance WHERE staff_id = ? AND date LIKE ? ORDER BY date DESC', s.id, `${d.slice(0, 7)}-%`).map(outRow), report: one('SELECT text, at FROM reports WHERE staff_id = ? AND date = ?', s.id, d) || null, tasks: withFiles(all(`${taskSql} WHERE tasks.staff_id = ? AND (tasks.status < 3 OR tasks.done_at >= ? OR tasks.proof = 1) ${ORDER}`, s.id, d)) });
    }],

    /* ---- Plan, campaigns and numbers of one client ---- */
    ['PUT', '/api/clients/:id/team', 2, async (q, res, [id]) => { const c = client(id); assign(c.id, await body(q)); json(res, { ok: true }); }],
    ['PUT', '/api/clients/:id/plan', 1, async (q, res, [id]) => {
      const c = boss(id, q.me), b = await body(q), f = {};
      for (const k of Object.keys(PLAN)) { f[k] = count(b[k], 'The number') || 0; need(f[k] <= 60, 'Plan up to 60 of each kind in a month.'); }
      f.lead_days = count(b.lead_days, 'Days') ?? 5; need(f.lead_days <= 30, 'Shoot up to 30 days before.'); f.start_date = date(b.start_date, 'Start date') || today(); f.plan_auto = b.plan_auto ? 1 : 0;
      update('clients', c.id, f);
      const m = b.month ? text(b.month, 7, 'Month') : ''; let added = 0;
      if (m) { need(/^\d{4}-(0[1-9]|1[0-2])$/.test(m) && m >= today().slice(0, 7), 'Choose this month or a later one.'); added = planFor(client(id, q.me), m); }
      json(res, { added });
    }],
    ['POST', '/api/clients/:id/campaigns', 1, async (q, res, [id]) => { const c = boss(id, q.me), f = campaignFields(await body(q)); const n = insert('campaigns', { client_id: c.id, ...f }); log(q, c.id, `added the campaign "${f.name}"`); json(res, { id: n }, 201); }],
    ['PUT', '/api/campaigns/:id', 1, async (q, res, [id]) => { const f = campaignFields(await body(q)), c = campaign(id, q.me); update('campaigns', c.id, f); log(q, c.client_id, `updated the campaign "${f.name}"`); json(res, { ok: true }); }],
    ['DELETE', '/api/campaigns/:id', 1, (q, res, [id]) => { run('DELETE FROM campaigns WHERE id = ?', campaign(id, q.me).id); json(res, { ok: true }); }],
    ['GET', '/api/settings', 2, (q, res) => json(res, { youtube: Boolean(setting('youtube_key')), meta: Boolean(setting('meta_token')), office: office(), day_end: dayEnd(), cloud: sky() })],
    ['PUT', '/api/office', 2, async (q, res) => {
      const b = await body(q), end = clock(b.day_end, 'End of the day'), save = (k, v) => run('INSERT INTO settings VALUES (?, ?) ON CONFLICT DO UPDATE SET value = excluded.value', k, v); need(end, 'Enter when the working day ends.');
      const radius = count(b.radius, 'Distance') ?? 200; need(radius >= 50 && radius <= 5000, 'The distance can be 50 to 5,000 metres.');
      const o = b.lat === '' && b.lng === '' ? null : { ...spot({ lat: Number(b.lat || NaN), lng: Number(b.lng || NaN) }, 'The office location'), radius, anywhere: b.anywhere === true };
      if (o) save('office', JSON.stringify(o)); else run("DELETE FROM settings WHERE key = 'office'"); save('day_end', end); json(res, { ok: true });
    }],
    ['PUT', '/api/settings', 2, async (q, res) => {
      const b = await body(q), save = (k, v) => (v ? run('INSERT INTO settings VALUES (?, ?) ON CONFLICT DO UPDATE SET value = excluded.value', k, v) : run('DELETE FROM settings WHERE key = ?', k)); let found = null;
      if ('youtube_key' in b) { const v = text(b.youtube_key, 200, 'Key'); need(!v || /^[\w-]{20,}$/.test(v), 'That does not look like a YouTube API key.'); save('youtube_key', v); }
      if ('meta_token' in b) {
        const v = text(b.meta_token, 1000, 'Token'); need(!v || /^[\w.|-]{20,}$/.test(v), 'That does not look like a Meta token.');
        /* tried before it is kept, so the admin sees at once what it reaches */
        if (v) { let l; try { l = await posts.accounts(v); } catch (e) { need(false, `Meta did not accept this token: ${e.message}`); } found = l.map((p) => ({ name: p.name, instagram: p.instagram_business_account?.username || '' })); need(found.length, 'This token works but reaches no Facebook Page. Give it access to your Pages in Meta first.'); }
        save('meta_token', v); if (v) later(() => posts.fetchAll());
      }
      json(res, { ok: true, found });
    }],
  ] };
};

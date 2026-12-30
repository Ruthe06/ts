// Teams, chat between staff and admin, alerts and meetings. The browser asks for news every few seconds.
// A room is "all", "team-<id>" or "dm-<smaller id>-<larger id>"; the admin is person 0. Seen from one person a direct chat is "dm-<other id>".
export const chat = ({ one, all, run, insert, update, need, text, count, body, json, clock, crew, mail, hub }) => {
  const who = (me) => (me.admin ? 0 : me.staff.id), nameOf = (id) => (id ? one('SELECT name FROM staff WHERE id = ?', id)?.name || 'Former staff' : 'Admin');
  const staff = () => all('SELECT id, name, role, job FROM staff WHERE active = 1 ORDER BY name COLLATE NOCASE');
  const teams = () => all('SELECT * FROM teams ORDER BY name COLLATE NOCASE').map((t) => ({ id: t.id, name: t.name, members: all('SELECT staff.id, name FROM team_staff JOIN staff ON staff.id = staff_id WHERE team_id = ? AND active = 1 ORDER BY name COLLATE NOCASE', t.id) }));
  const mine = (me, list = teams()) => (me.admin ? list : list.filter((t) => t.members.some((m) => m.id === me.staff.id)));
  /* the room as it is stored, or a stop when this person has no business there */
  const roomOf = (key, me) => {
    const p = who(me); if (key === 'all') return key;
    const t = /^team-(\d{1,9})$/.exec(key || ''); if (t) { need(mine(me).some((x) => x.id === Number(t[1])), 'This team was not found.', 404); return `team-${Number(t[1])}`; }
    const d = /^dm-(\d{1,9})$/.exec(key || ''), o = d ? Number(d[1]) : -1; need(d && o !== p && (o === 0 || one('SELECT 1 FROM staff WHERE id = ?', o)), 'This chat was not found.', 404);
    return `dm-${Math.min(o, p)}-${Math.max(o, p)}`;
  };
  const other = (room, p) => { const [, a, b] = room.split('-').map(Number); return a === p ? b : a; };
  const viewOf = (room, p) => (room.startsWith('dm-') ? `dm-${other(room, p)}` : room);
  const rooms = (me) => { const p = who(me); return ['all', ...mine(me).map((t) => `team-${t.id}`), ...all("SELECT DISTINCT room FROM chat WHERE room LIKE 'dm-%'").map((r) => r.room).filter((r) => { const [, a, b] = r.split('-').map(Number); return a === p || b === p; })]; };
  const seen = (room, p) => one('SELECT last FROM chat_seen WHERE room = ? AND person = ?', room, p)?.last || 0;
  const unread = (room, p) => one('SELECT count(*) n FROM chat WHERE room = ? AND id > ? AND from_id != ?', room, seen(room, p), p).n;
  const mark = (room, p) => { const last = one('SELECT max(id) n FROM chat WHERE room = ?', room).n || 0; run('INSERT INTO chat_seen VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET last = max(last, excluded.last)', room, p, last); };
  const put = (room, me, words, kind = 'text', meeting = null) => { hub.ping(); return insert('chat', { room, from_id: who(me), who: me.staff?.name || 'Admin', text: words, kind, meeting_id: meeting, at: new Date().toISOString() }); };
  const outM = (m, p) => ({ id: m.id, team_id: m.team_id, team: m.team_id ? one('SELECT name FROM teams WHERE id = ?', m.team_id)?.name || '' : 'Everyone', title: m.title, room: m.team_id ? `team-${m.team_id}` : 'all', start: m.start, minutes: m.minutes, joined: one('SELECT 1 FROM meeting_in WHERE meeting_id = ? AND person = ?', m.id, p) ? true : false, ...(p === 0 ? { came: all('SELECT person, at FROM meeting_in WHERE meeting_id = ? AND person != 0 ORDER BY at', m.id).map((x) => nameOf(x.person)) } : {}) });
  /* minutes from now: local clock times are compared as if they were UTC, on both sides */
  const away = (m) => (Date.parse(`${m.start}:00Z`) - Date.parse(`${clock()}:00Z`)) / 60000;
  const meetings = (me) => { const ids = new Set(mine(me).map((t) => t.id)); return all('SELECT * FROM meetings ORDER BY start').filter((m) => (!m.team_id || ids.has(m.team_id)) && away(m) + m.minutes > 0); };
  const boxes = (me) => rooms(me).filter((r) => !r.startsWith('dm-'));
  /* alerts and new meetings this person has not closed yet, of the last three days */
  const alerts = (me) => { const p = who(me); if (!p) return []; const from = new Date(Date.now() - 3 * 864e5).toISOString(); return boxes(me).flatMap((r) => all("SELECT * FROM chat WHERE room = ? AND kind IN ('alert', 'meeting') AND at > ? AND from_id != ? AND id NOT IN (SELECT chat_id FROM alert_seen WHERE person = ?) ORDER BY id", r, from, p, p)).map((c) => ({ c, m: c.meeting_id && one('SELECT * FROM meetings WHERE id = ?', c.meeting_id) })).filter(({ c, m }) => c.kind !== 'meeting' || (m && away(m) + m.minutes > 0)).map(({ c, m }) => ({ id: c.id, kind: c.kind, who: c.who, text: c.text, at: c.at, meeting: m ? outM(m, p) : null })).sort((a, b) => a.id - b.id); };
  const meetingFields = async (q) => {
    const b = await body(q), f = { title: text(b.title, 160, 'Title'), team_id: b.team_id ? Number(b.team_id) : null, link: '', start: text(b.start, 16, 'Time'), minutes: count(b.minutes, 'Minutes') || 60 };
    need(f.title, 'What is the meeting about?'); need(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(f.start) && !Number.isNaN(Date.parse(f.start)), 'Choose the day and time.'); need(f.minutes <= 600, 'A meeting can last up to 10 hours.'); need(away(f) + f.minutes > 0, 'This time has already passed.'); need(!f.team_id || one('SELECT 1 FROM teams WHERE id = ?', f.team_id), 'This team was not found.', 404);
    return f;
  };
  const meeting = (id) => { const m = one('SELECT * FROM meetings WHERE id = ?', Number(id)); need(m, 'This meeting is not there any more.', 404); return m; };
  const teamFields = async (q) => { const b = await body(q), name = text(b.name, 80, 'Name'), ids = [...new Set((Array.isArray(b.members) ? b.members : []).map(Number))]; need(name, 'Give the team a name.'); for (const i of ids) need(one('SELECT 1 FROM staff WHERE id = ? AND active = 1', i), 'This staff member was not found.', 404); return { name, ids }; };
  const fill = (id, ids) => { run('DELETE FROM team_staff WHERE team_id = ?', id); for (const i of ids) run('INSERT INTO team_staff VALUES (?, ?)', id, i); };
  const routes = [
    ['GET', '/api/news', 1, (q, res) => {
      const p = who(q.me), since = Number(q.query.get('since')) || 0, list = rooms(q.me), un = Object.fromEntries(list.map((r) => [viewOf(r, p), unread(r, p)]).filter(([, n]) => n)), last = one('SELECT max(id) n FROM chat').n || 0;
      json(res, { last, unread: un, total: Object.values(un).reduce((a, b) => a + b, 0), fresh: since ? list.flatMap((r) => all("SELECT id, room, who, text FROM chat WHERE room = ? AND id > ? AND from_id != ? AND kind = 'text'", r, since, p)).sort((a, b) => a.id - b.id).slice(-3).map((c) => ({ ...c, room: viewOf(c.room, p) })) : [], alerts: alerts(q.me), soon: meetings(q.me).map((m) => ({ ...outM(m, p), away: away(m) })).filter((m) => m.away <= 5 && !m.joined), mail: mail.unread(q.me), calls: hub.of(q.me), work: q.me.staff ? crew.worked(q.me.staff) : null, due: crew.due() });
    }],
    ['GET', '/api/chat', 1, (q, res) => {
      const p = who(q.me), t = mine(q.me), last = (r) => one('SELECT who, text, at FROM chat WHERE room = ? ORDER BY id DESC LIMIT 1', r) || null, row = (key, name, more = {}) => { const r = roomOf(key, q.me); return { key, name, last: last(r), unread: unread(r, p), ...more }; };
      json(res, { me: p, groups: [row('all', 'Everyone'), ...t.map((x) => row(`team-${x.id}`, x.name, { members: x.members }))], people: [...(p ? [row('dm-0', 'Admin')] : []), ...staff().filter((s) => s.id !== p).map((s) => row(`dm-${s.id}`, s.name, { role: s.role, in: crew.onDuty(s) }))], meetings: meetings(q.me).map((m) => outM(m, p)), now: clock() });
    }],
    ['GET', '/api/chat/:room', 1, (q, res, [key]) => { const p = who(q.me), r = roomOf(key, q.me); if (q.query.get('look') !== '1') mark(r, p); json(res, all('SELECT * FROM chat WHERE room = ? ORDER BY id DESC LIMIT 200', r).reverse().map((c) => ({ id: c.id, mine: c.from_id === p, who: c.who, text: c.text, kind: c.kind, at: c.at, ...(['alert', 'meeting'].includes(c.kind) && p === 0 ? { read: all('SELECT person FROM alert_seen WHERE chat_id = ?', c.id).map((x) => nameOf(x.person)) } : {}) }))); }],
    ['POST', '/api/chat/:room', 1, async (q, res, [key]) => {
      const r = roomOf(key, q.me), b = await body(q), words = text(b.text, 4000, 'Message'), p = who(q.me); need(words, 'Write something first.'); need(!b.alert || q.me.admin, 'Only the admin can send an alert.', 403); need(!b.alert || !r.startsWith('dm-'), 'Send an alert to everyone or to a team.');
      if (r.startsWith('dm-') && other(r, p)) need(one('SELECT active FROM staff WHERE id = ?', other(r, p)).active, 'This person is not here any more.');
      need(one('SELECT count(*) n FROM chat WHERE from_id = ? AND at > ?', p, new Date(Date.now() - 6e4).toISOString()).n < 40, 'Slowly, please. Wait a moment.', 429);
      put(r, q.me, words, b.alert ? 'alert' : 'text'); mark(r, p); json(res, { ok: true }, 201);
    }],
    ['POST', '/api/alerts/:id', 1, (q, res, [id]) => { const c = one("SELECT * FROM chat WHERE id = ? AND kind IN ('alert', 'meeting')", Number(id)); need(c && boxes(q.me).includes(c.room), 'This alert was not found.', 404); run('INSERT OR IGNORE INTO alert_seen VALUES (?, ?)', c.id, who(q.me)); json(res, { ok: true }); }],
    ['POST', '/api/teams', 2, async (q, res) => { const f = await teamFields(q), id = insert('teams', { name: f.name }); fill(id, f.ids); json(res, { id }, 201); }],
    ['PUT', '/api/teams/:id', 2, async (q, res, [id]) => { need(one('SELECT 1 FROM teams WHERE id = ?', Number(id)), 'This team was not found.', 404); const f = await teamFields(q); update('teams', Number(id), { name: f.name }); fill(Number(id), f.ids); json(res, { ok: true }); }],
    ['DELETE', '/api/teams/:id', 2, (q, res, [id]) => { const r = `team-${Number(id)}`; run('DELETE FROM chat WHERE room = ?', r); run('DELETE FROM chat_seen WHERE room = ?', r); run('DELETE FROM teams WHERE id = ?', Number(id)); json(res, { ok: true }); }],
    ['POST', '/api/meetings', 2, async (q, res) => { const f = await meetingFields(q), id = insert('meetings', f); put(f.team_id ? `team-${f.team_id}` : 'all', q.me, f.title, 'meeting', id); json(res, { id }, 201); }],
    /* a new time is told again to everybody */
    ['PUT', '/api/meetings/:id', 2, async (q, res, [id]) => { const old = meeting(id), f = await meetingFields(q); update('meetings', old.id, f); run('DELETE FROM chat WHERE meeting_id = ?', old.id); run('DELETE FROM meeting_in WHERE meeting_id = ?', old.id); put(f.team_id ? `team-${f.team_id}` : 'all', q.me, f.title, 'meeting', old.id); json(res, { ok: true }); }],
    ['DELETE', '/api/meetings/:id', 2, (q, res, [id]) => { const m = meeting(id); run('DELETE FROM chat WHERE meeting_id = ?', m.id); run('DELETE FROM meetings WHERE id = ?', m.id); put(m.team_id ? `team-${m.team_id}` : 'all', q.me, `The meeting "${m.title}" is cancelled.`); json(res, { ok: true }); }],
  ];
  /* for the calls: who may be in a room, its name, and who came to a planned meeting */
  const sees = (room, me) => room === 'all' || (room.startsWith('dm-') ? room.split('-').slice(1).map(Number).includes(who(me)) : mine(me).some((t) => `team-${t.id}` === room));
  const roomName = (room, p) => (room === 'all' ? 'Everyone' : room.startsWith('dm-') ? nameOf(other(room, p)) : one('SELECT name FROM teams WHERE id = ?', Number(room.slice(5)))?.name || 'Team');
  const now = (room) => all('SELECT * FROM meetings').filter((m) => (m.team_id ? `team-${m.team_id}` : 'all') === room && away(m) <= 5 && away(m) + m.minutes > 0);
  return { routes, sees, roomName, roomOf, viewOf, put, mark, meetingNow: (room) => now(room).length > 0, attend: (room, p) => { for (const m of now(room)) run('INSERT OR IGNORE INTO meeting_in VALUES (?, ?, ?)', m.id, p, new Date().toISOString()); } };
};

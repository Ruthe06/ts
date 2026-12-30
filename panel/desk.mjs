// Requests: tickets and mail between people and teams, and leave. Person 0 is the admin, who sees every request.
// A request goes to "admin", "team-<id>" or "staff-<id>"; one that is sent in the name of a team is seen by that whole team.
export const STATE = ['Open', 'In progress', 'Done', 'Declined', 'Withdrawn', 'Approved'];
export const desk = ({ hub, one, all, run, insert, update, need, text, date, body, json, today }) => {
  const who = (me) => (me.admin ? 0 : me.staff.id), name = (me) => me.staff?.name || 'Admin', iso = () => new Date().toISOString();
  const myTeams = (me) => (me.admin ? [] : all('SELECT teams.id, name FROM teams JOIN team_staff ON team_id = teams.id WHERE staff_id = ? ORDER BY name COLLATE NOCASE', me.staff.id));
  const gets = (me, a, t = myTeams(me)) => (me.admin ? a.to_key === 'admin' : a.to_key === `staff-${me.staff.id}` || t.some((x) => a.to_key === `team-${x.id}`));
  const sees = (me, a, t = myTeams(me)) => me.admin || a.from_id === me.staff.id || gets(me, a, t) || (a.kind === 'ticket' && t.some((x) => x.id === a.from_team));
  const toName = (k) => { const [t, id] = k.split('-'); return t === 'admin' ? 'Admin' : one(`SELECT name FROM ${t === 'team' ? 'teams' : 'staff'} WHERE id = ?`, Number(id))?.name || 'Deleted team'; };
  const outAsk = (a, me, t) => { const p = who(me), last = one('SELECT who, text FROM ask_words WHERE ask_id = ? ORDER BY id DESC LIMIT 1', a.id); return { id: a.id, kind: a.kind, title: a.title, from: a.from_name, team: a.from_team ? one('SELECT name FROM teams WHERE id = ?', a.from_team)?.name || '' : '', to: toName(a.to_key), urgent: Boolean(a.urgent), start: a.start, until: a.until, state: a.state, taker: a.taker, at: a.at, touched: a.touched, mine: a.from_id === p, forMe: gets(me, a, t), last, unread: fresh(a, p) }; };
  const fresh = (a, p) => one('SELECT count(*) n FROM ask_words WHERE ask_id = ? AND from_id != ? AND id > ?', a.id, p, one('SELECT last FROM ask_seen WHERE ask_id = ? AND person = ?', a.id, p)?.last || 0).n;
  const put = (a, me, words, kind = 'text') => { insert('ask_words', { ask_id: a.id, from_id: who(me), who: name(me), text: words, kind, at: iso() }); update('asks', a.id, { touched: iso() }); hub.ping(); };
  const mark = (id, p) => run('INSERT INTO ask_seen VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET last = excluded.last', id, p, one('SELECT max(id) n FROM ask_words WHERE ask_id = ?', id).n || 0);
  const visible = (me) => { const t = myTeams(me); return all('SELECT * FROM asks ORDER BY touched DESC LIMIT 1000').filter((a) => sees(me, a, t)); };
  const askOf = (id, me) => { const a = one('SELECT * FROM asks WHERE id = ?', Number(id)); need(a && sees(me, a), 'This request was not found.', 404); return a; };
  /* what waits for this person: only what is addressed to them or that they wrote, so the admin is not disturbed by the rest */
  const unread = (me) => { const p = who(me), t = myTeams(me), l = visible(me).filter((a) => a.from_id === p || gets(me, a, t)).map((a) => ({ a, n: fresh(a, p) })).filter((x) => x.n), w = l[0] && one('SELECT id, who FROM ask_words WHERE ask_id = ? ORDER BY id DESC LIMIT 1', l[0].a.id); return { n: l.length, last: w?.id || 0, who: w?.who || '', title: l[0]?.a.title || '', id: l[0]?.a.id || 0 }; };
  const slow = (p) => need(one('SELECT count(*) n FROM ask_words WHERE from_id = ? AND at > ?', p, new Date(Date.now() - 6e4).toISOString()).n < 20, 'Slowly, please. Wait a moment.', 429);
  const span = (a) => { const l = []; for (let d = a.start; d <= a.until; d = new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10)) l.push(d); return l; };
  const tx = (fn) => { run('SAVEPOINT desk'); try { fn(); } catch (e) { run('ROLLBACK TO desk'); throw e; } finally { run('RELEASE desk'); } };
  /* approved leave goes into the attendance; a day already worked is left alone */
  const setLeave = (a, on) => { for (const d of span(a)) if (on) run('INSERT INTO attendance (staff_id, date, leave, by_admin) VALUES (?, ?, 1, 1) ON CONFLICT DO NOTHING', a.from_id, d); else if (!one("SELECT 1 FROM asks WHERE kind = 'leave' AND state = 5 AND id != ? AND from_id = ? AND start <= ? AND until >= ?", a.id, a.from_id, d, d)) run("DELETE FROM attendance WHERE staff_id = ? AND date = ? AND leave = 1 AND in_at = ''", a.from_id, d); };

  const routes = [
    ['GET', '/api/requests', 1, (q, res) => {
      const p = who(q.me), t = myTeams(q.me);
      json(res, { list: visible(q.me).map((a) => outAsk(a, q.me, t)), teams: t, to: [...(p ? [{ key: 'admin', name: 'Admin' }] : []), ...all('SELECT id, name FROM teams ORDER BY name COLLATE NOCASE').map((x) => ({ key: `team-${x.id}`, name: x.name })), ...all('SELECT id, name FROM staff WHERE active = 1 AND id != ? ORDER BY name COLLATE NOCASE', p).map((x) => ({ key: `staff-${x.id}`, name: x.name }))], today: today() });
    }],
    ['GET', '/api/requests/:id', 1, (q, res, [id]) => { const a = askOf(id, q.me), p = who(q.me); mark(a.id, p); json(res, { ...outAsk(a, q.me), words: all('SELECT * FROM ask_words WHERE ask_id = ? ORDER BY id', a.id).map((w) => ({ who: w.who, mine: w.from_id === p, text: w.text, kind: w.kind, at: w.at })) }); }],
    ['POST', '/api/requests', 1, async (q, res) => {
      const b = await body(q), p = who(q.me), f = { title: text(b.title, 160, 'Subject'), to_key: String(b.to || '') }, words = text(b.text, 6000, 'Message'), m = /^(team|staff)-(\d{1,9})$/.exec(f.to_key);
      need(f.title, 'Write a subject.'); need(words, 'Write what you need.');
      need(f.to_key === 'admin' ? p : m && (m[1] === 'team' ? one('SELECT 1 FROM teams WHERE id = ?', Number(m[2])) : Number(m[2]) !== p && one('SELECT 1 FROM staff WHERE id = ? AND active = 1', Number(m[2]))), 'Choose who it goes to.');
      const team = Number(b.team) || null; need(!team || myTeams(q.me).some((t) => t.id === team), 'You are not in this team.', 403); slow(p);
      const id = insert('asks', { kind: 'ticket', from_id: p, from_name: name(q.me), from_team: team, ...f, urgent: b.urgent ? 1 : 0, at: iso(), touched: iso() }); put({ id }, q.me, words); json(res, { id }, 201);
    }],
    /* leave can also be asked for and looked up from the attendance page, before a check-in */
    ['GET', '/api/leave', 1, (q, res) => { need(q.me.staff, 'Sign in with a staff ID for this.', 403); json(res, all("SELECT id, title, start, until, state FROM asks WHERE kind = 'leave' AND from_id = ? ORDER BY id DESC LIMIT 5", q.me.staff.id)); }],
    ['POST', '/api/leave', 1, async (q, res) => {
      need(q.me.staff, 'Sign in with a staff ID for this.', 403); const b = await body(q), start = date(b.start, 'First day'), until = date(b.until, 'Last day') || start, words = text(b.text, 2000, 'Reason');
      need(start, 'Choose the first day.'); need(until >= start, 'The last day is before the first day.'); need(words, 'Write the reason.'); need(Date.parse(start) >= Date.parse(today()) - 7 * 864e5, 'Leave can be asked for up to 7 days back.'); need(Date.parse(until) - Date.parse(start) < 60 * 864e5, 'Up to 60 days at a time.');
      need(!one("SELECT 1 FROM asks WHERE kind = 'leave' AND from_id = ? AND state IN (0, 5) AND start <= ? AND until >= ?", q.me.staff.id, until, start), 'You already asked for leave on these days.', 409); slow(q.me.staff.id);
      const n = Math.round((Date.parse(until) - Date.parse(start)) / 864e5) + 1, id = insert('asks', { kind: 'leave', from_id: q.me.staff.id, from_name: q.me.staff.name, to_key: 'admin', title: `Leave, ${n} ${n === 1 ? 'day' : 'days'}`, start, until, at: iso(), touched: iso() }); put({ id }, q.me, words); json(res, { id }, 201);
    }],
    ['POST', '/api/requests/:id/words', 1, async (q, res, [id]) => { const a = askOf(id, q.me), words = text((await body(q)).text, 6000, 'Message'); need(words, 'Write something first.'); slow(who(q.me)); put(a, q.me, words); mark(a.id, who(q.me)); json(res, { ok: true }, 201); }],
    ['POST', '/api/requests/:id/state', 1, async (q, res, [id]) => {
      const a = askOf(id, q.me), to = Number((await body(q)).state), own = a.from_id === who(q.me), takes = q.me.admin || gets(q.me, a);
      need(STATE[to] && to !== a.state, 'It is like this already.', 409);
      if (a.kind === 'leave') need(to === 4 ? own && a.state === 0 : q.me.admin && [3, 5].includes(to) && a.state !== 4, 'Only the admin decides about leave.', 403);
      else need(to !== 5 && (to === 4 ? own && a.state < 2 : to === 0 ? own || takes : takes), 'This is decided by the one it was sent to.', 403);
      tx(() => {
        update('asks', a.id, { state: to, ...(a.kind === 'ticket' && [1, 2].includes(to) && takes ? { taker: name(q.me) } : to === 0 ? { taker: '' } : {}) });
        if (a.kind === 'leave' && (to === 5 || a.state === 5)) setLeave(a, to === 5);
        put(a, q.me, to === 0 ? 'Opened again' : to === 1 ? 'Working on it' : STATE[to], 'note');
      });
      mark(a.id, who(q.me)); json(res, { ok: true });
    }],
  ];
  return { routes, unread };
};

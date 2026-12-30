// Calls inside the panel: video, voice and screen go straight from browser to browser (WebRTC). The server only introduces them.
// Who is in which call stands in the database, so any server can answer. Notes to a browser ("something is new", and what the browsers of a call
// tell each other) go over Supabase Realtime, or, without Supabase, over one open stream for every panel (/api/live).
// Everybody sends to everybody, so a call holds a small team: MAX people.
import { randomBytes } from 'node:crypto';
const MAX = 8, GRACE = Number(process.env.CALL_GRACE) || 9000, GONE = 35000, env = process.env;
/* STUN tells a browser its own public address. TURN passes a call on where a network blocks the straight way. */
const ICE = [{ urls: (env.STUN_URL || 'stun:stun.l.google.com:19302,stun:stun.cloudflare.com:3478').split(',') }, ...(env.TURN_URL ? [{ urls: env.TURN_URL.split(','), username: env.TURN_USER || '', credential: env.TURN_PASS || '' }] : [])];
export const TABLES = `CREATE TABLE IF NOT EXISTS call_now (room TEXT PRIMARY KEY, id TEXT NOT NULL, kind TEXT NOT NULL, by_id INTEGER NOT NULL, by_name TEXT NOT NULL, at INTEGER NOT NULL, came TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS call_in (tab TEXT PRIMARY KEY, room TEXT NOT NULL, peer TEXT NOT NULL, person INTEGER NOT NULL, name TEXT NOT NULL, mic INTEGER NOT NULL, cam INTEGER NOT NULL, screen INTEGER NOT NULL, seen INTEGER NOT NULL);`;

export const calls = ({ sky, turn, whoIs, need, body, json, crew, one, all, run, setting, secret }) => {
  /* over Supabase, or over open streams of this one server */
  const wire = Boolean(sky?.public), streams = !wire && !env.VERCEL, lines = new Map(), who = (me) => (me.admin ? 0 : me.staff.id); let talk, soon = null;
  if (streams) { run('DELETE FROM call_in'); run('DELETE FROM call_now'); }
  const write = (l, m) => { if (l.res && !l.res.destroyed) l.res.write(`${JSON.stringify(m)}\n`); };
  const news = () => { let v = setting('live_topic'); if (!v) { v = `news-${secret(18)}`; run('INSERT INTO settings VALUES (?, ?)', 'live_topic', v); } return v; };
  const send = (tab, m) => { if (wire) sky.note(`tab-${tab.split(':')[1]}`, m); else if (lines.has(tab)) write(lines.get(tab), m); };
  /* carries no content: every panel then asks for its own news */
  const ping = () => { if (wire) { sky.note(news(), { t: 'news' }); return; } if (streams) soon ||= setTimeout(() => { soon = null; for (const l of lines.values()) write(l, { t: 'news' }); }, 25); };
  const inside = (room) => all('SELECT * FROM call_in WHERE room = ? ORDER BY name, peer', room), rowOf = (tab) => one('SELECT * FROM call_in WHERE tab = ?', tab);
  const out = (t) => ({ id: t.peer, name: t.name, mic: Boolean(t.mic), cam: Boolean(t.cam), screen: Boolean(t.screen) }), others = (t, m) => { for (const x of inside(t.room)) if (x.tab !== t.tab) send(x.tab, m); };
  const meOf = (id) => { if (!id) return { admin: true }; const staff = one('SELECT * FROM staff WHERE id = ?', id); return staff ? { staff } : null; };
  const leave = (t) => {
    others(t, { t: 'left', id: t.peer }); run('DELETE FROM call_in WHERE tab = ?', t.tab); const c = one('SELECT * FROM call_now WHERE room = ?', t.room);
    if (c && !inside(t.room).length) {
      run('DELETE FROM call_now WHERE room = ?', c.room); const min = Math.max(1, Math.round((Date.now() - c.at) / 6e4)), kind = c.kind === 'video' ? 'Video call' : 'Voice call', by = meOf(c.by_id), came = JSON.parse(c.came);
      if (by && talk.sees(c.room, by)) { talk.put(c.room, by, came.length > 1 ? `${kind}, ${min} min, ${came.length} people` : `Missed ${kind.toLowerCase()}`, 'call'); for (const p of came) talk.mark(c.room, p); }
    }
    ping();
  };
  /* a browser that closed without a word, and people who checked out or left the team */
  const stays = (t) => { const me = meOf(t.person); return t.seen >= Date.now() - GONE && me && (!me.staff || (me.staff.active && crew.onDuty(me.staff))) && talk.sees(t.room, me); };
  const tidy = () => { if (!streams) for (const t of all('SELECT * FROM call_in')) if (!stays(t)) leave(t); };
  const keyOf = (q, b) => { need(/^[\w-]{16,40}$/.test(b.tab || ''), 'Not valid.'); return `${who(q.me)}:${b.tab}`; };
  const ready = (tab) => { need(wire || streams, 'Calls need the public key of Supabase (SUPABASE_PUBLIC_KEY) in the settings of the server.', 503); need(wire || lines.get(tab)?.res, 'The connection is just starting. Try again in a moment.', 409); };
  const flags = (b) => [b.mic === true, b.cam === true, b.screen === true].map(Number);
  /* the calls this person may join */
  const of = (me) => { tidy(); const p = who(me); return all('SELECT * FROM call_now ORDER BY at').filter((c) => talk.sees(c.room, me)).map((c) => { const l = inside(c.room); return { id: c.id, room: talk.viewOf(c.room, p), name: talk.roomName(c.room, p), kind: c.kind, by: c.by_name, mine: c.by_id === p, in: l.some((t) => t.person === p), people: l.map((t) => t.name), age: Math.round((Date.now() - c.at) / 1000) }; }); };
  const callOf = (tab) => { const t = rowOf(tab); return t ? one('SELECT id FROM call_now WHERE room = ?', t.room)?.id || '' : ''; };
  const live = (q, res) => {
    const tab = keyOf(q, { tab: q.query.get('tab') }), p = who(q.me);
    if (!streams) { json(res, { wire: wire ? { url: sky.url, key: sky.public, topics: [news(), `tab-${tab.split(':')[1]}`] } : null, call: callOf(tab) }); return; }
    let l = lines.get(tab); if (!l) { need([...lines.values()].filter((x) => x.p === p).length < 12, 'Too many open panels.', 429); l = { p }; lines.set(tab, l); }
    clearTimeout(l.gone); const old = l.res; l.res = res; old?.destroy();
    res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' }); write(l, { t: 'hello', call: callOf(tab) });
    const off = () => turn(() => { const t = rowOf(tab); if (t) leave(t); }).catch((e) => console.error(e));
    /* signed out, checked out or taken out of the team: the stream and the call end */
    const beat = setInterval(async () => { const me = whoIs(q), t = rowOf(tab); if (!me || who(me) !== p || (me.staff && !crew.onDuty(me.staff))) { await off(); res.end(); return; } if (t && !talk.sees(t.room, me)) { write(l, { t: 'end' }); await off(); } write(l, { t: 'beat' }); }, 10000);
    res.on('close', () => { clearInterval(beat); if (l.res !== res) return; l.res = null; l.gone = setTimeout(() => { off(); lines.delete(tab); }, rowOf(tab) ? GRACE : 0); });
  };
  const routes = [
    ['GET', '/api/live', 1, live, streams ? 'free' : ''],
    ['POST', '/api/calls', 1, async (q, res) => {
      const b = await body(q), room = talk.roomOf(String(b.room || ''), q.me), tab = keyOf(q, b), p = who(q.me); ready(tab); tidy(); let c = one('SELECT * FROM call_now WHERE room = ?', room);
      need(c || room !== 'all' || q.me.admin || talk.meetingNow(room), 'Only the admin can call everyone. Call a team or a person.', 403); const was = rowOf(tab); if (was && was.room !== room) leave(was);
      /* one place for each person: a second window takes it over */
      for (const x of inside(room)) if (x.person === p && x.tab !== tab) { send(x.tab, { t: 'end', why: 'You joined from another window.' }); others(x, { t: 'left', id: x.peer }); run('DELETE FROM call_in WHERE tab = ?', x.tab); }
      const l = inside(room), old = l.find((x) => x.tab === tab); need(old || l.length < MAX, `This call is full. Up to ${MAX} people can be in it.`, 409);
      const name = q.me.staff?.name || 'Admin'; if (!c) { c = { room, id: randomBytes(6).toString('hex'), kind: b.kind === 'video' ? 'video' : 'audio', at: Date.now(), came: '[]' }; run('INSERT INTO call_now VALUES (?, ?, ?, ?, ?, ?, ?)', room, c.id, c.kind, p, name, c.at, '[]'); }
      const peer = old?.peer || randomBytes(8).toString('hex'); run('DELETE FROM call_in WHERE tab = ?', tab); run('INSERT INTO call_in VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', tab, room, peer, p, name, ...flags(b), Date.now());
      run('UPDATE call_now SET came = ? WHERE room = ?', JSON.stringify([...new Set([...JSON.parse(c.came), p])]), room); talk.attend(room, p); const t = rowOf(tab); others(t, { t: 'join', peer: out(t) }); ping();
      json(res, { id: c.id, me: peer, name: talk.roomName(room, p), age: (Date.now() - c.at) / 1000, peers: inside(room).filter((x) => x.tab !== tab).map(out), ice: ICE });
    }],
    ['POST', '/api/calls/signal', 1, async (q, res) => { const b = await body(q), t = rowOf(keyOf(q, b)); need(t, 'You are not in this call any more.', 409); const to = inside(t.room).find((x) => x.tab !== t.tab && x.peer === b.to); if (to) send(to.tab, { t: 'signal', from: t.peer, data: b.data }); json(res, { ok: Boolean(to) }); }],
    ['POST', '/api/calls/state', 1, async (q, res) => { const b = await body(q), tab = keyOf(q, b), t = rowOf(tab); if (t) { run('UPDATE call_in SET mic = ?, cam = ?, screen = ?, seen = ? WHERE tab = ?', ...flags(b), Date.now(), tab); others(t, { t: 'state', peer: out(rowOf(tab)) }); } json(res, { ok: Boolean(t) }); }],
    /* "I am still here", every ten seconds of a call; the answer says which call the server sees this browser in */
    ['POST', '/api/calls/beat', 1, async (q, res) => { const tab = keyOf(q, await body(q)); if (rowOf(tab)) run('UPDATE call_in SET seen = ? WHERE tab = ?', Date.now(), tab); tidy(); json(res, { call: callOf(tab) }); }],
    ['POST', '/api/calls/leave', 1, async (q, res) => { const t = rowOf(keyOf(q, await body(q))); if (t) leave(t); json(res, { ok: true }); }],
  ];
  return { routes, ping, of, wire, with: (x) => { talk = x; } };
};

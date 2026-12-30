// Client handling: which staff member runs which client, and every conversation with that client. Daily tasks are something else (team.mjs).
export const KINDS = ['message', 'call', 'whatsapp', 'meeting', 'mail', 'note'];

export const handling = ({ one, all, run, insert, need, text, date, body, json, client, boss, manages, viewed, today, log }) => {
  const now = () => new Date().toISOString();
  const talkOf = (id) => all('SELECT id, side, kind, who, text, at, follow FROM talk WHERE client_id = ? ORDER BY id DESC LIMIT 300', id).reverse();
  const unread = (id) => one("SELECT count(*) n FROM talk WHERE client_id = ? AND side = 'client' AND seen = 0", id).n;
  const follows = (id) => all("SELECT id, text, follow FROM talk WHERE client_id = ? AND follow != '' ORDER BY follow", id);
  /* new messages of the clients this person runs */
  const waiting = (me) => (me ? all('SELECT id FROM clients').filter((c) => manages(c.id, me)).reduce((n, c) => n + unread(c.id), 0) : 0);
  /* only what was written to each other; calls, notes and reminders stay with us */
  const forClient = (id) => all("SELECT id, side, who, text, at FROM talk WHERE client_id = ? AND kind = 'message' ORDER BY id DESC LIMIT 200", id).reverse();
  const routes = [
    /* the client goes to one person; a digital marketer who had it before lets go of it */
    ['PUT', '/api/clients/:id/handler', 2, async (q, res, [id]) => {
      const c = client(id), b = await body(q), s = b.staff_id ? one('SELECT * FROM staff WHERE id = ? AND active = 1', Number(b.staff_id)) : null; need(s || !b.staff_id, 'This staff member was not found.', 404);
      const old = one('SELECT staff.id, job FROM client_staff JOIN staff ON staff.id = staff_id WHERE client_id = ? AND lead = 1', c.id);
      if (old && old.id !== s?.id) { if (old.job === 'marketer') run('DELETE FROM client_staff WHERE client_id = ? AND staff_id = ?', c.id, old.id); else run('UPDATE client_staff SET lead = 0 WHERE client_id = ? AND staff_id = ?', c.id, old.id); }
      if (s) run('INSERT INTO client_staff VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET lead = 1', c.id, s.id);
      if (old?.id !== s?.id) log(q, c.id, s ? `gave this client to ${s.name}` : 'took this client back'); json(res, { ok: true });
    }],
    ['GET', '/api/clients/:id/talk', 1, (q, res, [id]) => { const c = boss(id, q.me), list = talkOf(c.id); /* the admin may look without taking the "new" away from whoever handles the client */ if (q.me.staff || !one('SELECT 1 FROM client_staff WHERE client_id = ? AND lead = 1', c.id)) run("UPDATE talk SET seen = 1 WHERE client_id = ? AND side = 'client'", c.id); json(res, list); }],
    ['POST', '/api/clients/:id/talk', 1, async (q, res, [id]) => {
      const c = boss(id, q.me), b = await body(q), words = text(b.text, 4000, 'Message'), kind = KINDS.includes(b.kind) ? b.kind : 'message'; need(words, 'Write something first.'); need(kind !== 'message' || c.shared, 'The client link is closed, so the client cannot read this. Open it under "Plan and link".');
      insert('talk', { client_id: c.id, side: 'us', kind, who: q.me.staff?.name || 'Town Sparrow', text: words, at: now(), follow: date(b.follow, 'Reminder'), seen: 1 }); json(res, { ok: true }, 201);
    }],
    ['POST', '/api/talk/:id/done', 1, (q, res, [id]) => { const t = one('SELECT * FROM talk WHERE id = ?', Number(id)); need(t, 'This was not found.', 404); boss(t.client_id, q.me); run("UPDATE talk SET follow = '' WHERE id = ?", t.id); json(res, { ok: true }); }],
    ['POST', '/api/view/:token/talk', 0, async (q, res, [t]) => {
      const c = viewed(t), words = text((await body(q)).text, 4000, 'Message'); need(words, 'Write something first.');
      need(one("SELECT count(*) n FROM talk WHERE client_id = ? AND side = 'client' AND at > ?", c.id, new Date(Date.now() - 36e5).toISOString()).n < 30, 'That is a lot of messages. Please wait a little.', 429);
      insert('talk', { client_id: c.id, side: 'client', kind: 'message', who: c.contact || c.business, text: words, at: now(), follow: '', seen: 0 }); json(res, { ok: true }, 201);
    }],
  ];
  return { unread, follows, waiting, forClient, routes };
};

// The way of a work: written, checked, seen by the client, made, checked, seen by the client, posted.
export const JOBS = { marketer: 'Digital marketer', writer: 'Content creator', editor: 'Editor', other: 'Other' };
export const STEPS = ['Writing', 'Script to check', 'Script with client', 'Editing', 'Video to check', 'Video with client', 'Ready to post', 'Posted'];
/* the older five-part scale follows the step */
export const stageOf = (i) => (i.step === 7 ? 5 : i.step === 6 ? 4 : i.step >= 4 ? 3 : i.step === 3 ? (i.shoot_date ? 2 : 1) : 0);
export const jobFrom = (role) => (/market|social/i.test(role) ? 'marketer' : /writ|content|script|copy/i.test(role) ? 'writer' : /edit|design/i.test(role) ? 'editor' : 'other');

export const flow = ({ one, all, run, insert, update, need, text, body, json, client, item, log, today, viewed, posts, turn, later }) => {
  const rowOf = (clientId, me) => me.staff && one('SELECT lead FROM client_staff WHERE client_id = ? AND staff_id = ?', clientId, me.staff.id);
  /* the admin, whoever is in charge, and a digital marketer who has this client: they run it */
  const manages = (clientId, me) => { if (me.admin) return true; const r = rowOf(clientId, me); return Boolean(r && (r.lead || me.staff.job === 'marketer')); };
  const boss = (clientId, me) => need(manages(clientId, me), 'Only the digital marketer of this client or the admin can do this.', 403);
  const mayWrite = (i, me) => manages(i.client_id, me) || (i.step === 0 && (i.writer_id === me.staff.id || (!i.writer_id && me.staff.job === 'writer')));
  const mayMake = (i, me) => manages(i.client_id, me) || (i.step === 3 && (i.editor_id === me.staff.id || (!i.editor_id && ['editor', 'other'].includes(me.staff.job))));
  const nameOf = (me) => me.staff?.name || 'Admin';
  const note = (i, who, words) => insert('notes', { item_id: i.id, who, text: words, at: new Date().toISOString() });
  const notesOf = (id) => all('SELECT who, text, at FROM notes WHERE item_id = ? ORDER BY id DESC LIMIT 40', id);
  const go = (i, step, more = {}) => { const f = { step, back: '', back_by: '', ...more }; update('items', i.id, { ...f, stage: stageOf({ ...i, ...f }), ...(step === 6 && !i.delivered_date ? { delivered_date: today() } : {}) }); };
  const has = (i) => Boolean(i.script || i.file);
  /* someone who gets a work also gets into that client */
  const give = (clientId, id) => { const s = one('SELECT id FROM staff WHERE id = ? AND active = 1', Number(id)); need(s, 'This staff member was not found.', 404); run('INSERT OR IGNORE INTO client_staff VALUES (?, ?, 0)', clientId, s.id); return s.id; };
  const routes = [
    ['GET', '/api/items/:id/notes', 1, (q, res, [id]) => json(res, notesOf(item(id, q.me).id))],
    ['POST', '/api/items/:id/step', 1, async (q, res, [id]) => {
      const b = await body(q), i = item(id, q.me), words = text(b.note, 2000, 'Message'), say = (t) => { note(i, nameOf(q.me), words ? `${t}: ${words}` : t); log(q, i.client_id, `${t[0].toLowerCase()}${t.slice(1)}: "${i.title}"`); };
      if (b.do === 'submit') {
        if (i.step === 0) { need(mayWrite(i, q.me), 'This work is written by someone else.', 403); need(has(i), 'Write the script or add its file first.'); go(i, 1, { writer_id: i.writer_id || q.me.staff?.id || null }); say('Sent the script to be checked'); }
        else { need(i.step === 3, 'This work has already moved on. Open it again.', 409); need(mayMake(i, q.me), 'This work is made by someone else.', 403); need(i.cut, 'Add the link of the finished video first.'); go(i, 4, { editor_id: i.editor_id || q.me.staff?.id || null }); say('Sent the finished work to be checked'); }
      } else if (b.do === 'client') {
        boss(i.client_id, q.me); const c = client(i.client_id, q.me); need(c.shared, 'The client link is closed. Open it first, under "Plan and link".');
        if (i.step < 2) { need(has(i), 'Write the script or add its file first.'); go(i, 2); say('Sent the script to the client'); } else { need([3, 4].includes(i.step), 'This work has already moved on. Open it again.', 409); need(i.cut, 'Add the link of the finished video first.'); go(i, 5); say('Sent the video to the client'); }
      } else if (b.do === 'approve') {
        boss(i.client_id, q.me); need(i.step < 6, 'This work is already approved.', 409);
        if (i.step < 3) { const to = b.to ? give(i.client_id, b.to) : i.editor_id; go(i, 3, { editor_id: to }); say('Approved the script'); } else { go(i, 6); say('Approved the finished work'); }
      } else if (b.do === 'back') {
        boss(i.client_id, q.me); need(words, 'Write what should change.'); need([1, 2, 4, 5, 6].includes(i.step), 'There is nothing to send back.', 409);
        go(i, i.step < 3 ? 0 : 3, { back: words, back_by: nameOf(q.me) }); say('Sent back');
      } else need(false, 'Not valid.');
      json(res, { ok: true });
    }],
    /* the one thing a client can do on their page: answer when they are asked */
    ['POST', '/api/view/:token/answer/:id', 0, async (q, res, [t, id]) => {
      const c = viewed(t), b = await body(q), i = one('SELECT * FROM items WHERE id = ? AND client_id = ?', Number(id), c.id), words = text(b.note, 2000, 'Message'); need(i, 'This work was not found.', 404);
      need([2, 5].includes(i.step) && i.step === (b.what === 'video' ? 5 : 2), 'This has been answered already.', 409); need(b.ok === true || words, 'Write what you would like to change.');
      const who = `${c.business} (client)`, what = i.step === 2 ? 'script' : 'video';
      if (b.ok === true) go(i, i.step === 2 ? 3 : 6); else go(i, i.step === 2 ? 1 : 4, { back: words, back_by: who });
      const did = b.ok === true ? `Approved the ${what}` : `Asked for a change in the ${what}`;
      note(i, who, words ? `${did}: ${words}` : did); run('INSERT INTO activity (staff_id, client_id, text, at) VALUES (NULL, ?, ?, ?)', c.id, `The client ${did[0].toLowerCase()}${did.slice(1)}: "${i.title}"`, new Date().toISOString()); json(res, { ok: true });
    }],
    /* where it is posted, and its numbers */
    ['PUT', '/api/items/:id/posts', 1, async (q, res, [id]) => {
      const b = await body(q), i = item(id, q.me); boss(i.client_id, q.me); const before = i.step; posts.save(i, b.posts); const now = item(id, q.me);
      if (before < 7 && now.step === 7) note(i, nameOf(q.me), 'Posted'); log(q, i.client_id, before < 7 && now.step === 7 ? `posted "${i.title}"` : `updated the links and numbers of "${i.title}"`);
      /* the numbers come in behind; the page does not wait for them */
      if (now.step === 7) later(() => posts.fetchAll(i.client_id, i.id));
      json(res, { ok: true });
    }],
    ['POST', '/api/clients/:id/fetch', 1, async (q, res, [id]) => { await turn(() => boss(client(id, q.me).id, q.me)); json(res, await posts.fetchAll(Number(id))); }, 'free'],
  ];
  /* what the client may know about a work: no script before it is sent, no names, no words between us */
  const forView = (i, list) => ({ id: i.id, title: i.title, kind: i.kind, step: { 1: 0, 4: 3 }[i.step] ?? i.step, stage: i.stage, script: i.step >= 2 ? i.script : '', has_file: i.step >= 2 && Boolean(i.file), file_name: i.step >= 2 ? i.file_name : '', cut: i.step >= 5 ? i.cut : '', shoot_date: i.shoot_date, post_date: i.post_date, delivered_date: i.delivered_date, link: i.link, views: i.views, likes: i.likes, comments: i.comments, shares: i.shares, saves: i.saves, stats_date: i.stats_date, posts: (list || []).map(({ platform, link, at, views, likes, comments, shares, saves, checked }) => ({ platform, link, at, views, likes, comments, shares, saves, checked })) });
  return { manages, boss, mayWrite, mayMake, give, forView, routes };
};

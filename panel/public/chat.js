/* Team chat, alerts, meetings and the running clock of the working day. Used by the admin and the staff panel. */
import { h, $, api, say, guard, modal, field, input, ago, PANEL } from '/panel/shared.js';
import { TAB, startCall, inCall, hangUp, hear, beatCall, callNews, icon } from '/panel/call.js';
import { wire } from '/panel/wire.js';
const admin = PANEL === 'admin';
const when = (s) => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' }).format(new Date(`${s}:00Z`));

/* ---- The clock: hours, minutes and seconds worked, running while somebody is in ---- */
const hms = (n) => [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60].map((v) => String(v).padStart(2, '0')).join(':');
const paint = (el) => { el.textContent = hms(Math.max(0, Math.floor(el.work.seconds + (el.work.on ? (Date.now() - el.work.got) / 1000 : 0)))); };
export const workClock = (work, cls = '') => { const el = h('b', { class: `ticker ${cls}`, role: 'timer', 'aria-live': 'off' }); el.work = { ...work, got: Date.now() }; paint(el); return el; };
setInterval(() => document.querySelectorAll('.ticker').forEach(paint), 1000);
export const workBar = (work) => h('div', { class: 'workbar' }, h('span', {}, 'Working time'), workClock(work), h('span', { class: 'dim' }, `since ${work.since}`), alertsAsk());

/* ---- News: what is new, every few seconds ---- */
let news = { last: 0, unread: {}, total: 0, alerts: [], soon: [] }, asking = false, again = false, onNews = null, open = null;
const told = new Set();
let sound;
/* browsers allow sound only after the first tap */
window.addEventListener('pointerdown', () => { try { sound ||= new AudioContext(); if (sound.state === 'suspended') sound.resume(); } catch { /* no sound here */ } });
const ring = (times = 1) => { if (sound?.state !== 'running') return; for (let n = 0; n < times; n++) [660, 880].forEach((f, i) => { const o = sound.createOscillator(), g = sound.createGain(), t = sound.currentTime + n * 0.7 + i * 0.18; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.connect(g).connect(sound.destination); o.start(t); o.stop(t + 0.32); }); };
/* a message of the computer itself, when this page is not in front */
const outside = (title, words) => { if (document.visibilityState === 'visible' && document.hasFocus()) return; if (window.Notification?.permission !== 'granted') return; try { const n = new Notification(title, { body: words, icon: '/assets/logo/town-sparrow-logo.webp' }); n.onclick = () => { window.focus(); n.close(); }; } catch { /* phones allow it only for installed pages */ } };
const alertsAsk = () => (window.Notification?.permission === 'default' ? h('button', { class: 'link', type: 'button', onclick: async (e) => { const b = e.currentTarget, r = await Notification.requestPermission(); b.remove(); say(r === 'granted' ? 'Alerts will also show when you are in another window.' : 'The browser did not allow it. Alerts show here in the panel.', r !== 'granted'); } }, 'Show alerts outside the panel') : null);
export const badge = () => { const a = $('.side__nav a[href="#/chat"]'); if (!a) return; $('b', a)?.remove(); if (news.total) a.append(h('b', {}, news.total)); const r = $('.side__nav a[href="#/requests"]'); if (r) { $('b', r)?.remove(); if (news.mail?.n) r.append(h('b', {}, news.mail.n)); } };
const join = (room, kind = 'video') => guard(() => startCall(room, kind));
const meetWords = (m) => (m.away > 0 ? `starts in ${Math.ceil(m.away)} min` : 'has started');
const popup = (a) => {
  const m = a.meeting, ok = () => { d.close(); }, d = modal(m ? 'New meeting' : 'Alert', h('div', { class: 'stack' }, h('p', { class: 'alert__words', dir: 'auto' }, a.text), m ? h('p', {}, `${when(m.start)}, ${m.minutes} minutes, ${m.team}`) : h('small', {}, `${a.who}, ${ago(a.at)}`), h('div', { class: 'row end' }, h('button', { class: 'btn', type: 'button', onclick: ok }, 'OK, I Have Seen It'))), 'modal--small modal--alert');
  open = d; d.addEventListener('close', () => { open = null; api('POST', `/api/alerts/${a.id}`, {}).then(ask).catch(() => {}); });
  if (!told.has(`a${a.id}`)) { told.add(`a${a.id}`); ring(2); outside(m ? `New meeting: ${a.text}` : 'Alert from Town Sparrow', m ? when(m.start) : a.text); }
};
const banner = () => {
  const old = $('.meetbar'), page = $('.shell'), going = (news.calls || []).filter((x) => !x.in && x.room !== inCall()), l = news.soon.filter((m) => m.room !== inCall()), lines = [...l.map((m) => [h('span', {}, h('strong', { dir: 'auto' }, m.title), ` ${meetWords(m)}`), m.room]), ...going.filter((x) => !l.some((m) => m.room === x.room)).map((x) => [h('span', {}, h('strong', {}, x.name), ` ${x.kind === 'video' ? 'video' : 'voice'} call, ${x.people.join(', ')}`), x.room])];
  if (!page || !lines.length) { old?.remove(); return; }
  /* only redrawn when something changed, so a tap is never lost */
  const key = lines.map(([t, r]) => t.textContent + r).join('|'); if (old?.dataset.key !== key || !old.isConnected) { const bar = h('div', { class: 'meetbar', role: 'status' }, lines.map(([t, r]) => h('div', {}, t, h('button', { class: 'btn btn--small', type: 'button', onclick: () => join(r) }, 'Join Now')))); bar.dataset.key = key; if (old) old.replaceWith(bar); else page.before(bar); }
  for (const m of l) for (const k of [m.away > 0 ? `s${m.id}${m.start}` : `n${m.id}${m.start}`]) if (!told.has(k)) { told.add(k); ring(m.away > 0 ? 1 : 3); outside(`Meeting: ${m.title}`, meetWords(m)); }
};
export async function ask() {
  /* only while the panel itself is open: not on the sign-in or attendance page */
  if (!$('.shell')) { $('.meetbar')?.remove(); return; } if (asking) { again = true; return; } asking = true;
  try {
    const first = !news.last, before = news; asked = Date.now(); news = await api('GET', `/api/news?since=${news.last}`); if (news.due) api('POST', '/api/tick', {}).catch(() => {}); badge(); banner(); callNews(news, { ring, outside });
    /* the server knows best: a corrected time shows at once */
    if (news.work) { const el = $('.workbar .ticker'); if (el && (Math.abs(el.work.seconds + (Date.now() - el.work.got) / 1000 - news.work.seconds) > 3)) { el.work = { ...news.work, got: Date.now() }; paint(el); } }
    if (open && !open.isConnected) open = null;
    if (!open && news.alerts.length) popup(news.alerts[0]);
    if (!first && news.fresh.length) { const c = news.fresh.at(-1), here = window.location.hash === `#/chat/${c.room}`; if ((!here || document.visibilityState !== 'visible') && c.room !== inCall()) { ring(); outside(c.who, c.text); if (!here) say(`${c.who}: ${c.text.slice(0, 80)}`); } }
    const m = news.mail; if (before.mail && m.last > before.mail.last) { ring(); outside(`${m.who}: ${m.title}`, 'New in Requests'); say(`Requests: ${m.who}, ${m.title.slice(0, 80)}`); }
    if (onNews && (news.last !== before.last || callKey(news) !== callKey(before))) onNews();
  } catch (e) { if ([401, 403].includes(e.status)) hangUp(true); /* else tried again at the next beat */ } finally { asking = false; if (again) { again = false; ask(); } }
}
const callKey = (n) => JSON.stringify((n.calls || []).map((x) => [x.id, x.in, x.people]));
let beat = null, line = null, asked = 0, wired = false;
/* while live messages arrive, asking now and then is enough */
const onBeat = () => { if (!wired || Date.now() - asked > 28000) ask(); if (wired) beatCall(); };
/* a stream from the server: news arrive at once, and calls find each other through it */
const listen = async () => {
  if (line) return; const me = {}; line = me;
  while (line === me) {
    const stop = new AbortController(); let quiet = setTimeout(() => stop.abort(), 30000), wait = 1500; me.stop = stop;
    try {
      const res = await fetch(`/api/live?tab=${TAB}`, { headers: { 'x-panel': PANEL }, signal: stop.signal });
      if (res.status === 401 || res.status === 403) { hangUp(true); if (line === me) line = null; clearTimeout(quiet); return; } if (!res.ok) { wait = 10000; throw new Error(res.status); }
      if (res.headers.get('content-type')?.startsWith('application/json')) {
        const { wire: to } = await res.json(); clearTimeout(quiet); if (!to) { wait = 6e5; throw new Error('no live messages'); }
        /* what happened while the line was down is asked for once it stands */
        await wire(to, { signal: stop.signal, up: () => { if (line !== me) return; wired = true; ask(); beatCall(); }, hear: (m) => { if (m.t === 'news') ask(); else hear(m); } }); continue;
      }
      const read = res.body.pipeThrough(new TextDecoderStream()).getReader(); let rest = '';
      for (;;) { const { value, done } = await read.read(); if (done) break; clearTimeout(quiet); quiet = setTimeout(() => stop.abort(), 30000); const l = (rest + value).split('\n'); rest = l.pop(); for (const x of l) if (x) { const m = JSON.parse(x); if (m.t === 'news') ask(); else hear(m); } }
    } catch { /* connects again below */ }
    wired = false; clearTimeout(quiet); if (line === me) await new Promise((ok) => { setTimeout(ok, wait); });
  }
};
export const startNews = () => { if (!beat) { try { beat = new Worker('/panel/tick.js'); beat.onmessage = onBeat; } catch { beat = setInterval(onBeat, 4000); } } listen(); ask(); };
/* somebody else may sign in on this device: nothing of the last person stays */
export const forgetNews = () => { hangUp(); const l = line; line = null; l?.stop?.abort(); news = { last: 0, unread: {}, total: 0, alerts: [], soon: [] }; onNews = null; open = null; };

/* ---- Admin: teams, meetings, alerts ---- */
const teamForm = (d, redo, t = null) => {
  const form = h('form', { onsubmit: (e) => { e.preventDefault(); guard(async () => { const f = new FormData(form), v = { name: f.get('name'), members: f.getAll('members') }; const r = t ? await api('PUT', `/api/teams/${t.id}`, v) : await api('POST', '/api/teams', v); box.close(); say(t ? 'Team saved.' : 'Team made.'); if (t) redo(); else window.location.hash = `#/chat/team-${r.id}`; }, $('.end .btn', form)); } }, field('Team name *', input('name', t?.name, { required: true, maxLength: 80, placeholder: 'Digital marketing team' })), h('fieldset', {}, h('legend', {}, 'Who is in it?'), h('div', { class: 'ticks' }, d.people.map((p) => h('label', { class: 'tick' }, h('input', { type: 'checkbox', name: 'members', value: p.key.slice(3), checked: Boolean(t?.members.some((m) => `dm-${m.id}` === p.key)) }), `${p.name}${p.role ? `, ${p.role}` : ''}`)))),
    h('div', { class: 'row end' }, t && h('button', { class: 'link link--red', type: 'button', onclick: () => { const q = modal(`Delete ${t.name}?`, h('div', { class: 'stack' }, h('p', {}, 'The team, its chat and its meetings are deleted for good. The people stay.'), h('div', { class: 'row end' }, h('button', { class: 'btn btn--red', type: 'button', onclick: (e) => guard(async () => { await api('DELETE', `/api/teams/${t.id}`); q.close(); box.close(); say('Team deleted.'); window.location.hash = '#/chat'; }, e.target) }, 'Delete Team'))), 'modal--small'); } }, 'Delete team'), h('button', { class: 'btn' }, t ? 'Save' : 'Make Team'))), box = modal(t ? t.name : 'New team', form);
};
const meetForm = (d, redo, m = null) => {
  const soon = new Date(Date.parse(`${d.now}:00Z`) + 36e5).toISOString().slice(0, 14).concat('00');
  const form = h('form', { onsubmit: (e) => { e.preventDefault(); guard(async () => { const v = Object.fromEntries(new FormData(form)); await (m ? api('PUT', `/api/meetings/${m.id}`, v) : api('POST', '/api/meetings', v)); box.close(); say('Everybody in it is told now.'); redo(); }, $('.btn', form)); } }, field('What is it about? *', input('title', m?.title, { required: true, maxLength: 160 })), field('With whom?', h('select', { name: 'team_id' }, h('option', { value: '' }, 'Everyone'), d.groups.filter((g) => g.members).map((g) => h('option', { value: g.key.slice(5), selected: m ? `team-${m.team_id}` === g.key : window.location.hash.endsWith(g.key) }, g.name)))),
    h('div', { class: 'two' }, field('Day and time *', input('start', m?.start || soon, { type: 'datetime-local', required: true, min: d.now })), field('Minutes', input('minutes', m?.minutes || 60, { type: 'number', min: 5, max: 600 }))), h('div', { class: 'row end' }, h('button', { class: 'btn' }, m ? 'Save and Tell Everybody' : 'Set the Meeting'))), box = modal(m ? 'Change the meeting' : 'Plan a meeting', form);
};
const meetRow = (d, m, redo) => h('li', {}, h('span', {}, h('strong', { dir: 'auto' }, m.title), h('small', {}, `${when(m.start)}, ${m.minutes} min, ${m.team}`), admin && m.came.length > 0 && h('small', {}, `Came: ${m.came.join(', ')}`)), h('span', { class: 'row' }, h('button', { class: 'btn btn--small', type: 'button', onclick: () => join(m.room) }, 'Join'), admin && [h('button', { class: 'link', type: 'button', onclick: () => meetForm(d, redo, m) }, 'Change'), h('button', { class: 'link link--red', type: 'button', onclick: () => { const q = modal('Cancel this meeting?', h('div', { class: 'stack' }, h('p', {}, m.title), h('div', { class: 'row end' }, h('button', { class: 'btn btn--red', type: 'button', onclick: (e) => guard(async () => { await api('DELETE', `/api/meetings/${m.id}`); q.close(); say('Meeting cancelled.'); redo(); }, e.target) }, 'Cancel Meeting'))), 'modal--small'); } }, 'Cancel')]));

/* ---- The page ---- */
export const chatPage = async (key) => {
  let d = await api('GET', '/api/chat'); const picked = Boolean(key), all = () => [...d.groups, ...d.people]; if (!all().some((r) => r.key === key)) key = 'all';
  const now = () => all().find((r) => r.key === key) || d.groups[0], side = h('section', { class: 'card rooms' }), meets = h('div'), meet = h('div', { class: 'meetnow' }), head = h('div', { class: 'title title--small chat__head' }), list = h('ul', { class: 'talk', 'aria-label': 'Messages', 'aria-live': 'polite' });
  const room = (r) => h('li', {}, h('a', { href: `#/chat/${r.key}`, 'aria-current': r.key === key ? 'page' : null }, h('span', {}, h('strong', {}, r.name, r.in !== undefined && h('i', { class: `dot-in${r.in ? ' is-in' : ''}`, title: r.in ? 'Working now' : 'Not in' })), h('small', { dir: 'auto' }, r.last ? `${r.last.who}: ${r.last.text}` : r.role || (r.members ? `${r.members.length} ${r.members.length === 1 ? 'person' : 'people'}` : 'Nothing yet'))), r.unread > 0 && r.key !== key && h('b', { class: 'dot' }, r.unread)));
  const drawSide = () => {
    side.replaceChildren(h('h2', {}, 'Teams'), h('ul', {}, d.groups.map(room)), ...(admin ? [h('button', { class: 'link', type: 'button', onclick: () => teamForm(d, redo) }, 'New team')] : []), h('h2', {}, 'People'), h('ul', {}, d.people.map(room)));
    const r = now(), t = r.members && { id: Number(r.key.slice(5)), name: r.name, members: r.members };
    head.replaceChildren(h('div', {}, h('a', { class: 'link chat__back', href: '#/chat' }, '← All chats'), h('h2', {}, r.name), h('small', {}, r.members ? r.members.map((m) => m.name).join(', ') || 'Nobody is in this team yet' : key === 'all' ? 'The admin and all staff' : [r.role, 'Only the two of you can read this'].filter(Boolean).join('. '))), ...(admin && t ? [h('button', { class: 'link', type: 'button', onclick: () => teamForm(d, redo, t) }, 'Edit team')] : []));
    const on = (news.calls || []).find((x) => x.room === key), call = (kind, label, cls) => h('button', { class: `btn ${cls}`, type: 'button', onclick: (e) => guard(() => startCall(key, kind), e.currentTarget) }, icon(kind === 'video' ? 'cam' : 'mic'), label);
    meet.replaceChildren(...(inCall() === key ? [h('strong', {}, 'You are in this call'), h('button', { class: 'btn', type: 'button', onclick: () => startCall(key) }, 'Open the Call')] : on ? [h('strong', {}, `Call going on: ${on.people.join(', ')}`), call('video', 'Join with Video', 'btn--orange'), call('audio', 'Join with Voice', 'btn--ghost')] : key === 'all' && !admin ? [] : [h('strong', {}, 'Meeting'), call('video', 'Video Call', 'btn--orange'), call('audio', 'Voice Call', 'btn--ghost')]));
    meets.replaceChildren(...(d.meetings.length ? [h('section', { class: 'card' }, h('h2', {}, 'Planned meetings'), h('ul', { class: 'people meets' }, d.meetings.map((m) => meetRow(d, m, redo))))] : []));
  };
  let shown = 0;
  const load = async () => {
    const l = await api('GET', `/api/chat/${key}${document.visibilityState === 'visible' && (picked || window.innerWidth > 860) ? '' : '?look=1'}`), low = list.scrollHeight - list.scrollTop - list.clientHeight < 80 || !shown;
    list.replaceChildren(...(l.length ? l.map((c) => h('li', { class: c.kind !== 'text' ? 'is-alert' : c.mine ? 'is-ours' : 'is-theirs' }, h('small', {}, [c.kind === 'call' ? 'Call' : c.kind === 'alert' ? 'Alert' : c.kind === 'meeting' ? 'Meeting' : '', c.mine && c.kind === 'text' ? '' : c.who, ago(c.at)].filter(Boolean).join(', ')), h('p', { class: 'words', dir: 'auto' }, c.text), c.read && h('small', {}, c.read.length ? `Seen by ${c.read.join(', ')}` : 'Nobody has seen it yet'))) : [h('li', { class: 'dim' }, 'Nothing yet. Say hello!')]));
    if (low) list.scrollTop = list.scrollHeight; shown = l.length;
  };
  const words = h('textarea', { name: 'text', rows: 2, required: true, maxLength: 4000, dir: 'auto', 'aria-label': 'Message', placeholder: 'Write a message' }), send = h('button', { class: 'btn' }, 'Send'), alarm = h('input', { type: 'checkbox', name: 'alert' });
  const form = h('form', { class: 'chat__write', onsubmit: (e) => { e.preventDefault(); if (!words.value.trim()) return; const text = words.value.trim(), alert = alarm.checked, row = h('li', { class: 'is-ours is-going' }, h('small', {}, 'Sending…'), h('p', { class: 'words', dir: 'auto' }, text)); words.value = ''; alarm.checked = false; words.focus(); $('.dim', list)?.remove(); list.append(row); list.scrollTop = list.scrollHeight; guard(async () => { try { await api('POST', `/api/chat/${key}`, { text, alert }); } catch (x) { row.remove(); if (!words.value) words.value = text; throw x; } if (alert) say('The alert is on its way.'); shown = 0; await load(); }); } }, words, h('div', { class: 'row end' }, admin && !key.startsWith('dm-') && h('label', { class: 'tick' }, alarm, 'Send as an alert (it pops up for everybody)'), send));
  words.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && window.matchMedia('(pointer: fine)').matches) { e.preventDefault(); form.requestSubmit(); } });
  const redo = async () => { d = await api('GET', '/api/chat'); drawSide(); await load(); ask(); };
  drawSide(); await load(); onNews = () => { if (list.isConnected) redo().catch(() => {}); else onNews = null; };
  requestAnimationFrame(() => { list.scrollTop = list.scrollHeight; ask(); });
  return [h('div', { class: 'title' }, h('h1', {}, 'Team chat'), h('div', { class: 'row' }, admin && alertsAsk(), admin && h('button', { class: 'btn', type: 'button', onclick: () => meetForm(d, redo) }, 'Plan a Meeting'))), meets, h('div', { class: `chat${picked ? ' chat--open' : ''}` }, side, h('section', { class: 'card chat__room' }, head, meet, list, form))];
};

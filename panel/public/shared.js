/* Small pieces used by both panels. */
export const h = (tag, props = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k in el && !['list', 'form', 'type'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter((x) => x != null && x !== false && x !== ''));
  return el;
};
export const $ = (q, el = document) => el.querySelector(q);
export const app = $('#app');

/* the staff page and the admin page each have their own sign-in */
export const PANEL = /^\/(admin|staff)\b/.exec(window.location.pathname)?.[1] || '';
export const api = async (method, url, data, more = {}) => {
  const raw = data instanceof Blob, headers = { ...more, ...(PANEL ? { 'x-panel': PANEL } : {}) };
  let res, big = raw && data.size > 4e6 && await api('POST', '/api/upload', {}).catch(() => null);
  /* online a large file goes straight into the storage first */
  if (big?.to) { let put; try { put = await fetch(big.to, { method: 'PUT', headers: { 'content-type': 'application/octet-stream' }, body: data }); } catch { /* below */ } if (!put?.ok) throw new Error(put?.status === 413 ? 'That file is too large.' : 'The file could not be sent. Check your connection and try again.'); headers['x-stored'] = big.name; } else big = null;
  try { res = await fetch(url, { method, headers: data && !raw ? { ...headers, 'content-type': 'application/json' } : headers, body: big ? new Blob([]) : raw ? data : data ? JSON.stringify(data) : undefined }); } catch { throw new Error('The server cannot be reached. Check your connection and try again.'); }
  const out = await res.json().catch(() => ({ error: 'The server gave an answer we could not read.' }));
  if (!res.ok) throw Object.assign(new Error(out.error), { status: res.status });
  return out;
};

/* the way of a work; the client reads it in their own words */
export const STEPS = ['Writing', 'Script to check', 'Script with client', 'Editing', 'Video to check', 'Video with client', 'Ready to post', 'Posted'];
const THEIRS = { 0: 'Being written', 2: 'Script waits for you', 3: 'Being made', 5: 'Video waits for you', 6: 'Ready to post', 7: 'Posted' };
export const PLACES = { instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube', other: 'Other' };
export const STATS = ['views', 'likes', 'comments', 'shares', 'saves'];
export const num = (n) => (n == null ? '–' : new Intl.NumberFormat('en-IN').format(n));
export const day = (s, long) => (s ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', ...(long ? { year: 'numeric' } : {}), timeZone: 'UTC' }).format(new Date(s)) : '–');
export const monthName = (m) => new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m}-01`));
export const acts = (i) => STATS.slice(1).reduce((n, k) => n + (i[k] || 0), 0);
export const rate = (list) => { const seen = list.filter((i) => i.views); const v = seen.reduce((n, i) => n + i.views, 0); return v ? `${((seen.reduce((n, i) => n + acts(i), 0) / v) * 100).toFixed(1)}%` : '–'; };
export const sum = (list, k) => list.reduce((n, i) => n + (i[k] || 0), 0);

export const bird = (tool = '', pose = 'perched') => { const d = h('div', { class: 'bird-box' }); d.innerHTML = window.Sparrow?.markup(pose, tool) || ''; return d; };
export const stage = (i) => h('span', { class: `stage stage--${i.stage}` }, h('i', { 'aria-hidden': 'true' }, [1, 2, 3, 4, 5].map((n) => h('b', { class: n <= Math.ceil((i.step * 5) / 7) ? 'on' : '' }))), PANEL ? STEPS[i.step] : THEIRS[i.step]);
export const timeOf = (at) => (at ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' }).format(new Date(`${at}:00Z`)) : '');
/* one work in every place it was posted: open it, when, and how it does */
export const placesOf = (i) => h('ul', { class: 'places' }, i.posts.map((p) => h('li', {}, h('a', { class: `place-btn place-btn--${p.platform}`, href: p.link, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Open ${i.title} on ${PLACES[p.platform]}` }, PLACES[p.platform]), h('span', { class: 'dim' }, p.at ? timeOf(p.at) : day(i.post_date, true)), h('dl', {}, STATS.filter((k) => p[k] != null).map((k) => h('div', {}, h('dt', {}, cap(k)), h('dd', {}, num(p[k]))))), p.trouble && h('small', { class: 'is-late' }, p.trouble))));
/* the three platforms side by side */
export const byPlace = (items) => { const all = items.flatMap((i) => i.posts || []), used = Object.keys(PLACES).filter((k) => all.some((p) => p.platform === k)); return used.length > 0 && h('div', { class: 'platforms' }, used.map((k) => { const l = all.filter((p) => p.platform === k); return h('section', { class: `platform platform--${k}` }, h('h3', {}, PLACES[k]), h('p', {}, h('strong', {}, num(sum(l, 'views'))), ' views'), h('small', {}, `${l.length} ${l.length === 1 ? 'post' : 'posts'}, ${num(sum(l, 'likes'))} likes, ${num(sum(l, 'comments'))} comments`)); })); };
export const logoOf = (c, src) => (c.logo ? h('img', { class: 'logo', src: `${src}?v=${c.logo}`, alt: '' }) : h('span', { class: 'logo logo--none', 'aria-hidden': 'true' }, c.business.slice(0, 1).toUpperCase()));
export const brand = (href, right) => h('header', { class: 'top' }, h('a', { class: 'top__logo', href }, h('img', { src: '/assets/logo/town-sparrow-logo.webp', alt: 'Town Sparrow Branding Co.', width: 92, height: 53 })), right);
export const tiles = (list) => h('dl', { class: 'tiles' }, list.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))));

let timer;
/* a popover, so it also shows on top of an open dialog */
export const hush = () => { const t = $('.toast'); if (t.popover && t.matches(':popover-open')) t.hidePopover(); };
export const say = (text, bad) => { const t = $('.toast'); t.popover = 'manual'; if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); t.textContent = text; t.className = `toast is-on${bad ? ' is-bad' : ''}`; clearTimeout(timer); timer = setTimeout(() => { t.hidePopover(); }, bad ? 6000 : 3200); };

/* every month that has something in it, newest first, always with this month */
export const months = (items, today) => [...new Set([today, ...items.flatMap((i) => [i.post_date, i.shoot_date, i.delivered_date])].filter(Boolean).map((d) => d.slice(0, 7)))].sort().reverse();
export const inMonth = (items, m) => ({ posted: items.filter((i) => i.stage === 5 && i.post_date.startsWith(m)).sort((a, b) => a.post_date.localeCompare(b.post_date)), shoots: items.filter((i) => i.shoot_date.startsWith(m)), delivered: items.filter((i) => i.delivered_date.startsWith(m)), planned: items.filter((i) => i.stage < 5 && i.post_date.startsWith(m)) });

export const reportBox = ({ client, items, campaigns, today, days }, logo) => {
  const out = h('div'), pick = h('select', { id: 'month', onchange: () => draw() }, months(items, today).map((m) => h('option', { value: m }, monthName(m))));
  const btn = h('button', { class: 'btn', type: 'button', onclick: async () => {
    btn.disabled = true;
    try { const { download } = await import('/panel/report.js'); await download({ client, items, campaigns, today, days, month: pick.value, logo }); say('Report downloaded.'); } catch (e) { console.error(e); say('The report could not be made. Please try again.', true); }
    btn.disabled = false;
  } }, 'Download Report (PDF)');
  const draw = () => { const { posted } = inMonth(items, pick.value); out.replaceChildren(tiles([['Posted', num(posted.length)], ['Views', num(sum(posted, 'views'))], ['Likes, comments, shares, saves', num(posted.reduce((n, i) => n + acts(i), 0))], ['Engagement rate', rate(posted)]])); };
  /* opens on the newest month that has numbers to show */
  pick.value = months(items, today).find((m) => m <= today.slice(0, 7) && inMonth(items, m).posted.length) || today.slice(0, 7);
  draw();
  return h('section', { class: 'card report' }, h('div', { class: 'report__head' }, h('h2', {}, 'Monthly report'), h('div', { class: 'row' }, h('label', { class: 'sr', for: 'month' }, 'Month'), pick, btn)), out);
};

/* ---- Pieces of the dashboards ---- */
export const cap = (s) => s[0].toUpperCase() + s.slice(1);
export const PLAN = { plan_reels: ['Reel', 'Reels'], plan_videos: ['Video', 'Videos'], plan_ads: ['Ad', 'Ads'], plan_posters: ['Poster', 'Posters'] };
export const hasPlan = (c) => Object.keys(PLAN).some((k) => c[k] > 0);
/* side menu on a computer, a row of tabs on a phone */
export const shell = (menu, active, main, foot = []) => {
  const nav = h('nav', { class: 'side__nav', 'aria-label': 'Panel' }, menu.map(([key, label, n]) => h('a', { href: `#/${key}`, 'aria-current': key === active ? 'page' : null }, label, n > 0 && h('b', {}, n))));
  app.replaceChildren(h('div', { class: 'shell' }, h('aside', { class: 'side' }, h('a', { class: 'top__logo', href: '#/' }, h('img', { src: '/assets/logo/town-sparrow-logo.webp', alt: 'Town Sparrow Branding Co.', width: 92, height: 53 })), nav, h('div', { class: 'side__foot' }, foot)), h('main', { class: 'page' }, main)));
  for (const bar of [nav, $('.tabs')]) { const on = bar && $('[aria-current]', bar); if (on) bar.scrollLeft += on.getBoundingClientRect().left - bar.getBoundingClientRect().left - 60; }
};
export const shift = (m, n) => { const [y, k] = m.split('-').map(Number); return new Date(Date.UTC(y, k - 1 + n, 1)).toISOString().slice(0, 7); };
export const monthNav = (m, go) => h('div', { class: 'months' }, h('button', { type: 'button', 'aria-label': 'Month before', onclick: () => go(shift(m, -1)) }, '‹'), h('strong', { 'aria-live': 'polite' }, monthName(m)), h('button', { type: 'button', 'aria-label': 'Next month', onclick: () => go(shift(m, 1)) }, '›'));
export const field = (label, input, hint) => { input.id ||= `f-${input.name}`; return h('div', { class: 'field' }, h('label', { for: input.id }, label), input, hint && h('small', {}, hint)); };
export const input = (name, value = '', more = {}) => h('input', { name, value: value ?? '', ...more });
/* ---- Dialogs ---- */
export const modal = (title, content, cls = '') => {
  const d = h('dialog', { class: `modal ${cls}`, 'aria-label': title }, h('div', { class: 'modal__head' }, h('h2', {}, title), h('button', { class: 'x', type: 'button', 'aria-label': 'Close', onclick: () => d.leave() }, '×')), content);
  /* unsaved words are never lost by a stray tap */
  let dirty = false;
  d.addEventListener('input', () => { dirty = true; });
  d.leave = () => { if (!dirty || window.confirm('Close without saving?')) d.close(); };
  d.addEventListener('cancel', (e) => { e.preventDefault(); d.leave(); });
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal();
  return d;
};

/* The calendar. Every day can be tapped. options: open(item), add(date), move(item, 'post' or 'shoot', date), tasks, who (show the client), more(item) */
export const calendar = (items, today, o = {}) => {
  const box = h('section', { class: 'card' }), { open, add, who, tasks = [] } = o; let picked = '';
  const chips = (d) => [...items.filter((i) => i.shoot_date === d).map((i) => chip(i, true)), ...items.filter((i) => i.post_date === d).map((i) => chip(i)), ...tasks.filter((t) => t.due === d).map((t) => h('span', { class: `chip chip--task${t.done ? ' is-done' : ''}` }, h('b', {}, 'Task'), ` ${t.title}`))];
  const chip = (i, shoot) => h('span', { class: `chip${shoot ? ' chip--shoot' : i.stage === 5 ? ' chip--done' : ''}` }, h('b', {}, shoot ? 'Shoot' : i.title.startsWith(i.kind) ? '' : i.kind), ` ${i.title}`, who && h('small', {}, i.business));
  const draw = (m) => {
    const first = (new Date(`${m}-01`).getUTCDay() + 6) % 7, last = new Date(Date.parse(`${shift(m, 1)}-01`) - 864e5).getUTCDate();
    const cells = Array.from({ length: last }, (_, n) => { const d = `${m}-${String(n + 1).padStart(2, '0')}`, l = chips(d); return h('li', { class: d === today ? 'is-today' : '' }, h('time', { datetime: d }, n + 1), l.slice(0, 4), l.length > 4 && h('span', { class: 'cal__more' }, `+${l.length - 4} more`), h('button', { class: 'cal__open', type: 'button', 'aria-label': `${day(d, true)}: ${l.length ? `${l.length} planned` : 'nothing planned'}`, onclick: () => { picked = d; dayBox(items, d, o); } })); });
    const loose = items.filter((i) => !i.post_date && !i.shoot_date);
    box.replaceChildren(...[h('div', { class: 'title cal__head' }, monthNav(m, draw), h('button', { class: 'link', type: 'button', onclick: () => draw(today.slice(0, 7)) }, 'This month')), h('ol', { class: 'cal' }, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => h('li', { class: 'cal__day', 'aria-hidden': 'true' }, d)), Array.from({ length: first }, () => h('li', { class: 'cal__gap', 'aria-hidden': 'true' })), cells),
      h('p', { class: 'cal__key' }, h('span', { class: 'chip chip--shoot' }, 'Shoot'), h('span', { class: 'chip' }, 'Goes live'), h('span', { class: 'chip chip--done' }, 'Posted'), tasks.length > 0 && h('span', { class: 'chip chip--task' }, 'Task'), h('span', { class: 'dim' }, add ? 'Tap any day to see it or to add to it.' : 'Tap a day to see everything on it.')),
      loose.length > 0 && h('div', { class: 'loose' }, h('h3', {}, 'No date yet'), h('p', { class: 'dim' }, o.move ? 'Choose a day and they go on the calendar.' : 'These get their day soon.'), h('ul', { class: 'people' }, loose.map((i) => h('li', {}, h('span', {}, h('strong', {}, i.title), h('small', {}, [i.kind, who && i.business].filter(Boolean).join(', '))), o.move && h('label', { class: 'when' }, 'Goes live', h('input', { type: 'date', onchange: (e) => { if (e.target.value) o.move(i, 'post', e.target.value); } }))))))].filter(Boolean));
  };
  const now = today.slice(0, 7), months = [...items.map((i) => i.post_date || i.shoot_date), ...tasks.map((t) => t.due)].filter(Boolean).map((d) => d.slice(0, 7)).filter((m) => m >= now).sort();
  draw((seen.page === window.location.hash && seen.month) || months[0] || now); box.addEventListener('click', () => { const t = $('.cal time', box)?.dateTime; if (t) { seen.month = t.slice(0, 7); seen.page = window.location.hash; } });
  return box;
};
/* the month stays open while works on it are changed, for that page only */
const seen = { page: '', month: '' };
const dayBox = (items, d, { open, add, who, more, move, editTask, dropTask, tasks = [] }) => {
  const groups = [['Goes live', items.filter((i) => i.post_date === d && i.stage < 5), 'post'], ['Posted', items.filter((i) => i.post_date === d && i.stage === 5)], ['Shoot', items.filter((i) => i.shoot_date === d), 'shoot'], ['Delivered', items.filter((i) => i.delivered_date === d)]].filter(([, l]) => l.length), todo = tasks.filter((t) => t.due === d);
  const act = (fn) => () => { box.close(); fn(); };
  const box = modal(new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d)), h('div', { class: 'stack' }, groups.map(([label, l, what]) => h('section', {}, h('h4', {}, label), h('ul', { class: 'dayworks' }, l.map((i) => h('li', {}, h('span', { class: 'tag' }, i.kind), h('div', {}, h('strong', {}, i.title), who && h('small', {}, i.business), stage(i)), h('div', { class: 'row' }, (i.posts || []).map((p) => h('a', { class: 'link', href: p.link, target: '_blank', rel: 'noopener noreferrer' }, PLACES[p.platform])), open && h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: act(() => open(i)) }, 'Open'), move && what && h('label', { class: 'when' }, 'Move to', h('input', { type: 'date', value: d, onchange: (e) => { const v = e.target.value; if (v && v !== d) act(() => move(i, what, v))(); } }))), more?.(i)))))), todo.length > 0 && h('section', {}, h('h4', {}, 'Tasks'), h('ul', { class: 'people' }, todo.map((t) => h('li', {}, h('span', {}, h('strong', {}, t.title), h('small', {}, [t.staff_name, t.business].filter(Boolean).join(', '))), h('span', { class: 'row task-tools' }, h('span', { class: `tag tag--${t.done ? 'finished' : 'planned'}` }, t.done ? 'Done' : 'To do'), editTask && !t.done && h('button', { class: 'link', type: 'button', onclick: act(() => editTask(t)) }, 'Edit'), dropTask && h('button', { class: 'link link--red', type: 'button', onclick: act(() => dropTask(t)) }, 'Delete')))))),
    !groups.length && !todo.length && h('p', { class: 'dim' }, 'Nothing is planned on this day.'), add && h('div', { class: 'row end' }, h('button', { class: 'btn', type: 'button', onclick: act(() => add(d)) }, 'Add Work on This Day'))));
};
/* how much of this month's plan is posted */
export const progress = (c, items, m) => { const kinds = Object.entries(PLAN).filter(([, [kind]]) => items.some((i) => i.kind === kind && i.post_date.startsWith(m))); return kinds.length ? h('div', { class: 'plan' }, kinds.map(([, [kind, many]]) => {
  const all = items.filter((i) => i.kind === kind && i.post_date.startsWith(m)), done = all.filter((i) => i.stage === 5).length;
  return h('div', {}, h('p', {}, h('strong', {}, many), h('span', {}, `${done} of ${all.length} posted`)), h('progress', { max: all.length || 1, value: done, 'aria-label': `${many} posted` }));
})) : h('p', { class: 'dim' }, 'Nothing is planned for this month yet.'); };
export const campaignState = (c, today) => (c.paused ? 'Paused' : c.end_date && c.end_date < today ? 'Finished' : !c.start_date || c.start_date > today ? 'Planned' : 'Running');
export const campaignCard = (c, today, edit) => { const s = campaignState(c, today); return h('article', { class: 'card camp' }, h('div', { class: 'title' }, h('div', {}, h('h3', {}, c.name), h('small', {}, [c.platform, c.start_date && `${day(c.start_date)} to ${c.end_date ? day(c.end_date) : 'open end'}`].filter(Boolean).join(', '))), h('span', { class: `tag tag--${s.toLowerCase()}` }, s)), c.goal && h('p', {}, c.goal), h('dl', { class: 'tiles tiles--small' }, [['Budget', c.budget == null ? '–' : `₹${num(c.budget)}`], ['Spent', c.spent == null ? '–' : `₹${num(c.spent)}`], ['Reach', num(c.reach)], ['Engagement', num(c.engagement)], ['Clicks', num(c.clicks)], ['Leads', num(c.leads)]].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))), h('p', { class: 'row' }, c.link && h('a', { class: 'link', href: c.link, target: '_blank', rel: 'noopener noreferrer' }, 'Open campaign'), edit && h('button', { class: 'link', type: 'button', onclick: () => edit(c) }, 'Edit'), c.updated && h('span', { class: 'dim' }, `Updated ${day(c.updated)}`))); };
export const comingUp = (items, today, days = 14) => { const end = new Date(Date.parse(today) + days * 864e5).toISOString().slice(0, 10); return items.filter((i) => i.stage < 5).flatMap((i) => [i.stage < 3 && i.shoot_date >= today && i.shoot_date <= end && [i.shoot_date, 'Shoot', i], i.post_date >= today && i.post_date <= end && [i.post_date, 'Goes live', i]].filter(Boolean)).sort((a, b) => a[0].localeCompare(b[0])); };
export const ago = (iso) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
/* one thing at a time, and every problem is told */
export const guard = async (fn, btn) => { if (btn) btn.disabled = true; try { await fn(); return true; } catch (e) { say(e.message, true); return false; } finally { if (btn) btn.disabled = false; } };

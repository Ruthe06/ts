import { h, app, api, brand, bird, stage, logoOf, day, num, reportBox, monthName, shell, calendar, progress, campaignCard, campaignState, comingUp, field, guard, ago, modal, say, placesOf, $ } from '/panel/shared.js';
import { board, workGraphs } from '/panel/charts.js';
const base = `/api/view/${window.location.pathname.split('/')[2]}`;
const out = (href, words, cls = 'link') => h('a', { class: cls, href, target: '_blank', rel: 'noopener noreferrer' }, words);
const scriptOf = (i) => (i.script || i.has_file) && [i.script && h('p', { class: 'script', dir: 'auto' }, i.script), i.has_file && h('p', {}, h('a', { class: 'btn btn--ghost btn--small', href: `${base}/file/${i.id}` }, `Download ${i.file_name}`))];

/* a script or a video that waits for the client's answer */
const ask = (i) => {
  const video = i.step === 5, what = video ? 'video' : 'script';
  const answer = (ok, note, done) => async () => { await api('POST', `${base}/answer/${i.id}`, { ok, what, note }); done?.(); say(ok ? 'Approved. Thank you!' : 'Sent. We will change it.'); await load(); };
  const change = () => { const t = h('textarea', { name: 'note', rows: 5, required: true, maxLength: 2000, dir: 'auto' }), f = h('form', { onsubmit: (e) => { e.preventDefault(); guard(answer(false, t.value, () => box.close()), $('.btn', f)); } }, field('What should we change?', t), h('div', { class: 'row end' }, h('button', { class: 'btn' }, 'Send'))), box = modal(i.title, f, 'modal--small'); };
  return h('article', { class: 'card ask' }, h('div', { class: 'title title--small' }, h('div', {}, h('h3', {}, i.title), h('small', {}, [i.kind, i.post_date && `goes live ${day(i.post_date)}`].filter(Boolean).join(', '))), h('span', { class: 'tag tag--running' }, video ? 'Video' : 'Script')),
    video ? h('p', {}, out(i.cut, 'Watch the Video', 'btn btn--orange')) : scriptOf(i),
    h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: (e) => guard(answer(true, ''), e.target) }, `Approve ${video ? 'Video' : 'Script'}`), h('button', { class: 'btn btn--ghost', type: 'button', onclick: change }, 'Ask for a Change')));
};
/* one posted work with every place it lives in */
const postCard = (i) => h('article', { class: 'card post' }, h('div', { class: 'title title--small' }, h('div', {}, h('h3', {}, i.title), h('small', {}, `${i.kind}, ${day(i.post_date, true)}`)), i.views != null && h('p', { class: 'post__views' }, h('strong', {}, num(i.views)), ' views')), placesOf(i), h('p', {}, h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: (e) => guard(() => workGraphs(i, `${base}/days/${i.id}`), e.target) }, 'See Graphs')), (i.script || i.has_file) && h('details', { class: 'dayscript' }, h('summary', {}, 'Script'), scriptOf(i)));
const making = (i) => h('details', { class: 'work' }, h('summary', {}, h('span', { class: 'work__name' }, h('strong', {}, i.title), h('small', {}, i.kind)), stage(i)), h('div', { class: 'work__body' }, h('dl', { class: 'dates' }, [['Shoot', i.shoot_date], ['Goes live', i.post_date]].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v ? day(v, true) : 'Not set yet')))), i.cut && h('p', {}, out(i.cut, 'Watch the Video', 'btn btn--orange')), scriptOf(i) || h('p', { class: 'dim' }, 'The script will appear here when it is ready.')));

/* The client's dashboard. They look, and answer when a script or a video is sent to them. */
let data;
const draw = () => {
  const { client: c, items, campaigns, today: t, lead } = data, m = t.slice(0, 7), logo = `${base}/logo`;
  document.title = `${c.business} | Town Sparrow`;
  const live = items.filter((i) => i.stage === 5), asks = items.filter((i) => i.step === 2 || i.step === 5), near = (i) => i.post_date || '9999', going = items.filter((i) => i.stage < 5).sort((a, b) => near(a).localeCompare(near(b))), running = campaigns.filter((x) => campaignState(x, t) === 'Running'), soon = comingUp(items, t, 30);
  const links = [['Instagram', c.instagram], ['Facebook', c.facebook], ['YouTube', c.youtube], ['Website', c.website], ...c.links.map((l) => [l.name, l.url])].filter(([, u]) => u);
  const none = (tool, text) => h('section', { class: 'empty' }, bird(tool), h('h2', {}, text));
  const months = [...new Set(live.map((i) => i.post_date.slice(0, 7)))].sort().reverse();
  const views = {
    '': () => [h('section', { class: 'hello hello--slim' }, h('div', {}, logoOf(c, logo), h('h1', {}, c.business), links.length > 0 && h('p', { class: 'row' }, links.map(([k, u]) => out(u, k)))), bird('camera')),
      asks.length > 0 && h('section', { class: 'asks' }, h('h2', {}, asks.length === 1 ? 'One thing needs your answer' : `${asks.length} things need your answer`), asks.slice(0, 2).map(ask), asks.length > 2 && h('a', { class: 'link', href: '#/approve' }, 'See all of them')),
      board(data, (i) => `${base}/days/${i.id}`),
      h('div', { class: 'desk desk--even' }, h('section', { class: 'card' }, h('h2', {}, `${monthName(m)} plan`), progress(c, items, m)), h('section', { class: 'card' }, h('h2', {}, 'Coming up'), soon.length ? h('ul', { class: 'soon' }, soon.slice(0, 5).map(([d, what, i]) => h('li', {}, h('time', { datetime: d }, d === t ? 'Today' : day(d)), h('span', {}, h('strong', {}, i.title), h('small', {}, what))))) : h('p', { class: 'dim' }, 'Nothing yet.'))),
      running.length > 0 && h('section', {}, h('h2', {}, 'Ads running now'), h('div', { class: 'camps' }, running.map((x) => campaignCard(x, t))))],
    approve: () => [h('h1', {}, 'For you to approve'), asks.length ? h('div', { class: 'asks' }, asks.map(ask)) : none('pencil', 'Nothing needs your answer right now.')],
    posts: () => [h('h1', {}, 'Posts'), ...(live.length ? [...months.map((x) => h('section', {}, h('h2', {}, monthName(x)), h('div', { class: 'posts' }, live.filter((i) => i.post_date.startsWith(x)).map(postCard))))] : [none('camera', 'Your first post will be here.')])],
    calendar: () => [h('h1', {}, 'Calendar'), calendar(items, t, { more: (i) => (i.script || i.has_file) && h('details', { class: 'dayscript' }, h('summary', {}, 'Script'), scriptOf(i)) })],
    talk: () => { const words = h('textarea', { name: 'text', rows: 3, required: true, maxLength: 4000, dir: 'auto' }), form = h('form', { onsubmit: (e) => { e.preventDefault(); guard(async () => { await api('POST', `${base}/talk`, { text: words.value }); say('Sent.'); await load(); }, $('.btn', form)); } }, field('Your message', words), h('div', { class: 'row end' }, h('button', { class: 'btn' }, 'Send')));
      return [h('h1', {}, 'Messages'), h('section', { class: 'card' }, data.talk.length ? h('ul', { class: 'talk' }, data.talk.map((x) => h('li', { class: x.side === 'client' ? 'is-ours' : 'is-theirs' }, h('small', {}, `${x.side === 'client' ? x.who : `${x.who}, Town Sparrow`.replace('Town Sparrow, Town Sparrow', 'Town Sparrow')}, ${ago(x.at)}`), h('p', { class: 'words', dir: 'auto' }, x.text)))) : h('p', { class: 'dim' }, lead ? `Ask ${lead} anything, or tell us what you need.` : 'Ask us anything, or tell us what you need.'), form)]; },
    works: () => [h('h1', {}, 'In the making'), going.length ? h('div', {}, going.map(making)) : none('pencil', 'Your next work is being planned.')],
    files: () => [h('h1', {}, 'Files'), data.docs.length ? h('section', { class: 'card' }, h('ul', { class: 'people' }, data.docs.map((f) => h('li', {}, h('span', {}, h('strong', {}, f.name), h('small', {}, `Added ${day(f.at.slice(0, 10), true)}`)), h('a', { class: 'btn btn--ghost btn--small', href: `${base}/doc/${f.id}` }, 'Download'))))) : none('letter', 'Scripts and documents for you will be here.')],
    campaigns: () => [h('h1', {}, 'Ad campaigns'), campaigns.length ? h('div', { class: 'camps' }, campaigns.map((x) => campaignCard(x, t))) : none('megaphone', 'No campaigns yet.')],
    report: () => [h('h1', {}, 'Report'), reportBox(data, logo)],
  };
  const k = window.location.hash.replace(/^#\/?/, ''), now = Object.hasOwn(views, k) ? k : '';
  shell([['', 'Overview'], ['approve', 'To approve', asks.length], ['posts', 'Posts'], ['calendar', 'Calendar'], ['works', 'In the making'], ['talk', 'Messages'], ['files', 'Files', data.docs.length], ['campaigns', 'Ad campaigns', running.length], ['report', 'Report']], now, views[now]().filter(Boolean));
};
const load = async () => { data = await api('GET', base); draw(); };
window.addEventListener('hashchange', () => { if (data) { document.querySelectorAll('dialog').forEach((d) => d.remove()); draw(); window.scrollTo(0, 0); } });
load().catch((e) => app.replaceChildren(brand('/', null), h('main', { class: 'page' }, h('section', { class: 'empty' }, bird(''), h('h1', {}, e.status === 404 ? 'This link is closed.' : 'We could not open your page.'), h('p', {}, e.message)))));

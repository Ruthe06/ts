import { h, $, api, say, modal, field, input } from '/panel/shared.js';
import { SITE, CATEGORIES } from '/panel/site-fields.js';
/* Website: only the admin sees this. Every save goes live at once. */
const send = (f, one) => api('POST', `/api/site-image${one ? '?one=1' : ''}`, f, { 'content-type': 'application/octet-stream', 'x-file-name': encodeURIComponent(f.name) });
const fileBox = (label, fn) => { const box = h('input', { type: 'file', class: 'sr', accept: '.png,.jpg,.jpeg,.webp', onchange: async () => { const f = box.files[0]; box.value = ''; if (!f) return; words.textContent = 'Uploading…'; box.disabled = true; try { await fn(f); } catch (e) { say(e.message, true); } words.textContent = label; box.disabled = false; } }), words = h('span', {}, label); return h('label', { class: 'btn btn--ghost btn--small pickfile' }, box, words); };
const touch = (el) => el.dispatchEvent(new Event('input', { bubbles: true }));

/* all pictures of the website, or a new one */
const choose = (data, done) => {
  const grid = h('div', { class: 'pics' }), draw = () => grid.replaceChildren(...data.images.map((i) => h('button', { type: 'button', 'aria-label': i.name, onclick: () => { d.close(); done(i); } }, h('img', { src: i.src, alt: '', loading: 'lazy' }))));
  draw();
  const d = modal('Choose a picture', h('div', { class: 'stack' }, h('div', { class: 'row' }, fileBox('Upload a New Picture', async (f) => { const i = await send(f); data.images.unshift(i); d.close(); done(i); })), grid));
};
const srcOf = (data, name) => data.images.find((i) => i.name === name)?.src;

/* each kind of field: [what is shown, how to read it] */
const kinds = {
  long: (f, v) => { const t = h('textarea', { name: f.key, rows: 3, dir: 'auto', value: v || '', required: Boolean(f.must), maxLength: f.max || 1500 }); return [field(f.label, t, f.hint), () => t.value]; },
  lines: (f, v) => { const t = h('textarea', { name: f.key, rows: 4, dir: 'auto', value: (v || []).join('\n') }); return [field(f.label, t, f.hint), () => t.value.split('\n').map((s) => s.trim()).filter(Boolean)]; },
  yes: (f, v) => { const t = h('input', { type: 'checkbox', name: f.key, checked: Boolean(v) }); return [h('label', { class: 'tick' }, t, f.label), () => t.checked]; },
  pick: (f, v, data) => { const o = f.options === 'pages' ? data.pages : f.options.map((k) => [k, k[0].toUpperCase() + k.slice(1)]), t = h('select', { name: f.key }, o.map(([k, l]) => h('option', { value: k, selected: k === v }, l))); return [field(f.label, t, f.hint), () => t.value]; },
  ticks: (f, v, data) => { const box = h('fieldset', { class: 'plain' }, h('legend', {}, f.label.replace(' *', '')), h('div', { class: 'ticks' }, (f.options === 'categories' ? CATEGORIES : data.services).map(([k, l]) => h('label', { class: 'tick' }, h('input', { type: 'checkbox', value: k, checked: (v || []).includes(k) }), l)))); return [box, () => [...box.querySelectorAll('input:checked')].map((i) => i.value)]; },
  picture: (f, v, data) => { let now = v || ''; const img = h('img', { class: 'shot', src: srcOf(data, now) || '', alt: '', hidden: !now }), box = h('div', { class: 'field' }, h('strong', {}, f.label), h('div', { class: 'row' }, img, h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => choose(data, (i) => { now = i.name; img.src = i.src; img.hidden = false; touch(box); }) }, 'Choose Picture'))); return [box, () => now]; },
  upload: (f, v) => { let now = v || ''; const img = h('img', { class: 'shot shot--whole', src: now ? `/${now}` : '', alt: '', hidden: !now }), off = h('button', { class: 'link link--red', type: 'button', hidden: !now, onclick: () => { now = ''; img.hidden = off.hidden = true; touch(box); } }, 'Remove'), box = h('div', { class: 'field' }, h('strong', {}, f.label), h('div', { class: 'row' }, img, fileBox('Upload', async (x) => { now = (await send(x, true)).path; img.src = `/${now}`; img.hidden = off.hidden = false; touch(box); }), off), f.hint && h('small', {}, f.hint)); return [box, () => now]; },
  pictures: (f, v, data) => {
    const list = h('div', { class: 'stack' }), row = ([name, alt]) => { const t = h('input', { value: alt, placeholder: 'What does it show?', 'aria-label': 'What does the picture show?', maxLength: 200 }), r = h('div', { class: 'pairrow pairrow--pic' }, h('img', { class: 'shot', src: srcOf(data, name) || '', alt: '' }), t, h('button', { class: 'link link--red', type: 'button', onclick: () => { touch(list); r.remove(); } }, 'Remove')); r.read = () => [name, t.value]; return r; };
    list.append(...(v || []).map(row));
    return [h('div', { class: 'field' }, h('strong', {}, f.label), list, h('div', {}, h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => choose(data, (i) => { list.append(row([i.name, ''])); touch(list); }) }, 'Add Picture'))), () => [...list.children].map((r) => r.read())];
  },
  pairs: (f, v) => {
    const list = h('div', { class: 'stack' }), row = ([a, b]) => { const x = h('input', { value: a, 'aria-label': f.a, placeholder: f.a, maxLength: 80 }), y = h('input', { value: b, 'aria-label': f.b, placeholder: f.b, maxLength: 300 }), r = h('div', { class: 'pairrow' }, x, y, h('button', { class: 'link link--red', type: 'button', onclick: () => { touch(list); r.remove(); } }, 'Remove')); r.read = () => [x.value, y.value]; return r; };
    list.append(...(v || []).map(row));
    return [h('div', { class: 'field' }, h('strong', {}, f.label), list, h('div', {}, h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => list.append(row(['', ''])) }, 'Add One'))), () => [...list.children].map((r) => r.read())];
  },
};
const line = (f, v) => { const t = input(f.key, v, { required: Boolean(f.must), maxLength: f.max || 600, type: f.kind === 'mail' ? 'email' : 'text', ...(f.kind === 'url' ? { inputMode: 'url' } : {}) }); return [field(f.label, t, f.hint), () => t.value]; };
const build = (def, value, data) => { const got = def.fields.map((f) => { const [a, b] = f.key.split('.'); return [f.key, ...(kinds[f.kind] || line)({ ...f, label: f.must ? `${f.label} *` : f.label }, b ? value[a]?.[b] : value[a], data)]; }); return [got.map(([, el]) => el), () => Object.fromEntries(got.map(([k, , read]) => [k, read()]))]; };

export const websitePage = async (part, { guard, sure, route }) => {
  const now = Object.hasOwn(SITE, part || '') ? part : 'projects', def = SITE[now], data = await api('GET', `/api/site/${now}`), url = `/api/site/${now}`;
  const live = async (method, b, words) => { say('Publishing…'); await api(method, url, { rev: data.rev, ...b }); say(data.later ? words.replace(/ It is live on the website\.$/, '').replace(/$/, ' The website shows it in about a minute.') : words); route(); };
  const edit = (value = {}, i = null) => {
    const [boxes, read] = build(def, value, data), form = h('form', { onsubmit: (e) => { e.preventDefault(); guard(async () => { await live('PUT', { i, value: read() }, 'Saved. It is live on the website.'); d.close(); }, form.querySelector('.end .btn')); } }, boxes, h('div', { class: 'row end stick' }, h('button', { class: 'btn' }, i == null ? `Add ${def.one[0].toUpperCase()}${def.one.slice(1)}` : 'Save and Publish')));
    const d = modal(i == null ? `New ${def.one}` : value[def.title], form, 'modal--wide');
  };
  const pic = (v) => { const p = def.pic && v[def.pic]; return def.pic && (p ? h('img', { class: `shot${now === 'clients' || now === 'team' ? ' shot--whole' : ''}`, src: srcOf(data, p) || `/${p}`, alt: '' }) : h('span', { class: 'shot shot--none' })); };
  const list = () => h('ol', { class: 'card rowlist' }, data.value.map((v, i) => h('li', {}, pic(v), h('div', {}, h('strong', {}, v[def.title]), h('small', {}, now === 'projects' ? `${v.type}, ${v.client}` : now === 'hero' ? v.text : v[def.sub] || (now === 'packages' ? 'Price on request' : ''))),
    h('div', { class: 'row' }, def.add && [['↑', i - 1, 'up'], ['↓', i + 1, 'down']].map(([s, to, w]) => h('button', { class: 'step', type: 'button', 'aria-label': `Move ${v[def.title]} ${w}`, disabled: !data.value[to], onclick: (e) => guard(() => live('PUT', { i, to }, 'Moved.'), e.target) }, s)), h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => edit(v, i) }, 'Edit'), def.add && h('button', { class: 'link link--red', type: 'button', onclick: () => sure(`Delete ${v[def.title]}?`, now === 'projects' ? 'The project and its page leave the website. You can bring it back with Undo.' : 'It leaves the website. You can bring it back with Undo.', 'Delete', () => live('DELETE', { i }, 'Deleted from the website.')) }, 'Delete')))));
  const single = () => { const [boxes, read] = build(def, data.value, data), form = h('form', { class: 'card', onsubmit: (e) => { e.preventDefault(); guard(() => live('PUT', { value: read() }, 'Saved. It is live on the website.'), form.querySelector('.end .btn')); } }, boxes, h('div', { class: 'row end' }, h('button', { class: 'btn' }, 'Save and Publish'))); return form; };
  return [h('div', { class: 'title' }, h('h1', {}, 'Website'), h('div', { class: 'row' }, data.undo && h('button', { class: 'link', type: 'button', onclick: () => sure('Undo the last change?', `${data.undo}. The website goes back to how it was before this.`, 'Undo', async () => { say('Publishing…'); await api('POST', '/api/site-undo', {}); say('Undone.'); route(); }) }, 'Undo last change'), h('a', { class: 'btn btn--ghost', href: '/', target: '_blank', rel: 'noopener' }, 'View Website'))),
    h('nav', { class: 'tabs', 'aria-label': 'Parts of the website' }, Object.entries(SITE).map(([k, s]) => h('a', { href: `#/website/${k}`, 'aria-current': k === now ? 'page' : null }, s.name))),
    (def.note || def.add) && h('div', { class: 'title' }, h('p', { class: 'dim' }, def.note), def.add && h('button', { class: 'btn', type: 'button', disabled: data.value.length >= (def.max || 200), onclick: () => edit() }, `Add ${def.one[0].toUpperCase()}${def.one.slice(1)}`)),
    def.single ? single() : list()];
};

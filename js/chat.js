/* The sparrow answers questions in a small window in the corner.
   Everything runs in the visitor's browser: answers come from content/chat.json, nothing is sent anywhere.
   A question it cannot answer is carried to the enquiry form. */
(() => {
  const source = document.querySelector('[data-chat]');
  const { TownSparrow, Sparrow } = window;
  if (!source || !Sparrow) return;
  const data = JSON.parse(source.textContent), root = document.body.dataset.root || '';
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = { get: (k) => { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } } };
  const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text) el.textContent = text; return el; };
  const face = `<svg viewBox="-13 -109 74 60" ${Sparrow.attrs} aria-hidden="true">${Sparrow.perched('')}</svg>`;

  const chat = make('div', 'chat');
  chat.innerHTML = `<section class="chat__panel" id="chat-panel" role="dialog" aria-labelledby="chat-title" hidden>
  <header class="chat__head"><i class="chat__face">${face}</i><div><h2 id="chat-title">Ask the Sparrow</h2><p>Quick answers, right away</p></div><button type="button" class="chat__close"><span class="sr-only">Close chat</span></button></header>
  <div class="chat__log" role="log" aria-live="polite" tabindex="0" aria-label="Conversation"></div>
  <div class="chat__chips"></div>
  <form class="chat__form"><label class="sr-only" for="chat-text">Your question</label><input id="chat-text" type="text" maxlength="300" autocomplete="off" placeholder="Type your question"><button type="submit"><span class="sr-only">Send</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg></button></form>
</section>
<button type="button" class="chat__open" aria-expanded="false" aria-controls="chat-panel"><i class="chat__face">${face}</i><span class="chat__word">Ask me</span><span class="sr-only"> a question: open chat</span></button>`;
  document.body.append(chat);
  const $ = (s) => chat.querySelector(s);
  const panel = $('.chat__panel'), opener = $('.chat__open'), log = $('.chat__log'), chips = $('.chat__chips'), form = $('.chat__form'), input = $('#chat-text');

  /* ---- Finding an answer: the words that match best win ---- */
  const tidy = (s) => ` ${s.toLowerCase().replace(/[’']/g, "'").replace(/[^\p{L}\p{M}\p{N}' -]+/gu, ' ').replace(/\s+/g, ' ').trim()} `;
  const score = (text, keys) => keys.reduce((sum, key) => (text.includes(` ${tidy(key).trim()} `) ? sum + 1 + key.split(' ').length + key.length / 20 : sum), 0);
  const small = new Set(['greeting', 'thanks', 'bye']);
  const answer = (question) => {
    const text = tidy(question);
    let best = null, most = 0;
    data.answers.forEach((a) => { const s = score(text, a.keys) * (small.has(a.id) ? 0.4 : 1); if (s > most) { most = s; best = a; } });
    return best || { text: data.unknown, links: [['Yes, carry it to the team', 'contact.html#enquiry']], next: data.start.slice(0, 2), carry: true };
  };

  /* ---- The conversation ---- */
  let history = store.get('tsChat') || [], waiting = 0, asked = 0;
  const line = ({ who, text, links = [], carry }, fresh) => {
    const row = make('div', `chat__row chat__row--${who}`), bubble = make('div', 'chat__bubble');
    if (who === 'bird') { const pic = make('i', 'chat__face'); pic.innerHTML = face; row.append(pic, make('span', 'sr-only', 'Sparrow: ')); } else row.append(make('span', 'sr-only', 'You: '));
    bubble.append(make('p', '', text));
    links.forEach(([label, href]) => {
      const a = make('a', '', label), out = /^(https?|tel|mailto):/.test(href);
      a.href = out ? href : root + href;
      if (/^http/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
      if (href.includes('#enquiry')) a.addEventListener('click', () => { store.set('tsDraft', { service: carry?.service || '', message: carry?.message || '' }); if (window.location.pathname.endsWith('contact.html')) { document.dispatchEvent(new CustomEvent('draft')); if (window.innerWidth < 768) toggle(false); } });
      bubble.append(a);
    });
    row.append(bubble);
    if (fresh) row.classList.add('is-new');
    log.append(row);
    log.scrollTop = log.scrollHeight;
  };
  const say = (entry) => { history.push(entry); history = history.slice(-30); store.set('tsChat', history); line(entry, true); };
  const offer = (list = data.start) => chips.replaceChildren(...list.map((text) => { const b = make('button', '', text); b.type = 'button'; b.addEventListener('click', () => ask(text)); return b; }));
  let topic = '';
  const ask = (text) => {
    const question = text.trim();
    if (!question) return;
    say({ who: 'you', text: question });
    chips.replaceChildren();
    const reply = answer(question), mine = ++asked;
    if (reply.service) topic = reply.service;
    chat.querySelector('.chat__typing')?.remove();
    const typing = make('div', 'chat__typing'); typing.innerHTML = '<i></i><i></i><i></i>'; typing.setAttribute('aria-hidden', 'true');
    log.append(typing);
    log.scrollTop = log.scrollHeight;
    clearTimeout(waiting);
    TownSparrow?.guide?.talk(4);
    waiting = setTimeout(() => {
      if (mine !== asked) return;
      typing.remove();
      const own = history.filter((h) => h.who === 'you' && !data.start.includes(h.text)).slice(-3).map((h) => h.text).join('\n');
      say({ who: 'bird', text: reply.text, links: reply.links, carry: { service: topic, message: reply.carry || reply.id === 'problem' ? question : own } });
      offer(reply.next);
      chat.classList.remove('is-talking'); void chat.offsetWidth; chat.classList.add('is-talking');
      TownSparrow?.guide?.talk(6);
    }, calm ? 150 : 650 + Math.min(600, reply.text.length * 4));
  };
  form.addEventListener('submit', (e) => { e.preventDefault(); ask(input.value); input.value = ''; });

  const toggle = (open) => {
    if (open === !panel.hidden) return;
    panel.hidden = !open;
    opener.setAttribute('aria-expanded', String(open));
    chat.classList.toggle('is-open', open);
    TownSparrow?.guide?.visit(open ? panel : null);
    if (!open) { opener.focus({ preventScroll: true }); return; }
    if (!log.children.length) { if (history.length) history.forEach((h) => line(h)); else say({ who: 'bird', text: data.hello }); offer(); }
    log.scrollTop = log.scrollHeight;
    if (window.matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true }); else $('.chat__close').focus({ preventScroll: true });
  };
  opener.addEventListener('click', () => toggle(true));
  $('.chat__close').addEventListener('click', () => toggle(false));
  chat.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggle(false); });
  document.addEventListener('menu', ({ detail }) => { chat.hidden = detail; if (detail) toggle(false); });
})();

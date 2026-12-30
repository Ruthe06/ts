/* Service crew, portfolio filters and the enquiry form. */
(() => {
  /* Crew: the six services as tabs */
  document.querySelectorAll('[data-crew]').forEach((crew) => {
    const tabs = [...crew.querySelectorAll('[role="tab"]')], panels = [...crew.querySelectorAll('[role="tabpanel"]')];
    const select = (n, focus) => {
      tabs.forEach((tab, i) => { tab.setAttribute('aria-selected', String(i === n)); tab.tabIndex = i === n ? 0 : -1; });
      panels.forEach((panel, i) => panel.classList.toggle('is-active', i === n));
      const { idle } = panels[n].querySelector('.bird');
      if (idle) idle.sing(4);
      if (focus) tabs[n].focus();
      /* phones: keep the chosen name in view, without moving the page */
      const row = tabs[n].parentElement;
      row.scrollTo({ left: tabs[n].offsetLeft - row.offsetLeft - (row.clientWidth - tabs[n].offsetWidth) / 2, behavior: 'smooth' });
    };
    /* Swipe across the sparrow for the next service */
    let from = null;
    const stage = crew.querySelector('.crew__panels');
    stage.addEventListener('touchstart', (e) => { from = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
    stage.addEventListener('touchend', (e) => {
      if (!from) return;
      const dx = e.changedTouches[0].clientX - from.clientX, dy = e.changedTouches[0].clientY - from.clientY;
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.6) select((tabs.findIndex((t) => t.tabIndex === 0) + (dx < 0 ? 1 : -1) + tabs.length) % tabs.length);
      from = null;
    }, { passive: true });
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(i));
      tab.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && tab.tabIndex) select(i); });
      tab.addEventListener('keydown', (e) => {
        const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        select((to + tabs.length) % tabs.length, true);
      });
    });
    crew.classList.add('is-live');
    select(0);
  });

  /* Portfolio filters */
  document.querySelectorAll('[data-filters]').forEach((group) => {
    const list = group.parentElement.querySelector('[data-projects]');
    const status = group.parentElement.querySelector('[data-filter-status]');
    const buttons = [...group.querySelectorAll('[data-filter]')];
    group.addEventListener('click', (e) => {
      const button = e.target.closest('[data-filter]');
      if (!button) return;
      const wanted = button.dataset.filter;
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      group.scrollTo({ left: button.offsetLeft - group.offsetLeft - (group.clientWidth - button.offsetWidth) / 2, behavior: 'smooth' });
      list.scrollTo({ left: 0 });
      list.classList.toggle('is-filtered', wanted !== 'all');
      const shown = [...list.children].filter((item) => {
        item.hidden = wanted !== 'all' && !item.dataset.categories.split(' ').includes(wanted);
        return !item.hidden;
      });
      status.textContent = `${shown.length} ${shown.length === 1 ? 'project' : 'projects'} shown`;
      document.dispatchEvent(new CustomEvent('filtered', { detail: shown }));
    });
  });

  /* Build your own package: at least one service */
  document.querySelector('[data-build]')?.addEventListener('submit', (e) => {
    const none = !e.target.querySelector(':checked');
    e.target.querySelector('[data-build-error]').textContent = none ? 'Tick at least one service.' : '';
    if (none) { e.preventDefault(); e.target.querySelector('input').focus(); }
  });

  /* Enquiry form */
  const form = document.querySelector('[data-form]');
  if (!form) return;
  const fields = [...form.querySelectorAll('[data-field]')].map((wrap) => ({ wrap, input: wrap.querySelector('input, select, textarea'), error: wrap.querySelector('.field__error') }));
  const status = form.querySelector('[data-status]');
  const submit = form.querySelector('[data-submit]');
  const label = form.querySelector('[data-submit-label]');
  /* What was asked in the chat arrives here, ready to send */
  const fill = () => {
    try {
      const draft = JSON.parse(sessionStorage.getItem('tsDraft') || 'null');
      if (!draft) return;
      sessionStorage.removeItem('tsDraft');
      const message = form.querySelector('#message');
      if (draft.service && !service.value) service.value = draft.service;
      if (draft.message && !message.value) message.value = draft.message;
    } catch { /* private mode */ }
  };
  /* The package chosen on another page: contact.html?package=flight, or ?with=branding&with=web-development */
  const service = form.querySelector('#service'), chosen = form.querySelector('[data-chosen]'), asked = new URLSearchParams(window.location.search);
  let own = '';
  const show = () => {
    const o = service.selectedOptions[0], pack = o?.dataset.package;
    chosen.hidden = !pack || (pack === 'own' && !own);
    if (chosen.hidden) return;
    chosen.querySelector('h2').textContent = pack === 'own' ? 'Your own package' : `You chose ${o.text.replace(' package', '')}`;
    chosen.querySelector('p').textContent = pack === 'own' ? `${own}.` : o.dataset.text;
  };
  const choose = () => {
    const message = form.querySelector('#message'), list = asked.getAll('with').map((s) => [...service.options].find((o) => o.dataset.service === s)?.text).filter(Boolean);
    const option = [...service.options].find((o) => o.dataset.package && o.dataset.package === (list.length ? 'own' : asked.get('package')));
    if (!option) return;
    own = list.join(', ');
    service.value = option.value;
    if (!message.value) message.value = list.length ? `I'd like a package with: ${own}.\n` : `I'd like the ${option.text} for my business.\n`;
  };
  choose();
  service.addEventListener('change', show);
  fill();
  show();
  document.addEventListener('draft', fill);
  const opened = Date.now();
  const names = { name: 'your full name', business: 'your business name', email: 'your email address', phone: 'your phone number', message: 'a short project description' };

  const problem = ({ id, value, required, type, minLength }) => {
    const v = value.trim();
    if (!v) return !required ? '' : id === 'service' ? 'Choose a package or service, or "Not sure yet".' : `Enter ${names[id]}.`;
    if (type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Enter an email address like name@example.com.';
    if (type === 'tel' && !(/^[+\d][\d\s().-]*$/.test(v) && v.replace(/\D/g, '').length >= 7)) return 'Enter a phone number with at least 7 digits.';
    if (minLength > 0 && v.length < minLength) return `Add a little more detail, at least ${minLength} characters.`;
    return '';
  };
  const check = (f) => {
    const text = problem(f.input);
    f.error.textContent = text;
    f.wrap.classList.toggle('is-invalid', Boolean(text));
    if (text) { f.input.setAttribute('aria-invalid', 'true'); f.input.setAttribute('aria-describedby', f.error.id); }
    else { f.input.removeAttribute('aria-invalid'); f.input.removeAttribute('aria-describedby'); }
    return !text;
  };
  fields.forEach((f) => {
    f.input.addEventListener('blur', () => { if (f.input.value.trim()) check(f); });
    f.input.addEventListener('input', () => { if (f.wrap.classList.contains('is-invalid')) check(f); });
  });
  const busy = (on) => { submit.setAttribute('aria-disabled', String(on)); label.textContent = on ? 'Sending...' : 'Send Enquiry'; };
  const done = () => { form.hidden = true; const panel = document.querySelector('[data-done]'); panel.hidden = false; panel.focus(); };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submit.getAttribute('aria-disabled') === 'true') return;
    status.textContent = '';
    const invalid = fields.filter((f) => !check(f));
    if (invalid.length) { invalid[0].input.focus(); return; }

    const data = new FormData(form);
    const isSpam = data.get('website') || Date.now() - opened < 3000;
    data.delete('website');
    if (isSpam) { status.textContent = 'That was very quick. Please wait a few seconds and send it again.'; return; }

    const endpoint = form.getAttribute('action');
    if (!endpoint) {
      const email = form.dataset.email;
      if (!email) { status.textContent = 'This form is not connected yet, so your message was not sent. Please try again later.'; return; }
      const body = [...data].map(([k, v]) => `${k}: ${v}`).join('\n');
      window.location.href = `mailto:${email}?subject=${encodeURIComponent(`Project enquiry from ${data.get('business')}`)}&body=${encodeURIComponent(body)}`;
      status.textContent = 'Your email app should open with the message ready. Press send there to finish.';
      return;
    }
    busy(true);
    try {
      const response = await fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw new Error(String(response.status));
      done();
    } catch {
      status.textContent = 'Your message could not be sent. Check your connection and try again. Everything you typed is still here.';
    } finally { busy(false); }
  });
})();

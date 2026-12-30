// Shared building blocks: content loading, page shell, header, footer and small components.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { bird, plume } from './art.mjs';

const root = path.resolve(import.meta.dirname, '..');
/* online, what the admin changed in the panel is kept outside the program folder (SITE_DATA) and wins over content/ */
const kept = (f) => process.env.SITE_DATA && fs.existsSync(path.join(process.env.SITE_DATA, 'content', f)) && path.join(process.env.SITE_DATA, 'content', f);
const json = (f, own = kept(f)) => JSON.parse(fs.readFileSync(own || path.join(root, 'content', f), 'utf8'));
export const site = json('site.json');
export const services = json('services.json');
export const projects = json('projects.json');
export const process_ = json('process.json');
export const heroItems = json('hero.json');
export const clients = json('clients.json');
export const testimonials = json('testimonials.json');
export const team = json('team.json');
export const packages = json('packages.json');
export const journey = json('journey.json');
export const images = { ...json('images.json', ''), ...(kept('images.json') ? json('images.json') : {}) };

export const categories = [
  ['all', 'All Projects'], ['branding', 'Branding'], ['graphic-design', 'Graphic Design'],
  ['websites', 'Websites'], ['digital-marketing', 'Digital Marketing'], ['content-video', 'Content & Video'],
];

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const each = (list, fn) => list.map(fn).join('\n');

/** Responsive AVIF/WebP picture. `r` is the relative path back to the site root. */
export function picture(r, name, alt, { sizes = '100vw', eager = false, position = '', cls = '' } = {}) {
  const im = images[name];
  if (!im) { console.warn(`Missing image: ${name}`); return ''; }
  const set = (ext) => im.widths.map((w) => `${r}assets/images/${name}-${w}.${ext} ${w}w`).join(', ');
  return `<picture${cls ? ` class="${cls}"` : ''}><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><source type="image/webp" srcset="${set('webp')}" sizes="${sizes}"><img src="${r}assets/images/${name}-${im.widths.at(-1)}.webp" width="${im.width}" height="${im.height}" alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}${position ? ` style="object-position:${position}"` : ''}></picture>`;
}

export const button = (href, label, cls = '') => `<a class="btn ${cls}" href="${href}">${label}</a>`;
export const textLink = (href, label, extra = '') => `<a class="link" href="${href}">${label}${extra ? `<span class="sr-only"> ${esc(extra)}</span>` : ''}</a>`;

const nav = [['index.html', 'Home'], ['about.html', 'About'], ['services.html', 'Services'], ['portfolio.html', 'Our Portfolio'], ['process.html', 'Process'], ['contact.html', 'Contact']];

const logo = (r, cls = '') => `<img class="${cls}" src="${r}assets/logo/town-sparrow-logo.webp" width="800" height="460" alt="Town Sparrow Branding Co.">`;

const header = (r, current) => `<a class="skip" href="#main">Skip to content</a>
<header class="header" data-header>
  <a class="header__logo" href="${r}index.html"${current === 'index.html' ? ' aria-current="page"' : ''}>${logo(r)}</a>
  <nav class="nav" id="site-nav" aria-label="Main">
    <ul class="nav__list">
${each(nav, ([href, label]) => `      <li><a href="${r}${href}"${current === href ? ' aria-current="page"' : ''}>${label}</a></li>`)}
    </ul>
    <a class="btn btn--small" href="${r}packages.html">See Packages</a>
  </nav>
  <div class="header__tools">
    <button class="menu-btn" type="button" aria-expanded="false" aria-controls="site-nav" data-menu><span class="menu-btn__label">Menu</span><span class="menu-btn__bars" aria-hidden="true"></span></button>
  </div>
</header>`;

export const contactLinks = () => {
  const digits = site.whatsapp.replace(/\D/g, '');
  return [
    site.email && ['Email', `mailto:${site.email}`, site.email],
    site.phone && ['Phone', `tel:${site.phone.replace(/[^\d+]/g, '')}`, site.phone],
    digits && ['WhatsApp', `https://wa.me/${digits}`, 'Message us on WhatsApp'],
  ].filter(Boolean);
};

/** Phone, email and address with a stand-in for whatever is still missing in content/site.json. */
export const reachUs = () => {
  const links = contactLinks();
  const list = links.map(([label, href, text]) => [label, `<a href="${esc(href)}">${esc(text)}</a>`]);
  if (!site.phone) list.unshift(['Phone', '<span class="missing">Phone number</span>']);
  if (!site.email) list.push(['Email', '<span class="missing">Email address</span>']);
  list.push(['Location', site.address ? `<a href="${mapLink()}" target="_blank" rel="noopener">${esc(site.address)}<span class="sr-only"> (opens Google Maps)</span></a>` : '<span class="missing">Office address</span>']);
  return list;
};
export const mapLink = () => `https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(site.address)}`;

const glyphs = {
  Instagram: '<rect x="4" y="4" width="16" height="16" rx="4.500"/><circle cx="12" cy="12" r="3.700"/><path d="M16.700 7.300h.01"/>',
  Facebook: '<path d="M10 21v-8H7.500V9.700H10V7.500C10 5 11.500 3.500 14 3.500h2.200v3.200h-1.500c-1 0-1.300.5-1.300 1.400v1.600h2.800l-.5 3.300h-2.300v8z" fill="currentColor" stroke="none"/>',
  LinkedIn: '<path d="M6.500 10v8M6.500 6.500h.01M11 18v-8M11 13.500c0-2 1.300-3.500 3.200-3.500S17.500 11.300 17.500 13.500V18"/>',
};
/* The three main networks always have their place; others appear once they have a link */
const socials = () => Object.entries(site.social).filter(([name, url]) => url || glyphs[name]).map(([name, url]) => {
  const icon = glyphs[name] ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[name]}</svg>` : '';
  return url ? `<li><a href="${esc(url)}" target="_blank" rel="noopener">${icon}${name}<span class="sr-only"> (opens in a new tab)</span></a></li>` : `<li><span class="missing">${icon}${name}</span></li>`;
}).join('');

/* Everything the chat sparrow knows: content/chat.json plus the services and contact details */
const chatData = () => {
  const c = json('chat.json');
  const names = services.map((s) => s.title).join(', ').replace(/, ([^,]*)$/, ' and $1');
  const answers = c.answers.map((a) => ({ ...a, text: a.text.replace('{services}', names) }));
  for (const s of services) answers.push({ id: s.slug, service: s.title, keys: [s.title, ...(c.services[s.slug] ?? [])], text: `That's ${s.title}. ${s.short} We can help with ${s.capabilities.map(([n]) => n).join(', ')}.`, links: [[`About ${s.title}`, `services/${s.slug}.html`], ['Start a project', 'contact.html#enquiry']], next: ['How much does it cost?', 'How do you work?'] });
  const links = contactLinks().map(([label, href]) => [{ Email: 'Write an email', Phone: 'Call us', WhatsApp: 'Open WhatsApp' }[label], href]);
  answers.push({ id: 'contact', keys: ['contact', 'phone', 'call', 'number', 'email', 'mail', 'whatsapp', 'reach', 'talk to', 'speak', 'enquiry', 'human', 'person', 'தொடர்பு'], text: links.length ? 'You can reach the team directly, or send the enquiry form.' : 'The easiest way is the enquiry form. Write a few lines and the team gets back to you.', links: [...links, ['Open the enquiry form', 'contact.html#enquiry']] });
  answers.push({ id: 'location', keys: ['where', 'location', 'address', 'office', 'visit', 'map', 'city', 'located', 'முகவரி'], text: site.address ? `Our nest is here: ${site.address}.` : 'You will find our nest on the contact page.', links: [['See the map', 'contact.html#find-us']] });
  return { hello: c.hello, start: c.start, unknown: c.unknown, answers };
};
const chatJson = JSON.stringify(chatData()).replace(/</g, '\\u003c');

const footer = (r) => {
  return `<footer class="footer" data-hint="That's the whole tour.|Thank you for flying with me!">
  <p class="wrap footer__line display--xl"><span>Small Beginnings.</span> Extraordinary Wings.</p>
  <div class="wrap footer__grid">
    <div class="footer__brand">
      <a class="footer__logo" href="${r}index.html">${logo(r)}</a>
      <p>${site.statement}</p>
    </div>
    <nav aria-label="Quick links"><h2>Quick links</h2><ul>
${each([...nav.slice(0, 4), ['packages.html', 'Packages'], ...nav.slice(4)], ([href, label]) => `      <li><a href="${r}${href}">${label}</a></li>`)}
    </ul></nav>
    <nav aria-label="Services"><h2>Services</h2><ul>
${each(services, (s) => `      <li><a href="${r}services/${s.slug}.html">${s.title}</a></li>`)}
    </ul></nav>
    <div><h2>Contact</h2><ul>
${each(reachUs(), ([label, html]) => `      <li class="footer__reach"><span>${label}</span>${html}</li>`)}
      <li><a href="${r}contact.html#enquiry">Send an enquiry</a></li>
    </ul></div>
  </div>
  <ul class="wrap footer__social" aria-label="Follow us">${socials()}</ul>
  <div class="wrap footer__base">
    <p>&copy; ${new Date().getFullYear()} ${site.name} ${site.descriptor}</p>
    <ul><li><a href="${r}privacy-policy.html">Privacy Policy</a></li><li><a href="${r}terms.html">Terms and Conditions</a></li></ul>
  </div>
</footer>`;
};

/** Opening of every inner page. Each page has its own look in css/scenes.css (.dawn--about and so on) and its own `art`. */
export const dawn = ({ cls, title, lead = '', before = '', after = '', art = '', hint, flock = '', sun = false }) => `<section class="dawn dawn--${cls}" data-hint="${esc(hint)}"${flock}>
  <div class="dawn__stage">${sun ? '<div class="dawn__clip" aria-hidden="true"><div class="dawn__sun"></div></div>' : ''}
  <div class="wrap dawn__content">${before}<h1 class="display display--xl">${title}</h1>${lead ? `<p class="lead">${lead}</p>` : ''}${after}</div>
  ${art}</div>
</section>`;

/** Closing call to action, "The Sky". The flock lands on the headline. */
export const skyCta = (r, { title = 'Ready to Give Your Brand Wings?', text = "Let's build something meaningful, memorable and extraordinary together.", id = '', packs = true } = {}) => `<section class="sky"${id ? ` id="${id}"` : ''} data-flock="4" data-flock-small="2" data-size="40" data-flock-now data-hint="This is where we start together.|Tell us about your project!">
  <div class="sky__clip" aria-hidden="true"><div class="sky__sun"></div></div>
  <div class="wrap sky__content">
    <h2 class="display display--xl" data-perch>${title}</h2>
    <p class="lead">${text}</p>
    <div class="actions">${packs ? button(`${r}packages.html`, 'See Our Packages') : ''}${button(`${r}contact.html#enquiry`, "Let's Talk About Your Project", packs ? 'btn--ghost' : '')}</div>
  </div>
</section>`;

export const projectCard = (r, p, sizes = '(min-width:768px) 55vw, 100vw') => `<li class="project" data-categories="${p.categories.join(' ')}">
  <a href="${r}projects/${p.slug}.html" class="project__link">${bird('', 'project__bird')}
    <div class="project__media">${picture(r, p.cover, p.alt, { sizes })}</div>
    <div class="project__text">
      <h3>${p.title}</h3>
      <p class="project__meta">${p.type}. ${p.industry}. ${p.services.join(', ')}.</p>
      <p>${p.short}</p>
      <span class="link">View Case Study</span>
    </div>
  </a>
</li>`;

export const gallery = (r, { filters = true, list = projects } = {}) => `${filters ? `<div class="filters" role="group" aria-label="Filter projects" data-filters>
${each(categories, ([id, label]) => `  <button type="button" data-filter="${id}" aria-pressed="${id === 'all'}">${esc(label)}</button>`)}
</div>
<p class="sr-only" role="status" data-filter-status></p>` : ''}
<ul class="projects" data-projects>
${each(list, (p) => projectCard(r, p))}
</ul>`;

export const breadcrumb = (items) => `<nav class="crumbs" aria-label="Breadcrumb"><ol>${items.map(([label, href]) => `<li>${href ? `<a href="${href}">${label}</a>` : `<span aria-current="page">${label}</span>`}</li>`).join('')}</ol></nav>`;

const abs = (p) => `${site.siteUrl.replace(/\/$/, '')}/${p === 'index.html' ? '' : p}`;

/* Changes whenever a stylesheet or script changes, so browsers never show an old cached look */
const version = createHash('sha1').update(['css', 'js'].flatMap((d) => fs.readdirSync(path.join(import.meta.dirname, '..', d)).filter((f) => /\.(css|js)$/.test(f)).map((f) => fs.readFileSync(path.join(import.meta.dirname, '..', d, f)))).join('')).digest('hex').slice(0, 8);

/** Full HTML document. `file` is the output path, `current` marks the active nav item. */
export function page({ file, title, description, body, current = '', bodyClass = '', schema = [], noindex = false, preload = false, absolute = false }) {
  const r = absolute ? '/' : '../'.repeat(file.split('/').length - 1);
  const live = Boolean(site.siteUrl);
  const org = { '@type': 'Organization', name: site.name, description: site.description, slogan: site.tagline, ...(live && { url: abs('index.html'), logo: abs('assets/logo/town-sparrow-logo.png') }), ...(site.email && { email: site.email }), ...(site.phone && { telephone: site.phone }), ...(site.address && { address: site.address }), ...(Object.values(site.social).some(Boolean) && { sameAs: Object.values(site.social).filter(Boolean) }) };
  const graph = { '@context': 'https://schema.org', '@graph': [org, ...schema.map((s) => ({ ...s, ...(live && { url: abs(file) }) }))] };
  const fullTitle = file === 'index.html' ? title : `${title} | ${site.name}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex">' : ''}
${live && !noindex ? `<link rel="canonical" href="${abs(file)}">\n<meta property="og:url" content="${abs(file)}">` : ''}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${site.name}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${live ? abs('assets/images/og-town-sparrow.jpg') : `${r}assets/images/og-town-sparrow.jpg`}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#F7F5F0">
<link rel="icon" href="${r}assets/icons/favicon-48.png" sizes="48x48" type="image/png">
<link rel="apple-touch-icon" href="${r}assets/icons/apple-touch-icon.png">
<link rel="preload" href="${r}assets/fonts/space-grotesk-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<script>document.documentElement.className='js'${preload ? ";try{if(!sessionStorage.tsSeen&&!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.className='js is-loading'}catch(e){}" : ''}</script>
<link rel="stylesheet" href="${r}css/style.css?v=${version}">
<link rel="stylesheet" href="${r}css/responsive.css?v=${version}">
<link rel="stylesheet" href="${r}css/scenes.css?v=${version}">
<link rel="stylesheet" href="${r}css/animations.css?v=${version}">
<script type="application/ld+json">${JSON.stringify(graph).replace(/</g, '\\u003c')}</script>
</head>
<body${bodyClass ? ` class="${bodyClass}"` : ''} data-root="${r}">
${preload ? `<div class="loader" aria-hidden="true" data-loader>
  ${plume('loader__feather')}
  ${bird('', 'loader__bird').replace(' data-bird=""', '')}
  <img class="loader__logo" src="${r}assets/logo/town-sparrow-logo.webp" width="800" height="460" alt="">
</div>` : ''}
${header(r, current)}
<main id="main">
${body(r)}
</main>
${footer(r)}
<script type="application/json" data-chat>${chatJson}</script>
${['vendor/gsap.min', 'navigation', 'sparrow', 'main', 'sound', 'flock', 'parade', 'deck', 'interactions', 'process', 'home', 'animations', 'guide', 'delight', 'chat'].map((s) => `<script defer src="${r}js/${s}.js?v=${version}"></script>`).join('\n')}
</body>
</html>
`.replace(/\n{2,}/g, '\n');
}

/** The packages, on the home page and on their own page. A price shows as soon as content/packages.json has one. */
export const packs = (r, parcel) => `<div class="packs">
${each(packages, (p, i) => `  <article class="pack pack--${p.slug}" id="package-${p.slug}"><div class="pack__art">${parcel(i)}</div>
    <div class="pack__body"><h3>${p.name}${p.suggested ? '<span class="pack__tag">Our suggestion</span>' : ''}</h3><p class="pack__for">${p.for}</p><p class="pack__text">${p.text}</p>
      <ul>${p.after ? `<li class="pack__all">Everything in ${p.after}, plus:</li>` : ''}${p.includes.map((t) => `<li>${t}</li>`).join('')}</ul>
      <p class="pack__price">${p.price ? esc(p.price) : 'Price on request'}</p>
      ${button(`${r}contact.html?package=${p.slug}#enquiry`, `Choose ${p.name}`, p.suggested ? 'btn--orange' : '')}</div>
  </article>`)}
</div>`;

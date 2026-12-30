// One function per page. Text that changes often lives in content/*.json; page copy lives here.
import { images, site, services, projects, process_ as steps, heroItems, clients, testimonials, team, packages, packs, journey, esc, each, picture, button, textLink, page, dawn, skyCta, gallery, breadcrumb, contactLinks, reachUs } from './lib.mjs';
import { bird, growth, plan, parcel, panel, plume, tool, street, crew, nestScene, town, poles } from './art.mjs';

const tones = ['beige', 'orange', 'ink', 'beige', 'orange', 'ink'];
const servicePanel = (s, cls = '') => `<div class="panel panel--bird panel--${tones[services.indexOf(s)]} ${cls}">${bird(crew[s.slug])}</div>`;
/* the moving wall of pictures on the portfolio page */
const wall = [['poster-flight', 'packaging', 'storyboard', 'card'], ['laptop', 'poster-wire', 'pouch', 'identity-board'], ['stationery', 'poster-crew', 'social-phone', 'poster-nest']];
/* pictures of newly added projects take the places one by one */
[...new Set(projects.map((p) => p.cover))].filter((n) => images[n] && !wall.flat().includes(n)).slice(-12).forEach((n, i) => { wall[i % 3][Math.floor(i / 3)] = n; });

const processScene = (tag) => `<section class="process" id="flight" data-process data-hint="This is how we work.|One scroll, one step.|Follow me across town!">
  <div class="process__pin">
    <div class="wrap process__head"><${tag} class="display display--m">From First Idea to Full Flight.</${tag}></div>
    <div class="process__world" data-poles='${JSON.stringify(poles)}' aria-hidden="true"><svg fill="none" stroke-linecap="round" stroke-linejoin="round"><g data-camera>${town()}</g></svg></div>
    <ol class="wrap process__steps">
${each(steps, (s, i) => `      <li class="process__step"><span class="process__num label">${i + 1} of ${steps.length}</span><h3 class="display">${s.title}</h3><p class="lead">${s.short}</p></li>`)}
    </ol>
    <div class="process__dots" role="group" aria-label="Go to stage">${steps.map((s, i) => `<button type="button" data-goto="${i}"><span class="sr-only">${s.title}</span></button>`).join('')}</div>
  </div>
</section>`;

const aboutPoints = [
  ['Company introduction', 'Town Sparrow is a branding company. We design identities, creative work, websites, campaigns, content and video for businesses that want to be recognised.'],
  ['Our story', 'We took our name from a bird most people walk past. The town sparrow is small, ordinary and everywhere, and it still flies. That felt like the right place to start.'],
  ['Why Town Sparrow?', 'Strategy, design and production sit together here. The people who shape the idea are close to the people who make it, so less gets lost along the way.'],
  ['Our vision', 'A world where the size of a business never limits the strength of its brand.'],
  ['Our mission', 'To transform ideas into meaningful brand experiences through creativity, strategy and innovation.'],
  ['Creative philosophy', 'Start with something true. Make it simple. Then give it enough character to be remembered.'],
];

/* ---------- Home ---------- */
export const home = () => page({
  file: 'index.html', current: 'index.html', preload: true, bodyClass: 'home',
  title: 'Town Sparrow Branding Co. | Small Beginnings. Extraordinary Wings.', description: site.description,
  schema: [{ '@type': 'WebSite', name: 'Town Sparrow Branding Co.' }],
  body: (r) => `
<section class="hero" data-hint="Hi, welcome!|I'm the town sparrow.|Come, see our work first." data-hero>
  <div class="hero__stage"><div class="hero__clip" aria-hidden="true"><div class="hero__sun"></div></div>
  <div class="wrap hero__content">
    <h1 class="hero__title"><span class="hero__small"><span class="line">Small Beginnings.</span></span> <span class="hero__big"><span class="line">Extraordinary Wings.</span></span></h1>
    <div class="hero__text">
      <p class="lead">We build meaningful brands, create powerful experiences and help businesses grow beyond boundaries.</p>
      <div class="actions">${button('#wings', 'See Our Work', 'btn--orange')}${button('#packages', 'See Packages', 'btn--ghost')}</div>
    </div>
  </div>
  <div class="parade" data-parade role="group" aria-label="Selected work">
    <ul>
${each(heroItems, (h) => `      <li class="carrier"><div class="carrier__bob"><div class="carrier__load"><a href="${h.link}" draggable="false"><span class="carrier__pic">${h.video ? `<video src="${h.video}" muted loop playsinline preload="none" aria-hidden="true"></video>` : ''}${picture(r, h.image, '', { sizes: '280px', position: h.position, eager: true })}</span><span class="carrier__name">${h.title}<span class="sr-only">: ${h.text}</span></span></a></div></div></li>`)}
    </ul>
  </div>
  </div>
</section>

<section class="clients" id="clients" aria-label="Our clients" data-hint="These are the brands we fly with.">
  <div class="marquee" data-marquee>
    <div class="marquee__view"><div class="marquee__track">
${each([0, 1], (copy) => `      <ul${copy ? ' aria-hidden="true"' : ''}>${[0, 1, 2].map((again) => clients.map((c) => `<li${again ? ' aria-hidden="true"' : ''}>${c.logo ? `<img src="${r}${c.logo}" alt="${copy || again ? '' : esc(c.name)}">` : `<i></i>${esc(c.name)}`}</li>`).join('')).join('')}</ul>`)}
    </div></div>
  </div>
</section>

<section class="work section" id="wings" data-hint="This is our work.|Our projects are waiting in these cards.">
  <div class="wrap">
    <div class="section-head">
      <div><span class="label">Our Work</span><h2 class="display" data-lines>Creativity That Takes Shape.</h2></div>
    </div>
    <div class="deck" data-deck data-hint="I'll open our projects for you.|Here is one of our works!">
      <div class="deck__say"><h3>Every card is one of our projects.</h3><p>The sparrow opens them for you, one by one. Or choose a card yourself.</p>
        <div class="actions"><button class="btn" type="button" data-deck-next hidden>Show the next one</button>${button('portfolio.html', 'See All Projects', 'btn--ghost')}</div></div>
      <div class="deck__stage">
        <ul class="deck__cards">
${each(projects, (p, i) => `          <li class="deck__card"><div class="deck__turn"><div class="deck__face">${picture(r, p.cover, p.alt, { sizes: '440px' })}<span class="deck__tag">Now showing ${i + 1} of ${projects.length}</span><div class="deck__text">${p.logo ? `<img class="deck__logo" src="${p.logo}" alt="${esc(p.client)}">` : ''}<h3>${p.title}</h3><p>${p.type}. ${p.short}</p>${textLink(`projects/${p.slug}.html`, 'View Case Study', p.title)}</div></div><button class="deck__back" type="button" hidden>${p.logo ? `<img class="deck__mark" src="${p.logo}" alt="">` : picture(r, p.cover, '', { sizes: '180px' })}<span class="deck__name"><span class="sr-only">Show </span>${p.title}</span></button></div></li>`)}
        </ul>
      </div>
      <p class="sr-only" role="status" data-deck-status></p>
    </div>
  </div>
</section>

<section class="crew section" id="feathers" data-crew data-hint="This is who we are.|Six skills, one flock.">
  <div class="wrap">
    <div class="section-head">
      <div><span class="label">Who We Are</span><h2 class="display" data-lines>We Are the Sparrows.</h2></div>
      <div><p class="lead">A branding company named after the bird that lives in every town. Six skills, one flock.</p><p style="margin-top:14px">${textLink('about.html', 'Read our story')}</p></div>
    </div>
    <div class="crew__grid">
      <div class="crew__tabs" role="tablist" aria-label="Services">
${each(services, (s, i) => `        <button type="button" role="tab" id="tab-${s.slug}" aria-controls="panel-${s.slug}" aria-selected="${i === 0}">${s.title}</button>`)}
      </div>
      <div class="crew__panels">
${each(services, (s, i) => `        <div class="crew__panel panel--${tones[i]}${i === 0 ? ' is-active' : ''}" role="tabpanel" id="panel-${s.slug}" aria-labelledby="tab-${s.slug}">${bird(crew[s.slug])}
          <div class="crew__info"><h3>${s.title}</h3><p>${s.short}</p><ul class="crew__list">${s.capabilities.map(([n]) => `<li>${n}</li>`).join('')}</ul>${textLink(`services/${s.slug}.html`, 'Explore', s.title)}</div>
        </div>`)}
      </div>
    </div>
  </div>
</section>

<section class="quotes" id="testimonials" data-quotes data-hint="This is what our clients say.">
  <div class="quotes__pin"><div class="wrap">
    <h2 class="label">What Our Clients Say</h2>
    <div class="quotes__stage">
${each(testimonials, (t) => `      <figure class="quote"><blockquote><p>${esc(t.quote)}</p></blockquote><figcaption>${esc(t.name)}<span>${esc(t.business)}</span></figcaption></figure>`)}
    </div>
    <div class="quotes__nav" hidden><button type="button" data-quote="-1"><span class="sr-only">Previous testimonial</span></button><button type="button" data-quote="1"><span class="sr-only">Next testimonial</span></button><span data-quote-count></span></div>
  </div></div>
</section>

<section class="section" id="packages" data-hint="These are our packages.|Pick one and I carry it to the team!">
  <div class="wrap">
    <div class="section-head">
      <div><span class="label">Packages</span><h2 class="display" data-lines>Pick Your Pair of Wings.</h2></div>
      <p class="lead">Three ways to begin, from a first logo to a full launch.</p>
    </div>
    ${packs(r, parcel)}
    <div class="packs__more"><p>Need something else?</p>${textLink('packages.html#build', 'Build your own package')}</div>
  </div>
</section>

<section class="section section--flush" id="next" data-hint="This is what happens next.">
  <div class="wrap">
    <div class="section-head"><h2 class="display display--m" data-lines>What happens after you choose</h2></div>
    <ol class="next3">
      <li><h3>You choose</h3><p>Pick a package and tell us about your business. It takes a few lines.</p></li>
      <li><h3>We talk</h3><p>We go through what you need, adjust the package and send you a proposal with the price and the timeline.</p></li>
      <li><h3>We take off</h3><p>You say yes and we begin. Every stage ends with something you can see and use.</p></li>
    </ol>
  </div>
</section>
${skyCta(r, { id: 'sky', packs: false })}`,
});

/* ---------- About ---------- */
export const about = () => page({
  file: 'about.html', current: 'about.html', title: 'About Us',
  description: 'Why a branding company is named after a sparrow: our story, artistic philosophy, vision, mission and creative approach.',
  schema: [{ '@type': 'AboutPage', name: 'About Town Sparrow' }],
  body: (r) => `
${dawn({ cls: 'about', title: 'Small by Origin. Limitless by Vision.', lead: 'A branding company named after the bird that lives in every town.', hint: "Hi! This is our story.|It begins in a small town, at sunrise.", sun: true, flock: ' data-flock="5" data-flock-small="3" data-size="40" data-flock-now', art: `<div class="dawn__town">${street()}<svg class="dawn__line" data-wire="0 .92" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" stroke="#17191c" aria-hidden="true"><path d="M0 0Q50 184 100 0" stroke-width="2" vector-effect="non-scaling-stroke"/></svg></div>` })}
<section class="section" data-hint="This is how we got our name."><div class="wrap split">
  <h2 class="display" data-lines>The story behind Town Sparrow</h2>
  <div class="prose">
    <p class="lead">Look out of a window in almost any town and there is a sparrow. Small, brown, easy to miss.</p>
    <p>It builds its nest from whatever it can find: a twig, a thread, a bit of straw. It does this patiently, piece by piece. Then one day it steps off the edge and it can fly.</p>
    <p>Most businesses begin in much the same way. A room, an idea, a few borrowed tools and a lot of determination. We started Town Sparrow for them. Our work is to help a small beginning become something people know, trust and remember.</p>
  </div>
</div></section>
<section class="journey section section--flush" id="journey" data-hint="This is our journey.|From a small egg to open wings.">
  <div class="wrap">
    <div class="section-head">
      <div><span class="label">Our Journey</span><h2 class="display" data-lines>From a Small Egg to Open Wings.</h2></div>
      <p class="lead">Every sparrow grows the same way: a little at a time. So did we.</p>
    </div>
    <ol class="journey__line">
${each(growth(), (art, i) => `      <li><i>${art}</i>${journey[i].year ? `<span class="label">${esc(journey[i].year)}</span>` : ''}<h3>${esc(journey[i].title)}</h3><p>${esc(journey[i].text)}</p></li>`)}
    </ol>
  </div>
</section>
<section class="section band-beige" data-hint="This is why we chose the sparrow.|That's me!"><div class="wrap">
  <h2 class="display narrow" data-lines>Why the sparrow?</h2>
  <div class="why">
    <div class="panel panel--orange"><div class="panel__sun"></div>${plume('tool')}</div>
    <dl class="why__list">
      <div><dt>It lives among people</dt><dd>Sparrows belong to streets and rooftops. Good brands belong to everyday life too, on a cup, a sign or a screen.</dd></div>
      <div><dt>It builds with care</dt><dd>A nest is structure made by hand. Strategy is ours: quiet work that holds everything else up.</dd></div>
      <div><dt>Every feather has a job</dt><dd>No single feather makes a wing. Logo, colour, words and pictures only lift a brand when they work together.</dd></div>
      <div><dt>It flies anyway</dt><dd>Size has never stopped a sparrow. It shouldn't stop a business.</dd></div>
    </dl>
  </div>
</div></section>
<section class="section" data-hint="This is our logo.|Every part of it means something."><div class="wrap">
  <h2 class="display narrow" data-lines>The meaning behind the brand</h2>
  <div class="mark">
    <div class="mark__logo"><img src="assets/logo/town-sparrow-logo.webp" width="800" height="460" alt="Town Sparrow Branding Co. logo: a sparrow with open wings in front of the word Town, beneath an orange arc" loading="lazy"></div>
    <ul class="mark__notes">
      <li><h3>The arc</h3><p>A rising sun, or a first horizon. Every flight begins with a morning.</p></li>
      <li><h3>The wings</h3><p>Fully open, reaching past the letters on both sides. Growth beyond the starting point.</p></li>
      <li><h3>The word</h3><p>Solid, heavy, grounded. The town is where the sparrow comes from.</p></li>
    </ul>
  </div>
</div></section>
<section class="draw" data-draw data-hint="This is where ideas become drawings.|Keep scrolling, I'll draw with you.">
  <div class="draw__pin">
  <svg class="draw__art" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"></svg>
  <div class="wrap draw__text">
    <h2 class="display display--xl">Creativity Has No Boundaries.</h2>
    <p class="lead">Every great brand begins with an idea. We turn imagination into meaningful visual experiences.</p>
  </div>
  </div>
</section>

<section class="section band-beige" data-hint="This is how we think."><div class="wrap split split--media">
  ${panel('ink', 'beret')}
  <div class="prose">
    <h2 class="display" data-lines>We think like artists first.</h2>
    <p class="lead">Before there is a grid, there is a mark on paper.</p>
    <p>We sketch, paint, cut and rearrange. We like happy accidents and we keep the good ones. That playful stage is where a brand finds its character.</p>
    <p>Then the studio discipline takes over. We test the idea, tidy it and turn it into a system that works on a busy Monday, in someone else's hands.</p>
  </div>
</div></section>
<section class="section" data-hint="This is our vision and our mission."><div class="wrap pair">
  <div><h2>Our vision</h2><p class="statement">A world where the size of a business never limits the strength of its brand.</p></div>
  <div><h2>Our mission</h2><p class="statement">To transform ideas into meaningful brand experiences through creativity, strategy and innovation.</p></div>
</div></section>
<section class="promise" data-hint="This is our promise.|Go on, click me. I know a trick!">
  <div class="wrap"><p class="promise__text">${site.statement.split(' ').map((w, i) => `<span style="--i:${i}"${/^wings/.test(w) ? ' class="is-wings"' : ''}>${esc(w)}</span>`).join(' ')}</p></div>
</section>

<section class="team section band-beige" id="team" data-hint="This is our team.|Small birds, every one of them can fly.">
  <div class="wrap">
    <div class="section-head">
      <div><span class="label">Our Team</span><h2 class="display" data-lines>Meet the Sparrows.</h2></div>
      <p class="lead">The people behind every flight.</p>
    </div>
    <ul class="team__list">
${each(team, (t) => `      <li><div class="team__photo team__photo--${t.tone}">${t.photo ? `<img src="${r}${t.photo}" alt="${esc(t.name)}" loading="lazy">` : bird(t.sparrow)}</div><h3>${esc(t.name)}</h3>${t.role ? `<p>${esc(t.role)}</p>` : ''}</li>`)}
    </ul>
  </div>
</section>
<section class="section" data-hint="This is how we approach every project."><div class="wrap split">
  <h2 class="display" data-lines>Our creative approach</h2>
  <div>
    <ul class="rows">
      <li><h3>Listen before drawing</h3><p>The best ideas usually come from something a client says in passing.</p></li>
      <li><h3>Find one clear idea</h3><p>If it can't be said in a sentence, it isn't ready to be designed.</p></li>
      <li><h3>Show it in the real world</h3><p>We present work on the things it will live on, so decisions are easier.</p></li>
      <li><h3>Leave you able to fly</h3><p>You get organised files and clear guidance, so the brand keeps working without us.</p></li>
    </ul>
    ${textLink('process.html', 'See our full process')}
  </div>
</div></section>
${skyCta(r)}`,
});

/* ---------- Services ---------- */
const relatedFor = (s) => projects.filter((p) => p.services.includes(s.title) || p.categories.includes(s.category)).slice(0, 2);

export const servicesPage = () => page({
  file: 'services.html', current: 'services.html', title: 'Services',
  description: 'Brand identity, creative design, website development, digital marketing, content creation and video production from Town Sparrow.',
  schema: [{ '@type': 'CollectionPage', name: 'Town Sparrow services' }],
  body: (r) => `
${dawn({ cls: 'services', title: 'Everything Your Brand Needs to Take Flight.', lead: 'Six services that work alone or together. Think of them as feathers: each has its own job, and side by side they make a wing.', hint: 'Hi! These are our services.|Six sparrows, six skills. Pick any of them.', art: `<nav class="wire" aria-label="Services on this page"><svg class="wire__line" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 2Q50 74 100 2" fill="none" stroke="#17191c" stroke-width="3" vector-effect="non-scaling-stroke"/></svg><div class="wire__birds">${services.map((s) => `<a href="#${s.slug}" data-rise>${bird(crew[s.slug])}<span>${s.title}</span></a>`).join('')}</div></nav>` })}
${each(services, (s) => `<section class="service-row" id="${s.slug}" data-hint="This is ${s.title}."><div class="wrap service-row__grid">
  ${servicePanel(s, 'service-row__img')}
  <div class="service-row__text">
    <h2 class="display display--m">${s.title}</h2>
    <p class="lead">${s.short}</p>
    <div class="service-row__cols">
      <div><h3>Capabilities</h3><ul>${s.capabilities.map(([n]) => `<li>${n}</li>`).join('')}</ul></div>
      <div><h3>Benefits</h3><ul>${s.benefits.map(([, d]) => `<li>${d}</li>`).join('')}</ul></div>
    </div>
    <p class="related">Related work: ${relatedFor(s).map((p) => `<a href="projects/${p.slug}.html">${p.title}</a>`).join(', ')}</p>
    ${button(`services/${s.slug}.html`, `Explore ${s.title}`, 'btn--dark')}
  </div>
</div></section>`)}
${skyCta(r)}`,
});

export const serviceDetail = (s) => {
  const next = services[(services.indexOf(s) + 1) % services.length];
  return page({
    file: `services/${s.slug}.html`, current: 'services.html', title: s.title, description: `${s.short} ${s.capabilities.map(([n]) => n).join(', ')} by Town Sparrow Branding Co.`,
    schema: [{ '@type': 'Service', name: s.title, description: s.intro, provider: { '@type': 'Organization', name: site.name } }],
    body: (r) => `
${dawn({ cls: 'tool', before: breadcrumb([['Services', `${r}services.html`], [s.title]]), title: s.title, lead: s.short, hint: `This is ${s.title}.|Scroll on, I'll explain.`, art: servicePanel(s, 'dawn__bird') })}
<section class="section" data-hint="This is what it does for you."><div class="wrap split">
  <h2 class="display display--m" data-lines>What this does for you</h2>
  <div class="prose"><p class="lead">${s.intro}</p>
    <dl class="benefits">${s.benefits.map(([n, d]) => `<div><dt>${n}</dt><dd>${d}</dd></div>`).join('')}</dl></div>
</div></section>
<section class="section band-beige" data-hint="This is everything we can make."><div class="wrap split">
  <h2 class="display display--m" data-lines>What we can make</h2>
  <ul class="rows">${s.capabilities.map(([n, d]) => `<li><h3>${n}</h3><p>${d}</p></li>`).join('')}</ul>
</div></section>
<section class="section" data-hint="This is work from this service."><div class="wrap">
  <div class="section-head"><h2 class="display display--m" data-lines>Related work</h2>${textLink(`${r}portfolio.html`, 'All projects')}</div>
  ${gallery(r, { filters: false, list: relatedFor(s) })}
</div></section>
<a class="next" href="${next.slug}.html"><span class="wrap"><span>Next service</span><strong class="display">${next.title}${bird(crew[next.slug])}</strong></span></a>
${skyCta(r)}`,
  });
};

/* ---------- Portfolio ---------- */
export const portfolio = () => page({
  file: 'portfolio.html', current: 'portfolio.html', title: 'Our Portfolio',
  description: 'Branding, graphic design, website, marketing and video projects from the Town Sparrow studio.',
  schema: [{ '@type': 'CollectionPage', name: 'Town Sparrow work' }],
  body: (r) => `
${dawn({ cls: 'work', title: 'Creativity That Takes Shape.', lead: 'We began with the brand we know best: our own. These are studio projects and concepts, and client case studies will join them here.', hint: 'Hi! This is our portfolio.|Scroll to see every project.', art: `<div class="wall" aria-hidden="true"><div class="wall__tilt">${wall.map((col) => `<div class="wall__col">${[...col, ...col].map((n) => `<div>${picture(r, n, '', { sizes: '320px' })}</div>`).join('')}</div>`).join('')}</div></div>` })}
<section class="section" data-hint="These are all our projects.|Use the buttons to filter them."><div class="wrap">${gallery(r)}</div></section>
${skyCta(r)}`,
});

const caseBody = (r, p, related) => `
<article>
${dawn({ cls: 'case', before: breadcrumb([['Our Portfolio', `${r}portfolio.html`], [p.title]]), title: p.title, lead: p.short, hint: `This is ${p.title}.|Scroll to see how it was made.` })}
<div class="wrap"><figure class="wide" data-reveal-img>${picture(r, p.cover, p.alt, { eager: true })}</figure>
<dl class="facts"><div><dt>Client</dt><dd>${p.client}</dd></div>${p.industry ? `<div><dt>Industry</dt><dd>${p.industry}</dd></div>` : ''}${p.services.length ? `<div><dt>Services</dt><dd>${p.services.join(', ')}</dd></div>` : ''}<div><dt>Project type</dt><dd>${p.type}</dd></div></dl></div>
<section class="section" data-hint="This is the project in short."><div class="wrap split"><h2 class="display display--m" data-lines>Project overview</h2><div class="prose"><p class="lead">${p.overview}</p></div></div></section>
${p.challenge || p.direction ? `<section class="section section--flush" data-hint="This was the challenge, and our idea."><div class="wrap pair">${p.challenge ? `<div><h2>The challenge</h2><p class="statement">${p.challenge}</p></div>` : ''}${p.direction ? `<div><h2>Creative direction</h2><p class="statement">${p.direction}</p></div>` : ''}</div></section>` : ''}
${p.gallery.length ? `<section class="wrap case-gallery" data-hint="These are the results up close.">${p.gallery.map(([n, alt]) => `<figure data-reveal-img>${picture(r, n, alt, { sizes: '(min-width:768px) 50vw, 100vw' })}</figure>`).join('')}</section>` : ''}
${p.process.length ? `<section class="section" data-hint="This is how we made it."><div class="wrap split"><h2 class="display display--m" data-lines>Design process</h2><ol class="rows rows--plain">${p.process.map((t) => `<li><p>${t}</p></li>`).join('')}</ol></div></section>` : ''}
${p.solution || p.deliverables.length ? `<section class="section band-beige" data-hint="This is what we delivered."><div class="wrap split"><h2 class="display display--m" data-lines>${p.solution ? 'Our solution' : 'What we delivered'}</h2><div class="prose">${p.solution ? `<p class="lead">${p.solution}</p>` : ''}${p.deliverables.length ? `${p.solution ? '<h3>Deliverables</h3>' : ''}<ul class="ticks">${p.deliverables.map((d) => `<li>${d}</li>`).join('')}</ul>` : ''}</div></div></section>` : ''}
</article>
<section class="section" data-hint="Here are more projects like this."><div class="wrap"><div class="section-head"><h2 class="display display--m" data-lines>Related projects</h2>${textLink(`${r}portfolio.html`, 'All projects')}</div>${gallery(r, { filters: false, list: related })}</div></section>
${skyCta(r)}`;

export const caseStudy = (p) => {
  const others = projects.filter((q) => q !== p);
  const related = [...others.filter((q) => q.categories.some((c) => p.categories.includes(c))), ...others].filter((q, i, a) => a.indexOf(q) === i).slice(0, 2);
  return page({ file: `projects/${p.slug}.html`, current: 'portfolio.html', title: p.title, description: `${p.short} ${p.type} by Town Sparrow Branding Co.`,
    schema: [{ '@type': 'CreativeWork', name: p.title, description: p.overview, creator: { '@type': 'Organization', name: site.name } }], body: (r) => caseBody(r, p, related) });
};

export const caseTemplate = () => page({
  file: 'projects/case-study-template.html', current: 'portfolio.html', title: 'Case study template', description: 'Internal layout reference for new case studies.', noindex: true,
  body: (r) => caseBody(r, { title: 'Project name', short: 'One sentence that says what was made and for whom.', cover: 'poster-wire', alt: 'Replace with the main project image', client: 'Client name', industry: 'Industry', services: ['Services provided'], type: 'Client project',
    overview: 'Two or three sentences introducing the client and the work.', challenge: 'What needed to change, in the words of the client.', direction: 'The idea that guided the design.',
    process: ['What was learned first.', 'What was explored.', 'What was chosen, and why.'], solution: 'What was delivered and how it works.', deliverables: ['First deliverable', 'Second deliverable', 'Confirmed results, only if the client has approved them'],
    gallery: [['poster-crew', 'Replace with a project image'], ['poster-nest', 'Replace with a project image']] }, projects.slice(0, 2)),
});

/* ---------- Process ---------- */
export const processPage = () => page({
  file: 'process.html', current: 'process.html', title: 'Our Process', description: 'Discover, define, design, develop and grow: how Town Sparrow takes a brand from first idea to full flight.',
  schema: [{ '@type': 'WebPage', name: 'Our process' }],
  body: (r) => `
${dawn({ cls: 'process', title: 'How an Idea Learns to Fly.', lead: 'Five stages take a brand from a first conversation to a life of its own. Each one ends with something you can see and use.', hint: 'Hi! This is how we work.|Five steps, from first idea to full flight.', art: `<nav class="wrap stairs" aria-label="Stages"><ol>${steps.map((s, i) => `<li style="--i:${i}"><a href="#${s.title.toLowerCase()}" data-rise><b aria-hidden="true">${i + 1}</b><span>${s.title}</span></a></li>`).join('')}</ol></nav>` })}
<div class="section">${processScene('h2')}</div>
${each(steps, (s, i) => `<section class="stage" id="${s.title.toLowerCase()}" data-hint="This is step ${i + 1}: ${s.title}."><div class="wrap stage__grid">
  ${panel(['beige', 'orange', 'ink', 'beige', 'orange'][i], s.prop)}
  <div><h2 class="display">${s.title}</h2><p class="lead">${s.short}</p><p>${s.long}</p><h3>What you get</h3><ul class="ticks">${s.output.map((o) => `<li>${o}</li>`).join('')}</ul></div>
</div></section>`)}
<section class="hatch section" id="nest" data-hint="This is the nest.|Every brand begins small, like this egg.|Look, it's hatching!">
  <div class="wrap hatch__grid">
    <div class="hatch__text">
      <span class="label">Beginnings</span>
      <h2 class="display" data-lines>Every Great Brand Starts Somewhere.</h2>
      <p class="lead">Just like a sparrow builds its nest with care, we build brands with creativity, purpose and a strong foundation.</p>
    </div>
    <div class="hatch__art">${nestScene()}</div>
  </div>
</section>

${skyCta(r)}`,
});

/* ---------- Packages ---------- */
const packQuestions = [
  ['How much does a package cost?', 'It depends on the size of your business and how much you need. Choose a package and we send you a proposal with the price before any work begins.'],
  ['Can I change what is inside?', 'Yes. Tell us what to add or leave out in the enquiry, or build your own package from our six services.'],
  ['How long does it take?', 'We agree the scope and the timeline with you before the design work starts. If you have a date in mind, write it in the enquiry.'],
  ['What if I am not sure?', 'Send us a few lines about your business and choose "Not sure yet". We will suggest where to begin.'],
];
export const packagesPage = () => page({
  file: 'packages.html', current: 'packages.html', title: 'Branding Packages',
  description: 'Three branding packages from Town Sparrow: Nest for new businesses, Flight for businesses ready to be seen, Sky for businesses ready to grow. Or build your own.',
  schema: [{ '@type': 'OfferCatalog', name: 'Town Sparrow branding packages', itemListElement: packages.map((p) => ({ '@type': 'Offer', name: `${p.name} package`, description: p.text })) }],
  body: (r) => `
${dawn({ cls: 'packages', title: 'Pick Your Pair of Wings.', lead: 'Three packages, from a first logo to a full launch. Choose one, change it, or build your own.', hint: 'Hi! These are our packages.|Pick one and I carry it to the team!', art: `<div class="dawn__art">${parcel(1)}</div>` })}
<section class="section" id="choose" data-hint="Nest, Flight or Sky?|Each one holds everything in the one before."><div class="wrap">
  <h2 class="sr-only">Our packages</h2>
  ${packs(r, parcel)}
</div></section>
<section class="section band-beige" id="build" data-hint="This is where you build your own.|Tick what you need."><div class="wrap build">
  <div><h2 class="display" data-lines>Build your own.</h2><p class="lead">Tick the services you need. We put them together and send you a proposal.</p></div>
  <form action="contact.html#enquiry" method="get" data-build><fieldset><legend>What does your brand need?</legend>
${each(services, (s) => `    <label><input type="checkbox" name="with" value="${s.slug}"><span><b>${s.title}</b><span>${s.short}</span></span></label>`)}
  </fieldset><p class="build__error" role="alert" data-build-error></p><button class="btn" type="submit">Ask for This Package</button></form>
</div></section>
<section class="section" data-hint="This is what happens next."><div class="wrap">
  <div class="section-head"><h2 class="display" data-lines>What happens after you choose</h2></div>
  <ol class="next3">
      <li><h3>You choose</h3><p>Pick a package and tell us about your business. It takes a few lines.</p></li>
      <li><h3>We talk</h3><p>We go through what you need, adjust the package and send you a proposal with the price and the timeline.</p></li>
      <li><h3>We take off</h3><p>You say yes and we begin. Every stage ends with something you can see and use.</p></li>
    </ol>
</div></section>
<section class="section section--flush" data-hint="Any questions? Ask me!"><div class="wrap split">
  <h2 class="display" data-lines>Good questions</h2>
  <div class="folds">
${each(packQuestions, ([t, d], i) => `    <details name="ask"${i === 0 ? ' open' : ''}><summary>${t}</summary><p>${d}</p></details>`)}
  </div>
</div></section>
${skyCta(r, { packs: false })}`,
});

/* ---------- Contact ---------- */
const field = (id, label, control, { required = true, hint = '' } = {}) => `<div class="field" data-field><label for="${id}">${label}${required ? ' <span class="req" aria-hidden="true">*</span>' : ' <span class="opt">(optional)</span>'}</label>${control}${hint}<p class="field__error" id="${id}-error"></p></div>`;

export const contact = () => {
  const contacts = contactLinks();
  return page({
    file: 'contact.html', current: 'contact.html', title: 'Contact Us', description: 'Tell Town Sparrow about your project. Send an enquiry for branding, design, websites, marketing, content or video.',
    schema: [{ '@type': 'ContactPage', name: 'Contact Town Sparrow' }],
    body: (r) => `
<section class="contact"><div class="wrap contact__grid">
  <div class="contact__intro">${dawn({ cls: 'contact', title: "Let's Build Something Extraordinary.", lead: "Tell us where your business is today and where you'd like it to go. A few lines are enough to begin.", hint: 'Hi! This is where you write to us.|Fill in the form and I carry it over.', after: contacts.length ? `<ul class="contact__links">${contacts.map(([l, h, t]) => `<li><span>${l}</span><a href="${esc(h)}">${esc(t)}</a></li>`).join('')}</ul>` : '', art: `<div class="stamp" aria-hidden="true">${bird('letter')}</div><svg class="postmark" viewBox="0 0 200 90" fill="none" stroke="#17191c" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><circle cx="45" cy="45" r="40"/><circle cx="45" cy="45" r="28"/><path d="M92 24q14-10 28 0t28 0 28 0 22 0M95 38q14-10 28 0t28 0 28 0 20 0M95 52q14-10 28 0t28 0 28 0 20 0M92 66q14-10 28 0t28 0 28 0 22 0"/></svg>` })}
  </div>
  <form class="form" id="enquiry" novalidate method="post" action="${esc(site.formEndpoint)}" data-form data-email="${esc(site.email)}">
    <div class="chosen" data-chosen hidden><h2></h2><p></p>${textLink('packages.html', 'See all packages')}</div>
    <p class="form__note">Fields marked <span class="req">*</span> are required.</p>
    <div class="form__grid">
    ${field('name', 'Full name', '<input id="name" name="name" autocomplete="name" required maxlength="100">')}
    ${field('business', 'Business name', '<input id="business" name="business" autocomplete="organization" required maxlength="120">')}
    ${field('email', 'Email address', '<input id="email" name="email" type="email" autocomplete="email" required maxlength="160">')}
    ${field('phone', 'Phone number', '<input id="phone" name="phone" type="tel" autocomplete="tel" required maxlength="24">')}
    ${field('service', 'Package or service', `<select id="service" name="service" required><option value="">Choose a package or service</option><optgroup label="Packages">${packages.map((p) => `<option value="${p.name} package" data-package="${p.slug}" data-text="${esc(`${p.after ? `Everything in ${p.after}, plus: ` : ''}${p.includes.join(', ')}.`)}">${p.name} package</option>`).join('')}<option data-package="own">Build your own package</option></optgroup><optgroup label="Services">${services.map((s) => `<option value="${s.title}" data-service="${s.slug}">${s.title}</option>`).join('')}</optgroup><option>Several services</option><option>Not sure yet</option></select>`)}
    ${field('budget', 'Project budget', `<select id="budget" name="budget"><option value="">Prefer not to say</option>${site.budgets.map((b) => `<option>${esc(b)}</option>`).join('')}</select>`, { required: false })}
    ${field('message', 'Project description', '<textarea id="message" name="message" rows="5" required minlength="20" maxlength="3000"></textarea>')}
    </div>
    <div class="trap" aria-hidden="true"><label for="website">Leave this empty</label><input id="website" name="website" tabindex="-1" autocomplete="off"></div>
    <button class="btn" type="submit" data-submit><span data-submit-label>Send Enquiry</span></button>
    <p class="form__small">We use these details only to reply to you. See our <a href="privacy-policy.html">Privacy Policy</a>.</p>
    <p class="form__status" role="alert" data-status></p>
    <noscript><p class="form__status is-error">Please turn on JavaScript to send this form.</p></noscript>
  </form>
  <div class="form-done" data-done hidden tabindex="-1"><h2 class="display display--m">Thank you. Your message has taken flight.</h2><p class="lead">We have your enquiry and will reply using the details you gave us.</p>${button('portfolio.html', 'Explore Our Portfolio', 'btn--dark')}</div>
</div></section>
<section class="find" id="find-us" data-hint="This is where you find our nest."><div class="wrap find__grid">
  <div class="find__text"><h2 class="display" data-lines>Find Our Nest.</h2>
    <dl>${reachUs().map(([label, html]) => `<div><dt>${label}</dt><dd>${html}</dd></div>`).join('')}</dl></div>
  <div class="find__map">${site.address ? `<iframe src="https://www.google.com/maps?q=${encodeURIComponent(site.address)}&amp;output=embed" title="Map: ${esc(site.address)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>` : `${plan()}<i class="find__pin">${bird('')}</i>`}</div>
</div></section>`,
  });
};

/* ---------- Legal and 404 ---------- */
const legal = (file, title, description, sections) => page({ file, title, description, body: () => `
${dawn({ cls: 'plain', title, lead: `Last updated: ${site.legalUpdated}`, hint: `This is our ${title}.` })}
<section class="section" data-hint="This is the small print."><div class="wrap legal prose">${each(sections, ([h, ...ps]) => `<h2>${h}</h2>${ps.map((t) => `<p>${t}</p>`).join('')}`)}</div></section>` });

const reach = `Please use our <a href="contact.html">contact page</a>${site.email ? ` or write to <a href="mailto:${esc(site.email)}">${esc(site.email)}</a>` : ''}.`;

export const privacy = () => legal('privacy-policy.html', 'Privacy Policy', 'How Town Sparrow collects, uses and protects the information you share through this website.', [
  ['What this covers', 'This policy explains what happens to the information you share with Town Sparrow Branding Co. through this website.'],
  ['Information we collect', 'When you send an enquiry we collect the details you enter: your name, business name, email address, phone number, the service you are interested in, your budget if you choose to share it, and your message.', 'Our hosting provider may also record standard technical data, such as IP address and browser type, to keep the site secure.'],
  ['How we use it', 'We use your details to reply to your enquiry, prepare a proposal and carry out work you ask us to do. We do not sell your information.'],
  ['Who can see it', 'Your enquiry is handled by our team and by the form and email services that deliver it to us. They may process it only for that purpose.'],
  ['Cookies and storage', 'This website does not set advertising or tracking cookies. It stores one small item in your browser for the length of your visit, so that the opening animation plays only once.', 'The chat sparrow answers inside your browser. What you type there is kept only until you close the tab, and it is not sent to us unless you choose to put it in the enquiry form.'],
  ...(site.address ? [['Map', 'The map on our contact page is provided by Google Maps. When it loads, Google receives your IP address and technical data and handles them under its own privacy policy.']] : []),
  ['How long we keep it', 'We keep enquiries for as long as needed to respond and to maintain ordinary business records. You can ask us to delete your details sooner.'],
  ['Your choices', 'You may ask to see, correct or delete the personal information we hold about you. ' + reach],
  ['Changes', 'If this policy changes, the new version will appear on this page with a new date.'],
]);

export const terms = () => legal('terms.html', 'Terms and Conditions', 'The terms that apply when you use the Town Sparrow website.', [
  ['Using this website', 'By using this website you agree to these terms. If you do not agree with them, please do not use the site.'],
  ['Our content', 'The Town Sparrow name, logo, text, layouts and studio work on this website belong to Town Sparrow Branding Co. or are used with permission. Please do not copy or reuse them without asking us first.'],
  ['Studio concepts', 'Projects marked as studio concepts were created by us to explore ideas. They do not represent work commissioned by a client.'],
  ['Enquiries and projects', 'Sending an enquiry does not create a contract. Scope, fees, timelines, revisions and ownership of finished work are set out in a separate written agreement for each project.'],
  ['Accuracy', 'We try to keep this website correct and up to date, but we cannot promise that it will always be complete or free from errors.'],
  ['Links to other sites', 'We are not responsible for the content or privacy practices of websites we link to.'],
  ['Liability', 'As far as the law allows, we are not liable for loss arising from the use of this website. Nothing in these terms limits rights that cannot be limited by law.'],
  ['Questions', reach],
]);

export const notFound = () => page({
  file: '404.html', title: 'Page not found', description: 'This page could not be found.', noindex: true, absolute: true, bodyClass: 'lost-page',
  body: (r) => `
${dawn({ cls: 'lost', title: 'This page has flown away.', lead: 'The address may have changed, or it never had a nest here.', hint: "Hm, this page isn't here.|Come, I know the way home.", before: `<p class="lost" aria-hidden="true">4${growth()[0]}4</p>`, after: `<div class="actions">${button('/index.html', 'Back to Home', 'btn--orange')}${button('/portfolio.html', 'See Our Portfolio', 'btn--ghost')}</div>` })}`,
});

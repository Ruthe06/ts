// Builds every HTML page from content/*.json.   npm run pages
// With --dist it also writes a minified copy of the site to dist/.   npm run dist
// With SITE_DATA set (the admin panel online) nothing in this folder is touched: the finished site goes to SITE_DATA/dist.
import fs from 'node:fs';
import path from 'node:path';
import * as pages from './pages.mjs';
import { site, services, projects, clients, testimonials, team } from './lib.mjs';

const root = path.resolve(import.meta.dirname, '..'), own = process.env.SITE_DATA && path.resolve(process.env.SITE_DATA);
const home = own || root, next = path.join(home, 'dist-next'), pagesTo = own ? next : root;
if (own || process.argv.includes('--dist')) fs.rmSync(next, { recursive: true, force: true });
const write = (file, text) => {
  fs.mkdirSync(path.dirname(path.join(pagesTo, file)), { recursive: true });
  fs.writeFileSync(path.join(pagesTo, file), text);
};

const out = {
  'index.html': pages.home(),
  'about.html': pages.about(),
  'services.html': pages.servicesPage(),
  'portfolio.html': pages.portfolio(),
  'packages.html': pages.packagesPage(),
  'process.html': pages.processPage(),
  'contact.html': pages.contact(),
  'privacy-policy.html': pages.privacy(),
  'terms.html': pages.terms(),
  '404.html': pages.notFound(),
  'projects/case-study-template.html': pages.caseTemplate(),
};
for (const s of services) out[`services/${s.slug}.html`] = pages.serviceDetail(s);
for (const p of projects) out[`projects/${p.slug}.html`] = pages.caseStudy(p);
for (const [file, html] of Object.entries(out)) write(file, html);
/* pages of deleted projects go too; this folder only holds pages made here */
if (!own) for (const f of fs.readdirSync(path.join(root, 'projects'))) if (f.endsWith('.html') && !out[`projects/${f}`]) fs.rmSync(path.join(root, 'projects', f));

const base = site.siteUrl.replace(/\/$/, '');
const listed = Object.keys(out).filter((f) => !/404|template/.test(f));
write('robots.txt', `User-agent: *\nAllow: /\nDisallow: /projects/case-study-template.html\n${base ? `\nSitemap: ${base}/sitemap.xml\n` : ''}`);
if (base) {
  const urls = listed.map((f) => `  <url><loc>${base}/${f === 'index.html' ? '' : f}</loc></url>`).join('\n');
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
}
console.log(`${Object.keys(out).length} pages written`);
if (!base) console.warn('Note: siteUrl is empty in content/site.json, so canonical links, og:url and sitemap.xml are left out.');
if (!site.formEndpoint) console.warn('Note: formEndpoint is empty in content/site.json, so the contact form cannot deliver enquiries yet.');
const waiting = [[['phone', 'email', 'address'].filter((k) => !site[k]).length + ['Instagram', 'Facebook', 'LinkedIn'].filter((k) => !site.social[k]).length, 'contact details and social links (content/site.json)'], [clients.filter((c) => !c.logo).length, 'client logos (content/clients.json)'], [testimonials.filter((t) => t.sample).length, 'testimonials (content/testimonials.json)'], [team.filter((t) => !t.photo).length, 'team photos (content/team.json)']].filter(([n]) => n);
if (waiting.length) console.warn(`Note: the site still shows stand-ins for ${waiting.map(([n, what]) => `${n} ${what}`).join(', ')}. Replace them before the site goes live.`);

if (process.argv.includes('--dist')) {
  const { transform } = await import('esbuild');
  const dist = path.join(home, 'dist');
  for (const item of ['assets', 'css', 'js', ...(own ? [] : ['robots.txt', 'sitemap.xml', ...Object.keys(out)])]) {
    const from = path.join(root, item);
    if (fs.existsSync(from)) fs.cpSync(from, path.join(next, item), { recursive: true });
  }
  if (own && fs.existsSync(path.join(own, 'images'))) fs.cpSync(path.join(own, 'images'), path.join(next, 'assets/images'), { recursive: true });
  for (const dir of ['css', 'js']) {
    for (const f of fs.readdirSync(path.join(next, dir)).filter((n) => /\.(css|js)$/.test(n))) {
      const file = path.join(next, dir, f);
      const { code } = await transform(fs.readFileSync(file, 'utf8'), { loader: dir, minify: true });
      fs.writeFileSync(file, code);
    }
  }
  /* only now the finished files replace the old ones, so visitors never meet a half-built site */
  const files = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.relative(d, path.join(f.parentPath, f.name))) : []);
  const fresh = files(next);
  for (const f of fresh) { const to = path.join(dist, f), data = fs.readFileSync(path.join(next, f)); if (fs.existsSync(to) && fs.statSync(to).size === data.length && fs.readFileSync(to).equals(data)) continue; fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, data); }
  for (const f of files(dist)) if (!fresh.includes(f)) fs.rmSync(path.join(dist, f));
  fs.rmSync(next, { recursive: true, force: true });
  console.log('Minified copy written to dist/');
}

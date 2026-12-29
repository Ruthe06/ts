// Builds every HTML page from content/*.json.   npm run pages
// With --dist it also writes a minified copy of the site to dist/.   npm run dist
import fs from 'node:fs';
import path from 'node:path';
import * as pages from './pages.mjs';
import { site, services, projects, clients, testimonials, team } from './lib.mjs';

const root = path.resolve(import.meta.dirname, '..');
const write = (file, text) => {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), text);
};

const out = {
  'index.html': pages.home(),
  'about.html': pages.about(),
  'services.html': pages.servicesPage(),
  'portfolio.html': pages.portfolio(),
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
  const dist = path.join(root, 'dist');
  fs.rmSync(dist, { recursive: true, force: true });
  for (const item of ['assets', 'css', 'js', 'robots.txt', 'sitemap.xml', ...Object.keys(out)]) {
    const from = path.join(root, item);
    if (fs.existsSync(from)) fs.cpSync(from, path.join(dist, item), { recursive: true });
  }
  for (const dir of ['css', 'js']) {
    for (const f of fs.readdirSync(path.join(dist, dir)).filter((n) => /\.(css|js)$/.test(n))) {
      const file = path.join(dist, dir, f);
      const { code } = await transform(fs.readFileSync(file, 'utf8'), { loader: dir, minify: true });
      fs.writeFileSync(file, code);
    }
  }
  console.log('Minified copy written to dist/');
}

// Usage: node tools/images.mjs path/to/photo.jpg [more...]
// Writes AVIF + WebP at 800px and 1600px to assets/images and records the size in content/images.json.
//   node tools/images.mjs --one=600 path/to/logo.png   writes a single WebP, for logos and team photos.
// With SITE_DATA set (the admin panel online) the files go there instead. The panel also uses make() directly.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

/* source: a path or the bytes. With `one` a single picture of at most that size. */
export const make = async (source, name, dir, one = 0) => {
  if (one) { await sharp(source).rotate().resize({ width: one, height: one, fit: 'inside', withoutEnlargement: true }).webp({ quality: 84 }).toFile(path.join(dir, `${name}.webp`)); return null; }
  const m = await sharp(source).metadata();
  /* phone photos are often stored lying on their side */
  const [width, height] = m.orientation >= 5 ? [m.height, m.width] : [m.width, m.height];
  const widths = [...new Set([Math.min(800, width), Math.min(1600, width)])];
  await Promise.all(widths.flatMap((w) => {
    const out = path.join(dir, `${name}-${w}`), img = sharp(source).rotate().resize(w);
    return [img.clone().avif({ quality: 52, effort: 3 }).toFile(`${out}.avif`), img.clone().webp({ quality: 76 }).toFile(`${out}.webp`)];
  }));
  return { width, height, widths };
};

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const root = path.resolve(import.meta.dirname, '..'), own = process.env.SITE_DATA;
  const dir = own ? path.join(own, 'images') : path.join(root, 'assets/images');
  const manifestPath = path.join(own || root, 'content/images.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
  const files = process.argv.slice(2).filter((a) => !a.startsWith('--')), one = Number(process.argv.find((a) => a.startsWith('--one='))?.slice(6)) || 0;
  fs.mkdirSync(dir, { recursive: true });
  await Promise.all(files.map(async (file) => { const name = path.parse(file).name, size = await make(file, name, dir, one); if (size) manifest[name] = size; }));
  if (!one) {
    const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
    fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
    fs.writeFileSync(manifestPath, JSON.stringify(sorted, null, 2) + '\n');
  }
  console.log(`${files.length} image(s) written`);
}

// Usage: node tools/images.mjs path/to/photo.jpg [more...]
// Writes AVIF + WebP at 800px and 1600px to assets/images and records the size in content/images.json.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const manifestPath = path.join(root, 'content/images.json');
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};

await Promise.all(process.argv.slice(2).map(async (file) => {
  const name = path.parse(file).name;
  const { width, height } = await sharp(file).metadata();
  const widths = [...new Set([Math.min(800, width), Math.min(1600, width)])];
  await Promise.all(widths.flatMap((w) => {
    const out = path.join(root, 'assets/images', `${name}-${w}`);
    const img = sharp(file).resize(w);
    return [
      img.clone().avif({ quality: 52, effort: 3 }).toFile(`${out}.avif`),
      img.clone().webp({ quality: 76 }).toFile(`${out}.webp`),
    ];
  }));
  manifest[name] = { width, height, widths };
}));
const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync(manifestPath, JSON.stringify(sorted, null, 2) + '\n');
console.log(`${process.argv.length - 2} image(s) written`);

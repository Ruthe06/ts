// Reads the first sheet of an Excel file (.xlsx) or a .csv into rows of text, and turns them into tasks. No packages: an .xlsx is a zip of XML files.
import zlib from 'node:zlib';
const MAX = 20 * 1048576;
const unzip = (b) => {
  const files = new Map(); let end = b.length - 22;
  while (end >= 0 && b.readUInt32LE(end) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error('zip');
  let at = b.readUInt32LE(end + 16), total = 0;
  for (let n = b.readUInt16LE(end + 10); n > 0; n -= 1) {
    if (b.readUInt32LE(at) !== 0x02014b50) throw new Error('zip');
    const how = b.readUInt16LE(at + 10), size = b.readUInt32LE(at + 20), nl = b.readUInt16LE(at + 28), start = b.readUInt32LE(at + 42), name = b.toString('utf8', at + 46, at + 46 + nl);
    if (/^xl\/(workbook|sharedStrings|worksheets\/[^/]+|_rels\/workbook)\.xml(\.rels)?$/.test(name)) {
      const from = start + 30 + b.readUInt16LE(start + 26) + b.readUInt16LE(start + 28), part = b.subarray(from, from + size);
      const data = how === 8 ? zlib.inflateRawSync(part, { maxOutputLength: MAX }) : part; total += data.length; if (total > MAX) throw new Error('big');
      files.set(name, data.toString('utf8'));
    }
    at += 46 + nl + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32);
  }
  return files;
};
const plain = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(x?)([0-9a-f]+);/gi, (m, x, n) => { const c = parseInt(n, x ? 16 : 10); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ''; }).replace(/&amp;/g, '&');
const words = (xml) => plain([...xml.replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(''));
const xlsx = (b) => {
  const f = unzip(b), shared = [...(f.get('xl/sharedStrings.xml') || '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => words(m[1]));
  const id = /<sheet\s[^>]*r:id="([^"]+)"/.exec(f.get('xl/workbook.xml') || '')?.[1], rel = id && [...(f.get('xl/_rels/workbook.xml.rels') || '').matchAll(/<Relationship\s[^>]*>/g)].map((m) => m[0]).find((r) => r.includes(`Id="${id}"`)), to = rel && /Target="([^"]+)"/.exec(rel)?.[1];
  const xml = f.get(to ? (to.startsWith('/') ? to.slice(1) : `xl/${to}`) : 'xl/worksheets/sheet1.xml') || f.get('xl/worksheets/sheet1.xml'); if (!xml) throw new Error('sheet');
  return [...xml.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)].slice(0, 600).map((r) => {
    const row = [];
    for (const m of (r[1] || '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const col = [...(/\br="([A-Z]+)/.exec(m[1])?.[1] || '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0), type = /\bt="(\w+)"/.exec(m[1])?.[1], v = /<v>([\s\S]*?)<\/v>/.exec(m[2] || '')?.[1] ?? '', i = col ? col - 1 : row.length;
      if (i < 40) row[i] = type === 's' ? shared[Number(v)] ?? '' : type === 'inlineStr' ? words(m[2] || '') : plain(v);
    }
    return Array.from(row, (x) => (x ?? '').trim());
  });
};
const csv = (b) => {
  const s = (b[0] === 0xff && b[1] === 0xfe ? b.toString('utf16le') : b.toString('utf8')).replace(/^\ufeff/, ''), first = s.split('\n', 1)[0], cut = ['\t', ';', ','].sort((a, c) => first.split(c).length - first.split(a).length)[0], rows = [[]]; let cell = '', quoted = false;
  for (let i = 0; i < s.length && rows.length < 600; i += 1) { const c = s[i]; if (quoted) { if (c === '"' && s[i + 1] === '"') { cell += '"'; i += 1; } else if (c === '"') quoted = false; else cell += c; } else if (c === '"' && !cell) quoted = true; else if (c === cut) { rows.at(-1).push(cell.trim()); cell = ''; } else if (c === '\n') { rows.at(-1).push(cell.trim()); cell = ''; rows.push([]); } else if (c !== '\r') cell += c; }
  rows.at(-1).push(cell.trim()); return rows;
};
const real = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return y > 1999 && y < 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : ''; };
/* 2026-12-31, 31/12/2026, 31-12-26, "31 Dec", or the day number Excel keeps inside; day first, as in India */
export const dateOf = (v, year) => {
  let m; const s = String(v).trim();
  if (/^\d{5}(\.\d+)?$/.test(s)) return new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 864e5).toISOString().slice(0, 10);
  if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s))) return real(+m[1], +m[2], +m[3]);
  if ((m = /^(\d{1,2})[-/. ](\d{1,2})(?:[-/. ](\d{4}|\d{2}))?$/.exec(s))) return real(m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : year, +m[2], +m[1]);
  if ((m = /^(\d{1,2})(?:st|nd|rd|th)?[- ]([a-z]{3})[a-z]*(?:[-, ]+(\d{4}|\d{2}))?$/i.exec(s))) { const n = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[2].toLowerCase()); return n < 0 || n % 3 ? '' : real(m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : year, n / 3 + 1, +m[1]); }
  return '';
};
const HEADS = { title: /^(tasks?|to ?do|work|title|task name|what|வேலை|டாஸ்க்)$/i, details: /^(details?|description|notes?|remarks?|விவரம்)$/i, due: /^(due|due date|date|deadline|by|தேதி)$/i, client: /^(client|client name|business|brand)$/i, staff: /^(staff|staff name|staff id|name|for|assigned? to|assignee|employee|பெயர்)$/i };
/* the columns may stand in any order; without headings the first column with words is the task */
export const tasksFrom = (data, year) => {
  let rows; try { rows = data.readUInt32BE(0) === 0x504b0304 ? xlsx(data) : csv(data); } catch { return null; }
  rows = rows.filter((r) => r.some(Boolean)); if (!rows.length) return [];
  const at = {}; const top = rows.slice(0, 5).findIndex((r) => r.some((c) => HEADS.title.test(c)));
  if (top >= 0) rows[top].forEach((c, i) => { for (const k of Object.keys(HEADS)) if (at[k] == null && HEADS[k].test(c)) { at[k] = i; break; } });
  /* a list that only has numbers in front: 1 | Edit the reel */
  else at.title = rows.every((r) => !r[0] || /^\d+[.)]?$/.test(r[0])) && rows.some((r) => r[1]) ? 1 : 0;
  return rows.slice(top + 1).map((r) => { const g = (k) => (at[k] == null ? '' : r[at[k]] || ''); return { title: g('title').slice(0, 200), details: g('details').slice(0, 4000), due: dateOf(g('due'), year), badDue: Boolean(g('due') && !dateOf(g('due'), year)), client: g('client'), staff: g('staff') }; }).filter((t) => t.title).slice(0, 300);
};

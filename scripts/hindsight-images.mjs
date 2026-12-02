// Downloads the photos for Hindsight's event cards: for each Wikipedia article
// named in src/events.ts, its lead image, if that image is on
// Wikimedia Commons (and so free to reuse; non-free posters and covers live on
// Wikipedia itself and are skipped). Each photo is resized into
// public/img/ under a name that is a hash of the article, so the file
// name gives no hint of the year, and its author and license go in
// src/images.json for the credit on the card.
//
//   npm run build-hindsight-images            fetches what is missing
//   npm run build-hindsight-images -- --all   fetches everything again
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const EVENTS = join(root, 'src/events.ts');
const OUT_JSON = join(root, 'src/images.json');
const OUT_DIR = join(root, 'public/img');
const UA = 'HindsightCardBuilder/1.0 (map quiz party game build script)';
const WIDTH = 960;

const str = String.raw`'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"`;
const row = new RegExp(String.raw`^\s*\[\d{3,4}, (?:${str}), (?:${str}), '([^']+)'\],?\s*$`);
const titles = [...new Set(readFileSync(EVENTS, 'utf8').split('\n').map((l) => row.exec(l)?.[1]).filter(Boolean))];

const all = process.argv.includes('--all');
const existing = existsSync(OUT_JSON) ? JSON.parse(readFileSync(OUT_JSON, 'utf8')) : {};
const result = {};
mkdirSync(OUT_DIR, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, as = 'json') {
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(url, { headers: { 'user-agent': UA } });
    if (res.ok) return as === 'json' ? res.json() : Buffer.from(await res.arrayBuffer());
    if (res.status === 404) return null;
    // Wikimedia asks scripts that go too fast to slow down.
    await sleep(Number(res.headers.get('retry-after')) * 1000 || 2000 * 2 ** attempt);
  }
  console.warn(`Gave up on ${url}`);
  return null;
}
const plain = (html = '') =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/(Unknown author)\1/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

const skipped = [];
// Saved after every photo, so a run that stops halfway keeps what it got.
const save = () => writeFileSync(OUT_JSON, `${JSON.stringify({ ...(all ? {} : existing), ...result }, null, 2)}\n`);
for (const title of titles) {
  const file = `${createHash('sha1').update(title).digest('hex').slice(0, 12)}.jpg`;
  if (!all && existing[title] && existsSync(join(OUT_DIR, existing[title].file))) {
    result[title] = existing[title];
    continue;
  }
  const summary = await get(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`);
  const src = summary?.originalimage?.source ?? summary?.thumbnail?.source ?? '';
  const m = /\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/?]+)/.exec(src);
  if (!m) {
    skipped.push(`${title}: ${src ? 'not on Commons' : 'no image'}`);
    continue;
  }
  const name = decodeURIComponent(m[1]);
  const info = await get(
    `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=${WIDTH}&titles=${encodeURIComponent(`File:${name}`)}`,
  );
  const page = info && Object.values(info.query.pages)[0];
  const ii = page?.imageinfo?.[0];
  if (!ii) {
    skipped.push(`${title}: no file info`);
    continue;
  }
  const meta = ii.extmetadata ?? {};
  const artist = plain(meta.Artist?.value) || 'Unknown author';
  const license = plain(meta.LicenseShortName?.value) || 'see source';
  const bytes = await get(ii.thumburl ?? ii.url, 'buffer');
  if (!bytes) {
    skipped.push(`${title}: download failed`);
    continue;
  }
  const tmp = join(OUT_DIR, `${file}.src`);
  writeFileSync(tmp, bytes);
  // A plain JPEG, at most 960 wide and 720 tall, with the metadata stripped.
  execFileSync('convert', [`${tmp}[0]`, '-background', 'white', '-flatten', '-resize', '960x720>', '-strip', '-quality', '78', join(OUT_DIR, file)]);
  execFileSync('rm', ['-f', tmp]);
  result[title] = { file, credit: `${artist.slice(0, 80)} · ${license}`, page: ii.descriptionurl };
  save();
  console.log('✓', title);
  await sleep(1000);
}

// Only the articles still named in events.ts.
writeFileSync(OUT_JSON, `${JSON.stringify(result, null, 2)}\n`);
console.log(`\n${Object.keys(result).length} photos; ${skipped.length} skipped:\n${skipped.join('\n')}`);

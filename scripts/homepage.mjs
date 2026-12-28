// scripts/homepage.mjs
//
// Builds the editorial home page from the published articles:
//   - assets/home/articles.json  (every article, newest first; used by the
//     editor page and the edge function)
//   - the Top stories, Latest articles, Editor's Picks and topic blocks in
//     Homepage.dc.html, using data/home-picks.json as the default picks
//   - the latest three Money Dilemmas episodes under the Money Dilemmas block
//
// Run it whenever an article or episode is published, renamed or removed
// (after `python3 scripts/card-images.py`), then re-run the prerender for
// Homepage.dc.html:
//
//   node scripts/homepage.mjs          # rewrite
//   node scripts/homepage.mjs --check  # exit 1 if anything is out of date
//
// site-guard runs the --check. Vanessa's live picks from /editor/ are applied
// on top of this by netlify/edge-functions/home-picks.js.
import fs from 'node:fs';
import path from 'node:path';
import { renderAll, renderEpisodes, inject } from './home-render.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const HOME = 'Homepage.dc.html';
const DATA = 'assets/home/articles.json';
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"');
// Articles Vanessa doesn't want shown on the home page.
const EXCLUDE = new Set(['moneymindset/vale-carla-zampatti.html']);
const clip = (s, n) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n)) + '…');

export function articles() {
  const index = JSON.parse(read('search-index.json'));
  const out = [];
  for (const x of index) {
    if (!x.url.includes('/') || x.url.startsWith('workplace/') || EXCLUDE.has(x.url) || !fs.existsSync(path.join(ROOT, x.url))) continue;
    const s = read(x.url);
    const d = s.match(/"datePublished"\s*:\s*"(\d{4}-\d{2}-\d{2}[^"]*)"/);
    if (!d) continue;
    const card = 'assets/cards/' + x.url.replace('/', '-').replace(/\.html$/, '.jpg');
    out.push({ u: x.url, t: unesc(x.title), c: x.topic, a: x.author, d: d[1], i: card, x: clip(unesc(x.excerpt || ''), 150) });
  }
  out.sort((a, b) => b.d.localeCompare(a.d) || a.u.localeCompare(b.u));
  return out;
}

export function episodes() {
  return fs.readdirSync(ROOT).filter((f) => /^MD-Episode-\d+-.*\.dc\.html$/.test(f)).map((f) => {
    const s = read(f);
    const n = Number(f.match(/^MD-Episode-(\d+)/)[1]);
    const t = unesc(s.match(/<title>([^<|]*)/)[1].trim());
    const i = s.match(/og:image" content="https:\/\/vanessastoykov\.com\.au\/([^"]+)"/)[1];
    const x = clip(unesc(s.match(/og:description" content="([^"]*)"/)[1]), 110);
    return { n, u: f, t, i, x };
  }).sort((a, b) => b.n - a.n).slice(0, 3);
}

export function build() {
  const list = articles();
  const missing = list.filter((a) => !fs.existsSync(path.join(ROOT, a.i))).map((a) => a.i);
  const picks = JSON.parse(read('data/home-picks.json'));
  const blocks = { ...renderAll(list, picks), episodes: renderEpisodes(episodes()) };
  return { list, missing, html: inject(read(HOME), blocks), data: JSON.stringify(list) + '\n' };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { list, missing, html, data } = build();
  if (missing.length) { console.error(`Missing card images (run: python3 scripts/card-images.py):\n  ${missing.join('\n  ')}`); process.exit(1); }
  if (process.argv.includes('--check')) {
    const stale = [];
    if (read(HOME) !== html) stale.push(HOME);
    if (!fs.existsSync(path.join(ROOT, DATA)) || read(DATA) !== data) stale.push(DATA);
    if (stale.length) { console.error(`Home page out of date (${stale.join(', ')}). Run: node scripts/homepage.mjs`); process.exit(1); }
    process.exit(0);
  }
  fs.mkdirSync(path.join(ROOT, 'assets/home'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, DATA), data);
  fs.writeFileSync(path.join(ROOT, HOME), html);
  console.log(`home page: ${list.length} articles; lead ${JSON.parse(read('data/home-picks.json')).lead}`);
}

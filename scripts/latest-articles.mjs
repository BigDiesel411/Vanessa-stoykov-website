// scripts/latest-articles.mjs
//
// Fills the "Latest from Vanessa" row on the home page with the three
// newest articles, by the datePublished in each article's schema.
// Run it whenever an article is published, removed or renamed:
//
//   node scripts/latest-articles.mjs          # rewrite the row
//   node scripts/latest-articles.mjs --check  # exit 1 if the row is out of date
//
// site-guard runs the --check, so a commit that adds a newer article
// without refreshing the home page fails until this script is run.
// It replaces everything between <!-- latest:start --> and <!-- latest:end -->
// in Homepage.dc.html. Then re-run the prerender for Homepage.dc.html.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const HOME = 'Homepage.dc.html';
const COUNT = 3;
// Articles Vanessa doesn't want featured on the home page. The HR guides in
// workplace/ are for employers, so they stay on the Workplace page instead.
const EXCLUDE = new Set(['moneymindset/vale-carla-zampatti.html']);

const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export function latest() {
  const index = JSON.parse(read('search-index.json'));
  const rows = [];
  for (const x of index) {
    if (!x.url.includes('/') || x.url.startsWith('workplace/') || EXCLUDE.has(x.url) || !fs.existsSync(path.join(ROOT, x.url))) continue;
    const s = read(x.url);
    const d = s.match(/"datePublished"\s*:\s*"(\d{4}-\d{2}-\d{2})/);
    const img = s.match(/<meta property="og:image" content="https:\/\/vanessastoykov\.com\.au(\/[^"]+)"/);
    if (!d || !img) continue;
    rows.push({ url: x.url, title: x.title, author: x.author, topic: x.topic, date: d[1], img: img[1] });
  }
  rows.sort((a, b) => b.date.localeCompare(a.date) || a.url.localeCompare(b.url));
  return rows.slice(0, COUNT);
}

export function block(items) {
  const card = (a) => {
    const [y, m, dd] = a.date.split('-').map(Number);
    return `<a href="${esc(a.url)}" style="display:flex;flex-direction:column;background:#FFFFFF;border:1px solid #E4E0DA;border-radius:18px;overflow:hidden;color:#001E60;">
        <span style="display:block;aspect-ratio:16/10;overflow:hidden;background:#F7F5F2;"><img src="${esc(a.img)}" alt="" loading="lazy" width="800" height="500" style="width:100%;height:100%;object-fit:cover;display:block;"></span>
        <span style="display:flex;flex-direction:column;gap:10px;flex:1;padding:22px 22px 24px;">
          <span style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#A8325E;">${esc(a.topic)}</span>
          <span style="font-family:'Bebas Neue',sans-serif;font-size:28px;line-height:1.05;">${esc(a.title)}</span>
          <span style="font-size:14px;color:#5a6a8f;margin-top:auto;">${esc(a.author)} · ${dd} ${MONTHS[m - 1]} ${y}</span>
        </span>
      </a>`;
  };
  return `<!-- latest:start -->
<section aria-label="Latest articles" style="padding:88px 24px 24px;">
  <div style="max-width:1280px;margin:0 auto;">
    <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;margin:0 0 32px;">
      <div>
        <p style="margin:0 0 8px;font-size:13px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#A8325E;">New on the site</p>
        <h2 style="font-family:'Bebas Neue',sans-serif;font-size:clamp(34px,4.2vw,48px);line-height:1.05;color:#001E60;margin:0;">Latest from Vanessa</h2>
      </div>
      <a href="#media" style="font-size:15px;font-weight:700;text-decoration:underline;text-underline-offset:4px;">Search all articles →</a>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:24px;">
      ${items.map(card).join('\n      ')}
    </div>
  </div>
</section>
<!-- latest:end -->`;
}

const RE = /<!-- latest:start -->[\s\S]*?<!-- latest:end -->/;
export function current() { return read(HOME).match(RE)?.[0] ?? null; }

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = block(latest());
  if (process.argv.includes('--check')) {
    if (current() !== want) { console.error(`${HOME}: "Latest from Vanessa" is out of date. Run: node scripts/latest-articles.mjs`); process.exit(1); }
    process.exit(0);
  }
  let s = read(HOME);
  if (RE.test(s)) s = s.replace(RE, want);
  else {
    const anchor = '<section id="media"';
    if (s.split(anchor).length !== 2) throw new Error('home page anchor not found');
    s = s.replace(anchor, want + '\n\n' + anchor);
  }
  fs.writeFileSync(path.join(ROOT, HOME), s);
  console.log('Latest from Vanessa:', latest().map((a) => a.url).join(', '));
}

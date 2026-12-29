// scripts/homepage.mjs
//
// Builds the editorial home page from the published articles:
//   - assets/home/articles.json  (every article, newest first)
//   - the Featured stories (default picks from data/home-picks.json) and
//     Latest articles blocks in Homepage.dc.html
//   - articles.html, the "all articles" page, newest first
//   - the latest three Money Dilemmas episodes under the Money Dilemmas block
//
// Run it whenever an article or episode is published, renamed or removed
// (after `python3 scripts/card-images.py`), then re-run the prerender for
// Homepage.dc.html:
//
//   node scripts/homepage.mjs          # rewrite
//   node scripts/homepage.mjs --check  # exit 1 if anything is out of date
//
// site-guard runs the --check. Vanessa's live featured stories from /editor/
// are applied on top of this by netlify/edge-functions/home-picks.js.
import fs from 'node:fs';
import path from 'node:path';
import { renderAll, renderEpisodes, renderEpisodeCta, inject } from './home-render.mjs';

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
    const full = s.match(/og:image" content="https:\/\/vanessastoykov\.com\.au\/([^"]+)"/)[1];
    // Use the small card version (<name>-card.webp) when there is one.
    const small = full.replace(/\.\w+$/, '-card.webp');
    const i = fs.existsSync(path.join(ROOT, small)) ? small : full;
    const x = clip(unesc(s.match(/og:description" content="([^"]*)"/)[1]), 110);
    return { n, u: f, t, i, x };
  }).sort((a, b) => b.n - a.n).slice(0, 3);
}


// articles.html: every article, newest first, with topic filters. Built from
// an existing article page so the header, footer, tracking and scripts match.
const TEMPLATE = 'careerincome/money-conversations-before-maternity-leave.html';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const escH = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function articlesPage(list) {
  let s = read(TEMPLATE);
  const head = s.slice(0, s.indexOf('<body>'));
  // The All articles page has no form of its own, so Subscribe goes to the home page's.
  const header = s.slice(s.indexOf('<body>'), s.indexOf('<main>')).replaceAll('href="#newsletter"', 'href="../Homepage.dc.html#newsletter"');
  const footer = s.slice(s.indexOf('</main>') + 7).replaceAll('href="#newsletter"', 'href="../Homepage.dc.html#newsletter"');
  const TITLE = 'All Articles | Vanessa Stoykov';
  const DESC = 'Every article from Vanessa Stoykov on money mindset, investing, inheritance, relationships, career and income, property, retirement and more.';
  const URL = 'https://vanessastoykov.com.au/articles';
  let h = head
    .replace(/<title>[^<]*<\/title>/, `<title>${TITLE}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${DESC}">`)
    .replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${URL}">`)
    .replace(/<meta property="og:type" content="article">/, '<meta property="og:type" content="website">')
    .replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="All articles">`)
    .replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${DESC}">`)
    .replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${URL}">`)
    .replace(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="All articles">`)
    .replace(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${DESC}">`)
    .replace(/<meta property="article:[^>]*>\n?/g, '')
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'All articles', url: URL, description: DESC, isPartOf: { '@id': 'https://vanessastoykov.com.au/#website' }, mainEntity: { '@type': 'ItemList', numberOfItems: list.length, itemListElement: list.slice(0, 50).map((a, i) => ({ '@type': 'ListItem', position: i + 1, url: 'https://vanessastoykov.com.au/' + a.u.replace(/\.html$/, '') })) } })}</script>`);
  const root = (x) => x.replace(/(href|src)="\.\.\//g, '$1="');
  const topics = [...new Set(list.map((a) => a.c))].sort();
  const chip = 'font:inherit;font-size:13px;font-weight:700;border:1.5px solid #001E60;border-radius:999px;padding:8px 14px;cursor:pointer;';
  const items = list.map((a) => {
    const [y, m, d] = a.d.slice(0, 10).split('-').map(Number);
    return `<li data-topic="${escH(a.c)}" style="list-style:none;border-bottom:1px solid #E4E0DA;"><a href="${escH(a.u)}" style="display:grid;grid-template-columns:150px minmax(0,1fr);gap:20px;align-items:start;padding:20px 0;color:#001E60;">
        <span style="display:block;aspect-ratio:16/10;border-radius:10px;overflow:hidden;background:#F7F5F2;"><img src="${escH(a.i)}" alt="" width="640" height="360" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:cover;display:block;"></span>
        <span style="display:flex;flex-direction:column;gap:6px;min-width:0;"><span style="font-size:11px;font-weight:700;letter-spacing:0.09em;text-transform:uppercase;color:#A8325E;">${escH(a.c)}</span><span style="font-family:'Bebas Neue',sans-serif;font-size:24px;line-height:1.04;">${escH(a.t)}</span><span style="font-size:14px;line-height:1.5;color:#5a6a8f;">${escH(a.x)}</span><span style="font-size:12px;color:#5a6a8f;">${escH(a.a)} · ${d} ${MONTHS[m - 1]} ${y}</span></span>
      </a></li>`;
  }).join('\n      ');
  const main = `<main>
  <section style="max-width:900px;margin:0 auto;padding:48px 24px 72px;">
    <h1 style="font-family:'Bebas Neue',sans-serif;font-size:clamp(40px,5vw,60px);line-height:1;color:#001E60;margin:0 0 12px;font-weight:400;">All articles</h1>
    <p style="font-size:16px;line-height:1.6;color:#33456f;margin:0 0 24px;">${list.length} articles on the money decisions that shape our lives. Choose a topic to narrow the list.</p>
    <div id="topic-filter" role="group" aria-label="Filter by topic" style="display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px;">
      <button type="button" data-t="" aria-pressed="true" style="${chip}background:#001E60;color:#FFFFFF;">All</button>
      ${topics.map((t) => `<button type="button" data-t="${escH(t)}" aria-pressed="false" style="${chip}background:#FFFFFF;color:#001E60;">${escH(t)}</button>`).join('\n      ')}
    </div>
    <ul id="article-list" style="margin:0;padding:0;">
      ${items}
    </ul>
    <script>
      (function () {
        var f = document.getElementById('topic-filter'), items = document.querySelectorAll('#article-list li');
        function apply(t) {
          items.forEach(function (li) { li.style.display = !t || li.getAttribute('data-topic') === t ? '' : 'none'; });
          f.querySelectorAll('button').forEach(function (b) { var on = b.getAttribute('data-t') === t; b.setAttribute('aria-pressed', on); b.style.background = on ? '#001E60' : '#FFFFFF'; b.style.color = on ? '#FFFFFF' : '#001E60'; });
        }
        f.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; var t = b.getAttribute('data-t'); apply(t); try { history.replaceState(null, '', t ? '#' + encodeURIComponent(t) : location.pathname); } catch (err) {} });
        if (location.hash) apply(decodeURIComponent(location.hash.slice(1)));
      })();
    </script>
  </section>
</main>`;
  return root(h) + root(header) + main + root(footer);
}

export function build() {
  const list = articles();
  const missing = list.filter((a) => !fs.existsSync(path.join(ROOT, a.i))).map((a) => a.i);
  const picks = JSON.parse(read('data/home-picks.json'));
  const eps = episodes();
  const blocks = { ...renderAll(list, picks), episodes: renderEpisodes(eps), mdcta: renderEpisodeCta(eps[0]) };
  return { list, missing, html: inject(read(HOME), blocks), data: JSON.stringify(list) + '\n', page: articlesPage(list) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { list, missing, html, data, page } = build();
  if (missing.length) { console.error(`Missing card images (run: python3 scripts/card-images.py):\n  ${missing.join('\n  ')}`); process.exit(1); }
  if (process.argv.includes('--check')) {
    const stale = [];
    if (read(HOME) !== html) stale.push(HOME);
    if (!fs.existsSync(path.join(ROOT, DATA)) || read(DATA) !== data) stale.push(DATA);
    if (!fs.existsSync(path.join(ROOT, 'articles.html')) || read('articles.html') !== page) stale.push('articles.html');
    if (stale.length) { console.error(`Home page out of date (${stale.join(', ')}). Run: node scripts/homepage.mjs`); process.exit(1); }
    process.exit(0);
  }
  fs.mkdirSync(path.join(ROOT, 'assets/home'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, DATA), data);
  fs.writeFileSync(path.join(ROOT, HOME), html);
  fs.writeFileSync(path.join(ROOT, 'articles.html'), page);
  console.log(`home page: ${list.length} articles`);
}

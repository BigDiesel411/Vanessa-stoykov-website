// scripts/related-articles.mjs
//
// Adds (or refreshes) a "Forward to a friend" box and a "Keep reading" block of 3 related articles near the
// end of every article page, just above the "Resources / Find an adviser"
// block. Run it again whenever articles are added, removed or renamed:
//
//   node scripts/related-articles.mjs
//
// How articles are chosen: other articles from the same topic, in the order
// the topic page lists them (newest first), then articles from other
// topics if a topic has fewer than 3. Titles come from search-index.json;
// thumbnails from the topic page listing (falling back to the article's
// og:image). Safe to re-run: it replaces everything between the
// <!-- related:start --> and <!-- related:end --> markers.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SITE = 'https://vanessastoykov.com.au/';
const COUNT = 3;
const TOPIC_PAGES = {
  'Adult Children': 'Topic-AdultChildren.dc.html', 'Ageing Parents': 'Topic-AgeingParents.dc.html',
  'Career & Income': 'Topic-CareerIncome.dc.html', 'Divorce': 'divorce/Topic-Divorce.dc.html',
  'Inheritance': 'inheritance/Topic-Inheritance.dc.html', 'Investing': 'Topic-Investing.dc.html',
  'Money Mindset': 'Topic-MoneyMindset.dc.html', 'Property': 'Topic-Property.dc.html',
  'Relationships': 'Topic-Relationships.dc.html', 'Retirement': 'Topic-Retirement.dc.html'
};

const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unesc = (s) => String(s).replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');

const index = JSON.parse(read('search-index.json')).filter((x) => x.url.includes('/') && fs.existsSync(path.join(ROOT, x.url)));
const byUrl = new Map(index.map((x) => [x.url, x]));

// Topic order + thumbnails from each topic page (paths there are relative to the topic page).
const order = new Map();   // url -> position on its topic page
const thumbs = new Map();  // url -> site-root-relative image path
for (const [topic, page] of Object.entries(TOPIC_PAGES)) {
  if (!fs.existsSync(path.join(ROOT, page))) continue;
  const html = read(page);
  const base = path.posix.dirname(page);
  const re = /<a href="([^"#]+\.html)"[^>]*>((?:(?!<\/a>)[\s\S])*?)<\/a>/g;
  let m, i = 0;
  while ((m = re.exec(html))) {
    const url = path.posix.normalize(path.posix.join(base, m[1]));
    if (!byUrl.has(url)) continue;
    if (!order.has(url)) order.set(url, i++);
    const img = m[2].match(/<img[^>]*src="([^"]+)"/);
    if (img && !thumbs.has(url) && !/^https?:|^data:/.test(img[1])) thumbs.set(url, path.posix.normalize(path.posix.join(base, img[1])));
  }
}

function imageFor(url) {
  if (thumbs.has(url)) return thumbs.get(url);
  const og = read(url).match(/<meta property="og:image" content="([^"]+)"/);
  if (og && og[1].startsWith(SITE)) return decodeURIComponent(og[1].slice(SITE.length));
  return '';
}

function pick(self) {
  const me = byUrl.get(self);
  const same = index.filter((x) => x.url !== self && x.topic === me.topic)
    .sort((a, b) => (order.get(a.url) ?? 999) - (order.get(b.url) ?? 999));
  const others = index.filter((x) => x.url !== self && x.topic !== me.topic)
    .sort((a, b) => (order.get(a.url) ?? 999) - (order.get(b.url) ?? 999));
  return [...same, ...others].slice(0, COUNT);
}


// "Forward to a friend" box that sits just above "Keep reading" on every article.
function forward(self) {
  const me = byUrl.get(self);
  const title = unesc(me.title);
  const url = me.canonical || SITE + self.replace(/\.html$/, '');
  const mail = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`I thought you'd find this worth reading:\n\n${title}\n${url}`)}`;
  const wa = `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`;
  const btn = 'display:inline-flex;align-items:center;gap:8px;padding:12px 20px;border-radius:999px;font-size:14px;font-weight:700;text-decoration:none;cursor:pointer;font-family:inherit;line-height:1;';
  return `<section data-forward="1" aria-label="Forward to a friend" style="margin-top:48px;background:#001E60;border-radius:18px;padding:26px 28px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:18px;">
      <div>
        <div style="font-size:12px;font-weight:700;letter-spacing:0.12em;color:#FFB81C;margin-bottom:6px;">FORWARD TO A FRIEND</div>
        <div style="font-family:'Bebas Neue',sans-serif;font-size:28px;line-height:1.05;color:#FFFFFF;">Know someone who needs to read this?</div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:10px;">
        <a data-fwd="email" href="${esc(mail)}" style="${btn}background:#FFB81C;color:#001E60;">Email it</a>
        <a data-fwd="whatsapp" href="${esc(wa)}" target="_blank" rel="noopener" style="${btn}background:#FFFFFF;color:#001E60;">WhatsApp</a>
        <button type="button" data-fwd="copy" data-url="${esc(url)}" style="${btn}background:transparent;color:#FFFFFF;border:1.5px solid rgba(255,255,255,0.6);">Copy link</button>
      </div>
      <script>
        (function () {
          var box = document.currentScript.parentNode;
          box.addEventListener('click', function (e) {
            var el = e.target.closest('[data-fwd]'); if (!el) return;
            var how = el.getAttribute('data-fwd');
            try { if (window.gtag) window.gtag('event', 'share', { method: how, content_type: 'article', item_id: location.pathname }); } catch (err) {}
            if (how !== 'copy') return;
            var url = el.getAttribute('data-url');
            var done = function () { el.textContent = 'Link copied'; setTimeout(function () { el.textContent = 'Copy link'; }, 2500); };
            if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { window.prompt('Copy this link:', url); });
            else window.prompt('Copy this link:', url);
          });
        })();
      </script>
    </section>
    `;
}

function block(self) {
  const cards = pick(self).map((x) => {
    const href = path.posix.relative(path.posix.dirname(self), x.url);
    const img = imageFor(x.url);
    const src = img ? path.posix.relative(path.posix.dirname(self), img) : '';
    const title = esc(unesc(x.title));
    return `        <a class="vs-rel-card" href="${esc(href)}" style="display:flex;flex-direction:column;text-decoration:none;color:#001E60;">
          <div class="vs-rel-img" style="aspect-ratio:16/10;border-radius:12px;overflow:hidden;background:#F7F5F2;margin-bottom:12px;">${src ? `<img src="${esc(encodeURI(src))}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover;display:block;">` : ''}</div>
          <div><div style="font-size:11px;font-weight:700;letter-spacing:0.08em;color:#A8325E;margin-bottom:6px;">${esc(x.topic.toUpperCase())}</div>
          <div class="vs-rel-title" style="font-size:16px;font-weight:700;line-height:1.35;">${title}</div></div>
        </a>`;
  }).join('\n');
  return `<!-- related:start (generated by scripts/related-articles.mjs; edit that, not this) -->
    ${forward(self)}<nav aria-label="Keep reading" style="margin-top:48px;padding-top:32px;border-top:1px solid #D7D2CB;">
      <style>
        .vs-rel-card:hover .vs-rel-title, .vs-rel-card:focus-visible { text-decoration: underline; }
        .vs-rel-card:focus-visible { outline: 3px solid #FFB81C; outline-offset: 4px; border-radius: 12px; }
        @media (max-width: 560px) {
          .vs-rel-card { flex-direction: row !important; align-items: center; gap: 16px; }
          .vs-rel-img { flex: 0 0 112px; aspect-ratio: 4/3 !important; margin-bottom: 0 !important; }
        }
      </style>
      <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;color:#5a6a8f;margin-bottom:6px;">KEEP READING</div>
      <h2 style="font-family:'Bebas Neue',sans-serif;font-size:28px;line-height:1.1;color:#001E60;margin:0 0 20px;font-weight:400;">More from Vanessa</h2>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:24px 24px;">
${cards}
      </div>
    </nav>
    <!-- related:end -->
    `;
}

let changed = 0;
for (const x of index) {
  const file = path.join(ROOT, x.url);
  let html = fs.readFileSync(file, 'utf8');
  const before = html;
  html = html.replace(/<!-- related:start[\s\S]*?<!-- related:end -->\s*/g, '');
  const at = html.indexOf('<div data-resources-block="1"');
  if (at === -1) { console.warn('no resources block:', x.url); continue; }
  html = html.slice(0, at) + block(x.url) + html.slice(at);
  // The adviser block sits right after; give it the same top spacing.
  if (html !== before) { fs.writeFileSync(file, html); changed++; }
}
console.log(`related articles: ${changed} of ${index.length} article pages updated`);

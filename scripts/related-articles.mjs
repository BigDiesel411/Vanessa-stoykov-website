// scripts/related-articles.mjs
//
// Adds (or refreshes) a small "Share" bar straight after the article text
// (above any "Listen" box or newsletter form), and a "Keep reading" block of
// 3 related articles just above the "Resources / Find an adviser" block. Run it again whenever articles are added, removed or renamed:
//
//   node scripts/related-articles.mjs
//
// How articles are chosen: other articles from the same topic, in the order
// the topic page lists them (newest first), then articles from other
// topics if a topic has fewer than 3. Titles come from search-index.json;
// thumbnails from the topic page listing (falling back to the article's
// og:image). Safe to re-run: it replaces everything between the
// <!-- related:start --> and <!-- related:end --> markers, and between
// <!-- share:start --> and <!-- share:end -->.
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


// Small "Share" bar (Facebook, X, LinkedIn, WhatsApp, email, copy link) that
// sits straight after the article text, above the newsletter form.
function share(self) {
  const me = byUrl.get(self);
  const title = unesc(me.title);
  const url = me.canonical || SITE + self.replace(/\.html$/, '');
  const u = encodeURIComponent(url), t = encodeURIComponent(title);
  const links = [
    ['facebook', 'Share on Facebook', `https://www.facebook.com/sharer/sharer.php?u=${u}`, '<path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5H16.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21h3z"/>'],
    ['x', 'Share on X', `https://twitter.com/intent/tweet?text=${t}&url=${u}`, '<path d="M17.8 3.5h2.9l-6.4 7.3 7.5 9.9h-5.9l-4.6-6-5.3 6H3.1l6.8-7.8L2.7 3.5h6l4.2 5.5 4.9-5.5zm-1 15.5h1.6L7.3 5.1H5.6L16.8 19z"/>'],
    ['linkedin', 'Share on LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${u}`, '<path d="M6.9 8.8H3.7V20h3.2V8.8zM5.3 3.8a1.9 1.9 0 100 3.8 1.9 1.9 0 000-3.8zM20.3 13.6c0-3-1.6-5-4.4-5-1.6 0-2.6.9-3 1.6V8.8H9.8V20H13v-5.6c0-1.5.3-2.9 2.1-2.9 1.8 0 1.9 1.7 1.9 3V20h3.3v-6.4z"/>'],
    ['whatsapp', 'Share on WhatsApp', `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`, '<path d="M12 3.2a8.7 8.7 0 00-7.5 13.1L3.3 20.8l4.6-1.2A8.7 8.7 0 1012 3.2zm0 15.9c-1.3 0-2.6-.4-3.7-1l-.3-.2-2.7.7.7-2.6-.2-.3a7.2 7.2 0 1113.4-3.8A7.2 7.2 0 0112 19.1zm4-5.4c-.2-.1-1.3-.6-1.5-.7s-.3-.1-.5.1l-.7.8c-.1.2-.3.2-.5.1a5.9 5.9 0 01-2.9-2.6c-.2-.4.2-.4.6-1.2.1-.1 0-.3 0-.4l-.7-1.6c-.2-.4-.4-.4-.5-.4h-.4c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 1.9s.8 2.2.9 2.3c.1.2 1.6 2.5 4 3.5 1.5.6 2 .7 2.8.6.4-.1 1.3-.6 1.5-1.1.2-.5.2-1 .1-1.1l-.3-.2z"/>'],
    ['email', 'Share by email', `mailto:?subject=${t}&body=${encodeURIComponent(`I thought you'd find this worth reading:\n\n${title}\n${url}`)}`, '<path d="M3.5 5.5h17a1 1 0 011 1v11a1 1 0 01-1 1h-17a1 1 0 01-1-1v-11a1 1 0 011-1zm1 2.1v9.4h15V7.6l-7.5 5.2-7.5-5.2zm1.7-.6L12 11l5.8-4H6.2z"/>'],
  ];
  const ic = 'display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:50%;background:#001E60;color:#FFFFFF;border:0;padding:0;cursor:pointer;text-decoration:none;';
  const svg = (d) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${d}</svg>`;
  const items = links.map(([k, label, href, d]) =>
    `<a data-share="${k}" href="${esc(href)}"${k === 'email' ? '' : ' target="_blank" rel="noopener"'} aria-label="${label}" title="${label}" style="${ic}">${svg(d)}</a>`).join('\n        ');
  return `<div data-share-bar="1" style="margin-top:40px;padding:16px 0;border-top:1px solid #D7D2CB;border-bottom:1px solid #D7D2CB;display:flex;flex-wrap:wrap;align-items:center;gap:10px;">
      <span style="font-size:12px;font-weight:700;letter-spacing:0.12em;color:#001E60;margin-right:6px;">SHARE</span>
        ${items}
        <button type="button" data-share="copy" data-url="${esc(url)}" aria-label="Copy link" title="Copy link" style="${ic}">${svg('<path d="M3.9 12c0-1.7 1.4-3.1 3.1-3.1h4V7H7a5 5 0 000 10h4v-1.9H7c-1.7 0-3.1-1.4-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.7 0 3.1 1.4 3.1 3.1s-1.4 3.1-3.1 3.1h-4V17h4a5 5 0 000-10z"/>')}</button>
        <span data-share-msg role="status" style="font-size:13px;color:#5a6a8f;"></span>
      <script>
        (function () {
          var bar = document.currentScript.parentNode;
          bar.addEventListener('click', function (e) {
            var el = e.target.closest('[data-share]'); if (!el) return;
            var how = el.getAttribute('data-share');
            try { if (window.gtag) window.gtag('event', 'share', { method: how, content_type: 'article', item_id: location.pathname }); } catch (err) {}
            if (how !== 'copy') return;
            var url = el.getAttribute('data-url'), msg = bar.querySelector('[data-share-msg]');
            var done = function () { msg.textContent = 'Link copied'; setTimeout(function () { msg.textContent = ''; }, 2500); };
            if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { window.prompt('Copy this link:', url); });
            else window.prompt('Copy this link:', url);
          });
        })();
      </script>
    </div>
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
    <nav aria-label="Keep reading" style="margin-top:36px;">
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

// Where the article itself ends: the first promotional block (call-to-action
// box or newsletter form), or "Keep reading" if there is none.
function articleEnd(html) {
  const spots = [html.indexOf('<!-- related:start'), html.indexOf('<div data-cta-block="1"'), html.indexOf('<!-- nextstep:start')];
  const button = html.indexOf('>SIGN ME UP<');
  if (button > -1) spots.push(html.lastIndexOf('<aside', button));
  const at = Math.min(...spots.filter((i) => i > -1));
  return html.lastIndexOf('\n', at) + 1;
}

let changed = 0;
for (const x of index) {
  const file = path.join(ROOT, x.url);
  let html = fs.readFileSync(file, 'utf8');
  const before = html;
  html = html.replace(/<!-- related:start[\s\S]*?<!-- related:end -->\s*/g, '');
  html = html.replace(/[ \t]*<!-- share:start[\s\S]*?<!-- share:end -->\n*/g, '');
  const at = html.indexOf('<div data-resources-block="1"');
  if (at === -1) { console.warn('no resources block:', x.url); continue; }
  html = html.slice(0, at) + block(x.url) + html.slice(at);
  const end = articleEnd(html);
  html = html.slice(0, end) + `    <!-- share:start (generated by scripts/related-articles.mjs; edit that, not this) -->\n    ${share(x.url).trimEnd()}\n    <!-- share:end -->\n\n` + html.slice(end);
  // The adviser block sits right after; give it the same top spacing.
  if (html !== before) { fs.writeFileSync(file, html); changed++; }
}
console.log(`related articles: ${changed} of ${index.length} article pages updated`);

// scripts/home-render.mjs
//
// Builds the editorial blocks of the home page (Featured stories and Latest
// articles) from the article list and Vanessa's picks. Pure functions with no
// Node or browser APIs, so the same code runs in scripts/homepage.mjs (when
// the site is committed) and in netlify/edge-functions/home-picks.js (when
// she changes her featured stories in the editor at /editor/). Editor's Picks
// and topic-section renderers are kept but not currently on the page.

export const TOPIC_PAGES = {
  'Money Mindset': 'Topic-MoneyMindset.dc.html',
  'Investing': 'Topic-Investing.dc.html',
  'Inheritance': 'inheritance/Topic-Inheritance.dc.html',
  'Relationships': 'Topic-Relationships.dc.html',
  'Career & Income': 'Topic-CareerIncome.dc.html',
  'Ageing Parents': 'Topic-AgeingParents.dc.html',
  'Divorce': 'divorce/Topic-Divorce.dc.html',
  'Property': 'Topic-Property.dc.html',
  'Adult Children': 'Topic-AdultChildren.dc.html',
  'Retirement': 'Topic-Retirement.dc.html',
};
export const LATEST_COUNT = 8;
export const FEATURED_COUNT = 3;
export const SECTION_COUNT = 3;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const date = (d) => { const [y, m, dd] = d.slice(0, 10).split('-').map(Number); return `${dd} ${MONTHS[m - 1]} ${y}`; };
const label = (a) => `<span class="hm-cat">${esc(a.c)}</span>`;
const byline = (a) => `<span class="hm-by">${esc(a.a)} · ${date(a.d)}</span>`;
const img = (a, eager) => `<img src="/${esc(a.i)}" alt="" width="640" height="360"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;

// Works out which article goes where, so no article appears twice in the
// top stories, latest, Editor's Picks or topic sections.
export function arrange(articles, picks) {
  const byUrl = new Map(articles.map((a) => [a.u, a]));
  const used = new Set();
  const take = (u) => { const a = byUrl.get(u); if (!a || used.has(u)) return null; used.add(u); return a; };
  const fill = (list, n) => { for (const a of articles) { if (list.length >= n) break; if (!used.has(a.u)) { used.add(a.u); list.push(a); } } return list; };

  const lead = take(picks?.lead) || fill([], 1)[0];
  const featured = (picks?.featured || []).map(take).filter(Boolean).slice(0, FEATURED_COUNT);
  const chosenPicks = []; // Editor's Picks are not on the page at the moment
  fill(featured, FEATURED_COUNT);
  const latest = fill([], LATEST_COUNT);
  const sections = Object.keys(TOPIC_PAGES).map((topic) => {
    const list = [];
    for (const a of articles) { if (list.length >= SECTION_COUNT) break; if (a.c === topic && !used.has(a.u)) { used.add(a.u); list.push(a); } }
    // A small topic may have nothing left after the blocks above; show its newest anyway.
    if (!list.length) list.push(...articles.filter((a) => a.c === topic).slice(0, SECTION_COUNT));
    return { topic, page: TOPIC_PAGES[topic], list };
  }).filter((s) => s.list.length);
  return { lead, featured, picks: chosenPicks, latest, sections };
}

export function renderTop({ lead, featured }) {
  return `<section class="hm-top" aria-label="Featured stories">
  <div class="hm-wrap">
    <div class="hm-head"><h2 class="hm-h2">Featured stories</h2></div>
    <div class="hm-top-grid">
      <a class="hm-lead" href="/${esc(lead.u)}">
        <span class="hm-lead-img">${img(lead, true)}</span>
        <span class="hm-lead-body">${label(lead)}<span class="hm-lead-title">${esc(lead.t)}</span><span class="hm-lead-x">${esc(lead.x)}</span>${byline(lead)}</span>
      </a>
      <div class="hm-feat">
        ${featured.map((a) => `<a class="hm-row" href="/${esc(a.u)}"><span class="hm-row-img">${img(a)}</span><span class="hm-row-body">${label(a)}<span class="hm-row-title">${esc(a.t)}</span>${byline(a)}</span></a>`).join('\n        ')}
      </div>
    </div>
  </div>
</section>`;
}

export function renderLatest({ latest }) {
  return `<section class="hm-latest" id="latest" aria-label="Latest articles" style="scroll-margin-top:24px;">
  <div class="hm-wrap">
    <div class="hm-head"><h2 class="hm-h2">Latest articles</h2><span class="hm-head-links"><a class="hm-more" href="#newsletter">Get new articles by email</a><a class="hm-more" href="/articles.html">View all articles →</a></span></div>
    <nav class="hm-topics" aria-label="Browse by topic">
      ${Object.entries(TOPIC_PAGES).map(([t, href]) => `<a href="/${esc(href)}">${esc(t)}</a>`).join('')}
    </nav>
    <div class="hm-grid">
      ${latest.map((a) => `<a class="hm-card" href="/${esc(a.u)}"><span class="hm-card-img">${img(a)}</span><span class="hm-card-body">${label(a)}<span class="hm-card-title">${esc(a.t)}</span>${byline(a)}</span></a>`).join('\n      ')}
    </div>
    <button type="button" class="hm-loadmore" data-loadmore="1">Load more articles</button>
  </div>
</section>`;
}

export function renderPicks({ picks }) {
  if (!picks.length) return '<!-- no Editor\'s Picks chosen -->';
  return `<section class="hm-picks" aria-label="Editor's Picks">
  <div class="hm-wrap">
    <div class="hm-head"><div><p class="hm-kicker">Chosen by Vanessa</p><h2 class="hm-h2">Editor’s Picks</h2></div></div>
    <div class="hm-grid hm-grid-picks">
      ${picks.map((a) => `<a class="hm-card hm-card-pick" href="/${esc(a.u)}"><span class="hm-card-img">${img(a)}</span><span class="hm-card-body">${label(a)}<span class="hm-card-title">${esc(a.t)}</span><span class="hm-card-x">${esc(a.x)}</span></span></a>`).join('\n      ')}
    </div>
  </div>
</section>`;
}

export function renderSections({ sections }) {
  return `<section class="hm-sections" aria-label="Browse by topic">
  <div class="hm-wrap">
    <div class="hm-head"><h2 class="hm-h2">More from each topic</h2></div>
    <div class="hm-secgrid">
      ${sections.map(({ topic, page, list }) => {
        const [first, ...rest] = list;
        return `<div class="hm-sec">
        <a class="hm-sec-name" href="/${esc(page)}">${esc(topic)} <span aria-hidden="true">→</span></a>
        <a class="hm-sec-first" href="/${esc(first.u)}"><span class="hm-row-img">${img(first)}</span><span class="hm-sec-title">${esc(first.t)}</span></a>
        ${rest.map((a) => `<a class="hm-sec-link" href="/${esc(a.u)}">${esc(a.t)}</a>`).join('\n        ')}
      </div>`;
      }).join('\n      ')}
    </div>
  </div>
</section>`;
}

export function renderEpisodeCta(ep) {
  return `<a href="${esc(ep.u)}" style="display:inline-flex;align-items:center;gap:12px;background:#FFB81C;color:#001E60;padding:18px 32px;border-radius:999px;font-size:14px;font-weight:800;letter-spacing:0.08em;">
          <svg viewBox="0 0 24 24" style="width:15px;height:15px;" fill="#001E60" aria-hidden="true"><path d="M8 5v14l11-7z"></path></svg>
          WATCH THE LATEST EPISODE
        </a>`;
}

export function renderEpisodes(episodes) {
  return `<div class="hm-eps">
      ${episodes.map((e) => `<a class="hm-ep" href="/${esc(e.u)}"><span class="hm-ep-img"><img src="/${esc(e.i)}" alt="" width="640" height="360" loading="lazy" decoding="async"></span><span class="hm-ep-body"><span class="hm-ep-n">Episode ${e.n}</span><span class="hm-ep-title">${esc(e.t)}</span><span class="hm-ep-x">${esc(e.x)}</span></span></a>`).join('\n      ')}
    </div>`;
}

// The pick-dependent blocks on the page (renderPicks and renderSections are
// kept for later but not currently shown), keyed by the marker name used in Homepage.dc.html.
export function renderAll(articles, picks) {
  const r = arrange(articles, picks);
  return { top: renderTop(r), latest: renderLatest(r) };
}

// Replaces <!-- home:NAME:start --> … <!-- home:NAME:end --> in an HTML string.
export function inject(html, blocks) {
  let out = html;
  for (const [name, body] of Object.entries(blocks)) {
    const re = new RegExp(`<!-- home:${name}:start -->[\\s\\S]*?<!-- home:${name}:end -->`);
    out = out.replace(re, () => `<!-- home:${name}:start -->\n${body}\n<!-- home:${name}:end -->`);
  }
  return out;
}

// Keeps only well-formed article paths that exist in the list.
export function cleanPicks(input, articles) {
  const ok = new Set(articles.map((a) => a.u));
  const one = (u) => (typeof u === 'string' && ok.has(u) ? u : null);
  const many = (l) => (Array.isArray(l) ? [...new Set(l.map(one).filter(Boolean))].slice(0, 4) : []);
  return { lead: one(input?.lead), featured: many(input?.featured), picks: many(input?.picks) };
}

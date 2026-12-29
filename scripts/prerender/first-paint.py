#!/usr/bin/env python3
"""Shows the top of each x-dc page as soon as the HTML arrives.

x-dc pages are drawn by JavaScript, so visitors used to see a white screen until
React had downloaded and run. This saves the finished top-of-page (HTML plus only
the CSS it needs) into <div id="dc-first-paint">. It is kept in a shadow root so
page scripts never see it, and is removed once the real page has drawn beneath it.
It also moves the script block out of <head>, where it held up the first paint.

Re-run after changing the top of a page (repo root, with a server on 8765):
    python3 -m http.server 8765 &
    python3 scripts/prerender/first-paint.py            # every page
    python3 scripts/prerender/first-paint.py About.dc.html
"""
import hashlib, os, re, subprocess, sys
from playwright.sync_api import sync_playwright

SKIP = {'StyleGuide.dc.html', 'SearchResults.dc.html', 'GuideOffer.dc.html'}  # internal, depends on the search, redirect-style page
BREAK = 1024  # the home page's isMobile breakpoint

HEAD = ('<!-- first-paint:head --><style>html.dc-js x-dc{display:none}html:not(.dc-js) #dc-first-paint{display:none}'
        'body{margin:0}#dc-first-paint{position:absolute;top:0;left:0;width:100%;z-index:50}</style>'
        '{fonts}<!-- /first-paint:head -->\n')
SWAP = """<script>(function(){var h=document.getElementById("dc-first-paint");if(!h)return;if(!h.shadowRoot){h.remove();return}
[].forEach.call(h.shadowRoot.querySelectorAll("[data-from]"),function(e){var d=new Date().toLocaleDateString("en-CA",{timeZone:"Australia/Sydney"});e.hidden=d<e.dataset.from||d>e.dataset.to});
var seen=0,t=setInterval(function(){var r=document.getElementById("dc-root");if(!r||!r.querySelector("h1,h2,header"))return;seen=seen||Date.now();
var css=[].every.call(document.querySelectorAll('link[rel="stylesheet"]'),function(l){return l.sheet||l.href.indexOf(location.origin)!==0});
var img=[].every.call(r.querySelectorAll("img"),function(i){var b=i.getBoundingClientRect();return i.complete||!b.width||b.top>innerHeight||b.left>innerWidth||b.right<0});
if((css&&img)||Date.now()-seen>2500){clearInterval(t);requestAnimationFrame(function(){requestAnimationFrame(function(){h.remove()})})}},50)})();</script>"""

JS = r"""
(fold) => {
  const root = document.getElementById('dc-root');
  const drop = 'script,noscript,iframe,template,style,link,.hm-top';
  const matchable = [];
  function walk(n) {
    if (n.nodeType === 3) return document.createTextNode(n.textContent);
    if (n.nodeType !== 1 || n.matches(drop)) return null;
    const p = n.parentElement, r = n.getBoundingClientRect();
    if (n !== root && r.height && r.top + scrollY > fold && getComputedStyle(p).display.match(/^(block|contents)$/)) return null;
    const e = n.cloneNode(false);
    [...e.attributes].forEach(a => { if (/^(data-dc|on|loading$|autoplay$)/.test(a.name)) e.removeAttribute(a.name); });
    if (e.matches('form,input,button,select,textarea')) { e.setAttribute('tabindex', '-1'); e.style.pointerEvents = 'none'; }
    if (e.tagName === 'VIDEO') e.setAttribute('preload', 'none');
    if (n.matches('[data-ww-campaign],[data-ww-campaign-line]') && window.WW_CAMPAIGN) { e.setAttribute('data-from', WW_CAMPAIGN.from); e.setAttribute('data-to', WW_CAMPAIGN.to); }
    matchable.push(n);
    n.childNodes.forEach(c => { const k = walk(c); if (k) e.appendChild(k); });
    return e;
  }
  const html = walk(root).outerHTML;
  matchable.push(document.documentElement, document.body);
  const anims = new Set();
  const uses = sel => { const s = sel.replace(/::?(hover|focus-visible|focus-within|focus|active|visited|before|after|placeholder|selection|marker|-webkit-[\w-]+|-moz-[\w-]+)/g, '');
    return s.split(',').some(x => { x = x.trim(); try { return matchable.some(m => m.matches(x || '*')); } catch (e) { return false; } }); };
  const fix = sel => sel.replace(/(^|[\s,>+~(])(html|:root)(?![\w-])/g, '$1.fp-html').replace(/(^|[\s,>+~(])body(?![\w-])/g, '$1.fp-body');
  function rules(list) { let o = '';
    for (const r of list) {
      if (r.type === 1) { const sel = r.selectorText.split(/,(?![^(]*\))/).filter(x => !/::selection|:hover|:focus|:active/.test(x)).join(','); if (sel && uses(sel)) o += fix(sel) + '{' + r.style.cssText + '}'; }
      else if (r.type === 4) { if (/print/.test(r.conditionText)) continue; const i = rules(r.cssRules); if (i) o += '@media ' + r.conditionText + '{' + i + '}'; }
      else if (r.type === 12) { const i = rules(r.cssRules); if (i) o += '@supports ' + r.conditionText + '{' + i + '}'; }
      else if (r.type === 7) anims.add(r);
    } return o; }
  let css = '';
  for (const s of document.styleSheets) { let l; try { l = s.cssRules; } catch (e) { continue; } if (s.ownerNode && s.ownerNode.closest('body') ) {} css += rules(l); }
  for (const k of anims) if (css.includes(k.name) || html.includes(k.name)) css += k.cssText;
  const fonts = [...document.querySelectorAll('link[href*="fonts.googleapis.com/css"]')].map(l => l.getAttribute('href'));
  return { html, css, cls: document.documentElement.className, fonts: [...new Set(fonts)], h: root.scrollHeight };
}
"""

def content_hash(s):
    """Fingerprint of the page source, ignoring the home page's article lists."""
    x = s[s.index('<x-dc>'):]
    x = re.sub(r'<!-- home:(\w+):start -->.*?<!-- home:\1:end -->', '', x, flags=re.S)
    return hashlib.sha256(x.encode()).hexdigest()[:12]

def strip(s):
    s = re.sub(r'<!-- first-paint:head -->.*?<!-- /first-paint:head -->\n?', '', s, flags=re.S)
    return re.sub(r'<div id="dc-first-paint".*?<!-- /dc-first-paint -->\n?', '', s, flags=re.S)

def move_scripts(s):
    """Move support.js + analytics + tag scripts, in the same order, to <body>."""
    if '<!-- page-scripts -->' in s: return s
    m = re.search(r'(?:<link rel="preload" href="/vendor/[^>]*>\s*)*(<script src="[^"]*support\.js"></script>.*?px\.ads\.linkedin\.com.*?</noscript>\n?)', s, re.S)
    assert m and m.end() < s.index('</head>')
    block = m.group(1)
    s = s[:m.start(1)] + s[m.end(1):]
    return re.sub(r'(<body[^>]*>\n?)', lambda b: b.group(1) + '<!-- page-scripts -->\n' + block + '<!-- /page-scripts -->\n', s, count=1)

def main():
    pages = sys.argv[1:] or [p for p in subprocess.run(
        ['git', 'grep', '-lE', r'<script src="[^"]*support\.js"', '--', '*.html'], capture_output=True, text=True).stdout.split('\n') if p]
    with sync_playwright() as p:
        b = p.chromium.launch()
        for f in pages:
            if f in SKIP: continue
            s = strip(open(f, encoding='utf-8').read())
            s = move_scripts(s)
            open(f, 'w', encoding='utf-8').write(s)
            snaps = []
            for w, h, fold in ((1280, 900, 1000), (390, 844, 950)):
                pg = b.new_page(viewport={'width': w, 'height': h}, reduced_motion='no-preference')
                pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith('http://localhost:8765') else r.abort())
                pg.goto('http://localhost:8765/' + f, wait_until='load')
                pg.wait_for_selector('#dc-root h1, #dc-root h2, #dc-root header', state='attached', timeout=20000)
                pg.wait_for_timeout(1200)
                snaps.append(pg.evaluate(JS, fold)); pg.close()
            d, m = snaps
            css = d['css'] + ('' if m['css'] == d['css'] else m['css'])
            def wrap(x, c): return f'<div class="fp-html {x["cls"]} {c}"><div class="fp-body">{x["html"]}</div></div>'
            if d['html'] == m['html']: body = wrap(d, '')
            else:
                css += f'@media (max-width:{BREAK}px){{.fp-d{{display:none}}}}@media (min-width:{BREAK+0.02}px){{.fp-m{{display:none}}}}'
                body = wrap(d, 'fp-d') + wrap(m, 'fp-m')
            assert '</template' not in body and '</style' not in css, f
            fp = (f'<div id="dc-first-paint" data-src="{content_hash(s)}"><template shadowrootmode="open"><style>{css}</style>{body}</template></div>'
                  f'{SWAP}<!-- /dc-first-paint -->\n')
            fonts = ''.join(f'<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="{u.replace("&", "&amp;")}" media="print" onload="this.media=\'all\'">' for u in d['fonts'][:1])
            s = re.sub(r'(<body[^>]*>\n?)', lambda x: x.group(1) + fp, s, count=1)
            s = s.replace('</head>', HEAD.replace('{fonts}', fonts) + '</head>', 1)
            open(f, 'w', encoding='utf-8').write(s)
            print(f, len(fp) // 1024, 'KB', 'shared' if d['html'] == m['html'] else 'two layouts')
        b.close()

if __name__ == '__main__': main()

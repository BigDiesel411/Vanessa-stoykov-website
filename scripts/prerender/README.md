# Prerendered text for crawlers

Pages built with the x-dc runtime keep their content in a CDATA template that is drawn by JavaScript. Crawlers that read raw HTML (many AI search crawlers) see almost none of it.

These scripts render each page in headless Chromium and save a plain, unstyled copy of the visible text and links into `<div id="dc-prerender">` before `<x-dc>`. A small script in `<head>` hides that copy for browsers running JavaScript and removes it on DOMContentLoaded, so visitors and Google's renderer see only the normal page.

Re-run after changing a page's copy:

    npm i react@18.3.1 react-dom@18.3.1 @babel/standalone@7.29.0 --prefix /tmp/npmpkgs
    python3 -m http.server 8765 &   # from the repo root
    python3 scripts/prerender/render.py Speaking.dc.html ...
    python3 scripts/prerender/inject.py

The campaign strip (`data-ww-campaign`) is left out because it changes by date.

# Instant first paint

`first-paint.py` saves a finished, styled copy of the top of each page into `<div id="dc-first-paint">` so visitors see it as soon as the HTML arrives, instead of a white screen while React loads. The copy is removed once the real page has drawn underneath. Re-run it after changing a page (site-guard warns when a copy is out of date), and after `inject.py`:

    python3 -m http.server 8765 &
    python3 scripts/prerender/first-paint.py            # or name the pages

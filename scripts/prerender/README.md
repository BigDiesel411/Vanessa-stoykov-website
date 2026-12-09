# Prerendered text for crawlers

Pages built with the x-dc runtime keep their content in a CDATA template that is drawn by JavaScript. Crawlers that read raw HTML (many AI search crawlers) see almost none of it.

These scripts render each page in headless Chromium and save a plain, unstyled copy of the visible text and links into `<div id="dc-prerender">` before `<x-dc>`. A small script in `<head>` hides that copy for browsers running JavaScript and removes it on DOMContentLoaded, so visitors and Google's renderer see only the normal page.

Re-run after changing a page's copy:

    npm i react@18.3.1 react-dom@18.3.1 @babel/standalone@7.29.0 --prefix /tmp/npmpkgs
    python3 -m http.server 8765 &   # from the repo root
    python3 scripts/prerender/render.py Speaking.dc.html ...
    python3 scripts/prerender/inject.py

The campaign strip (`data-ww-campaign`) is left out because it changes by date.

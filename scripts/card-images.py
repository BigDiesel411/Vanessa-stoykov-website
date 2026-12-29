#!/usr/bin/env python3
"""Make small home-page card images (640x360 JPEG) for every article.

The home page shows ~30 article cards; using each article's full 1600px
header image would load several megabytes. This writes a small copy of each
article's og:image to assets/cards/<folder>-<slug>.jpg. It only creates
missing files (use --force to redo all). Run it after publishing an article,
before `node scripts/homepage.mjs` (which fails if a card image is missing).

  python3 scripts/card-images.py
"""
import json, os, re, sys
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
force = '--force' in sys.argv
idx = json.load(open(os.path.join(ROOT, 'search-index.json')))
made = 0
for x in idx:
    u = x['url']
    if '/' not in u or u.startswith('workplace/') or not os.path.exists(os.path.join(ROOT, u)):
        continue
    s = open(os.path.join(ROOT, u), encoding='utf-8').read()
    m = re.search(r'og:image" content="https://vanessastoykov\.com\.au/([^"]+)"', s)
    if not m:
        continue
    out = os.path.join(ROOT, 'assets/cards', u.replace('/', '-').replace('.html', '.jpg'))
    if os.path.exists(out) and not force:
        continue
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im = Image.open(os.path.join(ROOT, m.group(1))).convert('RGB')
    w, h = im.size; tw = int(h * 16 / 9)
    if tw <= w:
        l = (w - tw) // 2; im = im.crop((l, 0, l + tw, h))
    else:
        th = int(w * 9 / 16); t = (h - th) // 2; im = im.crop((0, t, w, t + th))
    im.resize((640, 360), Image.LANCZOS).save(out, quality=74, optimize=False, progressive=True)
    made += 1
print(f'card images: {made} written')

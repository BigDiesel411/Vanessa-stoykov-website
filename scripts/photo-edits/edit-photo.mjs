// One-off photo edit with Gemini (Nano Banana Pro), same API key and model
// as the article image pipeline. Usage (CI): node scripts/photo-edits/edit-photo.mjs
// Reads scripts/photo-edits/source/five-conversations-masked.jpg and writes
// needs-review/photo-edits/five-conversations-edited.<ext> for Vanessa to approve.
import fs from 'node:fs';
import path from 'node:path';
import { GEMINI_API_BASE, DEFAULT_MODEL } from '../article-images/lib/config.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const SRC = path.join(ROOT, 'scripts/photo-edits/source/five-conversations-masked.jpg');
const OUT_DIR = path.join(ROOT, 'needs-review/photo-edits');
const apiKey = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_IMAGE_MODEL || DEFAULT_MODEL;
if (!apiKey) { console.error('GEMINI_API_KEY missing'); process.exit(1); }

const prompt = `Edit this photograph. A flat grey rectangle covers the left side of the photo. Replace ONLY the grey rectangle with what would naturally be behind it, so the photo looks like an untouched original:
- the bottom of the bright yellow presentation screen (with its thin blue line and the light toolbar strip along the bottom edge, continuing the slide exactly as it is to the right),
- the dark charcoal wall below the screen,
- the honey-coloured timber floorboards, continuing their direction, lighting and grain.
There must be no other person in the photo.
Do not change the woman in any way: keep her face, hair, expression, skin, clothes, pose and proportions exactly as they are. Do not change the slide text, the icons, the lighting or anything outside the grey rectangle, except to continue the edge of her black blazer naturally where the rectangle clipped it. Keep the same resolution, framing and photographic quality.`;

const body = JSON.stringify({
  contents: [{ parts: [
    { inlineData: { mimeType: 'image/jpeg', data: fs.readFileSync(SRC).toString('base64') } },
    { text: prompt },
  ] }],
  generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '3:4', imageSize: '2K' } },
});

fs.mkdirSync(OUT_DIR, { recursive: true });
for (let n = 1; n <= 2; n++) {
  let json;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${GEMINI_API_BASE}/${model}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey }, body,
    });
    if (res.ok) { json = await res.json(); break; }
    const t = await res.text();
    if (attempt >= 4 || ![429, 500, 502, 503, 504].includes(res.status)) { console.error(`Gemini error ${res.status}: ${t.slice(0, 400)}`); process.exit(1); }
    await new Promise((r) => setTimeout(r, 2 ** attempt * 1000));
  }
  const part = (json?.candidates?.[0]?.content?.parts || []).find((p) => p.inlineData?.data);
  if (!part) { console.error('No image returned: ' + JSON.stringify(json).slice(0, 400)); process.exit(1); }
  const ext = (part.inlineData.mimeType || 'image/png').includes('jpeg') ? 'jpg' : 'png';
  const out = path.join(OUT_DIR, `five-conversations-edited-${n}.${ext}`);
  fs.writeFileSync(out, Buffer.from(part.inlineData.data, 'base64'));
  console.log('wrote', out);
}

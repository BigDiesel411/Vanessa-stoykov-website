import fs from 'node:fs';
import { generateImage } from '../article-images/lib/gemini.mjs';
const prompt = `Editorial lifestyle photography for an Australian money and life website. Photorealistic only: no illustration, no text, no logos, no watermarks, no readable screen.
Scene: a woman in her early 30s on maternity leave, working on a small home business at a timber table in a sunny Australian home. She wears a navy knit and is packing a small handmade product into a plain cardboard box, with an open laptop turned away from the camera and a notebook beside her. Her baby, about six months old and fully dressed in a soft light blue romper, sits safely in a high chair next to the table, watching her. She is glancing at the baby with a warm, natural smile.
Style: candid, real, warm and dignified, never a stiff stock pose. Natural window light, shallow depth of field, uncluttered contemporary room. Palette: deep navy as the main tone, a small warm gold accent, touches of soft light blue and dusty pink.
Composition: woman and baby both clearly in frame with their whole heads visible and space above them, positioned near the centre so the picture still works cropped to a small thumbnail. Anatomically correct hands.`;
const { data } = await generateImage({ apiKey: process.env.GEMINI_API_KEY, model: 'gemini-3-pro-image', prompt, aspectRatio: '16:9', imageSize: '2K' });
fs.mkdirSync('needs-review/photo-edits', { recursive: true });
fs.writeFileSync('needs-review/photo-edits/side-hustle.jpg', data);
console.log('ok', data.length);

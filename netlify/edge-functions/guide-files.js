// Guards /guide-files/<slug>.pdf: the PDF is only served when Stripe confirms
// the ?session_id= is a paid purchase of that guide (see lib/stripe-guides.js).
// Anything else gets a short page pointing the buyer to the Contact page.
import { GUIDES, verifyGuidePurchase } from './lib/stripe-guides.js';

function denied(status) {
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<meta name="robots" content="noindex"><title>Guide download | Vanessa Stoykov</title></head>' +
    '<body style="font-family:Inter,Arial,sans-serif;color:#001E60;background:#FDFCFB;padding:48px 24px;text-align:center;">' +
    '<h1 style="font-size:28px;margin:0 0 12px;">We couldn’t confirm this download</h1>' +
    '<p style="font-size:16px;line-height:1.6;color:#33456f;max-width:520px;margin:0 auto 24px;">Guides can be downloaded from the link on your thank-you page after payment. ' +
    'If you’ve paid and this isn’t working, we’ll send your guide straight to you.</p>' +
    '<a href="/Contact.dc.html" style="display:inline-block;background:#001E60;color:#FFFFFF;padding:14px 28px;border-radius:999px;text-decoration:none;font-weight:700;">Contact us</a>' +
    '</body></html>';
  return new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}

export default async (request, context) => {
  const url = new URL(request.url);
  const m = url.pathname.match(/^\/guide-files\/([a-z0-9-]+)\.pdf$/);
  const slug = m ? m[1] : '';
  if (!GUIDES[slug]) return denied(404);
  const r = await verifyGuidePurchase(url.searchParams.get('session_id') || '', slug);
  if (!r.ok) {
    console.log('guide download refused:', slug, r.reason);
    return denied(403);
  }
  const res = await context.next();
  if (!res.ok) return denied(502);
  const headers = new Headers(res.headers);
  headers.set('Content-Type', 'application/pdf');
  headers.set('Content-Disposition', 'attachment; filename="' + GUIDES[slug].download_name + '"');
  headers.set('Cache-Control', 'private, no-store');
  headers.set('X-Robots-Tag', 'noindex');
  return new Response(res.body, { status: 200, headers });
};

export const config = { path: '/guide-files/*' };

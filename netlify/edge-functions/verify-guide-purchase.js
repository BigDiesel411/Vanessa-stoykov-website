// GET /api/verify-guide-purchase?session_id=cs_...&guide=<slug>
// Asks Stripe whether this checkout session is a real, paid purchase of the
// guide. The thank-you page only shows the download (and only records a GA4
// purchase) when this says { ok: true }. No personal details are returned.
import { verifyGuidePurchase } from './lib/stripe-guides.js';

export default async (request) => {
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };
  if (request.method !== 'GET') return new Response('{"ok":false}', { status: 405, headers });
  const url = new URL(request.url);
  const slug = url.searchParams.get('guide') || '';
  const sid = url.searchParams.get('session_id') || '';
  const r = await verifyGuidePurchase(sid, slug);
  if (!r.ok) {
    console.log('guide verification failed:', slug, r.reason);
    return new Response(JSON.stringify({ ok: false, reason: r.reason }), { status: 200, headers });
  }
  return new Response(JSON.stringify({
    ok: true, mode: r.mode, guide: r.guide, transaction_id: r.transaction_id,
    value: r.value, currency: r.currency, item: r.item,
    download_url: '/guide-files/' + encodeURIComponent(r.guide) + '.pdf?session_id=' + encodeURIComponent(sid)
  }), { status: 200, headers });
};

export const config = { path: '/api/verify-guide-purchase' };

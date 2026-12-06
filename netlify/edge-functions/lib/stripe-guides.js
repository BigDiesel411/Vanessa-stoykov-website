// Server-side check that a Stripe Checkout payment for a paid guide really
// happened. Used by both edge functions:
//   /api/verify-guide-purchase  (thank-you page asks "is this a real sale?")
//   /guide-files/*              (only serves a PDF for a verified sale)
//
// Secrets live in Netlify environment variables, never in this repo:
//   STRIPE_SECRET_KEY       live restricted key (rk_live_...), read-only:
//                           Checkout Sessions: Read, Payment Links: Read
//   STRIPE_TEST_SECRET_KEY  OPTIONAL test-mode restricted key (rk_test_...).
//                           Only set while testing; remove it afterwards so
//                           test payments can no longer unlock guides.

// How long after paying a buyer can re-download from their thank-you link.
export const ACCESS_DAYS = 30;

// Each guide: its file in /guide-files, the download name, and the live
// Stripe Payment Link(s) allowed to unlock it (must match guide-release.js).
export const GUIDES = {
  'bank-of-mum-and-dad': {
    name: 'The Bank of Mum and Dad', item_id: 'guide-bank-of-mum-and-dad',
    file: 'bank-of-mum-and-dad.pdf', download_name: 'The-Bank-of-Mum-and-Dad-Guide.pdf',
    links: ['https://buy.stripe.com/00w00ldDlcIx99vdoO8Ra02']
  },
  'divorce-and-money': {
    name: 'Divorce & Money', item_id: 'guide-divorce-and-money',
    file: 'divorce-and-money.pdf', download_name: 'Divorce-and-Money-Guide.pdf',
    links: ['https://buy.stripe.com/4gMbJ3gPx6k91H3ckK8Ra00']
  },
  'property-and-your-financial-future': {
    name: 'Property & Your Financial Future', item_id: 'guide-property-and-your-financial-future',
    file: 'property-and-your-financial-future.pdf', download_name: 'Property-and-Your-Financial-Future-Guide.pdf',
    links: ['https://buy.stripe.com/14A3cxdDl37X5XjfwW8Ra01']
  }
};

const SESSION_RE = /^cs_(live|test)_[A-Za-z0-9]{10,200}$/;

function env(name) {
  try {
    if (typeof Netlify !== 'undefined' && Netlify.env) return Netlify.env.get(name) || '';
  } catch (e) {}
  try { if (typeof Deno !== 'undefined') return Deno.env.get(name) || ''; } catch (e) {}
  try { if (typeof process !== 'undefined') return process.env[name] || ''; } catch (e) {}
  return '';
}

async function stripeGet(path, key) {
  const res = await fetch('https://api.stripe.com/v1/' + path, {
    headers: { Authorization: 'Bearer ' + key, 'Stripe-Version': '2024-06-20' }
  });
  let body = null;
  try { body = await res.json(); } catch (e) {}
  return { status: res.status, body };
}

const norm = (u) => String(u || '').trim().replace(/\/+$/, '').toLowerCase();

// Returns { ok: true, mode, guide, transaction_id, value, currency, item }
// or { ok: false, reason } where reason is safe to show in logs.
export async function verifyGuidePurchase(sessionId, slug, now = Date.now()) {
  const guide = GUIDES[slug];
  if (!guide) return { ok: false, reason: 'unknown_guide' };
  const m = SESSION_RE.exec(String(sessionId || ''));
  if (!m) return { ok: false, reason: 'missing_or_invalid_session' };
  const mode = m[1];
  const key = env(mode === 'live' ? 'STRIPE_SECRET_KEY' : 'STRIPE_TEST_SECRET_KEY');
  if (!key) return { ok: false, reason: mode === 'live' ? 'not_configured' : 'test_mode_disabled' };

  let s;
  try {
    s = await stripeGet('checkout/sessions/' + encodeURIComponent(sessionId), key);
  } catch (e) {
    return { ok: false, reason: 'stripe_unreachable' };
  }
  if (s.status === 404) return { ok: false, reason: 'session_not_found' };
  if (s.status !== 200 || !s.body) return { ok: false, reason: 'stripe_error_' + s.status };
  const session = s.body;

  if (session.livemode !== (mode === 'live')) return { ok: false, reason: 'mode_mismatch' };
  if (session.status !== 'complete') return { ok: false, reason: 'not_complete' };
  if (session.payment_status !== 'paid' && session.payment_status !== 'no_payment_required') {
    return { ok: false, reason: 'not_paid' };
  }
  if (now / 1000 - Number(session.created || 0) > ACCESS_DAYS * 86400) {
    return { ok: false, reason: 'access_expired' };
  }

  // Live sales must come from this guide's own Payment Link, so a receipt for
  // one guide can't unlock another. (Test-mode links have different URLs, and
  // test mode only works while STRIPE_TEST_SECRET_KEY is set.)
  if (mode === 'live') {
    if (!session.payment_link) return { ok: false, reason: 'no_payment_link' };
    let pl;
    try {
      pl = await stripeGet('payment_links/' + encodeURIComponent(session.payment_link), key);
    } catch (e) {
      return { ok: false, reason: 'stripe_unreachable' };
    }
    if (pl.status !== 200 || !pl.body) return { ok: false, reason: 'payment_link_lookup_failed' };
    if (guide.links.map(norm).indexOf(norm(pl.body.url)) === -1) return { ok: false, reason: 'wrong_guide' };
  }

  return {
    ok: true,
    mode,
    guide: slug,
    transaction_id: session.id,
    value: Math.round(Number(session.amount_total || 0)) / 100,
    currency: String(session.currency || 'aud').toUpperCase(),
    item: { item_id: guide.item_id, item_name: guide.name }
  };
}

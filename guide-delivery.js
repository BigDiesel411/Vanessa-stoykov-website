// guide-delivery.js
//
// Paid guide thank-you pages (ThankYou-*.dc.html). Stripe sends buyers here
// with ?session_id={CHECKOUT_SESSION_ID}. This script asks the site's
// server-side check (/api/verify-guide-purchase, a Netlify edge function that
// calls Stripe) whether that session is a real, paid purchase of this guide.
// Only then does it:
//   - show the download button (the PDF itself is also guarded by Stripe
//     verification at /guide-files/*, so the link can't be shared to bypass it)
//   - record the GA4 purchase, once per transaction, using the amount and
//     currency Stripe returned. Test-mode payments are marked debug_mode so
//     they show in GA4 DebugView but can be filtered out of reports.
(function () {
  var VERIFY_URL = '/api/verify-guide-purchase';
  var started = false;

  function rendered(sel) {
    var all = document.querySelectorAll(sel);
    for (var i = 0; i < all.length; i++) { if (!all[i].closest('x-dc')) return all[i]; }
    return null;
  }
  function renderedAll(sel) {
    return Array.prototype.filter.call(document.querySelectorAll(sel), function (n) { return !n.closest('x-dc'); });
  }

  function setStatus(eyebrow, text) {
    var e = rendered('[data-gd-eyebrow]');
    var s = rendered('[data-gd-status]');
    if (e) e.textContent = eyebrow;
    if (s) {
      if (text === null) { s.style.display = 'none'; }
      else { s.style.display = ''; s.innerHTML = text; }
    }
  }

  function fail(reason) {
    var msg;
    if (reason === 'missing_or_invalid_session') {
      msg = 'We couldn’t find your payment details on this page. If you’ve just paid, please use the link from your Stripe confirmation, or <a href="Contact.dc.html" style="color:#001E60;text-decoration:underline;">contact us</a> and we’ll send your guide straight to you.';
    } else if (reason === 'access_expired') {
      msg = 'This download link has expired. <a href="Contact.dc.html" style="color:#001E60;text-decoration:underline;">Contact us</a> with your receipt and we’ll send your guide straight to you.';
    } else {
      msg = 'We couldn’t confirm your payment just now. If you’ve paid, please refresh this page in a minute, or <a href="Contact.dc.html" style="color:#001E60;text-decoration:underline;">contact us</a> and we’ll send your guide straight to you.';
    }
    setStatus('WE COULDN’T CONFIRM YOUR PAYMENT', msg);
  }

  function recordPurchase(r) {
    try {
      if (!window.gtag || !r.transaction_id) return;
      var key = 'vs_ga_purchase_' + r.transaction_id;
      try { if (localStorage.getItem(key)) return; } catch (e) {}
      var params = {
        transaction_id: r.transaction_id,
        value: r.value,
        currency: r.currency,
        items: [{ item_id: r.item.item_id, item_name: r.item.item_name, item_category: 'Money Dilemmas guide',
                  price: r.value, quantity: 1 }]
      };
      if (r.mode !== 'live') params.debug_mode = true;
      window.gtag('event', 'purchase', params);
      try { localStorage.setItem(key, '1'); } catch (e) {}
    } catch (e) {}
  }

  function verify(link) {
    var slug = link.getAttribute('data-gd-download');
    var sid = '';
    try { sid = new URLSearchParams(location.search).get('session_id') || ''; } catch (e) {}
    if (!sid) return fail('missing_or_invalid_session');

    var url = VERIFY_URL + '?guide=' + encodeURIComponent(slug) + '&session_id=' + encodeURIComponent(sid);
    fetch(url, { headers: { Accept: 'application/json' }, cache: 'no-store' })
      .then(function (res) { return res.json(); })
      .then(function (r) {
        if (!r || !r.ok || r.guide !== slug || !r.download_url) return fail(r && r.reason);
        // Fill every rendered download button, then reveal the "ready" content.
        renderedAll('[data-gd-download]').forEach(function (a) { a.setAttribute('href', r.download_url); });
        renderedAll('[data-gd-ready]').forEach(function (n) { n.style.display = ''; });
        setStatus(r.mode === 'live' ? 'PAYMENT CONFIRMED' : 'TEST PAYMENT CONFIRMED', null);
        recordPurchase(r);
      })
      .catch(function () { fail('network'); });
  }

  function init() {
    if (started) return true;
    var link = rendered('[data-gd-download]');
    if (!link) return false;
    started = true;
    verify(link);
    return true;
  }
  var tries = 0;
  var t = setInterval(function () { tries++; if (init() || tries > 80) clearInterval(t); }, 150);
})();

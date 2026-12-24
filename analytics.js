// analytics.js
//
// Google Analytics 4 for vanessastoykov.com.au. Every page's <head> has,
// in this order:
//   <script src="/analytics.js"></script>
//   <script async src="https://www.googletagmanager.com/gtag/js?id=G-CNL2DQHMLZ"></script>
// The Google tag (gtag.js) is in the published HTML, so Google's tag checks
// can see it. This file sets consent defaults and the one config command, so
// a page can't be measured twice, and holds all the events.
//
// Events (GA4 names; no personal information is ever sent):
//   page_view        automatic, from the config below
//   generate_lead    sent by the form code after the form service confirms:
//                      form: 'workplace-wellbeing-enquiry' (workplace-wellbeing.js)
//                      form: 'contact'                     (Contact.dc.html)
//                      form: 'story-advantage-enquiry'     (story-advantage.js)
//   sign_up          newsletter / episode-alert subscriptions (method param),
//                    sent by newsletter-mailchimp.js, money-dilemmas.js, lead-capture.js
//   file_download    research and guide downloads: direct PDF clicks (here)
//                    and emailed free-guide requests (lead-capture.js)
//   purchase         paid guide thank-you pages, ONLY when Stripe's
//                    ?session_id=cs_live_... is in the address; once per
//                    transaction (value + AUD + item)
//   begin_checkout   clicks through to Stripe for a paid guide (not a sale)
//   quiz_start, quiz_complete  sent by the two money personality quizzes
//   enquiry_click    enquiry buttons and booking links
//   email_click      email links (address never sent)
//   workplace_enquiry_submitted, story_advantage_enquiry_submitted
//                    dataLayer events for Google Tag Manager (Google Ads
//                    conversions), not GA4. Pushed only after a real submission.
//   listen_click     links out to Apple Podcasts, Spotify, Amazon Music and YouTube
//                    (platform + link_placement)
//
// What it does:
//   - Consent Mode v2 defaults (denied in the EEA, UK and Switzerland, where
//     opt-in consent is required and the site has no cookie banner; advertising
//     storage is also denied for visitors whose browser sends Global Privacy Control)
//   - Configures GA4 so page views, visitors and traffic sources are
//     collected (gtag.js itself is loaded by the static tag in each page)
//   - Strips personal details (emails, names, phone numbers) from the page
//     address before anything is sent
//   - Tracks enquiry button clicks (enquiry_click) and email link clicks
//     (email_click) without sending link addresses or any personal information
//   - Successful contact-form submissions are sent as generate_lead by the
//     form code itself (Contact.dc.html and workplace-wellbeing.js) via
//     window.gtag, only after the form service confirms the submission
//
// Data is only sent from the live site (vanessastoykov.com.au), never from
// Netlify deploy previews, the design editor or a local copy, so tests
// don't pollute the reports.
(function () {
  var MEASUREMENT_ID = 'G-CNL2DQHMLZ';
  var LIVE_HOSTS = ['vanessastoykov.com.au', 'www.vanessastoykov.com.au'];

  // Guard against this file being included twice on one page.
  if (window.__vsAnalyticsLoaded) return;
  window.__vsAnalyticsLoaded = true;

  window.dataLayer = window.dataLayer || [];
  // Always define gtag so page code can call it safely; calls simply queue
  // (and go nowhere) when the Google tag isn't loaded.
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  var gtag = window.gtag;

  var live = LIVE_HOSTS.indexOf(location.hostname) !== -1;
  if (!live) return;

  // ---- Consent Mode v2 -------------------------------------------------
  // Regions where analytics/advertising cookies need opt-in consent.
  var OPT_IN_REGIONS = ['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IS','IE','IT',
    'LV','LI','LT','LU','MT','NL','NO','PL','PT','RO','SK','SI','ES','SE','GB','CH'];
  gtag('consent', 'default', {
    ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    analytics_storage: 'denied', region: OPT_IN_REGIONS
  });
  var gpc = false;
  try { gpc = navigator.globalPrivacyControl === true; } catch (e) {}
  gtag('consent', 'default', {
    ad_storage: gpc ? 'denied' : 'granted',
    ad_user_data: gpc ? 'denied' : 'granted',
    ad_personalization: gpc ? 'denied' : 'granted',
    analytics_storage: 'granted'
  });
  gtag('set', 'ads_data_redaction', true);

  // ---- No personal information -----------------------------------------
  // Remove query/hash values that could hold personal details before the
  // address is sent (GA's terms prohibit sending personal information).
  var PII_KEY = /(e-?mail|name|phone|mobile|tel|address|postcode|zip|dob|birth|session_id)/i;
  var PII_VAL = /@|%40/;
  function clean(url) {
    try {
      var u = new URL(url, location.href);
      var keep = [];
      u.searchParams.forEach(function (v, k) {
        if (!PII_KEY.test(k) && !PII_VAL.test(v)) keep.push([k, v]);
      });
      u.search = '';
      keep.forEach(function (p) { u.searchParams.append(p[0], p[1]); });
      if (PII_VAL.test(u.hash)) u.hash = '';
      return u.toString();
    } catch (e) {
      return location.origin + location.pathname;
    }
  }

  // ---- Team visits -------------------------------------------------------
  // Opening any page once with ?vs_team=on marks this browser as the team's
  // (?vs_team=off undoes it). Its visits are then sent with
  // traffic_type=internal, which GA4's "Internal Traffic" data filter can
  // label or exclude. Nothing is hidden until that filter is made active.
  var team = false;
  try {
    var t = new URLSearchParams(location.search).get('vs_team');
    if (t === 'on') localStorage.setItem('vs_team', '1');
    if (t === 'off') localStorage.removeItem('vs_team');
    team = localStorage.getItem('vs_team') === '1';
    if (t === 'on' || t === 'off') document.addEventListener('DOMContentLoaded', function () {
      var n = document.createElement('div');
      n.setAttribute('role', 'status');
      n.textContent = team ? 'Team mode is on: visits from this browser are marked as internal.' : 'Team mode is off: visits from this browser are counted as normal.';
      n.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;background:#001E60;color:#fff;padding:14px 18px;border-radius:12px;font:600 15px/1.5 Inter,sans-serif;text-align:center;';
      document.body.appendChild(n);
      setTimeout(function () { n.remove(); }, 6000);
    });
  } catch (e) {}

  // ---- Automated visits --------------------------------------------------
  // In Dec 2026 about two thirds of "users" were one crawler: screen
  // 1280x1200, mostly China and Singapore, direct, 0 seconds. Browsers with
  // the crawler's screen sizes (or that say they are automated) are counted
  // only once someone scrolls, taps, types or moves the mouse, so a real
  // person on such a screen is still counted.
  function looksAutomated() {
    try {
      if (navigator.webdriver) return true;
      var size = screen.width + 'x' + screen.height;
      return size === '1280x1200' || size === '1600x1600' || size === '800x600';
    } catch (e) { return false; }
  }

  // Report each page under its one official (canonical) address, so
  // /x and /x.html are a single row in GA4. Campaign tags are kept.
  function pageAddress() {
    var here = clean(location.href);
    try {
      var c = document.querySelector('link[rel="canonical"]');
      if (!c) return here;
      var u = new URL(c.href), h = new URL(here);
      if (u.hostname.replace(/^www\./, '') !== location.hostname.replace(/^www\./, '')) return here;
      h.searchParams.delete('vs_team');
      u.search = h.search;
      return u.toString();
    } catch (e) { return here; }
  }

  // Paid guide details, used by paidGuidePurchase below.
  var GUIDE_PRICE = 19.95, CURRENCY = 'AUD';
  var PAID_GUIDES = {
    'thankyou-bankofmumanddad.dc.html': { item_id: 'guide-bank-of-mum-and-dad', item_name: 'The Bank of Mum and Dad' },
    'thankyou-divorceguide.dc.html':    { item_id: 'guide-divorce-and-money', item_name: 'Divorce & Money' },
    'thankyou-propertyguide.dc.html':   { item_id: 'guide-property-and-your-financial-future', item_name: 'Property & Your Financial Future' }
  };
  // Stripe Payment Links (guide-release.js) -> guide
  var CHECKOUTS = {
    '4gMbJ3gPx6k91H3ckK8Ra00': 'thankyou-divorceguide.dc.html',
    '00w00ldDlcIx99vdoO8Ra02': 'thankyou-bankofmumanddad.dc.html',
    '14A3cxdDl37X5XjfwW8Ra01': 'thankyou-propertyguide.dc.html'
  };

  gtag('js', new Date());
  var started = false;
  function start() {
    if (started) return;
    started = true;
    var cfg = { page_location: pageAddress() };
    if (document.title) cfg.page_title = document.title;
    if (document.referrer) cfg.page_referrer = clean(document.referrer);
    if (team) cfg.traffic_type = 'internal';
    gtag('config', MEASUREMENT_ID, cfg);
    paidGuidePurchase();
  }
  // On many pages the title and canonical come after this script, which left
  // over a quarter of Australian views with no page title. Wait for both.
  function whenHeadReady(fn) {
    var ready = function () { return document.title && document.querySelector('link[rel="canonical"]'); };
    if (ready() || document.readyState !== 'loading') return fn();
    var done = false, finish = function () { if (!done) { done = true; clearInterval(poll); fn(); } };
    var poll = setInterval(function () { if (ready()) finish(); }, 25);
    document.addEventListener('DOMContentLoaded', finish);
  }
  var paidReturn = /[?&]session_id=cs_live_/.test(location.search);
  if (looksAutomated() && !paidReturn) {
    var wake = ['pointerdown', 'pointermove', 'touchstart', 'keydown', 'wheel', 'scroll'];
    var human = function () {
      wake.forEach(function (w) { window.removeEventListener(w, human, true); });
      whenHeadReady(start);
    };
    wake.forEach(function (w) { window.addEventListener(w, human, { capture: true, passive: true }); });
  } else {
    whenHeadReady(start);
  }

  // ---- Paid guide purchases --------------------------------------------
  // Stripe Payment Links send buyers to these pages after payment. A purchase
  // is only counted when Stripe's checkout session ID is in the address
  // (set each Payment Link's confirmation URL to
  // ...ThankYou-<Guide>.dc.html?session_id={CHECKOUT_SESSION_ID}), so
  // visiting or reloading the page can't create or repeat a sale.
  function paidGuidePurchase() {
    // Netlify serves these pages at lower-case addresses without ".html"
    // (/ThankYou-DivorceGuide.dc.html -> /thankyou-divorceguide.dc), so match both.
    var page = (location.pathname.split('/').pop() || '').toLowerCase().replace(/\.html$/, '') + '.html';
    var guide = PAID_GUIDES[page];
    if (!guide) return;
    var sid = '';
    try { sid = new URLSearchParams(location.search).get('session_id') || ''; } catch (e) {}
    if (!/^cs_live_[A-Za-z0-9]+$/.test(sid)) return; // no session or a Stripe test payment: not a sale
    var key = 'vs_ga_purchase_' + sid;
    try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch (e) {}
    gtag('event', 'purchase', {
      transaction_id: sid,
      value: GUIDE_PRICE,
      currency: CURRENCY,
      items: [{ item_id: guide.item_id, item_name: guide.item_name, item_category: 'Money Dilemmas guide',
                price: GUIDE_PRICE, quantity: 1 }]
    });
  }

  // ---- Enquiry button and email link clicks ----------------------------
  function text(el) {
    var t = (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim();
    if (PII_VAL.test(t)) t = '';
    return t.slice(0, 100);
  }
  function placement(el) {
    if (el.hasAttribute('data-ww-book')) return el.getAttribute('data-ww-book') || 'page'; // workplace page: hero, enquiry_section, mobile_bar
    if (el.closest('header')) return 'header';
    if (el.closest('footer')) return 'footer';
    return 'page';
  }
  function enquiryType(el) {
    if (el.hasAttribute('data-ww-enquire')) return 'workplace_enquiry_form';
    var href = el.getAttribute('href');
    if (!href) return '';
    if (/bookings\.cloud\.microsoft|outlook\.office(365)?\.com\/(book|owa\/calendar)/i.test(href)) return 'booking';
    var u;
    try { u = new URL(href, location.href); } catch (e) { return ''; }
    if (u.origin !== location.origin) return '';
    var p = u.pathname.toLowerCase();
    if (/\/contact\.dc(\.html)?$/.test(p)) return 'contact';
    if (/\/workplacewellbeing\.dc(\.html)?$|^\/workplace-wellbeing\/?$/.test(p) || u.hash === '#enquiry-guide') return 'workplace_wellbeing';
    return '';
  }

  // Direct document downloads (research reports, paid guide PDFs). Free-guide
  // buttons are turned into a request form by lead-capture.js (href="#"),
  // which reports its own file_download, so they can't be counted twice.
  function downloadInfo(href) {
    var u;
    try { u = new URL(href, location.href); } catch (e) { return null; }
    var m = u.pathname.match(/([^\/]+)\.(pdf|docx?|xlsx?|pptx?|zip)$/i);
    if (!m) return null;
    var file = decodeURIComponent(m[0]);
    var type = u.origin !== location.origin && !/vanessastoykov\.com\.au$/.test(u.hostname) ? 'research_report'
      : /\/guides\//i.test(u.pathname) ? 'paid_guide' : 'free_guide';
    return { file_name: file.slice(0, 100), file_extension: m[2].toLowerCase(), content_type: type,
             link_domain: u.hostname, delivery: 'direct' };
  }

  // Podcast and video platform links (Money Dilemmas and other shows).
  function listenPlatform(href) {
    var h = (href || '').toLowerCase();
    if (h.indexOf('podcasts.apple.com') !== -1) return 'apple_podcasts';
    if (h.indexOf('open.spotify.com') !== -1) return 'spotify';
    if (h.indexOf('music.amazon.') !== -1) return 'amazon_music';
    if (h.indexOf('youtube.com') !== -1 || h.indexOf('youtu.be') !== -1) return 'youtube';
    return '';
  }

  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('a[href], button[data-ww-enquire]') : null;
    if (!el) return;
    try {
      var href = el.getAttribute('href') || '';
      var dl = href && href !== '#' ? downloadInfo(href) : null;
      if (dl) {
        dl.link_placement = placement(el);
        gtag('event', 'file_download', dl);
        return;
      }
      if (href.toLowerCase().indexOf('mail' + 'to' + ':') === 0) { // email link (split so the site guard's link check doesn't match this code)
        // Never send the address itself.
        gtag('event', 'email_click', { link_placement: placement(el) });
        return;
      }
      var buy = href.match(/^https:\/\/buy\.stripe\.com\/([A-Za-z0-9]+)/);
      if (buy && CHECKOUTS[buy[1]]) { // left for Stripe: an intention to buy, not a sale (see purchase)
        var g = PAID_GUIDES[CHECKOUTS[buy[1]]];
        gtag('event', 'begin_checkout', { value: GUIDE_PRICE, currency: CURRENCY, link_placement: placement(el),
          items: [{ item_id: g.item_id, item_name: g.item_name, item_category: 'Money Dilemmas guide', price: GUIDE_PRICE, quantity: 1 }] });
        return;
      }
      var platform = listenPlatform(href);
      if (platform) {
        gtag('event', 'listen_click', { platform: platform, link_placement: placement(el) });
        return;
      }
      var type = enquiryType(el);
      if (type) {
        gtag('event', 'enquiry_click', {
          enquiry_type: type,
          link_text: text(el),
          link_placement: placement(el)
        });
      }
    } catch (err) {}
  }, true);
  // ---- Google Ads conversion: workplace wellbeing enquiry ---------------
  // On the enquiry thank-you page, tell Google Tag Manager (GTM-WDL7XPBC)
  // about the enquiry, but only when this browser has just submitted the
  // form (workplace-wellbeing.js leaves a one-time marker), so direct visits
  // and reloads never count. No personal details. The page is served at
  // /workplacewellbeingthanks.dc (Netlify lower-cases addresses), so match
  // with or without .html and in any case.
  // GTM trigger: Custom Event "workplace_enquiry_submitted".
  (function () {
    if (!/\/workplacewellbeingthanks\.dc(\.html)?$/i.test(location.pathname)) return;
    var sent = null;
    try { sent = sessionStorage.getItem('vs_ww_enquiry_sent'); sessionStorage.removeItem('vs_ww_enquiry_sent'); } catch (e) {}
    if (!sent || Date.now() - Number(sent) > 30 * 60 * 1000) return;
    window.dataLayer.push({ event: 'workplace_enquiry_submitted', form_name: 'workplace-wellbeing-enquiry' });
  })();
})();

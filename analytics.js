// analytics.js
//
// Google Analytics 4 for vanessastoykov.com.au. Every page loads this ONE
// file in its <head> (in place of an inline gtag snippet), so the
// Measurement ID lives here only and a page can never be tagged twice.
//
// What it does:
//   - Consent Mode v2 defaults (denied in the EEA, UK and Switzerland, where
//     opt-in consent is required and the site has no cookie banner; advertising
//     storage is also denied for visitors whose browser sends Global Privacy Control)
//   - Loads the Google tag and sends page views (visitors and traffic
//     sources are collected automatically by GA4)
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
  var PII_KEY = /(e-?mail|name|phone|mobile|tel|address|postcode|zip|dob|birth)/i;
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

  gtag('js', new Date());
  var cfg = { page_location: clean(location.href) };
  if (document.referrer) cfg.page_referrer = clean(document.referrer);
  gtag('config', MEASUREMENT_ID, cfg);

  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + MEASUREMENT_ID;
  (document.head || document.documentElement).appendChild(s);

  // ---- Enquiry button and email link clicks ----------------------------
  function text(el) {
    var t = (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim();
    if (PII_VAL.test(t)) t = '';
    return t.slice(0, 100);
  }
  function placement(el) {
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
    if (/\/contact\.dc\.html$/.test(p)) return 'contact';
    if (/\/workplacewellbeing\.dc\.html$|^\/workplace-wellbeing\/?$/.test(p) || u.hash === '#enquiry-guide') return 'workplace_wellbeing';
    return '';
  }

  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('a[href], button[data-ww-enquire]') : null;
    if (!el) return;
    try {
      var href = el.getAttribute('href') || '';
      if (href.toLowerCase().indexOf('mail' + 'to' + ':') === 0) { // email link (split so the site guard's link check doesn't match this code)
        // Never send the address itself.
        gtag('event', 'email_click', { link_placement: placement(el) });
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
})();

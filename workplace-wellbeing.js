// workplace-wellbeing.js
//
// Enquiry guide and Netlify enquiry form for WorkplaceWellbeing.dc.html.
//
// ======================= CONFIGURATION =======================
// BOOKINGS_URL: paste the PUBLIC Microsoft Bookings page link between the
// quotes, e.g. 'https://outlook.office365.com/book/YourPage@evolutionmedia.com.au/'.
// While it is empty (or not an https:// link) the page shows
// "Booking link coming soon" instead of a booking button, and the
// enquiry form keeps working.
var BOOKINGS_URL = 'https://bookings.cloud.microsoft/bookwithme/user/39d90d2c20d74b74b87c50036a3dea71@evolutionmedia.com.au/meetingtype/ohrtcZ_9-keMP1MECMohCA2?anonymous&ismsaljsauthenabled&ep=mCardFromTile';
// =============================================================

(function () {
  // Must match the name of the hidden static form in WorkplaceWellbeing.dc.html,
  // which is what Netlify detects at deploy time.
  var FORM_NAME = 'workplace-wellbeing-enquiry';
  // Confirmation page shown after a successful submission (not in nav or sitemap; noindex).
  var THANKS_URL = '/WorkplaceWellbeingThanks.dc.html';
  var EMAIL_RE =/^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function bookingUrl() {
    var u = (typeof BOOKINGS_URL === 'string' ? BOOKINGS_URL : '').trim();
    return /^https:\/\/\S+$/.test(u) ? u : '';
  }

  // Only non-sensitive, organisation-level questions. Never ask about
  // employees' personal finances, health or mental health.
  var QUESTIONS = [
    { key: 'role', field: 'role', q: 'First, which best describes your role?', options: [
      'HR or People & Culture', 'Event or conference organiser', 'Business owner or leader', 'Something else'
    ] },
    { key: 'team_size', field: 'team_size', q: 'Roughly how many people would the session be for?', options: [
      'Under 50', '50 to 249', '250 to 999', '1,000 or more'
    ] },
    { key: 'goal', field: 'goal', q: 'What would you most like the session to do for your people?', options: [
      'Build confidence with everyday money decisions', 'Start open conversations about money',
      'Add a money topic to our wellbeing program', 'Support people through a change at work', 'Something else'
    ] },
    { key: 'timing', field: 'timing', q: 'And when are you hoping to run it?', options: [
      'Within the next month', 'In 1 to 3 months', 'In 3 to 6 months', 'Just exploring for now'
    ] }
  ];

  var answers = {};
  var step = 0;
  var root = null;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function log() { return root.querySelector('[data-ww-log]'); }
  function actions() { return root.querySelector('[data-ww-actions]'); }

  function bot(html) {
    var d = document.createElement('div');
    d.className = 'ww-msg ww-bot';
    d.innerHTML = html;
    log().appendChild(d);
    return d;
  }
  function you(text) {
    var d = document.createElement('div');
    d.className = 'ww-msg ww-you';
    d.innerHTML = '<span class="ww-sr">You answered: </span>' + esc(text);
    log().appendChild(d);
  }
  function scrollIntoView(el) {
    try { el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
  }

  function ask() {
    var a = actions();
    if (step >= QUESTIONS.length) { return summary(); }
    var Q = QUESTIONS[step];
    bot('<span class="ww-step">Question ' + (step + 1) + ' of ' + QUESTIONS.length + '</span>' + esc(Q.q));
    a.innerHTML = '<div class="ww-options" role="group" aria-label="' + esc(Q.q) + '">' +
      Q.options.map(function (o, i) {
        return '<button type="button" class="ww-chip" data-ww-answer="' + i + '">' + esc(o) + '</button>';
      }).join('') + '</div>';
    if (step > 0) {
      var first = a.querySelector('button');
      if (first) { first.focus({ preventScroll: true }); }
      scrollIntoView(a);
    }
  }

  function summary() {
    var url = bookingUrl();
    bot('Thanks. Based on your answers, here’s the package Vanessa offers for workplaces like yours.');
    var card = bot(
      '<div class="ww-package">' +
        '<div class="ww-package-label">Workplace financial wellbeing package</div>' +
        '<div class="ww-price">AUD $5,000</div>' +
        '<ul>' +
          '<li>One tailored online financial wellbeing talk with Vanessa: 45 minutes plus 15 minutes of questions</li>' +
          '<li>Six months of fortnightly “Money Moments” emails for your employees (around 13 ready-to-send emails)</li>' +
          '<li>Each email: one useful idea, a reflection question and a practical next step</li>' +
        '</ul>' +
      '</div>' +
      'What would you like to do next?'
    );
    card.classList.add('ww-wide');
    var a = actions();
    a.innerHTML =
      '<div class="ww-next">' +
        '<button type="button" class="ww-btn ww-primary" data-ww-enquire="1">1. Submit an enquiry</button>' +
        (url
          ? '<a class="ww-btn ww-secondary" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">2. Give me 15 minutes<span class="ww-sr"> (opens Microsoft Bookings in a new tab)</span></a>'
          : '<span class="ww-btn ww-disabled" aria-disabled="true">2. Booking link coming soon</span>') +
      '</div>' +
      '<button type="button" class="ww-restart" data-ww-restart="1">Change my answers</button>';
    a.querySelector('button').focus({ preventScroll: true });
    scrollIntoView(a);
  }

  function form() {
    var a = actions();
    a.innerHTML =
      '<form class="ww-form" data-ww-form="1" novalidate>' +
        '<p class="ww-form-intro">Leave your details and Vanessa’s team will be in touch. Your answers above are sent with your enquiry.</p>' +
        '<p class="ww-hp" aria-hidden="true"><label>Leave this empty <input name="bot-field" tabindex="-1" autocomplete="off"></label></p>' +
        '<div class="ww-field"><label for="ww-name">Your name</label><input id="ww-name" name="name" type="text" required autocomplete="name"></div>' +
        '<div class="ww-field"><label for="ww-email">Work email</label><input id="ww-email" name="email" type="email" required autocomplete="email"></div>' +
        '<div class="ww-field"><label for="ww-org">Organisation</label><input id="ww-org" name="organisation" type="text" required autocomplete="organization"></div>' +
        '<div class="ww-field"><label for="ww-phone">Phone <span class="ww-optional">(optional)</span></label><input id="ww-phone" name="phone" type="tel" autocomplete="tel"></div>' +
        '<label class="ww-check"><input name="consent" type="checkbox" value="Yes" required><span>I agree to Vanessa’s team contacting me about this enquiry.</span></label>' +
        '<p class="ww-note">Please don’t include personal financial, health or mental health information about yourself or your employees.</p>' +
        '<button type="submit" class="ww-btn ww-primary">Send enquiry</button>' +
        '<div class="ww-status" data-ww-status="1" role="status" aria-live="polite"></div>' +
      '</form>' +
      '<button type="button" class="ww-restart" data-ww-back="1">Back to next steps</button>';
    var f = a.querySelector('#ww-name');
    if (f) f.focus({ preventScroll: true });
    scrollIntoView(a);
  }

  function status(f, text, bad) {
    var s = f.querySelector('[data-ww-status]');
    s.textContent = text;
    s.className = 'ww-status' + (bad ? ' ww-bad' : '');
  }

  function submit(f) {
    var get = function (n) { var el = f.querySelector('[name="' + n + '"]'); return el ? el.value.trim() : ''; };
    var consent = f.querySelector('[name="consent"]');
    var missing = [];
    if (!get('name')) missing.push('your name');
    if (!EMAIL_RE.test(get('email'))) missing.push('a valid work email');
    if (!get('organisation')) missing.push('your organisation');
    if (!consent.checked) missing.push('your consent to be contacted');
    if (missing.length) { return status(f, 'Please add ' + missing.join(', ') + '.', true); }

    var data = {
      'form-name': FORM_NAME,
      'bot-field': get('bot-field'),
      name: get('name'),
      email: get('email'),
      organisation: get('organisation'),
      phone: get('phone'),
      consent: 'Yes',
      role: answers.role || '',
      team_size: answers.team_size || '',
      goal: answers.goal || '',
      timing: answers.timing || '',
      source_page: location.pathname
    };
    var body = Object.keys(data).map(function (k) {
      return encodeURIComponent(k) + '=' + encodeURIComponent(data[k]);
    }).join('&');

    var btn = f.querySelector('button[type="submit"]');
    btn.disabled = true; btn.textContent = 'Sending…';
    fetch(location.pathname, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body
    }).then(function (r) {
      if (!r.ok) throw new Error('status ' + r.status);
      // Submission accepted: send the visitor to the confirmation page
      // (after giving the analytics event a moment to send).
      btn.textContent = 'Sent';
      // One-time marker so the thank-you page can report this enquiry as a
      // Google Ads conversion (see analytics.js). Visiting or reloading the
      // thank-you page without a real submission never counts.
      try { sessionStorage.setItem('vs_ww_enquiry_sent', String(Date.now())); } catch (e) {}
      var gone = false;
      var go = function () { if (!gone) { gone = true; window.location.href = THANKS_URL; } };
      try {
        if (window.gtag) window.gtag('event', 'generate_lead', { form: FORM_NAME, event_callback: go });
      } catch (e) {}
      setTimeout(go, 800);
    }).catch(function () {
      btn.disabled = false; btn.textContent = 'Send enquiry';
      status(f, 'Sorry, that didn’t send. Please try again, or use the Contact page.', true);
    });
  }

  function start(fromUser) {
    answers = {}; step = 0;
    log().innerHTML = '';
    bot('Hi, this is Vanessa’s digital enquiry guide. Four quick questions will help her team understand what you need. It’s not a live chat, and there’s no need to share anything personal.');
    ask();
    if (fromUser) {
      var b = actions().querySelector('button');
      if (b) b.focus({ preventScroll: true });
      scrollIntoView(root);
    }
  }

  // Event delegation, so it works whenever the page content is mounted.
  document.addEventListener('click', function (e) {
    if (!root || !e.target.closest) return;
    var t;
    if ((t = e.target.closest('[data-ww-answer]')) && root.contains(t)) {
      var Q = QUESTIONS[step];
      var choice = Q.options[+t.getAttribute('data-ww-answer')];
      answers[Q.field] = choice;
      you(choice);
      step++;
      ask();
    } else if ((t = e.target.closest('[data-ww-enquire]')) && root.contains(t)) {
      form();
    } else if ((t = e.target.closest('[data-ww-back]')) && root.contains(t)) {
      var a = actions(); a.innerHTML = '';
      log().lastElementChild && log().removeChild(log().lastElementChild);
      log().lastElementChild && log().removeChild(log().lastElementChild);
      summary();
    } else if ((t = e.target.closest('[data-ww-restart]')) && root.contains(t)) {
      start(true);
    }
  });
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (f && f.getAttribute && f.getAttribute('data-ww-form')) { e.preventDefault(); submit(f); }
  }, true);

  function init() {
    // The page source also sits in a hidden <x-dc> template; use the rendered copy.
    var all = document.querySelectorAll('[data-ww-guide]'), el = null;
    for (var i = 0; i < all.length; i++) { if (!all[i].closest('x-dc')) { el = all[i]; break; } }
    if (root && !document.documentElement.contains(root)) root = null;
    if (!el || el === root) return !!el;
    root = el;
    root.innerHTML =
      '<div class="ww-log" data-ww-log="1" role="log" aria-live="polite" aria-label="Enquiry guide conversation"></div>' +
      '<div class="ww-actions" data-ww-actions="1"></div>';
    start();
    return true;
  }
  // Every "Give me 15 minutes" button on the page uses BOOKINGS_URL.
  function syncBookLinks() {
    var u = bookingUrl(); if (!u) return;
    var links = document.querySelectorAll('a[data-ww-book]');
    for (var i = 0; i < links.length; i++) if (links[i].getAttribute('href') !== u) links[i].setAttribute('href', u);
  }
  var tries = 0;
  var timer = setInterval(function () { tries++; init(); syncBookLinks(); if (tries > 80) clearInterval(timer); }, 150);
})();

// story-advantage.js
//
// Enquiry form and tracking for The Story Advantage page
// (StoryAdvantage.dc.html, served at /story-advantage).
//
// The enquiry is sent two ways, both already used by the site:
//   1. Netlify Forms, form "story-advantage-enquiry": emails Vanessa's team
//      (the hidden static copy of the form is in StoryAdvantage.dc.html).
//   2. Mailchimp, the same audience, form id and "Story Advantage" tag
//      (3078476) the standalone landing page uses, so enquiries from both
//      places land together. COMPANY and EVENTINFO are Mailchimp text fields.
// The visitor sees success once Netlify confirms. Mailchimp is best effort.
//
// Tracking (no personal information is sent):
//   GA4 generate_lead (form: story-advantage-enquiry), once, after success.
//   Meta Pixel: ViewContent on load, Lead after success, plus the same
//   custom events as the standalone page (CTA_Click, FormView, FormStart,
//   VideoStart, FormSubmitAttempt). PageView is already sent by the pixel
//   in the page head, so it is not repeated here.
//   LinkedIn: the Insight Tag in the head records the visit. A lead
//   conversion is only sent if VANESSA_LINKEDIN_CONVERSION_ID is set, as on
//   the standalone page (it is not configured yet).
// Booking-link and enquiry-button clicks are already tracked by analytics.js.
(function () {
  if (window.__storyAdvantageLoaded) return;
  window.__storyAdvantageLoaded = true;

  window.VANESSA_LINKEDIN_CONVERSION_ID = window.VANESSA_LINKEDIN_CONVERSION_ID || null;

  var MC_URL = 'https://vanessastoykov.us18.list-manage.com/subscribe/post-json';
  var MC = { u: '5bafccece958e5ca2514b2ee2', id: '0681d8d525', f_id: '00fba4e6f0', tags: '3078476' };
  var MC_HONEY = 'b_5bafccece958e5ca2514b2ee2_0681d8d525';
  var FREE = ['gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.com.au', 'ymail.com', 'hotmail.com', 'hotmail.com.au',
    'outlook.com', 'live.com', 'icloud.com', 'me.com', 'aol.com', 'proton.me', 'protonmail.com'];

  function ga(name, params) { try { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); } catch (e) {} }
  function meta(name, params, std) {
    try { if (typeof window.fbq === 'function') window.fbq(std ? 'track' : 'trackCustom', name, params || {}); } catch (e) {}
  }
  // The page is drawn by the site's renderer; use the live copy, not the template.
  function q(sel) {
    var all = document.querySelectorAll(sel);
    for (var i = 0; i < all.length; i++) if (!all[i].closest('x-dc')) return all[i];
    return null;
  }

  var viewSent = false;
  function sendView() {
    if (viewSent) return; viewSent = true;
    meta('ViewContent', { content_name: 'The Story Advantage' }, true);
  }

  function wire() {
    var form = q('#sa-form');
    if (!form || form.dataset.wired) return !!form;
    form.dataset.wired = '1';
    sendView();

    var target = q('#start-conversation');
    var ctas = document.querySelectorAll('a[href="#start-conversation"]');
    for (var i = 0; i < ctas.length; i++) {
      if (ctas[i].closest('x-dc')) continue;
      ctas[i].addEventListener('click', function (ev) {
        var t = (this.textContent || '').trim();
        meta('CTA_Click', { cta_text: t, destination: 'enquiry_form' });
        if (target) { ev.preventDefault(); target.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      });
    }

    var vids = document.querySelectorAll('video[data-sa-video]');
    for (var v = 0; v < vids.length; v++) {
      if (vids[v].closest('x-dc')) continue;
      vids[v].addEventListener('play', function () {
        if (this.dataset.tracked) return; this.dataset.tracked = '1';
        meta('VideoStart', { video_name: this.getAttribute('data-sa-video') });
      });
    }

    var formViewed = false, started = false, attempted = false, leadSent = false;
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting && !formViewed) { formViewed = true; meta('FormView', { form_name: 'story_advantage_enquiry' }); io.disconnect(); }
        });
      }, { threshold: 0.35 });
      io.observe(form);
    }
    form.addEventListener('focusin', function () {
      if (started) return; started = true;
      meta('FormStart', { form_name: 'story_advantage_enquiry' });
    });

    var btn = form.querySelector('button[type="submit"]');
    var err = q('#sa-error'), ok = q('#sa-success');
    function fail(msg, field) {
      ok.hidden = true; err.textContent = msg; err.hidden = false;
      btn.disabled = false; btn.textContent = 'Send Your Enquiry';
      if (field) field.focus();
    }

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = function (n) { return form.querySelector('[name="' + n + '"]'); };
      var name = f('name').value.trim(), company = f('company').value.trim(), email = f('email').value.trim(),
        phone = f('phone').value.trim(), info = f('event').value.trim();
      if (f('bot-field').value) return;
      if (!name) return fail('Please enter your name.', f('name'));
      if (!company) return fail('Please enter your company or organisation.', f('company'));
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Please enter a valid work email address.', f('email'));
      if (FREE.indexOf(email.split('@').pop().toLowerCase()) !== -1) return fail('Please use your work email address so we can respond to your organisation.', f('email'));
      if (info.length < 20) return fail('Please tell us a little more about your event, audience and desired outcome.', f('event'));
      if (!attempted) { attempted = true; meta('FormSubmitAttempt', { form_name: 'story_advantage_enquiry' }); }

      err.hidden = true; btn.disabled = true; btn.textContent = 'Sending…';

      var body = new URLSearchParams({ 'form-name': 'story-advantage-enquiry', name: name, company: company, email: email,
        phone: phone, event: info, source_page: location.pathname });
      fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString() })
        .then(function (r) {
          if (!r.ok) throw new Error('status ' + r.status);
          sendMailchimp(name, company, email, phone, info);
          form.hidden = true; ok.hidden = false;
          ok.scrollIntoView({ behavior: 'smooth', block: 'center' });
          if (!leadSent) {
            leadSent = true;
            ga('generate_lead', { form: 'story-advantage-enquiry', service: 'story_advantage' });
            try { (window.dataLayer = window.dataLayer || []).push({ event: 'story_advantage_enquiry_submitted', form_name: 'story-advantage-enquiry' }); } catch (e) {}
            meta('Lead', { content_name: 'Story Advantage Enquiry', lead_type: 'speaker_enquiry' }, true);
            if (window.VANESSA_LINKEDIN_CONVERSION_ID && typeof window.lintrk === 'function') {
              window.lintrk('track', { conversion_id: window.VANESSA_LINKEDIN_CONVERSION_ID });
            }
          }
        })
        .catch(function () { fail('The enquiry could not be sent. Please check your connection and try again.'); });
    });
    return true;
  }

  // Same Mailchimp audience and tag as the standalone landing page (JSONP,
  // because Mailchimp does not allow cross-site POSTs from the browser).
  function sendMailchimp(name, company, email, phone, info) {
    try {
      var cb = 'saMc_' + Date.now();
      var p = new URLSearchParams({ FNAME: name, COMPANY: company, EMAIL: email, PHONE: phone, EVENTINFO: info,
        u: MC.u, id: MC.id, f_id: MC.f_id, tags: MC.tags, c: cb });
      p.set(MC_HONEY, '');
      var s = document.createElement('script');
      var done = function () { try { delete window[cb]; } catch (e) { window[cb] = undefined; } if (s.parentNode) s.parentNode.removeChild(s); };
      window[cb] = done; s.onerror = done; setTimeout(done, 15000);
      s.src = MC_URL + '?' + p.toString();
      document.body.appendChild(s);
    } catch (e) {}
  }

  var tries = 0, t = setInterval(function () { tries++; if (wire() || tries > 80) clearInterval(t); }, 150);
})();

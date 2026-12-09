// workplace-campaign.js
//
// Seasonal message for the workplace financial wellbeing page
// (WorkplaceWellbeing.dc.html). Edit the text and dates below; nothing on the
// page itself needs to change. Outside the dates the page shows its
// year-round version (no strip, no extra hero line).
//
// Dates are inclusive, in Sydney time, written YYYY-MM-DD.
var WW_CAMPAIGN = {
  from: '2026-12-01',
  to:   '2027-01-31',
  strip: 'Christmas spending, a new year, big hopes and bigger bills. Give your people a lift into 2027.',
  heroLine: 'Book a session for the first quarter of 2027, while new year intentions are still fresh.'
};

(function () {
  function today() {
    try { return new Date().toLocaleDateString('en-CA', { timeZone: 'Australia/Sydney' }); }
    catch (e) { return new Date().toISOString().slice(0, 10); }
  }
  function live() {
    var c = WW_CAMPAIGN || {}, d = today();
    return c.from && c.to && d >= c.from && d <= c.to;
  }
  function rendered(sel) {
    var all = document.querySelectorAll(sel);
    for (var i = 0; i < all.length; i++) if (!all[i].closest('x-dc')) return all[i];
    return null;
  }
  function apply() {
    var on = live(), strip = rendered('[data-ww-campaign]'), line = rendered('[data-ww-campaign-line]');
    if (!strip || !line) return false;
    if (on) {
      if (strip.textContent !== WW_CAMPAIGN.strip) strip.textContent = WW_CAMPAIGN.strip;
      if (line.textContent !== WW_CAMPAIGN.heroLine) line.textContent = WW_CAMPAIGN.heroLine;
    }
    strip.hidden = !on; line.hidden = !on;
    return true;
  }
  var tries = 0, t = setInterval(function () { tries++; apply(); if (tries > 80) clearInterval(t); }, 150);
})();

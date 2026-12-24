// Counts visits to the public website for Alpha → Reports (lib/visits.js). No cookies, and nothing is saved in the browser.
(function () {
  if (navigator.webdriver || location.search.indexOf('news=preview') > -1) return;
  var q = new URLSearchParams(location.search); var page = location.pathname; var since = document.hidden ? 0 : Date.now(); var sent = false;
  function send(b) { b.page = page; try { fetch('/api/site/seen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b), keepalive: true }).catch(function () {}); } catch (e) { /* not counted */ } }
  // a page opened in a background tab, or loaded ahead by the browser, counts once it's looked at
  function opened() { if (sent) return; sent = true; send({ from: document.referrer, source: q.get('utm_source') || '', campaign: q.get('utm_campaign') || '', ad: q.has('gclid') ? 'google' : q.has('fbclid') ? 'facebook' : '' }); }
  function left() { if (!since) return; var s = (Date.now() - since) / 1000; since = 0; if (s >= 1) send({ secs: s }); }
  if (since) opened();
  document.addEventListener('visibilitychange', function () { if (document.hidden) left(); else { opened(); since = Date.now(); } });
  addEventListener('pagehide', left);
})();

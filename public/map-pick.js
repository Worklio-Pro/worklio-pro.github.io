'use strict';
// Directions / Show on map: tapping any Google Maps link on a page that loads this script (the app, the business page) asks which
// map to open it in: the device's own Maps app (Apple Maps on an iPhone, iPad or Mac; the default maps app on Android, via geo:),
// Google Maps or Waze. Computers without a maps app of their own get Google Maps and Waze. A route with several stops (waypoints)
// opens in Google Maps straight away, since the others can't take one.
(() => {
  const ua = navigator.userAgent;
  const android = /Android/i.test(ua); const apple = !android && /iPhone|iPad|iPod|Macintosh/.test(ua);
  const LL = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // the place a Google Maps link points at, and whether it asks for directions
  function place(a) {
    let u; try { u = new URL(a.href); } catch (e) { return null; }
    if (!/^(www\.|maps\.)?google\.com$/.test(u.hostname) || !/^\/maps(\/|$)/.test(u.pathname) || /output=embed/.test(u.search)) return null;
    const s = u.searchParams; if (s.get('waypoints')) return null;
    const to = s.get('destination') || s.get('query') || s.get('q'); if (!to) return null;
    return { to, dir: /^\/maps\/dir/.test(u.pathname), google: a.href };
  }
  function choices(p) {
    const q = encodeURIComponent(p.to); const ll = p.to.match(LL); const out = [];
    if (apple) out.push(['Apple Maps', ll ? `https://maps.apple.com/?${p.dir ? 'daddr' : 'll'}=${ll[1]},${ll[2]}${p.dir ? '' : '&q=' + q}` : `https://maps.apple.com/?${p.dir ? 'daddr' : 'q'}=${q}`]);
    if (android) out.push(['Maps app', ll ? `geo:${ll[1]},${ll[2]}?q=${ll[1]},${ll[2]}` : `geo:0,0?q=${q}`]);
    out.push(['Google Maps', p.google]);
    out.push(['Waze', ll ? `https://waze.com/ul?ll=${ll[1]},${ll[2]}&navigate=yes` : `https://waze.com/ul?q=${q}&navigate=yes`]);
    return out;
  }
  const ICO = {
    'Apple Maps': '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
    'Maps app': '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
    'Google Maps': '<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    Waze: '<path d="M4 15c-1-1.5-1-3.5-.5-5A8.5 8 0 0 1 20 9.5c.6 3.5-1.6 6.5-5 7.5H9.5"/><circle cx="8" cy="18" r="1.6"/><circle cx="15.5" cy="18" r="1.6"/><path d="M10 10h.01M15 10h.01M10.5 13c1 .8 2.6.8 3.6 0"/>',
  };
  const CSS = `#mapPick{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.4);display:flex;align-items:flex-end;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif}
#mapPick .mp-box{width:100%;max-width:420px;background:var(--card,#fff);color:var(--text,#111);border-radius:18px 18px 0 0;padding:16px 16px calc(14px + env(safe-area-inset-bottom));box-shadow:0 -6px 24px rgba(0,0,0,.2);text-align:left}
#mapPick h2{margin:0 0 2px;font-size:17px}#mapPick .mp-to{margin:0 0 12px;font-size:13px;color:var(--muted,#6b7280);overflow-wrap:anywhere}
#mapPick a,#mapPick button{display:flex;align-items:center;gap:12px;width:100%;padding:13px 12px;border:0;border-radius:12px;background:none;color:inherit;font:inherit;font-size:16px;font-weight:600;text-decoration:none;cursor:pointer;text-align:left}
#mapPick a:hover,#mapPick a:focus-visible{background:var(--surface-2,#f3f4f6)}#mapPick svg{flex:none;color:var(--brand,#2563eb)}
#mapPick button{justify-content:center;margin-top:6px;color:var(--muted,#6b7280);font-weight:500;border-top:1px solid var(--border,#e5e7eb);border-radius:0}
@media (min-width:700px){#mapPick{align-items:center}#mapPick .mp-box{border-radius:16px;padding-bottom:12px}}`;
  function close() { const o = document.getElementById('mapPick'); if (o) o.remove(); }
  function open(p) {
    close();
    if (!document.getElementById('mapPickCss')) { const st = document.createElement('style'); st.id = 'mapPickCss'; st.textContent = CSS; document.head.appendChild(st); }
    const o = document.createElement('div'); o.id = 'mapPick';
    o.innerHTML = `<div class="mp-box" role="dialog" aria-modal="true" aria-labelledby="mapPickT"><h2 id="mapPickT">${p.dir ? 'Get directions in' : 'Open in'}</h2><p class="mp-to">${esc(p.to)}</p>
${choices(p).map(([n, href]) => `<a href="${esc(href)}"${/^https?:/.test(href) ? ' target="_blank" rel="noopener"' : ''}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[n]}</svg>${n}</a>`).join('')}
<button type="button">Cancel</button></div>`;
    o.addEventListener('click', (e) => { if (e.target === o || e.target.closest('button, a')) setTimeout(close, 0); });
    document.body.appendChild(o); const first = o.querySelector('a'); if (first) first.focus();
  }
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href]'); if (!a || a.closest('#mapPick')) return;
    const p = place(a); if (!p) return;
    e.preventDefault(); e.stopPropagation(); open(p);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.getElementById('mapPick')) { e.stopImmediatePropagation(); close(); } }, true);
})();

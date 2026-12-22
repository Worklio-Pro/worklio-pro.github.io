'use strict';
/* ===== The free design tool (/tools/design-center/draw, page: lib/design-tool.js): the app's Design Center editor (design-center.js, loaded after this)
   without an account. One plan, kept in this browser only (IndexedDB 'wp-design'): nothing is sent to the server until someone starts a trial and
   chooses to bring the plan along (public/trial.js). Maps, more plans, print/PDF and quotes open dcFree.up(), which says what the full version does.
   The top of this file stands in for the few helpers the editor uses from app.js. ===== */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svgIcon = (d, size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = { back: '<path d="m15 18-6-6 6-6"/>' };
const PAGES = {}; const A = {}; const D = { clients: [] }; const company = {};
const byId = (list, id) => (list || []).find((x) => x.id === id);
const memberCan = () => false;
function toast(msg, err) {
  const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg;
  $('#toast').appendChild(t); setTimeout(() => t.remove(), err ? 6000 : 3200);
}
function closeModal() { const o = $('#overlay'); if (o) o.remove(); }
function modal(title, html, wide) {
  closeModal(); const o = document.createElement('div'); o.className = 'overlay'; o.id = 'overlay';
  o.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><div class="mh"><h3>${esc(title)}</h3><button class="x" data-act="closeModal" aria-label="Close">×</button></div><div class="mb">${html}</div></div>`;
  o.addEventListener('mousedown', (e) => { if (e.target === o) closeModal(); }); document.body.appendChild(o); return $('.mb', o);
}
document.addEventListener('click', (e) => {
  $$('details.menu[open]').forEach((m) => { if (!m.contains(e.target)) m.open = false; });
  if (e.target.closest('[data-act="closeModal"]')) { e.preventDefault(); closeModal(); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

/* the plan in this browser: { name, floors, pic, at }. pic is the blueprint's picture; on the plan it's a blob: address that only works while the page is open */
let dcDb = null; let dcPic = null;
const dcStoreOpen = () => dcDb || (dcDb = new Promise((ok, no) => { const r = indexedDB.open('wp-design', 1); r.onupgradeneeded = () => r.result.createObjectStore('plan'); r.onsuccess = () => ok(r.result); r.onerror = () => { dcDb = null; no(r.error); }; }));
const dcKeep = async (v) => { const db = await dcStoreOpen(); await new Promise((ok, no) => { const t = db.transaction('plan', 'readwrite'); t.objectStore('plan').put(v, 'now'); t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); };
const dcKept = async () => { const db = await dcStoreOpen(); return new Promise((ok, no) => { const r = db.transaction('plan').objectStore('plan').get('now'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); };
// what the editor asks the server for in the app
async function api(method, path, body) {
  if (path === '/api/designs/plan') { dcPic = await (await fetch(body.dataUrl)).blob(); return { url: URL.createObjectURL(dcPic) }; }
  if (method === 'PUT') {
    const drawn = body.floors.some((f) => f.items.length || f.shapes.length);
    try { await dcKeep({ name: body.name, floors: body.floors, pic: body.floors.some((f) => f.bg) ? dcPic : null, at: Date.now() }); } catch (e) { throw new Error('This browser can’t keep the plan. Download the picture before you close the page.'); }
    if (drawn) localStorage.setItem('wpDesign', '1'); else localStorage.removeItem('wpDesign'); // trial.js looks for a plan only when there is one
    return { rev: 1 };
  }
  throw new Error('That’s in the full Design Center');
}

const dcFree = window.dcFree = {
  site: document.documentElement.dataset.site, product: document.documentElement.dataset.product,
  // what the full version does, at the moment someone reaches for it
  up(k) {
    const [t, p] = { quote: ['Turn this plan into a quote', 'In the full Design Center, one click makes a quote from this plan: the quantities filled in, at your own prices. Your client approves and signs it on their phone.'],
      map: ['Draw on the actual property', 'The full Design Center finds the address and puts the property under your plan, from above or as a street map, already to scale.'],
      floors: ['More than one plan', 'The full Design Center keeps every floor and building of a job together in one design, and as many designs as you have jobs.'],
      print: ['Print it with your name on it', 'The full Design Center prints every plan, or saves it as a PDF, with your business name and the equipment list underneath.'] }[k];
    modal(t, `<p style="margin-top:0">${p}</p><p class="muted">Free for 30 days, no credit card needed. The plan you drew can come with you.</p><div class="foot"><a class="btn alt" href="/features/design-center">See the full version</a><a class="btn" href="/pricing" data-trial>Start free trial</a></div>`);
  },
  // a finished plan to look around in: a small dental office. Positions are in feet, 31.25 plan pixels each
  example() {
    const px = (v) => Math.round(v * 31.25 * 10) / 10; const it = (k, x, y, label, o = {}) => ({ id: dcId(), k, x: px(x), y: px(y), a: 0, label, ...o }); const sh = (t, k, pts) => ({ id: dcId(), t, k, pts: pts.map((p) => p.map(px)) });
    return { name: 'Dental office', src: 'blank', w: 2000, h: 1313, ft: 1 / 31.25, scaled: true,
      items: [it('ap', 13, 30, 'AP 1', { hide: true }), it('ap', 44, 21, 'AP 2', { r: 24 }), it('dome', 23, 5, 'CAM 1', { a: 215, r: 28, f: 80 }), it('dome', 59, 21, 'CAM 2', { a: 270, r: 32, f: 60 }), it('bullet', 3, 37, 'CAM 3', { a: 0, r: 28, f: 30 }),
        it('pos', 17, 15, 'POS 1'), it('computer', 17, 20, 'PC 1'), it('computer', 30, 10, 'PC 2'), it('computer', 42, 10, 'PC 3'), it('computer', 54, 10, 'PC 4'), it('rack', 57, 33, 'RK 1'), it('nvr', 52, 33, 'NVR 1'), it('reader', 25.5, 26, 'CR 1')],
      shapes: [sh('wall', 'brick', [[4, 12], [4, 4], [60, 4], [60, 38], [4, 38], [4, 30]]), sh('wall', 'glass', [[4, 12], [4, 30]]), sh('wall', 'drywall', [[24, 4], [24, 18], [32, 18]]), sh('wall', 'drywall', [[24, 38], [24, 24], [46, 24]]),
        sh('wall', 'drywall', [[36, 4], [36, 18], [44, 18]]), sh('wall', 'drywall', [[48, 4], [48, 18], [56, 18]]), sh('wall', 'drywall', [[46, 38], [46, 24]]), sh('wall', 'drywall', [[51, 24], [60, 24]]), sh('run', 'cat6', [[57, 33], [57, 22], [44, 22], [13, 22], [13, 30]])] };
  },
};

document.addEventListener('DOMContentLoaded', async () => {
  let v = null; try { v = await dcKept(); } catch (e) { /* a private window: it still draws, and saving says what to do */ }
  const floors = (v && v.floors) || []; if (v && v.pic) { dcPic = v.pic; const u = URL.createObjectURL(dcPic); floors.forEach((f) => { if (f.bg) f.bg = u; }); }
  dcOpen($('#main'), { free: true, id: 'free', rev: 1, name: (v && v.name) || 'My plan', clientId: '', address: '', floors, links: {}, settings: {}, catalog: [], canQuote: false, quote: null });
});
